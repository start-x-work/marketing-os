import { readFileSync } from "node:fs";
import path from "node:path";
import { defineCommand } from "citty";
import { CommandFailure } from "../failure";
import {
  applyOutcome,
  cardOf,
  createRecord,
  dueRecords,
  listRecordFiles,
  localDate,
  proposalOf,
  readRecordFile,
  resolveInside,
  writeRecord,
} from "./store";

function fail(error: unknown): void {
  if (error instanceof CommandFailure) {
    console.error(error.message);
    process.exitCode = error.exitCode;
    return;
  }
  throw error;
}

function todayOf(value: unknown): string {
  if (value === undefined || value === "") return localDate();
  const today = String(value);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(today)) {
    throw new CommandFailure("--today は YYYY-MM-DD です", 2);
  }
  return today;
}

function withinOf(value: unknown): number {
  if (value === undefined || value === "") return 7;
  const within = Number(value);
  if (!Number.isInteger(within) || within < 0) {
    throw new CommandFailure("--within は 0 以上の整数です", 2);
  }
  return within;
}

function readInput(value: unknown): unknown {
  if (value === undefined) return undefined;
  try {
    return JSON.parse(String(value));
  } catch {
    throw new CommandFailure("--input が JSON ではありません", 2);
  }
}

function dirOf(cwd: string, value: unknown): string {
  const requested = value === undefined ? "decisions" : String(value);
  return path.resolve(cwd, requested);
}

const decision = defineCommand({
  meta: {
    name: "decision",
    description:
      "Local decision records. Files stay in ./decisions. No network and no notification.",
  },
  subCommands: {
    new: defineCommand({
      meta: { name: "new", description: "Validate and save one record" },
      args: {
        input: { type: "string", description: "Decision record JSON" },
        from: { type: "string", description: "Draft JSON to start from" },
        dir: {
          type: "string",
          description: "Record directory",
          default: "decisions",
        },
      },
      run({ args }) {
        try {
          const dir = dirOf(process.cwd(), args.dir);
          const input = readInput(args.input);
          let raw = input;
          if (args.from !== undefined) {
            let draft: unknown;
            try {
              draft = JSON.parse(readFileSync(String(args.from), "utf8"));
            } catch {
              throw new CommandFailure("--from の下書きを読めません", 2);
            }
            raw =
              input && typeof input === "object" && !Array.isArray(input)
                ? { ...(draft as object), ...(input as object) }
                : draft;
          }
          if (raw === undefined) {
            throw new CommandFailure(
              "対話の入力がありません。--input <JSON> を渡してください",
              2,
            );
          }
          const result = createRecord(dir, raw);
          if (!result.saved) {
            console.error(result.missing.join("\n"));
            process.exitCode = 1;
            return;
          }
          console.log(result.file);
        } catch (error) {
          fail(error);
        }
      },
    }),
    validate: defineCommand({
      meta: {
        name: "validate",
        description: "Check one record or a directory",
      },
      args: {
        file: {
          type: "positional",
          required: false,
          description: "Record JSON",
        },
        dir: { type: "string", default: "decisions" },
      },
      run({ args }) {
        try {
          const dir = dirOf(process.cwd(), args.dir);
          const files =
            args.file === undefined
              ? listRecordFiles(dir)
              : [resolveInside(dir, String(args.file))];
          if (files.length === 0) {
            throw new CommandFailure("記録がありません", 1);
          }
          for (const file of files) readRecordFile(file);
          console.log("ok");
        } catch (error) {
          fail(error);
        }
      },
    }),
    due: defineCommand({
      meta: {
        name: "due",
        description: "List records whose review date is near",
      },
      args: {
        within: { type: "string", description: "Days ahead. Default 7" },
        today: { type: "string", description: "YYYY-MM-DD. For tests" },
        dir: { type: "string", default: "decisions" },
        format: { type: "string", default: "text" },
      },
      run({ args }) {
        try {
          const dir = dirOf(process.cwd(), args.dir);
          const records = listRecordFiles(dir).map((file) =>
            readRecordFile(file),
          );
          const due = dueRecords(
            records,
            todayOf(args.today),
            withinOf(args.within),
          );
          const rows = due.map((record) => ({
            id: record.id,
            decision: record.decision,
            due_on: record.review.due_on,
          }));
          if (args.format === "json") console.log(JSON.stringify(rows));
          else {
            for (const row of rows) {
              console.log(`${row.id}\t${row.due_on}\t${row.decision}`);
            }
          }
        } catch (error) {
          fail(error);
        }
      },
    }),
    review: defineCommand({
      meta: {
        name: "review",
        description: "Show the rule proposal. Save only when --input is valid",
      },
      args: {
        file: {
          type: "positional",
          required: true,
          description: "Record JSON",
        },
        input: {
          type: "string",
          description: "Outcome JSON. Without it, nothing is saved",
        },
        dir: { type: "string", default: "decisions" },
      },
      run({ args }) {
        try {
          const dir = dirOf(process.cwd(), args.dir);
          const file = resolveInside(dir, String(args.file));
          const current = readRecordFile(file);
          if (args.input === undefined) {
            console.log(
              JSON.stringify({ proposal: proposalOf(current), saved: false }),
            );
            console.error("結果は保存していません");
            return;
          }
          const applied = applyOutcome(current, readInput(args.input));
          if (!applied.ok) {
            console.log(
              JSON.stringify({ proposal: proposalOf(current), saved: false }),
            );
            console.error(applied.missing.join("\n"));
            process.exitCode = 1;
            return;
          }
          writeRecord(file, applied.record);
          console.log(
            JSON.stringify({
              proposal: proposalOf(applied.record),
              saved: true,
            }),
          );
        } catch (error) {
          fail(error);
        }
      },
    }),
    show: defineCommand({
      meta: { name: "show", description: "Print one decision card" },
      args: {
        file: { type: "positional", required: true },
        mask: { type: "boolean", description: "Replace numbers with 非公開" },
        dir: { type: "string", default: "decisions" },
      },
      run({ args }) {
        try {
          const dir = dirOf(process.cwd(), args.dir);
          const file = resolveInside(dir, String(args.file));
          console.log(cardOf(readRecordFile(file), args.mask === true));
        } catch (error) {
          fail(error);
        }
      },
    }),
    list: defineCommand({
      meta: {
        name: "list",
        description: "List decision, due date, and verdict",
      },
      args: {
        dir: { type: "string", default: "decisions" },
        format: { type: "string", default: "text" },
      },
      run({ args }) {
        try {
          const dir = dirOf(process.cwd(), args.dir);
          const rows = listRecordFiles(dir).map((file) => {
            const record = readRecordFile(file);
            return {
              id: record.id,
              decision: record.decision,
              due_on: record.review.due_on,
              verdict: record.outcome?.verdict ?? null,
            };
          });
          if (args.format === "json") console.log(JSON.stringify(rows));
          else {
            for (const row of rows) {
              console.log(
                `${row.id}\t${row.due_on}\t${row.verdict ?? "未照合"}\t${row.decision}`,
              );
            }
          }
        } catch (error) {
          fail(error);
        }
      },
    }),
  },
});

export default decision;

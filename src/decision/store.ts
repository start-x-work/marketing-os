import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import {
  type DecisionRecord,
  DecisionRecordSchema,
  type JudgeResult,
  judge,
  renderDecisionCard,
} from "@start-x-work/mos-kit";
import { CommandFailure } from "../failure";

const ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,80}$/;

export function localDate(now = new Date()): string {
  const year = String(now.getFullYear()).padStart(4, "0");
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function addDays(date: string, days: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) throw new CommandFailure("日付は YYYY-MM-DD です", 2);
  const stamp = new Date(0);
  stamp.setUTCFullYear(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]) + days,
  );
  const year = String(stamp.getUTCFullYear()).padStart(4, "0");
  const month = String(stamp.getUTCMonth() + 1).padStart(2, "0");
  const day = String(stamp.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function resolveInside(root: string, input: string): string {
  if (input.includes("\0")) {
    throw new CommandFailure("ファイルの道が使えません", 2);
  }
  const base = path.resolve(root);
  const resolved = path.resolve(base, input);
  const relative = path.relative(base, resolved);
  if (
    relative === "" ||
    relative.startsWith("..") ||
    path.isAbsolute(relative)
  ) {
    throw new CommandFailure("起動したフォルダの外は読めません", 2);
  }
  return resolved;
}

function issuesOf(error: {
  issues: Array<{ path: PropertyKey[]; message: string }>;
}): string[] {
  return error.issues.map((issue) => {
    const joined = issue.path.map(String).join(".");
    return joined.length > 0 ? `${joined}: ${issue.message}` : issue.message;
  });
}

/** 足りない項目は埋めない。形が合わなければ保存できる記録を返さない。 */
export function prepareRecord(
  raw: unknown,
): { ok: true; record: DecisionRecord } | { ok: false; missing: string[] } {
  const parsed = DecisionRecordSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, missing: issuesOf(parsed.error) };
  return { ok: true, record: parsed.data };
}

export function recordFile(dir: string, id: string): string {
  if (!ID_PATTERN.test(id)) {
    throw new CommandFailure("id はフォルダの中のファイル名にしてください", 2);
  }
  return path.join(path.resolve(dir), `${id}.json`);
}

export function createRecord(
  dir: string,
  raw: unknown,
): { saved: false; missing: string[] } | { saved: true; file: string } {
  const prepared = prepareRecord(raw);
  if (!prepared.ok) return { saved: false, missing: prepared.missing };
  const file = recordFile(dir, prepared.record.id);
  mkdirSync(path.dirname(file), { recursive: true });
  try {
    writeFileSync(file, `${JSON.stringify(prepared.record, null, 2)}\n`, {
      flag: "wx",
      encoding: "utf8",
    });
  } catch (error) {
    const code = (error as { code?: string }).code;
    if (code === "EEXIST") {
      throw new CommandFailure("同じ id の記録がすでにあります", 1);
    }
    throw error;
  }
  return { saved: true, file };
}

export function readRecordFile(file: string): DecisionRecord {
  let raw: string;
  try {
    raw = readFileSync(file, "utf8");
  } catch {
    throw new CommandFailure("記録を読めません", 1);
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new CommandFailure("記録が JSON ではありません", 1);
  }
  const prepared = prepareRecord(parsed);
  if (!prepared.ok) {
    throw new CommandFailure(prepared.missing.join("\n"), 1);
  }
  return prepared.record;
}

export function listRecordFiles(dir: string): string[] {
  let names: string[];
  try {
    names = readdirSync(dir);
  } catch {
    return [];
  }
  return names
    .filter((name) => name.endsWith(".json"))
    .map((name) => path.join(dir, name))
    .sort();
}

export function dueRecords(
  records: DecisionRecord[],
  today: string,
  within: number,
): DecisionRecord[] {
  const limit = addDays(today, within);
  return records.filter(
    (record) => record.outcome === undefined && record.review.due_on <= limit,
  );
}

export function applyOutcome(
  record: DecisionRecord,
  outcome: unknown,
): { ok: true; record: DecisionRecord } | { ok: false; missing: string[] } {
  return prepareRecord({ ...record, outcome });
}

export function writeRecord(file: string, record: DecisionRecord): void {
  writeFileSync(file, `${JSON.stringify(record, null, 2)}\n`, "utf8");
}

export function proposalOf(record: DecisionRecord): JudgeResult {
  return judge(record);
}

export function cardOf(record: DecisionRecord, mask: boolean): string {
  return renderDecisionCard(record, { mask });
}

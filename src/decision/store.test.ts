import { mkdtempSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  cardOf,
  createRecord,
  dueRecords,
  prepareRecord,
  proposalOf,
  readRecordFile,
  resolveInside,
} from "./store";

const record = {
  schema: "decision-record/v1",
  id: "example-0001",
  written_on: "2026-12-01",
  decided_by: "（見本）担当",
  decision: "（見本）案内文を A 案から B 案へ切り替える。",
  premises: ["（見本）期間中に商品の変更はない"],
  definitions: [
    {
      metric: "（見本）月の問い合わせ数",
      definition: "（見本）送信が完了した件数",
      source: "（見本）送信記録",
    },
    {
      metric: "（見本）問い合わせ1件あたりの費用",
      definition: "（見本）広告費を件数で割った値",
      source: "（見本）請求額",
    },
  ],
  target: {
    metric: "（見本）月の問い合わせ数",
    direction: "up",
    baseline: 40,
    interval: { low: 44, high: 52 },
    unit: "件",
  },
  guard: {
    metric: "（見本）問い合わせ1件あたりの費用",
    comparator: "<=",
    threshold: 12000,
    unit: "円",
  },
  confidence: { level: "medium", reason: "（見本）同じページでは初めて" },
  review: { due_on: "2026-12-29", compare_with: "（見本）前の4週間" },
};

describe("decision records", () => {
  it("does not save a record that is missing fields", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "mos-decision-"));
    const { decision: _decision, ...incomplete } = record;
    const result = createRecord(dir, incomplete);
    expect(result.saved).toBe(false);
    if (!result.saved) expect(result.missing.join("\n")).toMatch(/decision/);
    expect(readdirSync(dir)).toEqual([]);
  });

  it("writes only inside the record directory", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "mos-decision-"));
    const saved = createRecord(dir, record);
    expect(saved.saved).toBe(true);
    if (saved.saved) {
      expect(saved.file.startsWith(dir)).toBe(true);
      expect(readRecordFile(saved.file).id).toBe("example-0001");
    }
    expect(() => createRecord(dir, { ...record, id: "../escape" })).toThrow(
      /ファイル名/,
    );
    expect(readdirSync(dir)).toEqual(["example-0001.json"]);
  });

  it("masks metric numbers and does not use the network", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "mos-decision-"));
    const saved = createRecord(dir, record);
    if (!saved.saved) throw new Error("expected a saved record");
    let calls = 0;
    const original = globalThis.fetch;
    globalThis.fetch = (async () => {
      calls += 1;
      throw new Error("network");
    }) as typeof fetch;
    try {
      const card = cardOf(readRecordFile(saved.file), true);
      expect(card).toContain("非公開");
      expect(card).not.toContain("40");
      expect(card).not.toContain("44");
      expect(card).not.toContain("52");
      expect(card).not.toContain("12000");
      expect(calls).toBe(0);
    } finally {
      globalThis.fetch = original;
    }
  });

  it("does not save a review without an outcome", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "mos-decision-"));
    const saved = createRecord(dir, record);
    if (!saved.saved) throw new Error("expected a saved record");
    const before = readFileSync(saved.file, "utf8");
    const proposal = proposalOf(readRecordFile(saved.file));
    expect(proposal.reasons).toContain("まだ照合していません");
    expect(readFileSync(saved.file, "utf8")).toBe(before);
  });

  it("lists a record whose review date is inside the window", () => {
    const prepared = prepareRecord(record);
    if (!prepared.ok) throw new Error(prepared.missing.join("\n"));
    const due = dueRecords([prepared.record], "2026-12-22", 7);
    expect(due.map((item) => item.id)).toEqual(["example-0001"]);
    expect(dueRecords([prepared.record], "2026-12-01", 7)).toEqual([]);
  });

  it("refuses a path outside the working directory", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "mos-decision-"));
    expect(() => resolveInside(dir, "../secret.json")).toThrow(
      /外は読めません/,
    );
    expect(() => resolveInside(dir, "/etc/passwd")).toThrow(/外は読めません/);
  });
});

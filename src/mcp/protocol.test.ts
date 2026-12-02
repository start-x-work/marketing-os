import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  assertReadOnlyToolNames,
  handleMcp,
  type McpContext,
  toolNames,
} from "./protocol";

const record = {
  schema: "decision-record/v1",
  id: "example-0001",
  written_on: "2026-12-01",
  decided_by: "（見本）担当",
  decision: "（見本）案内文を切り替える。",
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
  confidence: { level: "medium", reason: "（見本）初めて" },
  review: { due_on: "2026-12-29", compare_with: "（見本）前の4週間" },
};

function context(cwd: string): McpContext & { calls: string[][] } {
  const calls: string[][] = [];
  return {
    cwd,
    version: "0.1.3",
    calls,
    runCommand: async (_specifier, args) => {
      calls.push(args);
      return { status: 0, stdout: "{}", stderr: "" };
    },
  };
}

describe("mcp tools", () => {
  it("has no write tool", async () => {
    expect(toolNames().some((name) => /^(new|review)$/.test(name))).toBe(false);
    expect(() => assertReadOnlyToolNames(toolNames())).not.toThrow();
    expect(() => assertReadOnlyToolNames(["create_record"])).toThrow(
      /書き込み/,
    );
    const ctx = context(mkdtempSync(path.join(tmpdir(), "mos-mcp-")));
    const listed = await handleMcp(
      { jsonrpc: "2.0", id: 1, method: "tools/list" },
      ctx,
    );
    const names = (
      listed as { result: { tools: Array<{ name: string }> } }
    ).result.tools.map((tool) => tool.name);
    expect(names).toEqual(toolNames());
    expect(ctx.calls).toEqual([]);
  });

  it("does not read outside the working directory", async () => {
    const cwd = mkdtempSync(path.join(tmpdir(), "mos-mcp-"));
    const ctx = context(cwd);
    const response = await handleMcp(
      {
        jsonrpc: "2.0",
        id: 2,
        method: "tools/call",
        params: {
          name: "decision_show",
          arguments: { file: "../secret.json" },
        },
      },
      ctx,
    );
    expect(JSON.stringify(response)).toMatch(/外は読めません/);
    expect(ctx.calls).toEqual([]);
  });

  it("refuses a private URL before running a command", async () => {
    const ctx = context(mkdtempSync(path.join(tmpdir(), "mos-mcp-")));
    const response = await handleMcp(
      {
        jsonrpc: "2.0",
        id: 3,
        method: "tools/call",
        params: {
          name: "seo_audit_site",
          arguments: { url: "https://127.0.0.1/admin" },
        },
      },
      ctx,
    );
    expect(JSON.stringify(response)).toMatch(/private|loopback|Refusing/i);
    expect(ctx.calls).toEqual([]);
  });

  it("does not rewrite a decision while judging it", async () => {
    const cwd = mkdtempSync(path.join(tmpdir(), "mos-mcp-"));
    const file = path.join(cwd, "example-0001.json");
    writeFileSync(file, `${JSON.stringify(record, null, 2)}\n`);
    const before = readFileSync(file, "utf8");
    const ctx = context(cwd);
    const response = await handleMcp(
      {
        jsonrpc: "2.0",
        id: 4,
        method: "tools/call",
        params: {
          name: "decision_judge",
          arguments: { file: "example-0001.json" },
        },
      },
      ctx,
    );
    expect(JSON.stringify(response)).toContain("まだ照合していません");
    expect(readFileSync(file, "utf8")).toBe(before);
  });
});

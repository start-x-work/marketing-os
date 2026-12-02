import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const repoRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);

describe("pillar help", () => {
  it.each(["seo", "ads", "social"])(
    "%s --help exits 0 and has a description",
    (pillar) => {
      const result = spawnSync(
        process.execPath,
        ["dist/index.cjs", pillar, "--help"],
        { cwd: repoRoot, encoding: "utf8" },
      );
      const stdout = result.stdout ?? "";
      expect(result.status).toBe(0);
      expect(stdout).not.toMatch(/undefined/);
      expect(stdout).toContain(`Marketing-OS ${pillarLabel(pillar)} toolkit`);
    },
  );
});

function pillarLabel(pillar: string): string {
  if (pillar === "seo") return "SEO";
  if (pillar === "ads") return "Ads";
  return "Social";
}

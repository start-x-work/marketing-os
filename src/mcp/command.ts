import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { defineCommand } from "citty";
import { type CommandResult, handleMcp, packageVersion } from "./protocol";

async function runInstalled(
  specifier: string,
  args: string[],
): Promise<CommandResult> {
  const require = createRequire(fileURLToPath(import.meta.url));
  const bin = require.resolve(specifier);
  const result = spawnSync(process.execPath, [bin, ...args], {
    cwd: process.cwd(),
    encoding: "utf8",
  });
  return {
    status: result.status ?? 1,
    stdout: result.stdout ?? "",
    stderr: result.stderr ?? "",
  };
}

export default defineCommand({
  meta: {
    name: "mcp",
    description:
      "Local stdio MCP server for read-only diagnosis. Does not open a port.",
  },
  async run() {
    const input = createInterface({ input: process.stdin });
    const version = packageVersion();
    for await (const line of input) {
      const trimmed = line.trim();
      if (trimmed === "") continue;
      let response: Record<string, unknown> | null;
      try {
        response = await handleMcp(JSON.parse(trimmed), {
          cwd: process.cwd(),
          version,
          runCommand: runInstalled,
        });
      } catch {
        response = {
          jsonrpc: "2.0",
          id: null,
          error: { code: -32700, message: "Parse error" },
        };
      }
      if (response) process.stdout.write(`${JSON.stringify(response)}\n`);
    }
  },
});

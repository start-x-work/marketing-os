#!/usr/bin/env node
import { type CommandDef, defineCommand, runMain } from "citty";
import pc from "picocolors";

const pillars = {
  seo: {
    specifier: "@start-x-work/mos-seo/command",
    description: "Marketing-OS SEO toolkit",
  },
  ads: {
    specifier: "@start-x-work/mos-ads/command",
    description: "Marketing-OS Ads toolkit",
  },
  social: {
    specifier: "@start-x-work/mos-social/command",
    description: "Marketing-OS Social toolkit",
  },
} as const;

type PillarName = keyof typeof pillars;

function loadPillar(name: PillarName): () => Promise<CommandDef> {
  const pillar = pillars[name];
  return async () => {
    const command = unwrapCommand(await import(pillar.specifier));
    const meta = await resolveMeta(command.meta);
    return {
      ...command,
      meta: {
        ...meta,
        name,
        description: pillar.description,
      },
    };
  };
}

async function resolveMeta(meta: CommandDef["meta"]) {
  if (typeof meta === "function") return meta();
  return meta ?? {};
}

function unwrapCommand(mod: unknown): CommandDef {
  let current: unknown = mod;
  for (let depth = 0; depth < 4; depth++) {
    if (isCommand(current)) return current;
    current = nestedDefault(current);
  }
  throw new Error("Pillar command is missing meta");
}

function isCommand(value: unknown): value is CommandDef {
  return !!value && typeof value === "object" && "meta" in value;
}

function nestedDefault(value: unknown): unknown {
  if (!value || typeof value !== "object" || !("default" in value)) {
    return undefined;
  }
  return (value as { default: unknown }).default;
}

const main = defineCommand({
  meta: {
    name: "marketing-os",
    description:
      "Marketing-OS unified CLI — diagnosis and evaluation across SEO, Ads, Social",
  },
  subCommands: {
    seo: loadPillar("seo"),
    ads: loadPillar("ads"),
    social: loadPillar("social"),
    decision: () =>
      import("./decision/command").then((module) => module.default),
    mcp: () => import("./mcp/command").then((module) => module.default),
  },
});

runMain(main).catch((error: unknown) => {
  if (error instanceof Error) {
    console.error(pc.red(`Error: ${error.message}`));
    process.exit(1);
  }
  throw error;
});

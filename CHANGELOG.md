# Changelog

## 0.1.3

- Depends on `mos-ads` 0.3.0, `mos-social` 0.3.0, and `mos-seo` 1.2.1.
- `marketing-os decision` reads and writes JSON files in `./decisions`. It checks the decision-record shape, lists records that are due, shows one card, and saves a review only when the outcome JSON is valid. It does not fill missing fields, notify anyone, or use the network.
- `marketing-os mcp` is a local stdio server. The tools are read-only. It does not open a port.
- Records stay on the machine. Sharing, notification, and automatic review stay on Marketing-OS.

## 0.1.2

- `seo`, `ads`, and `social` `--help` show the pillar description. The previous text was `undefined` because the CommonJS command export was nested.
- Lockfile installs the published npm packages. It no longer links sibling checkouts.
- CI runs `npm ci`, build, typecheck, test, and lint.

## 0.1.1

- Unified CLI for the three pillars.

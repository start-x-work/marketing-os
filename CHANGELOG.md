# Changelog

## 0.1.2

- `seo`, `ads`, and `social` `--help` show the pillar description. The previous text was `undefined` because the CommonJS command export was nested.
- Lockfile installs the published npm packages. It no longer links sibling checkouts.
- CI runs `npm ci`, build, typecheck, test, and lint.

## 0.1.1

- Unified CLI for the three pillars.

# Marketing-OS Unified CLI

Single entry point for the three Marketing-OS OSS pillars: SEO, Ads, and Social.

```bash
npx @start-x-work/marketing-os seo audit llmo https://example.com
npx @start-x-work/marketing-os ads campaign analyze '{"name":"Brand","budget":100000,"adGroups":[]}'
npx @start-x-work/marketing-os social post evaluate "Hello world" --platform x
npx @start-x-work/marketing-os decision validate --dir ./decisions
```

Each pillar remains available standalone as `@start-x-work/mos-seo`, `mos-ads`, and `mos-social`.

`decision` keeps records as JSON files in `./decisions`. 手元のファイルまで。チームでの共有・通知・自動の照合は Marketing-OS。

`mcp` speaks MCP over stdin and stdout. It does not open a port, and it does not define a tool that writes.

**Quickstart:** [docs/QUICKSTART.md](./docs/QUICKSTART.md) — 横断入口と各 Web BYOK リンク

## Scope

Decision support only — diagnosis, evaluation, and structured logs. No auto posting, auto submission, or auto budget changes.

Manifesto: [start-x-work/manifesto](https://github.com/start-x-work/manifesto)

Forecast Manifesto (需要予測 OSS — NBD + BP-10 solver。この CLI には同梱しない): [start-x-work/forecast-manifesto](https://github.com/start-x-work/forecast-manifesto)

Creative (表現の禁止条件。この CLI には同梱しない): [start-x-work/mos-creative](https://github.com/start-x-work/mos-creative)

Video (編集パイプライン。この CLI には同梱しない): [start-x-work/mos-video](https://github.com/start-x-work/mos-video)

Commercial Marketing-OS: [marketing-os.jp](https://marketing-os.jp)

## Development

```bash
npm install
npm run build
node dist/index.cjs seo audit site https://example.com --format json --quiet
```

## License

Apache-2.0

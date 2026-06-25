# Changelog Generator

For activity across all [lichess-org](https://github.com/lichess-org) repositories

## Development

### Setup

```bash
devenv shell

bun install
```

### To generate from the command line

```bash
bun run index.ts --from 2026-05-01 --to 2026-05-31
```

### To serve the web UI

```bash
bun --hot server.ts
```

Visit http://localhost:3000/

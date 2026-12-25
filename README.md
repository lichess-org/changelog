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

## Release

Tag a commit on `main` and push the tag:

```bash
git tag v1.2.3 && git push origin v1.2.3
```

CI pushes `ghcr.io/lichess-org/changelog:1.2.3`, `1.2` and `latest`, and Flux deploys the newest `X.Y.Z` within 5 minutes. Prereleases such as `v1.2.3-rc.1` are built but not deployed. How it runs is in `iac/baremetal/talos/changelog` in [lichess-org/sysadmin](https://github.com/lichess-org/sysadmin).

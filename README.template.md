# [Project name]

[One or two sentences: what this does and who it's for. If someone lands here from a
search result, this is the paragraph that tells them whether to keep reading.]

## Requirements

- [Language + version, e.g. Node 22, Python 3.12]
- [Anything else that must exist before setup: Docker, a cloud CLI, a database]

Or open the repo in the devcontainer, which has these already.

## Getting started

```sh
[install command]
cp .env.example .env   # fill in the values
[run command]
```

[If services need to be up first — database, queue, mock API — say so here and point at
how to start them. They're declared in `services.yaml`.]

## Development

All build, check, and test commands are declared in
[`services.yaml`](services.yaml) — that file is the source of truth, and both CI and
any agent working here read from it. The common ones:

```sh
[test command]         # unit tests
[lint command]
[typecheck command]
```

## How this is built

[A short orientation: the main directories, the boundary between them, and where a
newcomer should start reading. Two or three sentences beats a generated file tree.]

## Contributing

- Conventions and boundaries: [`AGENTS.md`](AGENTS.md)
- Coding standards: [`best-practices/`](best-practices/)
- [Commit convention, review expectations, anything host-specific]

---

*This repository is set up for autonomous agents. See
[`AGENT-READINESS.md`](AGENT-READINESS.md) for what that means and how to score it,
and [`METHODOLOGY.md`](METHODOLOGY.md) for how missions run here.*

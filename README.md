# Agent-Ready Template

A template for repositories that autonomous agents can work in reliably — and a
methodology for how they work once it's ready.

Two halves that fit together:

- **[AGENT-READINESS.md](AGENT-READINESS.md)** — the foundation. Five levels across
  nine pillars: can an agent build this, test it, and find out why something failed?
- **[METHODOLOGY.md](METHODOLOGY.md)** — the process. How work decomposes into
  features, runs in parallel worktrees, and gets validated independently.

The second depends on the first. A repository whose tests don't run from one command
can't be delegated to, because the agent has no way to learn whether its change worked.
The readiness ladder is the prerequisite chain, not a scorecard.

## What's here

| | | Take it? |
| :--- | :--- | :--- |
| [`AGENT-READINESS.md`](AGENT-READINESS.md) | The checklist, and what this template already satisfies | ✅ copy |
| [`METHODOLOGY.md`](METHODOLOGY.md) | How missions run: roles, contract, queues, validation | ✅ copy |
| [`AGENTS.md`](AGENTS.md) | Instructions agents read — boundaries, conventions, done | ✅ copy, fill in |
| [`services.yaml`](services.yaml) | The command contract: build, lint, test, run | ✅ copy, fill in |
| [`best-practices/`](best-practices/) | Standards workers follow and validators judge against | ✅ copy, then grow |
| [`.devcontainer/`](.devcontainer/) | Reproducible environment | ✅ copy, adjust image |
| [`.gitignore`](.gitignore) | OS noise, secrets, scratch space | ✅ merge with your stack's |
| [`README.template.md`](README.template.md) | Skeleton README for your project | ✅ copy **as `README.md`** |
| `README.md` | **This file** — describes the template, not your project | ❌ leave behind |

No CI is included. Pipelines are too host- and stack-specific to template usefully —
`services.yaml` is the integration point, so your pipeline and your agents read the same
commands and can't drift.

## Starting a new repo

The one thing to get right: **this `README.md` is the template's own and must not
survive the copy.** Your project needs a README about your project — it's a Level 1
criterion, and a stale one describing "a template for agent-ready repositories" is worse
than none. [`README.template.md`](README.template.md) is the skeleton to use instead.

1. **Get the files in.** Either *Use this template* on the host, or copy them into an
   existing repository:

   ```sh
   rsync -av --exclude='.git' --exclude='README.md' \
     /path/to/agent-ready-template/ .
   ```

2. **Establish the README.**

   ```sh
   mv README.template.md README.md
   ```

   Then fill it in. If you started from *Use this template*, delete the inherited
   `README.md` first — it's this file.

3. **Fill in [`services.yaml`](services.yaml)** — install, lint, typecheck, test, build.
   Everything else reads from it, so do this before anything else. Omit what doesn't
   apply; an empty value means "not applicable," not "figure it out."

4. **Fill in [`AGENTS.md`](AGENTS.md)** — what the project is, which ports and databases
   are safe, what's off-limits. The bracketed placeholders are the checklist.

5. **Adjust [`.devcontainer/`](.devcontainer/)** — base image for your stack. Confirm a
   fresh container can run every command in `services.yaml`.

6. **Score against [`AGENT-READINESS.md`](AGENT-READINESS.md)** and fix the lowest unmet
   level first. Expect Level 1 gaps on a new repo — that's the point of scoring.

7. **Commit it as one setup commit**, before any feature work. `chore: agent-ready
   scaffold` reads better in history than scaffolding smeared through the first feature.

8. **Run a mission** once you're around Level 3 — see [METHODOLOGY.md](METHODOLOGY.md).

`best-practices/` needs no setup: SOLID and testing are seeded and apply as-is. Grow it
only from real defects, and consolidate every milestone so it stays short enough to read.

### Keeping up with the template

There's no update mechanism, deliberately. These files are meant to be edited — a
`best-practices/` you can't change is one you'll route around. If you want a later
version of `METHODOLOGY.md` or `AGENT-READINESS.md`, diff them by hand and take what
you want. Nothing here is generated, so nothing gets clobbered.

## The idea it's built on

Mission state is stored as **queues that drain**. Artifacts hold outstanding work only;
a finished entry is deleted rather than marked done, because the finished thing is
already recorded in git. A feature's spec file is deleted by the very commit that
implements it, so the two can't disagree.

That one rule replaced a pile of sync mechanisms — status fields, commit trailers,
reconciliation steps — each of which turned out to be a second copy of something git
already knew.

> Git is the state store. If an artifact duplicates it, delete the artifact.
> If an artifact holds work, it holds only the work that's left.

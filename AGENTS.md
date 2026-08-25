# AGENTS.md

Instructions for agents working in this repository. Replace the bracketed
placeholders when adopting this template; delete sections that don't apply.

## What this project is

[One paragraph: what it does, who uses it, what it must never break.]

## Commands

Read [`services.yaml`](services.yaml). It is the only source of build, check, and
run commands. Don't infer commands from lockfiles, CI config, or a shell history —
if a command you need isn't declared there, that's a gap to report, not to guess at.

## Before you write code

Read the `best-practices/` entries relevant to what you're touching. These are
consolidated rules, kept short so they can be read in full. Following them is part of
the work, not a nice-to-have — a validator will judge your output against them.

## Boundaries

Stay inside these. If you can't finish the work without crossing one, stop and return
to the orchestrator with what you found — don't route around it.

- **Ports:** [reserved ports agents may bind]
- **Databases:** [which instances are safe; which are shared or production]
- **Off-limits paths:** [generated code, vendored deps, anything not to hand-edit]
- **Network:** [what may be called; what must be stubbed]
- **Never:** force-push a shared branch, rewrite published history, commit secrets,
  disable a failing test to make a suite pass, suppress or loosen a lint rule to make a
  build pass, or widen a type to silence a checker.

A check that fires is either finding a real problem or is itself wrong. Fix the code, or
argue that the check is wrong and change it deliberately — but don't route around it,
because one suppression comment teaches the next agent that suppressing is normal.

## Conventions

- [Language/framework idioms specific to this repo]
- **Commits:** [Conventional Commits](https://www.conventionalcommits.org/) —
  `feat:`, `fix:`, `chore:`, `docs:`, `test:`, `refactor:`.
- **Tests:** name them after the behavior they assert, not after a ticket or spec id.
  `test_login_with_valid_credentials_redirects_to_dashboard`, not `test_VAL_AUTH_001`.
  Spec ids name files that get deleted; a test outlives them. See METHODOLOGY.md.
- **Comments:** explain why, not what. Don't reference mission artifacts or issue ids.

## Definition of done

1. Tests written before the implementation, and they fail before it exists.
2. `lint`, `typecheck`, and `test` from `services.yaml` all pass.
3. New behavior has a test that would catch its regression.
4. Docs updated if the change alters how someone uses or operates the thing.
5. Committed — tests and implementation together, green at the tip.

## If you're running a mission

See [METHODOLOGY.md](METHODOLOGY.md) for the full loop. The parts most easily
gotten wrong:

- Your commit deletes your own `mission/features/<id>.json`, in the same commit as
  the code and tests.
- Never put a feature or assertion id into code, test names, or comments.
- Missions run on `main`. A `mission/` directory in the tree is normal during a
  mission; it holds the work that's left and is deleted when the mission ends.

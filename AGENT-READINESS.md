# Agent Readiness

Agent Readiness measures whether a repository has the structure, validation, and
operational signals that let autonomous agents work reliably. This document is the
checklist, and this repository is a template that satisfies the parts a template can.

Adapted from [Factory's Agent Readiness Model](https://docs.factory.ai/agent-readiness/overview).
Factory's tooling scores repositories against it; nothing here depends on that tooling.

## Why the ladder exists

The ladder is not a generic scorecard. It is **the prerequisite chain for delegating a
mission** — the process in [METHODOLOGY.md](METHODOLOGY.md), which is what Level 5
looks like in practice. That process has hard dependencies on the lower rungs:

| METHODOLOGY.md requires | Pillar | Level |
| --- | --- | --- |
| `services.yaml` canonical build/test commands | Build System | 1–2 |
| per-feature `verificationSteps` | Testing | 1 |
| validators judging against a linter and type checker | Style & Validation | 1 |
| `AGENTS.md` and `best-practices/` | Documentation | 2–3 |
| worktrees needing identical environments | Development Environment | 2 |
| validators diagnosing runtime failures | Debugging & Observability | 3 |

A Level 1 repository cannot be missioned. The validators have nothing to judge
against, the workers have no test command, and every failure reduces to "it didn't
work" with no way to find out why. Climbing the ladder is how you earn the right to
delegate larger work.

## The five levels

| Level | Name | What it means |
| :--- | :--- | :--- |
| **1** | Functional | Code runs, but setup is manual and validation isn't automated. |
| **2** | Documented | Workflows are written down and some automation is in place. |
| **3** | Standardized | Processes are defined, documented, and enforced automatically. |
| **4** | Optimized | Fast feedback loops and measured, data-driven improvement. |
| **5** | Autonomous | Requirements decompose automatically into parallelized execution. |

**Progression is gated:** pass 80% of a level's criteria to unlock the next. Every
repository starts at Level 1. The gate matters — Level 3 automation built on a repo
whose tests don't run locally produces confident, wrong signals.

**Two scopes:** *repository* criteria are evaluated once (CODEOWNERS exists, branch
protection is on); *application* criteria are evaluated per app in a monorepo (each app
has a linter, each app has unit tests). Monorepo scores read as `3 / 4`.

## The nine pillars

| Pillar | Why it matters for agents |
| :--- | :--- |
| **Style & Validation** | Linters and type checkers catch obvious errors instantly, so agents don't spend cycles on syntax and style. |
| **Build System** | Deterministic commands let an agent verify a change compiles before committing. No guessing at flags. |
| **Testing** | Fast tests are the feedback loop. Without them an agent cannot tell whether its change worked. |
| **Documentation** | Tribal knowledge written down. Agents cannot ask the person who "just knows." |
| **Development Environment** | Reproducible environments remove "works on my machine" — and parallel worktrees make this non-optional. |
| **Debugging & Observability** | Turns "it failed" into "it failed because X was null when calling Y." Agents cannot read a dashboard over someone's shoulder. |
| **Security** | Guardrails let agents move fast safely: branch protection, secret scanning, ownership. |
| **Task Discovery** | Structure that lets agents find and scope work: issue templates, labels, conventions. |
| **Product & Experimentation** | Signals about whether shipped work actually mattered. |

## Criteria

Legend for **Ships**: ✅ provided by this template · ⚙️ scaffolded, you fill it in ·
📋 you must add it (project- or host-specific).

### Level 1 — Functional

| Criterion | Pillar | Ships | What you do |
| :--- | :--- | :--- | :--- |
| README explains what it is and how to run it | Documentation | ⚙️ | Copy `README.template.md` to `README.md` and fill it in. Don't inherit the template's own README. |
| Linter configured | Style & Validation | 📋 | Add one; declare it as `commands.lint`. |
| Formatter configured | Style & Validation | 📋 | Add one; declare it as `commands.format-check`. |
| Type checker configured | Style & Validation | 📋 | Add one if the language has one; declare `commands.typecheck`. |
| Unit tests exist | Testing | 📋 | Declare `commands.test`. See [best-practices/testing.md](best-practices/testing.md). |
| Tests runnable locally with one command | Testing | ⚙️ | Fill in `services.yaml`. |
| Build command documented | Build System | ⚙️ | Fill in `commands.build`. |
| Dependencies pinned | Build System | 📋 | Commit a lockfile. |

### Level 2 — Documented

| Criterion | Pillar | Ships | What you do |
| :--- | :--- | :--- | :--- |
| `AGENTS.md` with boundaries and conventions | Documentation | ✅ | Fill in the bracketed placeholders. |
| Canonical command contract | Build System | ✅ | [`services.yaml`](services.yaml) — fill in. |
| Coding standards written down | Documentation | ✅ | [`best-practices/`](best-practices/) — seeded with SOLID and testing. |
| Devcontainer or equivalent | Dev Environment | ✅ | [`.devcontainer/`](.devcontainer/) — adjust the base image. |
| Environment template | Dev Environment | 📋 | Add `.env.example` with names, never values. `.gitignore` already excludes `.env`. |
| Local services documented | Dev Environment | ⚙️ | Fill in `services:` in `services.yaml`, with health checks. |
| Pre-commit hooks | Style & Validation | 📋 | Wire the `services.yaml` commands into a hook. |
| Branch protection | Security | 📋 | Host setting. Protect `main` against force-push and history rewrites; see the note on missions below. |
| PR template | Task Discovery | 📋 | Human contribution surface — see the note below. |
| Conventional commits | Documentation | ✅ | Stated in `AGENTS.md`. |

### Level 3 — Standardized

| Criterion | Pillar | Ships | What you do |
| :--- | :--- | :--- | :--- |
| Integration tests exist | Testing | ⚙️ | Declare `commands.test-integration`, separate from unit. |
| CI runs lint, types, and tests | Style & Validation | 📋 | Your pipeline, executing the `services.yaml` keys. |
| Project-specific rules enforced by tooling | Style & Validation | 📋 | Off-the-shelf linters catch generic problems; your local standards need local rules. This is what "enforced automatically" means at this level. |
| Secret scanning | Security | 📋 | Enable on the host or add a scanner. |
| CODEOWNERS | Security | 📋 | Add one; it is how review routes without a human triaging. |
| Structured logging | Observability | 📋 | Machine-parseable, with correlation ids. |
| Metrics collection | Observability | 📋 | Instrument the paths that matter. |
| Distributed tracing | Observability | 📋 | Needed where a failure spans services. |
| Issue templates and labels | Task Discovery | 📋 | Enough structure for an agent to scope work. |
| Coverage measured and enforced | Testing | 📋 | A threshold that fails the build. |

### Level 4 — Optimized

| Criterion | Pillar | Ships | What you do |
| :--- | :--- | :--- | :--- |
| CI feedback under ~10 minutes | Testing | 📋 | Cache, parallelize, split slow suites. |
| Flaky test detection | Testing | 📋 | Track and quarantine; a flaky suite destroys an agent's signal. |
| Regular deployment | Build System | 📋 | Small changes, shipped often. |
| Error tracking with alerting | Observability | 📋 | Failures surface without someone watching. |
| Product analytics | Product | 📋 | Instrument usage. |
| Experiment infrastructure | Product | 📋 | Flags, cohorts, measurement. |
| Docs verified fresh | Documentation | 📋 | Docs that drift become traps agents fall into. |

### Level 5 — Autonomous

| Criterion | Pillar | Ships | What you do |
| :--- | :--- | :--- | :--- |
| Requirements decompose into parallel execution | — | ✅ | [METHODOLOGY.md](METHODOLOGY.md) |
| Correctness defined before implementation | Testing | ✅ | The validation contract. |
| Independent validation of completed work | Testing | ✅ | Scrutiny and user-testing validators. |
| Defects feed back into standards | Documentation | ✅ | Lessons consolidated into `best-practices/`. |
| Standards graduate into automated checks | Style & Validation | ✅ | Rules that can be mechanized become tooling and leave the prose set; proposals surface at milestone boundaries without blocking work. |
| Mission state cannot desync from history | — | ✅ | Queues that drain; see [METHODOLOGY.md](METHODOLOGY.md). |

## Agents and humans are different surfaces

The Task Discovery pillar asks for PR and issue templates. Missions **don't use pull
requests** — validators are the review gate, and integration is a rebase
([METHODOLOGY.md](METHODOLOGY.md)). These coexist without conflict once you name which
surface is which:

- **Human surface:** PR template, issue templates, CODEOWNERS, review requirements.
  For people contributing by hand.
- **Agent surface:** `AGENTS.md`, `services.yaml`, `best-practices/`, the validation
  contract. For missions.

Keep both. Just don't let an agent conclude it should open a PR because a template
exists, and don't let a human conclude the mission loop skipped review because there
wasn't one.

**Branch protection needs the same split.** Missions commit to `main` directly, so a
rule requiring a pull request for every change blocks the mission loop outright. Protect
what actually matters — no force-push, no history rewrite, required status checks — and
scope any PR requirement to human contributors. If your host can't express that, the
honest options are to require PRs and accept that missions run behind one, or to leave
`main` unrestricted for the mission runner's identity and rely on validators plus the
pre-integration checks in [METHODOLOGY.md](METHODOLOGY.md) as the gate. Pick knowingly;
don't discover it when the first mission fails to commit.

## This template ships no CI

Every criterion above that lives in a pipeline is marked 📋 on purpose. Pipelines are
too host- and stack-specific to template usefully, and a generic one tends to get
copied and left broken. `services.yaml` is the integration point: declare your commands
once, and have both your pipeline and your agents read them, so the two cannot drift.

## Using this checklist

1. Score honestly — a criterion that exists but doesn't run is not passing.
2. Fix the lowest unmet level first. The gate exists because higher-level automation
   built on a broken foundation produces confident, wrong answers.
3. Re-score after each milestone. Readiness decays.
4. At Level 3–4, start delegating missions ([METHODOLOGY.md](METHODOLOGY.md)) and let
   the lessons loop raise the rest.

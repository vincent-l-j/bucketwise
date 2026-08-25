# best-practices/

Durable rules that workers read before writing code and validators read before
judging it. One file per topic, each short enough to be read in full.

## The shape of a rule

```markdown
### Short imperative title

Rule: what to do, stated so a reader can comply without further context.
Why: the concrete failure that motivated it.
Check: how to tell whether it was followed — as mechanical as you can make it.
```

`Check:` carries the most weight. Write it so that verifying compliance doesn't require
re-deriving the rule's intent, and so that a reader can tell whether a machine could run
it instead — that judgment is what promotes a rule out of this directory entirely.

**Write `Why:` as self-contained prose.** Never cite a mission artifact id
(`VAL-AUTH-001`, a lesson id, a feature id). Those name files that get deleted when
their work completes; a rule lives forever, so a citation would dangle. Describe the
failure instead — "an invoice service that constructed its payment client inline
couldn't be tested without network access" — which is more useful to a reader anyway.

## How rules get here

Rules are **promoted from lessons**, not written speculatively. When a validator finds
a defect, the orchestrator records a lesson under `mission/lessons/`. At the end of a
milestone it consolidates:

- Recurring across missions or features → promote to a rule here.
- One-off, or already caught by a test or linter → delete the lesson. A rule nobody
  will violate twice is noise.
- Overlaps an existing rule → **merge into it**. Prefer sharpening a rule you have
  over adding one you don't.

Either way the lesson file is deleted. Its content now lives in a rule, or nowhere.

## How rules leave

A rule here is staged, not permanent. The `Check:` line is the ladder: prose judgment,
then a mechanical procedure, then an automated check wired into `services.yaml`.

**When a rule becomes an automated check, delete it from this directory** and put its
`Why:` into the check's failure message. Keeping both leaves a prose copy that can drift
from what the tool actually enforces, and it spends space that belongs to rules no tool
can check. A failure message naming the offending line is read more carefully than a
document read before the mistake was imaginable.

Proposing a check is not the same as building one — proposals go to
`mission/proposals/` and never block a mission. See
[Automating a rule](../METHODOLOGY.md#automating-a-rule) for the admission bar, which
matters: a check that fires on correct code gets suppressed, and suppression spreads.

This directory therefore shrinks as tooling grows, and what remains is the rules that
need judgment. That residue is the reason validators exist.

## Keeping this readable

This directory must stay small enough that reading all relevant entries is realistic
before every feature. If a topic file grows past roughly a screen, that is a signal to
consolidate, not to split further. Rules that no longer apply get deleted — a stale
rule is worse than a missing one, because agents follow it.

## Seeded baseline

- [solid.md](solid.md) — object-oriented design principles
- [testing.md](testing.md) — what makes a test worth having

Add topics your stack demands (concurrency, migrations, API versioning) as real
failures motivate them.

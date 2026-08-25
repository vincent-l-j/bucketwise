# SOLID

Five design principles for code with objects or modules. They are the seeded
baseline: not promoted from a lesson, but assumed until a project shows they don't
apply. Each has a mechanical check, because a principle nobody can verify is a slogan.

### Give each unit one reason to change

Rule: a class or module answers to a single concern. If describing what it does needs
"and," split it.
Why: a service that both computed pricing and formatted invoices had to be modified —
and re-tested — every time either the tax rules or the PDF layout changed, so
unrelated work kept colliding in one file.
Check: name the unit's one responsibility in a sentence without "and." Look at its
imports: if they span unrelated domains (HTTP parsing plus decimal arithmetic plus
template rendering), it has more than one job.

### Extend behavior without editing what works

Rule: add new cases by adding code, not by opening a working file and inserting a
branch into a conditional over types.
Why: every new payment method meant another arm in the same `if` chain, and each edit
risked the methods that already shipped — a growing regression surface for work that
should have been additive.
Check: adding a variant touches new files and a registration point, not the body of an
existing conditional. A `switch` over a type tag that grows with each feature is the
smell.

### Subtypes must be usable through the base

Rule: anything accepting a base type works with any subtype, without checking which
one it got. No override that throws on a method the base promises.
Why: a read-only collection that inherited from a mutable one raised on `append`, so
every caller had to know the concrete type — which defeats the point of accepting the
base type at all.
Check: no `isinstance`/`instanceof` on your own hierarchy in calling code. No override
whose body is "not supported." Run the base type's tests against each subtype.

### Keep interfaces narrow

Rule: consumers depend only on the methods they call. Several small interfaces beat
one broad one.
Why: a broad service interface forced every test double to stub a dozen unused methods,
so tests broke whenever an unrelated method was added and people stopped writing them.
Check: count the methods a caller actually uses. If a test double needs stubs the test
never exercises, the interface is too wide.

### Depend on abstractions, not concretions

Rule: modules own the interface they consume; they don't import a concrete
implementation across a layer boundary. Dependencies are passed in, not constructed
inside.
Why: an invoice service that constructed its payment client inline couldn't be tested
without network access, and the failure path was unreachable, so retry logic shipped
unverified.
Check: no vendor SDK or driver imported outside the adapter layer. Every external
dependency arrives through a constructor or function parameter. A unit test needs no
network, no clock, and no filesystem.

## When these don't apply

These are heuristics for managing change, not laws. A script that runs once, a pure
function, or a data class does not need five principles applied to it. The cost of
indirection is real — an abstraction with exactly one implementation and no test
double is usually premature. Apply them where change is actually likely.

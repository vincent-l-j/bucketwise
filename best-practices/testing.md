# Testing

Tests are how an agent learns whether its change worked. Their quality sets the
ceiling on how much work can be delegated safely.

### Write the test before the implementation

Rule: the test exists and fails for the right reason before the code that satisfies it.
Why: tests written afterwards describe what the code happens to do, including its bugs.
A test that has never failed has never been shown to detect anything.
Check: the test fails on a fresh checkout without the implementation, and the failure
message names the missing behavior rather than an import error.

### Name tests after behavior, never after an id

Rule: `test_login_with_valid_credentials_redirects_to_dashboard`, not
`test_VAL_AUTH_001` or `test_ticket_4471`.
Why: spec ids and ticket numbers name artifacts that get deleted or archived once the
work completes; the test outlives them, and a reader who greps for the id finds
nothing. The behavior is what a failure needs to communicate at 3am.
Check: read the test name alone. It should say what broke without opening anything.

### Assert on behavior, not on implementation

Rule: exercise the public surface and assert on observable results. Don't assert on
private methods, call counts, or internal shape unless the interaction *is* the
contract.
Why: tests that assert how a function works break on every refactor while catching no
real defect, which teaches people to update tests reflexively until they stop reading
what they assert.
Check: could you rewrite the implementation entirely, keeping behavior, and have the
test still pass? If not, it is testing structure.

### Keep the unit loop fast

Rule: the unit suite runs in seconds and needs no network, database, clock, or
filesystem. Anything slower is an integration test and is declared separately in
`services.yaml`.
Why: agents iterate by running tests. A suite that takes minutes turns every attempt
into a stall, and a suite that needs a live service fails for reasons unrelated to the
change under test.
Check: `test` and `test-integration` are separate commands. The unit suite passes with
the network off.

### One reason to fail per test

Rule: a test asserts one behavior. Multiple assertions are fine when they describe one
outcome; multiple *scenarios* belong in separate tests.
Why: when a test with six unrelated assertions fails on the second, the remaining four
never run, so a single failure hides the rest and each fix reveals another.
Check: the test name describes one scenario. No branching or looping over cases inside
the test body — use the framework's parameterization instead.

### Test the failure paths

Rule: error handling, retries, and timeouts need tests as much as the happy path.
Why: failure paths are where untested code concentrates, because triggering them takes
deliberate effort — and they run precisely when the system is already in trouble.
Check: every `catch`, retry, and fallback branch is reached by some test. Dependencies
are injected, so a test can force them to fail.

### Never disable a test to make a suite pass

Rule: a failing test is either a real defect or a wrong test. Fix the code, or fix the
assertion and say why in the commit. Don't skip, comment out, or loosen it to green.
Why: a skipped test is a silent gap that reads as coverage, and the reason for skipping
is lost within a week.
Check: no new skip markers in a diff without a linked explanation in the commit body.

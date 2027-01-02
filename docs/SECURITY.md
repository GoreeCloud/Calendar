# Security

Internal document revision: rev.5. External version: 0.1.0. Last edited: 2027-01-02T14:00:34+00:00.

## What is built in today

- **Rules from outside are not trusted.** The recurrence engine refuses what is unknown, repeated, out of range or forbidden.
- **Files from outside are limited** in size, lines and depth, and broken ones are refused. When a file is written, a value can't break out of its line.
- **A time zone can't stall the program.** Parts, rules and changes are limited, and only yearly rules are accepted.
- **Events share one limit.** Thousands of events that are each allowed can't add up to a program that hangs. One bad event does not take the others with it.
- **No question runs without an end.** Text, results and work are limited. A rule that names every second of a year is refused after about 9 MB of memory, instead of filling 248 MB.
- **No guessing between clocks.** A whole day, a floating time and a UTC time are never mixed.
- **The web app** loads nothing from elsewhere, runs only the scripts of its own build, and keeps nothing but the chosen look. Text from a calendar is only ever shown as text. Files for use without a connection are checked against their SHA-256 before they are kept.
- **The connection to a server** sends a password only encrypted or to the same computer, follows no redirect, and takes no answer about another place. Answers are read by a strict reader with limits for size and depth. The database can be read only by the person whose program made it. It is not encrypted.
- **The repository:** CI uses pinned actions and a pinned compiler, and may only read. `main` needs a pull request and both checks, also from administrators. Secret scanning and private vulnerability reports are on.

There is no server, sign-in, storage or network code yet, so nothing below is in place.

## What the product needs

The project requires threat model for guest bookings, cross-user isolation, malicious ICS/recurrence, compromised provider, sync replay, reminder leakage and lost devices. Identity OIDC/PKCE, passkeys/MFA where available, revocable device sessions, scoped API/MCP tokens, ACL per calendar/event/operation, CSRF/CSP, TLS, validation, rate limits, bounded parsing, SSRF protections for feeds (DNS rebinding/private IP/redirect restrictions), invitation spam isolation, safe attachments, encrypted credential references, secrets never in logs/source. Public booking endpoint isolated from admin API; limit holds, verify guest where required and never disclose busy event details. Audit security events with minimized content, separate opt-in analytics. Pin dependencies and CI actions, SBOM, vulnerability/secret scans, signed builds, self-review exact revision, protected branches, PR and checks; private vulnerability reporting. No custom crypto. Test revocation, authorization, race, injection, crash and restore. No actual production exposure without qualification.

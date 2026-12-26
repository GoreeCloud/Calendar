# Known issues and limitations

Internal document revision: rev.1. External version: 0.1.0. Last edited: 2026-12-26T17:39:52+00:00.

Recurrence works on the wall clock only: an event with a time zone needs its zone resolved first, which is not built ([Codi #45](https://github.com/GoreeCloud/codi/issues/45)). No Calendar runtime yet, so no runtime defects are asserted. Blockers: DAV production migration not qualified; MIPS readiness per integration unverified; external provider capability and authentication restrictions; strict E2EE versus CalDAV/server automation; atomic booking across unrelated providers impossible without compatible transactions; source-level dependency audit pending; platform-specific native build and device availability unverified. Proposed icon, route and names not approved brand assets or provisioned infrastructure.

Codi suitability must be qualified before selecting implementation fallback; no language exception granted.

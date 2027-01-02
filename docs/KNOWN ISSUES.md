# Known issues and limitations

Internal document revision: rev.3. External version: 0.1.0. Last edited: 2027-01-02T08:31:37+00:00.

Time zones work only when the calendar file carries them. A zone that is known only by its name can't be used yet ([Codi #45](https://github.com/GoreeCloud/codi/issues/45)). The web app keeps nothing: what somebody adds is gone when the page is closed. It can’t change an event yet, only add and delete, and it starts a week on Sunday and shows times with AM and PM for everybody. Blockers: DAV production migration not qualified; MIPS readiness per integration unverified; external provider capability and authentication restrictions; strict E2EE versus CalDAV/server automation; atomic booking across unrelated providers impossible without compatible transactions; source-level dependency audit pending; platform-specific native build and device availability unverified. The icon is the official one. The proposed route is not provisioned.

Codi suitability must be qualified before selecting implementation fallback; no language exception granted.

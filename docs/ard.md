# Architecture Requirements Document (ARD)

## Document Metadata

- **Product/Application:** To-Do List Tracker
- **Version:** 1.0

---

## 1. Architecture Summary

**FEAT-001 — Daily Task Tracking Demo** is a single React application served as static files over HTTPS. The browser handles demo sign-in, task management, search, and overdue calculations. IndexedDB stores the current workspace and shared sign-in state; BroadcastChannel tells other same-origin tabs when to reread that state. No application backend is deployed. The visible demo credentials control what the application shows; they do not protect real business data.

## 2. Architecture Drivers

- **PRD-FR-001** — Display and accept one public demo credential pair, guard dashboard navigation, and initialize representative fictional tasks on first sign-in.
- **PRD-FR-002, PRD-FR-003, PRD-FR-004** — Validate task changes, confirm deletion, and support completion and reopening without losing edits across tabs.
- **PRD-FR-005, PRD-FR-006** — Search titles within the selected status filter, keep counts workspace-wide, and determine overdue status using the browser's local date.
- **PRD-FR-007** — Keep sign-in through refresh, share sign-out across tabs, and retain task changes in the same browser, including an intentionally empty workspace.
- **PRD-NFR-001** — Process credentials and task data in the browser without transmitting them to a server. Label the demo for sample data only.
- **CON-001, CON-002** — Browser-only demo with no backend or paid services, one persona, and one sample workspace.

## 3. Architecture Principles

1. Keep task contents and credential submissions in the browser; the host distributes static assets only.
2. Treat committed browser storage as authoritative. Show a change as saved only after its transaction commits.
3. Reuse established repository and platform patterns where appropriate.
4. Keep presentation, orchestration, domain, integration, and persistence concerns separated.

## 4. System Context

### 4.1 Actors

- **PERSONA-001 — Small-Business Task Owner:** Signs in using the displayed pair and manages fictional tasks in one browser workspace, potentially across several tabs.
- **Company demo owner:** Controls the hosting account, publishes the static application, and diagnoses walkthrough issues with local browser tools and manual site checks.

### 4.2 External Systems

| ID | System | Purpose | Interface | Owner |
|---|---|---|---|---|
| EXT-001 | Free HTTPS static host; provider TBD (ARC-OQ-001) | Deliver the application entry page and static assets | File delivery over HTTPS (ARD-API-001) | Company-controlled hosting account |

No external identity provider, database service, API, or telemetry service is integrated. IndexedDB and BroadcastChannel are browser platform APIs, not external services.

## 5. Technology Stack

| Layer | Technology | Version/Constraint | Rationale |
|---|---|---|---|
| Frontend | React | Use the repository-supported React stack | Standard frontend stack for generated applications; renders login and dashboard and coordinates local operations. |
| Backend | FastAPI | Use the repository-supported FastAPI stack where a backend is in scope; no backend is implemented or deployed for this demo | FastAPI remains the mandated backend technology, but CON-001 rules out a runtime backend for this release. |
| Data | IndexedDB and BroadcastChannel | Current desktop Chrome and Edge; IndexedDB schema and channel contract are versioned | IndexedDB commits shared state atomically; BroadcastChannel signals same-origin tabs to reread it. |
| Hosting | Free HTTPS static host; provider TBD (ARC-OQ-001) | Company-controlled account; local development server for development | Delivers the walkthrough without backend services or route rewrite rules. |

## 6. Logical Architecture

### 6.1 Components

#### COMP-001 — React Login and Dashboard

- **Responsibility:** Render visible demo credentials, login feedback, task details and controls, delete confirmation, status filters, title search, summary counts, and sign-out and storage-error states. Guard hash navigation before displaying task data.
- **Inputs:** User actions, hash navigation, committed workspace data, domain results, and sign-in and storage outcomes.
- **Outputs:** UI state, task commands, sign-in and sign-out commands, and navigation.
- **Dependencies:** COMP-002 and COMP-003.
- **Repository Area:** React presentation layer; exact path TBD (ARC-OQ-004).

#### COMP-002 — Workspace Orchestration and Task Rules

- **Responsibility:** Verify demo credentials locally; validate task inputs; coordinate initialization and changes; derive the filtered task list, overdue indicators, and summary counts from committed state.
- **Inputs:** UI commands, the browser's local calendar date, and committed task and sign-in snapshots.
- **Outputs:** Validated storage operations, dashboard view data, and validation, conflict, or session outcomes.
- **Dependencies:** COMP-003.
- **Repository Area:** React application and domain modules; exact paths TBD (ARC-OQ-004).

#### COMP-003 — Browser Persistence and Tab Synchronization

- **Responsibility:** Store the current workspace and sign-in state; enforce transactional session and task revision checks; publish and consume change notifications; report storage failures.
- **Inputs:** Reads, validated writes, expected task revisions and sign-in generations, browser lifecycle events, and same-origin notifications.
- **Outputs:** Committed state, operation outcomes, and change notifications containing no task data or credentials.
- **Dependencies:** IndexedDB and BroadcastChannel.
- **Repository Area:** React browser integration and persistence modules; exact paths TBD (ARC-OQ-004).

### 6.2 Data Flow

1. The browser loads static files from EXT-001. COMP-001 reads the hash route and waits for COMP-003 to verify local sign-in state before showing the dashboard. If signed out, it shows login instead.
2. COMP-002 checks the submitted credentials locally. On success, COMP-003 commits shared sign-in state and, only if the workspace has never been initialized, commits the seed tasks in the same transaction. Seeds include a pending task due before the initialization date, a pending task not yet overdue, and a completed task.
3. For a task mutation, COMP-002 validates the input and COMP-003 checks the current sign-in generation and, where applicable, the expected task revision within the same transaction that writes the change. After commit, the initiating tab updates and other tabs receive an invalidation notice and reread IndexedDB.
4. COMP-002 derives counts from all tasks. It derives the visible list separately by applying the selected status and case-insensitive title substring search together. Overdue is derived from Pending status and a date-only comparison with the browser's local calendar date; it is recalculated on dashboard entry and refresh.
5. Sign Out hides dashboard data in the initiating tab. COMP-003 commits signed-out state without deleting tasks, then notifies other tabs, which recheck state and hide the dashboard. If the write fails, the initiating tab remains locked, reports that shared sign-out could not be confirmed, and offers retry.

## 7. Architecture Decisions

### ARD-DEC-001 — Static React Deployment and Hash Routing

- **Status:** Accepted
- **Related Requirements:** PRD-FR-001, PRD-FR-007, PRD-NFR-001

**Decision**

Deploy only the React static build to a free HTTPS host under company control. Use hash-based navigation, including `#/dashboard`, and check sign-in on initial load, route changes, and restored pages. Use a local development server for development. Do not deploy FastAPI for this release.

**Rationale**

A direct dashboard link must work without host-side rewrite rules or an application backend.

**Consequences**

- The hash is visible in the URL and is handled by the browser. Browser Back and direct navigation cannot substitute for a current sign-in check.
- Saved state is bound to the browser profile and origin; local development and the hosted demo do not share state.

**Alternatives Considered**

- Clean paths with host rewrites — not selected because static delivery should not depend on rewrite support.
- Local-only delivery — not selected because the walkthrough will use a hosted HTTPS site.

### ARD-DEC-002 — Transactional Browser Storage and Cross-Tab State

- **Status:** Accepted
- **Related Requirements:** PRD-FR-001, PRD-FR-002, PRD-FR-003, PRD-FR-004, PRD-FR-007, PRD-NFR-001

**Decision**

Use IndexedDB as the source of truth for tasks, workspace initialization, and demo sign-in. Use BroadcastChannel to notify all same-origin tabs of committed changes. Permit edits in every tab. Check the task revision and sign-in generation in the write transaction; reject stale operations without silently overwriting or recreating a task. Keep a stale edit draft visible while the session remains signed in. If the task still exists, let the user reload the latest version and reapply edits; if it was deleted, explain that it cannot be reloaded and do not restore it.

**Rationale**

A transaction makes the checks and write atomic. Refresh can recover committed state even if a tab missed a notification.

**Consequences**

- Recheck committed state on opening, restoring, or refocusing the dashboard; do not rely solely on notifications. Invalidate pending drafts and hide dashboard data when the shared sign-in ends or changes generation.
- Block operations that cannot be persisted and show a clear local error. On failed sign-out, keep the initiating tab locked and offer retry without claiming other tabs signed out. A failed commit does not change the shared state; a reload can recover the prior persisted sign-in unless sign-out was committed.
- Store no audit history. Clearing browser storage removes the workspace and sign-in state.

**Alternatives Considered**

- `localStorage` with Web Locks and storage events — not selected; IndexedDB provides the shared transaction boundary for state checks and writes.
- Single editable tab or explicit stale overwrite — not selected because every tab can edit, but no tab may overwrite a version it did not read.
- Temporary in-memory workspace on write failure — not selected because it would make unsaved changes appear persistent.

### ARD-DEC-003 — Derive Task Views From Committed Data

- **Status:** Accepted
- **Related Requirements:** PRD-FR-002, PRD-FR-003, PRD-FR-004, PRD-FR-005, PRD-FR-006

**Decision**

Evaluate validation, status transitions, date-only overdue rules, title search, filters, and counts in the browser domain layer. Store task fields rather than derived overdue flags, filtered lists, or summary counts. New tasks start Pending; edits preserve status unless the user uses the status action.

**Rationale**

Deriving both views from the same committed snapshot keeps counts consistent after edits and lets the overdue result change when the local date changes, without rewriting tasks.

**Consequences**

- Search and filters affect only the visible list. A Pending task due today is not overdue; a Completed task is never overdue.
- Browser calendar settings determine the local date. Default task ordering remains open (ARC-OQ-003).

**Alternatives Considered**

- Persisted overdue flags and counters — not selected because calendar changes, edits, and concurrent updates could make them stale.

### ARD-DEC-004 — Local-Only Diagnostics

- **Status:** Accepted
- **Related Requirements:** PRD-NFR-001

**Decision**

Use on-screen errors, browser developer tools, and manual hosted-site checks. Add no remote application telemetry or local audit history.

**Rationale**

The demo owner can diagnose the walkthrough without sending task contents or credentials outside the browser.

**Consequences**

- Runtime failures are investigated in the affected browser; there is no centralized application history, trace, or alert stream.

**Alternatives Considered**

- Host-provided availability alerts — not selected for the walkthrough; use manual checks.

## 8. API and Integration Architecture

No application network API is exposed. The active interfaces are static files and an internal browser event.

### ARD-API-001 — Static Application Delivery

- **Type:** File
- **Operation/Topic:** `GET` application base path and its referenced static assets. `#/dashboard` remains client-side.
- **Provider:** EXT-001
- **Consumers:** Supported desktop browsers running COMP-001
- **Authentication:** No host-side demo authentication. COMP-002 checks the public demo pair locally.
- **Versioning:** The entry page and referenced assets are published as one compatible release bundle.

**Request/Input Contract**

Standard HTTPS file requests for the entry page and assets. No credentials, task fields, or database state in URLs, headers, or request bodies.

**Response/Output Contract**

HTML entry page and referenced React assets. No workspace data is returned by the host.

**Error Handling**

File requests are safe to retry. Unavailable or missing assets are diagnosed by reloading and checking browser network tools and the published site. The app does not fall back to a backend route.

### ARD-API-002 — Same-Origin State Invalidation

- **Type:** Event
- **Operation/Topic:** `todo-demo-state-v1` (proposed channel name; assumption)
- **Provider:** COMP-003 in the committing tab
- **Consumers:** COMP-003 in other tabs on the same origin
- **Authentication:** Browser same-origin isolation; notifications are not authorization evidence.
- **Versioning:** The versioned channel identifies the payload contract.

**Request/Input Contract**

A post-commit notification identifying workspace state, sign-in state, or both as changed. Do not include credentials, task records, or drafts.

**Response/Output Contract**

No response or acknowledgment. A receiver rereads the authoritative state from IndexedDB, checks sign-in, then updates or hides the dashboard.

**Error Handling**

Ignore malformed notices. Duplicate notices are safe because they trigger rereads, not writes. A missed notice is reconciled on the next dashboard open, restore, or focus. If a receiver cannot verify sign-in, it does not show task data. A failed transaction does not produce a change notification.

## 9. Data Architecture

### DATA-001 — Task

- **Purpose:** Store the current task: stable ID, title, optional description, date-only due date, Low/Medium/High priority, Pending/Completed status, and revision for conflict checks. Validate a nonblank title, valid calendar date, and allowed priority on creation and edit.
- **System of Record:** Origin-scoped IndexedDB task records.
- **Classification:** Internal (assumption); fictional user-entered data only, not suitable for sensitive data.
- **Retention:** Until confirmed deletion or removal of the origin's browser data. No version history or remote copy.
- **Key Relationships:** Belongs to the single demo workspace (DATA-002). The revision changes with saved edits and status changes.

### DATA-002 — Workspace Initialization State

- **Purpose:** Distinguish an uninitialized workspace from a previously initialized workspace with no tasks. Commit the initialization marker together with the initial seed tasks.
- **System of Record:** Origin-scoped IndexedDB workspace metadata.
- **Classification:** Internal (assumption); application metadata only.
- **Retention:** Until the origin's browser data is cleared or otherwise removed by the browser. Deleting all tasks does not delete the marker.
- **Key Relationships:** One workspace with zero or more DATA-001 records. Independent of sign-out.

### DATA-003 — Shared Demo Sign-In State

- **Purpose:** Store the current signed-in or signed-out state and a generation used to invalidate commands created before a sign-in transition. Do not store submitted credentials.
- **System of Record:** Origin-scoped IndexedDB sign-in metadata.
- **Classification:** Internal (assumption); demo UI state, not a production session secret.
- **Retention:** Only the current state is kept. Sign-out replaces the active state; browser data removal clears it.
- **Key Relationships:** Shared by same-origin tabs in the same browser profile. Guards access to DATA-001 and DATA-002 through the application UI.

### Data Migration

- **Required:** No.
- **Approach:** No import of business tasks and no legacy store migration. Initialize fictional seeds only when the workspace has never been initialized. Use IndexedDB schema versioning to manage the local database structure.

## 10. Security Architecture

### ARD-SEC-001 — Public Demo Credentials and Local-Only Data

- **Related Requirements:** PRD-FR-001, PRD-FR-007, PRD-NFR-001

The implementation must:

- Label the credentials as demo credentials and tell the user to enter sample data only. Check the displayed pair locally and show an error for an invalid pair.
- Withhold dashboard data until persisted sign-in is verified. Recheck on signed-out direct navigation, browser Back and restored pages, cross-tab state notifications, and before committing task mutations.
- On sign-out, remove task data from the rendered dashboard and clear in-memory dashboard and draft state. If persistence fails, keep that tab locked and clearly distinguish unconfirmed shared sign-out from success.
- Render task text as text. Serve the hosted build over HTTPS.

The implementation must not:

- Transmit credentials or task contents to the static host, an analytics service, or any other server. Do not include them in routes, notifications, or diagnostic logs.
- Treat the public credential pair or the client-side route guard as protection for real business data. The demo does not protect data from someone with access to the browser profile or developer tools.

### Security Controls

- **Authentication:** One public demo pair verified in React; no identity provider, user registration, or production authentication. Exact literals are TBD (ARC-OQ-002).
- **Authorization:** One signed-in demo workspace, no roles. Gate rendering and mutations using the verified local sign-in state and current generation.
- **Secrets Management:** No runtime application secrets. The visible pair is public configuration; hosting account credentials remain outside the browser bundle and under company control.
- **Encryption:** HTTPS protects static delivery in transit. No application-level encryption at rest for fictional tasks or metadata in IndexedDB; no task or credential submission is transmitted.
- **Audit Logging:** No local or remote audit history; store current state only.
- **Dependency/CVE Scanning:** Enforced by BuildIQ's build checks
- **SBOM:** Not in scope for now

## 11. Reliability, Performance, and Scalability

### ARD-OPS-001 — Search and Filter Responsiveness

- **Target:** With 100 sample tasks, show updated search or filter results within 200 ms on current desktop Chrome and Edge.
- **Validation Method:** In each supported browser, load a 100-task fixture and measure from input or filter selection to the rendered updated list. Verify that workspace-wide counts do not change when only the view changes.

### ARD-OPS-002 — Cross-Tab Convergence

- **Target:** With 100 sample tasks, reflect a saved change in another open, runnable same-origin tab within 1 second of commit on current desktop Chrome and Edge. Restored or suspended tabs reconcile before revealing dashboard state on return.
- **Validation Method:** In each browser, measure elapsed time from transaction completion in one tab to updated content in the second tab. Exercise creation, edits, status changes, and deletion. Separately verify that a committed sign-out hides the dashboard in both tabs and that a tab restored after sign-out does not reveal tasks.

### ARD-OPS-003 — Persistence and Conflict Handling

- **Target:** Each successful mutation is present after refresh and re-sign-in. For each stale revision, missing task, or simulated write failure in the verification scenarios, no failed write is shown as saved and the last committed workspace remains intact. A failed sign-out hides the initiating tab's dashboard and is reported as unconfirmed.
- **Validation Method:** Race edits, status changes, and deletion across two tabs; verify the stale draft behavior and absence of task resurrection. Inject storage-access and transaction failures, then verify blocked actions, sign-out retry, and restoration of committed state. Delete all tasks, refresh, and sign in again to verify that seeds do not return.

## 12. Observability

- **Logging:** On-screen validation, conflict, and storage errors. Diagnose locally with developer tools; no retained application event log or remote telemetry.
- **Metrics:** Use local timing and browser performance tools to validate ARD-OPS-001 and ARD-OPS-002. No runtime metrics collection service.
- **Tracing:** No application tracing service. Diagnose UI, network, and storage behavior in the affected browser.
- **Alerting:** No automated application alerts. The demo owner performs manual availability and walkthrough checks on the hosted site.
- **Sensitive Data Restrictions:** Do not emit credential values, task contents, or drafts in diagnostics or external requests. Use fictional data for walkthroughs and troubleshooting.

## 13. Deployment Architecture

- **Environments:** Local development server; local verification in current desktop Chrome and Edge using isolated browser profiles; free hosted HTTPS walkthrough. No separate staging or production workspace (assumption).
- **Deployment Model:** Publish the repository-supported React static output to EXT-001. Use base-path-compatible asset references and client-side hash routes. No FastAPI process, remote database, or host-side route rewrites.
- **Configuration Management:** Keep public demo literals and sample seed definitions with the frontend configuration. Set any host base path when publishing the static build; keep hosting account credentials outside source and build output. Host selection and credential literals are tracked in ARC-OQ-001 and ARC-OQ-002.
- **Rollback:** Not in scope for now
- **Infrastructure as Code:** Not in scope for now

## 14. Testing Architecture

Required test levels:

- **Unit tests:** Validate required fields, optional descriptions, priorities, new-task status, status transitions, title substring matching within status filters, summary invariants, and yesterday/today/tomorrow and completed overdue cases.
- **Integration tests:** Exercise IndexedDB initialization, transaction completion and abort, sign-in generation checks, stale revisions, cross-tab notifications, and empty workspace persistence.
- **Contract tests:** Verify static entry and assets from the configured base path, including direct hash navigation without rewrites. Verify that browser notifications trigger rereads, contain no task or credential data, and tolerate duplicate or invalid messages.
- **End-to-end tests:** In Chrome and Edge, run the complete sign-in, task management, search/filter, count, refresh, sign-out, and return flow. Use a fresh sample workspace for the walkthrough and verify that the user correctly identifies every overdue task.
- **Security tests:** Check invalid sign-in, direct navigation and browser Back after sign-out, page restoration, cross-tab sign-out, failed sign-out, and inert rendering of task text. Inspect browser requests during the walkthrough for credential or task data leakage.
- **Performance tests:** Measure ARD-OPS-001 and ARD-OPS-002 with the 100-task fixture in both supported browsers.

Minimum quality expectations:

- **Coverage Threshold:** Enforced by BuildIQ's build checks
- **Blocking Security Severity:** Enforced by BuildIQ's build checks
- **Required Build/Lint Checks:** Enforced by BuildIQ's build checks

## 15. Architecture Constraints

- **ARC-CON-001** — Follow the mandated stack in Section 5: React for the frontend and FastAPI for any in-scope backend. The approved browser-only scope has no implemented or deployed backend.
- **ARC-CON-002** — Use a free HTTPS static host under company control for the walkthrough and a local development server for development; no paid services or host-side rewrite dependency (CON-001).
- **ARC-CON-003** — Support the walkthrough on current desktop Chrome and Edge. State is shared only among tabs on the same origin and browser profile; there is no cross-browser or cross-device sync.
- **ARC-CON-004** — One fictional sample workspace and no production authentication, real-data migration, audit history, or remote application telemetry (CON-002, PRD-NFR-001).
- **ARC-CON-005** — The browser must allow local persistence for saved operations. Block changes that cannot be committed, with the fail-closed current-tab behavior for sign-out described in ARD-DEC-002.
- **ARC-CON-006** — No additional fixed deadline, budget, technology, or compliance constraint was identified for the demo (CON-003).

## 16. Risks and Trade-offs

| ID | Risk/Trade-off | Impact | Mitigation |
|---|---|---|---|
| ARC-RISK-001 | Public credentials can look like real authentication | A user may enter real business data into an unprotected workspace | Label the demo and sample-only guidance prominently; keep data local and verify no network leakage. |
| ARC-RISK-002 | Browser data is cleared, blocked, evicted, or isolated under another origin or profile | Saved tasks become unavailable or changes cannot be persisted | Explain same-browser storage and its limits. Report storage failures and block unsavable actions; do not claim remote recovery. |
| ARC-RISK-003 | Parallel changes or a background tab missing a notification | An edit becomes stale or the dashboard falls behind | Check revisions and sign-in generation atomically; reread on notification and when the page becomes active or is restored. |
| ARC-RISK-004 | Shared sign-out cannot be committed | Other tabs may still be signed in; a reload can see the last committed sign-in | Lock the initiating tab, show the shared sign-out failure, and offer retry. Never claim sign-out succeeded without a commit. |
| ARC-RISK-005 | Local-only diagnostics limit remote support | The owner needs access to the affected browser to investigate runtime errors | Use actionable on-screen messages, local developer tools, and manual hosted-site checks. |

## 17. Open Architecture Questions

| ID | Question | Owner | Status | Decision/Due Date |
|---|---|---|---|---|
| ARC-OQ-001 | Which free HTTPS static host and site base path will the company use? | Company demo owner | Open | TBD before hosted publication |
| ARC-OQ-002 | Which exact public demo email and password will be displayed and accepted? Carries forward OQ-001. | Company demo owner | Open | TBD before login acceptance testing |
| ARC-OQ-003 | What default task ordering should the dashboard use? Carries forward OQ-002. | Company demo owner | Open | TBD before dashboard acceptance testing |
| ARC-OQ-004 | Which repository paths will hold presentation, application/domain, and browser integration modules? | Implementation owner | Open | TBD during implementation setup; use existing repository conventions (assumption). |

## 18. Feature Mapping

| Feature | Relevant Components | Decision IDs | Interface IDs | Security IDs |
|---|---|---|---|---|
| FEAT-001 — Daily Task Tracking Demo | COMP-001, COMP-002, COMP-003 | ARD-DEC-001, ARD-DEC-002, ARD-DEC-003, ARD-DEC-004 | ARD-API-001, ARD-API-002 | ARD-SEC-001 |
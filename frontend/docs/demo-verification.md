# Demo Verification

This document records the repeatable manual checks for TASK-006. Do not mark a
browser or hosted demo check as passed unless it has actually been run in that
browser/profile.

## Supported Browsers

- Chrome current desktop: pending local execution.
- Edge current desktop: pending local execution.

If either browser or the hosted static demo is unavailable, record the browser,
version, URL, and reason instead of substituting another environment.

## Static Demo Walkthrough

1. Open the static build from a nested base path and a fragment route, for
   example `/nested/todo/#/login`.
2. Confirm bundled assets load from the application base path only.
3. Sign in with the displayed public demo credentials.
4. Confirm unverified access never displays the dashboard before a valid
   session is read.
5. Confirm the first-run overdue seed set on the seed date is exactly
   `invoice` and `stock`.
6. Add, edit, complete, reopen, filter, and delete tasks.
7. Add fictional markup-like task text such as `<b>sample</b>` and confirm it
   renders inertly as text.
8. Inspect the Network panel throughout the walkthrough and confirm no
   credentials or task contents are sent; static assets are the only expected
   requests.

## Cross-Tab And Restore Checks

1. Use two tabs in the same browser profile and origin.
2. Sign in on the first tab and confirm the second tab reconciles on focus or
   restoration.
3. Add, edit, status-toggle, and delete tasks in one tab. Measure from the
   completed transaction to the second runnable tab displaying the changed
   state. Target: at most 1 second.
4. Sign out in one tab and confirm the other tab clears task data and returns
   to the login route.
5. Restore a tab from browser history/session restore and confirm it rereads
   IndexedDB instead of showing retained dashboard data while unverified.
6. If sign-out fails, retry and confirm the workspace remains locked until a
   successful signed-out snapshot is read.

## ARD-OPS-001 Local 100-Task Fixture

Use a local profile with IndexedDB cleared for the demo origin. Sign in, then
create or import 100 local tasks with stable titles, alternating statuses, and
due dates spanning yesterday, today, and tomorrow. Keep exactly the same fixture
for Chrome and Edge.

Measurement procedure:

1. Record browser name, version, origin, base path, and date.
2. Measure from filter input/change to rendered list and count update with the
   Performance panel or manual marks. Target: at most 200 ms.
3. Repeat for title search, status filter, and clearing the filter.
4. Confirm counts remain unchanged by filtering.
5. Record raw observations locally. If a measurement is not run, write
   `not run` with the reason.

## ARD-OPS-002 Cross-Tab Measurement

Use the same 100-task fixture in two same-profile tabs.

1. Measure add, edit, status, and delete from transaction completion in the
   acting tab to changed state visible in the second runnable tab. Target: at
   most 1 second.
2. Measure sign-out and tab restoration separately.
3. Record raw observations locally for Chrome and Edge. If hosting or a browser
   is unavailable, record that explicitly.

## Local Diagnostics

Use only the local UI, browser storage inspectors, and DevTools. Do not add
telemetry, remote logging, retained history, or network diagnostics that send
workspace contents off-origin.

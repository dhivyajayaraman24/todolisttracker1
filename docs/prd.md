# Product Requirements Document (PRD)

## Document Metadata

- **Product/Application:** To-Do List Tracker
- **Version:** 1.0

---

## 1. Executive Summary

To-Do List Tracker is a simple, modern, browser-only demo for one person at a small business. It brings daily tasks, priorities, and due dates into one dashboard so the user can see what is pending and what is overdue without checking scattered notes and messages. The demo is specified in this document as one feature: **FEAT-001 — Daily Task Tracking Demo**.

## 2. Problem Statement

A small-business user keeps tasks across notes and messages, making due dates easy to miss. Missed due dates have been observed, but there is no measured baseline. The demo will test whether one dashboard makes overdue tasks identifiable; it will not measure a reduction in real missed deadlines.

## 3. Product Vision

Give one person a single place to record daily tasks, update their progress, and quickly see which pending tasks are past due.

## 4. Goals and Success Measures

### 4.1 Goals

- Let the user manage sample tasks from creation through completion or deletion.
- Make it possible to distinguish overdue tasks from tasks that are due today or already completed.

### 4.2 Success Measures

| ID | Measure | Baseline | Target | Measurement Method |
|---|---|---|---|---|
| KPI-001 | End-to-end demo task-management flow | Not measured | The user completes the full flow | Observe the user sign in, add, find, edit, change status, confirm deletion, and sign out using sample data. |
| KPI-002 | Correct identification of overdue sample tasks | Not measured | The user identifies every overdue task without including tasks that are not overdue | On a fresh demo, compare the user's identified tasks with the expected set based on sample statuses, due dates, and the browser's local date. |

## 5. Scope

### 5.1 In Scope

- One browser-only demo workspace for a single user, with visible demo credentials, sample tasks, and Sign Out.
- A dashboard with task creation, viewing, editing, deletion confirmation, and status changes.
- Status filters, title search, workspace-wide counts, and retention of changes in the same browser.

### 5.2 Out of Scope

- Production use with real business data or production-grade authentication.
- Multiple users or roles, shared task lists, and cross-browser or cross-device sync.
- Backend services and paid services.

## 6. Personas and Users

### PERSONA-001 — Small-Business Task Owner

- **Description:** One person who manages their own daily tasks at a small business.
- **Primary Need:** A single view of tasks, priorities, due dates, and progress.
- **Key Pain Point:** Due dates are missed when tasks are scattered across notes and messages.

## 7. Assumptions and Dependencies

### Assumptions

- ASM-001 — Demo walkthroughs use fictional tasks rather than real business or personal data (assumption).

### Dependencies

- DEP-001 — Retaining demo state depends on the browser allowing local storage and keeping that data available.
- DEP-002 — Overdue calculations depend on the browser's local calendar date.

## 8. Functional Requirements

### PRD-FR-001 — Demo Sign-In and Dashboard Access

- **Priority:** Must
- **Feature:** FEAT-001
- **Persona:** PERSONA-001

**Requirement**

The system shall display the demo email and password on the login page, accept that credential pair for the single demo user, and open the task dashboard after sign-in.

**Business Rationale**

The user can start the walkthrough without account setup.

**Acceptance Criteria**

1. A signed-out visitor sees both demo credentials on the login page. Entering the displayed pair opens the dashboard.
2. Entering incorrect credentials shows an error and leaves the visitor on the login page without showing task data.
3. Opening the dashboard directly while signed out returns the visitor to the login page without showing task data.
4. On first sign-in in a fresh browser, the dashboard shows representative sample data that lets the user distinguish a pending task past its due date, a pending task not yet overdue, and a completed task.

---

### PRD-FR-002 — Dashboard and Task Creation

- **Priority:** Must
- **Feature:** FEAT-001
- **Persona:** PERSONA-001

**Requirement**

The system shall show all workspace tasks on the unfiltered dashboard and let the user add a task with a title, optional description, due date, and Low, Medium, or High priority. New tasks shall start as Pending.

**Acceptance Criteria**

1. Saving a task with a nonblank title, valid due date, and allowed priority creates a Pending task. The user can view its saved details from the dashboard, including its description if supplied.
2. Saving without a description succeeds. Saving without a title, a valid due date, or an allowed priority does not create a task and identifies the field that needs correction.
3. With no tasks in the workspace, the dashboard shows an empty state and still offers a way to add a task.

### PRD-FR-003 — Edit and Delete Tasks

- **Priority:** Must
- **Feature:** FEAT-001
- **Persona:** PERSONA-001

**Requirement**

The system shall let the user edit an existing task's title, description, due date, and priority, and shall ask for confirmation before deleting it.

**Acceptance Criteria**

1. Saving valid edits updates the selected task without creating a duplicate or changing its status. The same field validation as creation applies; saving invalid edits leaves the stored task unchanged.
2. Canceling the deletion prompt leaves the task unchanged. Confirming removes it from the dashboard, search results, and workspace counts.

### PRD-FR-004 — Task Status

- **Priority:** Must
- **Feature:** FEAT-001
- **Persona:** PERSONA-001

**Requirement**

The system shall let the user change a task from Pending to Completed and back to Pending.

**Acceptance Criteria**

1. Completing a Pending task moves it from the Pending filter to the Completed filter and updates both counts. Reopening it reverses those changes.
2. Completing an overdue task removes it from the overdue count. Reopening it adds it back if its due date is still before the browser's local date.

### PRD-FR-005 — Status Filters and Title Search

- **Priority:** Must
- **Feature:** FEAT-001
- **Persona:** PERSONA-001

**Requirement**

The system shall provide All, Pending, and Completed filters and case-insensitive substring search on task titles. Search shall apply within the selected status filter.

**Acceptance Criteria**

1. With an empty search, All lists both statuses, Pending lists only Pending tasks, and Completed lists only Completed tasks.
2. Searching for part of a title using different capitalization returns matching tasks in the selected status, but not tasks that match only in their description or have the other status.
3. If nothing matches, the dashboard shows a no-results state. Clearing search restores the selected status filter's results.

### PRD-FR-006 — Summary Counts and Overdue Tasks

- **Priority:** Must
- **Feature:** FEAT-001
- **Persona:** PERSONA-001

**Requirement**

The system shall show workspace-wide Total, Pending, Completed, and Overdue counts and identify overdue tasks in the dashboard. A task is overdue only if it is Pending and its due date is before the browser's local calendar date.

**Acceptance Criteria**

1. A Pending task due yesterday is marked overdue and included in both Pending and Overdue. Pending tasks due today or later and Completed tasks with past due dates are not counted as overdue.
2. Total equals Pending plus Completed; Overdue is a subset of Pending. Counts update after task creation, deletion, status changes, or due-date edits that affect them.
3. Applying a status filter or title search changes the displayed task list but not the four summary counts.
4. Opening or refreshing the dashboard on the day after a Pending task's due date shows that task as overdue based on the new local date.

### PRD-FR-007 — Persistence and Sign Out

- **Priority:** Must
- **Feature:** FEAT-001
- **Persona:** PERSONA-001

**Requirement**

The system shall keep the user signed in through a refresh, offer a Sign Out button, and retain task changes in the same browser after refresh and sign-out.

**Acceptance Criteria**

1. After the user adds, edits, changes the status of, and deletes sample tasks, refreshing keeps the user on the dashboard with those changes intact.
2. Selecting Sign Out returns the user to the login page. Revisiting the dashboard URL or using browser Back does not reveal task data while signed out.
3. Signing in again in the same browser restores the saved workspace without duplicating sample tasks or restoring deleted ones, including when the user previously deleted every task.

## 9. Non-Functional Requirements

### PRD-NFR-001 — Browser-Local Demo Data

- **Category:** Privacy
- **Priority:** Must

**Requirement**

The system shall process demo sign-in and store workspace data in the browser without sending demo credentials or task contents to a server. The login page shall identify the credentials as demo credentials, not as a means of protecting real business data.

**Acceptance Criteria**

1. Browser network inspection during sign-in, task changes, and sign-out shows no requests containing credentials or task contents.
2. The login page labels the credentials as demo credentials and tells the user to use sample data only.

## 10. User Journeys

### JOURNEY-001 — Manage Daily Tasks and Check What Is Overdue

1. Use the displayed demo credentials to sign in and open the sample dashboard.
2. Add a task, find it by title within a status filter, and edit its details.
3. Identify the overdue tasks, mark one Completed, and reopen it to verify the overdue count updates.
4. Confirm deletion of a sample task, sign out, and sign back in to verify the workspace retains the changes.

**Related Requirements:** PRD-FR-001, PRD-FR-002, PRD-FR-003, PRD-FR-004, PRD-FR-005, PRD-FR-006, PRD-FR-007, PRD-NFR-001

## 11. Feature Breakdown

### FEAT-001 — Daily Task Tracking Demo

- **Summary:** A single-user demo that combines sign-in, task management, overdue visibility, and browser-local persistence in one workspace.
- **Priority:** Must
- **Related Requirements:** PRD-FR-001, PRD-FR-002, PRD-FR-003, PRD-FR-004, PRD-FR-005, PRD-FR-006, PRD-FR-007, PRD-NFR-001

## 12. Constraints

- CON-001 — Browser-only demo; no backend or paid services.
- CON-002 — One demo persona and one workspace for sample tasks only.
- CON-003 — No other fixed deadline, budget, technology, or compliance constraints were identified for the demo.

## 13. Risks

| ID | Risk | Impact | Likelihood | Mitigation |
|---|---|---|---|---|
| RISK-001 | A user mistakes the visible demo credentials for production security and enters real business data. | High (assumption) | Medium (assumption) | Label the credentials as demo-only, direct users to use sample data, and keep task data local. |
| RISK-002 | Clearing browser data removes saved demo changes. | Medium (assumption) | Medium (assumption) | Explain that changes are kept in the same browser and depend on its stored data remaining available. |

## 14. Open Questions

| ID | Question | Owner | Status | Decision/Due Date |
|---|---|---|---|---|
| OQ-001 | What exact demo email and password should the login page display and accept? | TBD | Open | TBD |
| OQ-002 | What default ordering should the dashboard use for tasks? | TBD | Open | TBD |

## 15. Release and Rollout Considerations

- **Target Release:** Initial browser-only demo; no fixed release date.
- **Rollout Approach:** Walk through the demo with the single intended user using representative sample tasks (assumption).
- **Migration Considerations:** No migration of existing business tasks; a fresh browser starts with sample tasks.
- **Training/Support Considerations:** Use the visible login credentials as the starting point for the walkthrough. Explain the overdue rule and same-browser storage when evaluating the demo (assumption).

## 16. Definition of Product Success

The product is successful when:

- The user completes the full task-management flow and correctly identifies which sample tasks are overdue.
- All Must-priority requirements are accepted.
- Required quality, security, and compliance outcomes are evidenced for the demo scope, including browser-local handling of task data and signed-out navigation that does not expose it.
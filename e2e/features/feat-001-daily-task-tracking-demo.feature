Feature: FEAT-001 Daily Task Tracking Demo
  A sample user can sign in, manage daily tasks, and trust saved local workspace behavior.

  @FEAT-001 @FAC-001
  Scenario: Sign-in protects the dashboard and opens the seeded sample workspace
    Given a signed-out visitor opens the dashboard link
    Then the sign-in page is shown
    And no tasks are shown
    And the displayed demo email and password are visible
    And the page explains that the workspace is sample-only
    When the visitor tries a different email and password
    Then the sign-in page shows an incorrect credentials error
    When the visitor signs in with the displayed demo email and password
    Then the dashboard opens
    And the sample tasks include overdue Pending work, Pending work that is not overdue, and Completed work

  @FEAT-001 @FAC-002
  Scenario: Add valid Pending tasks with and without descriptions
    Given the user is signed in to a seeded workspace
    When the user adds a task with a title, description, due date, and priority
    Then the new task appears as Pending with the saved title, description, due date, and priority
    And the workspace counts include the added task
    When the user adds another task without a description
    Then the second new task appears as Pending with its saved title, due date, and priority
    And the second new task has no description text

  @FEAT-001 @FAC-002
  Scenario: Add task validation identifies required corrections without saving
    Given the user is signed in to a seeded workspace
    When the user submits an add task form with a blank title
    Then the title field is identified for correction
    And no task is added
    When the user submits an add task form with a missing date
    Then the due date field is identified for correction
    And no task is added
    When the user submits an add task form with an invalid date
    Then the due date field is identified for correction
    And no task is added
    When the user submits an add task form with a missing priority
    Then the priority field is identified for correction
    And no task is added
    When the user submits an add task form with an invalid priority
    Then the priority field is identified for correction
    And no task is added

  @FEAT-001 @FAC-003
  Scenario: Edit a task, reject invalid edits, and cancel deletion
    Given the user is signed in to a workspace with a Pending task due today
    When the user edits that task
    Then the edit form opens with that task's current details
    When the user saves valid replacement details
    Then the same task shows the replacement title, description, due date, and priority
    And the task remains Pending
    When the user tries to save an edit with invalid fields
    Then the affected fields are identified for correction
    And the saved task details remain unchanged
    When the user starts deleting the task and cancels
    Then the task remains in the dashboard
    And the workspace counts are unchanged

  @FEAT-001 @FAC-003
  Scenario: Confirmed deletion removes a task from the list, search, and counts
    Given the user is signed in to a workspace with a searchable Pending task
    And the task is visible in matching search results
    When the user confirms deletion of that task
    Then the task is removed from the dashboard
    And the task is removed from matching search results
    And the Total, Pending, Completed, and Overdue counts reflect the deletion

  @FEAT-001 @FAC-004
  Scenario: Complete and reopen an overdue Pending task
    Given the user is signed in to a workspace with a Pending task due yesterday
    When the user marks the overdue task complete
    Then the task moves to Completed
    And Pending decreases by one
    And Completed increases by one
    And Overdue decreases by one
    And Total is unchanged
    When the user reopens the same task
    Then the task returns to Pending
    And the task is overdue again
    And Pending, Completed, and Overdue return to their earlier counts
    And Total is still unchanged

  @FEAT-001 @FAC-005
  Scenario: Status filters and title search stay scoped to the selected view
    Given the user is signed in to a workspace with Pending and Completed tasks
    When the user views All tasks
    Then Pending and Completed tasks are shown together
    When the user views Pending tasks
    Then only Pending tasks are shown
    When the user views Completed tasks
    Then only Completed tasks are shown
    When the user searches with mixed-case title text while viewing Pending tasks
    Then only Pending tasks with matching title text are shown
    And a Pending task with the search text only in the description is not shown
    And a Completed task with a matching title is not shown
    And the Total, Pending, Completed, and Overdue counts still describe the whole workspace

  @FEAT-001 @FAC-005
  Scenario: No-result search and clearing search preserve workspace counts
    Given the user is signed in to a workspace with Pending and Completed tasks
    And the user is viewing Pending tasks
    When the user searches for title text that matches no Pending task
    Then the dashboard shows no-results feedback
    And the Total, Pending, Completed, and Overdue counts are unchanged
    When the user clears the search
    Then the Pending task list is restored
    And the Total, Pending, Completed, and Overdue counts are still unchanged

  @FEAT-001 @FAC-006
  Scenario: Local date boundaries determine overdue counts
    Given the user is signed in on the fixed local date
    And the workspace has Pending tasks due yesterday, today, and tomorrow
    And the workspace has a Completed task due before today
    Then only the Pending task due yesterday is overdue
    And Total equals Pending plus Completed
    And Overdue is a subset of Pending

  @FEAT-001 @FAC-006
  Scenario: Counts update after task changes and after the date rolls forward
    Given the user is signed in to a date-boundary workspace
    When the user adds a Pending task due tomorrow
    Then Total and Pending increase
    And Overdue is unchanged
    When the user changes that task to be due yesterday
    Then Overdue increases
    When the user deletes that task
    Then Total, Pending, and Overdue return to their earlier values
    When the browser reopens after the local date passes a Pending task's due date
    Then that Pending task is marked overdue
    And the summary counts reflect the new local date

  @FEAT-001 @FAC-007
  Scenario: Refresh keeps saved workspace changes while signed in
    Given the user is signed in to a seeded workspace
    And the user has added, edited, completed, and deleted tasks
    When the user refreshes the browser
    Then the user remains signed in
    And the saved addition is still shown
    And the saved edit is still shown
    And the completed task is still Completed
    And the deleted task is still absent

  @FEAT-001 @FAC-007
  Scenario: Signing out protects tasks and signing in restores the saved workspace
    Given the user is signed in to a saved workspace
    When the user signs out
    Then the sign-in page is shown
    And no tasks are shown
    When the user uses Back
    Then tasks are still hidden
    When the user opens the dashboard link
    Then tasks are still hidden
    When the browser restores the dashboard page
    Then tasks are still hidden
    When the user signs in again with the displayed demo email and password
    Then the same saved workspace is restored without reseeding

  @FEAT-001 @FAC-008
  Scenario: Empty workspace stays empty across refresh and sign-in
    Given the user is signed in to a workspace with one remaining task
    When the user deletes the last task
    Then Total, Pending, Completed, and Overdue are zero
    And the dashboard says there are no tasks yet
    And Add task is available
    When the user refreshes the browser
    Then the workspace is still empty
    When the user signs out and signs in again
    Then the workspace is still empty
    And the sample tasks are not created again

  @FEAT-001 @FAC-009
  Scenario: Committed task changes and sign-out are shared across two tabs
    Given the same signed-in workspace is open in two tabs
    When the user adds a task in the first tab
    Then the task appears in the second tab
    When the user completes the task in the second tab
    Then the task is Completed in the first tab
    When the user signs out in the first tab
    Then both tabs return to sign-in
    And neither tab shows tasks

  @FEAT-001 @FAC-009
  Scenario: A stale edit reloads the latest task and keeps the draft available
    Given the same task is open for editing in two tabs
    When the user saves a change to the task in the first tab
    And the user tries to save a different change from the second tab
    Then the second tab explains that the task changed elsewhere
    And the latest saved task is reloaded
    And the user's draft remains available to apply again
    When the user reapplies the draft over the latest task
    Then the task saves with the reapplied details

  @FEAT-001 @FAC-009
  Scenario: An edit for a task deleted in another tab cannot recreate it
    Given the same task is open for editing in two tabs
    When the user deletes the task in the first tab
    And the user tries to save edits for that task in the second tab
    Then the second tab explains that the task is no longer available
    And the task is not recreated
    And the dashboard shows the latest task list

  @FEAT-001 @FAC-009
  Scenario: A new sign-in generation discards earlier drafts
    Given a signed-in user has an unsaved task draft
    When another tab signs out and signs in again
    Then the earlier draft is discarded
    And the dashboard shows the current signed-in workspace

  @FEAT-001 @FAC-010
  Scenario: Storage read failure hides tasks while the session cannot be verified
    Given browser storage cannot verify whether the user is signed in
    When the user opens the dashboard link
    Then the sign-in page is shown
    And tasks stay hidden
    And the page reports that task storage could not be read

  @FEAT-001 @FAC-010
  Scenario: Failed task save reports failure and keeps saved data unchanged
    Given the user is signed in to a saved workspace
    When browser storage fails while the user saves a task change
    Then the dashboard reports that task storage could not be read
    And the saved task data is unchanged

  @FEAT-001 @FAC-010
  Scenario: Unconfirmed sign-out hides tasks until a retry completes shared sign-out
    Given the same signed-in workspace is open in two tabs
    When browser storage fails while the user signs out in the first tab
    Then tasks are hidden in the first tab
    And the first tab reports that shared sign-out was not confirmed
    And the second tab remains signed in with tasks visible
    When browser storage works again and the user retries sign-out
    Then both tabs return to sign-in
    And neither tab shows tasks

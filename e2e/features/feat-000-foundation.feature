Feature: FEAT-000 Foundation
  The application entry should be reachable from Preview and from static hosting paths.

  @FEAT-000 @FAC-001
  Scenario: Preview opens the To-Do List Tracker entry
    Given the Preview is running for To-Do List Tracker
    When a visitor opens the Preview root
    Then the To-Do List Tracker entry is shown
    And the application identifies itself as To-Do List Tracker

  @FEAT-000 @FAC-002
  Scenario: Static build opens from a nested base path
    Given the static build is published beneath a nested base path
    When a visitor opens that nested app address
    Then the To-Do List Tracker entry is shown
    And the application identifies itself as To-Do List Tracker

  @FEAT-000 @FAC-002
  Scenario: Static dashboard hash link opens from a nested base path
    Given the static build is published beneath a nested base path
    When a visitor opens the dashboard hash link for that nested app
    Then the To-Do List Tracker entry is shown
    And the application identifies itself as To-Do List Tracker

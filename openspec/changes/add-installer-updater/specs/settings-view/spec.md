# Settings View Delta Spec

## ADDED Requirements

### Requirement: The General tab offers a manual update check

The General settings tab SHALL provide a "Check for updates" action that consults the release feed on demand and reports the outcome to the user, independently of the automatic startup check. While a check is in progress the action SHALL show a busy indicator and SHALL NOT be activatable again.

#### Scenario: Up to date

- **WHEN** the user activates the action and no newer release exists
- **THEN** the user is informed that the application is up to date

#### Scenario: Check in progress

- **WHEN** the user activates the action and the check is in progress
- **THEN** the action shows a busy indicator and cannot be activated again until the check completes

#### Scenario: Update available

- **WHEN** the user activates the action and a newer release exists
- **THEN** the update dialog opens showing that version's release notes, and the status bar shows the update indication without a download having started

#### Scenario: Check fails

- **WHEN** the user activates the action and the release feed cannot be reached
- **THEN** the user is shown a message reporting the failure

#### Scenario: Development build

- **WHEN** the user activates the action in an unpackaged development build
- **THEN** the user is informed that updates are unavailable in development builds
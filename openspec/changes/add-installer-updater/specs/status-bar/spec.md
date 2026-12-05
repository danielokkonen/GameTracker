# Status Bar Delta Spec

## ADDED Requirements

### Requirement: The bar indicates update status

The status bar SHALL show a self-contained update-status segment in its left-hand region, reflecting the application's reported update state. The segment SHALL be actionable at the points where the user drives the update flow, SHALL show a completed update as the new version together with a link to that version's release notes on GitHub, and SHALL render nothing when the update state calls for no indication.

#### Scenario: Update available

- **WHEN** the application reports an available update
- **THEN** the segment shows that an update is available together with its version, and activating it begins the download

#### Scenario: Download in progress

- **WHEN** an update download is in progress
- **THEN** the segment shows the download's progress as a percentage, and the bar keeps its single-line height

#### Scenario: Update ready

- **WHEN** a verified update has been downloaded
- **THEN** the segment prompts to restart to update, and activating it applies the update and restarts the application

#### Scenario: Installing

- **WHEN** the user activates restart-to-update
- **THEN** the segment reports that the app is updating before the app quits to install

#### Scenario: Update completed

- **WHEN** the application reports that it has just updated to a new version
- **THEN** the segment shows the new version together with a link to its release notes on GitHub, and activating the link opens the release notes in the default browser

#### Scenario: Update failed

- **WHEN** the update flow reports a failure
- **THEN** the segment indicates the failure and activating it retries the update flow

## MODIFIED Requirements

### Requirement: Indications are added to the bar independently

The bar SHALL present its content as separately defined segments placed in a left-hand region and a right-hand region. Each segment SHALL be self-contained: it obtains its own content and, when it has nothing to report, it SHALL render nothing without affecting the position or visibility of the other segments.

#### Scenario: Silent segment leaves no trace

- **WHEN** a segment has no content to report
- **THEN** no placeholder, separator or gap for that segment is shown, and the remaining segments keep their positions

#### Scenario: A new indication is added without changing existing ones

- **WHEN** a new segment is added to the right-hand region
- **THEN** the existing segments and the bar itself are unchanged in appearance and behaviour

#### Scenario: Right-hand region is reserved for application state

- **WHEN** the bar is rendered
- **THEN** the version appears in the right-hand region, and the left-hand region hosts self-contained indications such as the update status without displacing the version
# Status Bar Delta Spec

## ADDED Requirements

### Requirement: The bar indicates update status

The status bar SHALL show a self-contained update-status segment in its right-hand region, immediately to the left of the application version. While an update flow is active — an update is available, downloading, or staged — the segment SHALL show a single update-available affordance that opens the update dialog; in every other state it SHALL render nothing. The bar SHALL NOT show download progress, failure details, or any post-restart indication; those belong to dialogs.

#### Scenario: Update available

- **WHEN** the application reports an available update
- **THEN** the segment shows an update-available affordance in the theme's success color together with the version, and activating it opens the update dialog

#### Scenario: Update download in progress

- **WHEN** an update download is in progress
- **THEN** the segment keeps showing the update-available affordance so the dialog can be reopened, and the bar shows no progress

#### Scenario: Update ready

- **WHEN** a verified update has been downloaded
- **THEN** the segment keeps showing the update-available affordance, and activating it opens the update dialog offering the restart action

#### Scenario: Installing

- **WHEN** the user restarts to update
- **THEN** the segment shows no update indication while the app quits to install

#### Scenario: Update failed

- **WHEN** the update flow reports a failure
- **THEN** the segment shows no update indication, and the failure is presented through the failure dialog

#### Scenario: Failure details in a dialog

- **WHEN** the update flow enters a failed state
- **THEN** a dialog opens once for that failure showing the error's message in full, and the dialog offers closing it or retrying from within the dialog

## MODIFIED Requirements

### Requirement: Indications are added to the bar independently

The bar SHALL present its content as separately defined segments placed in a left-hand region and a right-hand region. Each segment SHALL be self-contained: it obtains its own content and, when it has nothing to report, it SHALL render nothing without affecting the position or visibility of the other segments.

#### Scenario: Silent segment leaves no trace

- **WHEN** a segment has no content to report
- **THEN** no placeholder, separator or gap for that segment is shown, and the remaining segments keep their positions

#### Scenario: A new indication is added without changing existing ones

- **WHEN** a new segment is added to the right-hand region
- **THEN** the existing segments and the bar itself are unchanged in appearance and behaviour

#### Scenario: Update status appears beside the version

- **WHEN** the bar is rendered
- **THEN** the version appears in the right-hand region, and the update status appears immediately to its left in the same region without displacing the version
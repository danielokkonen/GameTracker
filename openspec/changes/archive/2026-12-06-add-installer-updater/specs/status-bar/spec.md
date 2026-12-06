# Status Bar Delta Spec

## ADDED Requirements

### Requirement: The bar indicates update status

The status bar SHALL show a self-contained update-status segment in its right-hand region, immediately to the left of the application version. The segment SHALL show a single update-available affordance in every state in which an update is still pending — available, downloading, ready, installing or failed — and while a check is in progress for an update that was already reported available; it SHALL render nothing when no update is pending (a check in progress with no update previously known, idle, disabled, or after a successful update has been applied by restarting into the new version, which resets the state). Activating the affordance opens the update dialog. The bar SHALL NOT show download progress, failure details, or any post-restart indication; those belong to dialogs.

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
- **THEN** the segment keeps showing the update-available affordance while the app quits to install

#### Scenario: Update failed

- **WHEN** the update flow reports a failure
- **THEN** the segment keeps showing the update-available affordance — the update has not been applied — the failure is additionally presented through the failure dialog, and activating the affordance opens the update dialog with the failure's message and a retry action

#### Scenario: Re-checking with a known update

- **WHEN** a check is in progress and an update was already reported available
- **THEN** the segment keeps showing the update-available affordance with the known version instead of disappearing until the check completes

#### Scenario: No update pending

- **WHEN** a check is in progress with no update previously known, the check finds no update, or the app has restarted into an updated version
- **THEN** the segment renders nothing and the bar shows only the version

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

#### Scenario: Right-hand region is reserved for application state

- **WHEN** the bar is rendered
- **THEN** the version appears in the right-hand region, the update status appears immediately to its left in the same region without displacing the version, and the left-hand region remains empty
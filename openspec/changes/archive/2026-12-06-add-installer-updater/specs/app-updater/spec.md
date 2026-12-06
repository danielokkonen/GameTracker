# App Updater Delta Spec

## Purpose

Defines how the application keeps itself current: discovering updates from the project's public release feed, driving the update flow (release notes, download progress, restart) through a dialog, applying updates on restart, reporting update state to the interface, and standing down in development builds.

## ADDED Requirements

### Requirement: Packaged builds check the public release feed for updates

The application SHALL, when running as an installed (packaged) build, consult the project's public GitHub Releases for the newest published release and compare its version against the running version. A startup check SHALL NOT download anything without user action.

#### Scenario: Newer release found at startup

- **WHEN** an installed app starts and the newest published release is newer than the running version
- **THEN** the app reports an update-available state carrying the new version number, without downloading

#### Scenario: Already up to date

- **WHEN** an installed app starts and no newer published release exists
- **THEN** no update indication is shown anywhere in the interface

#### Scenario: Startup check fails

- **WHEN** the release feed cannot be reached at startup, for example while offline
- **THEN** the app continues normally and shows no update indication or error

### Requirement: Updates download only on user action and are verified before staging

The application SHALL download an update only after the user explicitly initiates it, SHALL report download progress, and SHALL verify the downloaded artifact against the checksum published with the release before making it available for installation.

#### Scenario: Download reports progress

- **WHEN** the user initiates the download of an available update
- **THEN** progress as a percentage is reported until the download completes

#### Scenario: Checksum mismatch

- **WHEN** a downloaded artifact does not match the checksum published with the release
- **THEN** the artifact is discarded and the app reports a failed-update state

#### Scenario: Download fails mid-way

- **WHEN** the download is interrupted or errors
- **THEN** the app reports a failed-update state that the user can retry

### Requirement: Staged updates are applied on restart

The application SHALL apply a downloaded, verified update when the user restarts to update. On Windows the per-user installer SHALL apply without an administrator prompt. On Linux the Debian package installation SHALL proceed behind the system's privilege-elevation prompt.

#### Scenario: Restart applies the update

- **WHEN** the user restarts to update with a verified update staged
- **THEN** the app quits, installs the update, and relaunches running the new version

#### Scenario: Windows install needs no admin rights

- **WHEN** a Windows user applies a staged update
- **THEN** the installer runs for the current user without an administrator prompt

#### Scenario: Linux elevation is declined

- **WHEN** a Linux user dismisses the privilege-elevation prompt during update installation
- **THEN** the app keeps running the current version and the staged update remains available to retry

### Requirement: The update flow is driven from a dialog

The application SHALL drive the user-facing update flow from a dialog opened from the interface's update affordance or from a successful manual update check: the dialog SHALL show the version's release notes fetched from the project's GitHub releases, with actions to start the update and to dismiss it. Once the download starts, the dialog SHALL report progress from zero percent until completion, after which it SHALL offer applying the update on restart. Dismissing the dialog SHALL NOT cancel an in-progress download, and the update affordance SHALL remain available to reopen the dialog showing the current progress. The affordance SHALL remain available in every state where the update has not yet been applied — including failed — and the dialog opened from a failed state SHALL show the failure's message with the start-update action acting as a retry.

#### Scenario: Opening the dialog

- **WHEN** the user activates the update affordance while an update is available, downloading, staged, installing or failed
- **THEN** a dialog opens showing that version's release notes, with an action to start the update and an action to dismiss the dialog

#### Scenario: Retrying from a failed state

- **WHEN** the user opens the dialog from a failed state and starts the update again
- **THEN** the dialog shows the failure's message until the retry begins, then reports the download's progress from zero percent

#### Scenario: Notes cannot be fetched

- **WHEN** the dialog is open and the release notes cannot be fetched
- **THEN** the dialog reports the failure and still offers a link to the release on GitHub

#### Scenario: Starting the update shows progress

- **WHEN** the user starts the update from the dialog
- **THEN** the dialog reports the download's progress as a percentage — starting at zero percent before the first progress report arrives — until the download completes

#### Scenario: Completion offers restart

- **WHEN** the download completes while the dialog is open
- **THEN** the dialog offers applying the update on restart instead of the start-update action

#### Scenario: Dismissing mid-download

- **WHEN** the user dismisses the dialog while the download is in progress
- **THEN** the download continues and the update affordance remains, so the dialog can be reopened showing the current progress

### Requirement: Update state is reported to the interface

The application SHALL continuously report its update state — status, available version, download progress and any error — so that interface elements can render the update flow without driving it themselves.

#### Scenario: State follows the update flow

- **WHEN** the update flow transitions, for example a check completes, an update is found, a download progresses, an update is downloaded, an install starts, or an error occurs
- **THEN** the reported state reflects the new status at each transition

### Requirement: Update handling is disabled in development builds

When running from an unpackaged development build, the application SHALL NOT check for, download, or install updates, and SHALL report that update handling is disabled.

#### Scenario: No update activity from source

- **WHEN** the app runs unpackaged in development
- **THEN** no update check occurs and the reported state indicates updates are disabled
# App Updater Delta Spec

## Purpose

Defines how the application keeps itself current: discovering updates from the project's public release feed, downloading and verifying them on user action, applying them on restart, reporting update state to the interface, and standing down in development builds.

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

### Requirement: Completed updates are announced after restart

When an installed build starts into a version newer than the version it last ran as an installed build, the application SHALL announce the completed update once, reporting the new version and a link to that version's release notes on GitHub. The announcement SHALL NOT be shown again for that version on later startups.

#### Scenario: Update completed

- **WHEN** an installed app restarts into a newer version after an update was applied
- **THEN** the interface is shown a one-time announcement carrying the new version and a link to the release notes for that version

#### Scenario: Announcement does not repeat

- **WHEN** the app is started again into the same version
- **THEN** no update announcement is shown

#### Scenario: Release notes open in the browser

- **WHEN** the user activates the release notes link
- **THEN** the default browser opens the GitHub release page for that version

#### Scenario: Unchanged or older version

- **WHEN** the app starts into the same version as its last installed run, or an older one
- **THEN** no announcement is shown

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
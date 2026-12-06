# Release Distribution Delta Spec

## Purpose

Defines the artifacts published with each version release: the per-platform installers and the update manifests that let installed applications discover and verify updates from the release alone.

## ADDED Requirements

### Requirement: Each release publishes installers for the supported platforms

Every version tag SHALL produce one GitHub Release containing a Windows NSIS installer and a Linux Debian package (amd64). The Windows installer SHALL install for the current user without elevation and SHALL support silent update installation.

#### Scenario: Release artifacts

- **WHEN** a version tag is pushed and CI completes
- **THEN** the resulting GitHub Release includes the Windows installer and the Linux .deb package

#### Scenario: Windows installer needs no admin rights

- **WHEN** a user runs the Windows installer
- **THEN** it installs for the current user without an administrator prompt

### Requirement: Update manifests accompany the installers

Each release SHALL include an update manifest per platform describing the release version and the platform installer's file name, SHA-512 checksum and size, so installed applications can discover and verify updates from the release alone.

#### Scenario: Manifest matches the installer

- **WHEN** a release is published
- **THEN** each manifest's checksum and size match the corresponding installer artifact exactly

#### Scenario: Manifest version matches the tag

- **WHEN** a release with version tag v0.4.0 is published
- **THEN** each manifest reports version 0.4.0

#### Scenario: One release, all assets

- **WHEN** the release for a tag is assembled
- **THEN** both installers and both manifests (Windows and Linux) are attached to that single release

### Requirement: Distribution is unsigned

Release artifacts SHALL be distributed without code signing, and the update flow SHALL NOT depend on code-signature verification.

#### Scenario: Release without signing infrastructure

- **WHEN** CI builds and publishes a release
- **THEN** the release completes without any code-signing certificate or secret
# Status Bar Specification

## Purpose

Defines the globally visible bar pinned to the bottom of the application window: where it sits, how it stays clear of content and transient messages, and how individual indications are added to it independently.

## Requirements

### Requirement: A status bar is visible on every screen

The application SHALL show a status bar pinned to the bottom edge of the window, spanning the full window width and extending beneath the navigation sidebar. It SHALL be visible on every route, independent of which view is rendered.

#### Scenario: Bar survives navigation

- **WHEN** the user moves between Home, Games, a game's details, Steam import and Settings
- **THEN** the status bar remains visible and unchanged

#### Scenario: Bar spans the full window width

- **WHEN** the window is resized wider or narrower
- **THEN** the bar still spans the full width of the window, including the region beneath the navigation sidebar

#### Scenario: Bar does not hide content

- **WHEN** the content of the current view is taller than the available space
- **THEN** the scrollable content area is shortened by the bar rather than covered by it, and scrolling to the end reveals the last item fully above the bar

### Requirement: The bar keeps a constant single-line height

The status bar SHALL always be present at a fixed single-line height, and SHALL NOT collapse or resize when its contents change. Segments within it SHALL be kept on a single line rather than wrapped onto additional lines.

#### Scenario: Bar remains while it shows nothing

- **WHEN** no segment currently has anything to report
- **THEN** the bar is still rendered at its usual height and position

#### Scenario: An additional segment appears

- **WHEN** a further segment starts reporting content
- **THEN** the bar keeps its single-line height and position

### Requirement: Indications are added to the bar independently

The bar SHALL present its content as separately defined segments placed in a left-hand region and a right-hand region. Each segment SHALL be self-contained: it obtains its own content and, when it has nothing to report, it SHALL render nothing without affecting the position or visibility of the other segments.

#### Scenario: Silent segment leaves no trace

- **WHEN** a segment has no content to report
- **THEN** no placeholder, separator or gap for that segment is shown, and the remaining segments keep their positions

#### Scenario: A new indication is added without changing existing ones

- **WHEN** a new segment is added to the right-hand region
- **THEN** the existing segments and the bar itself are unchanged in appearance and behaviour

#### Scenario: Right-hand region is reserved for application state

- **WHEN** the bar is rendered by this change
- **THEN** the version appears in the right-hand region and the left-hand region is present but empty, holding no update indication

### Requirement: The version segment shows the running application version

The bar SHALL show the version of the running application, and that value SHALL be the version the application itself reports, so that it matches the packaged version in an installed build. If the version cannot be determined, the version segment SHALL render nothing and the bar SHALL remain visible without error output.

#### Scenario: Version is shown on startup

- **WHEN** the application window is opened
- **THEN** the bar shows the application version in its right-hand region

#### Scenario: Packaged build reports its own version

- **WHEN** the application is run from a packaged build
- **THEN** the shown version is the version of that package, not a build-time copy that could differ from it

#### Scenario: Version cannot be read

- **WHEN** the version cannot be obtained
- **THEN** the bar is still shown, no version text or error message is displayed in its place, and the rest of the application is unaffected

### Requirement: Transient messages are shown clear of the bar

Transient messages SHALL be displayed above the status bar and MUST NOT overlap it. The clearance between them SHALL be derived from the same measure as the bar's height, so that changing the bar's height moves the messages with it.

#### Scenario: Message appears while the bar is visible

- **WHEN** a transient message is shown, for example after deleting a game
- **THEN** the message is fully visible above the status bar and does not cover any part of it

#### Scenario: Bar height is adjusted

- **WHEN** the status bar's height is changed
- **THEN** the position of transient messages moves accordingly without a separate value needing to be corrected elsewhere

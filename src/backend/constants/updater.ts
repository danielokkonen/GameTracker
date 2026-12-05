export const UPDATE_FEED_OWNER = "danielokkonen";
export const UPDATE_FEED_REPO = "GameTracker";
// Tags in this repo carry no `v` prefix, so the bare version is the release tag.
export const UPDATE_RELEASE_TAG_URL = `https://github.com/${UPDATE_FEED_OWNER}/${UPDATE_FEED_REPO}/releases/tag`;
export const UPDATE_RELEASE_NOTES_TIMEOUT_MS = 10_000;
export const UPDATE_RECORD_FILE_NAME = "update-record.json";

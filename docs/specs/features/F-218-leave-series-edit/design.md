# F-218 Design

## UI

Reuse `series-remove-dialog` layout: radio one / following / all → Lưu (primary).

## Logic

`leaveSeriesEdit(entry, iso, scope, patch)` → `{ keep, created }` using `leaveAfterRemoval` for keep half; carve-out creates new id.

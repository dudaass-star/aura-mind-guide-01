# Data retention

- Keep the retention policy shared only by cleanup-inactive-users and
  admin-data-erasure; this prevents divergent deletion scopes.
- Managed cron alone executes automatic rules; admin erasure requires a fresh
  signed count preview and an explicit request, preventing accidental
  destructive checks.
- Exclude unsubscribe tables, TTS cleanup and metrics RPCs from every retention
  mutation; these are owner-approved exceptions.
- Persist a private recovery manifest before mutation and remove it only after
  storage/auth reconciliation; audit stores only date, admin and counts.

- R2/R4 record HMAC-only identifiers (`redacted:` in data_retention_states, key DATA_RETENTION_HMAC_KEY) before mutating; admin-billing-refresh filters every provider copy through redaction.ts and skips the write if the registry or key is unavailable, so provider refreshes never recreate erased personal data.
- Disputes are closed when status is in the DisputasPixPanel CLOSED set and a date exists (resolved_at, else updated_at); the five years run from the later of that date and the R2 marker, never earlier. Open ones block; due ones are anonymized in R2 with `dispute-<id>.pdf` deleted; not-yet-due ones are deferred as `dispute:` states, because they are legal defense.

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

- Block financial R2/R4 while financial snapshot reimport protection is unresolved; a completed erasure must not silently recreate personal data.

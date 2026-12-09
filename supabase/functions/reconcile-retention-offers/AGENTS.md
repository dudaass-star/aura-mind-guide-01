# Reconciliation

- Managed cron authentication is required for effective reconciliation; admin JWTs are dry-run-only, preventing a panel check from writing offer events.
- Dry-run reports observed payments and proposed transitions without mutating offers; keep reconciliation isolated from messaging and AI calls.

# Winback

- Winback schedules use managed cron authentication, never public API keys; admin JWTs remain dry-run-only to prevent unsolicited sends.

- Winback uses a shared post-access eligibility context and feedback takes precedence over old payment failures; this prevents dunning and voluntary cancellation from being conflated.
- Reactivation has its own page and authenticated offer endpoint; capability links identify offers without granting access to conversation history.
- Winback fallback reuses the original offer after 48 hours and checks openings, interaction and opt-out; weekly pushes never fall back to WhatsApp.
- New winback offers persist discount duration in metadata and checkout reads it; previously issued terms remain unchanged.

- Reactivation push opens the original offer code and checkout derives coupon duration from its metadata; advertised terms stay aligned with billing without rewriting old offers.

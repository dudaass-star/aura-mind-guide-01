# Winback

- Winback uses a shared post-access eligibility context and feedback takes precedence over old payment failures; this prevents dunning and voluntary cancellation from being conflated.
- Reactivation has its own page and authenticated offer endpoint; capability links identify offers without granting access to conversation history.
- Winback fallback reuses the original offer after 48 hours and checks openings, interaction and opt-out; weekly pushes never fall back to WhatsApp.
- Temporary discounts are only exposed on providers that restore the price automatically; PIX cannot silently receive a permanent discount advertised as temporary.

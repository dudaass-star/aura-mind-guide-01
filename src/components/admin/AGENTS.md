# Admin metrics

- Business charts use a dedicated admin-validated endpoint with paginated sources; this keeps daily billing and usage separate from legacy metric calculations.
- Billing plots group expected invoices by due date and receipts by payment date; this prevents late payments from being mistaken for same-cohort conversion.
- Billing refresh rereads every open Woovi mandate within a time budget (skipping settled and recently read ones) and treats any concluded try as paid; Woovi recurring debits often arrive without webhooks, so partial refreshes hid receipts.
- O avaliador de sessões usa `sessions.closure_mode='unilateral'` como sinal determinístico de interrupção pelo usuário; isso evita penalizar a condução da AURA por fechamento que dependia de respostas ausentes.
- Billing forecast plots unpaid installments only from active Woovi mandates and active, non-canceling Stripe subscriptions, and stops the received series at today; canceled carnês keep SCHEDULED installments the bank never debits.

- Recovery takeover is explicit admin state checked before automatic branches and pending drain; only release clears it, preserving existing recovery behavior.
- Recovery conversion uses first-outbound BRT cohorts and historical local payment coverage, never current status to exclude later buyers; materialized evidence keeps the admin-only RPC bounded.

- Admin engagement supplies a URL-owned BRT date range to embedded charts; fixed windows and monthly cohorts must label their exceptions so period changes never imply false historical values.
- Weekly session indicators aggregate the Panorama daily scheduled-date cohort; sharing this source prevents competing completed-session totals.
- Overview comparisons reuse the Panorama for the previous realized range and share one churn query; paying subscribers compare only with the exact previous-period closing in `admin_metrics_daily`, with the same metrics version, and never with a nearest-day substitute.
- Session delivery failures are read only by the admin-validated Panorama endpoint, with paginated totals and bounded recent rows; client self-read policies must never be widened for the admin report.

- Billing retention conversion uses admin-only SQL aggregates over first-contact-in-period cohorts and positive local payments; rates count only matured 30-day cohorts, preventing immature returns from inflating conversion.
- Historical checkout recovery totals are computed before bounding the detail list; preserving original status-set and channel attribution rules prevents pagination from changing the displayed totals.

- Revenue and usage tabs use presentation-only wrappers over existing metrics; recurring stocks compare exact same-version daily closings, while AI cost per payer divides period cost by current paying customers without monthly projection.
- Revenue history charts retain missing days and incompatible versions as gaps; this avoids visually inventing a continuous series.

- Historical revenue stocks use the exact current-end closing and same version when the selected period ends before today; live stocks are reserved for periods including today, preventing present-versus-past comparisons.
- Conversion page reports use first-event session attribution and separate exact ranges from month-entry daily aggregates; preserving identity boundaries prevents anonymous navigation from becoming a purchase-person funnel.
- Retention people use accepted minus all applied/cancel identities within each BRT range or week; cancellation always wins, and weekly distinct counts must never be summed into period totals.

- PIX cycles merge paid non-entry installments by due date with unpaid current mandates, deduplicated by subscription/day; entry evidence accepts mandate or paid entry installment, and paginated reads preserve paid cycles after mandate advancement or replacement without provider actions.
- Page comparison rates divide summed cohort counts and mark small samples per row; preserved daily page history advances only its review timestamp when the source shrinks, preventing repeated daily scans without rewriting counts.

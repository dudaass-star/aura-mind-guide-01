CREATE TABLE public.admin_metrics_daily (
  day DATE PRIMARY KEY,
  paying_subscribers INTEGER NOT NULL CHECK (paying_subscribers >= 0),
  recurring_contracts INTEGER NOT NULL CHECK (recurring_contracts >= 0),
  recurring_brl NUMERIC(14,2) NOT NULL CHECK (recurring_brl >= 0),
  reconciliation_complete BOOLEAN NOT NULL,
  metrics_version INTEGER NOT NULL CHECK (metrics_version > 0),
  computed_at TIMESTAMPTZ NOT NULL
);

GRANT SELECT ON public.admin_metrics_daily TO authenticated;
GRANT ALL ON public.admin_metrics_daily TO service_role;

ALTER TABLE public.admin_metrics_daily ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can read daily metrics"
  ON public.admin_metrics_daily
  FOR SELECT
  TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin')));
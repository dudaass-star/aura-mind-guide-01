ALTER FUNCTION public.admin_forecast_baseline() SET enable_nestloop=off;
ALTER FUNCTION public._forecast_payment_ledger() SET enable_nestloop=off;
ALTER FUNCTION public._forecast_retention_curve(jsonb,timestamptz) SET enable_nestloop=off;
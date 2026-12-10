REVOKE ALL ON public.admin_metrics_daily FROM anon;
REVOKE ALL ON public.admin_metrics_daily FROM authenticated;

GRANT SELECT ON public.admin_metrics_daily TO authenticated;
GRANT ALL ON public.admin_metrics_daily TO service_role;
REVOKE ALL ON TABLE public.v6_opening_usage_limits FROM public, anon, authenticated;
GRANT ALL ON TABLE public.v6_opening_usage_limits TO service_role;
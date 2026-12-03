CREATE TABLE public.v6_opening_usage_limits (
  access_hash text PRIMARY KEY,
  window_start timestamptz NOT NULL DEFAULT now(),
  attempts integer NOT NULL DEFAULT 1
);
GRANT ALL ON public.v6_opening_usage_limits TO service_role;
ALTER TABLE public.v6_opening_usage_limits ENABLE ROW LEVEL SECURITY;
CREATE POLICY service_only ON public.v6_opening_usage_limits FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE FUNCTION public.consume_v6_opening_attempt(p_access_hash text)
RETURNS boolean LANGUAGE plpgsql SET search_path = public AS $$
DECLARE n integer;
BEGIN
  IF p_access_hash !~ '^[a-f0-9]{64}$' THEN RAISE EXCEPTION 'Identificador inválido'; END IF;
  DELETE FROM public.v6_opening_usage_limits WHERE window_start < now() - interval '1 day';
  INSERT INTO public.v6_opening_usage_limits AS l(access_hash, window_start, attempts)
  VALUES(p_access_hash, now(), 1)
  ON CONFLICT(access_hash) DO UPDATE SET
    window_start = CASE WHEN l.window_start <= now() - interval '10 minutes' THEN now() ELSE l.window_start END,
    attempts = CASE WHEN l.window_start <= now() - interval '10 minutes' THEN 1 ELSE least(l.attempts + 1, 11) END
  RETURNING attempts INTO n;
  RETURN n <= 10;
END;
$$;
REVOKE ALL ON FUNCTION public.consume_v6_opening_attempt(text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_v6_opening_attempt(text) TO service_role;
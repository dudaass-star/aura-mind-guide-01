CREATE TABLE public.admin_forecast_baseline_snapshots (
 day date PRIMARY KEY,
 payload jsonb NOT NULL,
 computed_at timestamptz NOT NULL,
 duration_ms numeric NOT NULL,
 rpc_version integer NOT NULL
);
REVOKE ALL ON TABLE public.admin_forecast_baseline_snapshots FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.admin_forecast_baseline_snapshots TO authenticated;
GRANT ALL ON TABLE public.admin_forecast_baseline_snapshots TO service_role;
ALTER TABLE public.admin_forecast_baseline_snapshots ENABLE ROW LEVEL SECURITY;
CREATE POLICY admin_read_forecast_snapshots ON public.admin_forecast_baseline_snapshots FOR SELECT TO authenticated USING ((SELECT public.has_role((SELECT auth.uid()), 'admin')));
COMMENT ON TABLE public.admin_forecast_baseline_snapshots IS 'Fotos agregadas diárias BRT da Previsão; guarda indefinida, sem identidade pessoal, fora da limpeza pessoal e job 29255.';
CREATE FUNCTION public.refresh_admin_forecast_snapshot() RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp
SET statement_timeout = '120s'
AS $function$
DECLARE started timestamptz := clock_timestamp(); b jsonb; bad integer; old_claims text := current_setting('request.jwt.claims', true);
BEGIN
 -- A função não é executável por clientes; apenas o serviço/rotina recebe o contexto interno.
 PERFORM set_config('request.jwt.claims', '{"role":"service_role"}', true);
 b := public.admin_forecast_baseline();
 PERFORM set_config('request.jwt.claims', coalesce(old_claims,''), true);
 WITH RECURSIVE nodes(v) AS (
 SELECT b UNION ALL
 SELECT child.v FROM nodes n CROSS JOIN LATERAL (
 SELECT value v FROM jsonb_each(CASE WHEN jsonb_typeof(n.v)='object' THEN n.v ELSE '{}'::jsonb END)
 UNION ALL SELECT value FROM jsonb_array_elements(CASE WHEN jsonb_typeof(n.v)='array' THEN n.v ELSE '[]'::jsonb END)
 ) child
 ), fields AS (SELECT key,value FROM nodes CROSS JOIN LATERAL jsonb_each(CASE WHEN jsonb_typeof(v)='object' THEN v ELSE '{}'::jsonb END))
 SELECT count(*) INTO bad FROM fields
 WHERE key ~* '^(name|nome|email|e_mail|phone|telefone|person|user_id|profile_id|customer_id|anon_session_id|sid|reference)$'
 OR (jsonb_typeof(value)='string' AND value #>> '{}' ~* '([A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|^\+?[0-9]{10,15}$)');
 IF bad>0 THEN RAISE EXCEPTION 'Foto da Previsão bloqueada: conteúdo pessoal detectado'; END IF;
 INSERT INTO public.admin_forecast_baseline_snapshots(day,payload,computed_at,duration_ms,rpc_version)
 VALUES ((now() AT TIME ZONE 'America/Sao_Paulo')::date,b,clock_timestamp(),extract(epoch FROM (clock_timestamp()-started))*1000,(b->>'version')::integer)
 ON CONFLICT(day) DO UPDATE SET payload=excluded.payload,computed_at=excluded.computed_at,duration_ms=excluded.duration_ms,rpc_version=excluded.rpc_version;
END $function$;
REVOKE ALL ON FUNCTION public.refresh_admin_forecast_snapshot() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.refresh_admin_forecast_snapshot() TO service_role;
COMMENT ON FUNCTION public.refresh_admin_forecast_snapshot() IS 'Atualização interna da foto BRT, mesma RPC e JSON, sem alterar autorização da RPC pública; somente serviço e rotina SQL.';
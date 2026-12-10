CREATE TABLE public.admin_page_metrics_daily (
 day date NOT NULL, type text NOT NULL, page text NOT NULL,
 registered bigint NOT NULL DEFAULT 0, suspicious bigint NOT NULL DEFAULT 0, humans bigint NOT NULL DEFAULT 0,
 engaged bigint NOT NULL DEFAULT 0, scroll50 bigint NOT NULL DEFAULT 0, cta bigint NOT NULL DEFAULT 0, checkout bigint NOT NULL DEFAULT 0,
 ad bigint NOT NULL DEFAULT 0, mobile bigint NOT NULL DEFAULT 0,
 pix_modal bigint NOT NULL DEFAULT 0, pix_generated bigint NOT NULL DEFAULT 0, pix_copied bigint NOT NULL DEFAULT 0, pix_paid bigint NOT NULL DEFAULT 0, pix_abandoned bigint NOT NULL DEFAULT 0,
 card_mounted bigint NOT NULL DEFAULT 0, card_clicked bigint NOT NULL DEFAULT 0, card_declined bigint NOT NULL DEFAULT 0, card_paid bigint NOT NULL DEFAULT 0, paid bigint NOT NULL DEFAULT 0,
 observed_events bigint NOT NULL DEFAULT 0, metrics_version integer NOT NULL DEFAULT 1, coverage_complete boolean NOT NULL DEFAULT true, computed_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(day,type,page)
);
REVOKE ALL ON public.admin_page_metrics_daily FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.admin_page_metrics_daily TO authenticated;
GRANT ALL ON public.admin_page_metrics_daily TO service_role;
ALTER TABLE public.admin_page_metrics_daily ENABLE ROW LEVEL SECURITY;
CREATE POLICY admin_page_metrics_read ON public.admin_page_metrics_daily FOR SELECT TO authenticated USING ((select public.has_role((select auth.uid()),'admin')));
COMMENT ON TABLE public.admin_page_metrics_daily IS 'Histórico agregado por página sem dados pessoais; guarda indefinida. Dia de entrada da sessão dentro do mês BRT, não somável para períodos personalizados.';
CREATE FUNCTION public.admin_page_metrics(_from date, _to date, _daily boolean DEFAULT false)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE output jsonb;
BEGIN
 IF coalesce(auth.role(),'') <> 'service_role' AND NOT coalesce(public.has_role(auth.uid(),'admin'),false) THEN RAISE EXCEPTION 'Acesso exclusivo de administrador' USING ERRCODE='42501'; END IF;
 IF _from IS NULL OR _to IS NULL OR _from > _to OR _to-_from > 366 THEN RAISE EXCEPTION 'Período inválido; máximo de 367 dias' USING ERRCODE='22023'; END IF;
 WITH events AS MATERIALIZED (
  SELECT id,anon_session_id AS sid,step,meta,created_at, (created_at AT TIME ZONE 'America/Sao_Paulo')::date AS event_day
  FROM public.checkout_funnel_events
  WHERE created_at >= (_from::timestamp AT TIME ZONE 'America/Sao_Paulo') AND created_at < ((_to+1)::timestamp AT TIME ZONE 'America/Sao_Paulo') AND nullif(anon_session_id,'') IS NOT NULL
 ), flags AS (
 SELECT sid, count(*) AS event_count,
 bool_or(step NOT IN ('landing_view','ad_landing')) AS other,
 bool_or(step='ad_landing' OR coalesce(meta->>'search','') ~* '(fbclid|utm_)') AS ad,
 bool_or(coalesce(meta->>'ua','') ~* '(iphone|android|mobile)') AS mobile,
 bool_or(step='landing_scroll_50' OR step='landing_scroll_75' OR step='landing_scroll_100') AS scroll50,
 bool_or(step='landing_cta_click') AS cta, bool_or(step='page_view') AS checkout,
 bool_or(step='pix_modal_open') AS pix_modal, bool_or(step='pix_qr_generated') AS pix_generated, bool_or(step='pix_copy') AS pix_copied,
 bool_or(step='pix_abandoned') AS pix_abandoned, bool_or(step='embedded_mounted') AS card_mounted,
 bool_or(step='card_submit' OR step='card_pay_click') AS card_clicked, bool_or(step='card_declined') AS card_declined,
 bool_or(step='embedded_mounted') AND bool_or(step='return_view') AS card_paid
 FROM events GROUP BY sid
 ), pix_links AS (
 SELECT e.sid, e.meta->>'checkoutSessionId' AS checkout_id FROM events e WHERE e.step='pix_copy' AND coalesce(e.meta->>'checkoutSessionId','') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' GROUP BY 1,2
 ), unique_links AS (
 SELECT checkout_id FROM pix_links GROUP BY checkout_id HAVING count(DISTINCT sid)=1
 ), pix AS (
 SELECT DISTINCT l.sid FROM pix_links l JOIN unique_links u USING(checkout_id) JOIN public.checkout_sessions s ON s.id=l.checkout_id::uuid AND s.status='completed'
 WHERE coalesce(s.email,'') NOT ILIKE '%@olaaura.com.br%' AND (s.completed_at IS NULL OR s.completed_at <= now())
 ), anchors AS (
 SELECT DISTINCT ON(sid,step) sid,step,meta,event_day FROM events WHERE step IN ('landing_view','page_view') ORDER BY sid,step,created_at,id
 ), classified AS (
 SELECT CASE WHEN _daily THEN a.event_day ELSE _from END AS day, CASE WHEN a.step='landing_view' THEN 'landing' ELSE 'checkout' END AS type,
 CASE WHEN a.step='landing_view' THEN coalesce(nullif(a.meta->>'lp',''),'') ELSE split_part(split_part(coalesce(a.meta->>'path',''),'?',1),'#',1) END AS raw_page,
 f.*, (a.step='landing_view' AND a.meta->>'viewport'='1920x1080' AND NOT f.other) AS suspect, p.sid IS NOT NULL AS pix_paid
 FROM anchors a JOIN flags f USING(sid) LEFT JOIN pix p USING(sid)
 ), normalized AS (
 SELECT *, CASE WHEN raw_page ~ '^/?[a-zA-Z][a-zA-Z0-9/_-]{0,95}$' AND raw_page !~ '[0-9]{6}' AND raw_page !~* '[0-9a-f]{8}-[0-9a-f]{4}' THEN raw_page ELSE '(sem identificação)' END AS page FROM classified
 ), aggregated AS (
 SELECT day,type,page,count(*) AS registered,count(*) FILTER(WHERE suspect) AS suspicious,count(*) FILTER(WHERE NOT suspect) AS humans,
 count(*) FILTER(WHERE NOT suspect AND other) AS engaged,count(*) FILTER(WHERE NOT suspect AND scroll50) AS scroll50,count(*) FILTER(WHERE NOT suspect AND cta) AS cta,count(*) FILTER(WHERE NOT suspect AND checkout) AS checkout,
 count(*) FILTER(WHERE NOT suspect AND ad) AS ad,count(*) FILTER(WHERE NOT suspect AND mobile) AS mobile,
 count(*) FILTER(WHERE NOT suspect AND pix_modal) AS pix_modal,count(*) FILTER(WHERE NOT suspect AND pix_generated) AS pix_generated,count(*) FILTER(WHERE NOT suspect AND pix_copied) AS pix_copied,count(*) FILTER(WHERE NOT suspect AND pix_paid) AS pix_paid,count(*) FILTER(WHERE NOT suspect AND pix_abandoned) AS pix_abandoned,
 count(*) FILTER(WHERE NOT suspect AND card_mounted) AS card_mounted,count(*) FILTER(WHERE NOT suspect AND card_clicked) AS card_clicked,count(*) FILTER(WHERE NOT suspect AND card_declined) AS card_declined,count(*) FILTER(WHERE NOT suspect AND card_paid) AS card_paid,count(*) FILTER(WHERE NOT suspect AND (pix_paid OR card_paid)) AS paid,
 sum(event_count) AS observed_events,1 AS metrics_version,true AS coverage_complete
 FROM normalized GROUP BY day,type,page
 ), empty_days AS (
 SELECT d::date AS day,t.type,'(sem atividade)'::text AS page FROM generate_series(_from::timestamp,_to::timestamp,'1 day') d CROSS JOIN (VALUES('landing'),('checkout')) t(type) WHERE _daily AND NOT EXISTS(SELECT 1 FROM aggregated a WHERE a.day=d::date AND a.type=t.type)
 )
 SELECT jsonb_build_object('rows',coalesce((SELECT jsonb_agg(to_jsonb(a) ORDER BY day,type,page) FROM aggregated a),'[]'::jsonb) || coalesce((SELECT jsonb_agg(jsonb_build_object('day',day,'type',type,'page',page,'metrics_version',1,'coverage_complete',true,'observed_events',0)) FROM empty_days),'[]'::jsonb), 'from',_from,'to',_to,'daily',_daily,'metrics_version',1,'source_events',(SELECT count(*) FROM events),'computed_at',now()) INTO output;
 RETURN output;
END $$;
REVOKE ALL ON FUNCTION public.admin_page_metrics(date,date,boolean) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.admin_page_metrics(date,date,boolean) TO authenticated,service_role;
COMMENT ON FUNCTION public.admin_page_metrics(date,date,boolean) IS 'Consulta admin somente leitura. Sessões distintas por primeiro landing_view/page_view na janela. PIX por checkoutSessionId/completed sem colisão; cartão montado+return_view aproximado. Para diário consultar mês BRT inteiro.';
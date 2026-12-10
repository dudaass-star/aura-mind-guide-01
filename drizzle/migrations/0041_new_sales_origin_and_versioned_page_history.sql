ALTER TABLE public.checkout_sessions ADD COLUMN sale_origin jsonb;
COMMENT ON COLUMN public.checkout_sessions.sale_origin IS 'Origem opcional da venda nova; validada no servidor e atualizada por id somente enquanto nula, fora da criação crítica do checkout. Segue a guarda do checkout.';
CREATE TABLE public.admin_page_metrics_daily_versions (
 day date NOT NULL,
 type text NOT NULL,
 page text NOT NULL,
 registered bigint NOT NULL DEFAULT 0,
 suspicious bigint NOT NULL DEFAULT 0,
 humans bigint NOT NULL DEFAULT 0,
 engaged bigint NOT NULL DEFAULT 0,
 scroll50 bigint NOT NULL DEFAULT 0,
 cta bigint NOT NULL DEFAULT 0,
 checkout bigint NOT NULL DEFAULT 0,
 ad bigint NOT NULL DEFAULT 0,
 mobile bigint NOT NULL DEFAULT 0,
 pix_modal bigint NOT NULL DEFAULT 0,
 pix_generated bigint NOT NULL DEFAULT 0,
 pix_copied bigint NOT NULL DEFAULT 0,
 pix_paid bigint NOT NULL DEFAULT 0,
 pix_abandoned bigint NOT NULL DEFAULT 0,
 card_mounted bigint NOT NULL DEFAULT 0,
 card_clicked bigint NOT NULL DEFAULT 0,
 card_declined bigint NOT NULL DEFAULT 0,
 card_paid bigint NOT NULL DEFAULT 0,
 paid bigint NOT NULL DEFAULT 0,
 observed_events bigint NOT NULL DEFAULT 0,
 metrics_version integer NOT NULL DEFAULT 2,
 coverage_complete boolean NOT NULL DEFAULT true,
 computed_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY (day, type, page, metrics_version)
);
REVOKE ALL ON TABLE public.admin_page_metrics_daily_versions FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.admin_page_metrics_daily_versions TO authenticated;
GRANT ALL ON TABLE public.admin_page_metrics_daily_versions TO service_role;
ALTER TABLE public.admin_page_metrics_daily_versions ENABLE ROW LEVEL SECURITY;
CREATE POLICY admin_page_metrics_versions_read ON public.admin_page_metrics_daily_versions FOR SELECT TO authenticated USING ((select public.has_role((select auth.uid()), 'admin')));
CREATE INDEX admin_page_metrics_daily_versions_version_day_idx ON public.admin_page_metrics_daily_versions (metrics_version, day);
COMMENT ON TABLE public.admin_page_metrics_daily_versions IS 'Histórico agregado versionado por dia BRT; sem dados pessoais. Guarda indefinida. Não substitui nem reescreve admin_page_metrics_daily v1.';
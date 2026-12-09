CREATE OR REPLACE FUNCTION public.admin_ai_usage_aggregates(_date_from timestamptz, _date_to timestamptz)
RETURNS TABLE (
  function_name text,
  call_type text,
  model text,
  prompt_tokens bigint,
  completion_tokens bigint,
  cached_tokens bigint,
  calls bigint
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    logs.function_name,
    logs.call_type,
    logs.model,
    sum(logs.prompt_tokens)::bigint AS prompt_tokens,
    sum(logs.completion_tokens)::bigint AS completion_tokens,
    sum(logs.cached_tokens)::bigint AS cached_tokens,
    count(*)::bigint AS calls
  FROM public.token_usage_logs AS logs
  WHERE logs.created_at >= _date_from
    AND logs.created_at < _date_to
    AND (
      public.has_role((select auth.uid()), 'admin')
      OR coalesce(current_setting('request.jwt.claim.role', true), '') = 'service_role'
    )
  GROUP BY logs.function_name, logs.call_type, logs.model;
$$;

REVOKE EXECUTE ON FUNCTION public.admin_ai_usage_aggregates(timestamptz, timestamptz) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.admin_ai_usage_aggregates(timestamptz, timestamptz) TO authenticated, service_role;
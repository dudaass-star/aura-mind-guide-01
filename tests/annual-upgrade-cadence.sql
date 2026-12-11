-- Executar em sessão privilegiada. A subtransação desfaz todos os registros
-- de teste; se existir cadência real para esta conta, nenhuma linha é tocada.
DO $test$
DECLARE uid uuid:='d2d4526a-0094-4e26-a435-429ed074b102'; owned uuid; a jsonb; b jsonb; oid uuid; oid2 uuid; stamp timestamptz; n integer;
BEGIN
 BEGIN
  INSERT INTO public.annual_upgrade_states(user_id) VALUES(uid) ON CONFLICT DO NOTHING RETURNING user_id INTO owned;
  IF owned IS NULL THEN RAISE EXCEPTION 'Existing real state: test refused without changes'; END IF;
  a:=public.manage_annual_upgrade(uid,'get',NULL,'essencial','session','test-cycle',now()); oid:=(a->'offer'->>'id')::uuid;
  IF oid IS NULL OR (a->'offer'->>'expires_at')::timestamptz NOT BETWEEN now()+interval '47 hours 59 minutes' AND now()+interval '48 hours 1 minute' THEN RAISE EXCEPTION '48h_failed'; END IF;
  IF (a->'offer'->>'push_due_at')::timestamptz NOT BETWEEN now()+interval '44 minutes' AND now()+interval '46 minutes' THEN RAISE EXCEPTION '45min_failed'; END IF;
  b:=public.manage_annual_upgrade(uid,'get',NULL,'essencial','session','test-cycle',now());
  IF (b->'offer'->>'id')::uuid IS DISTINCT FROM oid THEN RAISE EXCEPTION 'duplicate_offer'; END IF;
  UPDATE public.annual_upgrade_offers SET push_due_at=now() WHERE id=oid;
  IF public.manage_annual_upgrade(uid,'claim_push',oid,NULL,NULL,'test-cycle',NULL) IS NULL THEN RAISE EXCEPTION 'claim_failed'; END IF;
  IF public.manage_annual_upgrade(uid,'claim_push',oid,NULL,NULL,'test-cycle',NULL) IS NOT NULL THEN RAISE EXCEPTION 'duplicate_push'; END IF;
  PERFORM public.manage_annual_upgrade(uid,'dismiss',oid);
  SELECT suppressed_until,dismissed_count INTO stamp,n FROM public.annual_upgrade_states WHERE user_id=owned;
  IF n<>1 OR stamp NOT BETWEEN now()+interval '20 days 23 hours' AND now()+interval '21 days 1 hour' THEN RAISE EXCEPTION 'first_dismiss_failed'; END IF;
  PERFORM public.manage_annual_upgrade(uid,'dismiss',oid);
  IF (SELECT dismissed_count FROM public.annual_upgrade_states WHERE user_id=owned)<>1 THEN RAISE EXCEPTION 'repeat_dismiss_counted'; END IF;
  UPDATE public.annual_upgrade_states SET suppressed_until=now()-interval '1 day',last_offered_at=now()-interval '22 days',last_push_at=now()-interval '22 days' WHERE user_id=owned;
  b:=public.manage_annual_upgrade(uid,'get',NULL,'essencial','practice','test-cycle',NULL); oid2:=(b->'offer'->>'id')::uuid;
  IF oid2 IS NULL OR oid2=oid THEN RAISE EXCEPTION 'second_offer_failed'; END IF;
  UPDATE public.annual_upgrade_offers SET push_due_at=now() WHERE id=oid2;
  IF public.manage_annual_upgrade(uid,'claim_push',oid2,NULL,NULL,'test-cycle',NULL) IS NOT NULL THEN RAISE EXCEPTION 'same_cycle_push_allowed'; END IF;
  UPDATE public.annual_upgrade_states SET last_push_at=now()-interval '20 days',last_push_cycle='older' WHERE user_id=owned;
  IF public.manage_annual_upgrade(uid,'claim_push',oid2,NULL,NULL,'new-cycle',NULL) IS NOT NULL THEN RAISE EXCEPTION '21day_push_allowed'; END IF;
  PERFORM public.manage_annual_upgrade(uid,'dismiss',oid2);
  SELECT suppressed_until,dismissed_count INTO stamp,n FROM public.annual_upgrade_states WHERE user_id=owned;
  IF n<>2 OR stamp NOT BETWEEN now()+interval '89 days 23 hours' AND now()+interval '90 days 1 hour' THEN RAISE EXCEPTION 'second_dismiss_failed'; END IF;
  b:=public.manage_annual_upgrade(uid,'get',NULL,'essencial','calendar','new-cycle',NULL);
  IF (b->>'suppressed')::boolean IS DISTINCT FROM true THEN RAISE EXCEPTION 'suppression_failed'; END IF;
  RAISE EXCEPTION USING ERRCODE='ZX001',MESSAGE='passed_rollback';
 EXCEPTION WHEN SQLSTATE 'ZX001' THEN RAISE NOTICE 'PASS: all assertions passed; all test records rolled back';
 END;
END;
$test$;

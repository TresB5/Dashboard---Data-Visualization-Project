WITH scopes AS (SELECT NULL::text AS state_id UNION ALL SELECT state_id FROM public.senate_v1_cohort),
segments AS (SELECT NULL::text AS settlement_type UNION ALL SELECT DISTINCT settlement_type FROM public.senate_counties),
contexts AS (SELECT d.snapshot_date,s.state_id,g.settlement_type FROM public.senate_v1_dim_date d CROSS JOIN scopes s CROSS JOIN segments g),
metrics AS (SELECT c.snapshot_date,c.state_id,c.settlement_type,k.* FROM contexts c CROSS JOIN LATERAL public.senate_v1_kpis(c.snapshot_date,CASE WHEN c.state_id IS NULL THEN NULL ELSE ARRAY[c.state_id] END,CASE WHEN c.settlement_type IS NULL THEN NULL ELSE ARRAY[c.settlement_type] END,'baseline',true) k WHERE k.kpi IN ('candidate_a_support','undecided_share','expected_turnout','polling_margin')),
records AS (SELECT p.* FROM public.senate_v1_polling p JOIN public.senate_v1_cohort c USING(state_id) WHERE p.snapshot_date IN ('2028-09-01','2028-10-01'))
SELECT jsonb_build_object('contract_version','1.1.0','exported_at',clock_timestamp(),'data_mode','versioned Supabase model export','synthetic',true,'current_date','2028-10-01','prior_date','2028-09-01',
'states',(SELECT jsonb_agg(jsonb_build_object('id',s.state_id,'name',s.state_name) ORDER BY s.state_name) FROM public.senate_states s JOIN public.senate_v1_cohort c USING(state_id)),
'metrics',(SELECT jsonb_agg(to_jsonb(m) ORDER BY snapshot_date,state_id NULLS FIRST,settlement_type NULLS FIRST,kpi) FROM metrics m),
'records',(SELECT jsonb_agg(to_jsonb(r) ORDER BY state_id,county_id,snapshot_date) FROM records r)) AS export;

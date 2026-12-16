WITH source AS (
 SELECT p.*,c.eligible_voters,c.state_id,c.settlement_type,
 c.eligible_voters::numeric*p.expected_turnout_pct/100 AS w
 FROM public.senate_polling_snapshots p
 JOIN public.senate_counties c ON c.county_id=p.county_id
 WHERE p.snapshot_date=DATE '2028-10-01' AND c.state_id='MI' AND c.settlement_type='suburban'
), direct AS (
 SELECT count(*) AS records,
 sum(w*support_a_pct/100) AS numerator,sum(w) AS denominator,
 100*sum(w*support_a_pct/100)/nullif(sum(w),0) AS value FROM source
), modeled AS (
 SELECT * FROM public.senate_v1_kpis(DATE '2028-10-01',ARRAY['MI'],ARRAY['suburban'],'baseline',true)
 WHERE kpi='candidate_a_support'
), date_dim AS (SELECT * FROM public.senate_v1_dim_date),
 checks AS (
 SELECT 'state_dimension_duplicate_groups' AS check_name,count(*)::bigint AS failures FROM (SELECT state_id FROM public.senate_states GROUP BY 1 HAVING count(*)<>1) x
 UNION ALL SELECT 'county_dimension_duplicate_groups',count(*) FROM (SELECT county_id FROM public.senate_counties GROUP BY 1 HAVING count(*)<>1) x
 UNION ALL SELECT 'date_dimension_duplicate_groups',count(*) FROM (SELECT snapshot_date FROM date_dim GROUP BY 1 HAVING count(*)<>1) x
 UNION ALL SELECT 'scenario_dimension_duplicate_groups',count(*) FROM (SELECT scenario_id FROM public.senate_scenarios GROUP BY 1 HAVING count(*)<>1) x
 UNION ALL SELECT 'polling_fact_duplicate_groups',count(*) FROM (SELECT county_id,snapshot_date FROM public.senate_polling_snapshots GROUP BY 1,2 HAVING count(*)<>1) x
 UNION ALL SELECT 'simulation_fact_duplicate_groups',count(*) FROM (SELECT county_id,snapshot_date,scenario_id FROM public.senate_simulation_results GROUP BY 1,2,3 HAVING count(*)<>1) x
 UNION ALL SELECT 'missing_county_state_keys',count(*) FROM public.senate_counties WHERE state_id IS NULL
 UNION ALL SELECT 'orphan_county_states',count(*) FROM public.senate_counties c LEFT JOIN public.senate_states s USING(state_id) WHERE c.state_id IS NOT NULL AND s.state_id IS NULL
 UNION ALL SELECT 'missing_poll_dimension_keys',count(*) FROM public.senate_polling_snapshots WHERE county_id IS NULL OR snapshot_date IS NULL
 UNION ALL SELECT 'orphan_poll_counties',count(*) FROM public.senate_polling_snapshots p LEFT JOIN public.senate_counties c USING(county_id) WHERE p.county_id IS NOT NULL AND c.county_id IS NULL
 UNION ALL SELECT 'orphan_poll_dates',count(*) FROM public.senate_polling_snapshots p LEFT JOIN date_dim d USING(snapshot_date) WHERE p.snapshot_date IS NOT NULL AND d.snapshot_date IS NULL
 UNION ALL SELECT 'missing_simulation_dimension_keys',count(*) FROM public.senate_simulation_results WHERE county_id IS NULL OR snapshot_date IS NULL OR scenario_id IS NULL
 UNION ALL SELECT 'orphan_simulation_counties',count(*) FROM public.senate_simulation_results s LEFT JOIN public.senate_counties c USING(county_id) WHERE s.county_id IS NOT NULL AND c.county_id IS NULL
 UNION ALL SELECT 'orphan_simulation_dates',count(*) FROM public.senate_simulation_results s LEFT JOIN date_dim d USING(snapshot_date) WHERE s.snapshot_date IS NOT NULL AND d.snapshot_date IS NULL
 UNION ALL SELECT 'orphan_simulation_scenarios',count(*) FROM public.senate_simulation_results s LEFT JOIN public.senate_scenarios c USING(scenario_id) WHERE s.scenario_id IS NOT NULL AND c.scenario_id IS NULL
 UNION ALL SELECT 'orphan_simulation_poll_integrity_fk',count(*) FROM public.senate_simulation_results s LEFT JOIN public.senate_polling_snapshots p USING(county_id,snapshot_date) WHERE p.county_id IS NULL
), join_counts AS (
 SELECT 'poll_source' AS stage,count(*) AS rows FROM public.senate_polling_snapshots
 UNION ALL SELECT 'poll_after_county',count(*) FROM public.senate_polling_snapshots p JOIN public.senate_counties c USING(county_id)
 UNION ALL SELECT 'poll_after_state',count(*) FROM public.senate_polling_snapshots p JOIN public.senate_counties c USING(county_id) JOIN public.senate_states st USING(state_id)
 UNION ALL SELECT 'poll_after_all_dimensions',count(*) FROM public.senate_v1_polling
 UNION ALL SELECT 'simulation_source',count(*) FROM public.senate_simulation_results
 UNION ALL SELECT 'simulation_after_county',count(*) FROM public.senate_simulation_results s JOIN public.senate_counties c USING(county_id)
 UNION ALL SELECT 'simulation_after_state',count(*) FROM public.senate_simulation_results s JOIN public.senate_counties c USING(county_id) JOIN public.senate_states st USING(state_id)
 UNION ALL SELECT 'simulation_after_date',count(*) FROM public.senate_simulation_results s JOIN public.senate_counties c USING(county_id) JOIN public.senate_states st USING(state_id) JOIN date_dim d USING(snapshot_date)
 UNION ALL SELECT 'simulation_after_all_dimensions',count(*) FROM public.senate_v1_simulation
 UNION ALL SELECT 'poll_competitive_cohort_both_dates',count(*) FROM public.senate_v1_polling WHERE state_id IN(SELECT state_id FROM public.senate_v1_cohort)
 UNION ALL SELECT 'sim_competitive_cohort_both_dates_all_scenarios',count(*) FROM public.senate_v1_simulation WHERE state_id IN(SELECT state_id FROM public.senate_v1_cohort)
 UNION ALL SELECT 'unsafe_fact_join',count(*) FROM public.senate_polling_snapshots p JOIN public.senate_simulation_results s USING(county_id,snapshot_date)
)
SELECT jsonb_build_object(
 'checked_at',clock_timestamp(),
 'reconciliation',(SELECT to_jsonb(x) FROM (SELECT d.records AS direct_records,m.source_records AS model_records,d.numerator AS direct_numerator,m.numerator AS model_numerator,d.denominator AS direct_denominator,m.denominator AS model_denominator,d.value AS direct_value,m.value AS model_value,d.numerator-m.numerator AS numerator_delta,d.denominator-m.denominator AS denominator_delta,d.value-m.value AS rate_delta FROM direct d CROSS JOIN modeled m) x),
 'checks',(SELECT jsonb_agg(to_jsonb(c)) FROM checks c),
 'join_counts',(SELECT jsonb_agg(to_jsonb(j)) FROM join_counts j),
 'cohort',(SELECT jsonb_agg(to_jsonb(c)) FROM public.senate_v1_cohort c),
 'empty_filter_test',(SELECT jsonb_agg(to_jsonb(k)) FROM public.senate_v1_kpis(DATE '2028-10-01',ARRAY['NO_STATE'],NULL,'baseline',true) k),
 'dictionary',(SELECT jsonb_agg(to_jsonb(d)) FROM public.senate_data_dictionary d),
 'model_kpis',(SELECT jsonb_agg(to_jsonb(k)) FROM public.senate_v1_kpis(DATE '2028-10-01',ARRAY['MI'],ARRAY['suburban'],'baseline',true) k)
) AS evidence;

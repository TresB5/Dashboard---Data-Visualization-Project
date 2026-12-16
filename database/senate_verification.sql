WITH checks AS (
SELECT 'missing_required_values' AS check_name,count(*)::bigint AS failure_count FROM (
 SELECT to_jsonb(s) AS obj FROM public.senate_states s UNION ALL SELECT to_jsonb(c) FROM public.senate_counties c UNION ALL SELECT to_jsonb(p) FROM public.senate_polling_snapshots p UNION ALL SELECT to_jsonb(s) FROM public.senate_scenarios s UNION ALL SELECT to_jsonb(r) FROM public.senate_simulation_results r
) x CROSS JOIN LATERAL jsonb_each(obj) e WHERE e.value='null'::jsonb
UNION ALL SELECT 'duplicate_primary_keys',count(*) FROM (
SELECT state_id FROM public.senate_states GROUP BY state_id HAVING count(*)>1 UNION ALL
SELECT county_id FROM public.senate_counties GROUP BY county_id HAVING count(*)>1 UNION ALL
SELECT county_id||snapshot_date FROM public.senate_polling_snapshots GROUP BY county_id,snapshot_date HAVING count(*)>1 UNION ALL
SELECT scenario_id FROM public.senate_scenarios GROUP BY scenario_id HAVING count(*)>1 UNION ALL
SELECT county_id||snapshot_date||scenario_id FROM public.senate_simulation_results GROUP BY county_id,snapshot_date,scenario_id HAVING count(*)>1) d
UNION ALL SELECT 'missing_child_reference_keys',count(*) FROM (
 SELECT state_id AS k FROM public.senate_counties UNION ALL SELECT county_id FROM public.senate_polling_snapshots UNION ALL SELECT county_id FROM public.senate_simulation_results UNION ALL SELECT scenario_id FROM public.senate_simulation_results
) x WHERE k IS NULL OR trim(k)=''
UNION ALL SELECT 'counties_without_state',count(*) FROM public.senate_counties c LEFT JOIN public.senate_states s USING(state_id) WHERE c.state_id IS NOT NULL AND s.state_id IS NULL
UNION ALL SELECT 'polls_without_county',count(*) FROM public.senate_polling_snapshots p LEFT JOIN public.senate_counties c USING(county_id) WHERE p.county_id IS NOT NULL AND c.county_id IS NULL
UNION ALL SELECT 'simulations_without_poll',count(*) FROM public.senate_simulation_results r LEFT JOIN public.senate_polling_snapshots p USING(county_id,snapshot_date) WHERE r.county_id IS NOT NULL AND p.county_id IS NULL
UNION ALL SELECT 'simulations_without_scenario',count(*) FROM public.senate_simulation_results r LEFT JOIN public.senate_scenarios s USING(scenario_id) WHERE r.scenario_id IS NOT NULL AND s.scenario_id IS NULL
UNION ALL SELECT 'invalid_poll_values',count(*) FROM public.senate_polling_snapshots WHERE support_a_pct NOT BETWEEN 0 AND 100 OR support_b_pct NOT BETWEEN 0 AND 100 OR undecided_pct NOT BETWEEN 0 AND 100 OR expected_turnout_pct NOT BETWEEN 0 AND 100 OR support_a_pct+support_b_pct+undecided_pct<>100 OR sample_size<100 OR design_effect<1
UNION ALL SELECT 'incomplete_county_dates',count(*) FROM public.senate_counties c CROSS JOIN (VALUES('2028-09-01'::date),('2028-10-01'::date)) d(dt) LEFT JOIN public.senate_polling_snapshots p ON p.county_id=c.county_id AND p.snapshot_date=d.dt WHERE p.county_id IS NULL
UNION ALL SELECT 'incomplete_scenario_coverage',count(*) FROM public.senate_polling_snapshots p CROSS JOIN public.senate_scenarios s LEFT JOIN public.senate_simulation_results r USING(county_id,snapshot_date,scenario_id) WHERE r.county_id IS NULL
UNION ALL SELECT 'unreconciled_simulated_votes',count(*) FROM public.senate_simulation_results WHERE abs(votes_a+votes_b-expected_ballots)>0.000002
UNION ALL SELECT 'incorrect_scenario_calculation',count(*) FROM public.senate_simulation_results r JOIN public.senate_polling_snapshots p USING(county_id,snapshot_date) JOIN public.senate_counties c USING(county_id) JOIN public.senate_scenarios s USING(scenario_id) WHERE abs(r.expected_ballots-c.eligible_voters*greatest(0,least(100,p.expected_turnout_pct+s.turnout_delta_pp))/100)>0.000002 OR abs(r.votes_a-r.expected_ballots*(p.support_a_pct+p.undecided_pct*s.undecided_to_a_share)/100)>0.000002
UNION ALL SELECT 'state_share_reconciliation',count(*) FROM public.senate_state_summary WHERE abs(support_a_pct+support_b_pct+undecided_pct-100)>0.000001
UNION ALL SELECT 'baseline_state_reconciliation',count(*) FROM public.senate_state_scenarios r JOIN public.senate_state_summary p USING(state_id,snapshot_date) WHERE scenario_id='baseline' AND (abs(r.expected_ballots-p.expected_ballots)>0.0001 OR abs(r.margin_pp-p.margin_pp)>0.000001)
UNION ALL SELECT 'invalid_uncertainty',count(*) FROM public.senate_county_detail WHERE effective_sample_size<=0 OR margin_moe95_pp<=0 OR support_a_moe95_pp<=0
)
SELECT * FROM checks ORDER BY check_name;

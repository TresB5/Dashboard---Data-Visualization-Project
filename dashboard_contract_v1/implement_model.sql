BEGIN;
CREATE OR REPLACE VIEW public.senate_v1_dim_date WITH (security_invoker=true) AS
SELECT snapshot_date FROM public.senate_polling_snapshots
UNION SELECT snapshot_date FROM public.senate_simulation_results;

CREATE OR REPLACE VIEW public.senate_v1_polling WITH (security_invoker=true) AS
SELECT p.*, c.state_id,st.state_name,c.county_name,c.settlement_type,c.eligible_voters,
 c.eligible_voters::numeric*p.expected_turnout_pct/100 AS expected_ballots
FROM public.senate_polling_snapshots p
JOIN public.senate_counties c ON c.county_id=p.county_id
JOIN public.senate_states st ON st.state_id=c.state_id
JOIN public.senate_v1_dim_date d ON d.snapshot_date=p.snapshot_date;

CREATE OR REPLACE VIEW public.senate_v1_simulation WITH (security_invoker=true) AS
SELECT s.*,c.state_id,st.state_name,c.county_name,c.settlement_type,
 sc.scenario_name,sc.turnout_delta_pp,sc.undecided_to_a_share
FROM public.senate_simulation_results s
JOIN public.senate_counties c ON c.county_id=s.county_id
JOIN public.senate_states st ON st.state_id=c.state_id
JOIN public.senate_v1_dim_date d ON d.snapshot_date=s.snapshot_date
JOIN public.senate_scenarios sc ON sc.scenario_id=s.scenario_id;

CREATE OR REPLACE VIEW public.senate_v1_cohort WITH (security_invoker=true) AS
SELECT state_id,DATE '2028-10-01' AS cohort_anchor_date,
 sum(expected_ballots*(support_a_pct-support_b_pct))/nullif(sum(expected_ballots),0) AS anchor_margin_pp
FROM public.senate_v1_polling WHERE snapshot_date=DATE '2028-10-01'
GROUP BY state_id
HAVING abs(sum(expected_ballots*(support_a_pct-support_b_pct))/nullif(sum(expected_ballots),0))<=5;

CREATE OR REPLACE FUNCTION public.senate_v1_kpis(
 p_date date,
 p_states text[] DEFAULT NULL,
 p_settlements text[] DEFAULT NULL,
 p_scenario text DEFAULT 'baseline',
 p_competitive_only boolean DEFAULT true
) RETURNS TABLE (
 kpi text,numerator numeric,denominator numeric,value numeric,unit text,
 source_records bigint,excluded_missing_records bigint
) LANGUAGE sql STABLE SECURITY INVOKER SET search_path=pg_catalog,public AS $fn$
WITH p AS (
 SELECT *,
 eligible_voters IS NOT NULL AND expected_turnout_pct IS NOT NULL AS ok_turnout,
 eligible_voters IS NOT NULL AND expected_turnout_pct IS NOT NULL AND support_a_pct IS NOT NULL AS ok_a,
 eligible_voters IS NOT NULL AND expected_turnout_pct IS NOT NULL AND undecided_pct IS NOT NULL AS ok_u,
 eligible_voters IS NOT NULL AND expected_turnout_pct IS NOT NULL AND support_a_pct IS NOT NULL AND support_b_pct IS NOT NULL AS ok_margin
 FROM public.senate_v1_polling p
 WHERE snapshot_date=p_date
 AND (p_states IS NULL OR state_id=ANY(p_states))
 AND (p_settlements IS NULL OR settlement_type=ANY(p_settlements))
 AND (NOT p_competitive_only OR EXISTS(SELECT 1 FROM public.senate_v1_cohort c WHERE c.state_id=p.state_id))
), s AS (
 SELECT *,votes_a IS NOT NULL AND votes_b IS NOT NULL AND expected_ballots IS NOT NULL AS ok_margin
 FROM public.senate_v1_simulation s
 WHERE snapshot_date=p_date AND scenario_id=p_scenario
 AND (p_states IS NULL OR state_id=ANY(p_states))
 AND (p_settlements IS NULL OR settlement_type=ANY(p_settlements))
 AND (NOT p_competitive_only OR EXISTS(SELECT 1 FROM public.senate_v1_cohort c WHERE c.state_id=s.state_id))
), components AS (
 SELECT 'candidate_a_support'::text AS kpi,
 sum(expected_ballots*support_a_pct/100) FILTER(WHERE ok_a) AS n,
 sum(expected_ballots) FILTER(WHERE ok_a) AS d,'%'::text AS unit,
 count(*) AS records,count(*) FILTER(WHERE NOT ok_a) AS excluded FROM p
 UNION ALL SELECT 'undecided_share',sum(expected_ballots*undecided_pct/100) FILTER(WHERE ok_u),
 sum(expected_ballots) FILTER(WHERE ok_u),'%',count(*),count(*) FILTER(WHERE NOT ok_u) FROM p
 UNION ALL SELECT 'expected_turnout',sum(expected_ballots) FILTER(WHERE ok_turnout),
 sum(eligible_voters) FILTER(WHERE ok_turnout),'%',count(*),count(*) FILTER(WHERE NOT ok_turnout) FROM p
 UNION ALL SELECT 'polling_margin',sum(expected_ballots*(support_a_pct-support_b_pct)/100) FILTER(WHERE ok_margin),
 sum(expected_ballots) FILTER(WHERE ok_margin),'pp',count(*),count(*) FILTER(WHERE NOT ok_margin) FROM p
 UNION ALL SELECT 'scenario_margin',sum(votes_a-votes_b) FILTER(WHERE ok_margin),
 sum(expected_ballots) FILTER(WHERE ok_margin),'pp',count(*),count(*) FILTER(WHERE NOT ok_margin) FROM s
)
SELECT kpi,n,d,100*n/nullif(d,0),unit,records,excluded FROM components;
$fn$;

REVOKE ALL ON public.senate_v1_dim_date,public.senate_v1_polling,public.senate_v1_simulation,public.senate_v1_cohort FROM PUBLIC,anon;
GRANT SELECT ON public.senate_v1_dim_date,public.senate_v1_polling,public.senate_v1_simulation,public.senate_v1_cohort TO authenticated;
REVOKE ALL ON FUNCTION public.senate_v1_kpis(date,text[],text[],text,boolean) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.senate_v1_kpis(date,text[],text[],text,boolean) TO authenticated;
COMMENT ON FUNCTION public.senate_v1_kpis(date,text[],text[],text,boolean) IS 'Dashboard semantic contract 1.0.0. One date and one scenario; fixed full-state Oct 1 2028 cohort before segment filters. Returns numerator and denominator for reconciliation.';
COMMIT;

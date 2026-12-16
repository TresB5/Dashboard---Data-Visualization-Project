WITH configs AS (
 SELECT c.state_id,p.snapshot_date,c.settlement_type
 FROM public.senate_polling_snapshots p JOIN public.senate_counties c USING(county_id)
 GROUP BY 1,2,3
), raw_poll AS (
 SELECT c.state_id,p.snapshot_date,c.settlement_type,
 sum(c.eligible_voters::numeric*p.expected_turnout_pct/100*p.support_a_pct/100) AS a,
 sum(c.eligible_voters::numeric*p.expected_turnout_pct/100*p.undecided_pct/100) AS u,
 sum(c.eligible_voters::numeric*p.expected_turnout_pct/100*(p.support_a_pct-p.support_b_pct)/100) AS m,
 sum(c.eligible_voters::numeric*p.expected_turnout_pct/100) AS w,sum(c.eligible_voters) AS e
 FROM public.senate_polling_snapshots p JOIN public.senate_counties c USING(county_id)
 GROUP BY 1,2,3
), expected_poll AS (
 SELECT r.state_id,r.snapshot_date,r.settlement_type,x.* FROM raw_poll r
 CROSS JOIN LATERAL (VALUES ('candidate_a_support',a,w),('undecided_share',u,w),('expected_turnout',w,e),('polling_margin',m,w)) x(kpi,n,d)
), comparisons AS (
 SELECT e.kpi,e.n-k.numerator AS nd,e.d-k.denominator AS dd,100*e.n/nullif(e.d,0)-k.value AS vd
 FROM configs c CROSS JOIN LATERAL public.senate_v1_kpis(c.snapshot_date,ARRAY[c.state_id],ARRAY[c.settlement_type],'baseline',false) k
 JOIN expected_poll e ON e.state_id=c.state_id AND e.snapshot_date=c.snapshot_date AND e.settlement_type=c.settlement_type AND e.kpi=k.kpi
 UNION ALL
 SELECT 'scenario_margin',r.n-k.numerator,r.d-k.denominator,100*r.n/nullif(r.d,0)-k.value
 FROM (
 SELECT c.state_id,s.snapshot_date,c.settlement_type,s.scenario_id,sum(s.votes_a-s.votes_b) AS n,sum(s.expected_ballots) AS d
 FROM public.senate_simulation_results s JOIN public.senate_counties c USING(county_id) GROUP BY 1,2,3,4
 ) r CROSS JOIN LATERAL public.senate_v1_kpis(r.snapshot_date,ARRAY[r.state_id],ARRAY[r.settlement_type],r.scenario_id,false) k WHERE k.kpi='scenario_margin'
)
SELECT kpi,count(*) AS cases,
 count(*) FILTER(WHERE nd IS NULL OR dd IS NULL OR vd IS NULL OR abs(nd)>0.000000001 OR abs(dd)>0.000000001 OR abs(vd)>0.000000001) AS failures,
 max(abs(nd)) AS max_numerator_delta,max(abs(dd)) AS max_denominator_delta,max(abs(vd)) AS max_value_delta
FROM comparisons GROUP BY kpi ORDER BY kpi;

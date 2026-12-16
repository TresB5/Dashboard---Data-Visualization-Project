BEGIN;
UPDATE public.senate_polling_snapshots p SET expected_turnout_pct=0
FROM public.senate_counties c WHERE c.county_id=p.county_id AND c.state_id='AZ'
AND c.settlement_type='rural' AND p.snapshot_date=DATE '2028-09-01';
SELECT * FROM public.senate_v1_kpis(DATE '2028-09-01',ARRAY['AZ'],ARRAY['rural'],'baseline',false)
WHERE kpi IN ('candidate_a_support','undecided_share','polling_margin','expected_turnout');
ROLLBACK;

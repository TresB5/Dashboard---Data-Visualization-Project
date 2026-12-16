WITH source AS (
 SELECT p.*,c.state_id,c.settlement_type,c.eligible_voters,
 c.eligible_voters::numeric*p.expected_turnout_pct/100 AS w
 FROM senate_polling_snapshots p JOIN senate_counties c USING(county_id)
 WHERE c.state_id='MI' AND c.settlement_type='suburban'
 AND p.snapshot_date IN (DATE '2028-09-01', DATE '2028-10-01')
), direct AS (
 SELECT snapshot_date,count(*) AS records,
 sum(w*support_a_pct/100) AS numerator,sum(w) AS denominator,
 100*sum(w*support_a_pct/100)/nullif(sum(w),0) AS source_value
 FROM source GROUP BY snapshot_date
), comparison AS (
 SELECT d.*,k.numerator AS model_numerator,k.denominator AS model_denominator,k.value AS model_value,
 d.numerator-k.numerator AS numerator_difference,d.denominator-k.denominator AS denominator_difference,d.source_value-k.value AS difference
 FROM direct d CROSS JOIN LATERAL senate_v1_kpis(d.snapshot_date,ARRAY['MI'],ARRAY['suburban'],'baseline',true) k
 WHERE k.kpi='candidate_a_support'
), parity AS (
 SELECT county_id FROM source GROUP BY county_id HAVING count(distinct snapshot_date)<>2
)
SELECT jsonb_build_object(
 'checked_at',clock_timestamp(),'scope','Michigan; suburban; same fixed October cohort',
 'comparison',(SELECT jsonb_agg(to_jsonb(c) ORDER BY snapshot_date) FROM comparison c),
 'county_keys_missing_either_snapshot',(SELECT count(*) FROM parity),
 'coverage',(SELECT jsonb_agg(to_jsonb(x)) FROM (SELECT snapshot_date,count(*) AS rows,count(distinct county_id) AS counties FROM senate_polling_snapshots GROUP BY snapshot_date ORDER BY snapshot_date) x),
 'empty_source_rows',(SELECT count(*) FROM senate_polling_snapshots p JOIN senate_counties c USING(county_id) WHERE snapshot_date=DATE '2028-11-01' AND c.state_id='MI' AND c.settlement_type='suburban'),
 'empty_model',(SELECT jsonb_agg(to_jsonb(k)) FROM senate_v1_kpis(DATE '2028-11-01',ARRAY['MI'],ARRAY['suburban'],'baseline',true) k WHERE k.kpi IN ('candidate_a_support','undecided_share','expected_turnout','polling_margin'))
) AS evidence;

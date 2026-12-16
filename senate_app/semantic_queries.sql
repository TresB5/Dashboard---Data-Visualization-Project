-- Logical conformed date dimension; query-time only.
WITH dim_date AS (
 SELECT snapshot_date FROM public.senate_polling_snapshots
 UNION SELECT snapshot_date FROM public.senate_simulation_results
)
SELECT * FROM dim_date ORDER BY snapshot_date;

-- Dimension filters applied independently to each fact.
-- County/date join to polling is many-to-one; no simulation fact join.
WITH dim_date AS (
 SELECT snapshot_date FROM public.senate_polling_snapshots
 UNION SELECT snapshot_date FROM public.senate_simulation_results
), cohort AS (
 SELECT c.state_id
 FROM public.senate_polling_snapshots p
 JOIN public.senate_counties c USING(county_id)
 WHERE p.snapshot_date=DATE '2028-10-01'
 GROUP BY c.state_id
 HAVING abs(sum(c.eligible_voters*p.expected_turnout_pct/100.0 *
                    (p.support_a_pct-p.support_b_pct)) /
            nullif(sum(c.eligible_voters*p.expected_turnout_pct/100.0),0)) <= 5
), eligible AS (
 SELECT p.*,c.state_id,c.settlement_type,c.eligible_voters,
        c.eligible_voters*p.expected_turnout_pct/100.0 AS w
 FROM public.senate_polling_snapshots p
 JOIN public.senate_counties c USING(county_id)
 JOIN public.senate_states st USING(state_id)
 JOIN dim_date d USING(snapshot_date)
 JOIN cohort USING(state_id)
 WHERE p.snapshot_date IN (DATE '2028-09-01',DATE '2028-10-01')
 -- Optional county / settlement WHERE filters go here, AFTER cohort selection.
)
SELECT state_id,snapshot_date,
 sum(w*support_a_pct)/nullif(sum(w),0) AS support_a_pct,
 sum(w*undecided_pct)/nullif(sum(w),0) AS undecided_pct,
 100*sum(w)/nullif(sum(eligible_voters),0) AS turnout_pct,
 sum(w*(support_a_pct-support_b_pct))/nullif(sum(w),0) AS polling_margin_pp
FROM eligible GROUP BY state_id,snapshot_date ORDER BY state_id,snapshot_date;

-- Safe pre-aggregation verification. Compare facts at one common grain.
WITH p AS (
 SELECT c.state_id,p.snapshot_date,count(*) AS polling_records,
 sum(c.eligible_voters*p.expected_turnout_pct/100.0) AS expected_ballots,
 sum(c.eligible_voters*p.expected_turnout_pct/100.0*(p.support_a_pct-p.support_b_pct)/100.0) AS margin_votes
 FROM senate_polling_snapshots p JOIN senate_counties c USING(county_id)
 GROUP BY c.state_id,p.snapshot_date
), s AS (
 SELECT c.state_id,s.snapshot_date,count(*) AS simulation_records,
 sum(s.expected_ballots) AS expected_ballots,sum(s.votes_a-s.votes_b) AS margin_votes
 FROM senate_simulation_results s JOIN senate_counties c USING(county_id)
 WHERE s.scenario_id='baseline' GROUP BY c.state_id,s.snapshot_date
)
SELECT count(*) AS safe_join_rows, sum(p.polling_records) AS preserved_poll_rows,
 sum(s.simulation_records) AS preserved_sim_rows,
 max(abs(p.expected_ballots-s.expected_ballots)) AS max_ballot_difference,
 max(abs(100*p.margin_votes/nullif(p.expected_ballots,0)-100*s.margin_votes/nullif(s.expected_ballots,0))) AS max_margin_difference_pp
FROM p JOIN s USING(state_id,snapshot_date);

-- The simulation fact is queried independently for its KPI.
-- Apply the same fixed cohort and county/date filters used for polling.
WITH cohort AS (
 SELECT c.state_id
 FROM public.senate_polling_snapshots p
 JOIN public.senate_counties c USING(county_id)
 WHERE p.snapshot_date=DATE '2028-10-01'
 GROUP BY c.state_id
 HAVING abs(sum(c.eligible_voters*p.expected_turnout_pct/100.0 *
              (p.support_a_pct-p.support_b_pct)) /
            nullif(sum(c.eligible_voters*p.expected_turnout_pct/100.0),0))<=5
)
SELECT c.state_id,s.snapshot_date,s.scenario_id,
 100*sum(s.votes_a-s.votes_b)/nullif(sum(s.expected_ballots),0) AS scenario_margin_pp
FROM public.senate_simulation_results s
JOIN public.senate_counties c USING(county_id)
JOIN public.senate_scenarios sc USING(scenario_id)
JOIN cohort USING(state_id)
WHERE s.scenario_id='baseline'
GROUP BY c.state_id,s.snapshot_date,s.scenario_id
ORDER BY c.state_id,s.snapshot_date;

-- Missing-value policy: current enforced NOT NULL columns contain no missing
-- inputs. If staging future incomplete files, use the KPI-specific complete
-- cases documented on the page for BOTH numerator and denominator; report
-- exclusions. NULLIF returns NULL for zero denominators.


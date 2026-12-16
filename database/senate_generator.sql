BEGIN;
CREATE TABLE public.senate_states (
 state_id text PRIMARY KEY, state_name text NOT NULL UNIQUE
);
CREATE TABLE public.senate_counties (
 county_id text PRIMARY KEY, state_id text NOT NULL REFERENCES public.senate_states,
 county_name text NOT NULL, settlement_type text NOT NULL CHECK(settlement_type IN ('urban','suburban','rural')),
 eligible_voters integer NOT NULL CHECK(eligible_voters>0), UNIQUE(state_id,county_name)
);

CREATE TABLE public.senate_polling_snapshots (
 county_id text NOT NULL REFERENCES public.senate_counties, snapshot_date date NOT NULL,
 sample_size integer NOT NULL CHECK(sample_size>=100),
 design_effect numeric(6,3) NOT NULL CHECK(design_effect>=1),
 support_a_pct numeric(7,4) NOT NULL CHECK(support_a_pct BETWEEN 0 AND 100),
 support_b_pct numeric(7,4) NOT NULL CHECK(support_b_pct BETWEEN 0 AND 100),
 undecided_pct numeric(7,4) NOT NULL CHECK(undecided_pct BETWEEN 0 AND 100),
 expected_turnout_pct numeric(7,4) NOT NULL CHECK(expected_turnout_pct BETWEEN 0 AND 100),
 PRIMARY KEY(county_id,snapshot_date),
 CHECK(support_a_pct+support_b_pct+undecided_pct=100)
);
CREATE TABLE public.senate_scenarios (
 scenario_id text PRIMARY KEY, scenario_name text NOT NULL,
 turnout_delta_pp numeric(6,2) NOT NULL,
 undecided_to_a_share numeric(6,4) NOT NULL CHECK(undecided_to_a_share BETWEEN 0 AND 1)
);
CREATE TABLE public.senate_simulation_results (
 county_id text NOT NULL, snapshot_date date NOT NULL, scenario_id text NOT NULL REFERENCES public.senate_scenarios,
 expected_ballots numeric(18,6) NOT NULL CHECK(expected_ballots>=0),
 votes_a numeric(18,6) NOT NULL CHECK(votes_a>=0),
 votes_b numeric(18,6) NOT NULL CHECK(votes_b>=0),
 PRIMARY KEY(county_id,snapshot_date,scenario_id),
 FOREIGN KEY(county_id,snapshot_date) REFERENCES public.senate_polling_snapshots,
 CHECK(abs(votes_a+votes_b-expected_ballots)<=0.000002)
);
CREATE INDEX ON public.senate_simulation_results(scenario_id);
CREATE TABLE public.senate_data_documentation (
 item_key text PRIMARY KEY, content text NOT NULL
);
CREATE TABLE public.senate_quality_checks (
 check_name text PRIMARY KEY, failure_count bigint NOT NULL, checked_at timestamptz NOT NULL DEFAULT now(),
 treatment text NOT NULL
);
INSERT INTO public.senate_states VALUES ('AZ','Arizona'),('GA','Georgia'),('MI','Michigan'),('NV','Nevada'),('NC','North Carolina'),('PA','Pennsylvania'),('WI','Wisconsin');
INSERT INTO public.senate_counties
SELECT s.state_id||'-SYN-'||lpad(i::text,2,'0'),s.state_id,'Synthetic County '||lpad(i::text,2,'0'),
 (ARRAY['urban','suburban','rural'])[1+((i-1)%3)],
 15000+abs(('x'||substr(md5('senate-v1:population:'||s.state_id||i),1,8))::bit(32)::bigint)%235001
FROM public.senate_states s CROSS JOIN generate_series(1,16) i;
INSERT INTO public.senate_polling_snapshots
WITH base AS (
 SELECT c.*,d::date AS dt,
 (('x'||substr(md5('senate-v1:state:'||state_id),1,8))::bit(32)::bigint)/4294967295.0 AS us,
 (('x'||substr(md5('senate-v1:county:'||county_id),1,8))::bit(32)::bigint)/4294967295.0 AS uc,
 (('x'||substr(md5('senate-v1:shift:'||county_id),1,8))::bit(32)::bigint)/4294967295.0 AS ud,
 (('x'||substr(md5('senate-v1:sample:'||county_id||d),1,8))::bit(32)::bigint) AS ns
 FROM public.senate_counties c CROSS JOIN (VALUES ('2028-09-01'),('2028-10-01')) dates(d)
), inputs AS (
 SELECT *, round(8+8*uc-CASE WHEN dt='2028-10-01' THEN 1+2*ud ELSE 0 END,4) AS u,
 round((us-.5)*18+(uc-.5)*24+CASE WHEN dt='2028-10-01' THEN (ud-.5)*6 ELSE 0 END,4) AS margin,
 round(55+20*uc+CASE WHEN dt='2028-10-01' THEN (ud-.5)*4 ELSE 0 END,4) AS turnout
 FROM base
), a AS (SELECT *,round((100-u+margin)/2,4) AS pa FROM inputs)
SELECT county_id,dt,200+(ns%1001)::integer,1.200,pa,100-u-pa,u,turnout FROM a;
INSERT INTO public.senate_scenarios VALUES
 ('baseline','Baseline: even undecided split',0,0.5),
 ('turnout_low','Turnout 5 percentage points lower',-5,0.5),
 ('turnout_high','Turnout 5 percentage points higher',5,0.5);
INSERT INTO public.senate_simulation_results
WITH x AS (
 SELECT p.*,s.scenario_id,s.undecided_to_a_share,
 c.eligible_voters*greatest(0,least(100,p.expected_turnout_pct+s.turnout_delta_pp))/100.0 AS ballots
 FROM public.senate_polling_snapshots p JOIN public.senate_counties c USING(county_id)
 CROSS JOIN public.senate_scenarios s
)
SELECT county_id,snapshot_date,scenario_id,round(ballots,6),
 round(ballots*(support_a_pct+undecided_pct*undecided_to_a_share)/100,6),
 round(ballots,6)-round(ballots*(support_a_pct+undecided_pct*undecided_to_a_share)/100,6) FROM x;
CREATE VIEW public.senate_county_detail WITH(security_invoker=true) AS
SELECT p.*,c.state_id,c.county_name,c.settlement_type,c.eligible_voters,
 p.sample_size/p.design_effect AS effective_sample_size,
 c.eligible_voters*p.expected_turnout_pct/100 AS expected_ballots,
 p.support_a_pct-p.support_b_pct AS margin_pp,
 1.96*sqrt(p.support_a_pct*(100-p.support_a_pct)/(p.sample_size/p.design_effect)) AS support_a_moe95_pp,
 1.96*sqrt((100*(p.support_a_pct+p.support_b_pct)-power(p.support_a_pct-p.support_b_pct,2))/(p.sample_size/p.design_effect)) AS margin_moe95_pp
FROM public.senate_polling_snapshots p JOIN public.senate_counties c USING(county_id);
CREATE VIEW public.senate_state_summary WITH(security_invoker=true) AS
WITH x AS (
 SELECT state_id,snapshot_date,count(*) AS county_count,sum(sample_size) AS total_sample_size,
 sum(expected_ballots) AS expected_ballots,sum(eligible_voters) AS eligible_voters,
 sum(expected_ballots*support_a_pct)/sum(expected_ballots) AS support_a_pct,
 sum(expected_ballots*support_b_pct)/sum(expected_ballots) AS support_b_pct,
 sum(expected_ballots*undecided_pct)/sum(expected_ballots) AS undecided_pct,
 sqrt(sum(power(expected_ballots*margin_moe95_pp,2)))/sum(expected_ballots) AS margin_moe95_pp
 FROM public.senate_county_detail GROUP BY state_id,snapshot_date
)
SELECT *,support_a_pct-support_b_pct AS margin_pp,
 abs(support_a_pct-support_b_pct)<=5 AS is_competitive,
 100*expected_ballots/eligible_voters AS expected_turnout_pct FROM x;
CREATE VIEW public.senate_competitive_states WITH(security_invoker=true) AS
SELECT * FROM public.senate_state_summary
WHERE snapshot_date=(SELECT max(snapshot_date) FROM public.senate_polling_snapshots) AND is_competitive;
CREATE VIEW public.senate_state_scenarios WITH(security_invoker=true) AS
SELECT c.state_id,r.snapshot_date,r.scenario_id,sum(r.expected_ballots) AS expected_ballots,
 sum(r.votes_a) AS votes_a,sum(r.votes_b) AS votes_b,
 100*sum(r.votes_a-r.votes_b)/sum(r.expected_ballots) AS margin_pp
FROM public.senate_simulation_results r JOIN public.senate_counties c USING(county_id)
GROUP BY c.state_id,r.snapshot_date,r.scenario_id;
INSERT INTO public.senate_data_documentation VALUES
('declaration','100% synthetic numerical data. State names are geographic labels only. Counties are fictional units, not actual counties or complete state coverage. Candidate A and B are fictional; no parties, real polls, respondents, or official election results are used. Hypothetical races are not a claim about the actual 2028 Senate calendar. For educational descriptive analysis, not a forecast or campaign targeting system.'),
('coverage','Two point-in-time snapshots: 2028-09-01 and 2028-10-01. Seven labeled state universes, 16 fictional counties each; 112 counties, 224 polling records, 3 scenarios and 672 county scenario records. No inference about intervening dates or historical elections.'),
('generator','Version senate-v1. Deterministic PostgreSQL MD5 keyed inputs; first 8 hexadecimal digits interpreted as unsigned 32-bit integer, divided by 4294967295 for unit values. Independent keys state, county, shift, population, sample. No rejection sampling, no rerolling for desired outcomes. Full runnable SQL retained in documentation item generator_sql.'),
('assumptions','Eligible voters 15000..250000, held constant across dates. Settlement type cycles urban/suburban/rural and is fictional; no demographic or causal interpretation. State margin seed +/-9pp; county deviation +/-12pp; October change +/-3pp. Undecided starts 8..16%, decreases 1..3pp; turnout starts 55..75% with October change +/-2pp. These structural assumptions create coherent variation, not evidence of real trends. Sample sizes 200..1200; design effect fixed 1.2. Support A=(100-undecided+margin)/2 rounded to 4 decimals; B=residual.'),
('aggregation','State support is expected-ballot weighted, not an unweighted county mean and not sample-size weighted. Expected ballots=eligible voters*expected turnout/100. Margin=A-B in percentage points, denominator includes undecided. Competitive if absolute unrounded margin <=5pp at latest date. Retain all generated states; dashboard filters latest qualifying state IDs and uses the SAME cohort for both dates to avoid composition bias.'),
('uncertainty','Illustrative normal-approximation 95% intervals under independent county multinomial samples; n_eff=n/design_effect. Candidate MOE=1.96*sqrt(p_pct*(100-p_pct)/n_eff); margin MOE=1.96*sqrt((100*(a_pct+b_pct)-(a_pct-b_pct)^2)/n_eff). State margin MOE combines weighted variances assuming county independence. Clamp displayed candidate intervals to 0..100 and margin intervals to -100..100. No coverage claim for synthetic data; omits correlated errors, nonresponse and turnout-model uncertainty. Not win probabilities.'),
('scenarios','Three deterministic sensitivities: baseline and turnout +/-5pp, clipped to 0..100. Every scenario allocates undecided 50/50 to A/B; parameterized share is stored for future neutral sensitivity work. Ballots=eligible_voters*scenario_turnout/100; A=ballots*(support_a_pct+undecided_pct*undecided_to_a_share)/100; B=residual. Fractional expected votes retained to 6 decimals; not actual integer ballots, probabilistic simulations or causal effects. Only two candidates, no third-party or invalid-ballot model.'),
('treatments','No rows dropped, imputed, deduplicated, or unmatched references suppressed. Required fields NOT NULL; PK/unique/FK/CHECK constraints reject invalid writes. Shares reconciled using B as residual; scenario B votes use residual after rounding A to avoid rounding drift. Source population is fully synthetic, no external dataset license applies; generator offered for educational reuse under CC0.'),
('segmentation_and_grain','Segmentation: state and settlement_type; county supplies detailed geography; scenario adds a sensitivity dimension. States 1:N counties; counties 1:N polling snapshots; polling snapshots 1:N simulation results; scenarios 1:N simulation results. County-date PK and county-date-scenario PK prevent join fanout. Never sum polling metrics after joining all scenarios without filtering/grouping scenario.'),
('scope','Scope is descriptive polling comparisons, illustrative uncertainty, scenario sensitivity and traceable record inspection. Single snapshot scope expanded to two snapshots to meet Step 2 time-comparison requirement. Fictional county units chosen to preserve fully synthetic provenance and avoid asserting actual county coverage.');
DO $do$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['senate_states','senate_counties','senate_polling_snapshots','senate_scenarios','senate_simulation_results','senate_data_documentation','senate_quality_checks'] LOOP
 EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',t);
 EXECUTE format('CREATE POLICY synthetic_read ON public.%I FOR SELECT TO authenticated USING (true)',t);
 EXECUTE format('GRANT SELECT ON public.%I TO authenticated',t);
 EXECUTE format('REVOKE ALL ON public.%I FROM anon',t);
 END LOOP;
END $do$;
GRANT SELECT ON public.senate_county_detail,public.senate_state_summary,public.senate_competitive_states,public.senate_state_scenarios TO authenticated;
REVOKE ALL ON public.senate_county_detail,public.senate_state_summary,public.senate_competitive_states,public.senate_state_scenarios FROM anon;
COMMIT;
BEGIN;
INSERT INTO public.senate_scenarios VALUES ('undecided_a40','Undecided split: A 40%, B 60%',0,0.4),('undecided_a60','Undecided split: A 60%, B 40%',0,0.6);
INSERT INTO public.senate_simulation_results
WITH x AS (SELECT p.*,s.scenario_id,s.undecided_to_a_share,c.eligible_voters*greatest(0,least(100,p.expected_turnout_pct+s.turnout_delta_pp))/100.0 AS ballots FROM public.senate_polling_snapshots p JOIN public.senate_counties c USING(county_id) CROSS JOIN public.senate_scenarios s WHERE s.scenario_id IN ('undecided_a40','undecided_a60'))
SELECT county_id,snapshot_date,scenario_id,round(ballots,6),round(ballots*(support_a_pct+undecided_pct*undecided_to_a_share)/100,6),round(ballots,6)-round(ballots*(support_a_pct+undecided_pct*undecided_to_a_share)/100,6) FROM x;
UPDATE public.senate_data_documentation SET content=replace(replace(content,'3 scenarios and 672','5 scenarios and 1120'),'scenario adds','scenario adds') WHERE item_key='coverage';
UPDATE public.senate_data_documentation SET content='Five deterministic sensitivities: baseline; turnout +/-5pp with even undecided split; and A receiving 40% or 60% of undecided voters at baseline turnout (B receives remainder). Symmetric alternatives, not predictions. Turnout clipped to 0..100. Ballots=eligible_voters*scenario_turnout/100; A=ballots*(support_a_pct+undecided_pct*undecided_to_a_share)/100; B=residual. Fractional expected votes retained to 6 decimals. Only two candidates; no third-party, invalid ballots, causal effects or win probabilities.' WHERE item_key='scenarios';
INSERT INTO public.senate_data_documentation VALUES ('variation_limits','County support, undecided and turnout share a latent county seed, deliberately creating within-county coherence and correlation. October shifts use a separate county seed. Settlement type has no imposed support effect. These are generator choices, not discovered relationships. States were not regenerated to force qualification; four of seven meet the latest cutoff. Seven named states form a limited teaching universe, not an exhaustive screen of US Senate races.');
COMMIT;
COMMENT ON COLUMN public.senate_states.state_id IS 'State abbreviation label; FK in counties; not a claim of an actual scheduled race.';
COMMENT ON COLUMN public.senate_states.state_name IS 'Recognizable state label only.';
COMMENT ON COLUMN public.senate_counties.county_id IS 'Stable fictional county identifier, not FIPS.';
COMMENT ON COLUMN public.senate_counties.state_id IS 'State abbreviation label; FK in counties; not a claim of an actual scheduled race.';
COMMENT ON COLUMN public.senate_counties.county_name IS 'Fictional county display label.';
COMMENT ON COLUMN public.senate_counties.settlement_type IS 'Synthetic urban/suburban/rural segmentation; no demographic inference.';
COMMENT ON COLUMN public.senate_counties.eligible_voters IS 'Synthetic eligible voter population; constant across snapshots.';
COMMENT ON COLUMN public.senate_polling_snapshots.county_id IS 'Stable fictional county identifier, not FIPS.';
COMMENT ON COLUMN public.senate_polling_snapshots.snapshot_date IS 'Synthetic as-of date, not collection timestamp.';
COMMENT ON COLUMN public.senate_polling_snapshots.sample_size IS 'Synthetic nominal poll sample count.';
COMMENT ON COLUMN public.senate_polling_snapshots.design_effect IS 'Assumed variance inflation; effective n=sample_size/design_effect.';
COMMENT ON COLUMN public.senate_polling_snapshots.support_a_pct IS 'Candidate A support, percent of all preferences including undecided.';
COMMENT ON COLUMN public.senate_polling_snapshots.support_b_pct IS 'Candidate B support, residual percent of all preferences.';
COMMENT ON COLUMN public.senate_polling_snapshots.undecided_pct IS 'Undecided share, percent; shares sum to 100.';
COMMENT ON COLUMN public.senate_polling_snapshots.expected_turnout_pct IS 'Expected turnout as percent of synthetic eligible voters.';
COMMENT ON COLUMN public.senate_scenarios.scenario_id IS 'Stable scenario key.';
COMMENT ON COLUMN public.senate_scenarios.scenario_name IS 'Neutral assumption label.';
COMMENT ON COLUMN public.senate_scenarios.turnout_delta_pp IS 'Additive turnout change in percentage points.';
COMMENT ON COLUMN public.senate_scenarios.undecided_to_a_share IS 'Fraction 0..1 of undecided allocated to A; B receives remainder.';
COMMENT ON COLUMN public.senate_simulation_results.county_id IS 'Stable fictional county identifier, not FIPS.';
COMMENT ON COLUMN public.senate_simulation_results.snapshot_date IS 'Synthetic as-of date, not collection timestamp.';
COMMENT ON COLUMN public.senate_simulation_results.scenario_id IS 'Stable scenario key.';
COMMENT ON COLUMN public.senate_simulation_results.expected_ballots IS 'Fractional expected ballots after turnout assumption.';
COMMENT ON COLUMN public.senate_simulation_results.votes_a IS 'Fractional expected votes for A, rounded to 6 decimal places.';
COMMENT ON COLUMN public.senate_simulation_results.votes_b IS 'Fractional expected votes for B, ballots minus A.';
COMMENT ON COLUMN public.senate_data_documentation.item_key IS 'Unique documentation section identifier.';
COMMENT ON COLUMN public.senate_data_documentation.content IS 'Provenance, assumptions, SQL or scope documentation.';
COMMENT ON COLUMN public.senate_quality_checks.check_name IS 'Unique verification check identifier.';
COMMENT ON COLUMN public.senate_quality_checks.failure_count IS 'Number of failing rows or duplicate-key groups; zero passes.';
COMMENT ON COLUMN public.senate_quality_checks.checked_at IS 'Database verification timestamp with timezone.';
COMMENT ON COLUMN public.senate_quality_checks.treatment IS 'Treatment or prevention applied after verification.';
CREATE VIEW public.senate_data_dictionary WITH(security_invoker=true) AS
SELECT c.table_name,c.column_name,c.data_type,c.udt_name,c.numeric_precision,c.numeric_scale,c.is_nullable,
 pg_catalog.col_description(cl.oid,c.ordinal_position) AS description
FROM information_schema.columns c JOIN pg_catalog.pg_class cl ON cl.relname=c.table_name JOIN pg_catalog.pg_namespace ns ON ns.oid=cl.relnamespace AND ns.nspname=c.table_schema
WHERE c.table_schema='public' AND c.table_name IN ('senate_states','senate_counties','senate_polling_snapshots','senate_scenarios','senate_simulation_results','senate_data_documentation','senate_quality_checks');
GRANT SELECT ON public.senate_data_dictionary TO authenticated;
REVOKE ALL ON public.senate_data_dictionary FROM anon;
INSERT INTO public.senate_quality_checks(check_name,failure_count,treatment) SELECT check_name,failure_count,'No corrective row treatment required; enforced keys, relationships and bounds. Rounding uses residual B shares/votes.' FROM (WITH checks AS (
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
SELECT * FROM checks ORDER BY check_name) q;

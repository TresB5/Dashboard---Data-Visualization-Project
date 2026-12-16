# KPI trace context v1.0

Semantic contract v1.1.0; live UI v1.4.1. No app changes in this validation task. Fully synthetic data; approved export timestamp 2026-12-14T01:54:11.860651+00:00; no new Supabase query or refresh.

KPI: Candidate A support = 100*SUM(E*turnout_pct/100*A_pct/100)/SUM(E*turnout_pct/100), required input eligibility applied to both components. Snapshot: 2028-10-01 vs 2028-09-01. Globals MI, all settlements, fixed October cohort. Diagnostic local subset Suburban; sort undecided; no record search. All five subset records exported via UI; all 16 MI records separately exported to validate total and complement. Both CSVs match approved source inputs and stable date/county keys. No raw fact join.

Overview displays 45.1%; diagnostic Suburban displays 45.3%; detail matching-set displays 45.33%. Independent Decimal calculation gives 45.328239668109325% from N=261793.634963197398 and D=577550.853243. Diagnostic JS model differs only by 2.8e-11 in N and 5.02e-15 pp in the rate. Rounded to six decimals, both differences are zero.

Suburban expected ballots are 38.6541585934% of Michigan denominator. Current rate contribution = 100*N_suburban/D_MI = 17.5212496489 pp. Remaining eleven counties contribute 27.6229667492 pp, total 45.1442163981%, displayed 45.1%. This is rate composition, not a causal or change attribution.

Detail Back restored Suburban focus and undecided sort; diagnostic Back restored exact original overview URL, globals and all three headlines (45.1%,10.5%,66.6%). Return check passed. The three screenshots document forward steps; return evidence is in browser-trace.json and report.

Rounding differences (one-decimal diagnostic vs two-decimal detail and integer displayed components) are documented, not calculation errors. No further discrepancy or code fix was required. For later work, read base semantic contract, product context v1.3.0 and implemented detail context v1.4.1.

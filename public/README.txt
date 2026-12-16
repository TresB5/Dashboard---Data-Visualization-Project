Senate Polling — first working overview
Contract: 1.0.0. Vercel project: dashboard-semantic-model.
Data flow: Supabase senate_v1_kpis -> versioned data.json export -> fetch on page load -> cards and charts.
All 120 metric values are precomputed by the approved SQL function across 40 date/state/settlement contexts. The browser selects a matching context; it never averages state percentages.
Current period October 1, 2028; prior September 1, 2028; fixed MI/NV/PA/WI cohort.
No credentials or anonymous database grants are required. The export is synthetic aggregate data. This version intentionally has no live database connection. Refresh requires a fresh model export and redeployment; page reload does not refresh the database.
Approved fields, period rules and KPI definitions are unchanged. Filters: all qualifying states or one state; all settlements or one settlement. URLs preserve filter context. Diagnostic and record pages are reserved for later implementation.
Validation: binding_verification.json contains independent source-to-export checks for every displayed KPI context. Broader model verification remains linked on the Validation page.

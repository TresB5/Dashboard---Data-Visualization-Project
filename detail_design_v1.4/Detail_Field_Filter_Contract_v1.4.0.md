# Detail layer field/filter contract — design v1.4.0

Design proposal, not a deployment. Builds on semantic contract v1.1.0 and product context v1.3.0; no KPI definition or global filter change. All numeric examples were recalculated from the approved static export, not a new Supabase query. Fully synthetic candidates, county units and numbers. Freshness: 2026-12-14T01:54:11.860651+00:00.

## Record and identity

Source grain is county × snapshot date; primary key `(county_id, snapshot_date)`. Stable fictional county ID is `county_id`, e.g. `MI-SYN-02` (not FIPS). Detail display grain for both paths is one county at the selected date with optional prior-date fields attached. Stable display row ID: `county_id + '|' + selected_date`. Prior is the latest available earlier snapshot (October → September; September → none). Check uniqueness on both date subsets before a left 1:1 county lookup; never join simulation facts. Five displayed county rows represent five current and five prior source records. A selected entity panel is not an additional filter.

## Field contract

| Fields | Type / source | Purpose / rule |
|---|---|---|
| county_id, county_name | text; county dimension | Stable entity ID and synthetic display label; ID is always available even if names repeat. |
| state_id, state_name | text; state dimension | Inherited geographic scope; state_id joins 1:N to county. |
| settlement_type | enum urban/suburban/rural/unknown | Normalise NULL/unrecognised values into explicit unknown bucket; never silently drop. |
| snapshot_date, prior_date | date | Selected date and latest earlier snapshot; no earlier date produces N/A. |
| eligible_voters | integer; county dimension | Electorate E. Count once per county, not twice over dates. |
| expected_turnout_pct, prior_turnout_pct | decimal percent; polling | County turnout rates, 0–100; not additive. |
| support_a_pct, support_b_pct, undecided_pct; prior equivalents | decimal percent; polling | A/B/undecided support; non-additive. Show A and undecided in Preferences default table; B available as optional column and entity panel. |
| sample_size; prior_sample_size | integer; polling/export | County snapshot sample count n, not electorate weight or unique persons across periods. |
| design_effect; prior_design_effect | decimal; approved export | Quality context in entity panel; not a license to invent confidence intervals. |
| expected_ballots; prior_expected_ballots | derived decimal E × turnout% / 100 | Canonical weight w; compare export value to recomputation. Fractional expected units, not observed ballots. |
| a_expected_support, undecided_expected_support | derived w × county percentage / 100 | Additive numerator components within one snapshot; not counts of observed supporters. |
| a_change_pp, undecided_change_pp, turnout_change_pp | current % minus prior % | County changes; only with eligible current/prior inputs; rates are never summed. |
| global_electorate_share_pct | 100 E_county / E_global | Turnout weighting context. Local inspect/search never renormalises. |
| turnout_contribution_pp | E_county / E_global × county turnout change pp | Additive across the same globally scoped, stable paired county panel. See eligibility gates below. |
| eligibility_A, eligibility_U, eligibility_T, exclusion_reason | derived flags/text | Missing required KPI inputs exclude row from that KPI's numerator and denominator; rows remain visible with a reason. |
| synthetic, exported_at, contract_version | export metadata | Provenance and freshness; distinguish export timestamp from scenario snapshot date. |

## Filter predicate and scope

Let G(date) be county polling records where state is in frozen cohort {MI,NV,PA,WI}, snapshot_date = selected period, AND (state is All OR state_id = selected state), AND (global settlement is All OR normalised settlement = global settlement).

Detail set D = G(selected date) AND (local inspect is All OR settlement = inspect) AND (local search is empty OR county_id/name contains case-insensitive literal query). Apply both global and local predicates conjunctively: an Urban global filter plus Suburban local inspect returns zero; never silently replaces the global filter. Selected county only opens the panel; a deep link to a county outside D shows “County is outside this selection” without widening filters.

Prior lookup uses the same global and local geography for the latest earlier date, linked by county_id. Turnout weights and decomposition eligibility are evaluated against the full global paired population G, before local inspection/search. Unknown stays selectable even if it returns no rows; unsupported dates stay empty.

Example: period=2028-10-01; state=MI; global settlement=All; inspect=suburban; query empty. Expected result count = **5 of 16 global counties**, five matched prior records, zero missing priors. Expected IDs: **MI-SYN-02, MI-SYN-05, MI-SYN-08, MI-SYN-11, MI-SYN-14**. Panel selection MI-SYN-02 leaves the count at five.

## Table interactions and counts

- Preferences defaults to inherited diagnostic rank as context, then county A change descending; Turnout inherits signed/magnitude contribution ranking. Stable tie-break: county_id ascending. Column-header buttons support keyboard sorting and aria-sort. Missing values sort last in either direction.
- Search is explicitly local; search ID/name, show “showing X of Y local matches · Z global counties”, and display active local chips separately from globals. Five-row example fits one page; paginate at 25 without changing summary calculations. Counts refer to the full matching set, never only the visible page.
- Click a county-name button or press Enter to open its entity panel; selected row highlight and accessible selected state. Close/Escape returns focus to its trigger. Copy ID, inspect fields, toggle optional columns, and export matching rows (all pages) with scope metadata. Proposed interactions are not claimed implemented.
- Local reset clears inspect/search/selected county, local detail sort and page, retains all globals and the origin diagnostic's saved ranking. Global reset follows v1.3.0: overview, October, all cohort states/all settlements and default ranks.
- Keep inherited global KPI strip unchanged. Label the separate “Matching records” summary and its eligible count; never present its subset KPI as the global KPI. Filtering only table rows must not silently recalculate global cards.
- Loading: retain labelled scope, skeleton rows and aria-busy; no transient zero. Empty: explain exact conflicting/no-record predicates, show zero records, no rate/contribution marks, offer clear local selection. Error: state records unavailable and Retry with context retained, never use zero or silently stale values.

## Entity panel

Shared shell: synthetic county label + stable ID, state/settlement, selected/prior dates, source record keys, E, n/design effect for each date, freshness and eligibility/exclusion reason. The panel uses a heading and labelled region; below ~900px it stacks below the selected row/table rather than becoming an inaccessible offscreen drawer.

Preferences panel answers “Which inputs support this county's contribution to the selected segment rate?” Show A/B/U and turnout current/prior, w, A numerator component, U numerator component and formulas. Turnout panel answers “How much does this county account for in the scoped turnout change?” Show E, E_global, share, two turnout rates, delta pp, expected ballot change and contribution pp. No individual respondent drill-down exists.

Selected entity MI-SYN-02: E=45,823; n current=1,178, prior=653; design effect=1.2 in each; turnout 73.7338% → 73.3057%; w=33,590.870911; A support=47.1990%; A numerator=15854.555161283; global E=2,245,040; weight=2.041077219%; contribution=-0.008737851575 pp. Entity selection is not a new denominator.

## How records support the KPI

Preferences — use Candidate A support as the example KPI (undecided uses the same w with undecided_pct). Across the five rows: sum A numerator **261793.6349631974** / sum w **577550.853243** ×100 = **45.328239668109%**, displayed **45.3%** for the matching segment. All-Michigan global A remains **45.1%**; the other 11 counties complete that global numerator/denominator. Never sum county support percentages or average them without w. Counts n are context only.

Turnout — global MI expected turnout = 1,494,149.334147 / 2,245,040 ×100 = **66.5533502364%** (display 66.6%); prior **66.1798251371%**, change **+0.3735250993 pp**. Five local Suburban county contributions sum **-0.204199846283 pp**, which is part of the global change, not a Suburban rate. With all 16 counties: Urban +0.3466165038, Suburban −0.2041998463 and Rural +0.2311084418 reconcile to +0.3735250993 pp. Local search must retain E_global=2,245,040. To calculate a Suburban turnout rate, divide its sum w by its own distinct E=842,887; label it matching-set turnout, not global.

Turnout exact decomposition requires unique county keys, identical current/prior global panels, unchanged E per county, finite inputs and positive denominator. If any gate fails, keep source rows visible and show decomposition N/A with the reason; never silently drop a changed county and claim exact reconciliation. Missing prior comparisons are N/A. Missing base inputs exclude a row from both components of that KPI; zero total denominator is N/A. Preserve legitimate zero turnout.

## Return-state contract

Persist globals period/state/settlement plus namespaced psort/tsort; origin=preferences|turnout; local inspect; selected county; detail query/sort/page; origin row anchor (and origin scroll position if needed). Proposed detail query/sort/page must use separate dquery/dsort/dpage keys; existing integration supports globals, rank, inspect, county and origin but does not yet implement these new detail controls.

Preferences example: `/records.html?period=2028-10-01&state=MI&psort=undecided&tsort=magnitude&inspect=suburban&returnView=preferences&county=MI-SYN-02`. Back/breadcrumb → `/preferences.html?period=2028-10-01&state=MI&psort=undecided&tsort=magnitude#segment-suburban` with focus on Suburban. Re-enter restores saved detail local state; direct deep links derive return from their URL.

Turnout example: `/records.html?period=2028-10-01&state=MI&psort=undecided&tsort=change&inspect=suburban&returnView=turnout&county=MI-SYN-02`. Back/breadcrumb → `/turnout.html?period=2028-10-01&state=MI&psort=undecided&tsort=change&inspect=suburban#county-MI-SYN-02` with focus on that county. Browser Back/Forward use the same serialised state. Validate county against D on restore. Changing globals clears stale inspect/county/detail search/page but preserves namespaced diagnostic ranks, consistent with v1.3.0.

## Limits and verification

These are county aggregates, not respondent records. Five rows do not mean five people; n is not an electorate weight. Synthetic data cannot establish voter-level switching, causality, actual outcomes or reliable uncertainty. A change between snapshots is not a flow of the same individuals. No respondent-level destination or fabricated confidence interval is proposed.

This design task checked source key uniqueness across all 128 exported records, exact five expected IDs, paired prior coverage, the matching-set support calculation, and the five turnout contributions. The rendered wireframe is a proposal; table interactions and these new detail controls are not implemented or UI-tested. Previous v1.3 integration evidence remains separate.

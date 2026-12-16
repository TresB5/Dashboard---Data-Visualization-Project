# Working context — overview UI revision 1.1.1

Retain approved semantic contract v1.1.0 in every later prompt. Fully synthetic 2028 Senate polling and fictional county units. Use senate_v1_kpis and its approved exported components; no new model or KPI definitions were introduced by this UI review. Dates: Sep 1 and Oct 1, 2028. Fixed October cohort: MI, NV, PA, WI. Period, state and settlement filters apply to every value. Non-additive rates use summed components; unsupported dates show no data and September has no earlier comparison. Real state outlines provide context only. Export is static, not a live database connection.

UI revision 1.1.1: map precedes cards in DOM and visual order; compact header; larger labels and state controls; explicit keyboard focus restoration; truthful unavailable-date header; loading/error hide stale content and disable filters until successful load. Loading status is outside the busy content subtree.

Executed: desktop browser review at 1363×936, keyboard shortcut/shape selection, October MI suburban filters, September comparison, November empty and recovery, reset; six Node VM controller tests for loading/success/failure/retry/empty/focus. map-data.json is byte-identical to Dashboard_Filters_v1.1.0.zip. No source-to-model database validation was rerun because semantics and export did not change.

Pending: rendered 320/390/768px and phone testing; real-browser forced network failure/retry; screen-reader and forced-color testing. See browser-results.json and controller-results.json. Do not describe these pending checks as passed.

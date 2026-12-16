from pathlib import Path
import json,base64,html,zipfile,shutil
root=Path.cwd(); out=root/'overview_review'; shared=Path('/workspace/shared/overview-review')
for name in ['before-desktop.jpg','after-desktop.jpg','after-empty.jpg']:
 shutil.copyfile(shared/name,out/name)
results={
 'ui_revision':'1.1.1','semantic_contract':'1.1.0','review_date':'2026-12-01',
 'production_url':'https://dashboard-semantic-model.vercel.app/?period=2028-10-01',
 'deployment':'dpl_3hZR9WitycBk3xGynRFDNwQ8zBkC','vercel_ready':True,
 'browser_viewport_css_pixels':[1363,936],
 'observed_before':{'map_question_top_px':748.171875,'legend_font_px':10,'scale_font_px':9,'shortcut_value_font_px':10,'shortcut_enter_focus':'BODY','unsupported_date_header':'No earlier comparable snapshot'},
 'observed_after':{'map_question_top_px':496.78125,'legend_font_px':13,'scale_font_px':12,'shortcut_value_font_px':12,'horizontal_overflow':False,'shortcut_enter_focus':'selected BUTTON MI','shape_enter_focus':'selected path NV','empty_recovery_focus':'period','unsupported_date_header':'Selected snapshot unavailable'},
 'browser_checks_run':[
 'Normal load: loading message and disabled filters observed before data; loaded overview then available',
 'Default October all-cohort values 45.8%, 10.0%, 64.7%',
 'Michigan suburban October values 45.3%, 12.0%, 68.5%; scope 5 counties; 1 in-scope state shape',
 'Keyboard Enter on Michigan shortcut retains focus on rebuilt selected button',
 'Keyboard Enter on Nevada map shape retains focus on selected shape',
 'November unsupported date: visible empty state; content hidden; 0 KPI nodes and 0 map path nodes',
 'Use October recovery focuses date control and retains state/settlement filters',
 'September first snapshot: all three KPI comparison changes N/A',
 'Reset restores October/all states/all settlements and focuses date control',
 'Final production reload: content aria-busy false, main not busy; keyboard and empty recovery rechecked'],
 'not_run':['320px, 390px and 768px rendered viewport checks','Browser forced-network-error and retry visual checks','Screen-reader announcements','Forced-colors visual check','Formal automated accessibility audit'],
 'controller_results':'controller-results.json',
 'approved_export_identical_to_previous_bundle':True,
 'limitations':'Connected browser has no viewport or network emulation capability. Preview required authentication; share-link creation rejected by automatic review for expanding access. A data-URL test harness was also disallowed by browser URL policy. No protection settings were changed. No mobile rendering or browser error-state pass is claimed.'}
(out/'browser-results.json').write_text(json.dumps(results,indent=2))
context='''# Working context — overview UI revision 1.1.1

Retain approved semantic contract v1.1.0 in every later prompt. Fully synthetic 2028 Senate polling and fictional county units. Use senate_v1_kpis and its approved exported components; no new model or KPI definitions were introduced by this UI review. Dates: Sep 1 and Oct 1, 2028. Fixed October cohort: MI, NV, PA, WI. Period, state and settlement filters apply to every value. Non-additive rates use summed components; unsupported dates show no data and September has no earlier comparison. Real state outlines provide context only. Export is static, not a live database connection.

UI revision 1.1.1: map precedes cards in DOM and visual order; compact header; larger labels and state controls; explicit keyboard focus restoration; truthful unavailable-date header; loading/error hide stale content and disable filters until successful load. Loading status is outside the busy content subtree.

Executed: desktop browser review at 1363×936, keyboard shortcut/shape selection, October MI suburban filters, September comparison, November empty and recovery, reset; six Node VM controller tests for loading/success/failure/retry/empty/focus. map-data.json is byte-identical to Dashboard_Filters_v1.1.0.zip. No source-to-model database validation was rerun because semantics and export did not change.

Pending: rendered 320/390/768px and phone testing; real-browser forced network failure/retry; screen-reader and forced-color testing. See browser-results.json and controller-results.json. Do not describe these pending checks as passed.
'''
(out/'CONTEXT_v1.1.1.md').write_text(context)
img=lambda n:'data:image/jpeg;base64,'+base64.b64encode((out/n).read_bytes()).decode()
body='''<h1>Executive overview review</h1><p>UI revision 1.1.1 · approved semantic contract 1.1.0 · December 1, 2026</p><p><a href="https://dashboard-semantic-model.vercel.app/?period=2028-10-01">Open the deployed overview</a>. Review based on live screenshots, browser interaction, DOM inspection and source inspection. Calculations and data export are unchanged.</p>
<h2>Three observed issues and implemented fixes</h2>
<table><thead><tr><th>Priority / observation</th><th>Fix</th><th>Concrete verification</th></tr></thead><tbody>
<tr><td>1. Hierarchy: the map question began 748px down a 936px-tall desktop viewport. Most state shapes were below the first screen.</td><td>Moved the map before KPI cards in DOM and visual order; reduced header spacing. The question now starts at 497px, and all four qualifying state shapes are visible in the desktop screenshot. Preference and turnout values remain in the adjacent detail panel; KPI comparisons follow the map.</td><td>At desktop width, reset filters and reload. Confirm map precedes cards and four colored states appear in the first screen. Executed at 1363×936; other viewport sizes remain pending.</td></tr>
<tr><td>2. Chart clarity: legend and shortcut values were 10px, and the scale was 9px. SVG map lettering also shrinks with the map.</td><td>Legend is 13px; scale and shortcut values 12px; state names 14px. Increased SVG labels and visible focus outlines. For widths ≤470px, hide tiny SVG labels and use the adjacent two-column native buttons for names and values. Names, candidate letters and numeric margins supplement color.</td><td>Desktop font sizes were checked in the rendered DOM. Pending: open browser responsive mode at 320, 390 and 768 CSS pixels; confirm no horizontal scrolling, legend wrapping, full state-button names/values and reachable controls. At 390px, select Wisconsin with its button; confirm the state filter and detail panel change together.</td></tr>
<tr><td>3. Accessibility and recovery: pressing Enter on a state shortcut rebuilt it and moved focus to BODY. Recovery similarly removed the focused button. An unavailable November date misleadingly said “No earlier comparable snapshot.”</td><td>Restore focus to the selected shortcut or shape. Recovery/reset focuses the date control. Unsupported dates now say “Selected snapshot unavailable.” Loading and error hide stale content and disable filters; retry re-enables them only after a successful load. Initial header no longer asserts a default date before data loads.</td><td>Tab to Michigan’s shortcut and press Enter: focus must remain there. Enter Nov 1, 2028: no cards/map marks; then activate Use October 1: date control receives focus and filters persist. These browser checks were executed. Failure/retry was exercised in controller tests only; visual error-state verification is pending.</td></tr>
</tbody></table>
<h2>What was actually run</h2><ul><li>Live Chrome desktop at 1363×936: screenshots, default/filter values, keyboard selection, September N/A comparisons, November empty state, recovery and reset. No horizontal overflow at this desktop size.</li><li>Michigan / suburban / October displayed 45.3% A support, 12.0% undecided and 68.5% turnout; five county summaries and one in-scope map shape. This verifies UI scope against the approved export, not a new source reconciliation.</li><li>Six Node VM tests with a minimal DOM exercised pending requests, success, injected request rejection, successful retry, unsupported date and focus restoration. These are controller tests, not rendered browser or assistive-technology tests.</li><li>JavaScript syntax check, identical HTML aliases, Vercel READY status, final production reload and export byte comparison against the previous saved bundle.</li></ul>
<h2>Remaining checks — no pass claimed</h2><p>Rendered mobile/tablet widths; screen reader and forced colors; actual browser network failure and retry; formal accessibility audit. The current browser exposed no viewport/network emulation capability. The protected preview could not be opened without authentication; automatic approval review rejected a public preview share link because it would expand access. No protection settings were changed. The data-URL harness was disallowed by browser protocol policy.</p>
<p>To verify error and loading visually: open DevTools → Network, disable cache and block <code>*map-data.json*</code>; reload. Confirm the error alert, no chart/card values and disabled filters. Unblock it and activate Try again; confirm values return and date receives focus. For loading, use Slow 3G and reload; confirm the loading status appears without placeholder dates or data and disappears after success. These manual browser steps have not been run.</p>
<h2>Evidence</h2><p>Original desktop</p><img alt="Original desktop overview with map low in viewport" src="BEFORE"><p>Updated desktop</p><img alt="Updated desktop overview with map before cards and larger labels" src="AFTER"><p>Updated empty state</p><img alt="Unsupported November snapshot with clear no-data message and recovery actions" src="EMPTY">
<h2>Context to carry into later prompts</h2><pre>CONTEXT</pre>'''
body=body.replace('BEFORE',img('before-desktop.jpg')).replace('AFTER',img('after-desktop.jpg')).replace('EMPTY',img('after-empty.jpg')).replace('CONTEXT',html.escape(context))
style='body{font:16px/1.6 system-ui;color:#142c4b;max-width:1200px;margin:36px auto;padding:0 24px}h1,h2{line-height:1.2}table{border-collapse:collapse;width:100%;font-size:14px}td,th{padding:14px;border:1px solid #b8c7d9;vertical-align:top;text-align:left}th{background:#142c4b;color:white}img{max-width:100%;border:1px solid #ccd6e2}pre{white-space:pre-wrap;background:#f0f4f9;padding:20px;font:14px/1.6 system-ui}a{color:#205bb5}'
report=root/'Overview_Review_v1.1.1.html'
report.write_text('<!doctype html><html lang="en"><meta charset="utf-8"><title>Overview review v1.1.1</title><style>'+style+'</style>'+body+'</html>')
with zipfile.ZipFile(root/'Overview_Fixes_v1.1.1.zip','w',zipfile.ZIP_DEFLATED) as z:
 for f in (root/'senate_app').rglob('*'):
  if f.is_file():z.write(f,f.relative_to(root))
 for n in ['check_states.cjs','controller-results.json','browser-results.json','CONTEXT_v1.1.1.md','before-desktop.jpg','after-desktop.jpg','after-empty.jpg']:
  z.write(out/n,'review/'+n)
 z.write(root/'AGENTS.md','AGENTS.md');z.write(root/'dashboard_contract_v1/contract_v1.1.0.json','dashboard_contract_v1/contract_v1.1.0.json');z.write(report,report.name)
print('Report and source bundle created; screenshots readable:',all((out/n).stat().st_size>0 for n in ['before-desktop.jpg','after-desktop.jpg','after-empty.jpg']))

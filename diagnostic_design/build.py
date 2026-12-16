from pathlib import Path
import json, html
from PIL import Image,ImageDraw,ImageFont
D=Path('diagnostic_design'); data=json.loads(Path('senate_app/map-data.json').read_text())
def metric(k,date,seg=None):return next(m for m in data['metrics'] if m['kpi']==k and m['snapshot_date']==date and m['state_id']=='MI' and m['settlement_type']==seg)
past='2028-09-01'; now='2028-10-01'; segs=['urban','suburban','rural']
E=metric('expected_turnout',now)['denominator']; old=metric('expected_turnout',past)['value']; current=metric('expected_turnout',now)['value']
cs=[]
for s in segs:
 c,p=metric('expected_turnout',now,s),metric('expected_turnout',past,s)
 assert c['denominator']==p['denominator']
 cs.append(c['denominator']/E*(c['value']-p['value']))
assert abs(sum(cs)-(current-old))<1e-10
W,H=1280,1580; scale=2
im=Image.new('RGB',(W*scale,H*scale),'#edf1f7'); dr=ImageDraw.Draw(im)
fontpath='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'; boldpath='/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
svg=[f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}" role="img" aria-label="Two proposed Senate diagnostic wireframes and navigation">']
navy='#142c4b'; blue='#205bb5'; red='#b73542'; muted='#53677d'; line='#cbd5e1'
def rect(x,y,w,h,fill='white',stroke=None,r=0):
 dr.rounded_rectangle((x*scale,y*scale,(x+w)*scale,(y+h)*scale),radius=r*scale,fill=fill,outline=stroke,width=scale)
 svg.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{fill}" stroke="{stroke or "none"}"/>')
def ln(x,y,x2,y2,fill=line,width=1):
 dr.line((x*scale,y*scale,x2*scale,y2*scale),fill=fill,width=width*scale)
 svg.append(f'<line x1="{x}" y1="{y}" x2="{x2}" y2="{y2}" stroke="{fill}" stroke-width="{width}"/>')
def txt(x,y,text,size=14,fill=navy,bold=False):
 font=ImageFont.truetype(boldpath if bold else fontpath,size*scale)
 dr.text((x*scale,y*scale),text,font=font,fill=fill)
 svg.append(f'<text x="{x}" y="{y+size}" font-family="DejaVu Sans, sans-serif" font-size="{size}" fill="{fill}" font-weight="{700 if bold else 400}">{html.escape(text)}</text>')
def dot(x,y,color,outline=False):
 dr.ellipse(((x-5)*scale,(y-5)*scale,(x+5)*scale,(y+5)*scale),fill='white' if outline else color,outline=color,width=2*scale)
 svg.append(f'<circle cx="{x}" cy="{y}" r="5" fill="{"white" if outline else color}" stroke="{color}" stroke-width="2"/>')
def pp(x,n=2):return f'{x:+.{n}f} pp'
rect(0,0,W,116,navy);rect(0,0,W/2,5,red);rect(W/2,0,W/2,5,blue)
txt(36,23,'SENATE / DIAGNOSTIC VIEWS',26,'white',True)
txt(36,66,'Two proposed screens • one shared investigation flow • contract v1.1.0',15,'#d6e2f4')
txt(980,28,'DESIGN PROPOSAL',14,'white',True);txt(980,53,'Fully synthetic data',14,'#d6e2f4');txt(980,78,'Export: '+data['exported_at'][:16]+' UTC',11,'#d6e2f4')
def panel(y,n,title,sub,active):
 rect(26,y,1228,618,'white',line,6)
 txt(48,y+17,f'{n}  /  {title}',24,navy,True);txt(48,y+54,sub,14,muted)
 rect(48,y+88,1184,42,'#edf2f8');txt(62,y+100,'Michigan  /  Oct 1, 2028 vs Sep 1, 2028  /  All settlement types',14,navy,True)
 txt(48,y+143,'← Map overview',13,blue);txt(245,y+143,'Preferences',14,blue if active==1 else muted,active==1);txt(405,y+143,'Turnout drivers',14,blue if active==2 else muted,active==2)
 ln(245 if active==1 else 405,y+170,350 if active==1 else 530,y+170,blue,3)
panel(138,'01','Where did preferences shift?','Compare the two snapshots before deciding which settlement slice to inspect.',1)
y=138
rect(48,y+191,1184,58,'#f5f7fa');txt(63,y+201,'Candidate A support',12,muted);txt(63,y+220,'43.8% → 45.1%    +1.35 pp',19,blue,True)
txt(630,y+201,'Undecided share',12,muted);txt(630,y+220,'12.7% → 10.5%    −2.20 pp',19,navy,True)
txt(67,y+271,'Settlement',13,muted,True);txt(268,y+271,'Candidate A support (%)',14,navy,True);txt(729,y+271,'Undecided share (%)',14,navy,True)
dot(1065,y+280,muted,True);txt(1077,y+269,'Sep 1',12,muted);dot(1150,y+280,blue);txt(1161,y+269,'Oct 1',12,muted)
# Both panels use independent, labeled scales, common across settlement rows.
for a,b,lo,hi in [(275,580,40,50),(735,1040,5,20)]:
 ln(a,y+478,b,y+478)
 for val in [lo,(lo+hi)/2,hi]:
  xx=a+(val-lo)/(hi-lo)*(b-a);ln(xx,y+475,xx,y+483);txt(xx-14,y+487,f'{val:g}',12,muted)
for i,s in enumerate(segs):
 yy=y+330+i*61;txt(67,yy-13,s.title(),15,navy,True);txt(67,yy+10,f"{metric('candidate_a_support',now,s)['source_records']} county summaries",12,muted)
 for k,a,b,lo,hi,deltaX in [('candidate_a_support',275,580,40,50,600),('undecided_share',735,1040,5,20,1060)]:
  v0,v1=metric(k,past,s)['value'],metric(k,now,s)['value'];x0=a+(v0-lo)/(hi-lo)*(b-a);x1=a+(v1-lo)/(hi-lo)*(b-a)
  ln(x0,yy,x1,yy,muted,3);dot(x0,yy,muted,True);dot(x1,yy,blue)
  txt(deltaX,yy-12,pp(v1-v0),13,navy,True)
 txt(1172,yy-10,'→',20,blue,True)
 ln(63,yy+35,1216,yy+35,'#edf1f5')
txt(67,y+533,'Select a settlement row → paired county records. Read the two charts separately; scales differ.',13,blue,True)
txt(67,y+564,'Expected-ballot-weighted shares. Change can reflect weights and preferences; it does not track voter switching.',12,muted)
txt(67,y+586,'Values and changes rounded independently. Approved export; proposed interactions are not implemented.',12,muted)
panel(780,'02','What accounts for the turnout change?','Separate the aggregate rate change into settlement contributions, then find the counties behind it.',2)
y=780
rect(48,y+191,1184,58,'#f5f7fa');txt(63,y+201,'Expected turnout',12,muted);txt(63,y+220,f'{old:.2f}% → {current:.2f}%    {pp(current-old)}',19,blue,True)
txt(702,y+201,'Same eligible electorate in both snapshots',12,muted);txt(702,y+222,f'{E:,} eligible voters  /  16 county summaries',16,navy,True)
txt(67,y+272,'Settlement contributions to the Michigan turnout change',15,navy,True)
# Waterfall, nonzero baseline is conspicuously labeled.
base=65.8;top=67.0;cx=[170,390,610,830,1050];bw=115;plotT=y+315;plotB=y+460
Y=lambda v:plotB-(v-base)/(top-base)*(plotB-plotT)
for tick in [65.8,66.2,66.6,67.0]:
 ln(112,Y(tick),1177,Y(tick),'#e4eaf1');txt(65,Y(tick)-8,f'{tick:.1f}',11,muted)
levels=[old];v=old
for c in cs:v+=c;levels.append(v)
for i,val in [(0,old),(4,current)]:
 rect(cx[i],Y(val),bw,plotB-Y(val),navy);txt(cx[i]-2,Y(val)-29,f'{val:.2f}%',16,navy,True)
for i,c in enumerate(cs,1):
 start,end=levels[i-1],levels[i];yt=min(Y(start),Y(end));ht=abs(Y(start)-Y(end))
 rect(cx[i],yt,bw,max(ht,2),blue if c>=0 else '#7d8796');txt(cx[i]-3,yt-28,pp(c),16,navy,True)
for i in range(4):ln(cx[i]+bw,Y(levels[min(i,3)]),cx[i+1],Y(levels[min(i,3)]),muted)
for x,label in zip(cx,['Sep turnout','Urban','Suburban','Rural','Oct turnout']):txt(x-2,y+472,label,13,navy,True)
txt(67,y+505,'Axis: turnout % (starts at 65.8). Steps: contribution in pp, rounded separately; displayed steps may not add exactly.',12,muted)
rect(63,y+539,1154,50,'#f5f7fa',line,3)
txt(77,y+549,'Next: rank county contributions within this same scope → select county → paired source records.',13,blue,True)
txt(77,y+570,'County ranking needs a new approved county/date export; county results are not fabricated here.',11,muted)
rect(26,1420,1228,127,navy,r=6)
txt(48,1438,'NAVIGATION / THREE LEVELS',14,'white',True)
txt(48,1470,'1  Map overview',18,'white',True);txt(300,1470,'→',22,'#c5d4ea');txt(350,1470,'2  State diagnostics',18,'white',True);txt(700,1470,'→',22,'#c5d4ea');txt(750,1470,'3  County records',18,'white',True)
txt(48,1511,'Select state shape',12,'#c5d4ea');txt(350,1511,'Preferences ↔ Turnout drivers',12,'#c5d4ea');txt(750,1511,'Paired dates • inline record expansion • Back preserves context',12,'#c5d4ea')
svg.append('</svg>'); svgtext=''.join(svg)
(D/'Two_Diagnostic_Wireframes.svg').write_text(svgtext)
im.resize((W,H),Image.Resampling.LANCZOS).save(D/'Two_Diagnostic_Wireframes.png')
# Machine-readable arithmetic check; values are descriptive, not new validation of source data.
(D/'design_checks.json').write_text(json.dumps({'contract':'1.1.0','source':'senate_app/map-data.json','scope':'MI / all settlements','prior_turnout_pct':old,'current_turnout_pct':current,'settlement_contributions_pp':dict(zip(segs,cs)),'sum_contributions_pp':sum(cs),'turnout_delta_pp':current-old,'reconciliation_difference_pp':sum(cs)-(current-old),'county_ranking':'not populated; county-level export required'},indent=2))
intro='''<h1>Two diagnostic views, one investigation flow</h1><p class="sub">Design proposal v0.1 · approved semantic contract v1.1.0 · Senate executive overview</p><p>Choose <b>Preferences</b> and <b>Turnout drivers</b>. One locates changes in preferences; the other accounts for changes in the aggregate turnout rate. Keep the overview for state selection and reserve county rows for the third level. Scenario sensitivity can wait until an investigation specifically concerns assumptions rather than the two polling snapshots.</p><p class="notice">Proposal only. No Vercel changes or new database queries were made. Wireframe numbers come from the existing approved synthetic export; arrows and tabs indicate proposed interactions.</p>'''
questionmap='''<h2>View-to-question map</h2><table><tr><th>View</th><th>Question and reason to open it</th><th>Chart and comparison</th><th>Next action</th></tr><tr><td>1. Preferences</td><td>Which settlement slices show changes in Candidate A support or undecided share? Open after a state’s lead changes or its undecided share stands out.</td><td>Two aligned dumbbell charts: A support and undecided share, each with urban/suburban/rural rows, September hollow points, October filled points and signed pp changes. Each panel has its own labeled scale, consistent across its rows.</td><td>Select a settlement row to inspect its paired county records. Review weights and input changes before forming an explanation.</td></tr><tr><td>2. Turnout drivers</td><td>Which settlement slices and counties account for the aggregate expected-turnout change? Open when turnout changes, or when a preference shift needs to be checked alongside changing turnout weights.</td><td>Waterfall from prior turnout to current turnout, with exact settlement contributions in pp. Drill to a diverging ranked county contribution chart; rank by absolute contribution and retain its sign. Both positive and negative contributions remain visible.</td><td>Select a contributor, inspect both dated county records, eligible population, expected turnout and expected ballots. This directs the next check; it is not a recommendation to target actual voters.</td></tr></table>'''
spec='''<h2>Fields, grain and calculations</h2><table><tr><th></th><th>Preferences</th><th>Turnout drivers</th></tr><tr><th>Required fields</th><td>state_id/name; county_id/name; settlement_type; snapshot_date; eligible_voters; expected_turnout_pct; support_a_pct; undecided_pct. Retain support_b_pct, sample_size and design_effect for the record inspector, with their synthetic assumptions.</td><td>state_id/name; county_id/name; settlement_type; snapshot_date; eligible_voters; expected_turnout_pct. Export expected ballots or calculate them from the approved components. Return numerator, denominator, source_records and excluded_missing_records for context.</td></tr><tr><th>Source and display grain</th><td>Source: one county/date. Join county and state dimensions many-to-one. Independently aggregate to state/settlement/date; the chart has one settlement/KPI pair of dated estimates. State totals come from pooled components, not averaging settlement rates.</td><td>Source: one county/date. After verifying uniqueness, pair the two dates 1:1 on county_id. Derive one county/prior-date/current-date contribution, then sum to settlement and state. The county ranking has one bar per county within the current scope.</td></tr><tr><th>Formula</th><td>w = eligible_voters × expected_turnout_pct / 100. A = 100 × Σ(w × support_a_pct / 100) / Σw; undecided is analogous. Δ = current minus prior in pp, computed before rounding. Use senate_v1_kpis for aggregate values. Rates are non-additive.</td><td>T = Σ(E × t) / ΣE, with t expressed in percent. For a fixed eligible county panel with unchanged E: county contribution = E / ΣE × (t_current − t_prior), in pp. Settlement contribution = sum of its county contributions. Prior T + sum(all contributions) = current T. This is a proposed diagnostic calculation, not a replacement KPI.</td></tr><tr><th>Eligibility and safeguards</th><td>Retain fixed October cohort MI/NV/PA/WI, snapshot and settlement filters. Apply approved missing-input exclusions to both components; zero denominator → N/A. Count and explain missing or excluded rows. Do not sum rates, or describe support and undecided changes as a voter-transfer flow.</td><td>Use exactly the displayed KPI’s eligible population. Before presenting the exact decomposition, verify both dates have identical eligible county keys, constant E, unique county/date keys and no asymmetric required-input exclusions. Otherwise show coverage differences and suppress the exact decomposition; do not silently restrict to a different panel. Zero total E → N/A.</td></tr></table>'''
nav='''<h2>Inherited context and navigation plan</h2><ol><li><b>Level 1 — Map overview.</b> Date, state and settlement controls remain the global scope. Select a state shape, then “Investigate state.” If all states are selected, ask for a state before entering these state diagnostics; never silently choose one.</li><li><b>Level 2 — State diagnostics.</b> Two sibling tabs, Preferences and Turnout drivers. Inherit selected state, current date, latest available earlier snapshot, settlement filter, fixed cohort, contract version, synthetic label and export freshness. Switching tabs retains those values. Keep a visible scope banner, “Back to map” and reset-to-inherited-context action. Local chart selection is separate from global filters.</li><li><b>Level 3 — County records.</b> Preferences row opens the county table for that settlement slice; turnout step opens the county contribution ranking in Level 2, then a county bar opens its record. The shared record page contains a county table and inline expansion of the two original county/date records; expansion is not a fourth navigation level. Include keys, inputs, calculated weights/components, exclusion status, and source/export version. “Back to Preferences” or “Back to Turnout drivers” restores global scope, selected row, sort and scroll position.</li></ol><p>Proposed routes: <code>/state/MI/preferences?period=2028-10-01&amp;settlement=...</code>, sibling <code>/state/MI/turnout?...</code>, then <code>/records?state=MI&amp;period=2028-10-01&amp;settlement=...&amp;county=...&amp;returnView=preferences</code>. These routes are specifications, not deployed links. Carry the comparison date and contract version in shared application context; restore navigation state on browser Back.</p><p>Selecting a chart row narrows the record page with a visible <b>inspection slice</b> chip; it does not change the parent’s global settlement filter. “Apply slice as filter” must be explicit. Cross-tab switches preserve global scope and clear any incompatible local selection.</p><h2>State handling</h2><ul><li>September is the first available snapshot: current values remain available; prior points, deltas and the turnout waterfall show “No earlier snapshot.” Do not draw zero changes.</li><li>An unsupported date has no records: show available dates and recovery actions, without chart marks or zero-valued KPIs.</li><li>Loading reserves the chart area and announces status; request failure presents Retry with the inherited filters retained and no stale values.</li><li>Use text labels, signed values and distinct point shapes as well as red/blue. Charts have an accessible data-table alternative. At narrow widths stack the two preference panels, keep state controls reachable and place county tables behind the drill action.</li></ul>'''
limits='''<h2>What the data cannot establish</h2><p>All numerical polling, candidate and county data are synthetic. These views demonstrate calculations and exploration; they establish nothing about actual public opinion, turnout or election outcomes. Candidate labels have no real party affiliations. A polling lead is not a forecast.</p><p>The snapshots do not follow individuals. A lower undecided share alongside higher A support cannot establish voter switching, persuasion, causality or an intervention’s effect. Preference changes can also reflect changing expected-ballot weights. The turnout decomposition is arithmetic attribution under a fixed population, not an explanation of why behavior changed.</p><p>Only September 1 and October 1, 2028 are available: no daily trend, seasonality or partial-month inference. No validated confidence intervals or significance tests are supplied; do not claim a change is statistically meaningful. Fictional county units cannot support real county maps or operational targeting.</p><h2>Implementation boundary</h2><p>The present frontend export contains state/settlement/date aggregates only. It can populate the wireframe’s settlement charts. County rankings and the shared record inspector need an approved county/date export or authenticated read endpoint; do not infer county records from aggregates or expose database credentials. The simulation fact is not needed. Never join polling rows directly to simulation rows. Add the contribution definition and eligibility checks to the versioned contract and validate county-level reconciliation before implementation.</p>'''
check=f'''<h2>Design arithmetic check</h2><p>Michigan, all settlements: prior turnout {old:.8f}%; current {current:.8f}%. Contributions: urban {cs[0]:+.8f} pp, suburban {cs[1]:+.8f} pp, rural {cs[2]:+.8f} pp. Their sum equals the unrounded change within 1e−10 pp in the existing export. Each settlement’s eligible denominator matches across the two dates. This is an export arithmetic check, not a new source-to-model validation, county-panel test or UI test.</p>'''
style='body{font:16px/1.6 system-ui;color:#142c4b;margin:32px auto;padding:0 24px;max-width:1280px;background:#f9fafc}h1,h2{line-height:1.2}h2{margin-top:38px}table{border-collapse:collapse;width:100%;font-size:14px}td,th{border:1px solid #cbd5e1;padding:14px;vertical-align:top;text-align:left}th{background:#edf2f8}svg{width:100%;height:auto;margin-top:20px;border:1px solid #cbd5e1}.notice{padding:14px;background:#edf2f8}.sub{color:#53677d}code{overflow-wrap:anywhere}li{margin:10px 0}@media print{body{font-size:11px}svg{break-before:page}table{font-size:10px}}'
(D/'Diagnostic_Views_Proposal.html').write_text('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Senate diagnostic views proposal</title><style>'+style+'</style>'+intro+svgtext+questionmap+spec+nav+limits+check+'</html>')
print(json.dumps({'files':['Diagnostic_Views_Proposal.html','Two_Diagnostic_Wireframes.png','Two_Diagnostic_Wireframes.svg'],'contributions_pp':cs,'reconciliation_difference_pp':sum(cs)-(current-old)}))

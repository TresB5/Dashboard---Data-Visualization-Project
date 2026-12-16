from pathlib import Path
from decimal import Decimal, getcontext
from zipfile import ZipFile,ZIP_DEFLATED
import json,csv,shutil,base64,html
getcontext().prec=40
root=Path.cwd();out=root/'view_a_submission'
for name in ['01_View_A.jpg','02_Selected_Suburban.jpg']:shutil.copyfile(Path('/workspace/shared/view-a-submission')/name,out/name)
source=json.loads((root/'senate_app/preferences-data.json').read_text(),parse_float=Decimal)
model=json.loads((root/'senate_app/map-data.json').read_text(),parse_float=Decimal)
rows=[]
for date in ['2028-09-01','2028-10-01']:
 r=[r for r in source['records'] if r['state_id']=='MI' and r['settlement_type']=='suburban' and r['snapshot_date']==date]
 assert len(r)==5 and len({x['county_id'] for x in r})==5
 w=[Decimal(x['eligible_voters'])*x['expected_turnout_pct']/100 for x in r]
 for k in ['candidate_a_support','undecided_share','expected_turnout']:
  if k=='expected_turnout':n=sum(w);d=sum(Decimal(x['eligible_voters']) for x in r)
  else:
   field='support_a_pct' if k=='candidate_a_support' else 'undecided_pct'
   n=sum(wi*x[field]/100 for wi,x in zip(w,r));d=sum(w)
  v=100*n/d;m=next(x for x in model['metrics'] if x['kpi']==k and x['snapshot_date']==date and x['state_id']=='MI' and x['settlement_type']=='suburban')
  delta=v-m['value'];nd=n-m['numerator'];dd=d-m['denominator']
  assert abs(delta)<Decimal('0.000000001') and abs(nd)<Decimal('0.0000001') and abs(dd)<Decimal('0.0000001')
  rows.append({'period':date,'state':'MI','settlement':'suburban','kpi':k,'county_records':len(r),'source_numerator':str(n),'model_numerator':str(m['numerator']),'numerator_difference':str(nd),'source_denominator':str(d),'model_denominator':str(m['denominator']),'denominator_difference':str(dd),'source_value_pct':str(v),'model_value_pct':str(m['value']),'difference_pp':str(delta)})
with (out/'03_Denominator_Check.csv').open('w',newline='') as f:
 writer=csv.DictWriter(f,fieldnames=list(rows[0]));writer.writeheader();writer.writerows(rows)
summary={'semantic_contract':'1.1.0','app_version':'1.2.0','data_exported_at':source['exported_at'],'selected_scope':'Michigan / Suburban / October 1, 2028 vs September 1, 2028','county_keys':[x['county_id'] for x in r],'method':'Independent Python Decimal calculation from saved county export, compared to saved senate_v1_kpis overview export. No new database query or app deployment in this packaging step.','formula':'w=eligible_voters*expected_turnout_pct/100; preference %=100*sum(w*share/100)/sum(w); turnout %=100*sum(w)/sum(eligible_voters)','source_records_each_snapshot':5,'max_abs_value_difference_pp':str(max(abs(Decimal(x['difference_pp'])) for x in rows)),'max_abs_denominator_difference':str(max(abs(Decimal(x['denominator_difference'])) for x in rows)),'screenshots':'Fresh live desktop captures; selected-state DOM showed 45.3%,12.0%,68.5% and one settlement row per chart.','checks':rows}
(out/'03_Check_Output.json').write_text(json.dumps(summary,indent=2))
cur=[x for x in rows if x['period']=='2028-10-01'];names={'candidate_a_support':'Candidate A support','undecided_share':'Undecided share','expected_turnout':'Expected turnout'}
trs=''
for x in cur:
 trs+=f'<tr><th>{names[x["kpi"]]}</th><td>{Decimal(x["source_numerator"]):,.6f}</td><td>{Decimal(x["source_denominator"]):,.6f}</td><td>{Decimal(x["source_value_pct"]):.8f}%</td><td>{Decimal(x["model_value_pct"]):.8f}%</td><td>{Decimal(x["difference_pp"]):.3E} pp</td></tr>'
img=lambda n:'data:image/jpeg;base64,'+base64.b64encode((out/n).read_bytes()).decode()
report='''<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>View A submission</title><style>body{font:16px/1.6 system-ui;color:#142c4b;max-width:1250px;margin:36px auto;padding:0 24px}h1,h2{line-height:1.2}img{max-width:100%;border:1px solid #cbd5e1}table{border-collapse:collapse;width:100%;font-size:13px}th,td{padding:11px;border:1px solid #cbd5e1;text-align:left}th{background:#edf2f8}code{white-space:normal}small{color:#53677d}.note{padding:15px;background:#edf2f8}</style><h1>View A — Preferences</h1><p>Working app v1.2.0 · approved semantic contract v1.1.0 · fully synthetic polling and county data</p><p><a href="https://dashboard-semantic-model.vercel.app/preferences.html?period=2028-10-01&amp;sort=a_delta&amp;state=MI">Open working View A</a> · <a href="https://dashboard-semantic-model.vercel.app/preferences.html?period=2028-10-01&amp;sort=a_delta&amp;state=MI&amp;settlement=suburban">Open selected segment</a></p><h2>1. Working View A screenshot</h2><p>Michigan · October 1, 2028 vs September 1, 2028 · all settlement groups. Ranked by Candidate A support change.</p><img alt="Working Preferences view with paired settlement charts and headline KPIs" src="'''+img('01_View_A.jpg')+'''"><h2>2. Selected-segment state</h2><p>Michigan · Suburban · same two snapshots. Five county summaries in each period. Current KPIs: <b>45.3% A support; 12.0% undecided; 68.5% turnout</b>. Both charts are restricted to Suburban, and their names lead to county detail.</p><img alt="Selected Suburban segment with current values, prior comparisons and component table" src="'''+img('02_Selected_Suburban.jpg')+'''"><h2>3. Denominator / reconciliation check</h2><p>Scope: Michigan / Suburban / October 1, 2028. Independent Decimal calculation from the saved county export versus the saved overview model export. Full-precision checks for both dates are in the CSV and JSON files.</p><table><tr><th>KPI</th><th>Source numerator</th><th>Source denominator</th><th>Source recomputation</th><th>Overview / model</th><th>Difference</th></tr>'''+trs+'''</table><p><code>w = eligible voters × expected turnout / 100</code>. Preference rates use summed expected ballots as denominator. Turnout uses summed eligible voters. Rates are recomputed from components; no averaging of segment percentages.</p><p>Expected-ballot denominator = <b>577,550.853243</b>; eligible-voter denominator = <b>842,887</b>. Five unique county keys occur in each snapshot. Differences are floating-point representation only and below 0.000000001 pp for all six checked rates. Displayed values and counts are rounded independently.</p><p class="note"><b>Reasoning and evidence:</b> The selected state makes the investigation reproducible; the component check confirms it uses the overview’s weights and denominator. Live screenshots were captured and the six independent rate checks were run. This submission packaging did not change Vercel or rerun database validation.</p><p><small>Numerical source export: '''+html.escape(source['exported_at'])+'''. No real-election, individual switching, causal or significance claim is supported.</small></p></html>'''
(root/'View_A_Submission.html').write_text(report)
with ZipFile(root/'View_A_Submission.zip','w',ZIP_DEFLATED) as z:
 z.write(root/'View_A_Submission.html','View_A_Submission.html')
 for name in ['01_View_A.jpg','02_Selected_Suburban.jpg','03_Denominator_Check.csv','03_Check_Output.json']:z.write(out/name,name)
print(json.dumps({'files':['View_A_Submission.html','View_A_Submission.zip'],'checked_rates':len(rows),'max_abs_rate_difference_pp':summary['max_abs_value_difference_pp'],'max_abs_denominator_difference':summary['max_abs_denominator_difference']},indent=2))

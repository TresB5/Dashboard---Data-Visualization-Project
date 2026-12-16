"""Run: python3 reconcile.py [input-directory]. Uses all matching CSV rows, no paging.
Independent Decimal calculation; does not import the app's calculation functions.
"""
import csv,json,sys
from pathlib import Path
from decimal import Decimal, getcontext
getcontext().prec=40
p=Path(sys.argv[1]) if len(sys.argv)>1 else Path(__file__).parent
D=Decimal
raw=json.loads((p/'Approved_Source_Records.json').read_text(),parse_float=D)
model=json.loads((p/'Diagnostic_Model_Components.json').read_text(),parse_float=D)
metrics=json.loads((p/'Approved_Overview_Metrics.json').read_text(),parse_float=D)['metrics']
sub=list(csv.DictReader((p/'Suburban_All_Matching_Detail.csv').open()))
all_rows=list(csv.DictReader((p/'MI_All_Matching_Detail.csv').open()))
assert len(sub)==5 and len(all_rows)==16
expected={'MI-SYN-02','MI-SYN-05','MI-SYN-08','MI-SYN-11','MI-SYN-14'}
assert {r['county_id'] for r in sub}==expected
assert len({(r['county_id'],r['snapshot_date']) for r in raw['records']})==128
lookup={(r['county_id'],r['snapshot_date']):r for r in raw['records']}
for group,inspect in [(sub,'suburban'),(all_rows,'')]:
 assert len({(r['county_id'],r['snapshot_date']) for r in group})==len(group)
 for r in group:
  assert r['snapshot_date']==r['global_period']=='2028-10-01' and r['state_id']==r['global_state']=='MI'
  assert r['global_settlement']==r['local_search']=='' and r['local_inspect']==inspect
  assert r['prior_date']=='2028-09-01'
  source=lookup[(r['county_id'],r['snapshot_date'])]
  for f in ['eligible_voters','expected_turnout_pct','support_a_pct']:
   assert D(r[f])==D(str(source[f]))
  previous=lookup[(r['county_id'],r['prior_date'])]
  assert D(str(source['eligible_voters']))==D(str(previous['eligible_voters']))
  assert D(r['prior_support_a_pct'])==D(str(previous['support_a_pct']))
  assert D(r['prior_turnout_pct'])==D(str(previous['expected_turnout_pct']))

def calc(rows,prior=False):
 n=d=D(0);count=0
 for r in rows:
  e=r['eligible_voters'];t=r['prior_turnout_pct'] if prior else r['expected_turnout_pct'];a=r['prior_support_a_pct'] if prior else r['support_a_pct']
  if e=='' or t=='' or a=='':continue # exclude missing required values from both components
  w=D(e)*D(t)/100;n+=w*D(a)/100;d+=w;count+=1
 return {'rows':len(rows),'eligible_rows':count,'excluded_missing':len(rows)-count,'numerator':n,'denominator':d,'rate_pct':100*n/d if d else None}

result={}
for date,prior in [('2028-10-01',False),('2028-09-01',True)]:
 total=calc(all_rows,prior);subset=calc(sub,prior);rest=calc([r for r in all_rows if r['county_id'] not in expected],prior)
 for segment,value in [('all',total),('suburban',subset)]:
  m=model[date+'|'+segment]
  assert abs(value['numerator']-D(str(m['numerator'])))<D('1e-8')
  assert abs(value['denominator']-D(str(m['denominator'])))<D('1e-8')
  assert abs(value['rate_pct']-D(str(m['value'])))<D('1e-10')
  record=next(m for m in metrics if m['snapshot_date']==date and m['state_id']=='MI' and (m['settlement_type'] or 'all')==segment and m['kpi']=='candidate_a_support')
  assert abs(value['numerator']-D(str(record['numerator'])))<D('1e-8')
  assert abs(value['denominator']-D(str(record['denominator'])))<D('1e-8')
  assert abs(value['rate_pct']-D(str(record['value'])))<D('1e-10')
 assert subset['numerator']+rest['numerator']==total['numerator']
 assert subset['denominator']+rest['denominator']==total['denominator']
 contribution=100*subset['numerator']/total['denominator']
 remainder_contribution=100*rest['numerator']/total['denominator']
 assert abs(contribution+remainder_contribution-total['rate_pct'])<D('1e-30')
 result[date]={'overview':total,'subset':subset,'remaining_11':rest,'subset_ballot_share_pct':100*subset['denominator']/total['denominator'],'subset_contribution_to_overview_pp':contribution,'remaining_contribution_pp':remainder_contribution,'diagnostic_difference':{k:subset[field]-D(str(model[date+'|suburban'][modelkey])) for k,field,modelkey in [('numerator','numerator','numerator'),('denominator','denominator','denominator'),('rate_pp','rate_pct','value')]}}
result['date_logic']='October 1 versus September 1 point-in-time snapshots, same fixed cohort and county filters. No month-to-date or partial-period scaling.'
result['integrity']='128 source keys unique; 5 subset and 16 global current keys unique; same dated source inputs in CSV and approved export; five prior pairs verified; no raw fact join.'
result['source']='Live app CSV exports compared with approved static source and overview metrics; no new live Supabase query. Export timestamp 2026-12-14T01:54:11.860651+00:00.'
trace=json.loads((p/'browser-trace.json').read_text())
assert trace[0]['url']==trace[4]['url']
assert all(r['period']=='2028-10-01' and r['state']=='MI' and r['settlement']=='' for r in trace)
assert all(r['kpis']==['45.1%','10.5%','66.6%'] for r in trace)
assert trace[1]['subset']==trace[3]['subset'] and trace[3]['focus']=='segment-suburban'
assert set(trace[2]['ids'])==expected and len(trace[2]['ids'])==5
result['return_check']='PASS: identical starting/ending URL, all global KPI headlines and filter values; same diagnostic subset/rank, with focus restored to Suburban.'
(p/'Reconciliation_Results.json').write_text(json.dumps(result,indent=2,default=str))
print(json.dumps(result,indent=2,default=str))

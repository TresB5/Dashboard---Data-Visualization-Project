const fs=require('fs'),assert=require('node:assert/strict');
const M=require('../senate_app/preferences-model.js'),fresh=JSON.parse(fs.readFileSync('diagnostic_export_work.json')),old=JSON.parse(fs.readFileSync('diagnostic_design/overview_before_preferences.json'));
const close=(a,b,tol=1e-7)=>a===b||(a!==null&&b!==null&&Math.abs(a-b)<=tol);
const key=m=>[m.kpi,m.snapshot_date,m.state_id||'',m.settlement_type||''].join('|');
assert.equal(new Set(fresh.records.map(r=>r.county_id+'|'+r.snapshot_date)).size,fresh.records.length);
let compared=0,maxDifference=0,reconciliations=0;
for(const m of fresh.metrics){
 const before=old.metrics.find(o=>key(o)===key(m));assert(before,'Overview context missing');
 const actual=M.aggregate(M.filter(fresh.records,{period:m.snapshot_date,state:m.state_id,settlement:m.settlement_type}))[m.kpi];
 for(const prop of ['value','numerator','denominator','source_records','excluded_missing_records']){
  assert(close(actual[prop],m[prop]),`County export vs model ${key(m)} ${prop}: ${actual[prop]} / ${m[prop]}`);
  assert(close(before[prop],m[prop]),`Overview drift ${key(m)} ${prop}`);
  if(actual[prop]!=null)maxDifference=Math.max(maxDifference,Math.abs(actual[prop]-m[prop]));
 }
 compared++;
}
for(const state of ['',...fresh.states.map(s=>s.id)])for(const period of ['2028-09-01','2028-10-01']){
 const rows=M.filter(fresh.records,{period,state}),total=M.aggregate(rows);
 for(const k of ['candidate_a_support','undecided_share','expected_turnout']){
  const parts=[...M.known,'unknown'].map(settlement=>M.aggregate(M.filter(rows,{period,state,settlement}))[k]);
  const n=parts.reduce((v,p)=>v+(p.numerator||0),0),d=parts.reduce((v,p)=>v+(p.denominator||0),0);
  assert(close(n,total[k].numerator));assert(close(d,total[k].denominator));assert(close(100*n/d,total[k].value));reconciliations++;
 }
}
const fixture={...fresh.records[0],settlement_type:null};assert.equal(M.segmentKey(fixture.settlement_type),'unknown');assert.equal(M.filter([fixture],{period:fixture.snapshot_date,state:fixture.state_id,settlement:'unknown'}).length,1);
const zero={...fixture,expected_turnout_pct:0};assert.equal(M.aggregate([zero]).candidate_a_support.value,null);assert.equal(M.aggregate([zero]).expected_turnout.value,0);
const missing={...fixture,support_a_pct:null};assert.equal(M.aggregate([missing]).candidate_a_support.excluded_missing_records,1);assert.equal(M.aggregate([missing]).undecided_share.source_records,1);
assert.equal(M.aggregate([]).candidate_a_support.value,null);
const exampleRows=M.filter(fresh.records,{period:'2028-10-01',state:'MI'}),overview=M.aggregate(exampleRows),segments={};
for(const s of [...M.known,'unknown'])segments[s]=M.aggregate(M.filter(exampleRows,{period:'2028-10-01',state:'MI',settlement:s}));
const results={ui_version:'1.2.0',semantic_contract:'1.1.0',checked_at:new Date().toISOString(),exported_at:fresh.exported_at,records:fresh.records.length,county_date_duplicates:0,metrics_compared_to_supabase_function_and_existing_overview:compared,component_recompositions:reconciliations,max_numeric_difference:maxDifference,unknown_records:fresh.records.filter(r=>M.segmentKey(r.settlement_type)==='unknown').length,fixture_checks:['unknown segment retained','empty: null rates','zero turnout: 0 turnout but null preference denominator','metric-specific missing exclusion'],example:{scope:'MI / October / all settlements',overview,segments}};
fs.writeFileSync('diagnostic_design/preferences-validation.json',JSON.stringify(results,null,2));
console.log(JSON.stringify({...results,example:undefined},null,2));
// Promote only after comparison succeeds. Preserve overview metadata and exact component values; update export freshness.
const {records,...overviewExport}=fresh;overviewExport.calculation_function_version='1.0.0';overviewExport.filter_contract_updated_at=old.filter_contract_updated_at;
fs.writeFileSync('senate_app/map-data.json',JSON.stringify(overviewExport));
fs.writeFileSync('senate_app/preferences-data.json',JSON.stringify({contract_version:fresh.contract_version,exported_at:fresh.exported_at,synthetic:true,grain:'county/date',states:fresh.states,dates:['2028-09-01','2028-10-01'],records}));

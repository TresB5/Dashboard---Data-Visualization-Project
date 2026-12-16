const fs=require('fs'),assert=require('node:assert/strict'),crypto=require('crypto');
const log=require('./before-after-browser-log.json'),by=Object.fromEntries(log.map(r=>[r.label,r]));
const M=require('../senate_app/preferences-model.js'),data=require('../senate_app/preferences-data.json');
let matched=0;for(const r of log){if(!r.url?.startsWith('https://dashboard-semantic-model.vercel.app/')||!r.kpis)continue;const rows=M.filter(data.records,{period:r.period,state:r.state,settlement:r.settlement}),a=M.aggregate(rows);const expected=rows.length?['candidate_a_support','undecided_share','expected_turnout'].map(k=>a[k].value.toFixed(1)+'%'):[];assert.deepEqual(r.kpis,expected,r.label);matched++;}
assert.ok(!by['Before: Back after global filter'].url.includes('dashboard-semantic-model.vercel.app'));
for(const name of ['After: Back restores all settlements','Proof: Back restores initial headline','After: Back restores from unknown','After: Forward restores recovered October','Final: overview retained']){assert.equal(by[name].state,'MI');assert.equal(by[name].settlement,'');assert.equal(by[name].period,'2028-10-01');assert.deepEqual(by[name].kpis,['45.1%','10.5%','66.6%']);}
for(const name of ['After: Forward restores Suburban','After: Back restores October','After: Back restores Michigan','After: Back restores before reset']){assert.equal(by[name].state,'MI');assert.equal(by[name].settlement,'suburban');assert.equal(by[name].period,'2028-10-01');}
assert.ok(by['Regression: Preferences components'].count.includes('1–5 of 5'));
assert.ok(by['Regression: Preferences components'].summary.includes('261,793.634963 / 577,550.853243'));
assert.ok(by['Regression: Turnout components'].summary.includes('2,245,040'));
assert.ok(by['Regression: Turnout components'].summary.includes('-0.204200 pp'));
const sha=f=>crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');assert.equal(sha('senate_app/preferences-data.json'),sha('kpi_reconciliation_v1/Approved_Source_Records.json'));assert.equal(sha('senate_app/map-data.json'),sha('kpi_reconciliation_v1/Approved_Overview_Metrics.json'));
const out={result:'pass',live_app_observations_compared_to_approved_source:matched,history_regression:'resolved; Back/Forward restore globals and KPIs for settlement/date/state/reset/recovery',both_routes:'pass',data_exports_unchanged:true,notes:'Pre-fix outside-app Back result remains in log as observed failure; no narrow or browser network-error test claimed.'};fs.writeFileSync(__dirname+'/verification-results.json',JSON.stringify(out,null,2));console.log(JSON.stringify(out));

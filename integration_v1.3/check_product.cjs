const assert=require('node:assert/strict'),fs=require('fs');
const C=require('../senate_app/product-context.js'),M=require('../senate_app/preferences-model.js'),T=require('../senate_app/turnout-model.js'),data=JSON.parse(fs.readFileSync('senate_app/preferences-data.json'));
const results=[];
const context={period:'2028-10-01',state:'MI',settlement:'',psort:'undecided',tsort:'magnitude'};
for(const page of ['/','preferences.html','turnout.html','records.html']){const href=C.href(page,context,{inspect:'suburban',returnView:'turnout'});assert.deepEqual(C.read(href.split('?')[1]),context);}
results.push('Global date/state/settlement and namespaced local ranks survive every route serialization');
assert.equal(C.read(C.href('/',{...context,settlement:'unknown'}).split('?')[1]).settlement,'unknown');results.push('Unknown global filter is retained on overview route');
let reconciled=0,maxDiff=0;
for(const state of ['',...data.states.map(s=>s.id)])for(const settlement of ['',...M.known]){
 const opts={state,settlement},cur=M.filter(data.records,{...opts,period:'2028-10-01'}),old=M.filter(data.records,{...opts,period:'2028-09-01'}),d=T.decompose(cur,old);assert(d.valid);
 const sum=d.counties.reduce((s,x)=>s+x.contribution,0),delta=d.current-d.prior,seg=d.segments.reduce((s,x)=>s+x.contribution,0);
 assert(Math.abs(sum-delta)<1e-10);assert(Math.abs(seg-delta)<1e-10);maxDiff=Math.max(maxDiff,Math.abs(sum-delta));reconciled++;
}
const all=T.decompose(M.filter(data.records,{state:'MI',period:'2028-10-01'}),M.filter(data.records,{state:'MI',period:'2028-09-01'}));
const suburban=all.counties.filter(r=>r.segment==='suburban');assert.equal(suburban.length,5);assert(Math.abs(suburban.reduce((s,r)=>s+r.contribution,0)-all.segments.find(r=>r.key==='suburban').contribution)<1e-10);assert.equal(all.eligible,2245040);
assert.equal(T.decompose(data.records.filter(r=>r.snapshot_date==='2028-10-01'),[]).valid,false);
assert.equal(T.decompose([{...data.records[0],eligible_voters:0}], [{...data.records[1],eligible_voters:0}]).valid,false);
const current=M.filter(data.records,{state:'MI',period:'2028-10-01'}),old=M.filter(data.records,{state:'MI',period:'2028-09-01'});
assert.equal(T.decompose(current.slice(1),old).valid,false);assert.equal(T.decompose([{...current[0],eligible_voters:current[0].eligible_voters+1},...current.slice(1)],old).valid,false);
results.push('Exact turnout decomposition reconciles for 20 state/settlement contexts');results.push('Local Suburban subset retains global eligible denominator and original county contributions');results.push('Missing prior, changed coverage, changed electorate, and zero-denominator cases suppress decomposition');
const out={ui_version:'1.3.0',base_semantic_contract:'1.1.0',tested_at:new Date().toISOString(),checks:results,turnout_decompositions:reconciled,max_difference_pp:maxDiff,example:{scope:'MI / October / all settlements',kpis:M.aggregate(current),turnout:all}};
fs.writeFileSync('integration_v1.3/calculation-context-checks.json',JSON.stringify(out,null,2));console.log(JSON.stringify({...out,example:undefined},null,2));

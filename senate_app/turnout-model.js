'use strict';
(function(root){
 const M=typeof module!=='undefined'&&module.exports?require('./preferences-model.js'):root.PreferencesModel;
 function decompose(current,previous){
  if(!previous.length)return {valid:false,reason:'No earlier snapshot. Current values are shown; contributions are N/A.'};
  const a=new Map(current.map(r=>[r.county_id,r])),b=new Map(previous.map(r=>[r.county_id,r]));
  if(a.size!==current.length||b.size!==previous.length||a.size!==b.size||[...a.keys()].some(k=>!b.has(k)))return {valid:false,reason:'County coverage differs between snapshots. An exact contribution breakdown is unavailable.'};
  if(current.some(r=>!Number.isFinite(r.eligible_voters)||!Number.isFinite(r.expected_turnout_pct)||!Number.isFinite(b.get(r.county_id).expected_turnout_pct)||r.eligible_voters!==b.get(r.county_id).eligible_voters))return {valid:false,reason:'Eligible populations or required inputs differ. An exact fixed-population breakdown is unavailable.'};
  const E=current.reduce((s,r)=>s+r.eligible_voters,0);if(!E)return {valid:false,reason:'Eligible-voter denominator is zero. Turnout and contributions are N/A.'};
  const counties=current.map(r=>{const p=b.get(r.county_id);return {id:r.county_id,name:r.county_name,segment:M.segmentKey(r.settlement_type),eligible:r.eligible_voters,weight:r.eligible_voters/E,prior:p.expected_turnout_pct,current:r.expected_turnout_pct,change:r.expected_turnout_pct-p.expected_turnout_pct,contribution:r.eligible_voters/E*(r.expected_turnout_pct-p.expected_turnout_pct),ballot_change:r.eligible_voters*(r.expected_turnout_pct-p.expected_turnout_pct)/100};});
  const segments=[...M.known,'unknown'].map(key=>({key,counties:counties.filter(r=>r.segment===key).length,contribution:counties.filter(r=>r.segment===key).reduce((s,r)=>s+r.contribution,0)}));
  return {valid:true,eligible:E,prior:M.aggregate(previous).expected_turnout.value,current:M.aggregate(current).expected_turnout.value,counties,segments};
 }
 const api={decompose};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.TurnoutModel=api;
})(globalThis);

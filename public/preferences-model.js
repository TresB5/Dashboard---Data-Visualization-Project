'use strict';
(function(root){
 const known=['urban','suburban','rural'],fields={candidate_a_support:['support_a_pct'],undecided_share:['undecided_pct'],expected_turnout:[],polling_margin:['support_a_pct','support_b_pct']};
 const segmentKey=value=>known.includes(value)?value:'unknown';
 const finite=x=>typeof x==='number'&&Number.isFinite(x);
 function aggregate(rows){
  const metrics={};
  for(const [key,extra] of Object.entries(fields)){
   const eligible=rows.filter(r=>['eligible_voters','expected_turnout_pct',...extra].every(f=>finite(r[f])));
   let n=0,d=0;
   for(const r of eligible){const w=r.eligible_voters*r.expected_turnout_pct/100;
    n+=key==='candidate_a_support'?w*r.support_a_pct/100:key==='undecided_share'?w*r.undecided_pct/100:key==='polling_margin'?w*(r.support_a_pct-r.support_b_pct)/100:w;
    d+=key==='expected_turnout'?r.eligible_voters:w;
   }
   metrics[key]={value:d?100*n/d:null,numerator:eligible.length?n:null,denominator:eligible.length?d:null,source_records:eligible.length,excluded_missing_records:rows.length-eligible.length};
  }
  return metrics;
 }
 function filter(records,{period,state,settlement='',inspect=''}){return records.filter(r=>r.snapshot_date===period&&(!state||r.state_id===state)&&(!settlement||segmentKey(r.settlement_type)===settlement)&&(!inspect||segmentKey(r.settlement_type)===inspect));}
 const api={known,segmentKey,aggregate,filter};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.PreferencesModel=api;
})(globalThis);

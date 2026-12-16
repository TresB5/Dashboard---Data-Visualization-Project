'use strict';
(function(root){
 const M=typeof module!=='undefined'&&module.exports?require('./preferences-model.js'):root.PreferencesModel;
 const T=typeof module!=='undefined'&&module.exports?require('./turnout-model.js'):root.TurnoutModel;
 const finite=v=>typeof v==='number'&&Number.isFinite(v),cohort=['MI','NV','PA','WI'];
 const weight=r=>r&&finite(r.eligible_voters)&&finite(r.expected_turnout_pct)?r.eligible_voters*r.expected_turnout_pct/100:null;
 const delta=(a,b)=>finite(a)&&finite(b)?a-b:null;
 const sorts=['county','name','a','undecided','ballots','sample','a_change','prior_turnout','turnout','share','contribution','magnitude'];
 function defaultSort(origin,tsort){return origin==='turnout'?(tsort==='name'?'name:asc':tsort==='change'?'contribution:desc':'magnitude:desc'):'a_change:desc';}
 function sortKey(value,fallback){const [key,dir]=String(value||'').split(':');return sorts.includes(key)&&['asc','desc'].includes(dir)?key+':'+dir:fallback;}
 function query(data,c,local){
  const source=data.records.filter(r=>cohort.includes(r.state_id));
  if(new Set(source.map(r=>r.county_id+'|'+r.snapshot_date)).size!==source.length)throw Error('Duplicate county / snapshot keys. Records cannot be safely paired.');
  const prior=data.dates.includes(c.period)?data.dates.filter(d=>d<c.period).at(-1)||null:null;
  const global=M.filter(source,c),previous=prior?M.filter(source,{...c,period:prior}):[],previousMap=new Map(previous.map(r=>[r.county_id,r]));
  const decomposition=global.length?T.decompose(global,previous):{valid:false,reason:"No current records in the global scope. Turnout and contributions are N/A."},contributions=new Map((decomposition.counties||[]).map(r=>[r.id,r]));
  const globalEligible=M.aggregate(global).expected_turnout.denominator;
  const enriched=global.map(current=>{
   const old=previousMap.get(current.county_id),w=weight(current),a=M.aggregate([current]);
   return {id:current.county_id+'|'+c.period,current,old,segment:M.segmentKey(current.settlement_type),county:current.county_id,name:current.county_name,a:current.support_a_pct,undecided:current.undecided_pct,ballots:w,sample:current.sample_size,a_change:delta(current.support_a_pct,old?.support_a_pct),prior_turnout:old?.expected_turnout_pct??null,turnout:current.expected_turnout_pct,share:finite(globalEligible)&&globalEligible>0?100*current.eligible_voters/globalEligible:null,contribution:contributions.get(current.county_id)?.contribution??null,magnitude:finite(contributions.get(current.county_id)?.contribution)?Math.abs(contributions.get(current.county_id).contribution):null,metrics:a};
  });
  const slice=enriched.filter(r=>!local.inspect||r.segment===local.inspect),needle=(local.query||'').trim().toLocaleLowerCase('en-US');
  const matches=slice.filter(r=>!needle||(r.county+' '+r.name).toLocaleLowerCase('en-US').includes(needle));
  const sorting=sortKey(local.sort,defaultSort(local.origin,c.tsort)),[field,dir]=sorting.split(':');
  matches.sort((a,b)=>{const av=a[field],bv=b[field],aa=typeof av==='string'||finite(av),bb=typeof bv==='string'||finite(bv);if(!aa||!bb)return aa?-1:bb?1:a.county.localeCompare(b.county);const v=typeof av==='string'?av.localeCompare(bv):av-bv;return (dir==='desc'?-v:v)||a.county.localeCompare(b.county);});
  const pages=Math.max(1,Math.ceil(matches.length/25)),page=Math.min(pages,Math.max(1,Math.floor(Number(local.page)||1)));
  const selected=local.selectedCounty?matches.find(r=>r.county===local.selectedCounty):null;
  const entityStatus=!local.selectedCounty?'none':selected?'selected':source.some(r=>r.county_id===local.selectedCounty)?'outside':'unknown';
  return {global,previous,prior,decomposition,globalEligible,slice,matches,visible:matches.slice((page-1)*25,page*25),page,pages,sorting,selected,entityStatus,metrics:M.aggregate(matches.map(r=>r.current)),contribution:decomposition.valid&&matches.length?matches.reduce((s,r)=>s+r.contribution,0):null};
 }
 const api={query,defaultSort,sortKey,weight};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DetailModel=api;
})(globalThis);

'use strict';
(function(root){
 const $=id=>document.getElementById(id),D=DetailModel,M=PreferencesModel;
 const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const finite=x=>typeof x==='number'&&Number.isFinite(x),fmt=(v,d=2)=>finite(v)?v.toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d}):'N/A',pct=v=>finite(v)?fmt(v,2)+'%':'N/A',pp=v=>finite(v)?(v>0?'+':'')+fmt(v,6)+' pp':'N/A';
 const labels={urban:'Urban',suburban:'Suburban',rural:'Rural',unknown:'Unknown / unclassified'};
 let cfg,result,notify;
 const prefix=(c,origin)=>'senate-detail-v1.4|'+JSON.stringify([c.period,c.state,c.settlement,origin])+'|';
 const key=(c,origin,inspect)=>prefix(c,origin)+(inspect||'all');
 function restore(c,origin,inspect){try{return JSON.parse(sessionStorage.getItem(key(c,origin,inspect)))||{};}catch{return {};}}
 function clearSaved(c,origin){try{Object.keys(sessionStorage).filter(k=>k.startsWith(prefix(c,origin))).forEach(k=>sessionStorage.removeItem(k));}catch{}}
 function save(){try{sessionStorage.setItem(key(cfg.context,cfg.origin,cfg.inspect),JSON.stringify({dquery:cfg.query,dsort:cfg.sort,dpage:cfg.page,county:cfg.selectedCounty,dshowb:cfg.showB?'1':''}));}catch{}}
 function head(field,label){const [sort,dir]=result.sorting.split(':'),active=sort===field;return `<th scope="col" aria-sort="${active?(dir==='asc'?'ascending':'descending'):'none'}"><button type="button" data-detail-sort="${field}">${label}${active?(dir==='asc'?' ↑':' ↓'):''}</button></th>`;}
 function init(onChange){
  notify=onChange;
  $('record-search').addEventListener('input',()=>notify({dquery:$('record-search').value,dpage:1},null));
  $('detail-sort').addEventListener('change',()=>notify({dsort:$('detail-sort').value,dpage:1},'detail-sort'));
  $('record-inspect').addEventListener('change',()=>notify({inspect:$('record-inspect').value,selectedCounty:'',dpage:1},'record-inspect'));
  $('show-b').addEventListener('change',()=>notify({showB:$('show-b').checked},'show-b'));
  $('records-content').addEventListener('click',e=>{
   const sort=e.target.closest('[data-detail-sort]'),county=e.target.closest('[data-detail-county]'),action=e.target.closest('[data-detail-action]');
   if(sort){const field=sort.dataset.detailSort,[old,dir]=result.sorting.split(':');notify({dsort:field+':'+(old===field&&dir==='asc'?'desc':old===field?'asc':field==='county'||field==='name'?'asc':'desc'),dpage:1},'record-sort-'+field);}
   if(county)notify({selectedCounty:county.dataset.detailCounty},'entity-heading');
   if(action){const a=action.dataset.detailAction;if(a==='previous'||a==='next')notify({dpage:result.page+(a==='next'?1:-1)},'result-count');
    if(a==='clear')notify({dquery:'',inspect:'',selectedCounty:'',dsort:'',dpage:1},'record-search');
    if(a==='close'){const id=cfg.selectedCounty;notify({selectedCounty:''},'record-'+id);}
    if(a==='export')download();
    if(a==='copy'&&result.selected){navigator.clipboard.writeText(result.selected.county).then(()=>{$('copy-status').textContent='County ID copied.';},()=>{$('copy-status').textContent='Copy unavailable. Select the stable ID above to copy it manually.';});}
   }
  });
  $('entity-panel').addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();const id=cfg.selectedCounty;notify({selectedCounty:''},'record-'+id);}});
 }
 function render(c){
  cfg=c;result=D.query(c.data,c.context,c);cfg.page=result.page;save();
  $('records-title').textContent=(c.origin==='turnout'?'Turnout':'Preferences')+' · county explorer';
  $('inspection-scope').textContent=`Local inspection: ${c.inspect?labels[c.inspect]:'all settlements'} · Search: ${c.query?'“'+c.query+'”':'none'}. Global KPI scope stays fixed.`;
  $('record-search').value=c.query;$('record-inspect').value=c.inspect;$('show-b').checked=c.showB;
  const options=[['county:asc','County ID: A–Z'],['county:desc','County ID: Z–A'],['name:asc','County name: A–Z'],['a_change:desc','A change: highest first'],['a:desc','A support: highest first'],['a:asc','A support: lowest first'],['undecided:desc','Undecided: highest first'],['ballots:desc','Expected ballots: highest first'],['sample:desc','Sample n: highest first'],['contribution:desc','Contribution: highest signed first'],['contribution:asc','Contribution: lowest signed first'],['magnitude:desc','Contribution: largest absolute first'],['turnout:desc','Turnout: highest first']];
  if(!options.some(o=>o[0]===result.sorting))options.push([result.sorting,result.sorting.replace(':',' / ')]);
  $('detail-sort').innerHTML=options.map(([v,label])=>`<option value="${v}" ${v===result.sorting?'selected':''}>${label}</option>`).join('');
  const start=result.matches.length?(result.page-1)*25+1:0,end=Math.min(result.page*25,result.matches.length);
  $('result-count').textContent=`Showing ${start}–${end} of ${result.matches.length} local matches · ${result.slice.length} counties before search · ${result.global.length} global counties`;
  $('records-coverage').textContent=`${result.matches.filter(r=>r.old).length} matched prior records of ${result.matches.length} current county rows. Stable row key: county ID + selected date. One page contains at most 25 rows.`;
  $('record-empty').hidden=!!result.matches.length;
  $('record-empty-message').textContent=!result.global.length?'No county records match the inherited global filters and snapshot. Change the global filters above.':`No county ID or name matches this local selection${c.query?' and search “'+c.query+'”':''}. Global measures above remain unchanged. Clear local selections to recover.`;
  $('record-table-region').hidden=!result.matches.length;
  const turnout=c.origin==='turnout';
  $('record-head').innerHTML='<tr>'+head('county','County / stable ID')+(turnout?head('prior_turnout','Prior turnout (%)')+head('turnout','Current turnout (%)')+head('share','Global E share (%)')+head('contribution','Contribution (pp)'):head('a','A support (%)')+head('a_change','A change (pp)')+head('undecided','Undecided (%)')+head('ballots','Expected ballots')+head('sample','Sample n'))+(c.showB?'<th scope="col">B support (%)</th>':'')+'</tr>';
  $('record-head').querySelectorAll('[data-detail-sort]').forEach(b=>b.id='record-sort-'+b.dataset.detailSort);
  $('record-body').innerHTML=result.visible.map(r=>`<tr data-row-id="${esc(r.id)}" data-county="${esc(r.county)}" ${r.county===c.selectedCounty?'class="record-selected"':''}><th scope="row"><button id="record-${esc(r.county)}" type="button" data-detail-county="${esc(r.county)}" aria-pressed="${r.county===c.selectedCounty}">${esc(r.current.county_name)}<small>${esc(r.county)} · ${labels[r.segment]}</small></button></th>${turnout?`<td>${pct(r.prior_turnout)}</td><td>${pct(r.turnout)}</td><td>${pct(r.share)}</td><td>${pp(r.contribution)}</td>`:`<td>${pct(r.a)}</td><td>${pp(r.a_change)}</td><td>${pct(r.undecided)}</td><td>${fmt(r.ballots)}</td><td>${fmt(r.sample,0)}</td>`}${c.showB?`<td>${pct(r.current.support_b_pct)}</td>`:''}</tr>`).join('');
  $('page-label').textContent=`Page ${result.page} of ${result.pages}`;$('records-previous').disabled=result.page===1;$('records-next').disabled=result.page===result.pages;$('export-records').disabled=!result.matches.length;
  const a=result.metrics.candidate_a_support,u=result.metrics.undecided_share,t=result.metrics.expected_turnout;
  $('matching-summary').textContent=turnout?`Matching records contribution: ${pp(result.contribution)} · Global eligible denominator: ${fmt(result.globalEligible,0)}. ${result.decomposition.valid?'Local selection never changes these contribution weights.':result.decomposition.reason}`:`Matching records A support: ${pct(a.value)} = ${fmt(a.numerator,6)} / ${fmt(a.denominator,6)} × 100. Undecided: ${pct(u.value)}; turnout: ${pct(t.value)}. Summaries use all ${result.matches.length} matches, not just this page. A-eligible counties: ${a.source_records}; excluded: ${a.excluded_missing_records}.`;
  renderEntity();return result;
 }
 function renderEntity(){
  const panel=$('entity-panel');panel.hidden=false;
  if(result.entityStatus!=='selected'){
   const message=result.entityStatus==='unknown'?`Unknown county ID “${cfg.selectedCounty}”. No record exists in the approved export.`:result.entityStatus==='outside'?`County “${cfg.selectedCounty}” is outside this selection. The global/local filters have not been widened.`:!result.matches.length?'No county can be selected with these filters. Clear local selections or change the global filters.':'Select a county name to inspect its stable ID, original snapshots and KPI components.';
   panel.innerHTML=`<h3 id="entity-heading" tabindex="-1">${result.entityStatus==='none'?'County entity':'Record unavailable'}</h3><p>${esc(message)}</p>${cfg.selectedCounty?'<button type="button" data-detail-action="close">Dismiss selection</button>':''}`;return;
  }
  const r=result.selected,a=r.metrics.candidate_a_support,u=r.metrics.undecided_share,t=r.metrics.expected_turnout,turnout=cfg.origin==='turnout';
  const entry=(label,value)=>`<dt>${esc(label)}</dt><dd>${esc(value)}</dd>`;
  const pair=(label,field,formatter=pct)=>entry(label,formatter(r.old?.[field])+' → '+formatter(r.current[field]));
  const eligibility=Object.entries({A:a,U:u,Turnout:t}).map(([label,m])=>label+': '+(m.excluded_missing_records?'excluded — missing required input':'eligible')).join(' · ');
  panel.innerHTML=`<div class="entity-top"><div><span class="eyebrow">Selected entity</span><h3 id="entity-heading" tabindex="-1">${esc(r.current.county_name)}</h3></div><button type="button" data-detail-action="close" aria-label="Close entity panel">×</button></div><p class="entity-id">${esc(r.county)}</p><p>${esc(r.current.state_name)} · ${labels[r.segment]} · Fully synthetic county</p><button type="button" data-detail-action="copy">Copy county ID</button><span id="copy-status" role="status"></span><p>${esc(eligibility)}</p><h4>${turnout?'Contribution to global turnout change':'Preference calculation components'}</h4><dl>${entry('Current source key',r.id)}${entry('Prior source key',r.old?r.county+'|'+r.old.snapshot_date:'N/A — no prior record')}${entry('Eligible voters E',fmt(r.current.eligible_voters,0))}${pair('Turnout: prior → current','expected_turnout_pct')}${entry('County turnout change',pp(r.old&&finite(r.turnout)&&finite(r.prior_turnout)?r.turnout-r.prior_turnout:null))}${entry('Expected ballots w',fmt(r.ballots,6))}${entry('Expected ballots: prior',fmt(D.weight(r.old),6))}${turnout?entry('Global eligible denominator',fmt(result.globalEligible,0))+entry('Global electorate share',pct(r.share))+entry('Contribution to global change',pp(r.contribution))+entry('Expected ballot change',fmt(r.old&&finite(r.ballots)&&finite(D.weight(r.old))?r.ballots-D.weight(r.old):null,6)):''}${pair('A support: prior → current','support_a_pct')}${pair('B support: prior → current','support_b_pct')}${pair('Undecided: prior → current','undecided_pct')}${entry('A numerator',fmt(a.numerator,6))}${entry('A denominator',fmt(a.denominator,6))}${entry('Undecided numerator',fmt(u.numerator,6))}${entry('Undecided denominator',fmt(u.denominator,6))}${pair('Sample n: prior → current','sample_size',v=>fmt(v,0))}${pair('Design effect: prior → current','design_effect',v=>fmt(v,2))}</dl><details><summary>Calculation and provenance</summary><p>w = E × turnout / 100. A numerator = w × A% / 100; undecided numerator = w × U% / 100. Turnout contribution = E / global E × county turnout change in pp. ${esc(result.decomposition.valid?'Current/prior county panel and electorate match.':result.decomposition.reason)}</p><p>Sample n is context, not an electorate weight. Missing required inputs exclude the county from both components of that KPI. These snapshots do not track individual voters or establish causes.</p><p>Approved synthetic export ${esc(cfg.data.exported_at)} · Semantic contract ${esc(cfg.data.contract_version)}. County IDs are fictional, not FIPS.</p></details>`;
 }
 function download(){
  const columns=['county_id','county_name','state_id','settlement_type','snapshot_date','prior_date','eligible_voters','expected_turnout_pct','support_a_pct','support_b_pct','undecided_pct','sample_size','design_effect','expected_ballots','prior_turnout_pct','prior_support_a_pct','prior_support_b_pct','prior_undecided_pct','prior_sample_size','prior_design_effect','prior_expected_ballots','a_numerator','undecided_numerator','global_electorate_share_pct','turnout_contribution_pp','global_eligible','global_period','global_state','global_settlement','local_inspect','local_search','contract_version','exported_at','synthetic'];
  const csv=x=>'"'+String(x??'').replace(/"/g,'""')+'"';
  const lines=result.matches.map(r=>[r.county,r.name,r.current.state_id,r.segment,r.current.snapshot_date,r.old?.snapshot_date,r.current.eligible_voters,r.turnout,r.a,r.current.support_b_pct,r.undecided,r.sample,r.current.design_effect,r.ballots,r.prior_turnout,r.old?.support_a_pct,r.old?.support_b_pct,r.old?.undecided_pct,r.old?.sample_size,r.old?.design_effect,D.weight(r.old),r.metrics.candidate_a_support.numerator,r.metrics.undecided_share.numerator,r.share,r.contribution,result.globalEligible,cfg.context.period,cfg.context.state,cfg.context.settlement,cfg.inspect,cfg.query,cfg.data.contract_version,cfg.data.exported_at,true]);
  const blob=new Blob([[columns,...lines].map(r=>r.map(csv).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='senate-county-records-'+cfg.context.period+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 root.RecordExplorer={init,render,restore,clearSaved};
})(globalThis);

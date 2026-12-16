'use strict';
const $=id=>document.getElementById(id),M=PreferencesModel,mode=document.body.dataset.view,recordsMode=mode==='records',turnoutMode=mode==='turnout';
const labels={urban:'Urban',suburban:'Suburban',rural:'Rural',unknown:'Unknown / unclassified'},definitions={candidate_a_support:['Candidate A support','Expected A preferences / expected ballots'],undecided_share:['Undecided share','Expected undecided / expected ballots'],expected_turnout:['Expected turnout','Expected ballots / eligible voters']};
let data,state='',period='2028-10-01',settlement='',inspect='',sort='a_delta',tsort='magnitude',origin='preferences',selectedCounty='',busy=false,dquery='',dsort='',dpage=1,showB=false;
const finite=x=>typeof x==='number'&&Number.isFinite(x),esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),pct=x=>finite(x)?x.toFixed(1)+'%':'N/A',num=x=>finite(x)?Math.round(x).toLocaleString('en-US'):'N/A',precise=x=>finite(x)?x.toLocaleString('en-US',{maximumFractionDigits:4}):'N/A',pp=x=>finite(x)?(Math.abs(x)<.005?'0.00':(x>0?'+':'')+x.toFixed(2))+' pp':'N/A';
const dateLabel=d=>d?new Date(d+'T12:00:00Z').toLocaleDateString('en-US',{timeZone:'UTC',month:'short',day:'numeric',year:'numeric'}):'No prior snapshot';
const prior=()=>data.dates.includes(period)?data.dates.filter(d=>d<period).at(-1)||null:null;
const rows=(date=period,slice='')=>M.filter(data.records,{period:date,state,settlement,inspect:slice});
const diff=(a,b)=>finite(a)&&finite(b)?a-b:null;
function context(){return {period,state,settlement,psort:sort,tsort};}
function params(){return ProductContext.params(context());}
function link(page,{slice='',county='',anchor=''}={}){const destOrigin=turnoutMode?'turnout':recordsMode?origin:'preferences',saved=page==='records.html'&&typeof RecordExplorer!=='undefined'?RecordExplorer.restore(context(),destOrigin,slice):{};return ProductContext.href(page,context(),{...saved,inspect:slice,county:county||saved.county||'',returnView:page==='records.html'?destOrigin:''})+(anchor?'#'+anchor:'');}
function updateURL(){const p=params();if((recordsMode||turnoutMode)&&inspect)p.set('inspect',inspect);if(recordsMode){p.set('returnView',origin);if(selectedCounty)p.set('county',selectedCounty);if(dquery)p.set('dquery',dquery);if(dsort)p.set('dsort',dsort);if(dpage>1)p.set('dpage',String(dpage));if(showB)p.set('dshowb','1');}history.replaceState(null,'',location.pathname+'?'+p.toString()+location.hash);}
function sync(){$('state').value=state;$('period').value=period;$('settlement').value=settlement;$('sort').value=sort;$('turnout-sort').value=tsort;$('inspect-filter').value=inspect;}
function name(){return data.states.find(s=>s.id===state)?.name||(recordsMode?'All four qualifying states':'Choose a state');}
function header(){
 $('scope').hidden=false;$('scope').textContent=`Global filters: ${name()} · ${dateLabel(period)} · ${settlement?labels[settlement]:'All settlement types'} · ${prior()?'vs '+dateLabel(prior()):data.dates.includes(period)?'No prior snapshot':'Selected snapshot unavailable'}`;
 const mapHref=ProductContext.href('/',context()),diagnostic=recordsMode?origin:turnoutMode?'turnout':'preferences';
 const back=recordsMode?link(diagnostic+'.html',{slice:diagnostic==='turnout'?inspect:'',anchor:diagnostic==='turnout'&&selectedCounty?'county-'+selectedCounty:diagnostic==='preferences'&&inspect?'segment-'+inspect:''}):mapHref;
 $('overview-nav').href=mapHref;$('preferences-nav').href=link('preferences.html');$('turnout-nav').href=link('turnout.html',{slice:turnoutMode?inspect:''});
 $('preferences-nav').removeAttribute('aria-current');$('turnout-nav').removeAttribute('aria-current');$(diagnostic==='turnout'?'turnout-nav':'preferences-nav').setAttribute('aria-current','page');
 $('back-link').href=back;$('back-link').textContent=recordsMode?'← Back to '+(origin==='turnout'?'Turnout drivers':'Preferences'):'← Back to overview';
 $('crumb-overview').href=mapHref;$('crumb-diagnostic').href=recordsMode?back:link(diagnostic+'.html',{slice:turnoutMode?inspect:''});$('crumb-diagnostic').textContent=name()+' / '+(diagnostic==='turnout'?'Turnout drivers':'Preferences');$('crumb-record').hidden=!recordsMode;
 $('clear-inspect').href=link('records.html');$('clear-inspect').hidden=true;
 $('page-title').textContent=recordsMode?'County records':turnoutMode?'What accounts for turnout change?':'Where did preferences shift?';
 $('page-subtitle').textContent=recordsMode?'Global measures stay fixed. Inspect the locally selected county records below.':turnoutMode?'Account for turnout change using fixed eligible-population weights, then inspect the contributing counties.':'Compare weighted support and undecided shares across settlement groups.';
 $('freshness').textContent='Static model export '+new Date(data.exported_at).toLocaleString('en-US',{timeZone:'America/New_York',month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'});
}
function renderKpis(total,old){
 $('kpis').innerHTML=Object.entries(definitions).map(([key,[title,definition]])=>{
 const m=total[key],p=old[key];return `<article class="kpi" data-kpi="${key}"><h2 class="kpi-label">${title}</h2><div class="kpi-value">${pct(m.value)}</div><p class="delta"><strong>${pp(diff(m.value,p.value))}</strong> ${prior()?'vs '+dateLabel(prior()):'· no prior snapshot'}</p><div class="previous">${prior()?dateLabel(prior())+': '+pct(p.value):'First available snapshot; no earlier comparison'}</div><details class="metric-help"><summary>Metric definition</summary><p>${definition}. Rates use summed components across eligible counties; preference weights are eligible voters × expected turnout / 100. Missing required inputs are excluded from both components; zero denominators show N/A. Excluded rows: ${m.excluded_missing_records}. This is the same measure as the map overview.</p></details></article>`;
 }).join('');
}
function chart(k,title,groups){
 const numbers=groups.flatMap(g=>[g.current[k].value,g.old[k].value]).filter(finite),lo=numbers.length?Math.max(0,Math.floor((Math.min(...numbers)-1)/5)*5):0,hi=numbers.length?Math.min(100,Math.max(lo+5,Math.ceil((Math.max(...numbers)+1)/5)*5)):100;
 const position=v=>100*(v-lo)/(hi-lo);
 return `<section class="preference-chart" aria-label="${title}"><h2>${title}</h2><p class="chart-question">${k==='candidate_a_support'?'Which settlements show the largest support shifts?':'Where did the undecided share change?'} Select a name for county records.</p><div class="snapshot-legend">${prior()?`<span><i class="key-dot"></i>${dateLabel(prior())}</span>`:''}<span><i class="key-dot current"></i>${dateLabel(period)}</span></div>${groups.map((g,i)=>{
 const c=g.current[k].value,p=g.old[k].value,xc=finite(c)?position(c):null,xp=finite(p)?position(p):null;
 return `<div class="dumbbell-row" data-group="${g.key}"><div><a href="${link('records.html',{slice:g.key})}" ${k==='candidate_a_support'?`id="segment-${g.key}"`:''}>${labels[g.key]}</a><span class="rank-label">${i+1} · ${g.current[k].source_records} counties</span></div><div class="plot-track" aria-hidden="true">${xc!==null&&xp!==null?`<span class="plot-line" style="left:${Math.min(xc,xp)}%;width:${Math.abs(xc-xp)}%"></span>`:''}${xp!==null?`<span class="plot-point" style="left:${xp}%"></span>`:''}${xc!==null?`<span class="plot-point current" style="left:${xc}%"></span>`:''}</div><div class="row-values"><strong>${pct(c)}</strong><span>${pp(diff(c,p))}</span><br><small>${prior()?'Prior '+pct(p):'No prior snapshot'}</small></div></div>`;
 }).join('')}<div class="plot-axis" aria-hidden="true"><span>${lo}%</span><span>${(lo+hi)/2}%</span><span>${hi}%</span></div><p class="chart-scale-note">Axis: ${lo}–${hi}%. Each chart has its own labeled scale. Values and changes are rounded independently.</p></section>`;
}
function renderPreferences(){
 const currentRows=rows(),oldRows=rows(prior()),total=M.aggregate(currentRows),old=M.aggregate(oldRows);
 const keys=settlement?[settlement]:[...M.known,'unknown'];
 const groups=keys.map(key=>({key,current:M.aggregate(currentRows.filter(r=>M.segmentKey(r.settlement_type)===key)),old:M.aggregate(oldRows.filter(r=>M.segmentKey(r.settlement_type)===key))}));
 const filled=groups.filter(g=>g.current.candidate_a_support.source_records||g.old.candidate_a_support.source_records);
 filled.sort((a,b)=>{
  if(sort==='name')return labels[a.key].localeCompare(labels[b.key]);
  const av=sort==='undecided'?a.current.undecided_share.value:diff(a.current.candidate_a_support.value,a.old.candidate_a_support.value),bv=sort==='undecided'?b.current.undecided_share.value:diff(b.current.candidate_a_support.value,b.old.candidate_a_support.value);
  return (finite(av)&&finite(bv)?bv-av:finite(av)?-1:finite(bv)?1:0)||labels[a.key].localeCompare(labels[b.key]);
 });
 const unknownCount=currentRows.filter(r=>M.segmentKey(r.settlement_type)==='unknown').length;
 $('coverage-note').textContent=`${currentRows.length} current county summaries${prior()?' / '+oldRows.length+' prior':''} · ${num(total.expected_turnout.denominator)} eligible voters · ${num(total.candidate_a_support.denominator)} expected ballots · Unknown / unclassified: ${unknownCount} current records. ${prior()?'Point-in-time comparison with the same selected filters.':'No earlier source snapshot; comparison changes are N/A.'}`;
 $('charts').innerHTML=chart('candidate_a_support','Candidate A support (%)',filled)+chart('undecided_share','Undecided share (%)',filled);
 const display=[...filled,...groups.filter(g=>!filled.includes(g))];
 function contextRow(g,isTotal=false){const a=g.current.candidate_a_support,u=g.current.undecided_share,t=g.current.expected_turnout,p=g.old.candidate_a_support,valid=a.source_records>0,share=finite(a.denominator)&&total.candidate_a_support.denominator?100*a.denominator/total.candidate_a_support.denominator:null;
 return `<tr ${isTotal?'data-total="true"':''}><th scope="row">${isTotal?'Selected scope':valid?`<a href="${link('records.html',{slice:g.key})}">${labels[g.key]} →</a>`:`<span aria-disabled="true">${labels[g.key]}</span>`}<small>${a.source_records} current${prior()?' / '+p.source_records+' prior':''} counties${!valid?' · no records':''}</small></th><td>${num(a.numerator)}</td><td>${num(u.numerator)}</td><td>${num(a.denominator)}${prior()?`<small>Prior ${num(p.denominator)}</small>`:''}</td><td>${pct(share)}</td><td>${num(t.denominator)}</td></tr>`;
 }
 $('segment-table').innerHTML=display.map(g=>contextRow(g)).join('');$('segment-total').innerHTML=contextRow({current:total,old},true);
}
function renderRecords(){
 const result=RecordExplorer.render({data,context:context(),inspect,query:dquery,sort:dsort,page:dpage,showB,origin,selectedCounty});
 if(dpage!==result.page){dpage=result.page;updateURL();}
}
function renderTurnout(){
 const current=rows(),previous=rows(prior()),d=TurnoutModel.decompose(current,previous),tot=M.aggregate(current).expected_turnout;
 $('turnout-summary').textContent=`${dateLabel(prior())}: ${pct(d.prior??M.aggregate(previous).expected_turnout.value)} → ${dateLabel(period)}: ${pct(tot.value)} · ${pp(d.valid?d.current-d.prior:null)} · ${num(tot.denominator)} eligible voters in the global scope.`;
 $('turnout-local-summary').textContent=`Local inspection: ${inspect?labels[inspect]:'all settlements'} · county rank: ${tsort==='magnitude'?'absolute contribution':tsort==='change'?'signed contribution':'name'}. Global denominator remains ${num(tot.denominator)} eligible voters.`;
 if(!d.valid){$('turnout-waterfall').innerHTML=`<p class="selected-empty">${esc(d.reason)}</p>`;$('turnout-segments').replaceChildren();$('county-contributions').innerHTML='<p>No comparable county contribution estimates. No zero changes have been substituted.</p>';return;}
 const nonempty=d.segments.filter(g=>g.counties),steps=[{label:'Prior',start:null,end:d.prior}];let running=d.prior;
 for(const g of nonempty){steps.push({label:labels[g.key],start:running,end:running+g.contribution,key:g.key,change:g.contribution});running+=g.contribution;}steps.push({label:'Current',start:null,end:d.current});
 const values=steps.flatMap(g=>[g.start,g.end]).filter(finite),lo=Math.floor((Math.min(...values)-.15)*2)/2,hi=Math.ceil((Math.max(...values)+.15)*2)/2,y=v=>190-140*(v-lo)/(hi-lo),slot=760/steps.length;
 $('turnout-waterfall').innerHTML=`<svg class="waterfall-svg" viewBox="0 0 900 255" aria-hidden="true">${[lo,(lo+hi)/2,hi].map(v=>`<line x1="65" x2="880" y1="${y(v)}" y2="${y(v)}" stroke="#d4deea"/><text x="5" y="${y(v)+5}">${v.toFixed(2)}%</text>`).join('')}${steps.map((g,i)=>{const x=90+i*slot,base=g.start??lo,top=Math.max(base,g.end),bottom=Math.min(base,g.end);return `<rect x="${x}" y="${y(top)}" width="${slot*.62}" height="${Math.max(2,y(bottom)-y(top))}" fill="${g.start===null?'#142c4b':g.change>=0?'#205bb5':'#7d8796'}"/><text x="${x}" y="${y(top)-12}">${g.start===null?pct(g.end):pp(g.change)}</text><text x="${x}" y="220">${esc(g.label)}</text>${i<steps.length-1?`<line x1="${x+slot*.62}" x2="${x+slot}" y1="${y(g.end)}" y2="${y(g.end)}" stroke="#53677d"/>`:''}`;}).join('')}<text x="65" y="248">Turnout %; axis starts at ${lo.toFixed(2)}%. Steps are contributions in pp.</text></svg><p class="waterfall-mobile-note">${pct(d.prior)} prior turnout → ${pct(d.current)} current turnout. Settlement contribution steps are listed below.</p>`;
 $('turnout-segments').innerHTML=d.segments.map(g=>`<button type="button" data-inspect="${g.key}" ${!g.counties?'disabled':''} aria-pressed="${inspect===g.key}"><strong>${labels[g.key]}</strong><span>${g.counties?pp(g.contribution):'N/A · no records'}</span><small>${g.counties} counties · local inspection</small></button>`).join('');
 let counties=d.counties.filter(r=>!inspect||r.segment===inspect);counties.sort((a,b)=>tsort==='name'?a.name.localeCompare(b.name):tsort==='change'?b.contribution-a.contribution:Math.abs(b.contribution)-Math.abs(a.contribution));
 const max=Math.max(...d.counties.map(r=>Math.abs(r.contribution)),.00001);
 $('county-contributions').innerHTML=counties.length?counties.map(r=>`<div class="contribution-row"><a id="county-${esc(r.id)}" href="${link('records.html',{slice:inspect,county:r.id})}">${esc(r.name)}<small>${labels[r.segment]} · ${(100*r.weight).toFixed(1)}% of global eligible voters</small></a><div class="contribution-track" aria-hidden="true"><span style="left:${r.contribution>=0?50:50-45*Math.abs(r.contribution)/max}%;width:${45*Math.abs(r.contribution)/max}%;background:${r.contribution>=0?'#205bb5':'#7d8796'}"></span></div><div><strong>${pp(r.contribution)}</strong><small>${pct(r.prior)} → ${pct(r.current)}</small></div></div>`).join(''):'<p>No county records in this local inspection slice. Clear the local selection; global measures are unchanged.</p>';
}
function render(){
 sync();updateURL();header();['preferences-content','records-content','turnout-content','empty','choose-state','kpis','global-kpi-note'].forEach(id=>$(id).hidden=true);
 if(!state&&!recordsMode){$('choose-state').hidden=false;return;}
 const globalRows=rows();if(!globalRows.length)$('kpis').replaceChildren();if(globalRows.length){renderKpis(M.aggregate(globalRows),M.aggregate(rows(prior())));$('kpis').hidden=false;$('global-kpi-note').hidden=false;}
 if(recordsMode){$('records-content').hidden=false;renderRecords();$('announce').textContent='County explorer ready. Global filters preserved.';return;}
 const available=rows();
 if(!available.length){$('empty').hidden=false;$('empty-message').textContent=`No records match ${name()} · ${dateLabel(period)} · global ${settlement?labels[settlement]:'All settlement types'}${recordsMode&&inspect?' · local inspection '+labels[inspect]:''}.`;$('charts').replaceChildren();$('segment-table').replaceChildren();$('county-records').replaceChildren();if(!globalRows.length)$('kpis').replaceChildren();return;}
 if(recordsMode){$('records-content').hidden=false;renderRecords();}else if(turnoutMode){$('turnout-content').hidden=false;renderTurnout();}else{$('preferences-content').hidden=false;renderPreferences();}
 $('announce').textContent=`${name()}, ${dateLabel(period)}, global ${settlement?labels[settlement]:'all settlement types'}. ${recordsMode?'County records':turnoutMode?'Turnout drivers':'Preferences comparison'} ready.`;
}
const localControlIds=['reset-local','turnout-sort','inspect-filter','record-search','record-inspect','detail-sort','show-b'];
function lockLocal(locked){localControlIds.forEach(id=>{if($(id))$(id).disabled=locked;});}
function readRoute(){
 const p=new URLSearchParams(location.search),c=ProductContext.read(location.search);({state,period,settlement}=c);sort=c.psort;tsort=c.tsort;inspect=Object.hasOwn(labels,p.get('inspect'))?p.get('inspect'):'';origin=p.get('returnView')==='turnout'?'turnout':'preferences';selectedCounty=p.get('county')||'';dquery=p.get('dquery')||'';dsort=p.get('dsort')||'';dpage=Math.max(1,Math.floor(Number(p.get('dpage'))||1));showB=p.get('dshowb')==='1';
 if(!data)$('state').innerHTML='<option value="">'+(recordsMode?'All four qualifying states':'Choose a state')+'</option>'+(state?'<option value="'+esc(state)+'">'+esc(state)+'</option>':'');
 sync();
 const diagnostic=recordsMode?origin:turnoutMode?'turnout':'preferences',back=recordsMode?link(diagnostic+'.html',{slice:diagnostic==='turnout'?inspect:'',anchor:diagnostic==='turnout'&&selectedCounty?'county-'+selectedCounty:diagnostic==='preferences'&&inspect?'segment-'+inspect:''}):ProductContext.href('/',context());
 $('overview-nav').href=ProductContext.href('/',context());$('preferences-nav').href=link('preferences.html');$('turnout-nav').href=link('turnout.html',{slice:turnoutMode?inspect:''});$('back-link').href=back;$('crumb-overview').href=ProductContext.href('/',context());$('crumb-diagnostic').href=back;
 document.querySelectorAll('[data-context-pending]').forEach(el=>{el.removeAttribute('inert');el.removeAttribute('data-context-pending');});
}
async function load(){
 if(busy)return;busy=true;lockLocal(true);readRoute();const retryFocus=document.activeElement===$('retry');$('error').hidden=true;$('loading').hidden=false;if(recordsMode)$('records-content').setAttribute('aria-busy','true');['preferences-content','records-content','turnout-content','empty','choose-state','scope','kpis','global-kpi-note'].forEach(id=>$(id).hidden=true);['state','period','settlement','sort','reset','retry'].forEach(id=>$(id).disabled=true);
 try{
  const response=await fetch('preferences-data.json',{cache:'no-store'});if(!response.ok)throw Error('Request failed');data=await response.json();
  if(data.contract_version!=='1.1.0'||!data.synthetic||!Array.isArray(data.records)||data.dates.length!==2)throw Error('Unapproved export');
  if(new Set(data.records.map(r=>r.county_id+'|'+r.snapshot_date)).size!==data.records.length)throw Error('Duplicate record keys');
  $('state').innerHTML='<option value="">'+(recordsMode?'All four qualifying states':'Choose a state')+'</option>'+data.states.map(s=>`<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('');
  $('sort-field').hidden=recordsMode||turnoutMode;$('turnout-local').hidden=!turnoutMode;['state','period','settlement','sort','reset'].forEach(id=>$(id).disabled=false);$('loading').hidden=true;lockLocal(false);if(recordsMode)$('records-content').setAttribute('aria-busy','false');render();
  if(location.hash.startsWith('#segment-')||location.hash.startsWith('#county-'))document.getElementById(location.hash.slice(1))?.focus();else if(retryFocus)$('period').focus();
 }catch(e){$('loading').hidden=true;$('error').hidden=false;if(recordsMode)$('records-content').setAttribute('aria-busy','false');}finally{busy=false;$('retry').disabled=false;}
}
function clearHash(){history.replaceState(null,'',location.pathname+location.search);}
for(const id of ['state','period','settlement'])$(id).addEventListener('change',()=>{state=$('state').value;period=$('period').value;settlement=$('settlement').value;inspect='';selectedCounty='';dquery='';dsort='';dpage=1;clearHash();render();});
$('sort').addEventListener('change',()=>{sort=$('sort').value;render();});
$('turnout-sort').addEventListener('change',()=>{tsort=$('turnout-sort').value;render();});
$('inspect-filter').addEventListener('change',()=>{inspect=$('inspect-filter').value;selectedCounty='';render();});
$('turnout-segments').addEventListener('click',e=>{const b=e.target.closest('[data-inspect]');if(b){inspect=b.dataset.inspect;render();$('inspect-filter').focus({preventScroll:true});}});
$('reset').addEventListener('click',()=>location.assign(ProductContext.href('/',ProductContext.defaults())));
$('reset-local').addEventListener('click',()=>{if(busy||!data||!$('error').hidden)return;if(recordsMode)RecordExplorer.clearSaved(context(),origin);inspect='';selectedCounty='';dquery='';dsort='';dpage=1;showB=false;if(turnoutMode)tsort='magnitude';else if(!recordsMode)sort='a_delta';clearHash();render();$('reset-local').focus();});
$('recover').addEventListener('click',()=>{period='2028-10-01';settlement='';inspect='';selectedCounty='';dquery='';dsort='';dpage=1;clearHash();render();$('period').focus();});
if(recordsMode)RecordExplorer.init((patch,focus)=>{
 const searchEdit=Object.hasOwn(patch,'dquery')&&Object.keys(patch).every(k=>k==='dquery'||k==='dpage');
 if(!searchEdit)history.pushState(null,'',location.href);
 if(Object.hasOwn(patch,'dquery'))dquery=patch.dquery;
 if(Object.hasOwn(patch,'dsort'))dsort=patch.dsort;
 if(Object.hasOwn(patch,'dpage'))dpage=patch.dpage;
 if(Object.hasOwn(patch,'inspect'))inspect=patch.inspect;
 if(Object.hasOwn(patch,'selectedCounty'))selectedCounty=patch.selectedCounty;
 if(Object.hasOwn(patch,'showB'))showB=patch.showB;
 clearHash();render();
 if(focus){let target=$(focus);if(!target&&focus.startsWith('record-sort-'))target=$('detail-sort');if(!target&&focus.startsWith('record-'))target=$('result-count');target?.focus({preventScroll:focus!=='entity-heading'});}
});
window.addEventListener('popstate',load);
window.addEventListener('pageshow',e=>{if(e.persisted&&data&&!busy){const focusId=document.activeElement?.id;render();if(focusId)$(focusId)?.focus({preventScroll:true});}});
$('retry').addEventListener('click',load);load();

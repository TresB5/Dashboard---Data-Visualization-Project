from pathlib import Path
p=Path('senate_app/preferences.js');s=p.read_text()
s=s.replace("recordsMode=document.body.dataset.view==='records';","mode=document.body.dataset.view,recordsMode=mode==='records',turnoutMode=mode==='turnout';")
s=s.replace("sort='a_delta',busy=false;","sort='a_delta',tsort='magnitude',origin='preferences',selectedCounty='',busy=false;")
a=s.index('function params()');b=s.index('function sync()',a)
s=s[:a]+'''function context(){return {period,state,settlement,psort:sort,tsort};}
function params(){return ProductContext.params(context());}
function link(page,{slice='',county='',anchor=''}={}){return ProductContext.href(page,context(),{inspect:slice,county,returnView:page==='records.html'?(turnoutMode?'turnout':recordsMode?origin:'preferences'):''})+(anchor?'#'+anchor:'');}
function updateURL(){const p=params();if((recordsMode||turnoutMode)&&inspect)p.set('inspect',inspect);if(recordsMode){p.set('returnView',origin);if(selectedCounty)p.set('county',selectedCounty);}history.replaceState(null,'',location.pathname+'?'+p.toString()+location.hash);}
''' +s[b:]
s=s.replace("$('sort').value=sort;}","$('sort').value=sort;$('turnout-sort').value=tsort;$('inspect-filter').value=inspect;}")
a=s.index('function header()');b=s.index('function renderKpis',a)
s=s[:a]+'''function header(){
 $('scope').hidden=false;$('scope').textContent=`Global filters: ${name()} · ${dateLabel(period)} · ${settlement?labels[settlement]:'All settlement types'} · ${prior()?'vs '+dateLabel(prior()):data.dates.includes(period)?'No prior snapshot':'Selected snapshot unavailable'}`;
 const mapHref=ProductContext.href('/',context()),diagnostic=recordsMode?origin:turnoutMode?'turnout':'preferences';
 const back=recordsMode?link(diagnostic+'.html',{slice:diagnostic==='turnout'?inspect:'',anchor:diagnostic==='turnout'&&selectedCounty?'county-'+selectedCounty:diagnostic==='preferences'&&inspect?'segment-'+inspect:''}):mapHref;
 $('overview-nav').href=mapHref;$('preferences-nav').href=link('preferences.html');$('turnout-nav').href=link('turnout.html',{slice:turnoutMode?inspect:''});
 $('preferences-nav').removeAttribute('aria-current');$('turnout-nav').removeAttribute('aria-current');$(diagnostic==='turnout'?'turnout-nav':'preferences-nav').setAttribute('aria-current','page');
 $('back-link').href=back;$('back-link').textContent=recordsMode?'← Back to '+(origin==='turnout'?'Turnout drivers':'Preferences'):'← Back to overview';
 $('crumb-overview').href=mapHref;$('crumb-diagnostic').href=recordsMode?back:link(diagnostic+'.html',{slice:turnoutMode?inspect:''});$('crumb-diagnostic').textContent=name()+' / '+(diagnostic==='turnout'?'Turnout drivers':'Preferences');$('crumb-record').hidden=!recordsMode;
 $('clear-inspect').href=link('records.html');$('clear-inspect').hidden=!inspect&&!selectedCounty;
 $('page-title').textContent=recordsMode?'County records':turnoutMode?'What accounts for turnout change?':'Where did preferences shift?';
 $('page-subtitle').textContent=recordsMode?'Global measures stay fixed. Inspect the locally selected county records below.':turnoutMode?'Account for turnout change using fixed eligible-population weights, then inspect the contributing counties.':'Compare weighted support and undecided shares across settlement groups.';
 $('freshness').textContent='Static model export '+new Date(data.exported_at).toLocaleString('en-US',{timeZone:'America/New_York',month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'});
}
''' +s[b:]
s=s.replace('old=M.aggregate(oldRows);renderKpis(total,old);','old=M.aggregate(oldRows);')
s=s.replace("chosen=new URLSearchParams(location.search).get('county');","chosen=selectedCounty;")
s=s.replace('Inspection slice: ${inspect?', 'Local inspection slice: ${inspect?')
a=s.index('function render(){');b=s.index('async function load()',a)
s=s[:a]+'''function renderTurnout(){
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
 if(!state){$('choose-state').hidden=false;return;}
 const globalRows=rows();if(globalRows.length){renderKpis(M.aggregate(globalRows),M.aggregate(rows(prior())));$('kpis').hidden=false;$('global-kpi-note').hidden=false;}
 const available=rows(period,recordsMode?inspect:'');
 if(!available.length){$('empty').hidden=false;$('empty-message').textContent=`No records match ${name()} · ${dateLabel(period)} · global ${settlement?labels[settlement]:'All settlement types'}${recordsMode&&inspect?' · local inspection '+labels[inspect]:''}.`;$('charts').replaceChildren();$('segment-table').replaceChildren();$('county-records').replaceChildren();if(!globalRows.length)$('kpis').replaceChildren();return;}
 if(recordsMode){$('records-content').hidden=false;renderRecords();}else if(turnoutMode){$('turnout-content').hidden=false;renderTurnout();}else{$('preferences-content').hidden=false;renderPreferences();}
 $('announce').textContent=`${name()}, ${dateLabel(period)}, global ${settlement?labels[settlement]:'all settlement types'}. ${recordsMode?'County records':turnoutMode?'Turnout drivers':'Preferences comparison'} ready.`;
}
''' +s[b:]
s=s.replace("['preferences-content','records-content','empty','choose-state','scope']", "['preferences-content','records-content','turnout-content','empty','choose-state','scope','kpis','global-kpi-note']")
a=s.index('  const p=new URLSearchParams(location.search);state=');b=s.index("  if(location.hash",a)
s=s[:a]+'''  const p=new URLSearchParams(location.search),c=ProductContext.read(location.search);({state,period,settlement}=c);sort=c.psort;tsort=c.tsort;inspect=Object.hasOwn(labels,p.get('inspect'))?p.get('inspect'):'';origin=p.get('returnView')==='turnout'?'turnout':'preferences';selectedCounty=p.get('county')||'';
  $('sort-field').hidden=recordsMode||turnoutMode;$('turnout-local').hidden=!turnoutMode;['state','period','settlement','sort','reset'].forEach(id=>$(id).disabled=false);$('loading').hidden=true;render();
''' +s[b:]
s=s.replace("if(location.hash.startsWith('#segment-'))", "if(location.hash.startsWith('#segment-')||location.hash.startsWith('#county-'))")
a=s.index("for(const id of ['state','period','settlement','sort'])");s=s[:a]+'''function clearHash(){history.replaceState(null,'',location.pathname+location.search);}
for(const id of ['state','period','settlement'])$(id).addEventListener('change',()=>{state=$('state').value;period=$('period').value;settlement=$('settlement').value;inspect='';selectedCounty='';clearHash();render();});
$('sort').addEventListener('change',()=>{sort=$('sort').value;render();});
$('turnout-sort').addEventListener('change',()=>{tsort=$('turnout-sort').value;render();});
$('inspect-filter').addEventListener('change',()=>{inspect=$('inspect-filter').value;selectedCounty='';render();});
$('turnout-segments').addEventListener('click',e=>{const b=e.target.closest('[data-inspect]');if(b){inspect=b.dataset.inspect;render();$('inspect-filter').focus({preventScroll:true});}});
$('reset').addEventListener('click',()=>location.assign(ProductContext.href('/',ProductContext.defaults())));
$('reset-local').addEventListener('click',()=>{inspect='';selectedCounty='';if(turnoutMode)tsort='magnitude';else if(!recordsMode)sort='a_delta';clearHash();render();$('reset-local').focus();});
$('recover').addEventListener('click',()=>{period='2028-10-01';settlement='';inspect='';selectedCounty='';clearHash();render();$('period').focus();});
$('county-records').addEventListener('toggle',e=>{const d=e.target;if(!d.matches('.county-record'))return;if(d.open)selectedCounty=d.dataset.county;else if(selectedCounty===d.dataset.county)selectedCounty='';updateURL();},true);
$('retry').addEventListener('click',load);load();
'''
p.write_text(s)
# Overview context serialization and entry links.
p=Path('senate_app/map.js');s=p.read_text()
s=s.replace("let data,shapes,state='',segment='',period='2028-10-01',dates=[],busy=false;", "let data,shapes,state='',segment='',period='2028-10-01',dates=[],busy=false;\nlet productContext=ProductContext.read(location.search);")
s=s.replace("function reset(){state='';segment='';period=data.current_date;", "function reset(){productContext=ProductContext.defaults();state='';segment='';period=data.current_date;")
a=s.index('function persistFilters()');b=s.index('function render()',a)
s=s[:a]+'''function persistFilters(){productContext={...productContext,state,settlement:segment,period};const p=ProductContext.params(productContext);history.replaceState(null,'',location.pathname+'?'+p.toString());}
''' +s[b:]
s=s.replace("['urban','suburban','rural'].includes(params.get('settlement'))", "['urban','suburban','rural','unknown'].includes(params.get('settlement'))")
a=s.index(' const diagnosticParams=new URLSearchParams');b=s.index(' persistFilters();',a)
s=s[:a]+''' productContext={...productContext,state,settlement:segment,period};
 document.querySelectorAll('[data-preferences-link]').forEach(a=>a.href=ProductContext.href('preferences.html',productContext));
 document.querySelectorAll('[data-turnout-link]').forEach(a=>a.href=ProductContext.href('turnout.html',productContext));
 const currentNav=document.querySelector('.topnav [aria-current="page"]');if(currentNav)currentNav.href=ProductContext.href('/',productContext);
 $('breadcrumb-state').textContent=label;
''' +s[b:]
s=s.replace('<p class="detail-footnote">Fictional polling.', '<a class="details-link" data-turnout-link href="turnout.html">Investigate turnout drivers →</a><p class="detail-footnote">Fictional polling.')
s=s.replace('. The dataset contains only the two listed snapshots.', '. Choose an available snapshot or another settlement type.')
p.write_text(s)
for name in ['index.html','map.html','red-blue.html']:
 p=Path('senate_app')/name;s=p.read_text().replace('<script src="map.js?v=1.2.0"', '<script src="product-context.js?v=1.3.0" defer></script><script src="map.js?v=1.3.0"')
 s=s.replace('<a data-preferences-link href="preferences.html">Preferences</a>','<a data-preferences-link href="preferences.html">Preferences</a><a data-turnout-link href="turnout.html">Turnout drivers</a>')
 s=s.replace('<main id="main">','<main id="main"><nav class="breadcrumb" aria-label="Breadcrumb">Overview / <span id="breadcrumb-state">All qualifying states</span></nav>')
 s=s.replace('<section class="filters" aria-label="Overview filters">','<p class="filter-scope-label">GLOBAL FILTERS · apply to every view</p><section class="filters" aria-label="Global filters">')
 s=s.replace('Reset selection</button>','Reset global filters</button>').replace('<option value="rural">Rural</option>','<option value="rural">Rural</option><option value="unknown">Unknown / unclassified</option>')
 s=s.replace('map.css?v=1.1.2','map.css?v=1.3.0');p.write_text(s)

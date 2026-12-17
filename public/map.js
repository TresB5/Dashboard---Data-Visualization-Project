'use strict';
const $=id=>document.getElementById(id),NS='http://www.w3.org/2000/svg';
const ids=['candidate_a_support','undecided_share','expected_turnout'];
const defs={candidate_a_support:{title:'Candidate A support',text:'Candidate A share of all preferences, including undecided. County shares are weighted by expected ballots (eligible voters × turnout). Not a win probability.'},undecided_share:{title:'Undecided share',text:'Undecided share of all preferences, weighted by expected county ballots. It does not measure persuadability.'},expected_turnout:{title:'Expected turnout',text:'Expected ballots divided by synthetic eligible voters. County rates are weighted by eligible population, not sample size.'}};
let data,shapes,state='',segment='',period='2028-10-01',dates=[],busy=false;
let productContext=ProductContext.read(location.search);
const nameById={},emptyMetric={value:null,numerator:null,denominator:null,source_records:0,excluded_missing_records:0};
const pct=n=>n===null||!Number.isFinite(n)?'N/A':n.toFixed(1)+'%';
const pp=n=>n===null||!Number.isFinite(n)?'N/A':(Math.abs(n)<.05?'0.0':(n>0?'+':'')+n.toFixed(1))+' pp';
const delta=(a,b)=>a===null||b===null?null:a-b;
const number=n=>n===null?'N/A':Math.round(n).toLocaleString('en-US');
function dateLabel(date){return date?new Date(date+'T12:00:00Z').toLocaleDateString('en-US',{timeZone:'UTC',month:'long',day:'numeric',year:'numeric'}):'No snapshot selected';}
function shortDate(date){return date?new Date(date+'T12:00:00Z').toLocaleDateString('en-US',{timeZone:'UTC',month:'short',day:'numeric'}):'No prior snapshot';}
function previous(){return dates.includes(period)?dates.filter(d=>d<period).at(-1)||null:null;}
function metric(id,date=period,st=state){if(!date)return emptyMetric;return data.metrics.find(m=>m.kpi===id&&m.snapshot_date===date&&(m.state_id||'')===st&&(m.settlement_type||'')===segment)||emptyMetric;}
const margin=(st,date=period)=>metric('polling_margin',date,st).value;
const inScope=id=>!state||state===id;
function lead(m){return m===null?'No comparable estimate':Math.abs(m)<.000001?'Even polling':(m>0?'Candidate A':'Candidate B')+' +'+Math.abs(m).toFixed(1)+' pp';}
function movement(m){return m===null?'No prior snapshot':Math.abs(m)<.000001?'No margin change':Math.abs(m).toFixed(2)+' pp toward '+(m>0?'Candidate A':'Candidate B');}
function tint(m){if(m===null)return '#e4e8ed';const t=Math.min(Math.abs(m)/5,1),start=[238,241,246],end=m>=0?[32,91,181]:[183,53,66];return '#'+start.map((s,i)=>Math.round(s+(end[i]-s)*t).toString(16).padStart(2,'0')).join('');}
const ink=m=>m<0?'#a22c39':'#1e57a9';
function make(tag,attrs){const el=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);return el;}
function pushFilterChange(next){
 const current={...productContext,state,settlement:segment,period},wanted={...current,...next};
 if(ProductContext.params(current).toString()!==ProductContext.params(wanted).toString())history.pushState(null,'',location.href);
}
function choose(id,focusTarget=null){
 pushFilterChange({state:id});state=id;$('state').value=state;render();
 if(focusTarget==='shape')$('state-map').querySelector(`path[data-state="${id}"]`)?.focus({preventScroll:true});
 if(focusTarget==='shortcut')$('state-shortcuts').querySelector(`button[data-select="${id}"]`)?.focus({preventScroll:true});
}
function reset(){pushFilterChange(ProductContext.defaults());productContext=ProductContext.defaults();state='';segment='';period=data.current_date;syncControls();render();$('period').focus();}
function syncControls(){$('state').value=state;$('settlement').value=segment;$('period').value=period;}
function stateDescription(id){if(!inScope(id))return nameById[id]+'. Outside current selection; activate to switch to this state.';const m=margin(id);return `${nameById[id]}. ${dateLabel(period)}. ${lead(m)}. ${movement(delta(m,margin(id,previous())))}. Activate to select this state.`;}
function renderMap(){
 const svg=$('state-map');svg.replaceChildren();
 svg.setAttribute('aria-label',`${dateLabel(period)} map for ${state?nameById[state]:'all four qualifying states'}, ${segment||'all settlement types'}. Colors use exactly the same filters as the KPI cards. Other qualifying states are gray navigation outlines.`);
 const byName=Object.fromEntries(data.states.map(s=>[s.name,s.id]));
 for(const shape of shapes.states){
  const id=byName[shape.name],active=id&&inScope(id),m=active?margin(id):null;
  const path=make('path',{d:shape.path,fill:active?tint(m):'#e4e8ed',class:'map-state'+(id?' qualifying':'')+(id&&!active?' filtered-out':'')+(id===state&&id?' selected':''),'data-state':id||'','data-in-scope':String(Boolean(active)),'aria-label':id?stateDescription(id):shape.name+'; outside this synthetic dataset'});
  if(id){path.setAttribute('role','button');path.setAttribute('tabindex','0');path.setAttribute('aria-pressed',String(state===id));path.addEventListener('click',()=>choose(id,'shape'));path.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();choose(id,'shape');}});path.addEventListener('pointerenter',e=>showTooltip(e,id));path.addEventListener('pointermove',e=>showTooltip(e,id));path.addEventListener('pointerleave',()=>$('map-tooltip').hidden=true);path.addEventListener('focus',()=>{$('announcement').textContent=stateDescription(id);});}
  const title=make('title',{});title.textContent=id?stateDescription(id):shape.name+' — outside dataset';path.append(title);svg.append(path);
 }
 const offsets={MI:[35,-45],WI:[-18,-55],PA:[35,-12],NV:[-5,-5]};
 for(const s of data.states){
  const shape=shapes.states.find(g=>g.name===s.name),[cx,cy]=shape.centroid,[dx,dy]=offsets[s.id];
  svg.append(make('line',{x1:cx,y1:cy,x2:cx+dx,y2:cy+dy+4,class:'map-callout'}));
  const text=make('text',{x:cx+dx,y:cy+dy,class:'map-label','text-anchor':'middle'});text.textContent=s.id;svg.append(text);
  if(inScope(s.id)){const m=margin(s.id),value=make('text',{x:cx+dx,y:cy+dy+17,class:'map-label label-margin','text-anchor':'middle'});value.textContent=m===null?'N/A':(m>=0?'A +':'B +')+Math.abs(m).toFixed(1)+' pp';svg.append(value);}
 }
 $('state-shortcuts').innerHTML=data.states.map(s=>{
  if(!inScope(s.id))return `<button type="button" data-select="${s.id}" aria-pressed="false" style="--state-color:#a9b7c7"><strong>${s.name}</strong><span>Switch selection</span></button>`;
  const m=margin(s.id);return `<button type="button" data-select="${s.id}" aria-pressed="${state===s.id}" style="--state-color:${ink(m)}"><strong>${s.name}</strong><span>${lead(m).replace('Candidate ','')}</span><span>${movement(delta(m,margin(s.id,previous()))).replace('Candidate ','')}</span></button>`;
 }).join('');
 $('map-scope').textContent=(state?nameById[state]:'All qualifying states')+' · '+(segment||'all settlements');
 $('map-period-caption').textContent=`Color shows ${shortDate(period)}’s A−B margin.`;
 $('map-tooltip').hidden=true;
}
function showTooltip(e,id){
 const tip=$('map-tooltip');
 tip.innerHTML=inScope(id)?`<strong>${nameById[id]}</strong>${dateLabel(period)}<br>${lead(margin(id))}<br>${movement(delta(margin(id),margin(id,previous())))}`:`<strong>${nameById[id]}</strong>Outside current selection.<br>Click to switch the state filter.`;
 tip.hidden=false;const r=$('state-map').parentElement.getBoundingClientRect();tip.style.left=Math.max(0,Math.min(e.clientX-r.left+13,r.width-245))+'px';tip.style.top=Math.max(0,Math.min(e.clientY-r.top+13,r.height-100))+'px';
}
function renderDetail(){
 const prior=previous(),m=metric('polling_margin'),old=metric('polling_margin',prior),shift=delta(m.value,old.value),a=metric('candidate_a_support'),u=metric('undecided_share'),t=metric('expected_turnout'),b=a.value===null||u.value===null?null:100-a.value-u.value,panel=$('state-detail');
 panel.style.setProperty('--detail-color',state?ink(m.value):'#142e50');
 panel.innerHTML=`<div class="eyebrow">${state?'Selected state':'Selected cohort'}</div><h2>${state?nameById[state]:'All four states'}</h2><div class="detail-lead">${lead(m.value)}</div><p class="detail-explain">${dateLabel(period)} · ${segment||'all settlement types'}. ${state?'A polling lead is not a forecast.':'Pooled estimates are descriptive, not one election result. Select a state shape to focus.'}</p><div class="shift-box" style="--shift-color:${ink(shift)}"><strong>${movement(shift)}</strong><p>${prior?`${shortDate(prior)} margin: ${lead(old.value)}. Change uses the same filters and county panel.`:'September 1 is the first available snapshot. No earlier period exists; change is N/A, not zero.'}</p></div><div class="eyebrow">${shortDate(period)} preferences</div><div class="support-bar" role="img" aria-label="Candidate A ${pct(a.value)}, undecided ${pct(u.value)}, Candidate B ${pct(b)}">${a.value===null?'':`<span style="width:${a.value}%;background:#205bb5"></span><span style="width:${u.value}%;background:#c9d1dd"></span><span style="width:${b}%;background:#b73542"></span>`}</div><div class="support-legend"><div><span><i class="swatch a"></i>Candidate A</span><strong>${pct(a.value)}</strong></div><div><span><i class="swatch" style="background:#c9d1dd"></i>Undecided</span><strong>${pct(u.value)}</strong></div><div><span><i class="swatch b"></i>Candidate B</span><strong>${pct(b)}</strong></div></div><hr class="detail-separator"><div class="detail-stats"><div>Expected turnout<strong>${pct(t.value)}</strong></div><div>County summaries<strong>${a.source_records}</strong></div><div>Expected ballots<strong>${number(a.denominator)}</strong></div><div>Eligible voters<strong>${number(t.denominator)}</strong></div></div><details class="metric-help"><summary>How the map is calculated</summary><p>Weighted A support minus weighted B support, including undecided in the denominator. Filters match the headline KPIs. Gray means outside the current selection or dataset, not an even race. Color strength is capped at 5 pp; displayed values are uncapped. B = 100 − A − undecided. Displayed shares and changes are rounded separately.</p></details><a class="details-link" data-preferences-link href="preferences.html">${state?'Investigate preferences →':'Choose a state to investigate →'}</a><a class="details-link" data-turnout-link href="turnout.html">Investigate turnout drivers →</a><p class="detail-footnote">Fictional polling. Small changes may be within the model’s illustrative uncertainty; no significance claim is implied.</p>`;
}
const explanationCache = new Map();

async function requestMetricExplanation(selection) {
  const response = await fetch('/api/explain-metric', {
    method:'POST',
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify(selection),
  });
  if (!response.ok) throw Error('Metric request failed');
  return response.json();
}


function attachMetricExplanations() {
  for (const details of $('kpis').querySelectorAll('[data-explain]')) {
    const id = details.closest('[data-kpi]').dataset.kpi;
    const status = details.querySelector('[role="status"]');
    const retry = details.querySelector('button');
    if (retry === null) continue;

    const selection = { metric:id, period, state, settlement:segment };
    const cacheKey = JSON.stringify([data.exported_at, selection]);
    let pending = false;

    async function explain() {
      if (pending || !details.open || !details.isConnected) return;
      if (explanationCache.has(cacheKey)) {
        status.textContent = explanationCache.get(cacheKey);
        return;
      }

      pending = true;
      retry.disabled = true;
      status.textContent = 'Generating explanation…';
      try {
        const { explanation } = await requestMetricExplanation(selection);
        if (typeof explanation !== 'string' || !explanation.trim()) throw Error('Missing explanation');
        explanationCache.set(cacheKey, explanation);
        if (details.isConnected) {
          status.textContent = explanation;
          if (document.activeElement === retry) details.querySelector('summary').focus();
          retry.hidden = true;
        }
      } catch {
        if (details.isConnected) {
          status.textContent = 'The AI explanation is temporarily unavailable.';
          retry.hidden = false;
        }
      } finally {
        pending = false;
        retry.disabled = false;
      }
    }

    details.addEventListener('toggle', explain);
    retry.addEventListener('click', explain);
    const questionForm = details.querySelector('[data-metric-question]');
    const questionInput = questionForm.elements.question;
    const ask = questionForm.querySelector('button');
    const answer = questionForm.querySelector('[role="status"]');
    questionForm.addEventListener('submit', async event => {
      event.preventDefault();
      const question = questionInput.value.trim();
      if (!question || ask.disabled || !details.isConnected) return;

      ask.disabled = true;
      answer.textContent = 'Finding an answer…';
      try {
        const result = await requestMetricExplanation({ ...selection, question });
        if (typeof result.answer !== 'string' || !result.answer.trim()) throw Error('Missing answer');
        if (details.isConnected) answer.textContent = result.answer;
      } catch {
        if (details.isConnected) answer.textContent = 'The answer is temporarily unavailable. Try asking again.';
      } finally {
        ask.disabled = false;
      }
    });

  }
}

function attachSelectionAssessments() {
  for (const form of $('kpis').querySelectorAll('[data-assessment]')) {
    const selection = { metric: form.closest('[data-kpi]').dataset.kpi, period, state, settlement: segment };
    const submit = form.querySelector('button');
    const status = form.querySelector('[role="status"]');
    const error = form.querySelector('[role="alert"]');
    const output = form.querySelector('dl');
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (submit.disabled) return;
      submit.disabled = true;
      output.hidden = true;
      error.textContent = '';
      status.textContent = 'Assessing selection…';
      try {
        const response = await fetch('/api/assess-selection', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ruleId: form.elements.ruleId.value, selection }),
        });
        const assessment = await response.json();
        if (!response.ok) {
          error.textContent = assessment.error || 'The assessment is unavailable.';
          return;
        }
        for (const field of ['ruleId', 'result', 'evidence']) {
          output.querySelector('[data-field="' + field + '"]').textContent = assessment[field];
        }
        output.hidden = false;
      } catch {
        error.textContent = 'The assessment is unavailable.';
      } finally {
        status.textContent = '';
        submit.disabled = false;
      }
    });
  }
}

function renderKpis(){
 const prior=previous();$('kpis').innerHTML=ids.map(id=>{
  const c=metric(id),p=metric(id,prior),d=defs[id];
  const scope = (state ? nameById[state] : 'All qualifying states') + ' · ' + (segment === 'unknown' ? 'Unknown / unclassified' : segment || 'All settlement types');
  const change = delta(c.value,p.value);
  const comparison = change === null ? (prior ? 'Comparison unavailable.' : 'First available snapshot.') : `${pp(change)} vs ${shortDate(prior)} (${pct(p.value)}).`;
  const snapshot = `${dateLabel(period)} · ${scope} · ${pct(c.value)}. ${comparison}`;
  return `<article class="kpi" data-kpi="${id}"><h2 class="kpi-label">${d.title}</h2><div class="kpi-value">${c.value===null?'N/A':c.value.toFixed(1)+'<span>%</span>'}</div><div class="delta"><strong>${prior?pp(delta(c.value,p.value)):'N/A'}</strong> ${prior?'vs '+shortDate(prior):'· no prior snapshot'}</div><div class="previous">${prior?shortDate(prior)+': '+pct(p.value):'First available snapshot; no earlier comparison'}</div><details class="metric-help" data-explain><summary>Ask and explain with AI</summary><p>${d.text} Missing inputs are excluded from both calculation components. Current excluded rows: ${c.excluded_missing_records}. Zero denominators show N/A. Contract v1.1.0; calculations use senate_v1_kpis.</p><section class="metric-explanation" aria-label="AI explanation"><strong>AI explanation</strong>${Number.isFinite(c.value)?`<p>${snapshot}</p><p role="status"></p><button type="button" hidden>Try again</button><form class="metric-question" data-metric-question><label for="question-${id}">Ask about ${d.title.toLowerCase()}</label><div class="metric-question-row"><input id="question-${id}" name="question" type="text" maxlength="280" required autocomplete="off" placeholder="Type your question"><button type="submit">Ask</button></div><p role="status"></p></form>`:'<p role="status">An explanation is unavailable for this selection.</p>'}</section></details><details class="metric-help"><summary>Assess selection</summary><form class="metric-question" data-assessment><label for="assessment-rule-${id}">Rule for ${d.title.toLowerCase()}</label><div class="metric-question-row"><select id="assessment-rule-${id}" name="ruleId"><option value="R1">R1 · Check completeness</option><option value="R2">R2 · Find the first missing field</option></select><button type="submit">Assess</button></div><p role="status"></p><p role="alert"></p><dl hidden><dt>Rule</dt><dd data-field="ruleId"></dd><dt>Result</dt><dd data-field="result"></dd><dt>Evidence</dt><dd data-field="evidence"></dd></dl></form></details></article>`;
 }).join('');
 attachMetricExplanations();
 attachSelectionAssessments();
}
function persistFilters(){productContext={...productContext,state,settlement:segment,period};const p=ProductContext.params(productContext);history.replaceState(null,'',location.pathname+'?'+p.toString());document.dispatchEvent(new CustomEvent('dashboard:snapshot',{detail:period}));}
function render(){
 const label=state?nameById[state]:'All four qualifying states',prior=previous(),current=metric('candidate_a_support'),hasRecords=current.source_records>0;
 $('selected-period').textContent=dateLabel(period);$('comparison-period').textContent=prior?'Compared with '+dateLabel(prior):hasRecords?'No earlier comparable snapshot':'Selected snapshot unavailable';
 $('active-summary').hidden=false;
 $('scope').textContent='Active filters: '+dateLabel(period)+' · '+label+' · '+(segment==='unknown'?'Unknown / unclassified':segment||'All settlement types')+' · '+(prior?'vs '+dateLabel(prior):hasRecords?'No prior snapshot':'No data for selected snapshot');
 $('coverage').textContent=hasRecords?current.source_records+' county summaries'+(prior?' in each snapshot':''):'0 matching county summaries';
 $('content').hidden=!hasRecords;$('empty-state').hidden=hasRecords;
 if(!hasRecords){
  $('empty-message').textContent='No records match '+dateLabel(period)+' · '+label+' · '+(segment==='unknown'?'Unknown / unclassified':segment||'All settlement types')+'. Choose an available snapshot or another settlement type.';
  $('kpis').replaceChildren();$('state-map').replaceChildren();$('state-detail').replaceChildren();$('state-shortcuts').replaceChildren();$('map-tooltip').hidden=true;
  $('announcement').textContent='No matching records. Choose an available snapshot or reset all filters.';
 }else{
  renderKpis();renderMap();renderDetail();
  $('period-basis').textContent=prior?`Comparable snapshots: ${dateLabel(period)} versus ${dateLabel(prior)}, with the same state and settlement filters and fixed October qualifying cohort. These are point-in-time estimates, not monthly totals or month-to-date periods. Both source snapshots cover all 112 fictional counties; no partial-month scaling is applied.`:`First available snapshot: ${dateLabel(period)}. These are point-in-time estimates, not monthly totals. No earlier source snapshot exists, so prior values and changes are N/A. The fixed October cohort is retained for consistent coverage.`;
  $('announcement').textContent=dateLabel(period)+', '+label+', '+(segment||'all settlements')+'. Cards, map and detail panel share this scope.';
 }
 productContext={...productContext,state,settlement:segment,period};
 document.querySelectorAll('[data-preferences-link]').forEach(a=>a.href=ProductContext.href('preferences.html',productContext));
 document.querySelectorAll('[data-turnout-link]').forEach(a=>a.href=ProductContext.href('turnout.html',productContext));
 const currentNav=document.querySelector('.topnav [aria-current="page"]');if(currentNav)currentNav.href=ProductContext.href('/',productContext);
 $('breadcrumb-state').textContent=label;
 persistFilters();
}
async function load(){
 if(busy)return;busy=true;
 const retryHadFocus=document.activeElement===$('retry');
 ['state','settlement','period','reset','retry'].forEach(id=>$(id).disabled=true);
 $('content').setAttribute('aria-busy','true');
 $('content').hidden=true;$('empty-state').hidden=true;$('active-summary').hidden=true;
 $('selected-period').textContent='Loading approved snapshots…';$('comparison-period').textContent='Comparison available after loading';
 $('loading').hidden=false;$('error').hidden=true;
 try{
  const results=await Promise.all(['map-data.json','map-shapes.json'].map(async url=>{const r=await fetch(url,{cache:'no-store'});if(!r.ok)throw Error('Load failed');return r.json();}));[data,shapes]=results;
  if(data.contract_version!=='1.1.0'||data.metrics.length!==160||shapes.states.length!==49)throw Error('Model or geography mismatch');
  dates=Array.from(new Set(data.metrics.map(m=>m.snapshot_date))).sort();
  for(const s of data.states){if(!shapes.states.some(g=>g.name===s.name))throw Error('Missing state geometry');nameById[s.id]=s.name;}
  $('state').innerHTML='<option value="">All qualifying states</option>'+data.states.map(s=>`<option value="${s.id}">${s.name}</option>`).join('');
  const params=new URLSearchParams(location.search);state=data.states.some(s=>s.id===params.get('state'))?params.get('state'):'';segment=['urban','suburban','rural','unknown'].includes(params.get('settlement'))?params.get('settlement'):'';const requested=params.get('period');period=requested&&/^\d{4}-\d{2}-\d{2}$/.test(requested)&&Number.isFinite(Date.parse(requested+'T12:00:00Z'))?requested:data.current_date;
  syncControls();['state','settlement','period','reset'].forEach(id=>$(id).disabled=false);$('loading').hidden=true;
  const time=new Date(data.exported_at).toLocaleString('en-US',{timeZone:'America/New_York',month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'});$('freshness').textContent='Model exported '+time;$('export-time').textContent=time;render();if(retryHadFocus)$('period').focus();
 }catch(e){$('selected-period').textContent='Data unavailable';$('comparison-period').textContent='Retry to load snapshots and comparisons';$('content').hidden=true;$('empty-state').hidden=true;$('active-summary').hidden=true;$('loading').hidden=true;$('error').hidden=false;}finally{busy=false;$('content').setAttribute('aria-busy','false');$('retry').disabled=false;}
}
$('state').addEventListener('change',e=>choose(e.target.value));
$('settlement').addEventListener('change',e=>{pushFilterChange({settlement:e.target.value});segment=e.target.value;render();});
$('period').addEventListener('change',e=>{pushFilterChange({period:e.target.value});period=e.target.value;render();});
$('reset').addEventListener('click',reset);$('empty-reset').addEventListener('click',reset);
$('empty-state').addEventListener('click',e=>{const b=e.target.closest('[data-date]');if(b){pushFilterChange({period:b.dataset.date});period=b.dataset.date;syncControls();render();$('period').focus();}});
$('state-shortcuts').addEventListener('click',e=>{const b=e.target.closest('[data-select]');if(b)choose(b.dataset.select,'shortcut');});
window.addEventListener('popstate',()=>{
 if(busy||!data)return;
 productContext=ProductContext.read(location.search);state=productContext.state;segment=productContext.settlement;period=productContext.period;
 syncControls();render();
});
$('retry').addEventListener('click',load);load();

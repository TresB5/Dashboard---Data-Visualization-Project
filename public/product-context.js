'use strict';
(function(root){
 const stateKeys=['MI','NV','PA','WI'],segments=['urban','suburban','rural','unknown'];
 function read(search){const p=new URLSearchParams(search);return {period:/^\d{4}-\d{2}-\d{2}$/.test(p.get('period')||'')?p.get('period'):'2028-10-01',state:stateKeys.includes(p.get('state'))?p.get('state'):'',settlement:segments.includes(p.get('settlement'))?p.get('settlement'):'',psort:['a_delta','undecided','name'].includes(p.get('psort')||p.get('sort'))?(p.get('psort')||p.get('sort')):'a_delta',tsort:['magnitude','change','name'].includes(p.get('tsort'))?p.get('tsort'):'magnitude'};}
 function params(c){const p=new URLSearchParams({period:c.period,psort:c.psort||'a_delta',tsort:c.tsort||'magnitude'});if(c.state)p.set('state',c.state);if(c.settlement)p.set('settlement',c.settlement);return p;}
 function href(page,c,local={}){const p=params(c);for(const [k,v] of Object.entries(local))if(v)p.set(k,v);return page+'?'+p.toString();}
 const api={read,params,href,defaults:()=>({period:'2028-10-01',state:'',settlement:'',psort:'a_delta',tsort:'magnitude'})};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ProductContext=api;
})(globalThis);

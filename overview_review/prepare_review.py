from pathlib import Path
p=Path('senate_app')
for name in ['map.js','map.css']:
 (p/('before-'+name)).write_text((p/name).read_text())
html=(p/'index.html').read_text()
(p/'before.html').write_text(html.replace('href="map.css"','href="before-map.css"').replace('src="map.js"','src="before-map.js"'))
(p/'review-fixture.html').write_text(html.replace('<script src="map.js"','<script src="review-transport.js"></script><script src="map.js"'))
(p/'review-transport.js').write_text('''// Isolated QA fixture only. Production index.html never loads this script.
const realFetch=window.fetch.bind(window),qa=new URLSearchParams(location.search).get('mode');
let attempts=0;
window.fetch=async (...args)=>{
 const request=String(args[0]);
 if(!['map-data.json','map-shapes.json'].includes(request))return realFetch(...args);
 attempts++;
 if(qa==='error'&&attempts<=2)throw Error('Simulated offline request');
 if(qa==='loading'&&attempts<=2)await new Promise(resolve=>setTimeout(resolve,15000));
 return realFetch(...args);
};
''')
(p/'review.html').write_text('''<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Overview review fixtures</title><style>body{font:16px system-ui;margin:20px;background:#edf1f6;color:#142c4b}a{display:inline-block;padding:10px}iframe{display:block;background:white;border:2px solid #142c4b;height:850px;margin-top:12px;max-width:100%}</style><h1>Overview review</h1><p>Isolated fixtures: exact app scripts, controlled request behavior. Model contract 1.1.0 is unchanged.</p><nav><a href="?version=before&width=390">Before · 390px</a><a href="?width=390">Current · 390px</a><a href="?width=320">Current · 320px</a><a href="?width=768">Current · 768px</a><a href="?mode=loading&width=390">Simulated loading</a><a href="?mode=error&width=390">Simulated request failure</a></nav><p id="fixture-label"></p><iframe id="review-frame" title="Overview under review"></iframe><script>const p=new URLSearchParams(location.search),width=['320','390','768'].includes(p.get('width'))?p.get('width'):'390',mode=['loading','error'].includes(p.get('mode'))?p.get('mode'):'',before=p.get('version')==='before';document.querySelector('#fixture-label').textContent=(before?'Before':'Current')+' / '+width+' CSS pixels / '+(mode||'normal requests');const frame=document.querySelector('iframe');frame.style.width=width+'px';frame.src=before?'before.html':mode?'review-fixture.html?mode='+mode:'index.html';</script></html>''')

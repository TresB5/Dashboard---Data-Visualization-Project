// Isolated QA fixture only. Production index.html never loads this script.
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

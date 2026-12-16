const fs=require('fs');const d3=require('./vendor/d3.min.js');const topojson=require('./vendor/topojson-client.min.js');
const topology=JSON.parse(fs.readFileSync('senate_app/states-10m.json'));
const features=topojson.feature(topology,topology.objects.states).features.filter(f=>!['Alaska','Hawaii','Puerto Rico'].includes(f.properties.name));
const projection=d3.geoAlbersUsa().fitExtent([[16,16],[984,584]],{type:'FeatureCollection',features});const path=d3.geoPath(projection).digits(1);
const result={width:1000,height:600,source:'US Atlas 3.0.1 states-10m; U.S. Census state boundaries',source_url:'https://cdn.jsdelivr.net/npm/us-atlas@3.0.1/states-10m.json',projection:'d3.geoAlbersUsa',scope:'contiguous United States and District of Columbia',states:features.map(f=>({name:f.properties.name,path:path(f),centroid:path.centroid(f).map(n=>Math.round(n*10)/10)})).filter(s=>s.path)};
fs.writeFileSync('senate_app/map-shapes.json',JSON.stringify(result));console.log(result.states.length+' published state outlines; '+fs.statSync('senate_app/map-shapes.json').size+' bytes');

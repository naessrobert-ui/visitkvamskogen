import assert from 'node:assert/strict';
import fs from 'node:fs';
import {summarizeSnow, latestObservation,cm,snowPlaces,newestCamera} from '../src/lib/snowOverview.js';
const grid=JSON.parse(fs.readFileSync(new URL('../public/assets/snokart/grid.json', import.meta.url)));
const map=fs.readFileSync(new URL('../public/assets/snokart/kart.js', import.meta.url),'utf8');
const places=JSON.parse(map.match(/const places=(\[.*?\]);/)[1]);
for(const [name,x,y] of snowPlaces) assert(places.some(p=>p.name===name&&p.x===x&&p.y===y),name);
const now=Date.parse(grid.retrieved)+3600000;
const fresh=summarizeSnow(grid,null,now);
assert.equal(fresh.current,true);
assert.equal(fresh.rows.length,snowPlaces.length);
assert(fresh.obs);
const old=summarizeSnow(grid,null,now+72*3600000);
assert.equal(old.current,false);assert.equal(old.obs,null);assert.equal(old.nextSnow,null);assert.equal(old.lastSnow,null);assert.equal(old.high,null);assert.equal(old.rows.length,snowPlaces.length);
const utc=new Date(now-1000).toISOString();
const api={frost_id:'SN50310',malt_cm:0,malt_tid:utc,moh:500};
assert.equal(latestObservation(grid,api,now).cm,0);
assert.equal(latestObservation(grid,{...api,malt_cm:null},now).cm,grid.observation.cm);
assert.equal(latestObservation(grid,{...api,frost_id:'SN99999'},now).cm,grid.observation.cm);
assert.equal(latestObservation(grid,{...api,malt_tid:new Date(now+1000).toISOString()},now).cm,grid.observation.cm);
assert.equal(cm(null),'–');assert.equal(cm(0),'0 cm');assert.equal(cm(.2),'< 1 cm');
const g=structuredClone(grid),i=(Date.parse(g.date)-Date.parse(g.start))/86400000;
const anchor=g.cells.find(c=>c.x===3000&&c.y===6729000);
anchor.detail.sdfsw[i+1]=null;
assert.equal(summarizeSnow(g,null,now).nextSnow,null);
const image={receivedAt:new Date(Date.now()-10000).toISOString()};
const candidates=[{paused:true,images:[{receivedAt:new Date().toISOString()}]},{id:'ok',images:[image]}];
assert.equal(newestCamera(candidates).camera.id,'ok');
console.log('Snøoversikt: kildematching, null/0, foreldelse, fersk måling, prognose og kamera OK');

const {snowDepthDisplay,latestStationTemperature,measurementTime}=await import('../src/lib/snowOverview.js');
const modelGrid=structuredClone(grid);
modelGrid.observation=null;
const sample={frost_id:'SN50310',malt_cm:31,moh:500,malt_tid:new Date(now-3600000).toISOString()};
const detail=snowDepthDisplay(modelGrid,sample,null,now);
assert.equal(detail.kind,'measured');assert.equal(detail.number,31);
assert.match(detail.detail,/Målt i dag kl/);
const reserve={...sample,malt_tid:new Date(now-12*3600000).toISOString()};
const reserveView=snowDepthDisplay(modelGrid,reserve,null,now);
assert.equal(reserveView.kind,'reserve');assert.equal(reserveView.number,31);assert.match(reserveView.notice,/Venter på ny/);
const stationWeather={place:{id:'kvamskogen'},observed:{station:'Kvamskogen - Jonshøgdi'},today:[
 {past:true,time:new Date(now-2*3600000).toISOString(),obs_temp:1.2},
 {past:true,time:new Date(now-3600000).toISOString(),obs_temp:-2.8},
 {past:false,time:new Date(now+3600000).toISOString(),temp:8,obs_temp:8}
]};
assert.equal(latestStationTemperature(stationWeather,now).temp,-2.8);
assert.match(snowDepthDisplay(modelGrid,reserve,stationWeather,now).notice,/plussgrader/);
assert.equal(latestStationTemperature({...stationWeather,observed:{station:'annen'}},now),null);
assert.equal(latestStationTemperature(stationWeather,now+5*3600000),null);
assert.equal(latestStationTemperature({...stationWeather,today:[{past:true,time:sample.malt_tid,obs_temp:null,temp:12}]},now),null);
const expired={...sample,malt_tid:new Date(now-49*3600000).toISOString()};
const model=snowDepthDisplay(modelGrid,expired,null,now);assert.equal(model.kind,'model');assert.match(model.detail,/seNorge/);
assert.equal(snowDepthDisplay(null,expired,null,now).number,null);
assert.equal(snowDepthDisplay(modelGrid,{...sample,malt_cm:0},null,now).number,0);
assert.equal(snowDepthDisplay(modelGrid,{...sample,malt_cm:null},null,now).kind,'model');
assert.match(measurementTime(reserve.malt_tid,now),/i går|i dag/);
console.log('Fersk/reserve/utløpt måling, 0 cm, ny modell, målt temperatur og mildvær OK');

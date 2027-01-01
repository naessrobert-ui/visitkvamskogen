import {osloDay} from './snowOverview.js';

export const BYRKJEFJELL = {
  lat:60.4090314, lon:5.9730868, altitude:1047, x:3000, y:6731000,
  cameraId:'byrkjefjell-cam000',
  metUrl:'https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=60.4090&lon=5.9731&altitude=1047',
  routeUrl:'https://ut.no/turforslag/1112170395/byrkjefjellet-1046-fra-jonshgdi-kvam-topptur-ski',
  photo:'/assets/photos/winter/nyttaarsdag-2027-byrkjefjell-sol.jpg',
};
const DAY=86400000,HOUR=3600000;
const snowValue=v=>Number.isFinite(v)&&v>=0?v:null;
const finite=v=>Number.isFinite(v)?v:null;
const dateTime=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)?Date.parse(s+'T00:00:00Z'):NaN;
export function peakSnow(grid,now=Date.now()){
  const i=(dateTime(grid?.date)-dateTime(grid?.start))/DAY;
  const age=(now-Date.parse(grid?.retrieved))/HOUR;
  if(!Number.isInteger(i)||i<0||!Number.isFinite(age)||age< -1||!Array.isArray(grid?.cells))return null;
  const cell=grid.cells.find(c=>c.x===BYRKJEFJELL.x&&c.y===BYRKJEFJELL.y);
  if(!cell)return null;
  const current=grid.date===osloDay(new Date(now))&&age<=36;
  const v=n=>snowValue(cell.detail?.sdfsw?.[n]);
  const a=v(i+1),b=v(i+2);
  const forecast=current?Array.from({length:7},(_,n)=>{
    const j=i+n+1;return {date:new Date(dateTime(grid.start)+j*DAY).toISOString().slice(0,10),
      depth:snowValue(cell.values?.[j]),fresh:v(j)};
  }):[];
  return {date:grid.date,current,alt:snowValue(cell.alt),depth:snowValue(cell.values?.[i]),
    fresh:v(i),week:snowValue(cell.detail?.sdfsw7d?.[i]),next:a===null||b===null||!current?null:a+b,forecast};
}

export function peakWeather(response,now=Date.now()){
  const coords=response?.geometry?.coordinates;
  const updated=response?.properties?.meta?.updated_at;
  const age=(now-Date.parse(updated))/HOUR;
  if(!Array.isArray(coords)||!Number.isFinite(coords[0])||!Number.isFinite(coords[1])||Math.abs(coords[0]-BYRKJEFJELL.lon)>.001||Math.abs(coords[1]-BYRKJEFJELL.lat)>.001||coords[2]!==1047||
    !Number.isFinite(age)||age< -1||age>12||!Array.isArray(response?.properties?.timeseries))return null;
  const rows=response.properties.timeseries.map(t=>({stamp:t.time,when:Date.parse(t.time),
    temp:finite(t.data?.instant?.details?.air_temperature),
    wind:snowValue(t.data?.instant?.details?.wind_speed),
    rain:snowValue(t.data?.next_1_hours?.details?.precipitation_amount),
    symbol:t.data?.next_1_hours?.summary?.symbol_code??null,
  })).filter(r=>r.when>=now-HOUR&&r.when<=now+24*HOUR).sort((a,b)=>a.when-b.when);
  if(!rows.length)return null;
  const period=rows.filter((r,i)=>i===0||i===rows.length-1||new Date(r.when).getUTCHours()%6===0);
  return {updated,rows:period};
}

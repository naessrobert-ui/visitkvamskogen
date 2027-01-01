const HOUR = 3600000;
const DAY = 86400000;
const STATION = 'SN50310';
export const SNOW_API = 'https://prisanalyse.no/ver/api/snodybde/kvamskogen';
export const WEATHER_API = 'https://prisanalyse.no/ver/api/varsel/kvamskogen';
export const GRID_URL = '/assets/snokart/grid.json';
export const snowPlaces = [
  ['Ved målestasjonen', 3000, 6729000],
  ['Mødalsgrenda', 2000, 6724000],
  ['Steinskvanndalen (ved vatnet)', 5000, 6729000],
  ['Øvre Steinskvanndalen', 6000, 6731000],
  ['Byrkjefjell', 3000, 6731000],
  ['Såta', 2000, 6723000],
  ['Tveitakvitingen', -2000, 6722000],
  ['Fuglafjellet', 8000, 6734000],
  ['Iendafjellet', 5000, 6733000],
  ['Byrkjesete', 6000, 6727000],
  ['Myklavatnet', 9000, 6730000],
  ['Torefjell', 12000, 6729000],
];

export const osloDay = (date) => new Intl.DateTimeFormat('sv-SE', {timeZone:'Europe/Oslo', year:'numeric',month:'2-digit',day:'2-digit'}).format(date);
const valid = (value) => Number.isFinite(value) && value >= 0;
const value = (v) => valid(v) ? v : null;
const dayTime = (date) => typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) ? Date.parse(date+'T00:00:00Z') : NaN;
export const cm = (v) => !valid(v) ? '–' : (v > 0 && v < 1 ? '< 1 cm' : Math.round(v)+' cm');
export const dateLabel = (date) => Number.isFinite(dayTime(date)) ? new Date(dayTime(date)).toLocaleDateString('nb-NO',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}) : '';
export const timeLabel = (stamp) => Number.isFinite(Date.parse(stamp)) ? new Date(stamp).toLocaleString('nb-NO',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',timeZone:'Europe/Oslo'}) : 'Ukjent tid';

export function latestObservation(grid, api, now = Date.now()) {
  const g = grid?.observation;
  const candidates = [
    {station:g?.station, cm:g?.cm, measuredAt:g?.measuredAt, alt:g?.alt},
    {station:api?.frost_id, cm:api?.malt_cm, measuredAt:api?.malt_tid, alt:api?.moh},
  ];
  return candidates.filter(o=>o.station===STATION && o.alt===500 && valid(o.cm) &&
    Number.isFinite(Date.parse(o.measuredAt)) && Date.parse(o.measuredAt)<=now && now-Date.parse(o.measuredAt)<=48*HOUR)
    .sort((a,b)=>Date.parse(b.measuredAt)-Date.parse(a.measuredAt)|| (a===candidates[1]?-1:1))[0] || null;
}

// Timeserien er Frost-observasjoner for SN50310, ikke det interpolerte "now"-varselet.
export function latestStationTemperature(payload, now = Date.now()) {
  if(payload?.place?.id!=='kvamskogen'||payload?.observed?.station!=='Kvamskogen - Jonshøgdi'||!Array.isArray(payload.today))return null;
  return payload.today.filter(h=>h.past===true&&Number.isFinite(h.obs_temp)&&h.obs_temp>=-60&&h.obs_temp<=45&&
    Number.isFinite(Date.parse(h.time))&&Date.parse(h.time)<=now&&now-Date.parse(h.time)<=3*HOUR)
    .sort((a,b)=>Date.parse(b.time)-Date.parse(a.time)).map(h=>({temp:h.obs_temp,measuredAt:h.time}))[0]||null;
}

export function measurementTime(stamp,now=Date.now()) {
  const date=new Date(stamp), time=date.toLocaleTimeString('nb-NO',{timeZone:'Europe/Oslo',hour:'2-digit',minute:'2-digit'});
  const day=osloDay(date), today=osloDay(new Date(now));
  const yesterday=new Date(dayTime(today)-DAY).toISOString().slice(0,10);
  return (day===today?'i dag':day===yesterday?'i går':dateLabel(day))+' kl. '+time;
}

export function snowDepthDisplay(grid,api,weather,now=Date.now()) {
  const obs=latestObservation(grid,api,now);
  if(obs){
    const age=(now-Date.parse(obs.measuredAt))/HOUR;
    const reserve=age>6;
    const thaw=reserve&&weather?.place?.id==='kvamskogen'&&weather?.observed?.station==='Kvamskogen - Jonshøgdi'&&Array.isArray(weather.today)&&
      weather.today.some(h=>h.past===true&&Number.isFinite(h.obs_temp)&&h.obs_temp>0&&Date.parse(h.time)>Date.parse(obs.measuredAt)&&Date.parse(h.time)<=now);
    return {number:obs.cm,kind:reserve?'reserve':'measured',label:reserve?'Snødybde sist målt':'Snødybde målt',
      detail:(reserve?'Sist målt ':'Målt ')+measurementTime(obs.measuredAt,now)+' · 500 moh.',
      notice:reserve?(thaw?'Venter på ny måling · plussgrader siden målingen':'Venter på ny måling'):null};
  }
  const i=(dayTime(grid?.date)-dayTime(grid?.start))/DAY, age=(now-Date.parse(grid?.retrieved))/HOUR;
  const current=Number.isInteger(i)&&i>=0&&Number.isFinite(age)&&age>=-1&&age<=36&&grid?.date===osloDay(new Date(now));
  const model=current&&Array.isArray(grid?.cells)?value(grid.cells.find(c=>c.x===3000&&c.y===6729000)?.values?.[i]):null;
  if(model!==null)return {number:model,kind:'model',label:'Snødybde anslått',detail:'seNorge · modelldato '+dateLabel(grid.date),notice:'Ingen gyldig måling siste 48 timer'};
  return {number:null,kind:'missing',label:'Snødybde',detail:'Ingen gyldig måling siste 48 timer',notice:'Venter på måling eller dagens modell'};
}

export function summarizeSnow(grid, api, now=Date.now()) {
  const obs=latestObservation(grid,api,now);
  const i=(dayTime(grid?.date)-dayTime(grid?.start))/DAY;
  const age=(now-Date.parse(grid?.retrieved))/HOUR;
  const validSnapshot=Number.isInteger(i)&&i>=0&&Array.isArray(grid?.cells)&&Number.isFinite(age)&&age>=-1;
  const current=validSnapshot&&age<=36&&grid.date===osloDay(new Date(now));
  const rows=validSnapshot?snowPlaces.map(([name,x,y])=>{
    const cell=grid.cells.find(c=>c.x===x&&c.y===y);
    return {name, alt:value(cell?.alt), depth:value(cell?.values?.[i]), fresh:value(cell?.detail?.sdfsw?.[i])};
  }):[];
  const anchor=validSnapshot?grid.cells.find(c=>c.x===3000&&c.y===6729000):null;
  const a=value(anchor?.detail?.sdfsw?.[i+1]), b=value(anchor?.detail?.sdfsw?.[i+2]);
  return {
    obs, date: validSnapshot?grid.date:null, current, rows,
    lastSnow:current?value(anchor?.detail?.sdfsw?.[i]):null,
    nextSnow:current&&a!==null&&b!==null?a+b:null,
    high:current?rows.find(r=>r.name==='Fuglafjellet')?.depth??null:null,
  };
}

export function newestCamera(cameras) {
  return cameras.filter(c=>!c.paused && c.images?.length)
    .flatMap(c=>c.images.map(image=>({camera:c,image})))
    .filter(({image})=>Number.isFinite(Date.parse(image.receivedAt))&&Date.parse(image.receivedAt)<=Date.now())
    .sort((a,b)=>Date.parse(b.image.receivedAt)-Date.parse(a.image.receivedAt))[0] || null;
}

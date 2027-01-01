const HOUR = 3600000;
const DAY = 86400000;
const STATION = 'SN50310';
export const SNOW_API = 'https://prisanalyse.no/ver/api/snodybde/kvamskogen';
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
    .sort((a,b)=>Date.parse(b.measuredAt)-Date.parse(a.measuredAt))[0] || null;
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

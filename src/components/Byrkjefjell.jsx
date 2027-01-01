import {useEffect,useRef,useState} from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import Link from './Link.jsx';
import {loadWildlifeCameras} from '../lib/wildlifeCameras.js';
import {GRID_URL,cm,dateLabel,timeLabel} from '../lib/snowOverview.js';
import {BYRKJEFJELL as P,peakSnow,peakWeather} from '../lib/byrkjefjell.js';
import '../styles/byrkjefjell.css';

const fmt=(v,unit)=>Number.isFinite(v)?v.toLocaleString('nb-NO',{maximumFractionDigits:1})+unit:'–';
const shortDay=s=>new Date(s+'T12:00:00Z').toLocaleDateString('nb-NO',{weekday:'short',day:'numeric',month:'numeric',timeZone:'Europe/Oslo'});
function usePeakData(){
  const [state,setState]=useState({grid:null,weather:null,camera:null,now:Date.now()});
  useEffect(()=>{
    let active=true;
    const set=patch=>{if(active)setState(s=>({...s,...patch,now:Date.now()}))};
    const get=async(url,key)=>{
      try{const r=await fetch(url,{signal:AbortSignal.timeout(12000)});if(r.ok)set({[key]:await r.json()});}catch{}
    };
    const refresh=()=>{
      set({});
      get(GRID_URL,'grid');
      get(P.metUrl,'weather');
      loadWildlifeCameras().then(c=>{
        const camera=c.find(c=>c.id===P.cameraId&&!c.paused);
        if(camera)set({camera});
      }).catch(()=>{});
    };
    refresh();const timer=setInterval(refresh,15*60*1000);
    return()=>{active=false;clearInterval(timer)};
  },[]);
  return {snow:peakSnow(state.grid,state.now),weather:peakWeather(state.weather,state.now),camera:state.camera};
}
function PeakCamera({camera}){
  const [bad,setBad]=useState(null);
  const image=camera?.images?.find(i=>i.webp!==bad&&Number.isFinite(Date.parse(i.receivedAt))&&Date.parse(i.receivedAt)<=Date.now());
  return <figure className="peak-camera">
    <a href={image?.webp||P.photo} target="_blank" rel="noopener noreferrer">
      <img src={image?.webp||P.photo} alt="Webkamera med utsikt mot Byrkjefjell på Kvamskogen" onError={()=>{if(image)setBad(image.webp)}}/>
    </a>
    <figcaption>
      <span><strong>Webkamera mot Byrkjefjell</strong><small>{image?image.received:'Arkivbilde fra 1. januar 2027'} · stillbilde, ikke direktestrøm</small></span>
      <Link to="/webkamera">Alle webkamera →</Link>
    </figcaption>
  </figure>;
}
function SnowPanel({snow}){
  const metrics=[['Beregnet snødybde',snow?.depth],['Nysnø siste modelldøgn',snow?.fresh],['Nysnø siste 7 døgn',snow?.week],['Nysnø neste 2 modelldøgn',snow?.next]];
  return <section className="peak-panel peak-snow" aria-label="Snødybde og nysnø">
    <div className="eyebrow winter"><span className="dot"/>seNorge / NVE</div>
    <h2>Snø ved Byrkjefjell</h2>
    <p className="peak-source">{snow? (snow.current?'Modelldato ':'Siste tilgjengelige modell · ')+dateLabel(snow.date):'Venter på modelldata'}</p>
    <dl className="peak-metrics">{metrics.map(([label,n])=><div key={label}><dt>{label}</dt><dd>{cm(n)}</dd></div>)}</dl>
    <p className="peak-note">Tallene gjelder en rute på 1 km²{snow?.alt!=null?' med snitthøyde '+Math.round(snow.alt)+' moh.':''}, ikke en fysisk snømåling på toppen. Vind og terreng kan gi store lokale forskjeller.</p>
    <Link className="btn btn-secondary" to="/snokart/?sted=byrkjefjell">Se Byrkjefjell på snøkartet →</Link>
  </section>;
}
function SnowForecast({snow}){
  const rows=snow?.forecast||[];
  return <section className="peak-panel">
    <h2>Snøprognose neste 7 døgn</h2>
    {rows.length?<table className="peak-table"><thead><tr><th>Dato</th><th>Snødybde</th><th>Nysnø</th></tr></thead><tbody>{rows.map(r=><tr key={r.date}><th scope="row">{shortDay(r.date)}</th><td>{cm(r.depth)}</td><td>{cm(r.fresh)}</td></tr>)}</tbody></table>:<p>Ny prognose vises når dagens modell er tilgjengelig.</p>}
    <p className="peak-note">Prognoser fra seNorge. Nysnø er ikke det samme som økningen i total snødybde.</p>
    <Link to="/snovarsel">Snøvarsel for hele Kvamskogen →</Link>
  </section>;
}
function WeatherPanel({weather}){
  return <section className="peak-panel">
    <div className="eyebrow winter"><span className="dot"/>MET / Yr</div>
    <h2>Værvarsel på toppen</h2>
    <p className="peak-source">Ca. 1 047 moh. · {weather?'varsel oppdatert '+timeLabel(weather.updated):'værvarsel utilgjengelig'}</p>
    {weather?<table className="peak-table"><thead><tr><th>Tid</th><th>Temp.</th><th>Vind</th><th>Nedbør<br/>1 t</th></tr></thead><tbody>{weather.rows.map(r=><tr key={r.stamp}><th scope="row">{timeLabel(r.stamp)}</th><td>{fmt(r.temp,'°')}</td><td>{fmt(r.wind,' m/s')}</td><td>{fmt(r.rain,' mm')}</td></tr>)}</tbody></table>:<p>Prøv igjen litt senere eller se værvarselet for Kvamskogen.</p>}
    <p className="peak-note">Værprognose for toppunktet, ikke målinger. Vind og sikt i fjellet kan avvike.</p>
    <Link to="/vaer">Mer vær for Kvamskogen →</Link>
  </section>;
}
function PeakMap(){
  const ref=useRef(null);
  useEffect(()=>{
    if(!ref.current)return;
    const map=L.map(ref.current,{scrollWheelZoom:false}).setView([P.lat,P.lon],13);
    L.tileLayer('https://cache.kartverket.no/v1/wmts/1.0.0/topo/default/webmercator/{z}/{y}/{x}.png',{maxZoom:18,attribution:'© <a href="https://kartverket.no">Kartverket</a>'}).addTo(map);
    L.circleMarker([P.lat,P.lon],{radius:9,weight:3,color:'#fff',fillColor:'#1e4d3f',fillOpacity:1}).addTo(map).bindTooltip('Byrkjefjell · ca. 1 047 moh.',{permanent:true,direction:'top',offset:[0,-10]});
    const observer=typeof ResizeObserver!=='undefined'?new ResizeObserver(()=>map.invalidateSize()):null;observer?.observe(ref.current);
    return()=>{observer?.disconnect();map.remove()};
  },[]);
  return <div ref={ref} className="peak-map" aria-label="Topografisk kart med Byrkjefjell markert"/>;
}
export default function Byrkjefjell({onAdd}){
  const {snow,weather,camera}=usePeakData();
  return <article className="peak-page container">
    <div className="eyebrow winter"><span className="dot"/>Topptur på Kvamskogen · 1 047 moh.</div>
    <h1>Byrkjefjell</h1>
    <p className="peak-intro">Byrkjefjellet er et klassisk turmål på Kvamskogen, både på ski og til fots. Se siste bilde fra fjellkameraet, snøforhold og værvarsel før du planlegger turen.</p>
    <div className="peak-grid peak-top"><PeakCamera camera={camera}/><SnowPanel snow={snow}/></div>
    <div className="peak-warning"><strong>Før toppturen:</strong> Sjekk dagens <a href="https://www.varsom.no/snoskred/varsling/" target="_blank" rel="noopener noreferrer">skredvarsel hos Varsom ↗</a>. Snødybde og kamerabilder alene sier ikke om terrenget er trygt.</div>
    <div className="peak-grid peak-data"><WeatherPanel weather={weather}/><SnowForecast snow={snow}/></div>
    <section className="peak-grid peak-tour">
      <div className="peak-panel">
        <div className="eyebrow summer"><span className="dot"/>Turforslag</div>
        <h2>Topptur fra Jonshøgdi</h2>
        <p>En klassisk, krevende fjelltur fra Jonshøgdi. Den nederste delen følger vanligvis preparert løype før turen går over i fjellterreng. På vinteren kreves det egne vurderinger av skredfare, vær og rutevalg.</p>
        <dl className="peak-tour-facts"><div><dt>Til toppen</dt><dd>3,4 km</dd></div><div><dt>Stigning</dt><dd>625 m</dd></div><div><dt>Anslått opp</dt><dd>2 t</dd></div></dl>
        <p className="peak-note">Én vei, fra et privat publisert turforslag på UT.no. Tidsbruk og forhold varierer. Ikke følg spor ukritisk.</p>
        <a className="btn btn-primary" href={P.routeUrl} target="_blank" rel="noopener noreferrer">Se turbeskrivelse, kart og høydeprofil på UT.no ↗</a>
        <p><a href="https://www.dnt.no/dnt-der-du-er/BergenogHordalandTurlag/turtips-Vestland/utforsk-kvammafjella-vinterstid/" target="_blank" rel="noopener noreferrer">DNT: flere vinterturer i Kvammafjella ↗</a></p>
      </div>
      <div className="peak-map-wrap"><PeakMap/><p>Toppen markert. Kartet viser terrenget, ikke en anbefalt rute.</p></div>
    </section>
    <section className="peak-share"><div><h2>Har du vært på Byrkjefjell i dag?</h2><p>Fortell hvordan føret var og del gjerne bilder fra turen. Bidrag kontrolleres før publisering.</p></div><button type="button" className="btn btn-primary" onClick={onAdd}>Del turen din</button></section>
    <nav className="snow-links peak-links" aria-label="Mer på Visit Kvamskogen"><Link to="/turforslag">Flere turforslag →</Link><Link to="/webkamera">Webkamera →</Link><Link to="/skiloyper">Løypestatus →</Link><Link to="/snokart">Snøkart →</Link></nav>
  </article>;
}

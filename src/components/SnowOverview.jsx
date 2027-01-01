import {useEffect,useState} from 'react';
import Link from './Link.jsx';
import {loadWildlifeCameras} from '../lib/wildlifeCameras.js';
import {GRID_URL,SNOW_API,WEATHER_API,cm,dateLabel,measurementTime,summarizeSnow,newestCamera,snowDepthDisplay,latestStationTemperature} from '../lib/snowOverview.js';
import '../styles/snow-overview.css';

function useSnowData({station=false}={}){
  const [grid,setGrid]=useState(null);
  const [api,setApi]=useState(null);
  const [weather,setWeather]=useState(null);
  const [now,setNow]=useState(Date.now);
  useEffect(()=>{
    let active=true;
    const get=async(url,set)=>{
      try{
        const r=await fetch(url,{cache:'no-cache',signal:AbortSignal.timeout(12000)});
        if(!r.ok) return;
        const data=await r.json();
        if(active&&!data.error){set(data);setNow(Date.now());}
      }catch{}
    };
    const refresh=()=>{
      setNow(Date.now());
      get(GRID_URL,setGrid);
      if(station){get(SNOW_API,setApi);get(WEATHER_API,setWeather);}
    };
    refresh();
    const timer=setInterval(refresh,15*60*1000);
    return()=>{active=false;clearInterval(timer)};
  },[station]);
  return {...summarizeSnow(grid,api,now),depth:snowDepthDisplay(grid,api,weather,now),temperature:latestStationTemperature(weather,now),now};
}

function SnowLinks({page}){
  return <nav className="snow-links" aria-label="Mer om snø og skiføre">
    {page!=='snovarsel'&&<Link to="/snovarsel">Snøvarsel →</Link>}
    {page!=='snokart'&&<Link to="/snokart">Snøkart →</Link>}
    {page!=='webkamera'&&<Link to="/webkamera">Webkamera →</Link>}
    <Link to="/skiloyper">Løypestatus →</Link>
    {page==='webkamera'&&<Link to="/vaer">Værvarsel →</Link>}
  </nav>;
}

function Metric({label,number,detail,notice,kind}){
  return <div className={'snow-metric'+(kind?' snow-'+kind:'')}><dt>{label}</dt><dd>{cm(number)}</dd><small>{detail}</small>{notice&&<small className="snow-notice">{notice}</small>}</div>;
}

export function SnowStatus({page='webkamera'}){
  const s=useSnowData({station:true});
  const t=s.temperature;
  return <section className="snow-status" aria-label="Snø på Kvamskogen">
    <div className="snow-status-heading"><h2>Snø på Kvamskogen</h2><span className="snow-temperature">{t?<><strong>{t.temp.toLocaleString('nb-NO',{maximumFractionDigits:1})} °C</strong> · målt {measurementTime(t.measuredAt,s.now)} · 500 moh.</>:<>Temperatur: ingen fersk måling</>}</span></div>
    <dl className="snow-metrics">
      <Metric {...s.depth}/>
      <Metric label="Nysnø siste døgn" number={s.lastSnow} detail="seNorge · modelldøgn ved målestasjonen"/>
      <Metric label="Nysnø neste 2 døgn" number={s.nextSnow} detail="seNorge · 2 kommende modelldøgn"/>
      <Metric label="Snø ved Fuglafjellet" number={s.high} detail="seNorge · modell"/>
    </dl>
    <div className="snow-status-bottom">
      <small>{s.current?'Modelldato '+dateLabel(s.date):s.date?'Siste modell '+dateLabel(s.date)+' · dagens modell mangler':'Modellverdier hentes når tilgjengelig'}. Målt og modellert snø er ulike kilder.</small>
      <SnowLinks page={page}/>
    </div>
  </section>;
}

function CameraPreview(){
  const [cams,setCams]=useState([]);
  const [bad,setBad]=useState(null);
  useEffect(()=>{
    let active=true;
    const refresh=()=>loadWildlifeCameras().then(c=>{if(active)setCams(c)}).catch(()=>{});
    refresh();const timer=setInterval(refresh,30*60*1000);
    return()=>{active=false;clearInterval(timer)};
  },[]);
  const result=newestCamera(cams);
  if(!result||bad===result.image.webp) return <div className="snow-camera-preview"><Link to="/webkamera">Se siste bilder fra webkameraene →</Link></div>;
  const {camera,image}=result;
  return <Link to="/webkamera" className="snow-camera-preview">
    <img src={image.webp} alt={'Webkamera Kvamskogen – '+camera.name} onError={()=>setBad(image.webp)} loading="lazy"/>
    <span><strong>{camera.name}</strong><small>{image.received} · Se alle webkamera →</small></span>
  </Link>;
}

export function SnowForecastOverview(){
  return <section className="snow-forecast-overview"><div className="container">
    <SnowStatus page="snovarsel"/>
    <CameraPreview/>
  </div></section>;
}

export function SnowDepthTable(){
  const {rows,date}=useSnowData();
  return <section className="section tight snow-table-section"><div className="container">
    <h2>Hvor mye snø er det i høyden?</h2>
    <p>Snødybde ved populære turmål på Kvamskogen{date?' · modellberegninger for '+dateLabel(date):''}. Originale seNorge-verdier for 1 km² ruter, ikke målinger på fjelltoppene. Kartets lokale målejustering kan gi litt andre tall.</p>
    {rows.length>0?<table className="snow-depth-table"><thead><tr><th scope="col">Sted</th><th scope="col">Snødybde</th><th scope="col">Nysnø<br/>modelldøgn</th><th scope="col">Rutens<br/>snitthøyde</th></tr></thead>
      <tbody>{rows.map(r=><tr key={r.name}><th scope="row">{r.name==='Byrkjefjell'?<Link to="/byrkjefjell/">Byrkjefjell →</Link>:r.name}</th><td>{cm(r.depth)}</td><td>{cm(r.fresh)}</td><td>{r.alt===null?'–':Math.round(r.alt)+' m'}</td></tr>)}</tbody></table>:<p>Modellverdier ikke tilgjengelige ennå.</p>}
    <SnowLinks page="snokart"/>
  </div></section>;
}

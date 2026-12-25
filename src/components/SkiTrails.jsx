import { useState } from 'react';
import Link from './Link.jsx';
import '../styles/ski-trails-controls.css';

export const MAP_URL = 'https://www.loyper.net/?lat=60.378347471464856&lng=5.977495908714271&zoom=12.043008492196897';

export default function SkiTrails({ embedded = false }) {
  const [showMap, setShowMap] = useState(true);
  return (
    <section className={`ski-trails-page${embedded ? ' is-embedded' : ''}`}>
      <div className="container">
        <div className="eyebrow winter"><span className="dot"/>{embedded ? 'Løyper og føre' : 'Preparerte skiløyper'}</div>
        <h1>Er løypene kjørt?</h1>
        <p className="lede">Se når løypene på Kvamskogen sist ble preparert. Kartet leveres av Løyper.net.</p>
        <div style={{display:'flex', flexWrap:'wrap', gap:'1rem', alignItems:'center', margin:'1rem 0'}}>
          <button type="button" className="btn btn-primary" aria-expanded={showMap} aria-controls="loyper-map" onClick={() => setShowMap(open => !open)}>
            {showMap ? 'Skjul kart' : 'Vis kart her'}
          </button>
          <a href={MAP_URL} target="_blank" rel="noopener noreferrer">Åpne på Løyper.net ↗</a>
          {embedded ? <a href="#foremeldinger">Les føremeldingene</a> : <Link to="/loype">Les føremeldingene</Link>}
        </div>
        <div id="loyper-map" hidden={!showMap}>
          {showMap && <iframe title="Prepareringskart for Kvamskogen fra Løyper.net" src={MAP_URL} allowFullScreen
            style={{display:'block', width:'100%', height:'clamp(380px, 68vh, 820px)', border:0, borderRadius:'14px'}}/>}
        </div>
      </div>
    </section>
  );
}

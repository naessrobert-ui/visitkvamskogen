import { useState } from 'react';
import Link from './Link.jsx';
import { MAP_URL } from './SkiTrails.jsx';

const TrailList = ({ compact = false }) => {
  const [showMap, setShowMap] = useState(!compact);
  const mapId = compact ? "turforslag-loypekart" : "vinter-loypekart";
  return (
  <section className="section tight" style={compact ? {paddingTop:16, paddingBottom:28} : undefined}>
    <div className="container">
      <div className="section-head">
        <div className="titles">
          <div className="eyebrow winter"><span className="dot"/>Løyper og stier</div>
          <h2>Når ble løypene sist kjørt?</h2>
          <p className="lede">Se siste registrerte preparering i kartet fra Løyper.net. Les også føremeldingene fra løypekjørerne før turen.</p>
        </div>
        <div className="ski-trail-actions">
          {compact && <button className="btn btn-primary" type="button" aria-expanded={showMap} aria-controls={mapId} onClick={() => setShowMap(value => !value)}>{showMap ? 'Skjul løypekart' : 'Vis løypekart her'}</button>}
          <a className={compact ? "btn btn-secondary" : "btn btn-primary"} href={MAP_URL} target="_blank" rel="noopener noreferrer">Åpne på Løyper.net ↗</a>
          <Link className="btn btn-secondary" to="/loype">Les føremeldingene</Link>
          <Link className="btn btn-secondary" to="/skiloyper">Åpne stort kart</Link>
        </div>
      </div>
      <div className={showMap ? "ski-trail-map" : undefined} id={mapId} hidden={!showMap}>
        {showMap && <iframe
          title="Prepareringskart for Kvamskogen fra Løyper.net"
          src={MAP_URL}
          loading="lazy"
          allowFullScreen
          referrerPolicy="no-referrer-when-downgrade"
        />}
      </div>
      {!compact && <div className="trail-banner">
        <div className="quote">
          <small>Fra dugnaden</small>
          <p>"Det som gjør at maskinene kommer ut lørdagskvelden, er at hyttefolket bidrar med tilskudd."</p>
        </div>
      </div>}
      <Link className="btn btn-secondary" to="/lavlandsloypen">Kart over Lavlandsløypen</Link>
    </div>
  </section>
  );
};

export default TrailList;

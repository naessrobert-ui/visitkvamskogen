import { useEffect, useState } from 'react';
import { loadWildlifeCameras, WILDLIFE_CAMERA_DEFINITIONS } from '../lib/wildlifeCameras.js';
import Link from './Link.jsx';

// Sett til true for å skjule alle egne fjellkameraer ved driftsstans.
const LOCAL_CAMERAS_PAUSED = false;

const ROAD_CAMERA_URL = 'https://www.vegvesen.no/trafikk/vaerveikamera/1229056?lat=60.3878&lng=5.96621&zoom=12';

const CAMERAS = [
  {
    group: 'Eikedalen Skisenter',
    eyebrowClass: 'summer',
    note: 'Direktestrømmer fra Eikedalen — Tobiasheisen, Tvillingtrekkene og Setertrekket.',
    cams: [
      { title: 'Tobiasheisen', src: 'https://camstreamer.com/embed/TlggbcsCYIopP3dwVr8cQaEAuZpClik56SuHLlpC' },
      { title: 'Tvillingtrekkene', src: 'https://camstreamer.com/embed/Gnsmh9uWRE7FGnRNi6YrAr6DfoefVI86ZMO1hQUT' },
      { title: 'Setertrekket', src: 'https://camstreamer.com/embed/0wd5neFMSF1aeM29ZsWXzYEWpwx5VgBQtLRA64nC' },
    ],
  },
  {
    group: 'Furedalen Alpin',
    eyebrowClass: 'winter',
    note: 'Direktestrømmer og stillbilde fra Furedalen — øvre og nedre del av anlegget.',
    cams: [
      { title: 'Furedalen Alpin · Topp', src: 'https://www.youtube.com/embed/wpTpGHFzB7s?autoplay=1&mute=1&playsinline=1' },
      { title: 'Furedalen Alpin · Bunn', src: 'https://www.youtube.com/embed/nfmlMZvLWaE?autoplay=1&mute=1&playsinline=1' },
      { title: 'Furedalen Alpin · Stillbilde bunn', image: 'https://furedalen-webcamera.no/bunn/bilde2.jpg', link: 'https://furedalen-webcamera.no/ny/webcam.html' },
    ],
  },
  {
    group: 'Statens vegvesen · fv. 49 over Kvamskogen',
    eyebrowClass: 'summer',
    note: 'Vegkamera fra Statens vegvesen — se føret på vegen før du kjører opp. Bildene oppdateres automatisk.',
    link: { href: ROAD_CAMERA_URL, label: 'Åpne vegkameraene hos Statens vegvesen →' },
    cams: [
      { title: 'Vegkamera · Jonshøgdi', image: 'https://kamera.atlas.vegvesen.no/api/images/1229056_1', link: ROAD_CAMERA_URL },
      { title: 'Vegkamera · Gullbotn', image: 'https://kamera.atlas.vegvesen.no/api/images/1229051_1', link: ROAD_CAMERA_URL },
    ],
  },
];

const StillCamImage = ({ cam, onFail }) => {
  const [stamp, setStamp] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setStamp(Date.now()), 5 * 60 * 1000);
    return () => window.clearInterval(timer);
  }, []);
  return (
    <a href={cam.link} target="_blank" rel="noopener" style={{position:'absolute', inset:0}}>
      <img src={`${cam.image}?t=${stamp}`} alt={cam.title} loading="lazy" onError={onFail} style={{width:'100%', height:'100%', objectFit:'cover'}}/>
    </a>
  );
};

const CamFrame = ({ cam }) => {
  // Kameraer som er nede hos eieren skjules i stedet for å vise et tomt felt.
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return (
  <figure style={{margin:0}}>
    <div style={{position:'relative', width:'100%', aspectRatio:'16 / 9', background:'#000', borderRadius:8, overflow:'hidden'}}>
      {cam.image ? <StillCamImage cam={cam} onFail={() => setFailed(true)}/> : <iframe
        src={cam.src}
        title={cam.title}
        loading="lazy"
        allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture"
        allowFullScreen
        referrerPolicy="strict-origin-when-cross-origin"
        style={{position:'absolute', inset:0, width:'100%', height:'100%', border:0}}
      />}
    </div>
    <figcaption style={{marginTop:8, fontSize:13, color:'var(--color-fg-muted)', letterSpacing:'0.01em'}}>{cam.title}</figcaption>
  </figure>
  );
};

const cameraPlaceholders = () => WILDLIFE_CAMERA_DEFINITIONS.filter((camera) => !camera.paused).map((camera) => ({
  ...camera,
  images: [],
}));

const WildlifeCamera = ({ camera }) => {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const selected = camera.images[selectedIndex] || camera.images[0];
  const correctedImageProps = camera.rotation ? {
    className: 'is-corrected',
    style: { '--camera-rotation': `${camera.rotation}deg` },
  } : {};

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isOpen]);

  return (
    <article className="wildlife-camera-card">
      <div className="wildlife-camera-heading">
        <div>
          <h3>{camera.name}</h3>
          <p>{camera.description}</p>
        </div>
        <span className="wildlife-camera-count">
          {camera.images.length ? `${camera.images.length} ${camera.images.length === 1 ? 'bilde' : 'bilder'}` : 'Venter på bilde'}
        </span>
      </div>

      {camera.notice && (
        <p className="wildlife-camera-notice" role="status">
          <strong>Driftsavbrudd:</strong> {camera.notice}
        </p>
      )}

      {selected ? (
        <>
          <button className="wildlife-camera-main" type="button" onClick={() => setIsOpen(true)} aria-label={`Åpne siste bilde fra ${camera.name}`}>
            <picture>
              {selected.avif && <source srcSet={selected.avif} type="image/avif" />}
              <img src={selected.webp} alt={selected.alt} loading="lazy" {...correctedImageProps} />
            </picture>
            <span className="wildlife-camera-date">{selected.received}</span>
            <span className="wildlife-camera-open">Se stort</span>
          </button>

          {camera.images.length > 1 && (
            <div className="wildlife-camera-history">
              <div>
                <strong>Tidligere bilder</strong>
                <span> Velg et bilde for å se det over.</span>
              </div>
              <div className="wildlife-camera-thumbnails">
                {camera.images.map((image, index) => (
                  <button
                    className={index === selectedIndex ? 'is-selected' : ''}
                    type="button"
                    key={image.id}
                    onClick={() => setSelectedIndex(index)}
                    aria-label={`Vis ${image.received.toLowerCase()}`}
                    aria-pressed={index === selectedIndex}
                  >
                    <picture>
                      {image.avif && <source srcSet={image.avif} type="image/avif" />}
                      <img src={image.webp} alt="" loading="lazy" {...correctedImageProps} />
                    </picture>
                    <span>{image.received.replace('Oppdatert ', '')}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </>
      ) : (
        <div className="wildlife-camera-empty" role="status">
          <span aria-hidden="true">⌁</span>
          <strong>Venter på bilder</strong>
          <p>Bildene vises her når de er tilgjengelige.</p>
        </div>
      )}

      {isOpen && selected && (
        <div className="wildlife-camera-modal" role="dialog" aria-modal="true" aria-label={`Bilde fra ${camera.name}`} onClick={() => setIsOpen(false)}>
          <button type="button" className="wildlife-camera-close" onClick={() => setIsOpen(false)} aria-label="Lukk bilde">×</button>
          <figure onClick={(event) => event.stopPropagation()}>
            <picture>
              {selected.avif && <source srcSet={selected.avif} type="image/avif" />}
              <img src={selected.webp} alt={selected.alt} {...correctedImageProps} />
            </picture>
            <figcaption>{camera.name} · {selected.received}</figcaption>
          </figure>
        </div>
      )}
    </article>
  );
};

const Webkamera = () => {
  const [wildlifeCameras, setWildlifeCameras] = useState(cameraPlaceholders);

  useEffect(() => {
    let cancelled = false;
    const refresh = async () => {
      try {
        const cameras = await loadWildlifeCameras();
        if (!cancelled) setWildlifeCameras(cameras.filter((camera) => !camera.paused));
      } catch (_) {
        // Siste innlastede bilder beholdes ved et kort avbrudd i kameratjenesten.
      }
    };
    refresh();
    const timer = window.setInterval(refresh, 30 * 60 * 1000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, []);

  return (
  <section className="section tight webcam-page" id="webkamera">
    <div className="container">
      <div className="eyebrow winter" style={{marginBottom:8}}><span className="dot"/>Webkamera · direkte</div>
      <h1 style={{fontFamily:'var(--font-display)', fontSize:'clamp(28px,3.6vw,44px)', fontWeight:500, lineHeight:1.1, letterSpacing:'-0.02em', margin:'0 0 12px'}}>
        Webkamera på Kvamskogen
      </h1>
      <p className="lede" style={{marginBottom:24}}>
        {LOCAL_CAMERAS_PAUSED
          ? 'Se selv hvordan det ser ut oppe før du kjører: direktestrømmer fra skisentrene i Eikedalen og Furedalen, og vegkameraet til Statens vegvesen.'
          : 'Se selv hvordan det ser ut oppe før du kjører: våre egne fjellkameraer med utsikt mot Såta og Byrkjefjell, direktestrømmer fra skisentrene i Eikedalen og Furedalen, og vegkameraet til Statens vegvesen.'}
      </p>
      {LOCAL_CAMERAS_PAUSED && (
        <p className="wildlife-camera-notice wildlife-camera-notice--page" role="status" style={{marginBottom:24}}>
          <strong>Våre egne fjellkameraer er midlertidig ute av drift.</strong> Vi har tekniske problemer med kameraene, men jobber med saken og håper å ha dem oppe igjen snart.
        </p>
      )}
      <p style={{marginBottom:40, fontSize:14}}>
        <Link to="/vaer" className="btn-ghost" style={{padding:0, fontSize:14, fontWeight:600}}>
          Se også værvarsel for Kvamskogen →
        </Link>
      </p>

      {!LOCAL_CAMERAS_PAUSED && <section className="wildlife-camera-section" aria-labelledby="viltkamera-title">
        <div className="eyebrow summer"><span className="dot"/>Fjellkamera · siste bilder</div>
        <h2 id="viltkamera-title">Akkurat nå på Kvamskogen.</h2>
        <p className="lede">
          Kameraene sender bilder jevnlig. Nye bilder hentes hver time mellom kl. 06 og 23, og siste bilde vises først.
        </p>
        <p className="wildlife-camera-notice wildlife-camera-notice--page" role="status">
          <strong>Kameraet mot Såta er i drift igjen. Nytt kamera mot Byrkjefjell.</strong> Kameraene i Møddalen og mot Steinskvanndalen er fortsatt ute av drift. Vi jobber med å få dem i gang igjen.
        </p>
        <div className="wildlife-camera-grid" style={wildlifeCameras.length === 1 ? {maxWidth:'min(100%, 720px)'} : undefined}>
          {wildlifeCameras.map((camera) => <WildlifeCamera key={camera.id} camera={camera}/>) }
        </div>
      </section>}

      <section aria-labelledby="nyttaar-bilder-title" style={{margin:'0 0 48px'}}>
        <div className="eyebrow winter" style={{marginBottom:6}}><span className="dot"/>Stillbilder · 31. desember 2026</div>
        <h2 id="nyttaar-bilder-title" style={{margin:'0 0 8px'}}>Vinterbilder fra nyttårsaften</h2>
        <p className="lede" style={{marginBottom:20}}>Mens vi venter på flere kamerabilder, kan du se hvordan det så ut på Kvamskogen nyttårsaften. Dette er stillbilder, ikke direktekamera.</p>
        <div style={{display:'flex', flexWrap:'wrap', gap:20, alignItems:'flex-start', maxWidth:960}}>
          {[
            {src:'/assets/photos/winter/nyttaar-2026-sol-pa-fjellet.jpg', alt:'Sollys på snøkledde fjell over et hvitt vinterlandskap på Kvamskogen', caption:'Sol på fjelltoppene', flex:'1.777 1 320px', width:1536, height:1152},
            {src:'/assets/photos/winter/nyttaar-2026-skispor.jpg', alt:'Skispor gjennom nysnø med fjell og hytter i bakgrunnen', caption:'Vinterføre og skispor', flex:'1 1 180px', width:1152, height:1536},
          ].map(photo => (
            <figure key={photo.src} style={{margin:0, flex:photo.flex, minWidth:0}}>
              <a href={photo.src} target="_blank" rel="noopener" aria-label={`Se stort bilde: ${photo.caption}`}>
                <img src={photo.src} width={photo.width} height={photo.height} alt={photo.alt} loading="lazy" style={{display:'block', width:'100%', height:'auto', borderRadius:8}}/>
              </a>
              <figcaption style={{marginTop:8, fontSize:13, color:'var(--color-fg-muted)'}}>{photo.caption} · 31. desember</figcaption>
            </figure>
          ))}
        </div>
        <p style={{marginTop:16, fontSize:14}}><Link to="/aktuelt/sak/loyper-og-nysno-til-nyttaar-2026" className="btn-ghost" style={{padding:0, fontWeight:600}}>Les dagens føremelding →</Link></p>
      </section>

      {CAMERAS.map((g, gi) => (
        <div key={gi} style={{marginBottom: gi === CAMERAS.length - 1 ? 0 : 56}}>
          <div className={'eyebrow ' + g.eyebrowClass} style={{marginBottom:6}}><span className="dot"/>{g.group}</div>
          <p style={{margin:'0 0 20px', color:'var(--color-fg-muted)', fontSize:15, lineHeight:1.5}}>{g.note}</p>
          <div style={{display:'grid', gridTemplateColumns:'repeat(auto-fit, minmax(min(100%, 420px), 1fr))', gap:20, maxWidth: g.cams.length === 1 ? 'min(100%, 600px)' : undefined}}>
            {g.cams.map((c, i) => <CamFrame key={i} cam={c}/>) }
          </div>
          {g.link && (
            <p style={{marginTop:12, fontSize:14}}>
              <a href={g.link.href} target="_blank" rel="noopener" className="btn-ghost" style={{padding:0, fontSize:14, fontWeight:600}}>{g.link.label}</a>
            </p>
          )}
        </div>
      ))}

      <p style={{marginTop:48, fontSize:13, color:'var(--color-fg-subtle)', lineHeight:1.6}}>
        Direktekameraene er hostet av <a href="https://furedalen.no/webkamera-1.html" target="_blank" rel="noopener" style={{color:'var(--color-fg-muted)', textDecoration:'underline'}}>Furedalen Alpin</a> og <a href="https://www.eikedalen.no/web-kamera/" target="_blank" rel="noopener" style={{color:'var(--color-fg-muted)', textDecoration:'underline'}}>Eikedalen Skisenter</a>, vegkameraet av <a href={ROAD_CAMERA_URL} target="_blank" rel="noopener" style={{color:'var(--color-fg-muted)', textDecoration:'underline'}}>Statens vegvesen</a>. Visitkvamskogen kontrollerer ikke strømmene — er noe nede, er det hos dem.
      </p>
    </div>
  </section>
  );
};

export default Webkamera;

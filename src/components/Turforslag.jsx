import { useMemo, useState } from 'react';
import Icon from './Icons.jsx';
import LavlandsloypeCard from './LavlandsloypeCard.jsx';
import TrailSuggestionModal from './TrailSuggestionModal.jsx';
import Link from './Link.jsx';
import { TURER } from '../data/turer.js';
import { pathFor } from '../lib/routes.js';
import { isWinterTourSeason } from '../lib/season.js';
import WinterGuide from './WinterGuide.jsx';
import TrailList from './TrailList.jsx';
import '../styles/featured-peak.css';

const INNSENDING = [
  'Startsted eller møtested',
  'Minst ett bilde, gjerne flere',
  'Kort beskrivelse av turen og føret',
  'Vanskelighetsgrad og ca. tidsbruk',
  'GPX-spor hvis du har det',
];

const FILTERS = ['Alle', 'Vinter', 'Sommer', 'Helår', 'Lett', 'Middels', 'Krevende'];

const scrollToId = (id) => {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
};

// Gjør et innsendt turforslag om til samme kortformat som de redaksjonelle turene
const suggestionToCard = (suggestion) => ({
  id: suggestion.id,
  title: suggestion.title,
  place: suggestion.area || 'Kvamskogen',
  image: suggestion.images?.[0]?.url || '',
  season: suggestion.season || 'Sommer',
  level: suggestion.level || 'Middels',
  time: suggestion.duration || '–',
  km: suggestion.distance || '–',
  climb: suggestion.elevation || '–',
  text: suggestion.description,
  gpxUrl: suggestion.gpx_url || '',
  submitted: true,
  raw: suggestion,
});

const matchesFilter = (tur, filter) => {
  if (filter === 'Alle') return true;
  if (filter === 'Sommer') return tur.season === 'Sommer' || tur.season === 'Helår';
  if (filter === 'Vinter' || filter === 'Helår') return tur.season === filter;
  return tur.level === filter;
};

const Turforslag = ({ onAdd, suggestions = [] }) => {
  const winterNow = isWinterTourSeason();
  const [filter, setFilter] = useState(() => winterNow ? 'Vinter' : 'Alle');
  const [openTrail, setOpenTrail] = useState(null);

  const allTurer = useMemo(() => {
    const submitted = (suggestions || []).map(suggestionToCard);
    return [...submitted, ...TURER];
  }, [suggestions]);

  const visibleTurer = useMemo(
    () => allTurer.filter((tur) => matchesFilter(tur, filter)),
    [allTurer, filter],
  );

  return (
    <section className="trail-suggestions-page">
      <div className="container">
        <div className="trail-suggestions-hero">
          <div className="trail-suggestions-intro">
            <div className={winterNow ? "eyebrow winter" : "eyebrow summer"}><span className="dot"/>{winterNow ? "Turforslag · Vinter" : "Turforslag"}</div>
            <h1>{winterNow ? "Hvor går skituren i dag?" : "Finn en tur som passer dagen."}</h1>
            <p>
              {winterNow ? "Finn preparerte skiløyper, familieturer og toppturer på Kvamskogen. Sjekk oppdatert føremelding før du drar. Sommerturene finner du fortsatt lenger nede." : "Finn fjellturer, utsiktspunkt, GPX-spor og tips fra folk som kjenner Kvamskogen godt."}
            </p>
            <div className="trail-suggestions-actions">
              <button className="btn btn-primary" type="button" onClick={() => scrollToId(winterNow ? 'vinterturer' : 'turene')}>{winterNow ? "Se skiturene" : "Se turene"}</button>
              <button className="btn btn-secondary" type="button" onClick={onAdd}>Del turen din</button>
              {winterNow && <Link className="btn-ghost" to="/skiloyper">Sjekk løypekartet →</Link>}
            </div>
          </div>
          <Link className="trail-featured-peak" to="/byrkjefjell/" aria-label="Les om Byrkjefjell: webkamera, snødybde, værvarsel og turkart">
            <img src="/assets/photos/winter/nyttaarsdag-2027-byrkjefjell-sol.jpg" alt="Sol på den snøkledde fjellsiden mot Byrkjefjell" width="1280" height="960" loading="lazy"/>
            <div className="trail-featured-peak-body">
              <span className="eyebrow winter"><span className="dot"/>Utvalgt turmål · 1 047 moh.</span>
              <h2>Byrkjefjell</h2>
              <p>Planlegg toppturen: siste webkamerabilde, snødybde, værvarsel på toppen og turkart.</p>
            </div>
            <span className="trail-featured-peak-cta">Se Byrkjefjell <Icon name="arrow-right" size={16}/></span>
          </Link>
          <div className="trail-submit-panel" id="foresla-tur">
            <span>Tips fra turgåere</span>
            <h2>Har du vært på tur i dag?</h2>
            <p>
              Del favoritturen, hvordan føret var og gjerne et bilde. Det er nyttig for andre som planlegger sin neste tur. Bidrag blir moderert før publisering.
            </p>
            <ul>
              {INNSENDING.map((item) => <li key={item}>{item}</li>)}
            </ul>
            <button className="btn btn-accent" type="button" onClick={onAdd}>
              <Icon name="plus" size={15} style={{ marginRight: 6, verticalAlign: -2 }} />
              Del turforslag
            </button>
          </div>
        </div>

      </div>
      {winterNow && <><WinterGuide compact/><TrailList compact/></>}
      <div className="container">
        {!winterNow && <LavlandsloypeCard />}

        <div className="trail-suggestions-head" id="turene">
          <div>
            <div className={filter === "Vinter" ? "eyebrow winter" : "eyebrow summer"}><span className="dot"/>Turforslag fra lokalkjente</div>
            <h2>{filter === "Vinter" ? "Del gode vinterturer." : "Finn flere turopplevelser."}</h2>
          </div>
          <div className="trail-filter-row" aria-label="Turforslag filtre">
            {FILTERS.map((item) => (
              <button
                key={item}
                type="button"
                className={'chip' + (filter === item ? ' active' : '')}
                aria-pressed={filter === item}
                onClick={() => setFilter(item)}
              >
                {item}
              </button>
            ))}
          </div>
        </div>

        {visibleTurer.length === 0 && <div className="trail-submit-panel" style={{marginBottom:24}}><h3>{filter === "Vinter" ? "Vi vil gjerne ha flere vinterturer!" : "Ingen turer med dette filteret ennå."}</h3><p>Har du et godt turforslag? Fortell oss hvor du gikk, hvordan forholdene var, og legg gjerne ved bilder.</p><button className="btn btn-accent" type="button" onClick={onAdd}>Del et turforslag</button>{filter !== "Alle" && <button className="btn btn-secondary" type="button" style={{marginLeft:8}} onClick={() => setFilter("Alle")}>Se alle turforslag</button>}</div>}
        <div className="trail-suggestion-grid">
          {visibleTurer.map((tur) => (
            <article className="trail-suggestion-card" key={tur.id || tur.title}>
              {tur.slug ? (
                <Link className="trail-suggestion-image" to={pathFor('tur', tur.slug)} aria-label={`Åpne ${tur.title}`}>
                  {tur.image ? <img src={tur.image} alt="" loading="lazy" /> : <span className="trail-suggestion-image-empty"><Icon name="mountain" size={32}/></span>}
                  <span>{tur.season}</span>
                </Link>
              ) : (
                <button
                  type="button"
                  className="trail-suggestion-image"
                  onClick={() => setOpenTrail(tur.raw)}
                  aria-label={`Åpne ${tur.title}`}
                >
                  {tur.image ? <img src={tur.image} alt="" loading="lazy" /> : <span className="trail-suggestion-image-empty"><Icon name="mountain" size={32}/></span>}
                  <span>{tur.season}</span>
                </button>
              )}
              <div className="trail-suggestion-body">
                <div className="trail-suggestion-title">
                  <h3>{tur.title}</h3>
                  <span>{tur.level}</span>
                </div>
                <p className="trail-suggestion-place"><Icon name="map-pin" size={15}/>{tur.place}</p>
                {tur.submitted && <span className="trail-suggestion-badge">Innsendt av turgåer</span>}
                <p>{tur.text}</p>
                <dl className="trail-suggestion-facts">
                  <div><dt>Tid</dt><dd>{tur.time}</dd></div>
                  <div><dt>Lengde</dt><dd>{tur.km}</dd></div>
                  <div><dt>Høyde</dt><dd>{tur.climb}</dd></div>
                </dl>
                {tur.slug ? (
                  <Link className="btn-ghost" to={pathFor('tur', tur.slug)}>
                    Åpne tur <Icon name="arrow-right" size={15}/>
                  </Link>
                ) : (
                  <button className="btn-ghost" type="button" onClick={() => setOpenTrail(tur.raw)}>
                    Åpne tur <Icon name="arrow-right" size={15}/>
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      </div>
      {openTrail && (
        <TrailSuggestionModal suggestion={openTrail} onClose={() => setOpenTrail(null)} />
      )}
    </section>
  );
};

export default Turforslag;

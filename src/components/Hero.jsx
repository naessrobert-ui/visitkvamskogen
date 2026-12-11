import { Fragment, useState } from 'react';
import Link from './Link.jsx';
import { pickHeroImage, heroSources } from '../lib/hero-images.js';
import { seasonFor } from '../lib/season.js';

const SUMMER_VARIANTS = {
  sun: {
    eyebrow: 'Sommer på Kvamskogen · sol og fjellvann',
    title: 'Hardanger ovenfra,\nfjorden helt nær.',
    lede: 'Sol over fjellene, bading i fjellvann og lange lyse kvelder. Idylliske turer i lavlandsløypen eller opp i fjellet til 1300 m, og fjorden bare et kvarter ned til Norheimsund.',
  },
  mixed: {
    eyebrow: 'Sommer på Kvamskogen · inngangen til Hardanger',
    title: 'Hardanger ovenfra,\nfjorden helt nær.',
    lede: 'Idylliske turer i lavlandsløypen eller opp i fjellet helt opp til 1300 m høyde, og fjorden bare et kvarter ned til Norheimsund. Et fjell mellom Bergen og Hardanger.',
  },
  rain: {
    eyebrow: 'Sommer på Kvamskogen · vått og rått',
    title: 'Lave skyer over\nfjellet, mose som glitrer.',
    lede: 'Turvær for de tøffe — våt mose, lukten av regn i furuskogen, og lite folk i løypene. Eller ta turen ned til fjorden i Norheimsund, bare et kvarter unna.',
  },
};

const HEADLINES = {
  spring: { eyebrow: 'Vår på Kvamskogen', title: 'Snøen smelter i dalen.\nFortsatt ski oppi fjellet.', lede: 'Lengre lyse kvelder, rim om morgenen, og turløyper som gradvis kommer fram. Kvamskogen er femti minutter fra Bergen.' },
  winter: { eyebrow: 'Vinter på Kvamskogen', title: 'Mer enn seksti km\npreparerte skiløyper.', lede: 'Tre alpinanlegg, et nett av løyper, og maskinen som kjører ut om natten. Sjekk været før du kjører oppover.' },
  summer: SUMMER_VARIANTS.mixed,
  autumn: { eyebrow: 'Høst på Kvamskogen', title: 'Klar luft og rolig\nvann i Kjelen.', lede: 'Mose, lyng og de første rim­morgenene. Sopp i skogen, og kvelder som blir mørke nok til å se stjerner.' },
};

// Midlertidig: føremeldingen tar over hero til etter helgen, deretter kommer medlemskampanjen tilbake.
const SNOW_TAKEOVER_UNTIL = new Date('2026-12-15T00:00:00+01:00');
export const snowTakeoverActive = (now = new Date()) => now < SNOW_TAKEOVER_UNTIL;
const SNOW_IMAGE = '/assets/photos/winter/kvamskogen-sol-desember-2026';
const SNOW_STORY = '/aktuelt/sak/hvitt-men-for-lite-sno-desember-2026';

const Hero = ({ season, weather }) => {
  const now = new Date();
  const seasonKey = HEADLINES[season] ? season : seasonFor(now);
  const mood = weather && SUMMER_VARIANTS[weather.mood] ? weather.mood : null;
  const h = seasonKey === 'summer' && mood ? SUMMER_VARIANTS[mood] : HEADLINES[seasonKey];

  const [pick] = useState(() => pickHeroImage(now));
  const snow = snowTakeoverActive(now);
  const src = snow ? { avif: `${SNOW_IMAGE}.avif`, webp: `${SNOW_IMAGE}.webp` } : heroSources(pick);

  const campaignActive = now < new Date('2027-01-01T00:00:00+01:00');
  const headline = snow ? {
    eyebrow: 'Føremelding · Kvamskogen',
    title: 'Hvitt og fint.\nMen for lite snø til løypene.',
    lede: 'Det blir nok ikke løypekjøring i dag eller i morgen. Vil du på ski, er Eikedalen åpent med 2 av 8 heiser. Mye snø er ventet utover søndagen, men regn kan ta mye av det mandag.',
  } : campaignActive ? {
    eyebrow: 'Medlemskampanje · Kvamskogen Vel',
    title: 'Bli medlem for 99 kroner.\nStøtt ny bro ved Jonshøgdi.',
    lede: 'Medlemskapet gjelder ut 2026. Hele beløpet vi får inn gjennom kampanjen, går uavkortet til den nye broen.',
  } : h;
  const lines = headline.title.split('\n');
  return (
    <section className="hero">
      <div className="hero-bg">
        <picture>
          <source srcSet={src.avif} type="image/avif" />
          <img
            className="hero-photo"
            src={src.webp}
            alt=""
            decoding="async"
            style={snow ? { objectPosition: 'center 55%' } : undefined}
          />
        </picture>
      </div>
      <div className="hero-content">
        <div className="hero-eyebrow"><span className="dot"/>{headline.eyebrow}</div>
        <h1>{lines.map((l,i)=> <Fragment key={i}>{l}{i<lines.length-1 && <br/>}</Fragment>)}</h1>
        <p className="lede">{headline.lede}</p>
        <div className="hero-actions">
          {snow ? (
            <>
              <Link className="btn btn-primary" to={SNOW_STORY}>Les saken</Link>
              <Link className="btn-ghost on-dark" to="/loype">Se prepareringskartet →</Link>
              <Link className="btn-ghost on-dark" to="/skisentre">Skisentrene →</Link>
              <Link className="btn-ghost on-dark" to="/snovarsel">Snøvarsel →</Link>
            </>
          ) : campaignActive ? (
            <>
              <Link className="btn btn-primary" to="/bli-medlem">Meld deg inn for 99 kr</Link>
              <Link className="btn-ghost on-dark" to="/aktuelt/sak/medlemskap-99-kroner-bro-jonshogdi-2026">Les om kampanjen →</Link>
            </>
          ) : null}
          {!snow && <>
            <Link className={campaignActive ? 'btn-ghost on-dark' : 'btn btn-primary'} to="/turforslag">Se turforslag</Link>
            <Link className="btn-ghost on-dark" to="/vaer">Vær og føreforhold →</Link>
          </>}
        </div>
      </div>
    </section>
  );
};

export default Hero;

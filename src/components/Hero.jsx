import { Fragment, useState } from 'react';
import Link from './Link.jsx';
import { pickHeroImage, heroSources } from '../lib/hero-images.js';
import { seasonFor } from '../lib/season.js';
import EGNE_SAKER from '../data/aktuelt_saker.json';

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
  winter: { eyebrow: 'Vinter på Kvamskogen', title: 'Mer enn seksti km\nløypenett.', lede: 'Langrenn, skiturer og alpinbakker. Sjekk føremeldingene og været før du kjører oppover.' },
  summer: SUMMER_VARIANTS.mixed,
  autumn: { eyebrow: 'Høst på Kvamskogen', title: 'Klar luft og rolig\nvann i Kjelen.', lede: 'Mose, lyng og de første rim­morgenene. Sopp i skogen, og kvelder som blir mørke nok til å se stjerner.' },
};

export const SNOW_STORY_ID = 'sno-i-romjulen-2026';
const SNOW_TAKEOVER_UNTIL = new Date('2027-01-01T00:00:00+01:00');
export const snowTakeoverActive = (now = new Date()) => now < SNOW_TAKEOVER_UNTIL;
const SNOW_STORY = EGNE_SAKER.find(story => story.id === SNOW_STORY_ID);

const Hero = ({ season, weather }) => {
  const now = new Date();
  const seasonKey = HEADLINES[season] ? season : seasonFor(now);
  const mood = weather && SUMMER_VARIANTS[weather.mood] ? weather.mood : null;
  const h = seasonKey === 'summer' && mood ? SUMMER_VARIANTS[mood] : HEADLINES[seasonKey];

  const [pick] = useState(() => pickHeroImage(now));
  const snow = snowTakeoverActive(now);
  const src = snow ? { webp: SNOW_STORY.image } : heroSources(pick);
  const headline = snow ? {
    eyebrow: 'Værutsikter · 27. desember · arkivfoto',
    title: SNOW_STORY.title,
    lede: 'Sludd og regn først, så kan nedbøren gå over i snø tirsdag og onsdag. På nyttårsaften er det varslet kaldt og tørt vær – kanskje får vi et flott vinterlandskap!',
  } : h;
  const lines = headline.title.split('\n');
  return (
    <section className="hero">
      <div className="hero-bg">
        <picture>
          {src.avif && <source srcSet={src.avif} type="image/avif" />}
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
              <Link className="btn btn-primary" to={`/aktuelt/sak/${SNOW_STORY_ID}`}>Les snøsaken</Link>
              <Link className="btn-ghost on-dark" to="/loype">Se prepareringskartet →</Link>
              <Link className="btn-ghost on-dark" to="/skisentre">Skisentrene →</Link>
              <Link className="btn-ghost on-dark" to="/snovarsel">Snøvarsel →</Link>
            </>
          ) : null}
          {!snow && <>
            <Link className="btn btn-primary" to="/turforslag">Se turforslag</Link>
            <Link className="btn-ghost on-dark" to="/vaer">Vær og føreforhold →</Link>
          </>}
        </div>
      </div>
    </section>
  );
};

export default Hero;

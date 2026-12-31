import Icon from './Icons.jsx';
import Link from './Link.jsx';
import { isWinterTourSeason } from '../lib/season.js';

const SHORTCUTS = [
  {
    icon: 'snowflake',
    title: 'Er løypene kjørt?',
    text: 'Direkte prepareringskart og siste føremeldinger fra løypekjørerne.',
    action: 'Se løypestatus',
    to: '/loype',
  },
  {
    icon: 'map',
    title: 'Turforslag',
    text: 'Lavlandsløypen, fjellturer, utsiktspunkt og korte turer i området.',
    action: 'Se turer',
    to: '/turforslag',
  },
  {
    icon: 'cloud',
    title: 'Vær',
    text: 'Sjekk været før du kjører opp eller planlegger turen.',
    action: 'Se varsel',
    to: '/vaer',
  },
  {
    icon: 'heart',
    title: 'Marked',
    text: 'Kjøp, selg, lei ut eller gi bort lokalt på Kvamskogen.',
    action: 'Se markedet',
    to: '/marked',
  },
  {
    icon: 'calendar',
    title: 'Aktiviteter',
    text: 'Se hva som skjer på Kvamskogen – turer, markeder, kurs og familiedager.',
    action: 'Se aktiviteter',
    to: '/aktiviteter',
  },
];

const HomeShortcuts = () => (
  <section className="home-shortcuts" aria-label="Snarveier">
    <div className="container">
      <div className="home-shortcuts-head">
        <div>
          <div className="eyebrow summer"><span className="dot"/>Start her</div>
          <h2>Velg det du kom for.</h2>
        </div>
        <p>De viktigste inngangene for skiløyper, tur, vær, aktiviteter og lokale annonser.</p>
      </div>
      <div className="home-shortcuts-grid">
        {SHORTCUTS.map((item) => (
          <Link
            className="home-shortcut"
            key={item.to}
            to={item.to}
          >
            <span className="home-shortcut-icon"><Icon name={item.icon} size={22}/></span>
            <span className="home-shortcut-title">{item.title}</span>
            <span className="home-shortcut-text">{item.to === "/turforslag" && isWinterTourSeason() ? "Skiturer, familieturer og toppturer. Har du vært på tur i dag? Del et tips!" : item.text}</span>
            <span className="home-shortcut-action">{item.action} <Icon name="arrow-right" size={15}/></span>
          </Link>
        ))}
      </div>
    </div>
  </section>
);

export default HomeShortcuts;

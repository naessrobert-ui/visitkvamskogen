import { useEffect, useState } from 'react';
import Link from './Link.jsx';
import EGNE_SAKER from '../data/aktuelt_saker.json';
import { todayDateKey } from '../lib/activityVisibility.js';
import { formatDate, SAK_PATH_PREFIX } from '../lib/aktueltFeed.js';
import SkiTrails from './SkiTrails.jsx';
import { formatReportTime, loadTrailReports, reportImageUrl, reportIsOld } from '../lib/trailReports.js';
import '../styles/trail-reports.css';

const trailStory = EGNE_SAKER.find((story) => story.trailReport);

const TrailReports = () => {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [clock, setClock] = useState(Date.now());

  useEffect(() => {
    const controller = new AbortController();
    let inFlight = false;
    const refresh = async () => {
      if (inFlight) return;
      inFlight = true;
      try {
        const next = await loadTrailReports(controller.signal);
        if (!controller.signal.aborted) { setReports(next); setError(''); }
      } catch (err) {
        if (!controller.signal.aborted) setError(err.message || 'Kunne ikke hente føremeldinger.');
      } finally {
        inFlight = false;
        if (!controller.signal.aborted) { setLoading(false); setClock(Date.now()); }
      }
    };
    setLoading(true);
    refresh();
    const interval = window.setInterval(refresh, 60000);
    return () => { controller.abort(); window.clearInterval(interval); };
  }, [attempt]);

  return (
    <>
    <SkiTrails embedded/>
    <section className="section trail-reports-page" id="foremeldinger">
      <div className="container">
        <header className="trail-reports-header">
          <div className="eyebrow winter"><span className="dot"/>Fra løypekjørerne</div>
          <h2>Føremeldinger</h2>
          <p className="lede">Meldinger fra dem som preparerer løypene på Kvamskogen.</p>
          <div className="trail-reports-links">
            <Link className="btn-ghost" to="/webkamera">Webkamera</Link>
            <Link className="btn-ghost" to="/vaer">Værvarsel</Link>
            <Link className="btn-ghost" to="/snovarsel">Snøvarsel</Link>
          </div>
        </header>

        <div aria-live="polite" aria-busy={loading}>
          {loading && <p>Henter føremeldinger …</p>}
          {error && <div className="trail-report-notice" role="status">
            <p>{error} {reports.length > 0 && 'Meldingene nedenfor er fra sist vi fikk kontakt.'}</p>
            <button className="btn-ghost" onClick={() => setAttempt((value) => value + 1)}>Prøv igjen</button>
          </div>}
          {!loading && reports.length === 0 && trailStory && (
            <article className="trail-report-card latest">
              <div className="trail-report-meta">
                <span className="trail-report-badge">Føremelding</span>
                <time dateTime={trailStory.date}>{formatDate(trailStory.date)}</time>
              </div>
              <h2>{trailStory.title}</h2>
              {trailStory.date < todayDateKey(new Date(clock)) && <p className="trail-report-age">Forholdene kan ha endret seg siden meldingen ble lagt ut.</p>}
              <p className="trail-report-body">{trailStory.lede}</p>
              <Link className="btn-ghost" to={SAK_PATH_PREFIX + trailStory.id}>Les hele føremeldingen →</Link>
            </article>
          )}
          {!loading && !error && reports.length === 0 && !trailStory && <div className="trail-report-empty">
            <h3>Ingen føremeldinger ennå denne sesongen</h3>
            <p>Når løypekjørerne melder om forholdene, kommer meldingen her. Prepareringskartet over viser uansett hva som er kjørt.</p>
          </div>}

          {reports.map((report, index) => (
            <article className={`trail-report-card${index === 0 ? ' latest' : ''}`} key={report.id}>
              <div className="trail-report-meta">
                <span className="trail-report-badge">{index === 0 ? 'Siste melding' : 'Tidligere melding'}</span>
                <span>{report.area}</span>
              </div>
              <h2>{report.title}</h2>
              <p className="trail-report-observed">Forhold observert <time dateTime={report.observed_at}>{formatReportTime(report.observed_at)}</time></p>
              {reportIsOld(report, clock) && <p className="trail-report-age">Meldingen er over ett døgn gammel. Forholdene kan ha endret seg.</p>}
              <p className="trail-report-body">{report.text}</p>
              {report.images?.length > 0 && <div className={`trail-report-photos count-${Math.min(report.images.length, 3)}`}>
                {report.images.map((image) => (
                  <a key={image.id} href={reportImageUrl(image)} target="_blank" rel="noopener">
                    <img src={reportImageUrl(image)} width={image.width} height={image.height} loading="lazy"
                      alt={`Bilde fra løypekjører: ${report.area}`}/>
                  </a>
                ))}
              </div>}
              <footer>Innrapportert av løypekjører · Publisert <time dateTime={report.published_at}>{formatReportTime(report.published_at)}</time></footer>
            </article>
          ))}
        </div>
      </div>
    </section>
    </>
  );
};

export default TrailReports;

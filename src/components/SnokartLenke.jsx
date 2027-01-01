import Link from './Link.jsx';

const SnokartLenke = () => (
  <section className="section tight snovarsel-lenke-wrap">
    <div className="container">
      <Link to="/snokart/" className="snovarsel-lenke">
        <span className="snovarsel-lenke-ikon" aria-hidden="true">❄️</span>
        <span className="snovarsel-lenke-tekst">
          <strong>Snøkart: hvor ligger snøen?</strong>
          <span>Klikk på terrenget og se snødybde, nysnø og prognose fra dalene til fjelltoppene.</span>
        </span>
        <span className="snovarsel-lenke-pil" aria-hidden="true">→</span>
      </Link>
    </div>
  </section>
);
export default SnokartLenke;

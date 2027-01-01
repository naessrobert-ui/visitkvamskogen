import { useEffect, useRef, useState } from 'react';
import PageIntro from './PageIntro.jsx';
import {SnowDepthTable} from './SnowOverview.jsx';

const Snokart = () => {
  const iframe = useRef(null);
  const initialPlace = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('sted') === 'byrkjefjell' ? '?sted=byrkjefjell' : '';
  const [height, setHeight] = useState(1300);
  useEffect(() => {
    const onSize = (event) => {
      if (event.origin !== window.location.origin || event.source !== iframe.current?.contentWindow) return;
      if (event.data?.type !== 'visit-snokart-size' || !Number.isFinite(event.data.height)) return;
      setHeight(Math.min(5000, Math.max(500, Math.ceil(event.data.height))));
    };
    window.addEventListener('message',onSize);
    return () => window.removeEventListener('message',onSize);
  }, []);
  return (
    <>
      <PageIntro eyebrow="Vinter · Snø og skiføre" title="Hvor ligger snøen?" text="Interaktivt snøkart fra seNorge. Klikk på et sted eller i terrenget for å se snødybde, nysnø, snøens vanninnhold i forhold til normalen og prognoser. Tallene er modellberegninger, ikke punktmålinger."/>
      <section style={{maxWidth:1500,margin:'0 auto',width:'100%'}}>
        <iframe ref={iframe} title="Interaktivt snøkart for Kvamskogen" src={'/assets/snokart/index.html'+initialPlace} style={{border:0,width:'100%',height,display:'block'}}/>
        <noscript>For å bruke snøkartet må JavaScript være aktivert.</noscript>
      </section>
      <SnowDepthTable/>
    </>
  );
};
export default Snokart;

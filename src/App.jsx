import React, {useEffect, useRef, useState} from 'react';
import {stores, contact} from './stores';
import Icon from './Icon';
import Nav from './Nav';
import GlassDialog, {openDialog} from './GlassDialog';
import Stores from './Directory';
import {Contact, Footer} from './Contact';
import Feedback from './Feedback';
import {useIstanbulMinutes, distanceKm, formatDistance} from './hours';
import {prefersReducedMotion} from './motion';

const geoMessages = {
  loading: 'Konumunuz alınıyor…',
  denied: 'Konum izni kapalı.',
  failed: 'Konumunuz bulunamadı.',
};

function useNearestStore() {
  const [geo, setGeo] = useState({state:'idle'});
  const locate = event => {
    // Without geolocation the link simply scrolls to the store list.
    if (!navigator.geolocation) return;
    event.preventDefault();
    if (geo.state === 'loading') return;
    setGeo({state:'loading'});
    navigator.geolocation.getCurrentPosition(position => {
      const here = {lat:position.coords.latitude, lng:position.coords.longitude};
      const [nearest] = stores.map(store => ({store, km:distanceKm(here, store)})).sort((a, b) => a.km - b.km);
      setGeo({state:'done', id:nearest.store.id, text:`Size en yakın mağaza ${nearest.store.short}, yaklaşık ${formatDistance(nearest.km)}.`});
      const target = document.getElementById(`magaza-${nearest.store.id}`);
      if (target) {
        target.scrollIntoView({behavior:prefersReducedMotion() ? 'auto' : 'smooth', block:'center'});
        target.focus({preventScroll:true});
      }
    }, error => setGeo({state:error.code === 1 ? 'denied' : 'failed'}), {timeout:10000, maximumAge:300000});
  };
  const message = geo.state === 'done' ? geo.text : geoMessages[geo.state] || '';
  return {
    nearestId:geo.state === 'done' ? geo.id : null,
    busy:geo.state === 'loading',
    failed:geo.state === 'denied' || geo.state === 'failed',
    message, locate,
  };
}

function Partner() {
  return <div className="partner">
    <svg aria-hidden="true" width="26" height="26" viewBox="0 0 32 32">
      <circle cx="16" cy="16" r="16" fill="#e60000" />
      <path fill="white" d="M23.8 3.9C16.2 3.4 6.6 9.6 6.6 18.2a9.5 9.5 0 1 0 11.3-9.3c.4-2.2 2.9-4.3 5.9-5Z" />
    </svg>
    <strong>vodafone</strong><span>Business Partner</span>
  </div>;
}

function Hero({finder}) {
  const art = useRef(null);
  // The scene settles as soon as the pointer rests. Touch and keyboard navigation stay still.
  const shift = event => {
    if (event.pointerType !== 'mouse' || prefersReducedMotion()) return;
    const box = event.currentTarget.getBoundingClientRect();
    const dx = (event.clientX - box.left) / box.width - .5;
    const dy = (event.clientY - box.top) / box.height - .5;
    art.current.style.setProperty('--offset', `translate(${dx * 14}px, ${dy * 12}px)`);
  };
  return <section className="hero wrap" aria-labelledby="hero-title" onPointerMove={shift}
    onPointerLeave={() => art.current.style.removeProperty('--offset')}>
    <picture ref={art} className="hero-art" aria-hidden="true">
      <source media="(max-width: 760px)" srcSet="/art/zanes-mobile.webp" width="1080" height="1296" />
      <img src="/art/zanes.webp" srcSet="/art/zanes.webp 1890w, /art/zanes-wide.webp 3780w"
        sizes="(max-width: 1600px) 125vw, 1980px"
        width="1890" height="1008" fetchPriority="high" alt="" />
    </picture>
    <div className="hero-copy">
      <Partner />
      <h1 id="hero-title">Hep bağlı.<br /><span>Hep yakın.</span></h1>
      <div className="hero-side">
        <p className="lede">Telefon, aksesuar ve Vodafone işlemleriniz için İstanbul’un iki yakasında 6&nbsp;mağazayla yanınızdayız.</p>
        <div className="actions">
          <a className="btn btn-primary" href="#magazalar" onClick={finder.locate} aria-busy={finder.busy}>
            <Icon name={finder.busy ? 'locate' : 'pin'} />En yakın mağaza
          </a>
          <a className="btn glass" href={contact.phoneHref}><Icon name="phone" />Bizi arayın</a>
        </div>
        <p className="geo-message" role="status">{finder.message}
          {finder.failed && <> <a href="#magazalar">Tüm mağazalar</a></>}
        </p>
      </div>
    </div>
  </section>;
}

const services = [
  {title:'Akıllı telefonlar', art:'phone', tag:'5G uyumlu modeller', text:'5G uyumlu telefonları mağazada karşılaştırın. Peşin fiyatlar ve Vodafone faturanıza ek taksit seçenekleri için bizi arayın.'},
  {title:'Aksesuarlar', art:'buds', tag:'Kulaklık, kılıf ve şarj', text:'Telefonunuza uygun kılıf, ekran koruyucu, hızlı şarj cihazı ve kulaklıkları mağazalarımızda inceleyin.'},
  {title:'Vodafone işlemleri', art:'sim', tag:'Yeni hat ve numara taşıma', text:'Yeni hat, numara taşıma, tarife yenileme, ev interneti ve fatura işlemlerinizde ekibimizden yüz yüze destek alın.'},
];

function Service({service}) {
  const dialog = useRef(null);
  const [ready, setReady] = useState(false);
  useEffect(() => { setReady(!!dialog.current.showModal); }, []);
  const {art, title, tag, text} = service;
  const picture = <img src={`/art/${art}.webp`} width="100" height="100" alt="" />;
  return <li className="service glass">
    <button type="button" disabled={!ready} aria-haspopup="dialog" onClick={event => openDialog(event, dialog.current)}>
      {picture}
      <span className="service-copy"><strong>{title}</strong><span>{tag}</span></span>
      <span className="round glass"><Icon name="arrow" /></span>
    </button>
    {!ready && <p>{text}</p>}
    <GlassDialog dialogRef={dialog} className="service-detail" aria-labelledby={art + '-title'}>
      <div className="service-visual" aria-hidden="true">
        <img className="service-orbit" src="/art/mood-loop.webp" loading="lazy" width="1440" height="900" alt="" />
        {picture}
      </div>
      <h3 id={art + '-title'}>{title}</h3>
      <p>{text}</p>
      <div className="actions">
        <a className="btn btn-primary" href="#magazalar" onClick={() => dialog.current.close()}><Icon name="pin" />Mağazalar</a>
        <a className="btn glass" href={contact.phoneHref}><Icon name="phone" />Bizi arayın</a>
      </div>
    </GlassDialog>
  </li>;
}

function Services() {
  return <section className="wrap services" id="hizmetler" aria-label="Hizmetler">
    <ul>{services.map(service => <Service key={service.art} service={service} />)}</ul>
  </section>;
}

export default function App() {
  const finder = useNearestStore();
  const now = useIstanbulMinutes();
  return <>
    <a className="skip" href="#ana-icerik">İçeriğe geç</a>
    <Nav />
    <main id="ana-icerik" tabIndex={-1}>
      <div className="opening" id="anasayfa">
        <Hero finder={finder} />
        <Services />
      </div>
      <Stores nearestId={finder.nearestId} now={now} />
      <Feedback />
      <Contact />
    </main>
    <Footer />
  </>;
}

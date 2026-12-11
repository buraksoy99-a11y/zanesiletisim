import React, {useEffect, useRef, useState} from 'react';
import {stores, sides, contact} from './stores';
import Icon from './Icon';
import Nav, {Brand, sections} from './Nav';
import GlassDialog, {openDialog} from './GlassDialog';
import {TrainSprite} from './Train';
import Feedback from './Feedback';
import {useIstanbulMinutes, storeStatus, clockDigits, openSummary, distanceKm, formatDistance} from './hours';
import {prefersReducedMotion} from './motion';

const mapsUrl = store => `https://www.google.com/maps/dir/?api=1&destination=${store.maps}`;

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
      {picture}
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

function Station({store, index, now, nearest, hot, onHot}) {
  const status = now === null ? null : storeStatus(store, now);
  return <li className={`station${nearest ? ' is-nearest' : ''}${hot ? ' is-hot' : ''}`} id={`magaza-${store.id}`} tabIndex={-1}
    onPointerEnter={() => onHot(store.id)} onPointerLeave={() => onHot(null)}
    onFocus={() => onHot(store.id)} onBlur={() => onHot(null)}>
    <span className="n" aria-hidden="true">{index + 1}</span>
    <h3>{store.short}{nearest && <span className="nearest-tag">Size en yakın</span>}</h3>
    <div className="store-meta">
      <p className={`status${status ? (status.open ? ' is-open' : ' is-closed') : ''}`}>{status ? status.text : ' '}</p>
      <p className="hours">{store.open} – {store.close}</p>
    </div>
    <address>{store.street}, {store.area}</address>
    <a className="directions" href={mapsUrl(store)} target="_blank" rel="noopener noreferrer" aria-label={`${store.name} için yol tarifi (yeni sekmede açılır)`}><Icon name="external" /><span>Yol tarifi</span></a>
  </li>;
}

function Stores({nearestId, now}) {
  const [hotId, setHotId] = useState(null);
  const digits = now === null ? null : clockDigits(now);
  return <section className="section stores wrap" id="magazalar" aria-labelledby="stores-title">
    <div className="sec-head">
      <div><p className="kicker">Mağazalar</p><h2 id="stores-title">İki yakada 6 mağaza.</h2></div>
      <p className="sec-lede stores-caption">{digits === null
        ? 'Avrupa Yakası’nda dört, Anadolu Yakası’nda iki mağazamız var.'
        : `İstanbul’da saat ${digits.slice(0, 2)}:${digits.slice(2)}. ${openSummary(now)}`}</p>
    </div>
    <div className="stores-panel glass">
      <div className="stores-grid">
        <div className="store-lists">
          {sides.map(side => <div className="side" key={side.id}>
            <p className="side-name" id={`yaka-${side.id}`}>{side.label}</p>
            <ol aria-labelledby={`yaka-${side.id}`}>
              {stores.filter(store => store.side === side.id).map(store => <Station key={store.id} store={store} index={stores.indexOf(store)} now={now}
                nearest={store.id === nearestId} hot={store.id === hotId} onHot={setHotId} />)}
            </ol>
          </div>)}
        </div>
        <div className="map">
          <svg viewBox="300 0 520 520" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
            <defs>
              <pattern id="districts" width="7" height="7" patternUnits="userSpaceOnUse">
                <circle cx="3" cy="3" r="1.6" fill="#ca8489" />
              </pattern>
            </defs>
            <path fill="url(#districts)" d="M0 40Q280 5 522 42L591 58Q550 137 536 202T506 319Q489 332 463 324T392 313Q411 318 444 333T502 343L476 391Q407 391 358 409T0 453ZM630 58L703 26Q900 57 1000 32V500Q806 493 698 454T497 401L527 346Q551 301 558 217T630 58Z" />
          </svg>
          <span className="water" aria-hidden="true">Karadeniz</span>
          <span className="water" aria-hidden="true">Marmara Denizi</span>
          {stores.map((store, i) => {
            const closed = now !== null && !storeStatus(store, now).open;
            return <a key={store.id} className={`pin${closed ? ' is-closed' : ''}${store.id === nearestId ? ' is-nearest' : ''}${store.id === hotId ? ' is-hot' : ''}`}
              style={{'--mx':store.mx, '--my':store.my}}
              href={mapsUrl(store)} target="_blank" rel="noopener noreferrer" aria-label={`${store.name} haritada, yol tarifi (yeni sekmede açılır)`}
              onPointerEnter={() => setHotId(store.id)} onPointerLeave={() => setHotId(null)}
              onFocus={() => setHotId(store.id)} onBlur={() => setHotId(null)}>{i + 1}</a>;
          })}
        </div>
      </div>
    </div>
  </section>;
}

function Contact() {
  return <section className="contact" id="iletisim" aria-labelledby="contact-title">
    <img className="contact-art" loading="lazy" alt="" width="1720" height="774" src="/art/contact.webp" />
    <div className="contact-inner wrap">
      <h2 id="contact-title">Bize ulaşın.</h2>
      <p>Aklınızdaki telefonun fiyatını ve stok durumunu mağazaya gelmeden önce bize sorun.</p>
      <div className="actions">
        <a className="btn big-phone" href={contact.phoneHref} aria-label={`${contact.phone} numarasını arayın`}><Icon name="phone" />{contact.phone}</a>
        <a className="btn glass" href={`mailto:${contact.email}`}><Icon name="mail" />{contact.email}</a>
      </div>
      <address>{contact.address.join(', ')}</address>
    </div>
  </section>;
}

function Footer() {
  return <footer className="footer">
    <div className="wrap">
      <div className="foot-top">
        <div className="foot-brand">
          <Brand />
          <p>25 yıldır aynı güvenle.</p>
        </div>
        <div className="foot-cols">
          {sides.map(side => <div key={side.id}><p className="foot-h">{side.label}</p><ul>
            {stores.filter(store => store.side === side.id).map(store => <li key={store.id}><a href={mapsUrl(store)} target="_blank" rel="noopener noreferrer">{store.short}</a></li>)}
          </ul></div>)}
          <div><p className="foot-h">İletişim</p><ul><li><a href={contact.phoneHref}>{contact.phone}</a></li><li>Mecidiyeköy, Şişli</li></ul></div>
          <div><p className="foot-h">Sayfa</p><ul>{sections.map(([href, label]) => <li key={href}><a href={href}>{label}</a></li>)}</ul></div>
        </div>
      </div>
      <p className="footer-legal">© 2026 Zanes İletişim. Tüm hakları saklıdır. Vodafone Business Partner.</p>
    </div>
  </footer>;
}

export default function App() {
  const finder = useNearestStore();
  const now = useIstanbulMinutes();
  return <>
    <TrainSprite />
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

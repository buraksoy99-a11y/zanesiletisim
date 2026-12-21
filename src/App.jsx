import React, {useEffect, useState} from 'react';
import {stores} from './stores';
import Nav from './Nav';
import Stage from './Stage';
import Hero from './Hero';
import Layers from './Layers';
import Branches from './Branches';
import Feedback from './Feedback';
import {Contact, Footer} from './Contact';
import {tell} from './stage-state';
import {useIstanbulMinutes, distanceKm, formatDistance, clockDigits, openSummary} from './hours';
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
      setGeo({state:'done', id:nearest.store.id, distance:formatDistance(nearest.km), text:`Size en yakın mağaza ${nearest.store.short}, yaklaşık ${formatDistance(nearest.km)}.`});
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
    distance:geo.distance ?? null,
    message, locate,
  };
}

export default function App() {
  useEffect(() => document.documentElement.classList.add('ready'), []);
  const finder = useNearestStore();
  const now = useIstanbulMinutes();
  // The lock screen shows the real time in Istanbul and how many stores are open.
  useEffect(() => {
    if (now === null) return;
    const digits = clockDigits(now);
    tell({
      time:`${digits.slice(0, 2)}:${digits.slice(2)}`, summary:openSummary(now),
      date:new Intl.DateTimeFormat('tr-TR', {timeZone:'Europe/Istanbul', day:'numeric', month:'long', weekday:'long'}).format(new Date()),
    });
  }, [now]);
  return <>
    <a className="skip" href="#ana-icerik">İçeriğe geç</a>
    <Stage />
    <Nav />
    <main id="ana-icerik" tabIndex={-1}>
      <Hero finder={finder} />
      <Layers />
      <Branches finder={finder} now={now} />
      <Feedback />
      <Contact />
    </main>
    <Footer />
  </>;
}

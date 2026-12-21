import React, {useEffect, useRef, useState} from 'react';
import {tell} from './stage-state';
import {Slot} from './Stage';
import {prefersReducedMotion} from './motion';

const layers = [
  {id:'telefon', title:'Telefon', text:'5G uyumlu telefonları mağazada yan yana karşılaştırın. Peşin fiyatlar ve Vodafone faturanıza ek taksit seçenekleri için bizi arayın.'},
  {id:'aksesuar', title:'Aksesuar', text:'Telefonunuza uygun kılıf, ekran koruyucu, hızlı şarj cihazı ve kulaklıkları mağazalarımızda inceleyin.'},
  {id:'hat', title:'Vodafone hattı', text:'Yeni hat, numara taşıma, tarife yenileme, ev interneti ve fatura işlemlerinizde ekibimizden yüz yüze destek alın.'},
];
const labels = [['koruyucu', 'Ekran koruyucu'], ['kilif', 'Kılıf'], ['sarj', 'Şarj'], ['kulaklik', 'Kulaklık']];

// Short landscape screens have no room to pin the section, so there all three texts simply follow each other.
const isPinned = section => getComputedStyle(section.firstElementChild).position === 'sticky';

export default function Layers() {
  const track = useRef(null), last = useRef({}), [active, setActive] = useState(0);
  const go = (i, behavior = prefersReducedMotion() ? 'auto' : 'smooth') => {
    if (!isPinned(track.current)) return track.current.querySelectorAll('li')[i].scrollIntoView({behavior, block:'center'});
    const box = track.current.getBoundingClientRect();
    scrollTo({top:scrollY + box.top + (box.height - innerHeight) * (i + .5) / 3, behavior});
  };
  useEffect(() => {
    const update = () => {
      const pinned = isPinned(track.current), before = last.current;
      // Turning the phone changes the height of this section; stay with the service that was being read.
      if (before.reading && (before.width !== innerWidth || before.pinned !== pinned)) {
        last.current = {...before, width:innerWidth, pinned};
        return go(before.active, 'instant');
      }
      const box = track.current.getBoundingClientRect(), room = box.height - innerHeight;
      const passed = () => [...track.current.querySelectorAll('li')].filter(li => li.getBoundingClientRect().top < innerHeight * .5).length - 1;
      const now = Math.min(2, Math.max(0, pinned ? Math.floor(-box.top / room * 3) : passed()));
      last.current = {active:now, pinned, width:innerWidth, reading:box.top < innerHeight / 2 && box.bottom > innerHeight / 2};
      setActive(now);
    };
    update();
    addEventListener('scroll', update, {passive:true}); addEventListener('resize', update);
    return () => { removeEventListener('scroll', update); removeEventListener('resize', update); };
  }, []);
  useEffect(() => tell({layer:active}), [active]);
  return <section className="layers" id="hizmetler" ref={track} aria-labelledby="layers-title">
    <div className="layers-view">
      <div className="layers-copy">
        <h2 id="layers-title">Telefonunuz ve etrafındaki her şey.</h2>
        <ul>{layers.map((layer, i) => <li key={layer.id} className={active === i ? 'is-active' : ''}>
          <h3><button type="button" aria-current={active === i ? 'step' : undefined} onClick={() => go(i)}>{layer.title}</button></h3>
          <div className="layer-text"><p>{layer.text}</p></div>
        </li>)}</ul>
      </div>
      <Slot id="layers">{labels.map(([key, text]) => <span key={key} className={`tag tag-${key}`} data-label={key}>{text}</span>)}</Slot>
    </div>
  </section>;
}

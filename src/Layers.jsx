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
  const track = useRef(null), [active, setActive] = useState(0);
  useEffect(() => {
    const update = () => {
      if (!isPinned(track.current)) {
        const passed = [...track.current.querySelectorAll('li')].filter(li => li.getBoundingClientRect().top < innerHeight * .5).length;
        return setActive(Math.max(0, passed - 1));
      }
      const box = track.current.getBoundingClientRect(), room = box.height - innerHeight;
      if (room <= 0) return;
      setActive(Math.min(2, Math.max(0, Math.floor(-box.top / room * 3))));
    };
    update();
    addEventListener('scroll', update, {passive:true}); addEventListener('resize', update);
    return () => { removeEventListener('scroll', update); removeEventListener('resize', update); };
  }, []);
  useEffect(() => tell({layer:active}), [active]);
  const go = i => {
    if (!isPinned(track.current)) return track.current.querySelectorAll('li')[i].scrollIntoView({behavior:prefersReducedMotion() ? 'auto' : 'smooth', block:'center'});
    const box = track.current.getBoundingClientRect();
    scrollTo({top:scrollY + box.top + (box.height - innerHeight) * (i + .5) / 3, behavior:prefersReducedMotion() ? 'auto' : 'smooth'});
  };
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

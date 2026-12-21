import React, {useEffect, useState} from 'react';
import {contact} from './stores';
import {stage, tell} from './stage-state';
import {Slot} from './Stage';
import Icon from './Icon';

const finishes = [['gumus', 'Gümüş'], ['gece', 'Gece'], ['bogaz', 'Boğaz'], ['kum', 'Kum']];

function Partner() {
  return <p className="partner">
    <svg aria-hidden="true" viewBox="0 0 32 32"><circle cx="16" cy="16" r="16" fill="#fff" /><path fill="#e60000" d="M23.8 3.9C16.2 3.4 6.6 9.6 6.6 18.2a9.5 9.5 0 1 0 11.3-9.3c.4-2.2 2.9-4.3 5.9-5Z" /></svg>
    Vodafone Business Partner
  </p>;
}

export default function Hero({finder}) {
  const [finish, setFinish] = useState('gumus'), [flipped, setFlipped] = useState(false);
  useEffect(() => { stage.onFlip = value => { setFlipped(value); tell({flipped:value}); }; }, []);
  return <section className="hero" id="anasayfa" aria-labelledby="hero-title">
    <h1 id="hero-title"><span className="line"><span>Hep</span> <span>bağlı.</span></span> <span className="line"><span>Hep</span> <span>yakın.</span></span></h1>
    <Slot id="hero" />
    <div className="hero-copy">
      <Partner />
      <p className="lede">Telefon, aksesuar ve Vodafone işlemleriniz için İstanbul’un iki yakasında 6&nbsp;mağazayla yanınızdayız.</p>
      <div className="actions">
        <a className="btn btn-white" href="#magazalar" onClick={finder.locate} aria-busy={finder.busy}><Icon name={finder.busy ? 'locate' : 'pin'} />En yakın mağaza</a>
        <a className="btn btn-line" href={contact.phoneHref}><Icon name="phone" />Bizi arayın</a>
      </div>
      <p className="geo-message" role="status">{finder.message}{finder.failed && <> <a href="#magazalar">Tüm mağazalar</a></>}</p>
    </div>
    <div className="finish">
      <fieldset>
        <legend>Telefonun rengi</legend>
        {finishes.map(([id, label]) => <label key={id} className={`swatch swatch-${id}`} title={label}>
          <input type="radio" name="renk" value={id} checked={finish === id} onChange={() => { setFinish(id); tell({finish:id}); }} /><span className="sr-only">{label}</span>
        </label>)}
      </fieldset>
      <button type="button" className="flip" aria-pressed={flipped} onClick={() => stage.onFlip(!flipped)}><Icon name="turn" />{flipped ? 'Önünü çevir' : 'Arkasını çevir'}</button>
    </div>
  </section>;
}

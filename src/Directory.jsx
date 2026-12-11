import React, {useState} from 'react';
import Icon from './Icon';
import {stores, sides, mapsUrl} from './stores';
import {storeStatus, clockDigits, openSummary} from './hours';
import Sculpture from './Sculpture';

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
    <a className="directions" href={mapsUrl(store)} target="_blank" rel="noopener noreferrer" aria-label={`${store.name} için yol tarifi (yeni sekmede açılır)`}><span>Yol tarifi</span><Icon name="arrow" /></a>
  </li>;
}

function City({nearestId, now, hotId, setHotId}) {
  return <Sculpture scene="city">
    <div className="map">
      <img src="/art/istanbul.webp" alt="" width="1450" height="1116" loading="lazy" />
      {stores.map((store, i) => {
        const closed = now !== null && !storeStatus(store, now).open;
        return <a key={store.id} className={`pin${closed ? ' is-closed' : ''}${store.id === nearestId ? ' is-nearest' : ''}${store.id === hotId ? ' is-hot' : ''}`}
          style={{'--mx':store.mx, '--my':store.my}}
          href={mapsUrl(store)} target="_blank" rel="noopener noreferrer" aria-label={`${store.name} haritada, yol tarifi (yeni sekmede açılır)`}
          onPointerEnter={() => setHotId(store.id)} onPointerLeave={() => setHotId(null)}
          onFocus={() => setHotId(store.id)} onBlur={() => setHotId(null)}><span><b>{i + 1}</b></span></a>;
      })}
      {hotId && <span aria-hidden="true" key={hotId} className="map-caption glass">{stores.find(store => store.id === hotId)?.short}</span>}
    </div>
  </Sculpture>;
}

export default function Stores({nearestId, now}) {
  const [hotId, setHotId] = useState(null);
  const digits = now === null ? null : clockDigits(now);
  return <section className="stores" id="magazalar" aria-labelledby="stores-title">
    <div className="wrap chapter">
      <div className="city-intro">
        <p className="kicker"><Icon name="pin" />Mağazalar</p>
        <h2 id="stores-title">İki yakada <span>6 mağaza.</span></h2>
        <p className="stores-caption">{digits === null
          ? 'Avrupa Yakası’nda dört, Anadolu Yakası’nda iki mağazamız var.'
          : <>İstanbul’da saat {digits.slice(0, 2)}:{digits.slice(2)}. {openSummary(now)}</>}</p>
        <City {...{nearestId, now, hotId, setHotId}} />
      </div>
      <div className="directory glass">
        {sides.map(side => <div className="side" key={side.id}>
          <h3 className="side-name" id={`yaka-${side.id}`}>{side.label}</h3>
          <ol aria-labelledby={`yaka-${side.id}`}>
            {stores.filter(store => store.side === side.id).map(store => <Station key={store.id} store={store} index={stores.indexOf(store)} now={now}
              nearest={store.id === nearestId} hot={store.id === hotId} onHot={setHotId} />)}
          </ol>
        </div>)}
      </div>
    </div>
  </section>;
}

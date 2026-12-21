import React, {useEffect, useState} from 'react';
import {stores, sides, mapsUrl} from './stores';
import {storeStatus, clockDigits, openSummary} from './hours';
import {tell} from './stage-state';
import {Slot} from './Stage';
import Icon from './Icon';

function Row({store, index, now, nearest, distance, on, pick}) {
  const status = now === null ? null : storeStatus(store, now);
  return <li className={`station${on ? ' is-on' : ''}${nearest ? ' is-nearest' : ''}`} id={`magaza-${store.id}`} tabIndex={-1}
    onPointerEnter={e => e.pointerType === 'mouse' && pick(store.id)} onFocus={() => pick(store.id)} onClick={() => pick(store.id)}>
    <span className="n" aria-hidden="true">{index + 1}</span>
    <div className="station-body">
      <h4>{store.short}</h4>
      {nearest && <p className="nearest-tag">Size en yakın{distance ? `, yaklaşık ${distance}` : ''}</p>}
      <address>{store.street}, {store.area.replace(' / ', '\u00a0/\u00a0')}</address>
    </div>
    <div className="store-meta">
      <p className="hours">{store.open} – {store.close}</p>
      <p className={`status${status ? (status.open ? ' is-open' : ' is-closed') : ''}`}>{status ? status.text : ' '}</p>
    </div>
    <a className="directions" href={mapsUrl(store)} target="_blank" rel="noopener noreferrer" aria-label={`${store.name} için yol tarifi (yeni sekmede açılır)`}>Yol tarifi</a>
  </li>;
}

export default function Branches({now, finder}) {
  const [storeId, setStoreId] = useState(null);
  const digits = now === null ? null : clockDigits(now), picked = stores.find(s => s.id === storeId);
  useEffect(() => { if (finder.nearestId) setStoreId(finder.nearestId); }, [finder.nearestId]);
  useEffect(() => {
    const store = stores.find(s => s.id === storeId);
    tell({storeId, nearestId:finder.nearestId, distance:storeId && storeId === finder.nearestId ? finder.distance : null, status:store && now !== null ? storeStatus(store, now) : null});
  }, [storeId, now, finder.nearestId, finder.distance]);
  return <section className="stores" id="magazalar" aria-labelledby="stores-title">
    <div className="stores-list">
      <h2 id="stores-title">İki yakada 6&nbsp;mağaza.</h2>
      <p className="stores-caption">{digits === null
        ? 'Avrupa Yakası’nda dört, Anadolu Yakası’nda iki mağazamız var.'
        : `İstanbul’da saat ${digits.slice(0, 2)}:${digits.slice(2)}. ${openSummary(now)}`}</p>
      <a className="btn btn-red" href="#magazalar" onClick={finder.locate} aria-busy={finder.busy}><Icon name="locate" />En yakın mağazayı bul</a>
      {finder.failed && <p className="geo-message" role="status">{finder.message}</p>}
      {sides.map(side => <div className="side" key={side.id}>
        <h3 id={`yaka-${side.id}`}>{side.label}</h3>
        <ol aria-labelledby={`yaka-${side.id}`}>{stores.filter(store => store.side === side.id).map(store => <Row key={store.id} store={store} index={stores.indexOf(store)} now={now}
          nearest={store.id === finder.nearestId} distance={finder.distance} on={store.id === storeId} pick={setStoreId} />)}</ol>
      </div>)}
    </div>
    <Slot id="stores">{picked && <a className="screen-link" href={mapsUrl(picked)} target="_blank" rel="noopener noreferrer" tabIndex={-1}>Yol tarifi</a>}</Slot>
  </section>;
}

import React from 'react';
import {Brand, sections} from './Nav';
import {contact, sides, stores, mapsUrl} from './stores';
import {tell} from './stage-state';
import {Slot} from './Stage';
import Icon from './Icon';

export function Contact() {
  const ring = () => tell({ring:true});
  return <section className="contact" id="iletisim" aria-labelledby="contact-title">
    <div className="contact-copy">
      <h2 id="contact-title">Bize ulaşın.</h2>
      <p>Aklınızdaki telefonun fiyatını ve stok durumunu mağazaya gelmeden önce bize sorun.</p>
      <a className="mail" href={`mailto:${contact.email}`}><Icon name="mail" />{contact.email}</a>
      <address><Icon name="pin" /><span>{contact.address.join(', ').replace(' / ', '\u00a0/\u00a0')}</span></address>
    </div>
    <Slot id="call" />
    <a className="big-phone" href={contact.phoneHref} aria-label={`${contact.phone} numarasını arayın`} onPointerEnter={ring} onFocus={ring}>{contact.phone}</a>
  </section>;
}

export function Footer() {
  return <footer className="footer">
    <div className="foot-brand"><Brand /><p>25 yıldır aynı güvenle.</p></div>
    {sides.map(side => <div key={side.id}><p className="foot-h">{side.label}</p><ul>
      {stores.filter(store => store.side === side.id).map(store => <li key={store.id}><a href={mapsUrl(store)} target="_blank" rel="noopener noreferrer">{store.short}</a></li>)}
    </ul></div>)}
    <div><p className="foot-h">Sayfa</p><ul>{sections.map(([href, label]) => <li key={href}><a href={href}>{label}</a></li>)}</ul></div>
    <p className="legal">© 2026 Zanes İletişim. Tüm hakları saklıdır. Harita verisi <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap katkıcıları</a>.</p>
  </footer>;
}

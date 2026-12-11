import React from 'react';
import {Brand, sections} from './Nav';
import {contact, sides, stores, mapsUrl} from './stores';
import Sculpture from './Sculpture';
import Icon from './Icon';

export function Contact() {
  return <section className="contact" id="iletisim" aria-labelledby="contact-title">
    <img className="contact-art" loading="lazy" alt="" width="1720" height="774" src="/art/contact.webp" />
    <div className="contact-inner wrap">
      <div className="call-copy">
        <h2 id="contact-title">Bize ulaşın.</h2>
        <p>Aklınızdaki telefonun fiyatını ve stok durumunu mağazaya gelmeden önce bize sorun.</p>
        <div className="actions">
          <a className="btn big-phone" href={contact.phoneHref} aria-label={`${contact.phone} numarasını arayın`}><Icon name="phone" />{contact.phone}</a>
          <a className="btn glass" href={`mailto:${contact.email}`}><Icon name="mail" />{contact.email}</a>
        </div>
        <address><Icon name="pin" />{contact.address.join(', ')}</address>
      </div>
      <Sculpture scene="call">
        <img className="receiver" src="/art/receiver.webp" loading="lazy" alt="" width="1380" height="1228" />
      </Sculpture>
    </div>
  </section>;
}

export function Footer() {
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
          <div><p className="foot-h">Sayfa</p><ul>{sections.map(([href, label]) => <li key={href}><a href={href}>{label}</a></li>)}</ul></div>
        </div>
      </div>
      <div className="footer-legal"><p>© 2026 Zanes İletişim. Tüm hakları saklıdır. Vodafone Business Partner.</p>
        <a href="#anasayfa" className="round glass" aria-label="Başa dön"><Icon name="arrowDown" /></a>
      </div>
    </div>
  </footer>;
}

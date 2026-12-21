import React, {useEffect, useRef, useState} from 'react';
import {contact} from './stores';
import Icon, {ZMark} from './Icon';

export const sections = [
  ['#hizmetler', 'Hizmetler'],
  ['#magazalar', 'Mağazalar'],
  ['#geribildirim', 'Geri bildirim'],
  ['#iletisim', 'İletişim'],
];

export function Brand() {
  return <a className="brand" href="#anasayfa" aria-label="Zanes İletişim ana sayfa"><ZMark /><span>Zanes İletişim</span></a>;
}

export default function Nav() {
  const bar = useRef(null), dialog = useRef(null);
  const [ready, setReady] = useState(false), [open, setOpen] = useState(false);
  useEffect(() => {
    setReady(!!dialog.current.showModal);
    let last = Math.max(0, scrollY);
    // Hidden while reading down, back as soon as the visitor scrolls up.
    const update = () => {
      if (dialog.current?.open) return;
      const y = Math.max(0, scrollY), top = y < 60;
      if (!top && Math.abs(y - last) < 8) return;
      bar.current.dataset.at = top ? 'top' : y > last ? 'away' : 'back';
      last = y;
    };
    update();
    const wide = matchMedia('(min-width: 961px)');
    const close = () => { if (wide.matches) dialog.current?.close(); };
    addEventListener('scroll', update, {passive:true}); wide.addEventListener('change', close);
    return () => { removeEventListener('scroll', update); wide.removeEventListener('change', close); };
  }, []);
  const links = sections.map(([href, label]) => <a key={href} href={href} onClick={() => dialog.current.open && dialog.current.close()}>{label}</a>);
  return <header ref={bar} className="header" data-at="top">
    <Brand />
    <nav className="nav" aria-label="Ana menü">{links}</nav>
    <a className="nav-phone" href={contact.phoneHref} aria-label={`${contact.phone} numarasını arayın`}><Icon name="phone" /><span>{contact.phone}</span></a>
    {ready && <button className="menu-toggle" type="button" aria-label="Menüyü aç" aria-haspopup="dialog" aria-expanded={open} onClick={event => { event.currentTarget.focus(); dialog.current.showModal(); setOpen(true); }}><Icon name="menu" /></button>}
    <dialog ref={dialog} className="menu" aria-label="Menü" onClose={() => setOpen(false)}>
      <button className="menu-close" type="button" aria-label="Menüyü kapat" onClick={() => dialog.current.close()}><Icon name="close" /></button>
      <nav aria-label="Mobil menü">{links}</nav>
      <a className="btn btn-red" href={contact.phoneHref}><Icon name="phone" />{contact.phone}</a>
    </dialog>
  </header>;
}

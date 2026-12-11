import React, {useEffect, useRef, useState} from 'react';
import {contact} from './stores';
import Icon, {ZMark} from './Icon';
import GlassDialog, {openDialog} from './GlassDialog';

export const sections = [
  ['#anasayfa', 'Ana sayfa'],
  ['#hizmetler', 'Hizmetler'],
  ['#magazalar', 'Mağazalar'],
  ['#geribildirim', 'Geri bildirim'],
  ['#iletisim', 'İletişim'],
];

export function Brand() {
  return <a className="brand" href="#anasayfa" aria-label="Zanes İletişim ana sayfa">
    <ZMark /><span>zanes<small>İletişim</small></span>
  </a>;
}

export default function Nav() {
  const dialog = useRef(null);
  const header = useRef(null);
  const [active, setActive] = useState('#anasayfa');
  // Ignore tiny scroll reversals from a trackpad or a collapsing address bar.
  useEffect(() => {
    const bar = header.current;
    const targets = sections.map(([hash]) => document.querySelector(hash));
    let last = 0;
    function update() {
      const y = Math.max(0, window.scrollY);
      const top = y < 80;
      if (!top && Math.abs(y - last) < 8) return;
      bar.classList.toggle('returning', !top);
      bar.classList.toggle('away', !top && y > last);
      last = y;
      const index = targets.findIndex(el => el.getBoundingClientRect().top > 120);
      setActive(sections[index < 0 ? sections.length - 1 : Math.max(0, index - 1)][0]);
    }
    update();
    window.addEventListener('scroll', update, {passive:true});
    return () => window.removeEventListener('scroll', update);
  }, []);
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!dialog.current.showModal) return;
    setReady(true);
    const desktop = matchMedia('(min-width: 961px)');
    const close = () => { if (desktop.matches) dialog.current.close(); };
    desktop.addEventListener('change', close);
    return () => desktop.removeEventListener('change', close);
  }, []);

  const links = sections.map(([href, label]) =>
    <a key={href} href={href} aria-current={active === href ? 'location' : undefined} onClick={() => {
      if (dialog.current.open) dialog.current.close();
    }}>{label}</a>);
  return <header ref={header} className="header wrap">
    <Brand />
    <nav className="nav glass" aria-label="Ana menü">{links}</nav>
    <a className="nav-phone glass" href={contact.phoneHref} aria-label={`${contact.phone} numarasını arayın`}>
      <Icon name="phone" /><span>{contact.phone}</span>
    </a>
    {ready && <button className="menu-toggle round glass" aria-label="Menüyü aç" type="button" aria-haspopup="dialog"
      aria-controls="mobile-menu" aria-expanded={open} onClick={event => {openDialog(event, dialog.current); setOpen(true);}}>
      <Icon name="menu" />
    </button>}
    <GlassDialog id="mobile-menu" dialogRef={dialog} aria-label="Menü" onClose={() => setOpen(false)}>
      <nav aria-label="Mobil menü">{links}</nav>
      <a className="btn btn-primary" href={contact.phoneHref}><Icon name="phone" />{contact.phone}</a>
    </GlassDialog>
  </header>;
}

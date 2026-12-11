import React, {useEffect, useRef, useState} from 'react';
import {useRevealed, useOnScreen, prefersReducedMotion} from './motion';
import {getContext, loadScenes} from './scene';

// Face parameters per mood: mouth (x1 y1 cx lowerY x2 y2 upperY), left brow (x1 y1 cx cy x2 y2), eye height, cheek opacity.
// While the mouth's two control points match it is one red stroke; pulled apart it opens into a filled smile.
const faces = {
  idle:[124,220,160,236,196,220,236, 104,134,122,128,140,134, 14,0],
  1:[124,236,160,204,196,236,204, 104,142,122,138,142,127, 13,0],
  2:[126,231,160,215,194,231,215, 104,138,122,136,142,132, 14,0],
  3:[126,225,160,225,194,225,225, 104,136,122,136,142,136, 14,0],
  4:[118,216,160,246,202,216,246, 104,132,122,125,142,132, 13,.16],
  5:[108,208,160,264,212,208,222, 104,128,122,116,142,128, 11,.32],
};
const r1 = value => Math.round(value * 10) / 10;
const mouthPath = f => `M${r1(f[0])} ${r1(f[1])}Q${r1(f[2])} ${r1(f[3])} ${r1(f[4])} ${r1(f[5])}Q${r1(f[2])} ${r1(f[6])} ${r1(f[0])} ${r1(f[1])}Z`;
const browPath = (f, mirror) => { const x = v => r1(mirror ? 320 - v : v); return `M${x(f[7])} ${r1(f[8])}Q${x(f[9])} ${r1(f[10])} ${x(f[11])} ${r1(f[12])}`; };

// Confetti for a five: dashes, dots and rings thrown out from the face.
const burstPieces = Array.from({length:18}, (_, i) => {
  const angle = i / 18 * Math.PI * 2 + (i % 3) * .12, distance = 128 + (i % 4) * 16;
  return {x:Math.round(Math.cos(angle) * distance), y:Math.round(Math.sin(angle) * distance), r:(i % 2 ? 1 : -1) * (120 + i * 17), kind:i % 3};
});
const HEART = 'M0 4C0-2-9-2-9 4C-9 9 0 13 0 16C0 13 9 9 9 4C9-2 0-2 0 4Z';
// The SVG face is what the server prints and what stays without JavaScript or WebGL. Where WebGL works, the same face
// is shown on a 3D phone (src/phone3d.js, a separate chunk) drawn on a canvas over it. The wrapper keeps data-mood.
export default function Face({mood, burst, wink, hearts}) {
  const faceRef = useRef(null), canvasRef = useRef(null), phone = useRef(null);
  const shape = useRef(faces.idle);
  const revealed = useRevealed(faceRef, .4);
  const onScreen = useOnScreen(faceRef);
  const [wanted, setWanted] = useState(false);
  const [live, setLive] = useState(false);
  // True once the SVG face is final for this visit (no WebGL, software renderer, chunk or context lost).
  const [declined, setDeclined] = useState(false);
  const latest = useRef(null);

  useEffect(() => {
    latest.current = {mood, burst, wink, hearts, revealed, onScreen};
    if (phone.current) phone.current.update(latest.current);
  }, [mood, burst, wink, hearts, revealed, onScreen]);

  // three.js is asked for when the section comes near, never during page load.
  useEffect(() => {
    if (prefersReducedMotion() || !('IntersectionObserver' in window) || !('ResizeObserver' in window) || !('WebGL2RenderingContext' in window)) { setDeclined(true); return undefined; }
    const observer = new IntersectionObserver(entries => { if (entries.some(entry => entry.isIntersecting)) { observer.disconnect(); setWanted(true); } }, {rootMargin:'240px 0px'});
    observer.observe(faceRef.current);
    return () => observer.disconnect();
  }, []);

  // WebGL is tried here, on the real canvas, before three.js is even fetched: no usable context, no download, no console
  // noise. Any failure (no context, software renderer, chunk not loaded, context lost later) takes the canvas away and
  // the SVG face carries on.
  useEffect(() => {
    if (!wanted) return undefined;
    const canvas = canvasRef.current;
    let stopped = false, gl = null;
    const giveUp = () => {
      if (stopped) return;
      stopped = true;
      phone.current = null;
      if (gl && !gl.isContextLost()) gl.getExtension('WEBGL_lose_context')?.loseContext();
      setDeclined(true);
      setLive(false);
      setWanted(false);
    };
    gl = getContext(canvas);
    if (!gl) { giveUp(); return undefined; }
    loadScenes().then(({createPhone}) => {
      if (stopped) return;
      const created = createPhone({canvas, gl, host:faceRef.current, faces, props:latest.current, onReady:() => setLive(true), onFail:giveUp});
      if (stopped) created.dispose(); else phone.current = created;
    }).catch(giveUp);
    return () => { stopped = true; if (phone.current) phone.current.dispose(); phone.current = null; };
  }, [wanted]);

  // Morph to the new mood with a slight overshoot; attributes are written directly, not re-rendered per frame.
  useEffect(() => {
    const svg = faceRef.current;
    const [browL, browR] = svg.querySelectorAll('.fb-brow'), eyes = svg.querySelectorAll('.fb-eye'), cheeks = svg.querySelectorAll('.fb-cheek'), mouth = svg.querySelector('.fb-mouth');
    const apply = f => {
      mouth.setAttribute('d', mouthPath(f));
      browL.setAttribute('d', browPath(f));
      browR.setAttribute('d', browPath(f, true));
      eyes.forEach(eye => eye.setAttribute('ry', r1(Math.max(2, f[13]))));
      cheeks.forEach(cheek => cheek.setAttribute('fill-opacity', Math.round(Math.min(1, Math.max(0, f[14])) * 100) / 100));
    };
    const from = shape.current, to = faces[mood];
    if (from === to) return undefined;
    if (prefersReducedMotion()) { shape.current = to; apply(to); return undefined; }
    let raf = 0;
    const start = performance.now();
    const step = time => {
      const t = Math.min(1, (time - start) / 520), eased = 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;
      shape.current = t === 1 ? to : from.map((value, i) => value + (to[i] - value) * eased);
      apply(shape.current);
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [mood]);

  // Mouse users are watched: the eyes follow the pointer while the face is on screen (the phone does its own watching).
  useEffect(() => {
    if (live || !onScreen || prefersReducedMotion() || !matchMedia('(hover:hover)').matches) return undefined;
    const svg = faceRef.current.querySelector('svg'), eyes = svg.querySelector('.fb-eyes');
    let raf = 0, x = 0, y = 0;
    const look = () => {
      raf = 0;
      const box = svg.getBoundingClientRect();
      const dx = x - (box.left + box.width / 2), dy = y - (box.top + box.height * .57);
      const distance = Math.hypot(dx, dy) || 1, reach = Math.min(7, distance * 320 / box.width / 40);
      eyes.setAttribute('transform', `translate(${(dx / distance * reach).toFixed(1)} ${(dy / distance * reach).toFixed(1)})`);
    };
    const move = event => { x = event.clientX; y = event.clientY; if (!raf) raf = requestAnimationFrame(look); };
    addEventListener('pointermove', move, {passive:true});
    return () => { removeEventListener('pointermove', move); cancelAnimationFrame(raf); };
  }, [onScreen, live]);

  const f = faces.idle;
  return <div ref={faceRef} className={`fb-face${revealed ? ' in-view' : ''}${onScreen ? '' : ' is-offscreen'}${wink ? ' is-wink' : ''}${live ? ' is-3d' : ''}`} data-mood={mood}
    data-phone={live ? '3d' : declined ? 'svg' : wanted ? 'loading' : undefined}>
    <svg className="fb-face-svg" viewBox="0 0 320 500" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="screen" x2=".4" y2="1"><stop stopColor="#ffaeac" /><stop offset=".4" stopColor="#fa1526" /><stop offset="1" stopColor="#a5000c" /></linearGradient>
      </defs>
      <rect x="28" y="4" width="264" height="492" rx="50" fill="#79757b" stroke="#eee" strokeWidth="4" />
      <rect x="40" y="11" width="248" height="478" rx="43" fill="url(#screen)" stroke="#19191d" strokeWidth="7" />
      <rect x="132" y="26" width="62" height="17" rx="9" fill="#111" />
      <g transform="translate(3 66)">
      <g className="fb-rings">{[0, 1, 2].map(k => <circle key={k} cx="160" cy="182" r="106" style={{'--k':k}} />)}</g>
      <g className="fb-cloud"><g className="fb-cloud-body">
        <g className="fb-rain">{[192, 212, 232, 252].map((x, k) => <line key={x} x1={x} y1="72" x2={x - 4} y2="84" style={{'--k':k}} />)}</g>
        <path className="fb-cloud-shape" d="M180 62H258A18 18 0 0 0 256 26A26 26 0 0 0 208 20A20 20 0 0 0 180 62Z" />
      </g></g>
      <path className="fb-head" pathLength="1" d="M54 182A106 106 0 1 1 266 182A106 106 0 1 1 54 182Z" />
      <g className="fb-features">
        <circle className="fb-cheek" cx="98" cy="208" r="14" fillOpacity={f[14]} />
        <circle className="fb-cheek" cx="222" cy="208" r="14" fillOpacity={f[14]} />
        <path className="fb-brow" d={browPath(f)} />
        <path className="fb-brow" d={browPath(f, true)} />
        <g className="fb-eyes"><ellipse className="fb-eye" cx="124" cy="166" rx="11" ry={f[13]} /><ellipse className="fb-eye" cx="196" cy="166" rx="11" ry={f[13]} /></g>
        <path className="fb-mouth" d={mouthPath(f)} />
      </g>
      {burst > 0 && <g key={burst} className="fb-burst">{burstPieces.map((p, i) => {
        const style = {'--x':`${p.x}px`, '--y':`${p.y}px`, '--r':`${p.r}deg`};
        if (p.kind === 0) return <rect key={i} className="p0" x="153" y="179.5" width="14" height="5" rx="2.5" style={style} />;
        return <circle key={i} className={`p${p.kind}`} cx="160" cy="182" r={p.kind === 1 ? 4 : 5} style={style} />;
      })}</g>}
      {hearts && <g className="fb-hearts">{[[118, 74], [160, 58], [202, 74]].map(([x, y], k) => <g key={x} transform={`translate(${x} ${y})`}><path d={HEART} style={{'--k':k}} /></g>)}</g>}
      </g>
    </svg>
    {wanted && <canvas ref={canvasRef} className="fb-phone" aria-hidden="true" />}
  </div>;
}

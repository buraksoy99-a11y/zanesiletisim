import {WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, MeshBasicMaterial, PlaneGeometry, PMREMGenerator, SphereGeometry, BackSide, DirectionalLight, HemisphereLight, NeutralToneMapping, Color, Vector3} from 'three';
import {makePhone, makeProtector, makeCase, makeCharger, makeBuds, makeSim, finishes, PH} from './phone';
import {makeScreen, lock, map, rate, call, line, wallpaper, simTexture, shadowTexture, backMark, project, SW} from './screens';

const UNIT = 100; // CSS pixels per world unit at the phone's plane
const FOV = 20;
const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const ease = t => t * t * (3 - 2 * t);

// Order follows the page. fit = phone height relative to its slot.
const chapters = [
  {id:'hero', section:'anasayfa', fit:1, rx:.1, ry:-.42, rz:-.13, env:'red', shadow:.42},
  {id:'layers', section:'hizmetler', fit:.86, rx:.06, ry:-.5, rz:.06, env:'ice', shadow:.16},
  {id:'stores', section:'magazalar', fit:1, rx:.03, ry:-.26, rz:0, env:'night', shadow:.34},
  {id:'feedback', section:'geribildirim', fit:1, rx:.04, ry:-.34, rz:.03, env:'ice', shadow:.16},
  {id:'call', section:'iletisim', fit:1, rx:.12, ry:-.4, rz:.24, env:'red', shadow:.42},
];

// A photographer's light tent: large soft boxes around the phone, tinted by the section behind it.
function studio(pmrem, {wall, fill, floor}) {
  const scene = new Scene(), box = (w, h, x, y, z, power, color = '#fff') => {
    const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({color:new Color(color).multiplyScalar(power), side:2}));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); scene.add(m);
  };
  scene.add(new Mesh(new SphereGeometry(20, 32, 16), new MeshBasicMaterial({color:new Color(wall).multiplyScalar(fill), side:BackSide})));
  box(9, 5, -3, 9, 5, 5); box(2.2, 13, -10, 1, 3, 7); box(1.1, 13, 10, 0, 2.5, 9); box(6, 6, 5, 4, 11, 1.7);
  box(16, 5, 0, -10, 2, 1.2, floor); box(7, 7, 4, 3, -11, 2.6); box(1.4, 12, -8, 0, -8, 5);
  const target = pmrem.fromScene(scene, .025);
  scene.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); });
  return target.texture;
}

export function mount(canvas, state, subscribe, {context, reduced = false, arrived = false, onReady} = {}) {
  const renderer = new WebGLRenderer({canvas, context, alpha:true, antialias:true, powerPreference:'high-performance'});
  renderer.toneMapping = NeutralToneMapping;
  renderer.setClearColor(0, 0);
  const scene = new Scene(), camera = new PerspectiveCamera(FOV, 1, 1, 200);
  const pmrem = new PMREMGenerator(renderer);
  const envs = {
    red:studio(pmrem, {wall:'#6b3a3a', fill:.4, floor:'#ff2a1c'}),
    ice:studio(pmrem, {wall:'#c3ccd6', fill:.42, floor:'#dfe5ea'}),
    night:studio(pmrem, {wall:'#4a1a34', fill:.6, floor:'#e60000'}),
  };
  pmrem.dispose();
  const sun = new DirectionalLight('#fff', 1.1); sun.position.set(-4, 7, 9);
  scene.add(sun, new HemisphereLight('#fff', '#8a8088', .35));

  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const main = makeScreen(maxAniso), mark = backMark();
  const rig = new Group(), tilt = new Group(); rig.add(tilt); scene.add(rig);
  const phone = makePhone(main.texture, state.finish, mark); tilt.add(phone.group);

  // Other finishes, fanned out for comparison.
  const others = Object.keys(finishes).map(name => {
    const s = makeScreen(maxAniso); wallpaper(s.ctx, name);
    const p = makePhone(s.texture, name, mark); p.name = name; tilt.add(p.group); return p;
  });
  const protector = makeProtector(), cover = makeCase(), charger = makeCharger(), buds = makeBuds(), sim = makeSim(simTexture());
  tilt.add(protector, cover, charger, buds, sim);
  const shadow = new Mesh(new PlaneGeometry(2, 3.05), new MeshBasicMaterial({map:shadowTexture(), transparent:true, depthWrite:false, color:'#000'}));
  shadow.renderOrder = -1; rig.add(shadow);

  const slots = chapters.map(c => ({...c, slot:document.querySelector(`[data-slot="${c.id}"]`), top:document.getElementById(c.section)}));
  const labels = [...document.querySelectorAll('[data-label]')].map(el => ({el, key:el.dataset.label}));
  const anchors = {
    koruyucu:{node:protector, at:new Vector3(0, 1.12, 0), show:() => a.kit}, kilif:{node:cover, at:new Vector3(.3, -1.2, 0), show:() => a.kit},
    sarj:{node:charger, at:new Vector3(.2, .5, 0), show:() => a.kit}, kulaklik:{node:buds, at:new Vector3(.02, -.56, 0), show:() => a.kit},
  };

  // Animated values chase their targets; the loop sleeps once everything has arrived.
  const a = {fan:0, kit:0, line:0, ry:0, rx:0, rz:0, spin:0, px:0, py:0, level:0, mx:535, my:600, mz:1.75, bars:0, arrive:reduced || arrived ? 1 : 0};
  const goal = {...a, arrive:1};
  let W = 0, H = 0, dpr = 1, frame = 0, last = 0, dirty = true, chapter = null, painted = '', ring = 0, rung = false, snap = false, drag = null, dead = false, env = '';

  function resize() {
    W = canvas.clientWidth; H = canvas.clientHeight; dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr); renderer.setSize(W, H, false);
    camera.aspect = W / H; camera.position.z = H / UNIT / 2 / Math.tan(FOV * Math.PI / 360); camera.near = camera.position.z * .3; camera.far = camera.position.z * 2.4; camera.updateProjectionMatrix();
    wake();
  }
  function wake() { dirty = true; if (!frame && !dead) { last = 0; frame = requestAnimationFrame(tick); } }

  // Where the page is: chapter index, progress to the next one, and the phone's place on screen.
  // On phones text sits between the slots, so the phone never flies: it scrolls with its slot and hands over off screen.
  // The other slots keep their still image, drawn in the same pose.
  const inSlots = matchMedia('(max-width: 900px)');
  function locateInSlots() {
    const rects = slots.map(s => s.slot.getBoundingClientRect()), n = Math.max(0, rects.findIndex(b => b.bottom > 0)), c = slots[n], b = rects[n];
    slots.forEach((s, i) => s.slot.toggleAttribute('data-on', i === n));
    return {near:c, travel:0, settled:true, jump:true, shown:b.top < H * .6, x:b.left + b.width / 2, y:b.top + b.height / 2, size:Math.min(b.height, b.width * 1.75) * c.fit, room:b.width, rx:c.rx, ry:c.ry, rz:c.rz, shadow:c.shadow};
  }
  function locate() {
    if (inSlots.matches) return locateInSlots();
    let i = 0, t = 0;
    for (let k = 1; k < slots.length; k++) {
      const p = 1 - clamp((slots[k].top.getBoundingClientRect().top - H * .12) / (H * .8));
      if (p >= 1) { i = k; t = 0; } else if (p > 0) { i = k - 1; t = p; break; } else break;
    }
    const from = slots[i], to = slots[Math.min(i + 1, slots.length - 1)], e = ease(t);
    const r1 = from.slot.getBoundingClientRect(), r2 = to.slot.getBoundingClientRect();
    const v = key => mix(from[key], to[key], e);
    return {
      near:t > .5 ? to : from, travel:Math.sin(t * Math.PI), settled:t < .12 || t > .82, shown:t < .02 || t > .5,
      x:mix(r1.left + r1.width / 2, r2.left + r2.width / 2, e), y:mix(r1.top + r1.height / 2, r2.top + r2.height / 2, e),
      size:mix(Math.min(r1.height, r1.width * 1.75) * from.fit, Math.min(r2.height, r2.width * 1.75) * to.fit, e), room:to.id === 'layers' && t > .5 ? r2.width : r1.width, rx:v('rx'), ry:v('ry'), rz:v('rz'), shadow:v('shadow'),
    };
  }

  function paint(now) {
    const ctx = main.ctx, id = chapter.id;
    let key, draw;
    if (id === 'hero' || (id === 'layers' && state.layer !== 2)) {
      key = ['lock', state.time, state.summary, state.finish].join();
      draw = () => lock(ctx, {time:state.time, date:state.date, summary:state.summary, tone:state.finish});
    } else if (id === 'layers') {
      key = ['line', a.bars.toFixed(2), state.time].join();
      draw = () => line(ctx, {progress:a.bars, time:state.time});
    } else if (id === 'stores') {
      key = ['map', a.mx.toFixed(1), a.my.toFixed(1), a.mz.toFixed(2), state.storeId, state.nearestId, state.time, state.distance].join();
      draw = () => map(ctx, {camera:{x:a.mx, y:a.my, zoom:a.mz}, stores:state.stores, selectedId:inSlots.matches ? null : state.storeId, nearestId:state.nearestId, status:state.status, time:state.time, distance:state.distance});
    } else if (id === 'feedback') {
      key = ['rate', a.level.toFixed(2), state.label, state.sent, state.time].join();
      draw = () => rate(ctx, {level:a.level, label:state.label, sent:state.sent, time:state.time});
    } else {
      const pulse = ring > now ? ((ring - now) / 1500) % 1 : 0;
      key = ['call', pulse.toFixed(3), state.time].join();
      draw = () => call(ctx, {phone:state.phone, pulse:pulse ? 1 - pulse : 0, time:state.time});
    }
    if (key === painted) return;
    painted = key; ctx.save(); draw(); ctx.restore(); main.texture.needsUpdate = true; dirty = true;
  }

  function tick(now) {
    frame = 0;
    const dt = last ? Math.min(.05, (now - last) / 1000) : .016; last = now;
    const place = locate();
    if (chapter !== place.near) {
      const first = !chapter; chapter = place.near; rung = first;
      snap = place.jump && !first;
    }
    if (chapter.id === 'call' && place.shown && !rung && !reduced) { rung = true; ring = now + 3000; }
    const inLayers = chapter.id === 'layers', layer = inLayers && place.settled ? state.layer : -1;
    // One arrangement folds away before the next opens, so parts never cut through each other.
    const open = (n, x, y) => layer === n && a[x] < .05 && a[y] < .05 ? 1 : 0;
    goal.fan = open(0, 'kit', 'line'); goal.kit = open(1, 'fan', 'line'); goal.line = open(2, 'fan', 'kit'); goal.bars = layer === 2 ? 1 : 0;
    goal.rx = place.rx + (layer === 1 ? .1 : 0); goal.ry = place.ry + (layer === 0 ? .32 : layer === 1 ? -.42 : layer === 2 ? .12 : 0) + place.travel * .7; goal.rz = place.rz + (layer === 0 ? -.06 : layer === 1 ? .05 : 0);
    goal.spin = (chapter.id === 'hero' && state.flipped ? Math.PI : 0) + (drag ? drag.turn : 0);
    goal.level = state.level;
    const picked = !place.jump && state.stores.find(s => s.id === state.storeId), p = picked ? project(picked) : {x:530, y:612};
    goal.mx = p.x; goal.my = p.y; goal.mz = picked ? 5 : 1.95;
    let moving = false;
    const pace = {fan:8, kit:8, line:7, spin:9, px:5, py:5, mx:5.5, my:5.5, mz:4.5, level:10, bars:2.6, arrive:3.4};
    for (const k in goal) {
      const d = goal[k] - a[k];
      if (Math.abs(d) < (k === 'mx' || k === 'my' ? .05 : .0006)) { if (d) { a[k] = goal[k]; dirty = true; } continue; }
      a[k] = reduced || snap ? goal[k] : a[k] + d * (1 - Math.exp(-(pace[k] || 6) * dt)); moving = true;
    }
    snap = false;
    if (env !== chapter.env) { env = chapter.env; scene.environment = envs[env]; dirty = true; }
    paint(now);
    const ringing = ring > now, shake = ringing && ((ring - now) % 1500) > 700 ? Math.sin(now * .055) * .028 : 0;

    if (dirty || moving || ringing) {
      const s = place.size / UNIT / PH, rise = 1 - a.arrive;
      rig.position.set((place.x - W / 2) / UNIT + s * (.04 * a.kit - .1 * a.line), (H / 2 - place.y) / UNIT - rise * 5, 0);
      // Spread-out arrangements also have to fit the width of their slot (numbers are phone widths).
      const fits = need => Math.min(1, place.room / (need * place.size / PH));
      const shrink = 1 - (1 - Math.min(.8, fits(2.85))) * a.kit - (1 - Math.min(.86, fits(3.3))) * a.fan - (1 - Math.min(.92, fits(2.3))) * a.line;
      rig.scale.setScalar(s * shrink);
      tilt.rotation.order = 'ZXY';
      tilt.rotation.set(a.rx + a.py * .12, a.ry + a.px * .22 + a.spin + rise * 2.6, a.rz + shake);
      // Compare: the other finishes slide out from behind the chosen phone.
      const rest = others.filter(o => o.name !== state.finish);
      others.forEach(o => { o.group.visible = a.fan > .01 && o.name !== state.finish; });
      rest.forEach((o, i) => { const n = [-1, 1, 2][i]; o.group.position.set((n * .7 - .36) * a.fan, -Math.abs(n) * .03 * a.fan, -.16 - Math.abs(n) * .34 * a.fan); o.group.rotation.set(0, 0, -n * .085 * a.fan); });
      phone.group.position.set(-.36 * a.fan - .2 * a.line, 0, 0);
      // Accessories: glass in front, case behind, charger behind that, earbuds beside.
      const k = a.kit; for (const o of [protector, cover, charger, buds]) o.visible = k > .01;
      protector.position.set(-.08 * k, .02 * k, .07 + .6 * k); cover.position.set(.04 * k, -.02 * k, -.02 - .5 * k);
      charger.position.set(.3 * k, -.3, -.12 - .98 * k); charger.scale.setScalar(.4 + .55 * k);
      buds.position.set(-.06 * k, -.74, .3 + .86 * k); buds.scale.setScalar(Math.max(.001, k)); buds.rotation.y = .45;
      // New line: the SIM carrier slides out from behind and turns to face the visitor.
      const l = a.line; sim.visible = l > .01; sim.position.set(mix(0, .5, l) + Math.sin(l * Math.PI) * .95, mix(0, -.62, l), mix(-.3, .46, ease(clamp((l - .5) / .42)))); sim.rotation.set(0, .1 * l + Math.sin(l * Math.PI) * .35, -.2 * l); sim.scale.setScalar(mix(.6, 1.12, l));
      const turn = Math.abs(Math.cos(tilt.rotation.y)), wide = 1 + a.fan * 1.1 + a.kit * .5;
      shadow.position.set(.2, -.17, -.9 - a.kit * .8); shadow.rotation.z = a.rz; shadow.scale.set((.24 + .84 * turn) * wide, 1.04, 1);
      shadow.material.opacity = place.shadow * (1 - rise);
      renderer.render(scene, camera);
      for (const {el, key} of labels) {
        const {node, at, show} = anchors[key], v = clamp((show() - .6) / .4);
        el.style.opacity = v; if (!v) continue;
        const q = at.clone(); node.localToWorld(q); q.project(camera);
        const base = el.offsetParent.getBoundingClientRect();
        const half = el.offsetWidth / 2 + 10, x = clamp((q.x + 1) / 2 * W, half, W - half);
        // Labels stay inside their slot, clear of the text next to it.
        const tall = el.offsetHeight / 2 + 4, y = clamp((1 - q.y) / 2 * H - base.top, tall, base.height - tall);
        el.style.transform = `translate(${(x - base.left).toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;
      }
      if (onReady) { const cb = onReady; onReady = null; cb(); }
    }
    dirty = false;
    if (moving || ringing || drag) frame = requestAnimationFrame(tick); else last = 0;
  }

  // The hero phone can be turned by hand; it settles on whichever side is nearer.
  const grip = slots[0].slot;
  const down = e => { if (e.button) return; if (e.pointerType === 'mouse') e.preventDefault(); drag = {x:e.clientX, turn:0, id:e.pointerId}; grip.setPointerCapture(e.pointerId); wake(); };
  const move = e => { if (drag && e.pointerId === drag.id) { drag.turn = (e.clientX - drag.x) / 130; wake(); } };
  const up = () => {
    if (!drag) return;
    const total = a.spin, half = Math.round(total / Math.PI), odd = Math.abs(half % 2) === 1;
    // Drop whole turns so the phone never unwinds the long way round.
    a.spin = total - (half - (odd ? 1 : 0)) * Math.PI; drag = null;
    if (odd !== state.flipped) state.onFlip(odd); wake();
  };
  grip.addEventListener('pointerdown', down); grip.addEventListener('pointermove', move); grip.addEventListener('pointerup', up); grip.addEventListener('pointercancel', up);
  const hover = e => { if (e.pointerType !== 'mouse' || reduced) return; goal.px = e.clientX / W * 2 - 1; goal.py = e.clientY / H * 2 - 1; wake(); };
  addEventListener('pointermove', hover, {passive:true}); addEventListener('scroll', wake, {passive:true}); addEventListener('resize', resize);
  const off = subscribe(patch => {
    if (patch.finish) { phone.setFinish(state.finish); painted = ''; }
    if ('reduced' in patch) { reduced = patch.reduced; if (reduced) { ring = 0; goal.px = goal.py = 0; } }
    if (patch.ring && !reduced) ring = performance.now() + 3000;
    wake();
  });
  function destroy() {
    dead = true; cancelAnimationFrame(frame); off();
    removeEventListener('pointermove', hover); removeEventListener('scroll', wake); removeEventListener('resize', resize);
    grip.removeEventListener('pointerdown', down); grip.removeEventListener('pointermove', move); grip.removeEventListener('pointerup', up); grip.removeEventListener('pointercancel', up);
    // Leave the slots to their still images.
    labels.forEach(({el}) => el.removeAttribute('style')); slots.forEach(({slot}) => slot.removeAttribute('data-on'));
    renderer.dispose();
  }
  resize();
  return destroy;
}

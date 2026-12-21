import {Group, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, CustomBlending, OneFactor, ZeroFactor, DoubleSide, BackSide, CylinderGeometry, CircleGeometry, SphereGeometry, CapsuleGeometry, TubeGeometry, CatmullRomCurve3, Vector3, PlaneGeometry, TorusGeometry, Color, CanvasTexture, SRGBColorSpace} from 'three';
import {contour, loft, edgeProfile, face, shift} from './geometry';

export const PW = 1, PH = 2.06, PD = .102;
const R = .16, BEVEL = .019;

export const finishes = {
  gumus:{frame:'#d9dade', back:'#eef0f2', rough:.24},
  gece:{frame:'#4a2a3a', back:'#2c0f1f', rough:.26},
  bogaz:{frame:'#6fa3b0', back:'#0f6175', rough:.26},
  kum:{frame:'#e2bf86', back:'#efcf97', rough:.26},
};

const outline = contour(PW, PH, R);
const shared = {
  frame:loft(outline, edgeProfile(PD, BEVEL)),
  cap:face(contour(PW - BEVEL * 2, PH - BEVEL * 2, R - BEVEL)),
  screen:face(contour(PW - .078, PH - .078, R - .036)),
};
const black = new MeshStandardMaterial({color:'#050406', roughness:.35});
const dark = new MeshStandardMaterial({color:'#0b080c', roughness:.6});
// Black diffuse plus additive colour leaves only the reflection of the studio lights; alpha stays untouched so the page shows through.
const gloss = new MeshPhysicalMaterial({color:'#000', roughness:.07, specularIntensity:.45, envMapIntensity:.4, transparent:true, depthWrite:false,
  blending:CustomBlending, blendSrc:OneFactor, blendDst:OneFactor, blendSrcAlpha:ZeroFactor, blendDstAlpha:OneFactor});

// Lens coatings and the soft falloff of light across the back glass, painted once.
function painted(size, draw) {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = size;
  draw(canvas.getContext('2d'), size);
  const texture = new CanvasTexture(canvas); texture.colorSpace = SRGBColorSpace; texture.anisotropy = 8; return texture;
}
const lensMap = painted(512, (ctx, n) => {
  const c = n / 2, disc = (r, fill) => { ctx.fillStyle = fill; ctx.beginPath(); ctx.arc(c, c, r * c, 0, 7); ctx.fill(); };
  const radial = (x, y, r, stops) => { const g = ctx.createRadialGradient(x * n, y * n, 0, x * n, y * n, r * n); stops.forEach(([at, color]) => g.addColorStop(at, color)); return g; };
  ctx.fillStyle = '#08070b'; ctx.fillRect(0, 0, n, n);
  disc(.86, '#17151c'); disc(.8, '#050406'); disc(.66, '#1d1a25'); disc(.62, '#08070c');
  disc(.5, radial(.5, .5, .25, [[0, '#0a0d24'], [.55, '#1b2458'], [.8, '#3d2a6b'], [1, '#0c0a16']])); disc(.2, '#020204');
  disc(.62, radial(.36, .32, .2, [[0, 'rgba(210,225,255,.75)'], [.35, 'rgba(120,150,255,.28)'], [1, 'rgba(60,60,160,0)']]));
  disc(.5, radial(.66, .68, .14, [[0, 'rgba(120,220,210,.45)'], [1, 'rgba(60,120,160,0)']]));
});
const backMap = painted(256, (ctx, n) => { const g = ctx.createLinearGradient(n, 0, n * .1, n); g.addColorStop(0, '#fff'); g.addColorStop(.45, '#f3f3f5'); g.addColorStop(1, '#bdbcc4'); ctx.fillStyle = g; ctx.fillRect(0, 0, n, n); });

function lens(x, y, r, metal) {
  const g = new Group(); g.position.set(x, y, -PD / 2 - .034);
  const ring = new Mesh(new CylinderGeometry(r, r * 1.03, .03, 48, 1, true), metal); ring.rotation.x = Math.PI / 2; ring.position.z = -.008;
  const lip = new Mesh(new TorusGeometry(r * .95, r * .06, 12, 56), metal); lip.position.z = -.023;
  const glass = new Mesh(new CircleGeometry(r * .93, 56), new MeshBasicMaterial({map:lensMap})); glass.rotation.y = Math.PI; glass.position.z = -.018;
  const shine = new Mesh(glass.geometry, gloss); shine.rotation.y = Math.PI; shine.position.z = -.0192;
  g.add(ring, lip, glass, shine);
  return g;
}

export function makePhone(texture, finish, markTexture) {
  const phone = new Group();
  const metal = new MeshPhysicalMaterial({metalness:1, roughness:.24, color:finishes[finish].frame});
  const back = new MeshPhysicalMaterial({map:backMap, metalness:.05, roughness:.38, clearcoat:.55, clearcoatRoughness:.3, color:finishes[finish].back});
  const add = (geometry, material, x = 0, y = 0, z = 0) => { const m = new Mesh(geometry, material); m.position.set(x, y, z); phone.add(m); return m; };
  add(shared.frame, metal);
  add(shared.cap, black, 0, 0, PD / 2 - .0002);
  const screen = add(shared.screen, new MeshBasicMaterial({map:texture, toneMapped:false}), 0, 0, PD / 2 + .0008);
  add(shared.cap, gloss, 0, 0, PD / 2 + .0018).renderOrder = 2;
  add(shared.cap, back, 0, 0, -PD / 2 + .0002).rotation.y = Math.PI;

  // Camera bar.
  const island = shift(contour(.35, .8, .17), .25, .54);
  const bar = loft(island, edgeProfile(.036, .012, 5)); const rim = back.clone(); rim.map = null; add(bar, rim, 0, 0, -PD / 2 - .016);
  const plate = add(face(shift(contour(.326, .776, .158), .25, .54)), back, 0, 0, -PD / 2 - .0339); plate.material = rim.clone(); plate.material.side = BackSide;
  for (const y of [.775, .53]) phone.add(lens(.25, y, .118, metal));
  const flash = add(new CircleGeometry(.042, 32), new MeshStandardMaterial({color:'#fff6df', emissive:'#6b5a3a', roughness:.3}), .25, .29, -PD / 2 - .0345); flash.rotation.y = Math.PI;
  const mic = add(new CircleGeometry(.012, 20), dark, .25, .205, -PD / 2 - .0345); mic.rotation.y = Math.PI;
  const mark = add(new PlaneGeometry(.26, .26), new MeshStandardMaterial({map:markTexture, transparent:true, metalness:.9, roughness:.2, color:finishes[finish].frame}), 0, -.12, -PD / 2 - .0006); mark.rotation.y = Math.PI;

  // Buttons, antenna breaks, port and speaker.
  const button = (x, y, h) => { const m = add(new CapsuleGeometry(.017, h, 6, 16), metal, x, y, 0); m.scale.z = 1.3; m.scale.x = .62; };
  button(PW / 2 + .001, .36, .2); button(-PW / 2 - .001, .5, .13); button(-PW / 2 - .001, .28, .13);
  const band = new MeshStandardMaterial({color:finishes[finish].frame, roughness:.8, metalness:.1});
  for (const [x, y] of [[1, .74], [-1, .74], [1, -.74], [-1, -.74]]) { const m = add(new PlaneGeometry(PD - BEVEL * 2, .013), band, x * (PW / 2 + .0006), y, 0); m.rotation.y = x * Math.PI / 2; }
  const port = add(new CapsuleGeometry(.017, .078, 6, 14), dark, 0, -PH / 2 + .012, 0); port.rotation.z = Math.PI / 2;
  for (const side of [-1, 1]) for (let i = 0; i < 4; i++) { const hole = add(new CircleGeometry(.0105, 16), dark, side * (.14 + i * .038), -PH / 2 - .0007, 0); hole.rotation.x = Math.PI / 2; }

  const setFinish = name => {
    metal.color.set(finishes[name].frame); back.color.set(finishes[name].back); rim.color.set(finishes[name].back); plate.material.color.set(finishes[name].back);
    band.color.set(new Color(finishes[name].frame).multiplyScalar(.8)); mark.material.color.set(finishes[name].frame);
  };
  setFinish(finish);
  return {group:phone, screen, setFinish};
}

export function makeProtector() {
  const g = new Group(), depth = .02, points = contour(PW - .03, PH - .03, R - .012);
  const pane = new MeshPhysicalMaterial({color:'#9fc4d2', transparent:true, opacity:.22, roughness:.04, side:DoubleSide, depthWrite:false});
  const edge = new MeshPhysicalMaterial({color:'#5f9db3', transparent:true, opacity:.9, roughness:.1, side:DoubleSide});
  g.add(new Mesh(loft(points, edgeProfile(depth, .005, 3)), edge));
  const front = new Mesh(face(contour(PW - .04, PH - .04, R - .016)), pane); front.position.z = depth / 2; front.renderOrder = 4;
  const shine = new Mesh(front.geometry, gloss); shine.position.z = depth / 2 + .001; shine.renderOrder = 5;
  g.add(front, shine);
  return g;
}

export function makeCase() {
  const g = new Group(), depth = PD + .06, outer = contour(PW + .07, PH + .07, R + .035);
  const tint = new MeshPhysicalMaterial({color:'#d40000', transparent:true, opacity:.88, roughness:.2, clearcoat:1, clearcoatRoughness:.08, side:DoubleSide});
  const wall = .034;
  g.add(new Mesh(loft(outer, [...edgeProfile(depth, .022, 6)]), tint));
  g.add(new Mesh(loft(outer, [[wall, depth / 2 - .012, -1, 0], [wall, -depth / 2 + .02, -1, 0]]), tint));
  g.add(new Mesh(loft(outer, [[.022, depth / 2, 0, 1], [wall, depth / 2 - .012, -.7, .7]]), tint));
  const hole = shift(contour(.41, .86, .2), .25, .54);
  const plate = new Mesh(face(contour(PW + .07 - .044, PH + .07 - .044, R + .013), [hole]), tint); plate.position.z = -depth / 2; g.add(plate);
  const lip = new Mesh(loft(hole, [[0, -depth / 2 - .004, -1, 0], [0, -depth / 2 + .03, -1, 0]]), tint); g.add(lip);
  return g;
}

export function makeCharger() {
  const g = new Group();
  const white = new MeshPhysicalMaterial({color:'#fbfbfc', roughness:.32, clearcoat:.4}), metal = new MeshPhysicalMaterial({color:'#d9dade', metalness:1, roughness:.28});
  const disc = new Mesh(new CylinderGeometry(.375, .375, .06, 72), metal); disc.rotation.x = Math.PI / 2;
  const top = new Mesh(new CylinderGeometry(.352, .352, .064, 72), white); top.rotation.x = Math.PI / 2;
  const curve = new CatmullRomCurve3([[0, -.37, 0], [.01, -.58, 0], [.08, -.82, 0], [.2, -1, 0], [.24, -1.2, 0], [.12, -1.36, 0]].map(p => new Vector3(...p)));
  const cable = new Mesh(new TubeGeometry(curve, 80, .021, 12), white);
  const plug = new Mesh(new CapsuleGeometry(.04, .12, 6, 18), white); plug.position.set(.055, -1.43, 0); plug.rotation.z = -.72;
  g.add(disc, top, cable, plug);
  return g;
}

export function makeBuds() {
  const g = new Group();
  const white = new MeshPhysicalMaterial({color:'#f4f5f8', roughness:.24}), tip = new MeshStandardMaterial({color:'#e4e3e8', roughness:.75});
  for (const side of [-1, 1]) {
    const bud = new Group();
    const head = new Mesh(new SphereGeometry(.13, 40, 32), white); head.scale.set(1, .94, .86);
    const stem = new Mesh(new CapsuleGeometry(.041, .27, 10, 28), white); stem.position.set(-side * .055, -.21, -.02); stem.rotation.z = -side * .07;
    const neck = new Mesh(new CylinderGeometry(.052, .072, .1, 28), white); neck.position.set(side * .1, .035, .05); neck.rotation.z = -side * 1.15; neck.rotation.y = -side * .4;
    const cone = new Mesh(new SphereGeometry(.075, 28, 20), tip); cone.scale.set(.72, 1, 1); cone.position.set(side * .165, .064, .075); cone.rotation.z = side * .4;
    const vent = new Mesh(new CapsuleGeometry(.012, .06, 4, 12), dark); vent.position.set(-side * .045, .02, .108); vent.rotation.z = side * .5;
    bud.add(head, stem, neck, cone, vent);
    bud.position.set(side * .23, side * .05, 0); bud.rotation.set(.1, side * -.35, side * -.16);
    g.add(bud);
  }
  return g;
}

export function makeSim(texture) {
  const g = new Group(), w = 1.14, h = .72, points = contour(w, h, .045, 8);
  const red = new MeshPhysicalMaterial({color:'#c80000', roughness:.35, clearcoat:.4});
  g.add(new Mesh(loft(points, edgeProfile(.014, .003, 2)), red));
  const front = new Mesh(face(contour(w - .006, h - .006, .042, 8)), new MeshPhysicalMaterial({map:texture, roughness:.32, clearcoat:.7, clearcoatRoughness:.15})); front.position.z = .0071;
  const back = new Mesh(front.geometry, red); back.position.z = -.0071; back.rotation.y = Math.PI;
  g.add(front, back);
  return g;
}

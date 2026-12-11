import {
  BufferGeometry, CatmullRomCurve3, Float32BufferAttribute, Group, Mesh,
  PerspectiveCamera, Scene, ShaderMaterial, SphereGeometry, Vector3, WebGLRenderer,
} from 'three';
export {createPhone} from './phone3d';

// Studio lighting in display space. Reflect long white softboxes and a dark flag
// across the bevels, without an HDR download or a second transmission render.
const vertexShader = `
  varying vec3 vNormal, vView;
  varying vec2 vUv;
  void main(){
    vec4 p = modelViewMatrix * vec4(position, 1.);
    vView = -p.xyz;
    vNormal = normalMatrix * normal;
    vUv = uv;
    gl_Position = projectionMatrix * p;
  }`;
const fragmentShader = `
  uniform float ruby, phase, onRed;
  varying vec3 vNormal, vView;
  varying vec2 vUv;
  float box(float x, float width, float blur) {
    return 1. - smoothstep(width, width + blur, abs(x));
  }
  void main(){
    vec3 V = normalize(vView);
    vec3 N = normalize(vNormal) * (gl_FrontFacing ? 1. : -1.);
    vec3 R = reflect(-V,N);
    float edge = pow(1. - abs(dot(N,V)), 2.4);
    float u = vUv.x;
    float a = R.y + .22 * R.x + .19 * sin(10. * u + phase * 2.) - .2;
    float b = R.x - R.z * .52 + phase * .25;
    float soft = clamp(.52 + R.y * .42 + .23 * sin(12. * u - phase * 3.), 0., 1.);
    float shine = box(a, .043, .026) * .74 + box(a+.083,.009,.012)
      + box(b-.61,.058,.045) * .7 + box(R.y+.86,.017,.033) * .68;
    float flag = box(a-.38,.09,.13) * .43 + box(b+.46,.06,.11) * .28;
    float white = clamp(.94 * edge + shine + .19 * box(a, .18, .16), 0., 1.);
    vec3 base = mix(vec3(.53,.002,.032), vec3(1.1,.042,.081), soft);
    vec3 clear = mix(vec3(.60,.635,.705),vec3(1.,.99,.99),soft);
    clear = mix(clear,vec3(1.,.34,.36),onRed * (1. - edge) * .65);
    vec3 color = mix(clear,base,ruby) * (1. - flag);
    color += vec3(.22,.09,.092) * box(a+.22,.026,.13);
    color = mix(color,vec3(1.),white);
    float alpha = mix(.54 + white * .43 + flag*.28, .97,ruby);
    gl_FragColor = vec4(color,alpha);
  }`;

// The strips have a rounded rectangular cross-section. Sweep it through a
// parallel-transport frame so it stays continuous through the tight return bends.
function strip(points, width, twist, offset) {
  const curve = new CatmullRomCurve3(points.map(p => new Vector3(...p)));
  const steps = 168, count = 18;
  const {normals, binormals} = curve.computeFrenetFrames(steps, false);
  const positions = [], uv = [], indices = [];
  const signed = x => Math.sign(x) * Math.abs(x) ** .52;
  for (let i = 0; i <= steps; i++) {
    const u = i / steps, center = curve.getPointAt(u);
    const angle = twist * u + offset + .54 * Math.sin(u * 9);
    const across = normals[i].clone().multiplyScalar(Math.cos(angle)).addScaledVector(binormals[i], Math.sin(angle));
    const up = binormals[i].clone().multiplyScalar(Math.cos(angle)).addScaledVector(normals[i], -Math.sin(angle));
    const size = width * (.78 + .22 * Math.cos(u * 12));
    for (let j = 0; j < count; j++) {
      const phi = Math.PI * 2 * j / count;
      const v = center.clone().addScaledVector(across, size * signed(Math.cos(phi))).addScaledVector(up, size * .18 * signed(Math.sin(phi)));
      positions.push(v.x, v.y, v.z);
      uv.push(u, j / count);
      if (!i) continue;
      const a = i * count + j, b = i * count + (j + 1) % count;
      indices.push(a - count, b - count, a, b - count, b, a);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setIndex(indices);
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  geometry.computeVertexNormals();
  return geometry;
}

const paths = {
  city:[
    [[-10,2,-1],[-6,1.7,0],[-4.6,-.7,1],[-3,-2.6,0],[1,-3.35,-1],[4,-2,0],[5.35,1,.4],[7.6,2.3,0],[10,2,-2]],
    [[-10,-.4,0],[-6,.35,0],[-5,-1.1,1],[-3,-2.5,1.8],[1.5,-2.8,1],[4.5,-.36,.8],[5.5,.82,-.2],[10,1.5,-1]],
  ],
  mood:[
    [[-10,-2,-1],[-6.7,-1,0],[-3.3,2.15,-1],[1.1,2.2,-1],[3.7,.1,0],[2.95,-1.9,.9],[.24,-2.8,1.3],[-3.5,-1.66,0],[-2,.24,-1],[3,1.3,-2],[10,3,0]],
    [[-10,1.7,0],[-5,1.3,1],[-3.65,-1.6,-.4],[-1.64,-2.46,0],[1.8,-2.05,1],[4.5,.24,0],[5.6,2.23,-1],[10,2.5,0]],
  ],
  call:[
    [[-10,-2.5,0],[-5,-2,-.7],[-3,-.5,-1],[.5,.3,-1],[3.5,-1.45,.3],[5.5,-1.8,1],[10,1.1,0]],
    [[-10,-3.2,0],[-4.7,-1.8,0],[-3.8,1,-1],[-1,2,-1.6],[4,1.7,-1],[5,-.38,0],[3,-2.25,1],[-1,-2.3,1],[-1.5,-.4,-1],[3.6,2.9,-1],[10,3,0]],
  ],
};
const drops = {
  city:[[-4.35,2.5,.26],[-3.7,1.89,.11],[2,2.8,.33],[4.62,1.41,.14],[4.4,-2.64,.29],[-4.9,-2.6,.17]],
  mood:[[-3.47,2.73,.42],[-2.39,3.21,.16],[3.58,2.35,.28],[2.78,2,.12],[4,-1.49,.35],[-3.25,-2.7,.19],[2.51,-2.95,.13]],
  call:[[-3.54,-1.48,.3],[-3,2.88,.16],[4.4,2.81,.26],[3.57,-2.74,.14]],
};

export function createRibbon(canvas, gl, name) {
  const renderer = new WebGLRenderer({canvas, context:gl, alpha:true, antialias:true});
  const camera = new PerspectiveCamera(32, 1.6, .1, 42);
  camera.position.z = 5 / Math.tan(16 * Math.PI / 180);
  const world = new Scene(), coils = new Group();
  world.add(coils);
  let failed = false;
  renderer.debug.onShaderError = () => { failed = true; };
  const phase = {value:0};
  const materials = [1, 0].map(value => new ShaderMaterial({
    vertexShader, fragmentShader, transparent:true,
    uniforms:{phase, ruby:{value}, onRed:{value:name === 'call' ? 1 : 0}},
  }));
  const bands = paths[name].map((points, i) => {
    const geometry = strip(points, i ? .49 : .68, i ? -4.7 : 5.6, i ? 1.35 : .35);
    const mesh = new Mesh(geometry, materials[i]);
    coils.add(mesh);
    return mesh;
  });
  const sphere = new SphereGeometry(1, 32, 20);
  const beads = drops[name].map(([x, y, r], i) => {
    const mesh = new Mesh(sphere, materials[(i + 1) % 2]);
    mesh.scale.setScalar(r);
    mesh.position.set(x, y, i % 3 - 1);
    world.add(mesh);
    return mesh;
  });

  return {
    draw(t, x, y) {
      // Bound area even on a 3x screen. Draw at most once per scroll/pointer frame.
      const width = Math.min(1540, Math.round(canvas.clientWidth * Math.min(Math.max(devicePixelRatio, 1.5), 1.8)));
      if (!width) return;
      if (width !== canvas.width) renderer.setSize(width, Math.round(width / 1.6), false);
      phase.value = t * 3 + x * .6;
      coils.rotation.set(-t * .92 + y * .22, t * .41 + x * .18, t * .45 - y * .082);
      bands[1].rotation.x = t * .55;
      beads.forEach((mesh, i) => {
        const [bx, by] = drops[name][i];
        mesh.position.y = by + t * (1 + i % 3) + y * .37;
        mesh.position.x = bx + x * (.24 + i % 3 * .16) + .62 * Math.sin(t * 4 + i);
      });
      renderer.render(world, camera);
      if (failed) throw new Error('Unable to shade glass');
    },
    dispose() {
      bands.forEach(mesh => mesh.geometry.dispose());
      sphere.dispose();
      materials.forEach(material => material.dispose());
      renderer.dispose();
    },
  };
}

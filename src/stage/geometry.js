import {BufferGeometry, Float32BufferAttribute, Shape, ShapeGeometry, Path} from 'three';

// Rounded rectangle with continuous-curvature corners, as points plus outward normals.
export function contour(w, h, r, steps = 18) {
  const e = Math.min(r * 1.28, w / 2, h / 2), k = e * .34, x = w / 2, y = h / 2;
  const corners = [
    [[x, y - e], [x, y - k], [x - k, y], [x - e, y]],
    [[-x + e, y], [-x + k, y], [-x, y - k], [-x, y - e]],
    [[-x, -y + e], [-x, -y + k], [-x + k, -y], [-x + e, -y]],
    [[x - e, -y], [x - k, -y], [x, -y + k], [x, -y + e]],
  ];
  const points = [];
  for (const [a, b, c, d] of corners) for (let i = 0; i <= steps; i++) {
    const t = i / steps, u = 1 - t;
    const at = n => u * u * u * a[n] + 3 * u * u * t * b[n] + 3 * u * t * t * c[n] + t * t * t * d[n];
    const slope = n => u * u * (b[n] - a[n]) + 2 * u * t * (c[n] - b[n]) + t * t * (d[n] - c[n]);
    const tx = slope(0), ty = slope(1), len = Math.hypot(tx, ty) || 1;
    points.push({x:at(0), y:at(1), nx:ty / len, ny:-tx / len});
  }
  return points;
}

// Sweep an edge profile around the contour. Normals are analytic, so metal edges stay smooth.
// profile rows: [inset, z, normalOut, normalZ]
export function loft(points, profile) {
  const position = [], normal = [], index = [], row = points.length + 1;
  for (const [inset, z, out, nz] of profile) for (let i = 0; i <= points.length; i++) {
    const p = points[i % points.length];
    position.push(p.x - p.nx * inset, p.y - p.ny * inset, z);
    normal.push(p.nx * out, p.ny * out, nz);
  }
  for (let j = 0; j < profile.length - 1; j++) for (let i = 0; i < points.length; i++) {
    const a = j * row + i, b = a + 1, c = a + row, d = c + 1;
    index.push(a, c, b, b, c, d);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(normal, 3));
  geometry.setIndex(index);
  return geometry;
}

// Flat side with quarter-round edges, front to back.
export function edgeProfile(depth, bevel, segments = 7) {
  const rows = [];
  for (let i = 0; i <= segments; i++) {
    const a = i / segments * Math.PI / 2;
    rows.push([bevel * (1 - Math.sin(a)), depth / 2 - bevel * (1 - Math.cos(a)), Math.sin(a), Math.cos(a)]);
  }
  return [...rows, ...rows.slice().reverse().map(([inset, z, out, nz]) => [inset, -z, out, -nz])];
}

// Flat face with 0..1 texture coordinates; holes are contours too.
export function face(points, holes = []) {
  const shape = new Shape();
  points.forEach((p, i) => i ? shape.lineTo(p.x, p.y) : shape.moveTo(p.x, p.y));
  for (const hole of holes) {
    const path = new Path();
    hole.forEach((p, i) => i ? path.lineTo(p.x, p.y) : path.moveTo(p.x, p.y));
    shape.holes.push(path);
  }
  const geometry = new ShapeGeometry(shape);
  geometry.computeBoundingBox();
  const {min, max} = geometry.boundingBox, pos = geometry.attributes.position, uv = geometry.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) - min.x) / (max.x - min.x), (pos.getY(i) - min.y) / (max.y - min.y));
  return geometry;
}

export const shift = (points, dx, dy) => points.map(p => ({...p, x:p.x + dx, y:p.y + dy}));

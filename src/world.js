// Builds the 3D world from the map: extruded hex terrain, water, trees, mountains, hills, farms, cities,
// rivers, borders and resource icons. World units are kilometres; x east, z south, y up (exaggerated).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TERRAIN, RES, IMPROVEMENT, STATE_COLORS, citySize } from './data.js';

const rand = (i, s = 0) => { let h = (i * 2654435761 + s * 40503) >>> 0; h ^= h >>> 15; h = Math.imul(h, 2246822507) >>> 0; h ^= h >>> 13; h = Math.imul(h, 3266489909) >>> 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const col = (hex) => new THREE.Color(hex);

export function topHeight(m, i) {
  const t = m.terrain[i];
  if (t <= 1) return 0;
  if (t === 2) return 1.2 + Math.max(0, m.elev[i]) / 900;
  let h = 1.6 + Math.min(4300, Math.max(0, m.elev[i])) / 650;
  if (m.relief[i] === 1) h += 0.6;
  return h;
}

// Corner k of hex i (pointy-top): angle 30° + 60°k, in world xz.
function corner(m, i, k, scale = 1) {
  const a = ((60 * k + 30) * Math.PI) / 180;
  return [m.cx(i) + Math.cos(a) * m.meta.size * scale, -(m.cy(i) + Math.sin(a) * m.meta.size * scale)];
}

export function terrainColor(m, i, out = new THREE.Color()) {
  const t = m.terrain[i];
  out.setRGB(...TERRAIN[t].color);
  if (t <= 2) {
    if (t === 0) out.lerp(col('#0b2545'), Math.min(1, Math.max(0, -m.elev[i] - 200) / 3500));
    return out;
  }
  const f = m.feature[i];
  if (f === 3) out.lerp(col('#5b7f5a'), 0.55);
  if (f === 4) out.lerp(col('#7fb045'), 0.6);
  if (f === 1 || f === 2) out.lerp(col('#2f5e2a'), 0.45);
  if (m.crop[i] >= 45 && f !== 1) out.lerp(col(m.ppt[i] > 650 ? '#8db33f' : '#c9b458'), 0.35);
  if (m.urban[i] >= 30) out.lerp(col('#8d8d86'), 0.35);
  if (m.relief[i] === 2) out.lerp(col('#7a6a58'), 0.5);
  out.multiplyScalar(0.94 + rand(i) * 0.12);
  return out;
}

export function buildWorld(m, scene) {
  const N = m.N;
  const H = new Float32Array(N);
  for (let i = 0; i < N; i++) H[i] = topHeight(m, i);
  m.H = H;
  const groups = {};

  // ---- hex terrain: tops and the walls down to lower neighbours ----
  function hexMesh(filter, material) {
    let tri = 0;
    for (let i = 0; i < N; i++) if (filter(i)) { tri += 6; for (let d = 0; d < 6; d++) { const j = m.nb(i, d); if (j < 0 || H[j] < H[i] - 0.01) tri += 2; } }
    const pos = new Float32Array(tri * 9), colr = new Float32Array(tri * 9), cell = new Float32Array(tri * 3);
    let v = 0;
    const c = new THREE.Color(), c2 = new THREE.Color(), c3 = new THREE.Color();
    const put = (x, y, z, cc, i) => { pos[v * 3] = x; pos[v * 3 + 1] = y; pos[v * 3 + 2] = z; colr[v * 3] = cc.r; colr[v * 3 + 1] = cc.g; colr[v * 3 + 2] = cc.b; cell[v] = i; v++; };
    for (let i = 0; i < N; i++) {
      if (!filter(i)) continue;
      terrainColor(m, i, c);
      c2.copy(c).multiplyScalar(1.07);
      c3.copy(c).multiplyScalar(0.86);
      const x = m.cx(i), z = -m.cy(i), y = H[i];
      for (let k = 0; k < 6; k++) {
        const [ax, az] = corner(m, i, k), [bx, bz] = corner(m, i, (k + 1) % 6);
        put(x, y, z, c2, i); put(ax, y, az, c3, i); put(bx, y, bz, c3, i);
      }
      // Walls: edge d lies between corners d-1 and d (direction d at 60°·d).
      for (let d = 0; d < 6; d++) {
        const j = m.nb(i, d);
        const yb = j < 0 ? -2 : H[j];
        if (j >= 0 && yb >= y - 0.01) continue;
        const [ax, az] = corner(m, i, (d + 5) % 6), [bx, bz] = corner(m, i, d);
        const w = c3.clone().multiplyScalar(0.72);
        put(ax, y, az, w, i); put(bx, yb, bz, w, i); put(bx, y, bz, w, i);
        put(ax, y, az, w, i); put(ax, yb, az, w, i); put(bx, yb, bz, w, i);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(colr, 3));
    g.setAttribute('cell', new THREE.BufferAttribute(cell, 1));
    g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, material);
    scene.add(mesh);
    return mesh;
  }
  const landMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  // Foreign land (Canada, Mexico) is drawn dimmer, like land outside your borders, in the shader.
  landMat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float dim;\nvarying float vDim;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvDim = dim;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vDim;').replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(dot(gl_FragColor.rgb, vec3(0.3,0.59,0.11))) * 0.55 + vec3(0.03,0.04,0.06), vDim * 0.75);');
  };
  const land = hexMesh((i) => !m.isWater(i), landMat);
  {
    const cellA = land.geometry.getAttribute('cell');
    const dim = new Float32Array(cellA.count);
    for (let k = 0; k < cellA.count; k++) dim[k] = m.owner[cellA.array[k]] ? 0 : 1;
    land.geometry.setAttribute('dim', new THREE.BufferAttribute(dim, 1));
  }
  const waterMat = new THREE.ShaderMaterial({
    vertexColors: true,
    uniforms: { uTime: { value: 0 }, fogColor: { value: new THREE.Color() }, fogNear: { value: 1 }, fogFar: { value: 2 } },
    fog: true,
    vertexShader: `varying vec3 vColor; varying vec3 vPos;
      #include <fog_pars_vertex>
      void main(){ vColor = color; vPos = position; vec4 mvPosition = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
      }`,
    fragmentShader: `uniform float uTime; varying vec3 vColor; varying vec3 vPos;
      #include <fog_pars_fragment>
      float n(vec2 p){ return sin(p.x*0.21+uTime*0.9)*sin(p.y*0.17-uTime*0.7) + 0.5*sin(p.x*0.53-p.y*0.41+uTime*1.6); }
      void main(){ float w = n(vPos.xz); vec3 c = vColor * (0.92 + 0.08*w) + vec3(0.9,0.95,1.0) * smoothstep(1.05,1.45,w) * 0.12; gl_FragColor = vec4(c,1.0);
      #include <fog_fragment>
      }`,
  });
  const water = hexMesh((i) => m.isWater(i), waterMat);
  groups.land = land;
  groups.water = water;
  // A deep-sea plane under everything, out to the horizon.
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(40000, 40000), new THREE.MeshBasicMaterial({ color: '#0d2a47' }));
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = -2.2;
  scene.add(sea);

  // ---- instanced decorations ----
  const dummy = new THREE.Object3D();
  function instanced(geo, mat, items, place) {
    const mesh = new THREE.InstancedMesh(geo, mat, items.length);
    const c = new THREE.Color();
    items.forEach((it, k) => { place(it, dummy, c); dummy.updateMatrix(); mesh.setMatrixAt(k, dummy.matrix); mesh.setColorAt(k, c); });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    scene.add(mesh);
    return mesh;
  }
  const lambert = (o = {}) => new THREE.MeshLambertMaterial({ ...o });
  const spot = (i, s, k, r = 0.62) => { const a = rand(i, k * 3 + s) * Math.PI * 2, d = Math.sqrt(rand(i, k * 7 + s + 1)) * m.meta.size * r; return [m.cx(i) + Math.cos(a) * d, -(m.cy(i) + Math.sin(a) * d)]; };

  // Trees: conifers where the land cover is needleleaf or it's cold or high, broadleaf otherwise.
  const conifers = [], broad = [];
  for (let i = 0; i < N; i++) {
    if (m.feature[i] !== 1 && m.feature[i] !== 2) continue;
    if (m.relief[i] === 2) continue;
    const needle = m.landcover[i] === 1 || m.landcover[i] === 3 || m.elev[i] > 1200 || m.tmean[i] < 70 || (m.landcover[i] === 5 && rand(i, 9) < 0.5);
    const count = 3 + Math.floor((m.forest[i] / 100) * 5);
    for (let k = 0; k < count; k++) (needle && !(m.landcover[i] === 5 && k % 2) ? conifers : broad).push([i, k]);
  }
  const merge = (list) => mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g)));
  const conGeo = merge([new THREE.ConeGeometry(1.15, 3.4, 6, 1, true).translate(0, 2.3, 0), new THREE.CylinderGeometry(0.22, 0.28, 0.8, 4, 1, true).translate(0, 0.4, 0)]);
  groups.conifers = instanced(conGeo, lambert({ flatShading: true }), conifers, ([i, k], o, c) => {
    const [x, z] = spot(i, 1, k);
    const s = 0.85 + rand(i, k + 40) * 0.6;
    o.position.set(x, H[i], z); o.scale.setScalar(s); o.rotation.set(0, rand(i, k) * 6, 0);
    c.set(m.foreign[i] ? '#33493b' : '#2d6a3e').offsetHSL((rand(i, k + 5) - 0.5) * 0.05, 0, (rand(i, k + 6) - 0.5) * 0.12);
  });
  const broadGeo = merge([new THREE.OctahedronGeometry(1.35, 0).translate(0, 2.2, 0), new THREE.CylinderGeometry(0.22, 0.3, 1.2, 4, 1, true).translate(0, 0.6, 0)]);
  groups.broad = instanced(broadGeo, lambert({ flatShading: true }), broad, ([i, k], o, c) => {
    const [x, z] = spot(i, 2, k);
    const s = 0.8 + rand(i, k + 41) * 0.6;
    o.position.set(x, H[i], z); o.scale.setScalar(s); o.rotation.set(0, rand(i, k) * 6, 0);
    c.set(m.feature[i] === 2 ? '#4f9a3a' : '#5d8f3a').offsetHSL((rand(i, k + 5) - 0.5) * 0.06, 0, (rand(i, k + 6) - 0.5) * 0.14);
  });

  // Mountains: two or three jagged peaks per hex, snow on the high ones.
  const peaks = [];
  for (let i = 0; i < N; i++) if (m.relief[i] === 2) { const n = 2 + (rand(i, 4) < 0.5 ? 1 : 0); for (let k = 0; k < n; k++) peaks.push([i, k]); }
  const mGeo = new THREE.ConeGeometry(1, 1, 6, 3);
  {
    const p = mGeo.getAttribute('position');
    for (let k = 0; k < p.count; k++) { const y = p.getY(k); if (y < 0.49) { p.setX(k, p.getX(k) * (0.85 + Math.random() * 0.3)); p.setZ(k, p.getZ(k) * (0.85 + Math.random() * 0.3)); p.setY(k, y + (Math.random() - 0.5) * 0.08); } }
    mGeo.translate(0, 0.5, 0);
    const cc = new Float32Array(p.count * 3);
    for (let k = 0; k < p.count; k++) { const y = p.getY(k); const snow = y > 0.7 ? 1 : 0; const v = snow ? [0.95, 0.96, 1] : y > 0.3 ? [0.5, 0.45, 0.4] : [0.4, 0.36, 0.31]; cc.set(v, k * 3); }
    mGeo.setAttribute('color', new THREE.BufferAttribute(cc, 3));
    mGeo.computeVertexNormals();
  }
  groups.mountains = instanced(mGeo, lambert({ vertexColors: true, flatShading: true }), peaks, ([i, k], o, c) => {
    const [x, z] = k === 0 ? [m.cx(i) + (rand(i, 50) - 0.5) * 4, -m.cy(i) + (rand(i, 51) - 0.5) * 4] : spot(i, 3, k, 0.5);
    const h = (k === 0 ? 1 : 0.7) * (4.5 + Math.min(7, m.elevRange[i] / 260) + Math.max(0, m.elev[i] - 1500) / 700);
    const rad = (k === 0 ? 7.5 : 5.5) * (0.85 + rand(i, k + 60) * 0.3);
    o.position.set(x, H[i] - 0.2, z); o.scale.set(rad, h, rad); o.rotation.set(0, rand(i, k) * 6, 0);
    const warm = m.tmean[i] > 80 && m.elev[i] < 2600;
    c.set(m.foreign[i] && !m.owner[i] ? '#8a8a8a' : warm ? '#d9b38c' : m.elev[i] > 2300 || m.tmean[i] < 30 ? '#ffffff' : '#c9b9a6');
  });

  // Hills: soft mounds tinted like the land under them.
  const hills = [];
  for (let i = 0; i < N; i++) if (m.relief[i] === 1) for (let k = 0; k < 2; k++) hills.push([i, k]);
  const hillGeo = new THREE.SphereGeometry(1, 8, 3, 0, Math.PI * 2, 0, Math.PI / 2);
  const tc = new THREE.Color();
  groups.hills = instanced(hillGeo, lambert({ flatShading: false }), hills, ([i, k], o, c) => {
    const [x, z] = spot(i, 5, k, 0.5);
    const s = 4.4 + rand(i, k + 9) * 2.6;
    o.position.set(x, H[i] - 0.3, z); o.scale.set(s, 1.3 + rand(i, k) * 1.2, s * 0.8); o.rotation.set(0, rand(i, k + 1) * 6, 0);
    c.copy(terrainColor(m, i, tc)).multiplyScalar(0.88);
  });

  // Farm fields on cropland: patchwork plots.
  const plots = [];
  for (let i = 0; i < N; i++) if (m.crop[i] >= 45 && !m.isWater(i) && m.relief[i] === 0 && m.cityAt[i] < 0 && m.feature[i] !== 1) for (let k = 0; k < 4; k++) plots.push([i, k]);
  const plotGeo = new THREE.BoxGeometry(1, 0.12, 1);
  groups.farms = instanced(plotGeo, lambert(), plots, ([i, k], o, c) => {
    const [x, z] = spot(i, 6, k, 0.55);
    o.position.set(x, H[i] + 0.04, z); o.scale.set(5 + rand(i, k) * 3, 1, 3 + rand(i, k + 2) * 3); o.rotation.set(0, Math.round(rand(i, 77) * 3) * (Math.PI / 6), 0);
    const pal = m.ppt[i] > 650 ? ['#9ccc4a', '#6e9d2f', '#d8c25a', '#b8d36a'] : ['#e3c770', '#cfae55', '#b7c565', '#efd98b'];
    c.set(pal[(k + Math.floor(rand(i, 3) * 4)) % 4]);
  });

  // Marsh reeds and pools; desert dunes.
  const reeds = [], dunes = [];
  for (let i = 0; i < N; i++) {
    if (m.feature[i] === 3) for (let k = 0; k < 9; k++) reeds.push([i, k]);
    if (m.terrain[i] === 5 && m.relief[i] === 0 && m.ppt[i] < 230 && rand(i, 13) < 0.7) for (let k = 0; k < 3; k++) dunes.push([i, k]);
  }
  groups.reeds = instanced(new THREE.CylinderGeometry(0.06, 0.12, 1.6, 4).translate(0, 0.8, 0), lambert(), reeds, ([i, k], o, c) => {
    const [x, z] = spot(i, 7, k, 0.7); o.position.set(x, H[i], z); o.scale.setScalar(0.8 + rand(i, k) * 0.8); c.set(k % 3 ? '#6d8f4e' : '#9aa65a');
  });
  groups.dunes = instanced(new THREE.SphereGeometry(1, 8, 3, 0, Math.PI * 2, 0, Math.PI / 2), lambert(), dunes, ([i, k], o, c) => {
    const [x, z] = spot(i, 8, k, 0.55); o.position.set(x, H[i] - 0.1, z); o.scale.set(4 + rand(i, k) * 2, 0.6 + rand(i, k + 1) * 0.5, 1.4); o.rotation.set(0, 0.6, 0); c.set('#e6c88f');
  });

  // Cities: a plaza and towers, more and taller with population; suburbs on built-up land around them.
  const towers = [], plazas = [];
  m.cities.forEach((ct, k) => {
    const size = citySize(ct.metro || ct.pop);
    plazas.push(ct.cell);
    const n = Math.min(46, 3 + Math.round(size * 1.6));
    for (let b = 0; b < n; b++) towers.push([ct.cell, b, size, n, ct.foreign]);
  });
  for (let i = 0; i < N; i++) if (m.urban[i] >= 25 && m.cityAt[i] < 0 && !m.isWater(i)) for (let b = 0; b < 5; b++) towers.push([i, b, 0, 5, !m.owner[i]]);
  groups.plazas = instanced(new THREE.CylinderGeometry(1, 1, 0.3, 6).rotateY(Math.PI / 6), lambert(), plazas, (i, o, c) => {
    o.position.set(m.cx(i), H[i] + 0.05, -m.cy(i)); o.scale.set(m.meta.size * 0.72, 1, m.meta.size * 0.72); c.set('#b9b3a6');
  });
  groups.towers = instanced(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), lambert(), towers, ([i, b, size, n, foreign], o, c) => {
    // Spiral outwards from the centre; taller in the middle.
    const a = b * 2.39996, d = Math.sqrt(b / n) * m.meta.size * (size ? 0.62 : 0.55);
    const x = m.cx(i) + Math.cos(a) * d + (rand(i, b) - 0.5), z = -m.cy(i) + Math.sin(a) * d;
    const centre = 1 - Math.sqrt(b / n);
    const h = size ? 1 + (size / 4) * (0.4 + centre * 1.8) * (0.6 + rand(i, b + 3) * 0.8) : 0.6 + rand(i, b) * 0.6;
    const w = size ? 1.4 + rand(i, b + 5) * 1.1 : 1.4;
    o.position.set(x, H[i] + 0.1, z); o.scale.set(w, h, w * (0.8 + rand(i, b + 6) * 0.4)); o.rotation.set(0, rand(i, b + 7) * 0.4, 0);
    const pal = foreign ? ['#8a8a8a', '#9c9c9c'] : size >= 10 && centre > 0.5 ? ['#9fc4e0', '#c9d6e3', '#7ea6c9', '#e8e2d0'] : ['#e8dcc4', '#d8c7a8', '#f2ece0', '#c96e4d', '#b9a68a'];
    c.set(pal[Math.floor(rand(i, b + 8) * pal.length)]);
  });

  // ---- rivers: flat ribbons following the land ----
  {
    const pos = [], idx = [];
    for (const r of m.rivers) {
      const w = 0.5 + r.w * 0.45;
      const P = [];
      for (let k = 0; k < r.pts.length; k += 2) P.push([r.pts[k], r.pts[k + 1]]);
      for (let k = 0; k < P.length; k++) {
        const [x, y] = P[k];
        const a = P[Math.max(0, k - 1)], b = P[Math.min(P.length - 1, k + 1)];
        let dx = b[0] - a[0], dy = b[1] - a[1];
        const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L;
        const i = m.cellAt(x, y);
        const h = i >= 0 ? (m.isWater(i) ? 0.15 : H[i] + 0.08) : 0.1;
        const base = pos.length / 3;
        pos.push(x - dy * w, h, -(y + dx * w), x + dy * w, h, -(y - dx * w));
        if (k > 0) idx.push(base - 2, base - 1, base, base - 1, base + 1, base);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    groups.rivers = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#3d8fd1', side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    scene.add(groups.rivers);
  }

  // ---- borders: a coloured band inside each state's edge, like territory borders ----
  {
    const pos = [], colr = [];
    const sc = m.states.map((s) => new THREE.Color(STATE_COLORS[s.color % STATE_COLORS.length]));
    const white = new THREE.Color('#ffffff');
    for (let i = 0; i < N; i++) {
      const o = m.owner[i];
      if (!o || m.isWater(i)) continue;
      for (let d = 0; d < 6; d++) {
        const j = m.nb(i, d);
        if (j >= 0 && m.owner[j] === o) continue;
        const national = j < 0 || !m.owner[j] && !m.isWater(j);
        if (j >= 0 && m.isWater(j) && !m.owner[j]) continue; // coastline: no border band
        const [ax, az] = corner(m, i, (d + 5) % 6), [bx, bz] = corner(m, i, d);
        const [ix, iz] = corner(m, i, (d + 5) % 6, 0.8), [jx, jz] = corner(m, i, d, 0.8);
        const y = H[i] + 0.07;
        const c = national ? white : sc[o];
        pos.push(ax, y, az, bx, y, bz, jx, y, jz, ax, y, az, jx, y, jz, ix, y, iz);
        for (let k = 0; k < 6; k++) colr.push(c.r, c.g, c.b);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3));
    groups.borders = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.78, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
    scene.add(groups.borders);
  }

  // ---- hex grid lines ----
  {
    const pos = [];
    for (let i = 0; i < N; i++) {
      if (m.isWater(i) && m.terrain[i] !== 1) continue;
      const y = H[i] + 0.05;
      for (let k = 0; k < 3; k++) { const [ax, az] = corner(m, i, k), [bx, bz] = corner(m, i, k + 1); pos.push(ax, y, az, bx, y, bz); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    groups.grid = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#000000', transparent: true, opacity: 0.16 }));
    scene.add(groups.grid);
  }

  // ---- icons: resources, improvements, wonders as billboards from one atlas ----
  const kinds = [...Object.keys(RES).map((k) => ['res', k]), ...Object.keys(IMPROVEMENT).map((k) => ['imp', k]), ['wonder', 'park'], ['wonder', 'peak']];
  const CELL = 128, COLS_A = 8;
  const atlas = document.createElement('canvas');
  atlas.width = CELL * COLS_A;
  atlas.height = CELL * Math.ceil(kinds.length / COLS_A);
  const g2 = atlas.getContext('2d');
  const slot = new Map();
  kinds.forEach(([group, k], n) => {
    const x = (n % COLS_A) * CELL, y = Math.floor(n / COLS_A) * CELL;
    const def = group === 'res' ? RES[k] : group === 'imp' ? IMPROVEMENT[k] : { icon: k === 'park' ? '🏞️' : '🏔️', color: '#f6d365' };
    const ring = group === 'res' ? ({ Bonus: '#7fb069', Luxury: '#f2c14e', Strategic: '#e76f51' }[def.kind]) : group === 'imp' ? '#8ecae6' : '#ffd166';
    g2.save();
    g2.translate(x + CELL / 2, y + CELL / 2);
    g2.beginPath(); g2.arc(0, 0, 54, 0, Math.PI * 2); g2.fillStyle = 'rgba(10,20,30,0.85)'; g2.fill();
    g2.lineWidth = 9; g2.strokeStyle = ring; g2.stroke();
    if (group === 'wonder') { g2.lineWidth = 3; g2.strokeStyle = '#fff'; g2.beginPath(); g2.arc(0, 0, 61, 0, Math.PI * 2); g2.stroke(); }
    g2.font = '64px "Noto Color Emoji", "Apple Color Emoji", "Segoe UI Emoji", sans-serif';
    g2.textAlign = 'center'; g2.textBaseline = 'middle';
    g2.fillText(def.icon, 0, 5);
    g2.restore();
    slot.set(`${group}:${k}`, [x / atlas.width, y / atlas.height, CELL / atlas.width, CELL / atlas.height]);
  });
  const tex = new THREE.CanvasTexture(atlas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  function billboards(items, scale) {
    const base = new THREE.PlaneGeometry(1, 1);
    const g = new THREE.InstancedBufferGeometry();
    g.index = base.index;
    g.setAttribute('position', base.getAttribute('position'));
    g.setAttribute('uv', base.getAttribute('uv'));
    const off = new Float32Array(items.length * 3), rect = new Float32Array(items.length * 4), sz = new Float32Array(items.length);
    items.forEach((it, k) => { off.set([m.cx(it.cell) + (it.dx || 0), H[it.cell] + it.lift, -m.cy(it.cell) + (it.dz || 0)], k * 3); rect.set(slot.get(it.key), k * 4); sz[k] = it.size || 1; });
    g.setAttribute('offset', new THREE.InstancedBufferAttribute(off, 3));
    g.setAttribute('rect', new THREE.InstancedBufferAttribute(rect, 4));
    g.setAttribute('isize', new THREE.InstancedBufferAttribute(sz, 1));
    g.instanceCount = items.length;
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { map: { value: tex }, uScale: { value: scale }, uFade: { value: 1 } },
      vertexShader: `attribute vec3 offset; attribute vec4 rect; attribute float isize; uniform float uScale; varying vec2 vUv;
        void main(){ vUv = rect.xy + vec2(uv.x, 1.0 - uv.y) * rect.zw; vUv.y = 1.0 - vUv.y; vec4 mv = modelViewMatrix * vec4(offset, 1.0);
        float s = uScale * isize * clamp(-mv.z / 420.0, 0.9, 2.6); mv.xy += position.xy * s; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: 'uniform sampler2D map; uniform float uFade; varying vec2 vUv; void main(){ vec4 c = texture2D(map, vUv); if (c.a < 0.05) discard; gl_FragColor = vec4(c.rgb, c.a * uFade); }',
    });
    const mesh = new THREE.Mesh(g, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = 10;
    scene.add(mesh);
    return mesh;
  }
  const lift = (i) => (m.relief[i] === 2 ? 9 : m.feature[i] === 1 ? 5.5 : 3.2);
  groups.resources = billboards(m.resources.map((r) => ({ cell: r.cell, key: `res:${r.type}`, lift: lift(r.cell), dx: m.impAt[r.cell] >= 0 ? -5 : 0 })), 9);
  groups.improvements = billboards(m.improvements.filter((r, k) => m.impAt[r.cell] === k).map((r) => ({ cell: r.cell, key: `imp:${r.type}`, lift: lift(r.cell) + 1, dx: m.resAt[r.cell] >= 0 ? 5 : 0 })), 8);
  groups.wonders = billboards(m.wonders.map((w) => ({ cell: w.cell, key: `wonder:${w.type}`, lift: lift(w.cell) + 6, size: 1.35 })), 9);

  // ---- selection and hover outlines ----
  const ring = (color, width) => {
    const shape = new THREE.Shape();
    const outer = [], inner = [];
    for (let k = 0; k < 6; k++) { const a = ((60 * k + 30) * Math.PI) / 180; outer.push(new THREE.Vector2(Math.cos(a), Math.sin(a))); inner.push(new THREE.Vector2(Math.cos(a) * (1 - width), Math.sin(a) * (1 - width))); }
    shape.setFromPoints(outer);
    shape.holes.push(new THREE.Path(inner.reverse()));
    const g = new THREE.ShapeGeometry(shape).rotateX(Math.PI / 2);
    const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95, depthTest: false, side: THREE.DoubleSide }));
    mesh.scale.setScalar(m.meta.size);
    mesh.renderOrder = 20;
    mesh.visible = false;
    scene.add(mesh);
    return mesh;
  };
  groups.hover = ring('#ffffff', 0.12);
  groups.select = ring('#ffd166', 0.2);
  // A soft area ring for a city's worked tiles.
  groups.cityArea = new THREE.Group();
  scene.add(groups.cityArea);

  groups.waterMat = waterMat;
  return groups;
}

// Recolour the land for a lens (data view) without rebuilding geometry.
export function applyLens(m, groups, lens) {
  const g = groups.land.geometry;
  const cellA = g.getAttribute('cell');
  const colorA = g.getAttribute('color');
  if (!g.userData.base) g.userData.base = colorA.array.slice();
  const base = g.userData.base;
  if (lens === 'terrain') { colorA.array.set(base); colorA.needsUpdate = true; return; }
  const c = new THREE.Color();
  const ramp = (stops, t) => {
    t = Math.max(0, Math.min(1, t));
    const k = Math.min(stops.length - 2, Math.floor(t * (stops.length - 1)));
    const f = t * (stops.length - 1) - k;
    return c.set(stops[k]).lerp(new THREE.Color(stops[k + 1]), f);
  };
  const cache = new Map();
  const colorOf = (i) => {
    if (cache.has(i)) return cache.get(i);
    let out;
    if (lens === 'political') out = m.owner[i] ? c.set(STATE_COLORS[m.states[m.owner[i]].color % STATE_COLORS.length]).lerp(new THREE.Color('#ffffff'), 0.25) : c.set('#555');
    else if (lens === 'rain') out = ramp(['#8c510a', '#d8b365', '#f6e8c3', '#c7eae5', '#5ab4ac', '#01665e', '#003c30'], m.ppt[i] / (m.meta.text?.rainMax || 2400));
    else if (lens === 'temp') out = ramp(['#313695', '#4575b4', '#74add1', '#abd9e9', '#fee090', '#fdae61', '#f46d43', '#d73027', '#a50026'], (m.tmean[i] / 10 + 4) / 30);
    else if (lens === 'elev') out = ramp(['#1a9850', '#91cf60', '#d9ef8b', '#fee08b', '#fc8d59', '#b35806', '#7f3b08', '#ffffff'], Math.max(0, m.elev[i]) / 4000);
    else if (lens === 'people') {
      const co = m.counties[m.county[i]];
      // County density, people per km², on a log scale.
      if (!m.countyArea) { m.countyArea = new Float32Array(m.counties.length); const a = 1.5 * Math.sqrt(3) * m.meta.size ** 2; for (let q = 0; q < m.N; q++) if (m.owner[q] && !m.isWater(q)) m.countyArea[m.county[q]] += a; }
      const dens = co && m.countyArea[m.county[i]] ? co[2] / m.countyArea[m.county[i]] : 0;
      out = ramp(['#f7fcf5', '#c7e9c0', '#74c476', '#238b45', '#00441b', '#081d58'], Math.log10(1 + dens) / 3.3);
    } else if (lens === 'es') {
      // Economic Survey lens: each state's colour is worked out in main.js; no data stays grey.
      const col = m.owner[i] ? m.esStateColors?.[m.owner[i]] : null;
      out = c.set(col || (m.owner[i] ? '#585d66' : '#33373d'));
    } else if (lens === 'cover') out = c.set(['#000', '#05450a', '#086a10', '#54a708', '#78d203', '#009900', '#c6b044', '#dcd159', '#dade48', '#fbff13', '#b6ff05', '#27ff87', '#c24f44', '#a5a5a5', '#ff6d4c', '#69fff8', '#f9ffa4', '#1c0dff'][m.landcover[i]] || '#000');
    const v = [out.r, out.g, out.b];
    cache.set(i, v);
    return v;
  };
  for (let k = 0; k < cellA.count; k++) {
    const i = cellA.array[k];
    const [r, gg, b] = colorOf(i);
    // Keep the wall shading: scale by how dark the base vertex was compared with the hex top.
    const shade = Math.min(1.1, (base[k * 3] + base[k * 3 + 1] + base[k * 3 + 2]) / Math.max(0.05, 3 * 0.6) * 0.55 + 0.45);
    colorA.array[k * 3] = r * Math.min(1, shade); colorA.array[k * 3 + 1] = gg * Math.min(1, shade); colorA.array[k * 3 + 2] = b * Math.min(1, shade);
  }
  colorA.needsUpdate = true;
}

// The 3D map: OpenStreetMap vector tiles (OpenFreeMap, no key) drawn in a bright game-map palette with
// extruded buildings and a sky, tilted low like an adventure game. Avatars, beacons and rings are three.js,
// drawn inside the map's own WebGL context as a custom layer so they sit in the same 3D space as the buildings.
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import * as THREE from 'three';
import { circle, toLocal } from './geo.js';

const EMPTY = { type: 'FeatureCollection', features: [] };
const TILES = 'https://tiles.openfreemap.org/planet';
const GLYPHS = 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf';

const DAY = {
  ground: '#9de39a', grass: '#86d97f', wood: '#6fcb73', farm: '#b4e89b', residential: '#a8e3a4', sand: '#f3e6a6',
  water: '#59c6f0', waterLine: '#3fb0e0', road: '#fbf6d9', roadMajor: '#fff3b8', roadCase: '#cfc28e', path: '#e8f7d9',
  building: '#dbe9ff', buildingTop: '#fbf4ff', label: '#2b5c56', halo: '#f6fff2', rail: '#b9c9b0',
  sky: '#7fd3ff', horizon: '#e6fbff', fog: '#d9f6ff',
};
const NIGHT = {
  ground: '#1d5a5e', grass: '#1f6a62', wood: '#195c55', farm: '#245f5a', residential: '#21605f', sand: '#4b6a63',
  water: '#16385f', waterLine: '#2b6db0', road: '#5fa7c4', roadMajor: '#8fd2e8', roadCase: '#173f4d', path: '#3b8a8f',
  building: '#2f6f86', buildingTop: '#3d88a3', label: '#d7f6ff', halo: '#0f3442', rail: '#2a5f6a',
  sky: '#101c48', horizon: '#3a3f86', fog: '#25306b',
};

export const isNight = (d = new Date()) => d.getHours() < 6 || d.getHours() >= 19;

function style(c) {
  const byClass = (v, k) => ['match', ['get', 'class'], ['motorway', 'trunk', 'primary'], v[0] * k, ['secondary', 'tertiary'], v[1] * k, 'service', v[2] * k, v[3] * k];
  const roadsW = (v) => ['interpolate', ['exponential', 1.6], ['zoom'], 12, byClass(v, 0.4), 16, byClass(v, 2.2), 19, byClass(v, 9)];
  const roadW = (base) => ['interpolate', ['exponential', 1.6], ['zoom'], 12, base * 0.4, 16, base * 2.2, 19, base * 9];
  return {
    version: 8,
    glyphs: GLYPHS,
    light: { anchor: 'viewport', color: '#ffffff', intensity: 0.18, position: [1.3, 200, 35] },
    sources: { omt: { type: 'vector', url: TILES }, area: { type: 'geojson', data: EMPTY }, grid: { type: 'geojson', data: EMPTY }, trail: { type: 'geojson', data: EMPTY } },
    sky: { 'sky-color': c.sky, 'horizon-color': c.horizon, 'fog-color': c.fog, 'sky-horizon-blend': 0.6, 'horizon-fog-blend': 0.7, 'fog-ground-blend': 0.75, 'atmosphere-blend': 0.6 },
    layers: [
      { id: 'bg', type: 'background', paint: { 'background-color': c.ground } },
      { id: 'landcover', type: 'fill', source: 'omt', 'source-layer': 'landcover', paint: { 'fill-color': ['match', ['get', 'class'], 'wood', c.wood, 'grass', c.grass, 'farmland', c.farm, 'sand', c.sand, 'wetland', c.grass, c.grass], 'fill-opacity': 0.9 } },
      { id: 'landuse', type: 'fill', source: 'omt', 'source-layer': 'landuse', paint: { 'fill-color': ['match', ['get', 'class'], 'residential', c.residential, 'school', c.farm, 'hospital', c.farm, 'commercial', c.residential, c.residential], 'fill-opacity': 0.75 } },
      { id: 'park', type: 'fill', source: 'omt', 'source-layer': 'park', paint: { 'fill-color': c.wood, 'fill-opacity': 0.8 } },
      { id: 'water', type: 'fill', source: 'omt', 'source-layer': 'water', paint: { 'fill-color': c.water } },
      { id: 'water-edge', type: 'line', source: 'omt', 'source-layer': 'water', paint: { 'line-color': c.waterLine, 'line-width': 2, 'line-opacity': 0.7 } },
      { id: 'waterway', type: 'line', source: 'omt', 'source-layer': 'waterway', paint: { 'line-color': c.water, 'line-width': roadW(1.2) } },
      { id: 'paths', type: 'line', source: 'omt', 'source-layer': 'transportation', filter: ['in', ['get', 'class'], ['literal', ['path', 'track']]], layout: { 'line-cap': 'round' }, paint: { 'line-color': c.path, 'line-width': roadW(0.6), 'line-dasharray': [2, 1] } },
      { id: 'rail', type: 'line', source: 'omt', 'source-layer': 'transportation', filter: ['==', ['get', 'class'], 'rail'], paint: { 'line-color': c.rail, 'line-width': roadW(0.6) } },
      { id: 'road-case', type: 'line', source: 'omt', 'source-layer': 'transportation', filter: ['in', ['get', 'class'], ['literal', ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'minor', 'service']]], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': c.roadCase, 'line-width': roadsW([2.6, 2.1, 1.1, 1.6]) } },
      { id: 'road', type: 'line', source: 'omt', 'source-layer': 'transportation', filter: ['in', ['get', 'class'], ['literal', ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'minor', 'service']]], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['match', ['get', 'class'], ['motorway', 'trunk', 'primary', 'secondary'], c.roadMajor, c.road], 'line-width': roadsW([2, 1.6, 0.7, 1.2]) } },
      { id: 'buildings', type: 'fill-extrusion', source: 'omt', 'source-layer': 'building', minzoom: 14, paint: { 'fill-extrusion-color': ['interpolate', ['linear'], ['coalesce', ['get', 'render_height'], 6], 0, c.building, 40, c.buildingTop], 'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 6], 'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0], 'fill-extrusion-opacity': 0.92, 'fill-extrusion-vertical-gradient': true } },
      { id: 'area-fill', type: 'fill', source: 'area', paint: { 'fill-color': ['get', 'color'], 'fill-opacity': 0.08 } },
      { id: 'area-line', type: 'line', source: 'area', paint: { 'line-color': ['get', 'color'], 'line-width': 3, 'line-dasharray': [2, 2], 'line-opacity': 0.8 } },
      { id: 'grid-fill', type: 'fill', source: 'grid', paint: { 'fill-color': ['match', ['get', 'state'], 'cleared', '#33d17a', 'searching', '#ffb020', '#ffffff'], 'fill-opacity': ['match', ['get', 'state'], 'cleared', 0.42, 'searching', 0.5, 0.2] } },
      { id: 'grid-line', type: 'line', source: 'grid', paint: { 'line-color': '#ffffff', 'line-width': 2, 'line-opacity': 0.95 } },
      { id: 'trail', type: 'line', source: 'trail', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#ff5a5f', 'line-width': 4, 'line-dasharray': [0.5, 1.6], 'line-opacity': 0.9 } },
      { id: 'road-names', type: 'symbol', source: 'omt', 'source-layer': 'transportation_name', minzoom: 15, layout: { 'symbol-placement': 'line', 'text-field': ['coalesce', ['get', 'name:latin'], ['get', 'name']], 'text-font': ['Noto Sans Bold'], 'text-size': 12 }, paint: { 'text-color': c.label, 'text-halo-color': c.halo, 'text-halo-width': 2 } },
      { id: 'places', type: 'symbol', source: 'omt', 'source-layer': 'place', layout: { 'text-field': ['coalesce', ['get', 'name:latin'], ['get', 'name']], 'text-font': ['Noto Sans Bold'], 'text-size': ['interpolate', ['linear'], ['zoom'], 10, 12, 16, 16] }, paint: { 'text-color': c.label, 'text-halo-color': c.halo, 'text-halo-width': 2.5 } },
    ],
  };
}

// --- three.js pieces ---------------------------------------------------------------------------------------
const toonRamp = (() => {
  const t = new THREE.DataTexture(new Uint8Array([90, 90, 90, 255, 175, 175, 175, 255, 255, 255, 255, 255]), 3, 1);
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
})();
const toon = (color) => new THREE.MeshToonMaterial({ color, gradientMap: toonRamp });

// A friendly figure about 1.6 units tall, facing +z (south) until rotated.
function makeAvatar(color, { cap = true } = {}) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 0.5, 6, 16), toon(color));
  body.position.y = 0.62;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.27, 24, 16), toon('#ffd7b0'));
  head.position.y = 1.28;
  g.add(body, head);
  if (cap) {
    const hat = new THREE.Mesh(new THREE.SphereGeometry(0.29, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), toon(color));
    hat.position.y = 1.32;
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.04, 20, 1, false, -Math.PI / 2, Math.PI), toon(color));
    brim.position.set(0, 1.33, 0.2);
    g.add(hat, brim);
  }
  const eyeM = new THREE.MeshBasicMaterial({ color: '#1d2b2a' });
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), eyeM); e.position.set(0.09 * s, 1.27, 0.25); g.add(e); }
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.42, 0.18), toon('#ffffff'));
  pack.position.set(0, 0.72, -0.3);
  g.add(pack);
  for (const s of [-1, 1]) { const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.22, 4, 8), toon('#34495e')); leg.position.set(0.12 * s, 0.17, 0); leg.name = 'leg'; g.add(leg); }
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.42, 32), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.22, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.01;
  g.add(shadow);
  return g;
}

const pillarMat = (color) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  uniforms: { uColor: { value: new THREE.Color(color) }, uTime: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `uniform vec3 uColor; uniform float uTime; varying vec2 vUv;
    void main(){ float fade = pow(1.0 - vUv.y, 1.4); float bands = 0.75 + 0.25 * sin(vUv.y * 40.0 - uTime * 6.0);
      float edge = 1.0 - abs(vUv.x - 0.5) * 2.0; gl_FragColor = vec4(uColor * (0.6 + edge * 0.8), fade * bands * 0.85); }`,
});

function makeBeacon(color) {
  const g = new THREE.Group();
  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.75, 10, 24, 1, true), pillarMat(color));
  pillar.position.y = 5;
  pillar.name = 'pillar';
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 10, 12, 1, true), pillarMat('#ffffff'));
  core.position.y = 5;
  core.name = 'pillar';
  g.add(pillar, core);
  const rings = [];
  for (let i = 0; i < 3; i++) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 48), new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.05;
    ring.userData.phase = i / 3;
    rings.push(ring);
    g.add(ring);
  }
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.0, 0.25, 32), toon(color));
  base.position.y = 0.12;
  g.add(base);
  g.userData.rings = rings;
  return g;
}

function makeMeRing() {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 96), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2;
  const sweep = new THREE.Mesh(new THREE.CircleGeometry(1, 64, 0, Math.PI / 3), new THREE.MeshBasicMaterial({ color: '#4fe3d6', transparent: true, opacity: 0.25, depthWrite: false, side: THREE.DoubleSide }));
  sweep.rotation.x = -Math.PI / 2;
  sweep.position.y = 0.02;
  sweep.name = 'sweep';
  g.add(ring, sweep);
  return g;
}

// --- the map -----------------------------------------------------------------------------------------------
export function createMap(container, { center, onReady }) {
  const night = isNight();
  const map = new maplibregl.Map({
    container,
    style: style(night ? NIGHT : DAY),
    center: [center.lng, center.lat],
    zoom: 17.2,
    pitch: 62,
    maxPitch: 72,
    bearing: -18,
    attributionControl: false,
    canvasContextAttributes: { antialias: true },
  });
  map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-left');
  map.once('load', () => container.querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show'));
  map.dragRotate.enable();
  map.touchZoomRotate.enableRotation();

  let origin = { ...center };
  const scene = new THREE.Scene();
  const camera = new THREE.Camera();
  scene.add(new THREE.AmbientLight('#ffffff', night ? 1.3 : 1.6));
  const sun = new THREE.DirectionalLight('#ffffff', night ? 1.4 : 2.6);
  sun.position.set(40, 80, 60);
  scene.add(sun);

  const me = { pos: { ...center }, heading: 0, avatar: makeAvatar('#14b8a6'), ring: makeMeRing(), moving: 0 };
  scene.add(me.avatar, me.ring);
  const peers = new Map();
  const beacons = new Map();
  let renderer = null;
  let follow = true;
  const clock = new THREE.Timer();

  // Metres that cover px screen pixels at the current zoom: keeps the figures a constant size on screen.
  const pxToM = (px) => (px * 156543.03 * Math.cos((origin.lat * Math.PI) / 180)) / 2 ** map.getZoom();
  const place = (obj, p, px, h = 1.6) => {
    const l = toLocal(origin, p);
    obj.position.set(l.x, 0, -l.y);
    const s = pxToM(px) / h;
    obj.scale.setScalar(s);
  };

  const layer = {
    id: 'three',
    type: 'custom',
    renderingMode: '3d',
    onAdd(_map, gl) {
      renderer = new THREE.WebGLRenderer({ canvas: map.getCanvas(), context: gl, antialias: true });
      renderer.autoClear = false;
    },
    render(_gl, args) {
      clock.update();
      const t = clock.getElapsed();
      const o = maplibregl.MercatorCoordinate.fromLngLat([origin.lng, origin.lat], 0);
      const s = o.meterInMercatorCoordinateUnits();
      const l = new THREE.Matrix4().makeTranslation(o.x, o.y, o.z).scale(new THREE.Vector3(s, -s, s)).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2));
      camera.projectionMatrix = new THREE.Matrix4().fromArray(args.defaultProjectionData.mainMatrix).multiply(l);

      place(me.avatar, me.pos, 64);
      me.avatar.rotation.y = Math.PI - (me.heading * Math.PI) / 180;
      me.avatar.position.y += Math.abs(Math.sin(t * (me.moving ? 9 : 2.2))) * pxToM(me.moving ? 5 : 2);
      me.avatar.children.filter((c) => c.name === 'leg').forEach((leg, i) => { leg.rotation.x = me.moving ? Math.sin(t * 9 + i * Math.PI) * 0.6 : 0; });
      place(me.ring, me.pos, 120, 1);
      me.ring.getObjectByName('sweep').rotation.z = t * 1.6;
      me.moving = Math.max(0, me.moving - 1 / 60);

      for (const p of peers.values()) { place(p.obj, p.pos, 46); p.obj.rotation.y = t * 0.4 + p.spin; p.obj.position.y += Math.abs(Math.sin(t * 2 + p.spin)) * pxToM(2); }
      for (const b of beacons.values()) {
        place(b.obj, b.pos, 230, 10);
        b.obj.scale.x = b.obj.scale.z = b.obj.scale.y * 0.5;
        b.obj.traverse((c) => { if (c.name === 'pillar') c.material.uniforms.uTime.value = t; });
        for (const ring of b.obj.userData.rings) {
          const k = (t * 0.45 + ring.userData.phase) % 1;
          ring.scale.setScalar(1 + k * (b.found ? 2 : 6));
          ring.material.opacity = (1 - k) * 0.9;
        }
      }
      renderer.resetState();
      renderer.render(scene, camera);
      map.triggerRepaint();
    },
  };

  const empty = EMPTY;
  map.on('style.load', () => { map.addLayer(layer); onReady?.(); });

  map.on('dragstart', () => { follow = false; api.onFollowChange?.(false); });

  // Floating markers (tokens above beacons, name tags) are DOM, lifted to the top of the 3D objects.
  const lifted = new Set();
  const liftAll = () => {
    const sp = Math.sin((map.getPitch() * Math.PI) / 180);
    const cp = Math.cos((map.getPitch() * Math.PI) / 180);
    for (const m of lifted) m.marker.setOffset([0, -(m.px * (sp * 0.92 + cp * 0.25)) - m.gap]);
  };
  map.on('pitch', liftAll);
  map.on('zoom', liftAll);
  const liftedMarker = (el, p, px, gap = 6) => {
    const marker = new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat([p.lng, p.lat]).addTo(map);
    const m = { marker, px, gap };
    lifted.add(m);
    liftAll();
    return { marker, remove() { lifted.delete(m); marker.remove(); } };
  };

  const api = {
    map,
    onFollowChange: null,
    get follow() { return follow; },
    setFollow(v) {
      follow = v;
      if (v) map.easeTo({ center: [me.pos.lng, me.pos.lat], zoom: Math.max(map.getZoom(), 16.6), pitch: 62, duration: 900 });
      api.onFollowChange?.(v);
    },
    setMe(pos, heading) {
      const moved = Math.hypot(pos.lat - me.pos.lat, pos.lng - me.pos.lng) > 0.000004;
      if (moved) me.moving = 1.2;
      if (heading != null && !Number.isNaN(heading)) me.heading = heading;
      me.pos = { ...pos };
      // Re-anchor the 3D origin when we wander far, to keep the numbers small.
      if (Math.abs(pos.lat - origin.lat) > 0.05 || Math.abs(pos.lng - origin.lng) > 0.05) origin = { ...pos };
      if (follow) map.easeTo({ center: [pos.lng, pos.lat], duration: 900 });
    },
    setMyColor(color) { me.avatar.traverse((c) => { if (c.material?.isMeshToonMaterial && c.material.color.getHexString() !== 'ffd7b0' && c.material.color.getHexString() !== 'ffffff' && c.material.color.getHexString() !== '34495e') c.material.color.set(color); }); },
    setPeers(list) {
      const keep = new Set();
      for (const p of list) {
        keep.add(p.id);
        let e = peers.get(p.id);
        if (!e) {
          const obj = makeAvatar(p.color || '#f97316');
          scene.add(obj);
          const el = document.createElement('div');
          el.className = 'tag';
          const tag = liftedMarker(el, p.pos, 46, 4);
          e = { obj, tag, el, spin: Math.random() * 6 };
          peers.set(p.id, e);
        }
        e.pos = p.pos;
        e.el.textContent = p.name;
        e.el.classList.toggle('helping', !!p.helping);
        e.tag.marker.setLngLat([p.pos.lng, p.pos.lat]);
      }
      for (const [id, e] of peers) if (!keep.has(id)) { scene.remove(e.obj); e.tag.remove(); peers.delete(id); }
    },
    // list: [{ id, pos, color, found, el }] where el is the token element to float above the beacon.
    setBeacons(list) {
      const keep = new Set();
      for (const b of list) {
        keep.add(b.id);
        let e = beacons.get(b.id);
        if (!e || e.color !== b.color) {
          if (e) { scene.remove(e.obj); e.token.remove(); }
          const obj = makeBeacon(b.color);
          scene.add(obj);
          e = { obj, color: b.color, token: liftedMarker(b.el, b.pos, 230 * 0.97, 2) };
          beacons.set(b.id, e);
        }
        e.pos = b.pos;
        e.found = b.found;
        e.token.marker.setLngLat([b.pos.lng, b.pos.lat]);
      }
      for (const [id, e] of beacons) if (!keep.has(id)) { scene.remove(e.obj); e.token.remove(); beacons.delete(id); }
    },
    marker(el, p, anchor = 'bottom') { return new maplibregl.Marker({ element: el, anchor }).setLngLat([p.lng, p.lat]).addTo(map); },
    setArea(p, r, color) {
      const src = map.getSource('area');
      if (!src) return;
      src.setData(p ? { type: 'FeatureCollection', features: [{ type: 'Feature', properties: { color }, geometry: { type: 'Polygon', coordinates: [circle(p, r)] } }] } : empty);
    },
    setGrid(fc) { map.getSource('grid')?.setData(fc || empty); },
    setTrail(points) {
      map.getSource('trail')?.setData(points && points.length > 1 ? { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: points.map((p) => [p.lng, p.lat]) } } : empty);
    },
    center() { const c = map.getCenter(); return { lat: c.lat, lng: c.lng }; },
    flyTo(p, zoom = 16.4) { follow = false; api.onFollowChange?.(false); map.flyTo({ center: [p.lng, p.lat], zoom, pitch: 58, duration: 1400, essential: true }); },
    overview(points) {
      if (!points.length) return;
      const b = new maplibregl.LngLatBounds();
      points.forEach((p) => b.extend([p.lng, p.lat]));
      follow = false;
      api.onFollowChange?.(false);
      map.fitBounds(b, { padding: { top: 140, bottom: 260, left: 60, right: 60 }, pitch: 50, maxZoom: 16.5, duration: 1300 });
    },
    resetNorth() { map.easeTo({ bearing: 0, duration: 600 }); },
  };
  return api;
}

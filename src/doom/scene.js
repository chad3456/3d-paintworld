// The background: a ruined sorcerer's courtyard at night. Broken columns, a glowing
// sigil on the ground, rune circles turning in the air and embers drifting up.
// Everything is procedural (no image files) so the page stays small.
import * as THREE from 'three';

const GREEN = new THREE.Color('#39ff8a');
const DEEP = new THREE.Color('#0b3d24');

// Draws a ring of invented glyphs (not any real alphabet) onto a canvas.
function sigilTexture(seed, { rings = 3, glyphs = 28, size = 1024 } = {}) {
  let x = seed;
  const rnd = () => ((x = (x * 16807) % 2147483647) / 2147483647);
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const m = size / 2;
  g.translate(m, m);
  g.strokeStyle = '#7dffb6';
  g.lineCap = 'round';
  g.shadowColor = '#39ff8a';
  g.shadowBlur = size / 60;
  const R = m * 0.94;
  // Concentric rings.
  for (let i = 0; i < rings; i++) {
    g.lineWidth = size / (i === 0 ? 180 : 320);
    g.beginPath(); g.arc(0, 0, R * (1 - i * 0.16), 0, Math.PI * 2); g.stroke();
  }
  // Glyphs between the outer two rings.
  const gr = R * 0.92;
  for (let k = 0; k < glyphs; k++) {
    g.save();
    g.rotate((k / glyphs) * Math.PI * 2);
    g.translate(0, -gr + size * 0.02);
    g.lineWidth = size / 260;
    const h = size * 0.045, w = size * 0.028;
    const pts = [[0, 0], [0, h], [-w, h * 0.3], [w, h * 0.3], [-w, h * 0.75], [w, h * 0.75], [0, h * 0.5]];
    g.beginPath(); g.moveTo(0, 0); g.lineTo(0, h); // spine
    const strokes = 2 + Math.floor(rnd() * 3);
    for (let s = 0; s < strokes; s++) {
      const a = pts[Math.floor(rnd() * pts.length)], b = pts[Math.floor(rnd() * pts.length)];
      g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]);
    }
    g.stroke();
    g.restore();
  }
  // Inner geometry: a star polygon and spokes.
  const n = 5 + Math.floor(rnd() * 4);
  g.lineWidth = size / 300;
  g.beginPath();
  for (let k = 0; k <= n; k++) {
    const a = (k * 2 * Math.PI * 2) / n - Math.PI / 2;
    const px = Math.cos(a) * R * 0.62, py = Math.sin(a) * R * 0.62;
    k ? g.lineTo(px, py) : g.moveTo(px, py);
  }
  g.stroke();
  g.beginPath(); g.arc(0, 0, R * 0.18, 0, Math.PI * 2); g.stroke();
  for (let k = 0; k < n * 2; k++) {
    const a = (k / (n * 2)) * Math.PI * 2;
    g.beginPath(); g.moveTo(Math.cos(a) * R * 0.18, Math.sin(a) * R * 0.18); g.lineTo(Math.cos(a) * R * 0.46, Math.sin(a) * R * 0.46); g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// A rough, mottled stone texture for the ruins.
function stoneTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#2a2f2c'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2600; i++) {
    const v = 30 + Math.random() * 40;
    g.fillStyle = `rgba(${v},${v + 6},${v + 2},${Math.random() * 0.5})`;
    g.fillRect(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 3, 1 + Math.random() * 3);
  }
  g.strokeStyle = 'rgba(10,14,12,0.6)';
  for (let i = 0; i < 18; i++) { g.beginPath(); let px = Math.random() * 256, py = Math.random() * 256; g.moveTo(px, py); for (let k = 0; k < 5; k++) { px += (Math.random() - 0.5) * 40; py += Math.random() * 30; g.lineTo(px, py); } g.stroke(); }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function startScene(canvas) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  } catch {
    canvas.remove();
    return { pulse() {}, mood() {} }; // no WebGL: the CSS gradient background stays
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#030604');
  scene.fog = new THREE.FogExp2('#04100a', 0.045);

  const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 200);
  camera.position.set(0, 4.2, 14);

  scene.add(new THREE.AmbientLight('#2b4a3a', 0.6));
  const moon = new THREE.DirectionalLight('#9fc9b4', 0.5);
  moon.position.set(-8, 14, 6);
  scene.add(moon);
  const fire = new THREE.PointLight(GREEN, 40, 30, 1.6);
  fire.position.set(0, 1.2, 0);
  scene.add(fire);

  // Ground.
  const stone = stoneTexture();
  const groundTex = stone.clone(); groundTex.repeat.set(10, 10); groundTex.needsUpdate = true;
  const ground = new THREE.Mesh(new THREE.CircleGeometry(60, 64), new THREE.MeshStandardMaterial({ map: groundTex, color: '#3a423e', roughness: 0.95 }));
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);

  // The sigil on the ground.
  const floorSigil = new THREE.Mesh(new THREE.PlaneGeometry(13, 13), new THREE.MeshBasicMaterial({ map: sigilTexture(7, { rings: 4, glyphs: 40 }), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, color: GREEN, opacity: 0.85 }));
  floorSigil.rotation.x = -Math.PI / 2;
  floorSigil.position.y = 0.02;
  scene.add(floorSigil);

  // Ruined columns in a broken circle, a few fallen.
  const stoneMat = new THREE.MeshStandardMaterial({ map: stone, color: '#4b544f', roughness: 0.9, flatShading: true });
  const ruins = new THREE.Group();
  const N = 14;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2 + 0.2;
    const r = 9 + Math.sin(i * 3.1) * 1.2;
    const fallen = i % 5 === 2;
    const h = fallen ? 5 : 2 + ((i * 7) % 5) * 1.3;
    const col = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, h, 9, 1), stoneMat);
    shaft.position.y = h / 2;
    col.add(shaft);
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.4, 1.3), stoneMat);
    base.position.y = 0.2;
    col.add(base);
    if (!fallen && h > 4) { const cap = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.35, 1.2), stoneMat); cap.position.y = h + 0.17; col.add(cap); }
    col.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
    if (fallen) { col.rotation.z = Math.PI / 2 - 0.1; col.position.y = 0.45; col.rotation.y = a; }
    else col.rotation.set((Math.random() - 0.5) * 0.08, Math.random() * Math.PI, (Math.random() - 0.5) * 0.08);
    ruins.add(col);
  }
  // A broken arch behind the circle.
  for (const x of [-2.4, 2.4]) { const p = new THREE.Mesh(new THREE.BoxGeometry(1, 7, 1), stoneMat); p.position.set(x, 3.5, -12); ruins.add(p); }
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.9, 1.1), stoneMat); lintel.position.set(-0.9, 7.3, -12); lintel.rotation.z = 0.12; ruins.add(lintel);
  // Scattered rubble.
  for (let i = 0; i < 40; i++) {
    const b = new THREE.Mesh(new THREE.DodecahedronGeometry(0.15 + Math.random() * 0.35, 0), stoneMat);
    const a = Math.random() * Math.PI * 2, r = 6 + Math.random() * 8;
    b.position.set(Math.cos(a) * r, 0.1, Math.sin(a) * r);
    b.rotation.set(Math.random() * 3, Math.random() * 3, 0);
    ruins.add(b);
  }
  scene.add(ruins);

  // Floating rune circles.
  const circles = [];
  const ringDefs = [
    { s: 7.5, y: 4.6, z: -1, rx: -0.25, seed: 11, spin: 0.06 },
    { s: 4.6, y: 4.6, z: -0.6, rx: -0.25, seed: 23, spin: -0.12 },
    { s: 2.4, y: 4.6, z: -0.2, rx: -0.25, seed: 37, spin: 0.25 },
  ];
  for (const d of ringDefs) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(d.s, d.s), new THREE.MeshBasicMaterial({ map: sigilTexture(d.seed), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, color: GREEN, opacity: 0.7, side: THREE.DoubleSide }));
    m.position.set(0, d.y, d.z);
    m.rotation.x = d.rx;
    m.userData = d;
    circles.push(m);
    scene.add(m);
  }

  // A floating shard of green crystal at the centre: the "World Heart".
  const heart = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), new THREE.MeshStandardMaterial({ color: '#0f5a34', emissive: GREEN, emissiveIntensity: 1.6, roughness: 0.2, metalness: 0.3, flatShading: true }));
  heart.position.set(0, 4.6, 0);
  scene.add(heart);

  // Embers.
  const EN = reduce ? 200 : 700;
  const pos = new Float32Array(EN * 3), speed = new Float32Array(EN);
  for (let i = 0; i < EN; i++) {
    const a = Math.random() * Math.PI * 2, r = Math.random() * 14;
    pos[i * 3] = Math.cos(a) * r; pos[i * 3 + 1] = Math.random() * 12; pos[i * 3 + 2] = Math.sin(a) * r;
    speed[i] = 0.2 + Math.random() * 0.8;
  }
  const eg = new THREE.BufferGeometry();
  eg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const dot = document.createElement('canvas'); dot.width = dot.height = 32;
  const dg = dot.getContext('2d'); const grd = dg.createRadialGradient(16, 16, 0, 16, 16, 16); grd.addColorStop(0, 'rgba(180,255,210,1)'); grd.addColorStop(0.4, 'rgba(57,255,138,0.6)'); grd.addColorStop(1, 'rgba(57,255,138,0)'); dg.fillStyle = grd; dg.fillRect(0, 0, 32, 32);
  const embers = new THREE.Points(eg, new THREE.PointsMaterial({ size: 0.16, map: new THREE.CanvasTexture(dot), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: GREEN }));
  scene.add(embers);

  // Interaction state.
  let mx = 0, my = 0, energy = 0, target = 0, moodT = 0;
  addEventListener('pointermove', (e) => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; });

  function resize() {
    const w = innerWidth, h = innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = w < 700 ? 70 : 55;
    camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize);
  resize();

  const clock = new THREE.Clock();
  let running = true;
  document.addEventListener('visibilitychange', () => { running = !document.hidden; if (running) loop(); });
  function frame() {
    const dt = Math.min(clock.getDelta(), 0.05) || 0.016;
    const t = clock.elapsedTime;
    energy += (target - energy) * 0.04;
    target *= 0.985;
    const orbit = reduce ? 0 : t * 0.03;
    const camR = 14 - moodT * 3;
    camera.position.x = Math.sin(orbit) * camR + mx * 1.5;
    camera.position.z = Math.cos(orbit) * camR;
    camera.position.y = 4.2 - my * 1.2 + moodT * 1;
    camera.lookAt(0, 3.2, 0);
    for (const c of circles) { c.rotation.z += c.userData.spin * dt * (1 + energy * 4); c.material.opacity = 0.55 + energy * 0.35 + Math.sin(t * 2 + c.userData.seed) * 0.06; }
    floorSigil.rotation.z -= dt * 0.02 * (1 + energy * 3);
    floorSigil.material.opacity = 0.6 + energy * 0.4;
    heart.rotation.y += dt * (0.6 + energy * 3);
    heart.position.y = 4.6 + Math.sin(t * 1.3) * 0.15;
    heart.material.emissiveIntensity = 1.4 + energy * 2.5 + Math.sin(t * 3) * 0.2;
    fire.intensity = 32 + energy * 60 + Math.sin(t * 9) * 3 + Math.sin(t * 23) * 2;
    if (!reduce) {
      const p = eg.attributes.position.array;
      for (let i = 0; i < EN; i++) {
        p[i * 3 + 1] += speed[i] * dt * (1 + energy * 2);
        p[i * 3] += Math.sin(t + i) * dt * 0.1;
        if (p[i * 3 + 1] > 12) p[i * 3 + 1] = 0;
      }
      eg.attributes.position.needsUpdate = true;
    }
    renderer.render(scene, camera);
  }
  function loop() {
    if (!running) return;
    frame();
    if (reduce) setTimeout(() => requestAnimationFrame(loop), 250);
    else requestAnimationFrame(loop);
  }
  loop();

  return {
    // A choice was made: the runes flare.
    pulse(n = 1) { target = Math.min(1.5, target + 0.6 * n); },
    // 0 = calm courtyard, 1 = judgment (camera closes in, everything burns brighter).
    mood(v) { moodT = v; target = Math.max(target, v); },
  };
}

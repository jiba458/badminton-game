import * as THREE from 'three';
import { COURT } from './constants.js';

// =====================================================================
// Procedural High-Resolution Arena Textures (No external dependencies)
// =====================================================================

function createCourtMatTexture() {
  const w = 1024;
  const h = 2048;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  // Outer royal-blue PVC mat border (BWF broadcast style)
  ctx.fillStyle = '#1562a8';
  ctx.fillRect(0, 0, w, h);

  // Fine anti-slip PVC grain texture
  ctx.fillStyle = 'rgba(255,255,255,0.025)';
  for (let i = 0; i < 6500; i++) {
    ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.025)';
  for (let i = 0; i < 3500; i++) {
    ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
  }

  // Court mat maps to world size: X = 9.2m, Z = 17.6m
  const matW = 9.2;
  const matL = 17.6;
  const toX = (x) => ((x + matW / 2) / matW) * w;
  const toY = (z) => ((z + matL / 2) / matL) * h;
  const pxPerM_X = w / matW;
  const pxPerM_Z = h / matL;

  // Inner vivid BWF emerald-green playing surface (extended slightly past lines like a real TV mat)
  const greenPadX = 0.85;
  const greenPadZ = 1.45;
  const gx0 = toX(-COURT.HALF_DOUBLES - greenPadX);
  const gy0 = toY(-COURT.HALF_LENGTH - greenPadZ);
  const gw = (COURT.DOUBLES_WIDTH + greenPadX * 2) * pxPerM_X;
  const gh = (COURT.LENGTH + greenPadZ * 2) * pxPerM_Z;
  ctx.fillStyle = '#259d6b';
  ctx.fillRect(gx0, gy0, gw, gh);

  // Subtle green PVC mat sheen & overhead broadcast spotlight gradient
  const spotGrad = ctx.createRadialGradient(w / 2, h / 2, 30, w / 2, h / 2, h * 0.44);
  spotGrad.addColorStop(0, 'rgba(185, 255, 220, 0.14)');
  spotGrad.addColorStop(0.55, 'rgba(30, 145, 98, 0.03)');
  spotGrad.addColorStop(1, 'rgba(0, 28, 18, 0.14)');
  ctx.fillStyle = spotGrad;
  ctx.fillRect(gx0, gy0, gw, gh);

  // Faint PVC roll seam lines (gives authentic real-world tournament mat feel)
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.075)';
  ctx.lineWidth = 2;
  for (let i = 1; i < 4; i++) {
    const sx = gx0 + (gw / 4) * i;
    ctx.beginPath();
    ctx.moveTo(sx, gy0);
    ctx.lineTo(sx, gy0 + gh);
    ctx.stroke();
  }

  // Subtle white edge trim around the green mat border
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.lineWidth = 3;
  ctx.strokeRect(gx0 + 2, gy0 + 2, gw - 4, gh - 4);

  // Subtle on-court printed logos inside the green baseline aprons (authentic BWF look)
  ctx.save();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.font = 'italic 900 40px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('AERO SHUTTLE', toX(-COURT.HALF_DOUBLES + 0.05), toY(COURT.HALF_LENGTH + 0.88));
  ctx.textAlign = 'right';
  ctx.fillText('FINALS', toX(COURT.HALF_DOUBLES - 0.05), toY(COURT.HALF_LENGTH + 0.88));

  // Mirror branding on far baseline apron (rotated 180° for broadcast symmetry)
  ctx.translate(w / 2, h / 2);
  ctx.rotate(Math.PI);
  ctx.translate(-w / 2, -h / 2);
  ctx.textAlign = 'left';
  ctx.fillText('AERO SHUTTLE', toX(-COURT.HALF_DOUBLES + 0.05), toY(COURT.HALF_LENGTH + 0.88));
  ctx.textAlign = 'right';
  ctx.fillText('FINALS', toX(COURT.HALF_DOUBLES - 0.05), toY(COURT.HALF_LENGTH + 0.88));
  ctx.restore();

  // Crisp subtle mid-court watermark decal inside the green zone
  ctx.save();
  ctx.globalAlpha = 0.24;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'italic 900 32px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('WORLD TOUR', w / 2, toY(-3.35));
  ctx.save();
  ctx.translate(w / 2, toY(3.35));
  ctx.fillText('WORLD TOUR', 0, 0);
  ctx.restore();
  ctx.restore();

  // Crisp white BWF standard boundary lines (40mm wide)
  ctx.fillStyle = '#f8fafc';
  const drawHLine = (z, xStart, xEnd) => {
    const lw = Math.max(4.5, COURT.LINE_WIDTH * pxPerM_Z);
    ctx.fillRect(toX(xStart), toY(z) - lw / 2, (xEnd - xStart) * pxPerM_X, lw);
  };
  const drawVLine = (x, zStart, zEnd) => {
    const lw = Math.max(4.5, COURT.LINE_WIDTH * pxPerM_X);
    ctx.fillRect(toX(x) - lw / 2, toY(zStart), lw, (zEnd - zStart) * pxPerM_Z);
  };

  // Outer doubles sidelines & baselines
  drawVLine(-COURT.HALF_DOUBLES, -COURT.HALF_LENGTH, COURT.HALF_LENGTH);
  drawVLine(COURT.HALF_DOUBLES, -COURT.HALF_LENGTH, COURT.HALF_LENGTH);
  drawHLine(-COURT.HALF_LENGTH, -COURT.HALF_DOUBLES, COURT.HALF_DOUBLES);
  drawHLine(COURT.HALF_LENGTH, -COURT.HALF_DOUBLES, COURT.HALF_DOUBLES);

  // Singles sidelines
  drawVLine(-COURT.HALF_SINGLES, -COURT.HALF_LENGTH, COURT.HALF_LENGTH);
  drawVLine(COURT.HALF_SINGLES, -COURT.HALF_LENGTH, COURT.HALF_LENGTH);

  // Short service lines
  drawHLine(-COURT.SHORT_SERVICE, -COURT.HALF_DOUBLES, COURT.HALF_DOUBLES);
  drawHLine(COURT.SHORT_SERVICE, -COURT.HALF_DOUBLES, COURT.HALF_DOUBLES);

  // Doubles long service lines
  drawHLine(-(COURT.HALF_LENGTH - COURT.DOUBLES_BACK), -COURT.HALF_DOUBLES, COURT.HALF_DOUBLES);
  drawHLine(COURT.HALF_LENGTH - COURT.DOUBLES_BACK, -COURT.HALF_DOUBLES, COURT.HALF_DOUBLES);

  // Center service lines
  drawVLine(0, -COURT.HALF_LENGTH, -COURT.SHORT_SERVICE);
  drawVLine(0, COURT.SHORT_SERVICE, COURT.HALF_LENGTH);

  // Center court shadow line directly beneath the net tape
  ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
  ctx.fillRect(toX(-COURT.HALF_DOUBLES), toY(0) - 3, COURT.DOUBLES_WIDTH * pxPerM_X, 6);

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 12;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createApronFloorTexture() {
  const w = 1024;
  const h = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  // Deep BWF royal-blue synthetic carpet / PVC run-off apron
  const grad = ctx.createRadialGradient(w / 2, h / 2, 120, w / 2, h / 2, 720);
  grad.addColorStop(0, '#1c6ab5');
  grad.addColorStop(0.58, '#145596');
  grad.addColorStop(1, '#0d3b6c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle tile / carpet weave noise
  ctx.fillStyle = 'rgba(255,255,255,0.02)';
  for (let i = 0; i < 6000; i++) {
    ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
  }

  // Subtle taped perimeter line around court run-off
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.lineWidth = 4;
  ctx.strokeRect(46, 46, w - 92, h - 92);

  // Broadcast court floor decals near sidelines
  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.font = 'italic 900 28px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('AERO SHUTTLE • COURT 1', 150, 512);
  ctx.save();
  ctx.translate(874, 512);
  ctx.rotate(Math.PI);
  ctx.fillText('AERO SHUTTLE • COURT 1', 0, 0);
  ctx.restore();
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createNetTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, size, size);

  ctx.strokeStyle = 'rgba(220, 232, 245, 0.85)';
  ctx.lineWidth = 2.6;
  const step = 16;
  for (let i = 0; i <= size; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(22, 3);
  return tex;
}

function createBoardTexture(title, subtitle, bg1, bg2, accent, badge = '') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  const g = ctx.createLinearGradient(0, 0, 512, 128);
  g.addColorStop(0, bg1);
  g.addColorStop(1, bg2);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 128);

  // Subtle diagonal gloss band
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(220, 0);
  ctx.lineTo(140, 128);
  ctx.lineTo(0, 128);
  ctx.closePath();
  ctx.fill();

  // Accent borders
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, 512, 6);
  ctx.fillRect(0, 122, 512, 6);
  ctx.fillRect(0, 0, 12, 128);
  ctx.fillRect(500, 0, 12, 128);

  // Optional left diamond / shield badge
  let textCenterX = 256;
  if (badge) {
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(64, 34);
    ctx.lineTo(94, 64);
    ctx.lineTo(64, 94);
    ctx.lineTo(34, 64);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#0b1324';
    ctx.font = '900 26px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(badge, 64, 66);
    textCenterX = 285;
  }

  ctx.fillStyle = '#ffffff';
  ctx.font = subtitle ? '900 40px "Segoe UI", sans-serif' : '900 46px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, textCenterX, subtitle ? 52 : 66);

  if (subtitle) {
    ctx.fillStyle = 'rgba(255,255,255,0.82)';
    ctx.font = '700 20px "Segoe UI", sans-serif';
    ctx.fillText(subtitle, textCenterX, 92);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createBackdropPanelTexture(title, subtitle, bg1, bg2, accent) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 384;
  const ctx = canvas.getContext('2d');

  const g = ctx.createLinearGradient(0, 0, 0, 384);
  g.addColorStop(0, bg1);
  g.addColorStop(1, bg2);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 384);

  // Subtle geometric broadcast lines
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 3;
  ctx.strokeRect(18, 18, 476, 348);

  // Stylized diamond emblem at top
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.moveTo(256, 76);
  ctx.lineTo(318, 138);
  ctx.lineTo(256, 200);
  ctx.lineTo(194, 138);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = bg2;
  ctx.beginPath();
  ctx.moveTo(256, 102);
  ctx.lineTo(292, 138);
  ctx.lineTo(256, 174);
  ctx.lineTo(220, 138);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 54px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, 260);

  ctx.fillStyle = 'rgba(255,255,255,0.84)';
  ctx.font = '700 24px "Segoe UI", sans-serif';
  ctx.fillText(subtitle, 256, 314);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createRibbonBoardTexture() {
  const w = 1024;
  const h = 64;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#071122';
  ctx.fillRect(0, 0, w, h);

  // Neon cyan & crimson accent edge stripes
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(0, 0, w, 4);
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(0, h - 4, w, 4);

  const items = [
    { text: 'AERO SHUTTLE WORLD TOUR FINALS', color: '#ffffff' },
    { text: '•', color: '#38bdf8' },
    { text: 'CHAMPIONSHIP ARENA', color: '#facc15' },
    { text: '•', color: '#ef4444' },
    { text: 'COURT 1', color: '#34d399' },
    { text: '•', color: '#38bdf8' },
  ];

  ctx.font = '900 28px "Segoe UI", sans-serif';
  ctx.textBaseline = 'middle';
  let cx = 24;
  for (const it of items) {
    ctx.fillStyle = it.color;
    ctx.fillText(it.text, cx, h / 2 + 1);
    cx += ctx.measureText(it.text).width + 32;
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(3, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createJumbotronTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  // Deep LED screen background
  ctx.fillStyle = '#070f20';
  ctx.fillRect(0, 0, 512, 256);

  // Header strip
  const hg = ctx.createLinearGradient(0, 0, 512, 0);
  hg.addColorStop(0, '#b91c1c');
  hg.addColorStop(0.5, '#1d4ed8');
  hg.addColorStop(1, '#0f172a');
  ctx.fillStyle = hg;
  ctx.fillRect(0, 0, 512, 54);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 26px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('AERO SHUTTLE • WORLD FINALS', 256, 28);

  // Inner telemetry panels
  ctx.fillStyle = '#0f1e3a';
  ctx.fillRect(22, 74, 224, 152);
  ctx.fillRect(266, 74, 224, 152);

  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 3;
  ctx.strokeRect(22, 74, 224, 152);
  ctx.strokeStyle = '#ef4444';
  ctx.strokeRect(266, 74, 224, 152);

  ctx.fillStyle = '#93c5fd';
  ctx.font = '800 22px "Segoe UI", sans-serif';
  ctx.fillText('COURT 1', 134, 112);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 62px "Segoe UI", sans-serif';
  ctx.fillText('LIVE', 134, 174);

  ctx.fillStyle = '#fca5a5';
  ctx.font = '800 22px "Segoe UI", sans-serif';
  ctx.fillText('FINALS', 378, 112);
  ctx.fillStyle = '#facc15';
  ctx.font = '900 54px "Segoe UI", sans-serif';
  ctx.fillText('BO3', 378, 174);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createUmpireNumberTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 384;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#12468f';
  ctx.fillRect(0, 0, 256, 384);

  ctx.fillStyle = '#1e5bb0';
  ctx.fillRect(0, 0, 256, 26);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(0, 26, 256, 6);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 132px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('1', 128, 165);

  ctx.fillStyle = '#f8fafc';
  ctx.font = '900 28px "Segoe UI", sans-serif';
  ctx.fillText('AERO', 128, 286);
  ctx.fillStyle = '#93c5fd';
  ctx.font = '700 20px "Segoe UI", sans-serif';
  ctx.fillText('WORLD TOUR', 128, 322);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// =====================================================================
// Main Arena Builder
// =====================================================================

export function buildArena(scene) {
  const arenaGroup = new THREE.Group();
  scene.add(arenaGroup);

  // Theatrical BWF dark-bowl atmosphere (makes emerald court & white shuttlecock pop!)
  scene.background = new THREE.Color('#0a1120');
  scene.fog = new THREE.Fog('#0a1120', 30, 68);

  // ── 1. Broadcast Stadium Lighting (Dramatic Court Spotlight + Soft Cool Bowl Fill) ──
  const hemi = new THREE.HemisphereLight('#dbeafe', '#0f2942', 0.62);
  hemi.position.set(0, 20, 0);
  arenaGroup.add(hemi);

  // Primary crisp overhead key light (focused shadows across court)
  const mainLight = new THREE.DirectionalLight('#ffffff', 1.48);
  mainLight.position.set(6, 17, 7);
  mainLight.castShadow = true;
  mainLight.shadow.mapSize.set(2048, 2048);
  mainLight.shadow.camera.left = -10.5;
  mainLight.shadow.camera.right = 10.5;
  mainLight.shadow.camera.top = 12.5;
  mainLight.shadow.camera.bottom = -12.5;
  mainLight.shadow.camera.near = 2;
  mainLight.shadow.camera.far = 38;
  mainLight.shadow.bias = -0.00045;
  arenaGroup.add(mainLight);

  // Opposite side cool broadcast rim/fill light (keeps players & net crisp from both angles)
  const rimLight = new THREE.DirectionalLight('#93c5fd', 0.58);
  rimLight.position.set(-8, 12, -10);
  arenaGroup.add(rimLight);

  // Twin theater-style spotlights carving a bright stage pool right onto the court mat
  const spotA = new THREE.SpotLight('#fffef5', 62, 34, Math.PI * 0.30, 0.48, 1.3);
  spotA.position.set(0, 11.5, 2.2);
  spotA.target.position.set(0, 0, -0.8);
  arenaGroup.add(spotA, spotA.target);

  const spotB = new THREE.SpotLight('#f0f9ff', 42, 30, Math.PI * 0.32, 0.52, 1.3);
  spotB.position.set(0, 11.5, -2.5);
  spotB.target.position.set(0, 0, 1.0);
  arenaGroup.add(spotB, spotB.target);

  // ── 2. Dark Arena Subfloor & Royal-Blue Competition Apron + Green Court Mat ──
  const subFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(90, 90),
    new THREE.MeshStandardMaterial({ color: '#0d1526', roughness: 0.85, metalness: 0.08 })
  );
  subFloor.rotation.x = -Math.PI / 2;
  subFloor.position.y = -0.03;
  arenaGroup.add(subFloor);

  // Royal-blue BWF competition surround apron (17.2m x 24.4m)
  const apronMat = new THREE.Mesh(
    new THREE.PlaneGeometry(17.2, 24.4),
    new THREE.MeshStandardMaterial({
      map: createApronFloorTexture(),
      roughness: 0.68,
      metalness: 0.03,
    })
  );
  apronMat.rotation.x = -Math.PI / 2;
  apronMat.position.y = -0.012;
  apronMat.receiveShadow = true;
  arenaGroup.add(apronMat);

  // Official BWF PVC Badminton Court Mat (9.2m x 17.6m)
  const courtMat = new THREE.Mesh(
    new THREE.PlaneGeometry(9.2, 17.6),
    new THREE.MeshStandardMaterial({
      map: createCourtMatTexture(),
      roughness: 0.58,
      metalness: 0.02,
    })
  );
  courtMat.rotation.x = -Math.PI / 2;
  courtMat.receiveShadow = true;
  arenaGroup.add(courtMat);

  // ── 3. Pro Net Posts, Weighted Rolling Blue Bases & Crisp Tensioned Net ──
  const postMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.28, metalness: 0.72 });
  const baseBlueMat = new THREE.MeshStandardMaterial({ color: '#144fa3', roughness: 0.36, metalness: 0.15 });
  const wheelMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.82 });

  [-1, 1].forEach((side) => {
    const px = side * (COURT.HALF_DOUBLES + 0.05);
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.026, 0.026, COURT.NET_HEIGHT_POST, 16),
      postMat
    );
    post.position.set(px, COURT.NET_HEIGHT_POST / 2, 0);
    post.castShadow = true;
    arenaGroup.add(post);

    // Sleek royal-blue weighted rolling base box (classic BWF broadcast look)
    const baseGroup = new THREE.Group();
    const mainBlock = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.26, 0.44), baseBlueMat);
    mainBlock.position.y = 0.16;
    mainBlock.castShadow = true;
    mainBlock.receiveShadow = true;
    baseGroup.add(mainBlock);

    const topCap = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.11, 0.36), baseBlueMat);
    topCap.position.set(-side * 0.08, 0.33, 0);
    baseGroup.add(topCap);

    // White accent stripe on base
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.04, 0.46),
      new THREE.MeshBasicMaterial({ color: '#e2e8f0' })
    );
    stripe.position.y = 0.14;
    baseGroup.add(stripe);

    // Rubber wheels
    [[-0.24, -0.22], [0.24, -0.22], [-0.24, 0.22], [0.24, 0.22]].forEach(([wx, wz]) => {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.045, 12), wheelMat);
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(wx, 0.055, wz);
      baseGroup.add(wheel);
    });

    baseGroup.position.set(px + side * 0.38, 0, 0);
    arenaGroup.add(baseGroup);
  });

  // Net mesh group (supports shake animation on net-cord hits)
  const netGroup = new THREE.Group();
  const netMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(COURT.DOUBLES_WIDTH + 0.06, 0.76, 20, 4),
    new THREE.MeshStandardMaterial({
      map: createNetTexture(),
      color: '#1e293b',
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      roughness: 0.85,
    })
  );
  netMesh.position.y = COURT.NET_HEIGHT_CENTER - 0.38;
  netGroup.add(netMesh);

  // Crisp white top net tape
  const netTape = new THREE.Mesh(
    new THREE.BoxGeometry(COURT.DOUBLES_WIDTH + 0.1, 0.072, 0.026),
    new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.32 })
  );
  netTape.position.y = COURT.NET_HEIGHT_CENTER;
  netTape.castShadow = true;
  netGroup.add(netTape);

  // Vertical white side tapes aligned with doubles sidelines
  const sideTapeMat = new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.4 });
  [-COURT.HALF_DOUBLES, COURT.HALF_DOUBLES].forEach((sx) => {
    const st = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.76, 0.024), sideTapeMat);
    st.position.set(sx, COURT.NET_HEIGHT_CENTER - 0.38, 0);
    netGroup.add(st);
  });

  // Bottom tension cable
  const bottomCord = new THREE.Mesh(
    new THREE.BoxGeometry(COURT.DOUBLES_WIDTH + 0.08, 0.018, 0.016),
    sideTapeMat
  );
  bottomCord.position.y = COURT.NET_HEIGHT_CENTER - 0.76;
  netGroup.add(bottomCord);
  arenaGroup.add(netGroup);

  // ── 4. Broadcast Perimeter LED A-Boards (Full 360° Enclosure) ──
  const boardTextures = [
    createBoardTexture('AERO SHUTTLE', 'OFFICIAL TOURNAMENT', '#0b2545', '#1d4ed8', '#38bdf8', 'A'),
    createBoardTexture('WORLD FINALS', 'CHAMPIONSHIP SERIES', '#7f1d1d', '#dc2626', '#fbbf24', '★'),
    createBoardTexture('PRO SERIES', 'FEATHER PERFECTION', '#111827', '#1e3a8a', '#60a5fa'),
    createBoardTexture('GRAND OPEN', 'BWF STANDARD COURT', '#064e3b', '#047857', '#34d399', '1'),
  ];
  const boardMats = boardTextures.map(
    (map) =>
      new THREE.MeshStandardMaterial({
        map,
        emissiveMap: map,
        emissive: new THREE.Color('#ffffff'),
        emissiveIntensity: 0.24,
        roughness: 0.35,
        metalness: 0.12,
      })
  );
  const backFrameMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.7 });
  const aBoardGeo = new THREE.BoxGeometry(2.86, 0.84, 0.12);

  const placeABoard = (x, z, rotY, matIndex) => {
    const b = new THREE.Mesh(aBoardGeo, [
      backFrameMat,
      backFrameMat,
      backFrameMat,
      backFrameMat,
      boardMats[matIndex % boardMats.length],
      boardMats[matIndex % boardMats.length],
    ]);
    b.position.set(x, 0.42, z);
    b.rotation.y = rotY;
    b.castShadow = true;
    b.receiveShadow = true;
    arenaGroup.add(b);
  };

  // Far baseline A-boards (directly behind AI court)
  const backXs = [-7.2, -4.32, -1.44, 1.44, 4.32, 7.2];
  backXs.forEach((x, idx) => {
    placeABoard(x, -9.85, 0, idx + 1);
  });

  // Near baseline A-boards (kept behind camera z=11.35 so standard view stays unobstructed, visible in 180° multiplayer view!)
  backXs.forEach((x, idx) => {
    placeABoard(x, 12.1, Math.PI, idx);
  });

  // Side perimeter A-boards (both left & right sidelines)
  const sideZs = [-8.2, -5.3, -2.4, 0.5, 3.4, 6.3, 9.2];
  sideZs.forEach((z, idx) => {
    placeABoard(-8.45, z, Math.PI / 2, idx + 2);
    placeABoard(8.45, z, -Math.PI / 2, idx);
  });

  // ── 5. Tall Rear Championship Backdrop Partitions (Matching Reference Image 1) ──
  const backdropTextures = [
    createBackdropPanelTexture('TOTAL', 'WORLD FINALS', '#b91c1c', '#7f1d1d', '#fbbf24'),
    createBackdropPanelTexture('AERO', 'CHAMPIONSHIPS', '#991b1b', '#450a0a', '#f8fafc'),
    createBackdropPanelTexture('PRO TOUR', 'GRAND FINALS', '#1e3a8a', '#0f172a', '#38bdf8'),
  ];
  const backdropGeo = new THREE.BoxGeometry(2.8, 2.35, 0.16);
  const backdropXs = [-5.1, -1.7, 1.7, 5.1];
  backdropXs.forEach((x, idx) => {
    const tex = backdropTextures[idx === 3 ? 2 : idx % 2];
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      emissiveMap: tex,
      emissive: new THREE.Color('#ffffff'),
      emissiveIntensity: 0.14,
      roughness: 0.5,
    });
    const panel = new THREE.Mesh(backdropGeo, [
      backFrameMat,
      backFrameMat,
      backFrameMat,
      backFrameMat,
      mat,
      backFrameMat,
    ]);
    panel.position.set(x, 1.38, -11.3);
    panel.castShadow = true;
    arenaGroup.add(panel);
  });

  // ── 6. Authentic Blue A-Frame Umpire Tower (Left Side, Matching Reference Image 1) ──
  const umpireGroup = new THREE.Group();
  const towerBlue = new THREE.MeshStandardMaterial({ color: '#144fa3', roughness: 0.38, metalness: 0.18 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.35, metalness: 0.55 });
  const umpireFaceMat = new THREE.MeshStandardMaterial({
    map: createUmpireNumberTexture(),
    roughness: 0.42,
    metalness: 0.12,
  });

  // A-frame body panels
  const baseBody = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.68, 1.12), [
    umpireFaceMat,
    umpireFaceMat,
    towerBlue,
    towerBlue,
    umpireFaceMat,
    towerBlue,
  ]);
  baseBody.position.set(0, 0.84, 0);
  baseBody.castShadow = true;
  baseBody.receiveShadow = true;
  umpireGroup.add(baseBody);

  // Side stair steps descending slightly outward
  for (let s = 0; s < 4; s++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.72), darkMetal);
    step.position.set(-0.52 - (3 - s) * 0.04, 0.35 + s * 0.34, 0);
    umpireGroup.add(step);
  }

  // Platform deck, writing desk & seat
  const deck = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.08, 1.18), darkMetal);
  deck.position.set(0, 1.72, 0);
  umpireGroup.add(deck);

  const seat = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.09, 0.5),
    new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.5 })
  );
  seat.position.set(-0.14, 1.98, 0);
  umpireGroup.add(seat);

  const backrest = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.48, 0.5),
    new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.5 })
  );
  backrest.position.set(-0.36, 2.24, 0);
  umpireGroup.add(backrest);

  // Desk facing court
  const desk = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.86), darkMetal);
  desk.position.set(0.38, 2.15, 0);
  umpireGroup.add(desk);

  // Seated Umpire silhouette
  const officialSuit = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.65 });
  const skinMat = new THREE.MeshStandardMaterial({ color: '#f1c29b', roughness: 0.55 });
  const uTorso = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.32, 4, 8), officialSuit);
  uTorso.position.set(-0.12, 2.28, 0);
  const uHead = new THREE.Mesh(new THREE.SphereGeometry(0.115, 10, 10), skinMat);
  uHead.position.set(-0.1, 2.66, 0);
  umpireGroup.add(uTorso, uHead);

  umpireGroup.position.set(-4.85, 0, 0);
  arenaGroup.add(umpireGroup);

  // ── 7. Service Judge / Referee Table & Score Box (Right Side, Matching Reference Image 1) ──
  const refGroup = new THREE.Group();
  const refDesk = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.92, 1.28), [
    umpireFaceMat,
    towerBlue,
    darkMetal,
    towerBlue,
    towerBlue,
    towerBlue,
  ]);
  refDesk.position.set(0, 0.46, 0);
  refDesk.castShadow = true;
  refGroup.add(refDesk);

  // Seated Service Judge facing net
  const sjTorso = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.28, 4, 8), officialSuit);
  sjTorso.position.set(0.42, 0.92, 0);
  const sjHead = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), skinMat);
  sjHead.position.set(0.4, 1.28, 0);
  refGroup.add(sjTorso, sjHead);

  // Compact LED court clock / service monitor on stand
  const monitorStand = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 1.05, 8), darkMetal);
  monitorStand.position.set(0.05, 0.52, -0.95);
  const monitorScreen = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.36, 0.52),
    new THREE.MeshStandardMaterial({
      color: '#0f172a',
      emissive: '#38bdf8',
      emissiveIntensity: 0.35,
      roughness: 0.3,
    })
  );
  monitorScreen.position.set(0.05, 1.12, -0.95);
  refGroup.add(monitorStand, monitorScreen);

  refGroup.position.set(4.85, 0, 0);
  arenaGroup.add(refGroup);

  // ── 8. Seated Line Judges along Far Baseline (Subtle Pro Detail) ──
  const lineJudgePositions = [
    [-3.85, -10.55],
    [-0.05, -10.55],
    [3.85, -10.55],
  ];
  const ljRedAccent = new THREE.MeshStandardMaterial({ color: '#991b1b', roughness: 0.6 });
  lineJudgePositions.forEach(([lx, lz]) => {
    const lj = new THREE.Group();
    const stool = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.42, 0.44), darkMetal);
    stool.position.y = 0.21;
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.3, 4, 8), officialSuit);
    torso.position.y = 0.72;
    const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.26), ljRedAccent);
    lapel.position.y = 0.78;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), skinMat);
    head.position.y = 1.08;
    lj.add(stool, torso, lapel, head);
    lj.position.set(lx, 0, lz);
    arenaGroup.add(lj);
  });

  // ── 9. Dark Championship Arena Bowl Seating + Dense Instanced Crowd ──
  const bowlDarkMat = new THREE.MeshStandardMaterial({ color: '#111a2d', roughness: 0.85, metalness: 0.08 });
  const bowlStepMat = new THREE.MeshStandardMaterial({ color: '#162238', roughness: 0.82, metalness: 0.06 });

  const specCoords = [];
  const addStandWall = (axis, sign, startDist, width, lowerRows, upperRows) => {
    // Lower bowl tiers
    for (let r = 0; r < lowerRows; r++) {
      const dist = startDist + r * 1.35;
      const y = 0.45 + r * 0.72;
      const geo =
        axis === 'z'
          ? new THREE.BoxGeometry(width, 0.74, 1.38)
          : new THREE.BoxGeometry(1.38, 0.74, width);
      const tier = new THREE.Mesh(geo, r % 2 === 0 ? bowlDarkMat : bowlStepMat);
      if (axis === 'z') tier.position.set(0, y, sign * dist);
      else tier.position.set(sign * dist, y, 0);
      arenaGroup.add(tier);

      // Populate seated spectators along tier
      const step = 0.92;
      for (let t = -width * 0.46; t <= width * 0.46; t += step) {
        if (Math.abs(Math.sin(t * 9.3 + r * 4.7)) < 0.22) continue; // natural empty seats
        const jitter = Math.sin(t * 17.1 + r * 2.3) * 0.12;
        if (axis === 'z') {
          specCoords.push({
            x: t + jitter,
            y: y + 0.37,
            z: sign * dist,
            phase: Math.random() * Math.PI * 2,
            dim: r >= 4,
          });
        } else {
          specCoords.push({
            x: sign * dist,
            y: y + 0.37,
            z: t + jitter,
            phase: Math.random() * Math.PI * 2,
            dim: r >= 4,
          });
        }
      }
    }

    // Upper bowl tiers (pushed back above the LED ribbon fascia!)
    for (let r = 0; r < upperRows; r++) {
      const dist = startDist + lowerRows * 1.35 + 1.0 + r * 1.4;
      const y = 0.45 + lowerRows * 0.72 + 1.05 + r * 0.85;
      const geo =
        axis === 'z'
          ? new THREE.BoxGeometry(width + 6, 0.88, 1.45)
          : new THREE.BoxGeometry(1.45, 0.88, width + 6);
      const tier = new THREE.Mesh(geo, bowlDarkMat);
      if (axis === 'z') tier.position.set(0, y, sign * dist);
      else tier.position.set(sign * dist, y, 0);
      arenaGroup.add(tier);

      const step = 1.1;
      for (let t = -width * 0.48; t <= width * 0.48; t += step) {
        if (Math.abs(Math.sin(t * 5.7 + r * 7.1)) < 0.32) continue;
        if (axis === 'z') {
          specCoords.push({ x: t, y: y + 0.44, z: sign * dist, phase: Math.random() * Math.PI * 2, dim: true });
        } else {
          specCoords.push({ x: sign * dist, y: y + 0.44, z: t, phase: Math.random() * Math.PI * 2, dim: true });
        }
      }
    }
  };

  addStandWall('z', -1, 13.0, 34, 5, 4); // Far end behind AI
  addStandWall('z', 1, 13.8, 34, 4, 3);  // Near end behind camera (visible in multiplayer)
  addStandWall('x', -1, 11.4, 32, 5, 4); // Left wing
  addStandWall('x', 1, 11.4, 32, 5, 4);  // Right wing

  // Instanced Crowd Rendering (hundreds of spectators, only 2 draw calls!)
  const crowdCount = specCoords.length;
  const torsoGeo = new THREE.CapsuleGeometry(0.18, 0.3, 4, 6);
  const headGeo = new THREE.SphereGeometry(0.135, 6, 6);
  const torsoMat = new THREE.MeshStandardMaterial({ roughness: 0.78, metalness: 0.04 });
  const headMat = new THREE.MeshStandardMaterial({ roughness: 0.65, color: '#e2c0a5' });

  const crowdTorso = new THREE.InstancedMesh(torsoGeo, torsoMat, crowdCount);
  const crowdHead = new THREE.InstancedMesh(headGeo, headMat, crowdCount);

  const brightShirts = ['#dc2626', '#2563eb', '#eab308', '#f8fafc', '#0d9488', '#7c3aed', '#f97316', '#334155'];
  const dimShirts = ['#334155', '#1e293b', '#475569', '#3b1f2b', '#1e3a5f', '#27272a'];
  const dummy = new THREE.Object3D();
  const colorObj = new THREE.Color();

  for (let i = 0; i < crowdCount; i++) {
    const s = specCoords[i];
    dummy.position.set(s.x, s.y + 0.32, s.z);
    dummy.updateMatrix();
    crowdTorso.setMatrixAt(i, dummy.matrix);

    dummy.position.set(s.x, s.y + 0.68, s.z);
    dummy.updateMatrix();
    crowdHead.setMatrixAt(i, dummy.matrix);

    const palette = s.dim ? dimShirts : brightShirts;
    colorObj.set(palette[Math.floor(Math.random() * palette.length)]);
    if (s.dim) colorObj.multiplyScalar(0.65);
    crowdTorso.setColorAt(i, colorObj);
  }
  crowdTorso.instanceMatrix.needsUpdate = true;
  crowdHead.instanceMatrix.needsUpdate = true;
  if (crowdTorso.instanceColor) crowdTorso.instanceColor.needsUpdate = true;
  arenaGroup.add(crowdTorso, crowdHead);

  // ── 10. 360° Continuous Animated LED Ribbon Fascia Board (Matching Reference Image 2) ──
  const ribbonTex = createRibbonBoardTexture();
  const ribbonMat = new THREE.MeshBasicMaterial({ map: ribbonTex });
  const ribbonY = 4.65;

  const ribbonFar = new THREE.Mesh(new THREE.PlaneGeometry(40, 0.72), ribbonMat);
  ribbonFar.position.set(0, ribbonY, -19.5);
  arenaGroup.add(ribbonFar);

  const ribbonNear = new THREE.Mesh(new THREE.PlaneGeometry(40, 0.72), ribbonMat);
  ribbonNear.position.set(0, ribbonY, 19.2);
  ribbonNear.rotation.y = Math.PI;
  arenaGroup.add(ribbonNear);

  const ribbonLeft = new THREE.Mesh(new THREE.PlaneGeometry(40, 0.72), ribbonMat);
  ribbonLeft.position.set(-17.8, ribbonY, -0.2);
  ribbonLeft.rotation.y = Math.PI / 2;
  arenaGroup.add(ribbonLeft);

  const ribbonRight = new THREE.Mesh(new THREE.PlaneGeometry(40, 0.72), ribbonMat);
  ribbonRight.position.set(17.8, ribbonY, -0.2);
  ribbonRight.rotation.y = -Math.PI / 2;
  arenaGroup.add(ribbonRight);

  // ── 11. Overhead Lighting Truss Grid & Spotlights (Parallel to Sidelines, BWF Standard) ──
  const trussMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.45, metalness: 0.75 });
  const housingMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.4, metalness: 0.6 });
  const lensMat = new THREE.MeshBasicMaterial({ color: '#fffef0' });
  const coneMat = new THREE.MeshBasicMaterial({
    color: '#bae6fd',
    transparent: true,
    opacity: 0.045,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  // Twin steel rigging trusses running parallel to sidelines (prevents player glare!)
  [-4.8, 4.8].forEach((tx) => {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 21), trussMat);
    beam.position.set(tx, 10.6, 0);
    arenaGroup.add(beam);

    // Individual focused broadcast LED floodlight banks along each truss
    for (let lz = -7.5; lz <= 7.5; lz += 3.0) {
      const fixture = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.18, 0.85), housingMat);
      fixture.position.set(tx, 10.35, lz);
      fixture.rotation.z = tx > 0 ? 0.28 : -0.28;
      arenaGroup.add(fixture);

      const lens = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.72), lensMat);
      lens.position.set(tx + (tx > 0 ? -0.02 : 0.02), 10.24, lz);
      lens.rotation.x = Math.PI / 2;
      lens.rotation.y = tx > 0 ? 0.28 : -0.28;
      arenaGroup.add(lens);

      // Subtle atmospheric light cone downward
      const cone = new THREE.Mesh(new THREE.ConeGeometry(2.6, 9.8, 12, 1, true), coneMat);
      cone.position.set(tx * 0.72, 5.4, lz);
      cone.rotation.z = tx > 0 ? 0.24 : -0.24;
      arenaGroup.add(cone);
    }
  });

  // Cross-bracing overhead catwalk beams
  [-9.5, 0, 9.5].forEach((cz) => {
    const cross = new THREE.Mesh(new THREE.BoxGeometry(20, 0.28, 0.28), trussMat);
    cross.position.set(0, 10.95, cz);
    arenaGroup.add(cross);
  });

  // ── 12. Suspended Central Jumbotron Scoreboard Cube (High Overhead, Clear of Play) ──
  const jumboTex = createJumbotronTexture();
  const jumboScreenMat = new THREE.MeshBasicMaterial({ map: jumboTex });
  const jumboFrameMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.4, metalness: 0.7 });

  const jumboGroup = new THREE.Group();
  const jumboCore = new THREE.Mesh(new THREE.BoxGeometry(4.6, 2.1, 4.6), [
    jumboScreenMat,
    jumboScreenMat,
    jumboFrameMat,
    jumboFrameMat,
    jumboScreenMat,
    jumboScreenMat,
  ]);
  jumboGroup.add(jumboCore);

  // Subtle glowing bottom ring under Jumbotron
  const jumboRing = new THREE.Mesh(
    new THREE.TorusGeometry(2.6, 0.07, 8, 24),
    new THREE.MeshBasicMaterial({ color: '#38bdf8' })
  );
  jumboRing.rotation.x = Math.PI / 2;
  jumboRing.position.y = -1.18;
  jumboGroup.add(jumboRing);

  // Suspension cables
  [[-2.0, -2.0], [2.0, -2.0], [-2.0, 2.0], [2.0, 2.0]].forEach(([cx, cz]) => {
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 3.0, 6), trussMat);
    cable.position.set(cx, 2.55, cz);
    jumboGroup.add(cable);
  });

  jumboGroup.position.set(0, 11.4, -2.2);
  arenaGroup.add(jumboGroup);

  // Hanging championship banners in the rafters behind far end
  const bannerColors = ['#b91c1c', '#1d4ed8', '#047857', '#d97706', '#1e40af', '#991b1b'];
  bannerColors.forEach((col, i) => {
    const bx = -10.5 + i * 4.2;
    const banner = new THREE.Mesh(
      new THREE.PlaneGeometry(1.5, 3.2),
      new THREE.MeshStandardMaterial({
        color: col,
        roughness: 0.65,
        emissive: col,
        emissiveIntensity: 0.14,
        side: THREE.DoubleSide,
      })
    );
    banner.position.set(bx, 9.6, -18.5);
    arenaGroup.add(banner);
  });

  // ── Animation State ──
  let netShake = 0;
  let cheerTimer = 0;
  let cheerBounce = 0;

  return {
    triggerNetShake(strength = 1.0) {
      netShake = Math.min(1.5, Math.max(netShake, strength));
    },
    triggerCrowdCheer(duration = 1.4) {
      cheerTimer = duration;
    },
    update(dt, time) {
      // Gently scroll the 360° arena LED ribbon board
      ribbonTex.offset.x = (time * 0.045) % 1;

      // Net wobble after net-cord clip
      if (netShake > 0.001) {
        netGroup.position.z = Math.sin(time * 48) * 0.045 * netShake;
        netShake = Math.max(0, netShake - dt * 3.2);
      } else {
        netGroup.position.z = 0;
      }

      // Crowd excitement bounce animation
      if (cheerTimer > 0) {
        cheerTimer = Math.max(0, cheerTimer - dt);
        cheerBounce = Math.min(1, cheerBounce + dt * 10);
      } else {
        cheerBounce = Math.max(0, cheerBounce - dt * 4);
      }

      if (cheerBounce > 0.005) {
        for (let i = 0; i < crowdCount; i++) {
          const s = specCoords[i];
          const hop = Math.abs(Math.sin(time * 12 + s.phase)) * 0.22 * cheerBounce;
          dummy.position.set(s.x, s.y + 0.32 + hop, s.z);
          dummy.updateMatrix();
          crowdTorso.setMatrixAt(i, dummy.matrix);

          dummy.position.set(s.x, s.y + 0.68 + hop, s.z);
          dummy.updateMatrix();
          crowdHead.setMatrixAt(i, dummy.matrix);
        }
        crowdTorso.instanceMatrix.needsUpdate = true;
        crowdHead.instanceMatrix.needsUpdate = true;
      }
    },
  };
}

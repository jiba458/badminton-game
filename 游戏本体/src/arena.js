import * as THREE from 'three';
import { COURT } from './constants.js';

function createCourtTexture() {
  const w = 1024;
  const h = 2048;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  // Outer blue PVC surround
  ctx.fillStyle = '#2588c8';
  ctx.fillRect(0, 0, w, h);

  // Subtle mat grain
  ctx.fillStyle = 'rgba(255,255,255,0.03)';
  for (let i = 0; i < 4000; i++) {
    ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
  }

  // Court mat maps to world size: X = 9.2m, Z = 17.6m
  const matW = 9.2;
  const matL = 17.6;
  const toX = (x) => ((x + matW / 2) / matW) * w;
  const toY = (z) => ((z + matL / 2) / matL) * h;
  const pxPerM_X = w / matW;
  const pxPerM_Z = h / matL;

  // Inner vivid emerald badminton court
  const x0 = toX(-COURT.HALF_DOUBLES);
  const y0 = toY(-COURT.HALF_LENGTH);
  const cw = COURT.DOUBLES_WIDTH * pxPerM_X;
  const ch = COURT.LENGTH * pxPerM_Z;
  ctx.fillStyle = '#159f77';
  ctx.fillRect(x0, y0, cw, ch);

  // Subtle lighter center tone for depth & visual polish
  const grad = ctx.createRadialGradient(w / 2, h / 2, 40, w / 2, h / 2, h * 0.45);
  grad.addColorStop(0, 'rgba(255,255,255,0.07)');
  grad.addColorStop(1, 'rgba(0,0,0,0.04)');
  ctx.fillStyle = grad;
  ctx.fillRect(x0, y0, cw, ch);

  // Helper to draw crisp white BWF lines
  ctx.fillStyle = '#ffffff';
  const drawHLine = (z, xStart, xEnd) => {
    const lw = Math.max(4, COURT.LINE_WIDTH * pxPerM_Z);
    ctx.fillRect(toX(xStart), toY(z) - lw / 2, (xEnd - xStart) * pxPerM_X, lw);
  };
  const drawVLine = (x, zStart, zEnd) => {
    const lw = Math.max(4, COURT.LINE_WIDTH * pxPerM_X);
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

  // Subtle court-side branding on blue surround
  ctx.save();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.font = '900 42px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('AERO SHUTTLE 3D', w / 2, toY(-COURT.HALF_LENGTH - 1.05));
  ctx.fillText('AERO SHUTTLE 3D', w / 2, toY(COURT.HALF_LENGTH + 1.05));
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

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 3;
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
  tex.repeat.set(16, 2);
  return tex;
}

function createSponsorTexture(text, bg, accent) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, 18, 128);
  ctx.fillRect(494, 0, 18, 128);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 40px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 66);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildArena(scene) {
  const arenaGroup = new THREE.Group();
  scene.add(arenaGroup);

  // Sky & atmosphere (bright Switch Sports sunlit indoor stadium)
  scene.background = new THREE.Color('#cce9fb');
  scene.fog = new THREE.Fog('#cce9fb', 28, 62);

  // Bright, crisp 3-point stadium lighting
  const hemi = new THREE.HemisphereLight('#ffffff', '#94c5b8', 1.05);
  hemi.position.set(0, 18, 0);
  arenaGroup.add(hemi);

  const mainLight = new THREE.DirectionalLight('#fffbf0', 1.35);
  mainLight.position.set(8, 18, 10);
  mainLight.castShadow = true;
  mainLight.shadow.mapSize.set(2048, 2048);
  mainLight.shadow.camera.left = -10;
  mainLight.shadow.camera.right = 10;
  mainLight.shadow.camera.top = 12;
  mainLight.shadow.camera.bottom = -12;
  mainLight.shadow.camera.near = 2;
  mainLight.shadow.camera.far = 40;
  mainLight.shadow.bias = -0.0005;
  arenaGroup.add(mainLight);

  const fillLight = new THREE.DirectionalLight('#c4e5ff', 0.45);
  fillLight.position.set(-10, 10, -8);
  arenaGroup.add(fillLight);

  // Outer warm maple gymnasium floor
  const outerFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(52, 56),
    new THREE.MeshStandardMaterial({ color: '#e6caa3', roughness: 0.55, metalness: 0.05 })
  );
  outerFloor.rotation.x = -Math.PI / 2;
  outerFloor.position.y = -0.015;
  outerFloor.receiveShadow = true;
  arenaGroup.add(outerFloor);

  // Official PVC Badminton Court Mat (9.2m x 17.6m)
  const courtMat = new THREE.Mesh(
    new THREE.PlaneGeometry(9.2, 17.6),
    new THREE.MeshStandardMaterial({
      map: createCourtTexture(),
      roughness: 0.62,
      metalness: 0.02,
    })
  );
  courtMat.rotation.x = -Math.PI / 2;
  courtMat.receiveShadow = true;
  arenaGroup.add(courtMat);

  // Net Posts (placed on doubles sidelines at X = ±3.05m)
  const postMat = new THREE.MeshStandardMaterial({ color: '#273c54', roughness: 0.35, metalness: 0.4 });
  const baseMat = new THREE.MeshStandardMaterial({ color: '#ff6b35', roughness: 0.4 });
  [-COURT.HALF_DOUBLES - 0.04, COURT.HALF_DOUBLES + 0.04].forEach((x) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, COURT.NET_HEIGHT_POST, 16), postMat);
    post.position.set(x, COURT.NET_HEIGHT_POST / 2, 0);
    post.castShadow = true;
    arenaGroup.add(post);

    const base = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.34), baseMat);
    base.position.set(x + Math.sign(x) * 0.14, 0.07, 0);
    base.castShadow = true;
    arenaGroup.add(base);
  });

  // Net Mesh (height 0.76m, top at 1.524m, bottom at 0.764m)
  const netGroup = new THREE.Group();
  const netMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(COURT.DOUBLES_WIDTH + 0.04, 0.76, 16, 4),
    new THREE.MeshStandardMaterial({
      map: createNetTexture(),
      color: '#1b2838',
      transparent: true,
      opacity: 0.62,
      side: THREE.DoubleSide,
      roughness: 0.8,
    })
  );
  netMesh.position.y = COURT.NET_HEIGHT_CENTER - 0.38;
  netGroup.add(netMesh);

  // Crisp White Top Net Tape
  const netTape = new THREE.Mesh(
    new THREE.BoxGeometry(COURT.DOUBLES_WIDTH + 0.08, 0.065, 0.028),
    new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.35 })
  );
  netTape.position.y = COURT.NET_HEIGHT_CENTER;
  netTape.castShadow = true;
  netGroup.add(netTape);
  arenaGroup.add(netGroup);

  // Stylish Court-side Sponsor Boards
  const boardTex1 = createSponsorTexture('AERO SHUTTLE 3D', '#1a365d', '#38bdf8');
  const boardTex2 = createSponsorTexture('FEATHER PRO OPEN', '#0f766e', '#fbbf24');
  const boardGeo = new THREE.BoxGeometry(3.2, 0.78, 0.14);

  [-3.4, 0, 3.4].forEach((x, idx) => {
    const b = new THREE.Mesh(
      boardGeo,
      new THREE.MeshStandardMaterial({ map: idx % 2 === 0 ? boardTex1 : boardTex2, roughness: 0.45 })
    );
    b.position.set(x, 0.39, -COURT.HALF_LENGTH - 3.0);
    b.castShadow = true;
    b.receiveShadow = true;
    arenaGroup.add(b);
  });

  [-5.2, 5.2].forEach((sideX) => {
    [-4.2, 0, 4.2].forEach((z, idx) => {
      const b = new THREE.Mesh(
        boardGeo,
        new THREE.MeshStandardMaterial({ map: idx % 2 === 0 ? boardTex2 : boardTex1, roughness: 0.45 })
      );
      b.position.set(sideX, 0.39, z);
      b.rotation.y = Math.PI / 2;
      b.castShadow = true;
      arenaGroup.add(b);
    });
  });

  // Umpire High Chair on right sideline
  const chairGroup = new THREE.Group();
  const metalMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.3, metalness: 0.5 });
  const seatMat = new THREE.MeshStandardMaterial({ color: '#2563eb', roughness: 0.4 });
  [[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.85, 8), metalMat);
    leg.position.set(lx, 0.925, lz);
    chairGroup.add(leg);
  });
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.1, 0.55), seatMat);
  seat.position.set(0, 1.88, 0);
  chairGroup.add(seat);
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.55, 0.55), seatMat);
  back.position.set(0.28, 2.18, 0);
  chairGroup.add(back);
  chairGroup.position.set(4.15, 0, 0);
  arenaGroup.add(chairGroup);

  // Stylized Stadium Stands + Cheerful Crowd behind AI court
  const standMat = new THREE.MeshStandardMaterial({ color: '#e8f1fa', roughness: 0.7 });
  const stepMat = new THREE.MeshStandardMaterial({ color: '#cbdce9', roughness: 0.65 });
  const crowdColors = ['#ff6b6b', '#4ecdc4', '#ffd166', '#45b7d1', '#f78c6b', '#a78bfa', '#34d399'];
  const spectators = [];

  for (let row = 0; row < 4; row++) {
    const tier = new THREE.Mesh(new THREE.BoxGeometry(22, 0.9, 1.6), row % 2 === 0 ? standMat : stepMat);
    tier.position.set(0, 0.45 + row * 0.85, -COURT.HALF_LENGTH - 5.2 - row * 1.55);
    tier.receiveShadow = true;
    arenaGroup.add(tier);

    // Stylized spectator figures
    for (let sx = -9.2; sx <= 9.2; sx += 1.25) {
      if ((Math.abs(Math.sin(sx * 7.3 + row * 3.1))) < 0.28) continue;
      const spec = new THREE.Group();
      const shirtColor = crowdColors[Math.floor(Math.abs(Math.sin(sx * 13 + row * 5)) * crowdColors.length)];
      const body = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.18, 0.32, 4, 8),
        new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.6 })
      );
      body.position.y = 0.34;
      const head = new THREE.Mesh(
        new THREE.SphereGeometry(0.15, 10, 10),
        new THREE.MeshStandardMaterial({ color: '#fbd3b6', roughness: 0.5 })
      );
      head.position.y = 0.74;
      spec.add(body, head);
      spec.position.set(sx + (row % 2) * 0.3, 0.9 + row * 0.85, -COURT.HALF_LENGTH - 5.2 - row * 1.55);
      spec.userData.baseY = spec.position.y;
      spec.userData.phase = Math.random() * Math.PI * 2;
      arenaGroup.add(spec);
      spectators.push(spec);
    }
  }

  // Architectural Sunlit Roof Arches & Ceiling Lights
  const archMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.4 });
  const lampMat = new THREE.MeshBasicMaterial({ color: '#fffef5' });
  for (let z = -10; z <= 10; z += 5) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(22, 0.32, 0.32), archMat);
    beam.position.set(0, 10.6, z);
    arenaGroup.add(beam);

    [-4.5, 0, 4.5].forEach((lx) => {
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.12, 0.45), lampMat);
      lamp.position.set(lx, 10.35, z);
      arenaGroup.add(lamp);
    });
  }

  // Net wobble state & crowd cheer state
  let netShake = 0;
  let cheerTimer = 0;

  return {
    triggerNetShake(strength = 1.0) {
      netShake = Math.min(1.5, Math.max(netShake, strength));
    },
    triggerCrowdCheer(duration = 1.4) {
      cheerTimer = duration;
    },
    update(dt, time) {
      if (netShake > 0.001) {
        netGroup.position.z = Math.sin(time * 48) * 0.045 * netShake;
        netShake = Math.max(0, netShake - dt * 3.2);
      } else {
        netGroup.position.z = 0;
      }

      if (cheerTimer > 0) {
        cheerTimer = Math.max(0, cheerTimer - dt);
        for (const s of spectators) {
          s.position.y = s.userData.baseY + Math.abs(Math.sin(time * 12 + s.userData.phase)) * 0.24;
        }
      } else {
        for (const s of spectators) {
          s.position.y += (s.userData.baseY - s.position.y) * Math.min(1, dt * 8);
        }
      }
    },
  };
}

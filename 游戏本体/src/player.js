import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { COURT } from './constants.js';

function createJerseyTexture(app) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  // Base primary jersey color with subtle vertical athletic gradient
  const baseGrad = ctx.createLinearGradient(0, 0, 0, 512);
  baseGrad.addColorStop(0, app.jerseyPrimary);
  baseGrad.addColorStop(0.75, app.jerseyPrimary);
  baseGrad.addColorStop(1, app.jerseySecondary);
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle breathable micro-mesh honeycomb weave
  ctx.fillStyle = 'rgba(255, 255, 255, 0.035)';
  for (let y = 0; y < 512; y += 6) {
    for (let x = (y % 12 === 0 ? 0 : 3); x < 512; x += 6) {
      ctx.fillRect(x, y, 2, 2);
    }
  }

  // Dynamic diagonal tournament panels
  ctx.fillStyle = app.jerseySecondary;
  ctx.beginPath();
  ctx.moveTo(0, 325);
  ctx.lineTo(512, 200);
  ctx.lineTo(512, 512);
  ctx.lineTo(0, 512);
  ctx.closePath();
  ctx.fill();

  // Upper shoulder-blade chevron yoke (back center is x=256, front center wraps at x=0 / x=512)
  ctx.fillStyle = app.jerseySecondary;
  ctx.beginPath();
  ctx.moveTo(140, 0);
  ctx.lineTo(372, 0);
  ctx.lineTo(340, 62);
  ctx.lineTo(256, 82);
  ctx.lineTo(172, 62);
  ctx.closePath();
  ctx.fill();

  // Crisp accent slash stripes (dual speed lines)
  ctx.fillStyle = app.accent;
  ctx.beginPath();
  ctx.moveTo(0, 308);
  ctx.lineTo(512, 183);
  ctx.lineTo(512, 205);
  ctx.lineTo(0, 330);
  ctx.closePath();
  ctx.fill();

  ctx.globalAlpha = 0.55;
  ctx.beginPath();
  ctx.moveTo(0, 342);
  ctx.lineTo(512, 217);
  ctx.lineTo(512, 227);
  ctx.lineTo(0, 352);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1.0;

  // Breathable dark side-rib mesh panels (around u=0.25 -> x=128 and u=0.75 -> x=384)
  ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
  ctx.fillRect(112, 0, 30, 512);
  ctx.fillRect(370, 0, 30, 512);

  // Front chest pro tournament crest & chest band (front center wraps across x=0 & x=512)
  ctx.fillStyle = app.accent;
  ctx.fillRect(0, 148, 72, 12);
  ctx.fillRect(440, 148, 72, 12);
  // Left-chest emblem shield (near x=468)
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(454, 102, 26, 30);
  ctx.fillStyle = app.accent;
  ctx.fillRect(458, 106, 18, 22);

  // Back of jersey (x=256): Player Legend Name + tournament bar
  if (app.backText) {
    ctx.save();
    ctx.fillStyle = app.accent;
    ctx.fillRect(186, 88, 140, 4);

    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
    ctx.shadowBlur = 5;
    ctx.font = '900 34px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(app.backText, 256, 126);

    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.fillRect(216, 152, 80, 3);
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function createOvergripTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(0, 0, 64, 128);
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.22)';
  ctx.lineWidth = 3;
  for (let y = -16; y < 144; y += 16) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(64, y + 10);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRacketStringTexture(accentColor) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, size, size);

  // Realistic 20x22 badminton string grid
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.72)';
  ctx.lineWidth = 1.6;
  const step = size / 20;
  for (let i = step; i < size; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
  }

  // Subtle pro stencil mark in sweet spot
  ctx.strokeStyle = accentColor || '#ff5b37';
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(86, 165);
  ctx.lineTo(128, 78);
  ctx.lineTo(170, 165);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class BadmintonPlayer {
  constructor(scene, options) {
    this.scene = scene;
    this.isPlayer = options.isPlayer;
    this.side = options.isPlayer ? 1 : -1; // Player at +Z, AI at -Z

    this.pos = new THREE.Vector3(0, 0, this.side * 3.2);
    this.vel = new THREE.Vector3(0, 0, 0);
    this.jumpY = 0;
    this.jumpVel = 0;

    this.stamina = 100;
    this.maxStamina = 100;

    // Animation & Biomechanics State
    this.swingTimer = 0;
    this.swingDuration = 0.34;
    this.swingStartPhase = 0;
    this.swingStyle = 'FOREHAND_CLEAR';
    this.isChargingSmash = false;
    this.chargeRatio = 0;
    this.chargeStyle = 'FOREHAND'; // 'FOREHAND' | 'ROUND_HEAD' | 'BACKHAND'
    this.lungeTimer = 0;
    this.lungeDepth = 0;
    this.splitStepTimer = 0;
    this.recoveryFreeze = 0; // Brief landing recovery after full jump smash
    this.anticipation = 0;   // 0..1 rack-up preparation as shuttle approaches
    this.anticipateBackhand = false;
    this.runCycle = 0;
    this.idleClock = Math.random() * 10;
    this.squeakCooldown = 0;

    this.group = new THREE.Group();
    this.group.position.copy(this.pos);
    this.group.rotation.y = this.isPlayer ? Math.PI : 0; // Local +Z always faces the net!
    scene.add(this.group);

    // Build Swing Arc Ribbon VFX in world space
    this._initSwingRibbon(scene);

    // Apply initial legend profile
    this.applyLegend(options.legend);

    // Sweet-spot foot ring for Player readability
    if (this.isPlayer) {
      this.sweetRing = new THREE.Mesh(
        new THREE.RingGeometry(1.16, 1.24, 48),
        new THREE.MeshBasicMaterial({
          color: '#ffffff',
          transparent: true,
          opacity: 0.22,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      this.sweetRing.rotation.x = -Math.PI / 2;
      this.sweetRing.position.y = 0.015;
      scene.add(this.sweetRing);
    }
  }

  applyLegend(legend) {
    this.legend = legend;
    this.handedness = legend.handedness || 'right';
    // In local space (+Z forward, +Y up): anatomical Right is -X, anatomical Left is +X.
    // s = +1 for Right-handed, s = -1 for Left-handed (Lin Dan!)
    this.handDir = this.handedness === 'left' ? -1 : 1;

    // Clear previous character rig if switching characters in menu
    while (this.group.children.length > 0) {
      const child = this.group.children[0];
      this.group.remove(child);
    }

    const rig = this._buildArticulatedAthlete(legend);
    this.group.add(rig);

    const [sx, sy, sz] = legend.buildScale || [1, 1, 1];
    this.bodyScaleGroup.scale.set(sx, sy, sz);

    // Optional external .glb override hook if user drops custom model into public/assets/models/<id>.glb
    if (legend.customGlbUrl) {
      this.loadCustomGLB(legend.customGlbUrl);
    }
  }

  async loadCustomGLB(url) {
    try {
      const loader = new GLTFLoader();
      const gltf = await loader.loadAsync(url);
      this.bodyRig.visible = false;
      this.customModel = gltf.scene;
      this.group.add(this.customModel);
    } catch {
      // Fallback seamlessly to procedural articulated athlete
    }
  }

  _buildArticulatedAthlete(legend) {
    const app = legend.appearance;
    const s = this.handDir; // +1 right-handed (racket at -X), -1 left-handed (racket at +X)

    const root = new THREE.Group();
    this.bodyScaleGroup = new THREE.Group();
    root.add(this.bodyScaleGroup);

    // Materials
    const skinMat = new THREE.MeshStandardMaterial({ color: app.skin, roughness: 0.48 });
    const jerseyTex = createJerseyTexture(app);
    const jerseyMat = new THREE.MeshStandardMaterial({ map: jerseyTex, roughness: 0.52 });
    const jerseySolidMat = new THREE.MeshStandardMaterial({ color: app.jerseyPrimary, roughness: 0.52 });
    const collarMat = new THREE.MeshStandardMaterial({ color: app.jerseySecondary, roughness: 0.5 });
    const shortMat = new THREE.MeshStandardMaterial({ color: app.shorts, roughness: 0.58 });
    const accentMat = new THREE.MeshStandardMaterial({ color: app.accent, roughness: 0.38 });
    const hairMat = new THREE.MeshStandardMaterial({ color: app.hair, roughness: 0.65 });
    const sockMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.7 });
    const shoeMat = new THREE.MeshStandardMaterial({ color: app.shoePrimary, roughness: 0.38 });
    const soleMat = new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.65 }); // Gum rubber court sole
    const wristMat = new THREE.MeshStandardMaterial({ color: app.wristband || app.accent, roughness: 0.6 });

    // 1. Body Root & Pelvis (controls crouch, lunge drop, jump height)
    this.bodyRig = new THREE.Group();
    this.bodyScaleGroup.add(this.bodyRig);

    this.pelvis = new THREE.Group();
    this.pelvis.position.y = 0.94; // Realistic 1.78m athlete hip height
    this.bodyRig.add(this.pelvis);

    const pelvisMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.156, 0.168, 0.175, 18), shortMat);
    pelvisMesh.scale.set(1.06, 1, 0.78);
    pelvisMesh.castShadow = true;
    this.pelvis.add(pelvisMesh);

    // Elastic tournament shorts waistband with accent trim
    const waistband = new THREE.Mesh(new THREE.CylinderGeometry(0.159, 0.159, 0.036, 18), collarMat);
    waistband.scale.set(1.06, 1, 0.79);
    waistband.position.y = 0.078;
    this.pelvis.add(waistband);

    // 2. Waist & Athletic V-Taper Chest
    this.waist = new THREE.Group();
    this.waist.position.y = 0.07;
    this.pelvis.add(this.waist);

    this.chest = new THREE.Group();
    this.chest.position.y = 0.14;
    this.waist.add(this.chest);

    // Tapered athletic torso (wider shoulders 0.21, narrower waist 0.152, flattened depth 0.73)
    const torsoMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.206, 0.152, 0.45, 24), jerseyMat);
    torsoMesh.scale.set(1.05, 1, 0.73);
    torsoMesh.position.y = 0.16;
    torsoMesh.castShadow = true;
    this.chest.add(torsoMesh);

    // Smooth sculpted upper-chest & trapezius dome (eliminates harsh flat cylinder top!)
    const upperShoulderDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.204, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
       collarMat
    );
    upperShoulderDome.scale.set(1.08, 0.26, 0.72);
    upperShoulderDome.position.y = 0.378;
    upperShoulderDome.castShadow = true;
    this.chest.add(upperShoulderDome);

    // Seamless deltoid shoulder caps bridging torso to left & right sleeves
    [-0.195, 0.195].forEach((dx) => {
      const delt = new THREE.Mesh(new THREE.SphereGeometry(0.064, 14, 12), jerseySolidMat);
      delt.scale.set(1.05, 0.92, 0.92);
      delt.position.set(dx, 0.355, 0);
      delt.castShadow = true;
      this.chest.add(delt);
    });

    // Ribbed V-neck tournament collar trim
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.017, 8, 22), collarMat);
    collar.rotation.x = Math.PI / 2 + 0.14;
    collar.scale.set(1.02, 0.86, 1);
    collar.position.set(0, 0.402, 0.012);
    this.chest.add(collar);

    // 3. Neck & Proportional Sculpted Head (~23cm tall -> ~7.6 heads body ratio!)
    this.neck = new THREE.Group();
    this.neck.position.set(0, 0.41, 0.01);
    this.chest.add(this.neck);

    const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.064, 0.105, 14), skinMat);
    neckMesh.position.y = 0.042;
    this.neck.add(neckMesh);

    this.headGroup = new THREE.Group();
    this.headGroup.position.y = 0.155;
    this.neck.add(this.headGroup);

    // Sculpted cranium + defined athletic jawline/chin
    const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.112, 22, 18), skinMat);
    cranium.scale.set(0.91, 1.07, 0.98);
    cranium.castShadow = true;
    this.headGroup.add(cranium);

    const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.078, 16, 12), skinMat);
    jaw.scale.set(0.92, 0.88, 0.96);
    jaw.position.set(0, -0.046, 0.022);
    this.headGroup.add(jaw);

    // Sculpted ears
    [-0.101, 0.101].forEach((ex) => {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), skinMat);
      ear.scale.set(0.52, 1.12, 0.78);
      ear.position.set(ex, -0.006, -0.004);
      this.headGroup.add(ear);
    });

    // Expressive facial features on +Z (visible on opponent across the net!)
    const scleraMat = new THREE.MeshBasicMaterial({ color: '#f8fafc' });
    const eyeMat = new THREE.MeshBasicMaterial({ color: '#0f172a' });
    const mouthMat = new THREE.MeshBasicMaterial({ color: '#b47b65' });
    [-0.038, 0.038].forEach((ex) => {
      const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.0135, 8, 8), scleraMat);
      sclera.scale.set(1.15, 0.78, 0.6);
      sclera.position.set(ex, 0.012, 0.099);
      this.headGroup.add(sclera);

      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.0085, 8, 8), eyeMat);
      eye.position.set(ex, 0.012, 0.105);
      this.headGroup.add(eye);

      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.030, 0.0065, 0.012), hairMat);
      brow.rotation.z = ex > 0 ? 0.08 : -0.08;
      brow.position.set(ex, 0.032, 0.104);
      this.headGroup.add(brow);
    });

    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.034, 8), skinMat);
    nose.rotation.x = Math.PI * 0.44;
    nose.position.set(0, -0.006, 0.112);
    this.headGroup.add(nose);

    const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.030, 0.0045, 0.008), mouthMat);
    mouth.position.set(0, -0.044, 0.101);
    this.headGroup.add(mouth);

    // Character-specific Hairstyle
    this._addHairstyle(this.headGroup, app.hairStyle, hairMat, accentMat);

    if (app.headband) {
      const hbMat = new THREE.MeshStandardMaterial({ color: app.headband, roughness: 0.45 });
      const hb = new THREE.Mesh(new THREE.TorusGeometry(0.107, 0.016, 8, 24), hbMat);
      hb.rotation.x = Math.PI / 2 - 0.08;
      hb.scale.set(0.93, 1.0, 1.0);
      hb.position.y = 0.042;
      this.headGroup.add(hb);
    }

    // 4. Multi-Jointed Arms (Shoulder -> Sleeve/UpperArm -> Elbow -> Forearm/Wristband -> Wrist/Hand)
    this.racketArm = this._buildArm({
      skinMat,
      sleeveMat: jerseySolidMat,
      accentMat,
      wristMat,
      hasWristband: true,
    });
    this.racketArm.shoulder.position.set(-0.225 * s, 0.35, 0);
    this.chest.add(this.racketArm.shoulder);

    this.offArm = this._buildArm({
      skinMat,
      sleeveMat: jerseySolidMat,
      accentMat,
      wristMat,
      hasWristband: app.hairStyle === 'bun', // Tai Tzu Ying double wristbands!
    });
    this.offArm.shoulder.position.set(0.225 * s, 0.35, 0);
    this.chest.add(this.offArm.shoulder);

    // Attach Detailed Isometric Badminton Racket to Racket Hand
    this.racketArm.wrist.rotation.order = 'YXZ'; // Y = forearm pronation/supination, X = wrist cock/snap, Z = slice
    this.racket = this._buildDetailedRacket(app.accent, app.jerseyPrimary, s);
    this.racket.position.set(0, -0.026, 0.008);
    // Authentic badminton universal V-grip: ~58° cocked wrist from forearm (-Y) + natural bevel angle
    this.racket.rotation.set(Math.PI * 0.68, 0.92 * s, 0);
    this.racketArm.wrist.add(this.racket);

    // 5. Multi-Jointed Legs (Hip -> ShortsLeg/Thigh -> Knee -> Calf/Sock -> Ankle/BadmintonShoe)
    // Racket-side leg is always the lead lunge leg in badminton footwork (includes pro patella support strap)!
    this.leadLeg = this._buildLeg({ skinMat, shortMat, accentMat, sockMat, shoeMat, soleMat, isLead: true, s });
    this.leadLeg.hip.position.set(-0.105 * s, -0.04, 0);
    this.pelvis.add(this.leadLeg.hip);

    this.trailLeg = this._buildLeg({ skinMat, shortMat, accentMat, sockMat, shoeMat, soleMat, isLead: false, s });
    this.trailLeg.hip.position.set(0.105 * s, -0.04, 0);
    this.pelvis.add(this.trailLeg.hip);

    // Soft Ground Contact Shadow
    this.footShadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.38, 24),
      new THREE.MeshBasicMaterial({ color: '#0c233a', transparent: true, opacity: 0.28, depthWrite: false })
    );
    this.footShadow.rotation.x = -Math.PI / 2;
    this.footShadow.position.y = 0.01;
    root.add(this.footShadow);

    return root;
  }

  _addHairstyle(headGroup, style, hairMat, accentMat) {
    // Full sculpted hair base covering crown, temples & nape cleanly
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.117, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.62),
      hairMat
    );
    cap.scale.set(0.95, 1.09, 1.04);
    cap.rotation.x = -0.22;
    cap.position.set(0, 0.014, -0.005);
    headGroup.add(cap);

    // Nape taper at back of neck + sideburn tabs in front of ears
    const nape = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.068, 0.075, 14, 1, false, Math.PI * 0.6, Math.PI * 0.8), hairMat);
    nape.position.set(0, -0.032, -0.025);
    headGroup.add(nape);

    [-0.094, 0.094].forEach((sx) => {
      const burn = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.042, 0.022), hairMat);
      burn.position.set(sx, 0.006, 0.026);
      headGroup.add(burn);
    });

    if (style === 'spiky') {
      // Multi-layered textured spiky crown locks (Lin Dan / Chen Long)
      const lockSpecs = [
        [0, 0.124, 0.045, 0.35, 0],
        [-0.032, 0.120, 0.022, 0.15, 0.25],
        [0.032, 0.120, 0.022, 0.15, -0.25],
        [0, 0.128, -0.005, -0.08, 0],
        [-0.036, 0.118, -0.028, -0.22, 0.3],
        [0.036, 0.118, -0.028, -0.22, -0.3],
        [0, 0.118, -0.056, -0.45, 0],
        [-0.022, 0.105, -0.082, -0.68, 0.15],
        [0.022, 0.105, -0.082, -0.68, -0.15],
      ];
      for (const [lx, ly, lz, rx, rz] of lockSpecs) {
        const lock = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.072, 7), hairMat);
        lock.scale.set(0.85, 1, 1.25);
        lock.position.set(lx, ly, lz);
        lock.rotation.set(rx, 0, rz);
        headGroup.add(lock);
      }
    } else if (style === 'bun') {
      // Sleek tied athletic high bun + double hair scrunchy (Tai Tzu Ying)
      const crownVolume = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 12), hairMat);
      crownVolume.scale.set(0.92, 0.85, 1.08);
      crownVolume.position.set(0, 0.055, -0.025);
      headGroup.add(crownVolume);

      const tie = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.011, 8, 18), accentMat);
      tie.rotation.x = Math.PI / 2 - 0.38;
      tie.position.set(0, 0.122, -0.058);
      headGroup.add(tie);

      const bun = new THREE.Mesh(new THREE.SphereGeometry(0.049, 14, 14), hairMat);
      bun.scale.set(1.02, 0.96, 1.05);
      bun.position.set(0, 0.154, -0.076);
      headGroup.add(bun);
    } else {
      // Layered sporty side-parted fringe & crown volume (Lee Chong Wei / Taufik / Axelsen)
      const topWave = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.085, 5, 10), hairMat);
      topWave.rotation.set(0.12, 0.28, Math.PI / 2 - 0.18);
      topWave.position.set(0.012, 0.104, 0.038);
      headGroup.add(topWave);

      const backWave = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.075, 5, 10), hairMat);
      backWave.rotation.set(-0.22, -0.15, Math.PI / 2 + 0.08);
      backWave.position.set(-0.008, 0.102, -0.022);
      headGroup.add(backWave);
    }
  }

  _buildArm({ skinMat, sleeveMat, accentMat, wristMat, hasWristband }) {
    const shoulder = new THREE.Group();

    // Seamless shoulder joint cap + tailored athletic sleeve
    const shoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.058, 12, 10), sleeveMat);
    shoulderCap.position.y = -0.005;
    shoulder.add(shoulderCap);

    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.059, 0.051, 0.155, 14), sleeveMat);
    sleeve.position.y = -0.062;
    sleeve.castShadow = true;
    shoulder.add(sleeve);

    const sleeveTrim = new THREE.Mesh(new THREE.TorusGeometry(0.051, 0.0065, 6, 18), accentMat);
    sleeveTrim.rotation.x = Math.PI / 2;
    sleeveTrim.position.y = -0.136;
    shoulder.add(sleeveTrim);

    // Sculpted upper arm (bicep/tricep definition)
    const upperArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.043, 0.175, 6, 12), skinMat);
    upperArm.scale.set(0.95, 1, 1.04);
    upperArm.position.y = -0.17;
    upperArm.castShadow = true;
    shoulder.add(upperArm);

    // Elbow Pivot + Seamless Elbow Joint Sphere (no gap during deep flexion!)
    const elbow = new THREE.Group();
    elbow.position.y = -0.275;
    shoulder.add(elbow);

    const elbowBall = new THREE.Mesh(new THREE.SphereGeometry(0.040, 10, 10), skinMat);
    elbow.add(elbowBall);

    // Muscular forearm taper (wider upper brachioradialis tapering to wrist)
    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.041, 0.029, 0.235, 12), skinMat);
    forearm.position.y = -0.12;
    forearm.castShadow = true;
    elbow.add(forearm);

    if (hasWristband) {
      const wb = new THREE.Mesh(new THREE.CylinderGeometry(0.0355, 0.034, 0.054, 14), wristMat);
      wb.position.y = -0.204;
      elbow.add(wb);

      const wbStripe = new THREE.Mesh(new THREE.CylinderGeometry(0.0362, 0.0358, 0.011, 14), accentMat);
      wbStripe.position.y = -0.204;
      elbow.add(wbStripe);
    }

    // Wrist & Sculpted Gripping Hand Pivot
    const wrist = new THREE.Group();
    wrist.position.y = -0.245;
    elbow.add(wrist);

    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.034, 10, 10), skinMat);
    palm.scale.set(0.82, 1.12, 0.96);
    palm.position.set(0, -0.024, 0.002);
    wrist.add(palm);

    // Curled fingers wrapping around handle
    const fingers = new THREE.Mesh(new THREE.CapsuleGeometry(0.017, 0.028, 4, 8), skinMat);
    fingers.rotation.x = Math.PI * 0.45;
    fingers.position.set(0, -0.032, 0.018);
    wrist.add(fingers);

    // Diagonal V-grip thumb braced against grip bevel
    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.024, 4, 6), skinMat);
    thumb.rotation.x = -Math.PI * 0.28;
    thumb.position.set(0, -0.016, 0.026);
    wrist.add(thumb);

    return { shoulder, elbow, wrist };
  }

  _buildLeg({ skinMat, shortMat, accentMat, sockMat, shoeMat, soleMat, isLead = false, s = 1 }) {
    const hip = new THREE.Group();
    const outDir = isLead ? -s : s; // Outer side of each thigh for lateral shorts piping!

    // Tailored shorts leg + hip joint sphere + outer split-vent piping
    const hipJoint = new THREE.Mesh(new THREE.SphereGeometry(0.084, 12, 10), shortMat);
    hipJoint.position.y = -0.01;
    hip.add(hipJoint);

    const shortLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.090, 0.080, 0.225, 16), shortMat);
    shortLeg.position.y = -0.098;
    shortLeg.castShadow = true;
    hip.add(shortLeg);

    const shortStripe = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.215, 0.032), accentMat);
    shortStripe.position.set(outDir * 0.082, -0.098, 0);
    hip.add(shortStripe);

    const shortHem = new THREE.Mesh(new THREE.TorusGeometry(0.079, 0.0055, 6, 18), accentMat);
    shortHem.rotation.x = Math.PI / 2;
    shortHem.position.y = -0.208;
    hip.add(shortHem);

    // Muscular tapered quadriceps/thigh
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.069, 0.052, 0.36, 14), skinMat);
    thigh.scale.set(0.96, 1, 1.05);
    thigh.position.y = -0.235;
    thigh.castShadow = true;
    hip.add(thigh);

    // Smooth knee cap sphere & Knee Pivot
    const knee = new THREE.Group();
    knee.position.y = -0.42;
    hip.add(knee);

    const kneeJoint = new THREE.Mesh(new THREE.SphereGeometry(0.051, 12, 10), skinMat);
    knee.add(kneeJoint);

    // Authentic pro badminton patella support strap on lead lunge knee!
    if (isLead) {
      const strapMat = new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.55 });
      const patellaStrap = new THREE.Mesh(new THREE.CylinderGeometry(0.0525, 0.0515, 0.028, 16), strapMat);
      patellaStrap.position.y = -0.042;
      knee.add(patellaStrap);
    }

    // Sculpted lower leg + gastrocnemius calf muscle contour
    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.050, 0.035, 0.36, 14), skinMat);
    shin.position.y = -0.19;
    shin.castShadow = true;
    knee.add(shin);

    const calfMuscle = new THREE.Mesh(new THREE.SphereGeometry(0.046, 12, 10), skinMat);
    calfMuscle.scale.set(0.92, 1.85, 1.08);
    calfMuscle.position.set(0, -0.125, -0.012);
    knee.add(calfMuscle);

    // Ribbed crew tournament badminton sock with dual accent stripes
    const sock = new THREE.Mesh(new THREE.CylinderGeometry(0.043, 0.039, 0.145, 14), sockMat);
    sock.position.y = -0.33;
    knee.add(sock);

    [-0.275, -0.292].forEach((sy) => {
      const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.0438, 0.0435, 0.008, 14), accentMat);
      stripe.position.y = sy;
      knee.add(stripe);
    });

    // Ankle & Multi-Panel Pro Badminton Court Shoe
    const ankle = new THREE.Group();
    ankle.position.y = -0.41;
    knee.add(ankle);

    const midsoleMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.45 });
    const darkTrimMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.5 });

    // Sculpted forefoot & midfoot upper
    const shoeUpper = new THREE.Mesh(new THREE.CapsuleGeometry(0.051, 0.132, 6, 12), shoeMat);
    shoeUpper.rotation.x = Math.PI / 2;
    shoeUpper.scale.set(1.02, 1.0, 0.80);
    shoeUpper.position.set(0, -0.036, 0.046);
    shoeUpper.castShadow = true;
    ankle.add(shoeUpper);

    // Padded tongue & lace collar
    const tongue = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.026, 0.085), darkTrimMat);
    tongue.rotation.x = 0.36;
    tongue.position.set(0, -0.008, 0.036);
    ankle.add(tongue);

    // TPU Heel Counter Cup
    const heelCup = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.052, 0.052, 12, 1, false, Math.PI * 0.5, Math.PI), accentMat);
    heelCup.position.set(0, -0.034, -0.015);
    ankle.add(heelCup);

    // Cushioned White EVA Power-Cushion Midsole
    const midsole = new THREE.Mesh(new THREE.BoxGeometry(0.110, 0.020, 0.232), midsoleMat);
    midsole.position.set(0, -0.058, 0.045);
    ankle.add(midsole);

    // Lateral anti-roll stability claw & non-marking gum-rubber court outsole
    const claw = new THREE.Mesh(new THREE.BoxGeometry(0.116, 0.026, 0.095), accentMat);
    claw.position.set(0, -0.050, 0.052);
    ankle.add(claw);

    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.108, 0.014, 0.238), soleMat);
    sole.position.set(0, -0.074, 0.045);
    ankle.add(sole);

    return { hip, knee, ankle };
  }

  _buildDetailedRacket(accentColor, primaryColor) {
    const r = new THREE.Group();
    const gripMat = new THREE.MeshStandardMaterial({ map: createOvergripTexture(), roughness: 0.72 });
    const coneMat = new THREE.MeshStandardMaterial({ color: primaryColor, roughness: 0.32 });
    const shaftMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.22, metalness: 0.78 });
    const frameMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.28, metalness: 0.38 });
    const frameAccentMat = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.28, metalness: 0.28 });

    // Origin y = 0 is the palm grip center; butt cap protrudes 6.5cm out bottom of fist (BWF 675mm scale)
    const buttCap = new THREE.Mesh(new THREE.CylinderGeometry(0.0185, 0.0205, 0.022, 10), frameAccentMat);
    buttCap.position.y = -0.065;
    r.add(buttCap);

    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.0145, 0.0165, 0.17, 10), gripMat);
    grip.position.y = 0.03;
    r.add(grip);

    // Black finishing tape band at top of overgrip
    const finishTape = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0148, 0.0148, 0.014, 10),
      new THREE.MeshBasicMaterial({ color: '#0f172a' })
    );
    finishTape.position.y = 0.112;
    r.add(finishTape);

    // Tapered aerodynamic thumb cone
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.0145, 0.045, 10), coneMat);
    cone.position.y = 0.135;
    r.add(cone);

    // Slim high-modulus carbon shaft + accent spec band
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0052, 0.235, 8), shaftMat);
    shaft.position.y = 0.274;
    r.add(shaft);

    const shaftBand = new THREE.Mesh(new THREE.CylinderGeometry(0.0051, 0.0051, 0.026, 8), frameAccentMat);
    shaftBand.position.y = 0.22;
    r.add(shaftBand);

    // Built-in T-Joint + Twin Y-Throat Carbon Struts connecting smoothly into the isometric oval head!
    const tJoint = new THREE.Mesh(new THREE.CylinderGeometry(0.0078, 0.0058, 0.030, 8), frameAccentMat);
    tJoint.position.y = 0.395;
    r.add(tJoint);

    [-1, 1].forEach((side) => {
      const throatArm = new THREE.Mesh(new THREE.CylinderGeometry(0.0052, 0.0058, 0.068, 8), frameMat);
      throatArm.position.set(side * 0.026, 0.422, 0);
      throatArm.rotation.z = -side * 0.58;
      r.add(throatArm);
    });

    // Isometric Oval Frame + Dual-Tone Accent Arcs at 10/2 & 4/8 o'clock
    const headCenterY = 0.555;
    const frame = new THREE.Mesh(new THREE.TorusGeometry(0.130, 0.0085, 10, 36), frameMat);
    frame.scale.set(0.80, 1.13, 1);
    frame.position.y = headCenterY;
    frame.castShadow = true;
    r.add(frame);

    const topArc = new THREE.Mesh(
      new THREE.TorusGeometry(0.1306, 0.0093, 8, 22, Math.PI * 0.65),
      frameAccentMat
    );
    topArc.rotation.z = Math.PI * 0.175;
    topArc.scale.set(0.80, 1.13, 1);
    topArc.position.y = headCenterY;
    r.add(topArc);

    [-1, 1].forEach((side) => {
      const sideArc = new THREE.Mesh(
        new THREE.TorusGeometry(0.1305, 0.0091, 8, 12, Math.PI * 0.22),
         new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.3 })
      );
      sideArc.rotation.z = side > 0 ? -Math.PI * 0.11 : Math.PI * 0.89;
      sideArc.scale.set(0.80, 1.13, 1);
      sideArc.position.y = headCenterY;
      r.add(sideArc);
    });

    // Cross-hatched String Bed with Pro Stencil
    const stringTex = createRacketStringTexture(accentColor);
    const strings = new THREE.Mesh(
      new THREE.CircleGeometry(0.124, 28),
      new THREE.MeshBasicMaterial({
        map: stringTex,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    strings.scale.set(0.80, 1.13, 1);
    strings.position.y = headCenterY;
    r.add(strings);

    // Markers on racket for exact world-space Swing Arc Ribbon sampling!
    this.racketBaseMarker = new THREE.Object3D();
    this.racketBaseMarker.position.set(0, 0.415, 0);
    this.racketTipMarker = new THREE.Object3D();
    this.racketTipMarker.position.set(0, 0.705, 0);
    r.add(this.racketBaseMarker, this.racketTipMarker);

    // 3D Racket Charge Aura Ring (glows around string bed during airborne Jump-Smash Charge!)
    this.chargeAuraMat = new THREE.MeshBasicMaterial({
      color: '#fbbf24',
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.chargeAuraRing = new THREE.Mesh(new THREE.RingGeometry(0.11, 0.19, 28), this.chargeAuraMat);
    this.chargeAuraRing.scale.set(0.85, 1.15, 1);
    this.chargeAuraRing.position.y = headCenterY;
    this.chargeAuraRing.visible = false;
    r.add(this.chargeAuraRing);

    return r;
  }

  _initSwingRibbon(scene) {
    this.maxRibbonSamples = 16;
    this.ribbonSamples = []; // { tip: Vector3, base: Vector3, age: number }
    const vertCount = this.maxRibbonSamples * 2;
    this.ribbonPositions = new Float32Array(vertCount * 3);
    this.ribbonColors = new Float32Array(vertCount * 4);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.ribbonPositions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.ribbonColors, 4));

    const indices = [];
    for (let i = 0; i < this.maxRibbonSamples - 1; i++) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, b, c, b, d, c);
    }
    geo.setIndex(indices);

    this.ribbonColor = new THREE.Color('#38bdf8');
    this.ribbonMat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.82,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.ribbonMesh = new THREE.Mesh(geo, this.ribbonMat);
    this.ribbonMesh.frustumCulled = false;
    this.ribbonMesh.visible = false;
    scene.add(this.ribbonMesh);
  }

  resetPosition(x = 0, z = null) {
    this.pos.set(x, 0, z !== null ? z : this.side * 3.1);
    this.vel.set(0, 0, 0);
    this.jumpY = 0;
    this.jumpVel = 0;
    this.stamina = this.maxStamina;
    this.swingTimer = 0;
    this.swingStartPhase = 0;
    this.isChargingSmash = false;
    this.chargeRatio = 0;
    if (this.chargeAuraRing) this.chargeAuraRing.visible = false;
    this.lungeTimer = 0;
    this.splitStepTimer = 0;
    this.recoveryFreeze = 0;
    this.anticipation = 0;
    this.ribbonSamples.length = 0;
    this.ribbonMesh.visible = false;
    this.group.position.copy(this.pos);
    this._updateAnimation(0.016);
  }

  triggerSplitStep() {
    if (this.jumpY <= 0.01 && this.swingTimer <= 0) {
      this.splitStepTimer = 0.22;
    }
  }

  /**
   * Updates subtle pre-shot rack-up posture as incoming shuttle approaches player's half.
   */
  updateAnticipation(dt, shuttle) {
    const incoming =
      shuttle.inFlight &&
      ((this.isPlayer && shuttle.lastHitter === 'ai' && shuttle.pos.z > -1.2) ||
        (!this.isPlayer && shuttle.lastHitter === 'player' && shuttle.pos.z < 1.2));

    if (incoming && this.swingTimer <= 0) {
      const dist = Math.hypot(shuttle.pos.x - this.pos.x, shuttle.pos.z - this.pos.z);
      const targetAnt = dist < 3.4 ? THREE.MathUtils.clamp(1 - (dist - 1.0) / 2.4, 0.15, 0.9) : 0;
      this.anticipation += (targetAnt - this.anticipation) * Math.min(1, dt * 10);

      // Determine if shuttle is on backhand side in local coordinates
      // Local -X is right side; for player (+Z facing -Z), worldDeltaX = shuttle.x - pos.x => localX = -worldDeltaX * side
      const localShuttleX = -(shuttle.pos.x - this.pos.x) * this.side;
      // Racket side is -handDir in localX; backhand side is +handDir in localX
      this.anticipateBackhand = localShuttleX * this.handDir > 0.45 && shuttle.pos.y < 2.25;
      this.anticipateHigh = shuttle.pos.y > 1.75;
    } else {
      this.anticipation += (0 - this.anticipation) * Math.min(1, dt * 10);
    }
  }

  startSmashCharge(style = 'FOREHAND') {
    this.isChargingSmash = true;
    this.chargeRatio = 0;
    this.chargeStyle = style;
    if (this.jumpY <= 0.03) {
      const jp = this.legend?.bonuses?.jumpPower ?? 4.85;
      this.jumpVel = jp * 1.10;
    }
  }

  cancelSmashCharge() {
    this.isChargingSmash = false;
    this.chargeRatio = 0;
    if (this.chargeAuraRing) this.chargeAuraRing.visible = false;
  }

  /**
   * Triggers one of 12 authentic biomechanical badminton strokes.
   */
  triggerSwing(style = 'FOREHAND_CLEAR', opts = {}) {
    this.isChargingSmash = false;
    if (this.chargeAuraRing) this.chargeAuraRing.visible = false;
    this.swingStyle = style;
    const isCompact = style === 'STICK_SMASH' || style === 'NET_KILL' || style === 'FLAT_DRIVE';
    const fullDur = isCompact ? 0.27 : style === 'JUMP_SMASH' ? 0.42 : 0.35;
    // If releasing from an airborne charge coil, skip windup Phase 1 and whip immediately!
    this.swingStartPhase = opts.fromChargedCoil ? 0.29 : 0;
    this.swingDuration = fullDur * (1 - this.swingStartPhase);
    this.swingTimer = this.swingDuration;

    if (opts.ribbonColor) {
      this.ribbonColor.set(opts.ribbonColor);
    } else {
      this.ribbonColor.set('#38bdf8');
    }

    if (opts.doJump && this.jumpY <= 0.01) {
      this.jumpVel = this.legend?.bonuses?.jumpPower ?? 4.85;
    }
    if ((style === 'JUMP_SMASH' || style === 'ROUND_HEAD_SMASH') && (opts.doJump || this.jumpY > 0.05)) {
      this.recoveryFreeze = 0.16; // Authentic landing recovery balance!
    }

    if (opts.doLunge && this.jumpY <= 0.01) {
      this.lungeDuration = 0.40;
      this.lungeTimer = this.lungeDuration;
      this.lungeDepth = THREE.MathUtils.clamp(opts.lungeDepth ?? 0.85, 0.45, 1.0);
    }
  }

  updateMovement(dt, moveDirX, moveDirZ, isSprinting, baseSpeed, onSqueak) {
    this.idleClock += dt;
    const drainMul = this.legend?.bonuses?.staminaDrainMul ?? 1.0;

    if (this.recoveryFreeze > 0 && this.jumpY <= 0.02) {
      this.recoveryFreeze = Math.max(0, this.recoveryFreeze - dt);
    }

    const len = Math.hypot(moveDirX, moveDirZ);
    const nx = len > 0.01 ? moveDirX / len : 0;
    const nz = len > 0.01 ? moveDirZ / len : 0;

    let speed = baseSpeed;
    if (this.recoveryFreeze > 0 && this.jumpY <= 0.02) {
      speed *= 0.55;
    }

    if (isSprinting && len > 0.01 && this.stamina > 4) {
      speed *= 1.36;
      this.stamina = Math.max(0, this.stamina - 32 * drainMul * dt);
    } else {
      this.stamina = Math.min(this.maxStamina, this.stamina + (24 / Math.sqrt(drainMul)) * dt);
    }

    const targetVx = nx * speed;
    const targetVz = nz * speed;

    this.squeakCooldown = Math.max(0, this.squeakCooldown - dt);
    if (len > 0.2 && this.vel.length() > 3.5 && this.squeakCooldown <= 0) {
      const dot = (this.vel.x * targetVx + this.vel.z * targetVz) / (this.vel.length() * speed + 1e-5);
      if (dot < -0.22) {
        onSqueak?.();
        this.squeakCooldown = 0.52;
      }
    }

    const accel = isSprinting ? 18 : 13.5;
    this.vel.x += (targetVx - this.vel.x) * Math.min(1, accel * dt);
    this.vel.z += (targetVz - this.vel.z) * Math.min(1, accel * dt);

    this.pos.x += this.vel.x * dt;
    this.pos.z += this.vel.z * dt;

    const maxX = COURT.HALF_DOUBLES + 1.15;
    const minZ = this.isPlayer ? 0.52 : -(COURT.HALF_LENGTH + 1.45);
    const maxZ = this.isPlayer ? COURT.HALF_LENGTH + 1.45 : -0.52;

    this.pos.x = Math.max(-maxX, Math.min(maxX, this.pos.x));
    this.pos.z = Math.max(minZ, Math.min(maxZ, this.pos.z));

    // Vertical Jump Physics (with athletic apex hang-time suspension while charging a Jump Smash!)
    if (this.jumpY > 0 || this.jumpVel > 0) {
      const grav = this.isChargingSmash && this.jumpVel < 1.1 ? 3.4 : 15.8;
      this.jumpVel -= grav * dt;
      if (this.isChargingSmash && this.jumpY > 0.38 && this.jumpVel < -0.55) {
        this.jumpVel = -0.55; // Hold apex float briefly while charging!
      }
      this.jumpY += this.jumpVel * dt;
      if (this.jumpY <= 0) {
        this.jumpY = 0;
        this.jumpVel = 0;
        this.splitStepTimer = 0.16; // Natural knee cushion upon landing!
      }
    }

    this.group.position.copy(this.pos);
    this._updateAnimation(dt);
    this._updateSwingRibbon(dt);
  }

  /**
   * Smoothly drives remote opponent avatar at 60fps in 1v1 Online PvP!
   */
  updateRemoteOpponent(dt, remote) {
    this.idleClock += dt;
    if (remote) {
      this.vel.set(remote.vx || 0, 0, remote.vz || 0);
      this.pos.x += (remote.x - this.pos.x) * Math.min(1, dt * 18);
      this.pos.z += (remote.z - this.pos.z) * Math.min(1, dt * 18);
      this.jumpY += ((remote.jumpY || 0) - this.jumpY) * Math.min(1, dt * 20);
      this.isChargingSmash = Boolean(remote.charging);
      this.chargeRatio = remote.chargeRatio || 0;
      this.chargeStyle = remote.chargeStyle || 'FOREHAND';
    }
    this.group.position.copy(this.pos);
    this._updateAnimation(dt);
    this._updateSwingRibbon(dt);
  }

  _resetPose() {
    this.pelvis.position.set(0, 0.90, 0);
    this.pelvis.rotation.set(0, 0, 0);
    this.waist.rotation.set(0, 0, 0);
    this.chest.rotation.set(0, 0, 0);
    this.neck.rotation.set(0, 0, 0);
    this.racketArm.shoulder.rotation.set(0, 0, 0);
    this.racketArm.elbow.rotation.set(0, 0, 0);
    this.racketArm.wrist.rotation.set(0, 0, 0);
    this.offArm.shoulder.rotation.set(0, 0, 0);
    this.offArm.elbow.rotation.set(0, 0, 0);
    this.leadLeg.hip.rotation.set(0, 0, 0);
    this.leadLeg.knee.rotation.set(0, 0, 0);
    this.leadLeg.ankle.rotation.set(0, 0, 0);
    this.trailLeg.hip.rotation.set(0, 0, 0);
    this.trailLeg.knee.rotation.set(0, 0, 0);
    this.trailLeg.ankle.rotation.set(0, 0, 0);
  }

  _updateAnimation(dt) {
    const s = this.handDir; // +1 righty, -1 lefty
    this._resetPose();

    // Local velocity (+Z toward net, -X toward right hand)
    const localForwardVel = -this.vel.z * this.side;
    const localStrafeVel = -this.vel.x * this.side; // negative = moving toward -X (righty's forehand)
    const speed = Math.hypot(localForwardVel, localStrafeVel);

    // 1. Base Athletic Ready Stance + Breathing + Split-Step Cushion
    const breath = Math.sin(this.idleClock * 3.4) * 0.014;
    let splitDrop = 0;
    if (this.splitStepTimer > 0) {
      this.splitStepTimer = Math.max(0, this.splitStepTimer - dt);
      const sp = 1 - this.splitStepTimer / 0.22;
      splitDrop = Math.sin(sp * Math.PI) * 0.11;
    }

    // Athletic low center-of-gravity ready crouch
    let pelvisY = 0.89 + breath - splitDrop;
    let forwardLean = 0.12 + splitDrop * 0.8;

    // 2. Footwork & Lower-Body Kinematics
    if (this.jumpY > 0.02) {
      // Airborne! Shrimp-arch leg tuck during rise, scissor extension on smash descent!
      const airPhase = THREE.MathUtils.clamp(this.jumpVel / 4.8, -1, 1); // +1 rising, -1 falling
      const tuck = Math.max(0, airPhase);
      this.leadLeg.hip.rotation.x = 0.25 * tuck - 0.35 * (1 - tuck);
      this.leadLeg.knee.rotation.x = 1.25 * tuck + 0.25;
      this.trailLeg.hip.rotation.x = 0.38 * tuck + 0.22 * (1 - tuck);
      this.trailLeg.knee.rotation.x = 1.35 * tuck + 0.30;
    } else if (this.lungeTimer > 0) {
      // Iconic Badminton Deep Lunge (持拍侧弓箭步跨步救球/搓网!)
      this.lungeTimer = Math.max(0, this.lungeTimer - dt);
      const lp = 1 - this.lungeTimer / this.lungeDuration;
      const w = Math.sin(Math.min(1, lp < 0.32 ? lp / 0.32 : (1 - lp) / 0.68) * Math.PI * 0.5);
      const d = w * this.lungeDepth;

      pelvisY -= 0.26 * d;
      forwardLean += 0.32 * d;

      // Lead (racket-side) leg steps deeply forward with 85-deg knee bend & flat planted shoe!
      this.leadLeg.hip.rotation.x = -0.22 - 0.98 * d;
      this.leadLeg.hip.rotation.z = -0.14 * s * d;
      this.leadLeg.knee.rotation.x = 0.38 + 0.82 * d;
      this.leadLeg.ankle.rotation.x = 0.16 * d;

      // Trail leg stretches behind for counterbalance
      this.trailLeg.hip.rotation.x = -0.18 + 0.92 * d;
      this.trailLeg.hip.rotation.z = 0.18 * s * d;
      this.trailLeg.knee.rotation.x = 0.32 - 0.10 * d;
      this.trailLeg.ankle.rotation.x = 0.35 * d;
    } else if (speed > 0.22) {
      // Directional Footwork: Forward/Back Running + Lateral Chassé Side-Step!
      this.runCycle += dt * (5.2 + speed * 1.45);
      const phase = this.runCycle;
      const amp = Math.min(1.0, speed / 5.5);

      const fwdRatio = Math.abs(localForwardVel) / (speed + 1e-4);
      const latRatio = Math.abs(localStrafeVel) / (speed + 1e-4);

      const s1 = Math.sin(phase);
      const s2 = Math.sin(phase + Math.PI);
      const lift1 = Math.max(0, Math.cos(phase));
      const lift2 = Math.max(0, Math.cos(phase + Math.PI));

      // Forward/backward hip & realistic backward-only knee flexion
      this.leadLeg.hip.rotation.x = -0.20 - s1 * 0.68 * amp * (0.4 + 0.6 * fwdRatio) - lift1 * 0.22 * amp;
      this.leadLeg.knee.rotation.x = 0.36 + lift1 * 0.95 * amp;

      this.trailLeg.hip.rotation.x = -0.20 - s2 * 0.68 * amp * (0.4 + 0.6 * fwdRatio) - lift2 * 0.22 * amp;
      this.trailLeg.knee.rotation.x = 0.36 + lift2 * 0.95 * amp;

      // Lateral chassé abduction (legs open & push sideways!)
      const chasséOpen = (0.14 + Math.abs(s1) * 0.24 * amp) * latRatio;
      this.leadLeg.hip.rotation.z = -0.08 * s - chasséOpen * s;
      this.trailLeg.hip.rotation.z = 0.08 * s + chasséOpen * s;

      pelvisY += (Math.abs(Math.cos(phase)) - 0.5) * 0.055 * amp - 0.04 * amp;
      forwardLean += localForwardVel * 0.025;
      this.pelvis.rotation.z = localStrafeVel * 0.022;
    } else {
      // Ready stance athletic knee flex + split-step widening
      const wide = 0.10 + splitDrop * 1.1;
      this.leadLeg.hip.rotation.x = -0.24 - splitDrop * 1.6;
      this.leadLeg.knee.rotation.x = 0.46 + splitDrop * 2.8;
      this.leadLeg.ankle.rotation.x = -0.18 - splitDrop * 0.9;
      this.leadLeg.hip.rotation.z = -wide * s;

      this.trailLeg.hip.rotation.x = -0.24 - splitDrop * 1.6;
      this.trailLeg.knee.rotation.x = 0.46 + splitDrop * 2.8;
      this.trailLeg.ankle.rotation.x = -0.18 - splitDrop * 0.9;
      this.trailLeg.hip.rotation.z = wide * s;
    }

    this.pelvis.position.y = pelvisY;
    this.bodyRig.position.y = this.jumpY;
    this.waist.rotation.x = forwardLean;

    // 3. Default Ready & Pre-Shot Anticipation Upper Body Posture
    // Authentic badminton ready stance: elbow relaxed out-front, racket head held proudly up in front of upper chest!
    let spineYaw = -0.14 * s;
    let spinePitch = 0;
    let spineRoll = 0;

    let rShX = -0.50;
    let rShY = 0.24 * s;
    let rShZ = -0.32 * s;
    let rElX = -0.96;
    let rWrX = 0.04;
    let rWrY = 0.22 * s;
    let rWrZ = 0.06 * s;

    let oShX = -0.48;
    let oShY = -0.36 * s;
    let oShZ = 0.28 * s;
    let oElX = -0.92;

    // Blend in live Pre-Shot Rack-Up Anticipation before button press!
    if (this.anticipation > 0.02 && this.swingTimer <= 0) {
      const a = this.anticipation;
      if (this.anticipateBackhand) {
        spineYaw = THREE.MathUtils.lerp(spineYaw, 0.92 * s, a);
        rShX = THREE.MathUtils.lerp(rShX, -0.72, a);
        rShY = THREE.MathUtils.lerp(rShY, 0.85 * s, a);
        rShZ = THREE.MathUtils.lerp(rShZ, -0.45 * s, a);
        rElX = THREE.MathUtils.lerp(rElX, -1.28, a);
        rWrX = THREE.MathUtils.lerp(rWrX, -0.18, a);
        rWrY = THREE.MathUtils.lerp(rWrY, -0.35 * s, a);
      } else if (this.anticipateHigh) {
        // Classic badminton Trophy Pose: side-on turn, non-racket arm pointing up at shuttle, elbow & racket cocked back!
        spineYaw = THREE.MathUtils.lerp(spineYaw, -0.82 * s, a);
        spinePitch = THREE.MathUtils.lerp(0, -0.18, a);
        rShX = THREE.MathUtils.lerp(rShX, -1.78, a);
        rShY = THREE.MathUtils.lerp(rShY, -0.38 * s, a);
        rShZ = THREE.MathUtils.lerp(rShZ, -0.58 * s, a);
        rElX = THREE.MathUtils.lerp(rElX, -1.22, a);
        rWrX = THREE.MathUtils.lerp(rWrX, -0.18, a);
        rWrY = THREE.MathUtils.lerp(rWrY, 0, a);
        oShX = THREE.MathUtils.lerp(oShX, -2.05, a);
        oShY = THREE.MathUtils.lerp(oShY, 0, a);
        oShZ = THREE.MathUtils.lerp(oShZ, 0.35 * s, a);
        oElX = THREE.MathUtils.lerp(oElX, -0.26, a);
      } else {
        // Front/mid court outstretched ready preparation
        rShX = THREE.MathUtils.lerp(rShX, -0.82, a);
        rElX = THREE.MathUtils.lerp(rElX, -0.68, a);
        rWrX = THREE.MathUtils.lerp(rWrX, 0.24, a);
      }
    } else if (speed > 0.35 && this.swingTimer <= 0) {
      // Subtle athletic arm pump while sprinting (keeps racket cleanly out in front)
      const pump = Math.sin(this.runCycle) * 0.20 * Math.min(1, speed / 5);
      rShX += pump;
      oShX -= pump;
    }

    // 4. Airborne Jump-Smash Charge Coil OR Active Biomechanical Stroke Curves
    if (this.isChargingSmash && this.swingTimer <= 0) {
      const c = THREE.MathUtils.clamp(this.chargeRatio, 0, 1);
      const vib = c > 0.74 ? Math.sin(this.idleClock * 55) * 0.035 : 0;

      if (this.chargeStyle === 'BACKHAND') {
        spineYaw = THREE.MathUtils.lerp(0.6 * s, 1.40 * s, Math.min(1, c * 1.4));
        spinePitch = 0.12;
        rShX = -1.15 + vib;
        rShY = 0.92 * s;
        rShZ = -0.55 * s;
        rElX = -1.45;
        rWrX = -0.24;
        rWrY = -0.45 * s;
      } else {
        const isRound = this.chargeStyle === 'ROUND_HEAD';
        spineYaw = THREE.MathUtils.lerp(-0.55 * s, -0.96 * s, Math.min(1, c * 1.35));
        spinePitch = THREE.MathUtils.lerp(-0.15, -0.38, c); // Deep shrimp-arch bow!
        spineRoll = isRound ? -0.40 * s * Math.min(1, c * 1.3) : 0;
        rShX = THREE.MathUtils.lerp(-1.62, -2.12, Math.min(1, c * 1.3)) + vib;
        rShY = -0.42 * s;
        rShZ = isRound ? 0.18 * s : -0.66 * s;
        rElX = -1.42;
        rWrX = -0.22;
        rWrY = 0;
        oShX = -2.18; // Non-racket arm aimed high at the shuttle!
        oShY = 0;
        oShZ = 0.36 * s;
        oElX = -0.22;
      }

      // Update glowing 3D racket charge aura ring
      if (this.chargeAuraRing) {
        this.chargeAuraRing.visible = true;
        const isSweet = c >= 0.76 && c <= 0.95;
        this.chargeAuraMat.color.set(isSweet ? '#fbbf24' : c > 0.95 ? '#ef4444' : '#38bdf8');
        this.chargeAuraMat.opacity = 0.25 + c * 0.65;
        const pulse = 1 + Math.sin(this.idleClock * 28) * 0.12 + (isSweet ? 0.22 : 0);
        this.chargeAuraRing.scale.set(0.85 * pulse, 1.15 * pulse, 1);
      }
    } else if (this.swingTimer > 0) {
      if (this.chargeAuraRing) this.chargeAuraRing.visible = false;
      this.swingTimer = Math.max(0, this.swingTimer - dt);
      const rawP = 1 - this.swingTimer / Math.max(0.001, this.swingDuration);
      const p = THREE.MathUtils.lerp(this.swingStartPhase || 0, 1.0, rawP); // 0 -> 1

      switch (this.swingStyle) {
        case 'JUMP_SMASH':
        case 'FOREHAND_CLEAR': {
          const isSmash = this.swingStyle === 'JUMP_SMASH';
          if (p < 0.30) {
            // Phase 1: Deep side-on Trophy coil + bow-arch chest + elbow high & racket cocked behind shoulder!
            const t = p / 0.30;
            spineYaw = THREE.MathUtils.lerp(-0.32 * s, -0.92 * s, t);
            spinePitch = THREE.MathUtils.lerp(0, isSmash ? -0.36 : -0.22, t);
            rShX = THREE.MathUtils.lerp(-1.1, -2.08, t);
            rShY = THREE.MathUtils.lerp(0.2 * s, -0.42 * s, t);
            rShZ = -0.64 * s;
            rElX = THREE.MathUtils.lerp(-1.05, -1.42, t);
            rWrX = THREE.MathUtils.lerp(0.1, -0.22, t);
            rWrY = 0;
            oShX = THREE.MathUtils.lerp(-1.1, -2.18, t); // Balance hand pointing high at shuttle!
            oShY = 0;
            oElX = -0.24;
          } else if (p < 0.62) {
            // Phase 2: Explosive hip-chest rotation -> high-point arm extension -> forearm pronation & wrist snap!
            const t = (p - 0.30) / 0.32;
            spineYaw = THREE.MathUtils.lerp(-0.92 * s, 0.45 * s, t);
            spinePitch = THREE.MathUtils.lerp(isSmash ? -0.36 : -0.22, isSmash ? 0.28 : 0.14, t);
            rShX = THREE.MathUtils.lerp(-2.08, -1.42, t);
            rShY = THREE.MathUtils.lerp(-0.42 * s, 0.08 * s, t);
            rShZ = THREE.MathUtils.lerp(-0.64 * s, -0.20 * s, t);
            rElX = THREE.MathUtils.lerp(-1.42, -0.12, t); // Full high-point extension!
            rWrX = THREE.MathUtils.lerp(-0.22, 0.52, t);  // Explosive wrist snap forward!
            rWrY = THREE.MathUtils.lerp(0, 0.68 * s, t);  // Pronation turns string bed square to net!
            oShX = THREE.MathUtils.lerp(-2.18, -0.42, t);
            oShY = -0.25 * s * t;
            oElX = THREE.MathUtils.lerp(-0.24, -1.05, t);
          } else {
            // Phase 3: Clean cross-body follow-through in front of opposite hip (zero torso clipping!)
            const t = (p - 0.62) / 0.38;
            spineYaw = THREE.MathUtils.lerp(0.45 * s, 0.36 * s, t);
            spinePitch = THREE.MathUtils.lerp(isSmash ? 0.28 : 0.14, 0.14, t);
            rShX = THREE.MathUtils.lerp(-1.42, -0.55, t);
            rShY = THREE.MathUtils.lerp(0.08 * s, 0.58 * s, t);
            rShZ = THREE.MathUtils.lerp(-0.20 * s, -0.12 * s, t);
            rElX = THREE.MathUtils.lerp(-0.12, -0.68, t);
            rWrX = THREE.MathUtils.lerp(0.52, 0.28, t);
            rWrY = THREE.MathUtils.lerp(0.68 * s, 0.35 * s, t);
          }
          break;
        }

        case 'ROUND_HEAD_SMASH': {
          // Signature Around-the-Head Overhead Attack!
          if (p < 0.30) {
            const t = p / 0.30;
            spineYaw = THREE.MathUtils.lerp(-0.3 * s, -0.86 * s, t);
            spinePitch = THREE.MathUtils.lerp(0, -0.30, t);
            spineRoll = THREE.MathUtils.lerp(0, -0.40 * s, t);
            rShX = THREE.MathUtils.lerp(-1.2, -2.25, t);
            rShY = -0.35 * s * t;
            rShZ = THREE.MathUtils.lerp(-0.3 * s, 0.22 * s, t);
            rElX = THREE.MathUtils.lerp(-1.0, -1.35, t);
            rWrX = -0.20;
            rWrY = 0;
            oShX = -1.75;
            oShZ = 0.52 * s;
          } else if (p < 0.64) {
            const t = (p - 0.30) / 0.34;
            spineYaw = THREE.MathUtils.lerp(-0.86 * s, 0.52 * s, t);
            spinePitch = THREE.MathUtils.lerp(-0.30, 0.28, t);
            spineRoll = THREE.MathUtils.lerp(-0.40 * s, -0.08 * s, t);
            rShX = THREE.MathUtils.lerp(-2.25, -1.35, t);
            rShY = THREE.MathUtils.lerp(-0.35 * s, 0.10 * s, t);
            rShZ = THREE.MathUtils.lerp(0.22 * s, -0.20 * s, t);
            rElX = THREE.MathUtils.lerp(-1.35, -0.14, t);
            rWrX = THREE.MathUtils.lerp(-0.20, 0.58, t);
            rWrY = THREE.MathUtils.lerp(0, 0.68 * s, t);
            oShX = THREE.MathUtils.lerp(-1.75, -0.38, t);
          } else {
            const t = (p - 0.64) / 0.36;
            spineYaw = THREE.MathUtils.lerp(0.52 * s, 0.25 * s, t);
            rShX = THREE.MathUtils.lerp(-1.35, -0.52, t);
            rShY = THREE.MathUtils.lerp(0.10 * s, 0.52 * s, t);
            rElX = THREE.MathUtils.lerp(-0.14, -0.72, t);
            rWrX = THREE.MathUtils.lerp(0.58, 0.24, t);
            rWrY = 0.42 * s;
          }
          break;
        }

        case 'STICK_SMASH': {
          // Compact, lightning-fast forearm & wrist whip!
          if (p < 0.26) {
            const t = p / 0.26;
            spineYaw = -0.58 * s * t;
            rShX = THREE.MathUtils.lerp(-0.85, -2.05, t);
            rShY = -0.25 * s * t;
            rShZ = -0.42 * s;
            rElX = THREE.MathUtils.lerp(-0.95, -1.22, t);
            rWrX = -0.16;
            oShX = -1.65;
          } else {
            const t = (p - 0.26) / 0.74;
            spineYaw = THREE.MathUtils.lerp(-0.58 * s, 0.26 * s, t);
            rShX = THREE.MathUtils.lerp(-2.05, -0.88, t);
            rShY = 0.25 * s * t;
            rElX = THREE.MathUtils.lerp(-1.22, -0.38, Math.min(1, t * 1.8));
            rWrX = Math.sin(t * Math.PI) * 0.68 + 0.16;
            rWrY = 0.62 * s * Math.min(1, t * 1.6);
          }
          break;
        }

        case 'SLICE_DROP': {
          // Deceptive high preparation, then checked deceleration + angled wrist slice!
          if (p < 0.36) {
            const t = p / 0.36;
            spineYaw = -0.82 * s * t;
            spinePitch = -0.20 * t;
            rShX = THREE.MathUtils.lerp(-1.0, -2.05, t);
            rShY = -0.35 * s * t;
            rShZ = -0.52 * s;
            rElX = -1.35;
            rWrX = -0.18;
            oShX = -2.05;
          } else {
            const t = (p - 0.36) / 0.64;
            spineYaw = THREE.MathUtils.lerp(-0.82 * s, 0.30 * s, t);
            rShX = THREE.MathUtils.lerp(-2.05, -0.75, t);
            rShY = THREE.MathUtils.lerp(-0.35 * s, 0.48 * s, t);
            rElX = THREE.MathUtils.lerp(-1.35, -0.38, t);
            rWrX = THREE.MathUtils.lerp(-0.18, 0.35, t);
            rWrY = 0.32 * s * t;
            rWrZ = 0.45 * s * Math.sin(t * Math.PI);
          }
          break;
        }

        case 'BACKHAND_WHIP':
        case 'BACKHAND_SMASH': {
          // Full back-to-net turn + high elbow lead + explosive thumb-driven supination whip!
          const isBSmash = this.swingStyle === 'BACKHAND_SMASH';
          if (p < 0.34) {
            const t = p / 0.34;
            spineYaw = THREE.MathUtils.lerp(0.4 * s, 1.38 * s, t);
            spinePitch = 0.10 * t;
            rShX = THREE.MathUtils.lerp(-0.65, isBSmash ? -1.25 : -0.95, t);
            rShY = 0.88 * s * t;
            rShZ = -0.45 * s * t;
            rElX = THREE.MathUtils.lerp(-0.98, -1.45, t);
            rWrX = -0.22;
            rWrY = -0.45 * s * t;
          } else if (p < 0.68) {
            const t = (p - 0.34) / 0.34;
            spineYaw = THREE.MathUtils.lerp(1.38 * s, 0.92 * s, t);
            rShX = THREE.MathUtils.lerp(isBSmash ? -1.25 : -0.95, isBSmash ? -1.82 : -1.52, t);
            rShY = THREE.MathUtils.lerp(0.88 * s, -0.18 * s, t);
            rShZ = -0.52 * s * t;
            rElX = THREE.MathUtils.lerp(-1.45, -0.14, t);
            rWrX = THREE.MathUtils.lerp(-0.22, 0.28, t);
            rWrY = THREE.MathUtils.lerp(-0.45 * s, -1.15 * s, t); // Supination turns back of string bed to net!
          } else {
            const t = (p - 0.68) / 0.32;
            spineYaw = THREE.MathUtils.lerp(0.92 * s, 0.12 * s, t);
            rShX = THREE.MathUtils.lerp(-1.52, -0.62, t);
            rShY = THREE.MathUtils.lerp(-0.18 * s, 0.35 * s, t);
            rElX = THREE.MathUtils.lerp(-0.14, -0.88, t);
            rWrX = 0.18;
            rWrY = THREE.MathUtils.lerp(-1.15 * s, 0.10 * s, t);
          }
          break;
        }

        case 'FLAT_DRIVE': {
          // Fast horizontal mid-court forearm whip out in front of shoulder
          const swing = p < 0.25 ? THREE.MathUtils.lerp(0, -1, p / 0.25) : THREE.MathUtils.lerp(-1, 1, (p - 0.25) / 0.75);
          spineYaw = swing * 0.38 * s;
          rShX = -1.05;
          rShZ = -0.52 * s;
          rShY = (0.15 + swing * 0.45) * s;
          rElX = -0.58 + Math.abs(swing) * 0.25;
          rWrX = 0.18 + swing * 0.36;
          rWrY = (0.35 + swing * 0.35) * s;
          break;
        }

        case 'NET_KILL': {
          // Aggressive front-court tap-kill with raised elbow & sharp wrist tap downward!
          const tap = p < 0.25 ? p / 0.25 : 1 - (p - 0.25) / 0.75;
          spinePitch = 0.18 * tap;
          rShX = -1.48 + (p > 0.25 ? 0.48 * ((p - 0.25) / 0.75) : 0);
          rShY = 0.18 * s;
          rShZ = -0.24 * s;
          rElX = -0.42;
          rWrX = p < 0.25 ? -0.10 : 0.72 * Math.sin(((p - 0.25) / 0.75) * Math.PI);
          rWrY = 0.62 * s;
          break;
        }

        case 'NET_LUNGE_FINESSE': {
          // Classic extended-arm net play (Spin Net / Cross Net / Net Push / Smash Block)
          const reach = Math.sin(Math.min(1, p * 1.35) * Math.PI * 0.85);
          spineYaw = -0.28 * s * reach;
          rShX = THREE.MathUtils.lerp(-0.58, -1.18, reach);
          rShY = THREE.MathUtils.lerp(0.42 * s, 0.12 * s, reach);
          rShZ = -0.16 * s;
          rElX = THREE.MathUtils.lerp(-0.88, -0.16, reach); // Extended arm reaching toward shuttle!
          rWrX = THREE.MathUtils.lerp(0.18, 0.42, reach);   // Racket stretches horizontally forward!
          rWrY = THREE.MathUtils.lerp(0.15 * s, -0.42 * s, reach); // Palm-up horizontal net blade!
          rWrZ = 0.36 * s * Math.sin(p * Math.PI);
          // Non-racket balance arm gracefully extended behind like wings!
          oShX = THREE.MathUtils.lerp(-0.48, 0.55, reach);
          oShZ = THREE.MathUtils.lerp(0.28 * s, 0.68 * s, reach);
          oElX = THREE.MathUtils.lerp(-0.88, -0.20, reach);
          break;
        }

        case 'UNDERHAND_LIFT': {
          // Low defensive scoop -> upward sweep to deep baseline
          if (p < 0.28) {
            const t = p / 0.28;
            spineYaw = -0.36 * s * t;
            rShX = THREE.MathUtils.lerp(-0.45, 0.28, t); // Drops racket low beside hip
            rShY = 0.12 * s;
            rShZ = -0.28 * s;
            rElX = -0.35;
            rWrX = 0.42;
            rWrY = 0.48 * s;
          } else {
            const t = (p - 0.28) / 0.72;
            spineYaw = THREE.MathUtils.lerp(-0.36 * s, 0.32 * s, t);
            rShX = THREE.MathUtils.lerp(0.28, -1.48, t); // Sweeps powerfully upward in front!
            rShY = THREE.MathUtils.lerp(0.12 * s, 0.38 * s, t);
            rElX = THREE.MathUtils.lerp(-0.35, -0.82, t);
            rWrX = THREE.MathUtils.lerp(0.42, 0.05, t);
            rWrY = 0.48 * s;
          }
          break;
        }

        case 'SERVE_SHORT_BACKHAND': {
          // Authentic Modern Pro Backhand Short Serve!
          // Racket elbow raised on racket side, racket head inverted downward across waist behind shuttle, crisp thumb flick!
          const push = p < 0.28 ? 0 : Math.sin(((p - 0.28) / 0.72) * Math.PI);
          spinePitch = 0.15;
          spineYaw = 0.06 * s;
          rShX = -0.30 - push * 0.22;
          rShY = (0.90 - push * 0.18) * s;
          rShZ = -0.80 * s;
          rElX = -1.26 + push * 0.36;
          rWrX = -0.14 + push * 0.38;
          rWrY = 2.38 * s;
          rWrZ = 0.14 * s;
          oShX = -0.62 + p * 0.42; // Off-hand releases shuttle & drops cleanly out of the way
          oShY = 0.15 * s;
          oShZ = (0.10 + p * 0.22) * s;
          oElX = -0.44;
          break;
        }

        case 'SERVE_HIGH_FOREHAND':
        default: {
          if (p < 0.30) {
            const t = p / 0.30;
            spineYaw = -0.46 * s * t;
            rShX = THREE.MathUtils.lerp(-0.42, 0.45, t);
            rShZ = -0.32 * s;
            rElX = -0.32;
            rWrX = 0.38;
            rWrY = 0.48 * s;
            oShX = -0.78;
            oShY = 0.12 * s;
            oElX = -0.45;
          } else {
            const t = (p - 0.30) / 0.70;
            spineYaw = THREE.MathUtils.lerp(-0.46 * s, 0.38 * s, t);
            rShX = THREE.MathUtils.lerp(0.45, -1.58, t);
            rShY = 0.42 * s * t;
            rElX = THREE.MathUtils.lerp(-0.32, -0.86, t);
            rWrX = THREE.MathUtils.lerp(0.38, 0.08, t);
            rWrY = 0.52 * s;
            oShX = THREE.MathUtils.lerp(-0.78, -0.35, t);
          }
          break;
        }
      }
    }

    // Apply upper-body joint rotations
    this.chest.rotation.set(spinePitch, spineYaw, spineRoll);
    // Keep head counter-rotated slightly so eyes stay locked toward the court/shuttle!
    this.neck.rotation.set(-spinePitch * 0.45, -spineYaw * 0.55, -spineRoll * 0.4);

    this.racketArm.shoulder.rotation.set(rShX, rShY, rShZ);
    this.racketArm.elbow.rotation.x = rElX;
    this.racketArm.wrist.rotation.set(rWrX, rWrY, rWrZ);

    this.offArm.shoulder.rotation.set(oShX, oShY, oShZ);
    this.offArm.elbow.rotation.x = oElX;

    // Ground shadow scales subtly during jump
    if (this.footShadow) {
      const jf = Math.max(0.45, 1 - this.jumpY * 0.32);
      this.footShadow.scale.setScalar(jf);
      this.footShadow.material.opacity = 0.28 * jf;
    }

    if (this.sweetRing) {
      this.sweetRing.position.set(this.pos.x, 0.016, this.pos.z);
    }
  }

  _updateSwingRibbon(dt) {
    // Age existing ribbon points
    const maxAge = 0.16;
    for (let i = this.ribbonSamples.length - 1; i >= 0; i--) {
      this.ribbonSamples[i].age += dt;
      if (this.ribbonSamples[i].age > maxAge) {
        this.ribbonSamples.splice(i, 1);
      }
    }

    // Sample world-space racket frame tip & T-joint during active swing!
    if (this.swingTimer > 0.04 && this.racketTipMarker && this.racketBaseMarker) {
      this.group.updateMatrixWorld(true);
      const tipPos = new THREE.Vector3();
      const basePos = new THREE.Vector3();
      this.racketTipMarker.getWorldPosition(tipPos);
      this.racketBaseMarker.getWorldPosition(basePos);

      this.ribbonSamples.unshift({ tip: tipPos, base: basePos, age: 0 });
      if (this.ribbonSamples.length > this.maxRibbonSamples) {
        this.ribbonSamples.pop();
      }
    }

    if (this.ribbonSamples.length < 2) {
      this.ribbonMesh.visible = false;
      return;
    }

    this.ribbonMesh.visible = true;
    const count = this.ribbonSamples.length;
    const r = this.ribbonColor.r;
    const g = this.ribbonColor.g;
    const b = this.ribbonColor.b;

    for (let i = 0; i < this.maxRibbonSamples; i++) {
      const sample = this.ribbonSamples[Math.min(i, count - 1)];
      const alpha = i < count ? Math.max(0, 1 - sample.age / maxAge) * (1 - i / count) : 0;

      const idxPos = i * 6;
      this.ribbonPositions[idxPos] = sample.tip.x;
      this.ribbonPositions[idxPos + 1] = sample.tip.y;
      this.ribbonPositions[idxPos + 2] = sample.tip.z;
      this.ribbonPositions[idxPos + 3] = sample.base.x;
      this.ribbonPositions[idxPos + 4] = sample.base.y;
      this.ribbonPositions[idxPos + 5] = sample.base.z;

      const idxCol = i * 8;
      // Outer tip edge glows bright, inner T-joint edge fades softly
      this.ribbonColors[idxCol] = Math.min(1, r + 0.25);
      this.ribbonColors[idxCol + 1] = Math.min(1, g + 0.25);
      this.ribbonColors[idxCol + 2] = Math.min(1, b + 0.25);
      this.ribbonColors[idxCol + 3] = alpha * 0.78;

      this.ribbonColors[idxCol + 4] = r;
      this.ribbonColors[idxCol + 5] = g;
      this.ribbonColors[idxCol + 6] = b;
      this.ribbonColors[idxCol + 7] = alpha * 0.16;
    }

    this.ribbonMesh.geometry.attributes.position.needsUpdate = true;
    this.ribbonMesh.geometry.attributes.color.needsUpdate = true;
  }

  setServeStance(isBackhandReady = true) {
    if (this.swingTimer > 0) return;
    const s = this.handDir;
    if (isBackhandReady) {
      // Authentic BWF Backhand Short-Serve Stance:
      // Off-hand holds shuttle by feathers out at waist; racket elbow raised on racket side with racket head angled down behind shuttle!
      this.chest.rotation.set(0.15, 0.06 * s, 0);
      this.neck.rotation.set(-0.06, -0.04 * s, 0);
      this.racketArm.shoulder.rotation.set(-0.30, 0.74 * s, -0.82 * s);
      this.racketArm.elbow.rotation.x = -1.24;
      this.racketArm.wrist.rotation.set(-0.18, 2.32 * s, 0.14 * s);
      this.offArm.shoulder.rotation.set(-0.62, 0.15 * s, 0.10 * s);
      this.offArm.elbow.rotation.x = -0.44;
    } else {
      // Classic Forehand High-Serve Stance: side-on weight shift, shuttle held out front, racket cocked back-low
      this.chest.rotation.set(0.08, -0.38 * s, 0);
      this.racketArm.shoulder.rotation.set(0.22, -0.12 * s, -0.30 * s);
      this.racketArm.elbow.rotation.x = -0.42;
      this.racketArm.wrist.rotation.set(0.32, 0.45 * s, 0);
      this.offArm.shoulder.rotation.set(-0.74, 0.12 * s, 0.12 * s);
      this.offArm.elbow.rotation.x = -0.42;
    }
  }

  setSweetRingHighlight(state) {
    if (!this.sweetRing) return;
    if (state === 'perfect') {
      this.sweetRing.material.color.set('#ff9f1c');
      this.sweetRing.material.opacity = 0.85;
      this.sweetRing.scale.setScalar(1.04);
    } else if (state === 'good') {
      this.sweetRing.material.color.set('#38bdf8');
      this.sweetRing.material.opacity = 0.55;
      this.sweetRing.scale.setScalar(1.0);
    } else {
      this.sweetRing.material.color.set('#ffffff');
      this.sweetRing.material.opacity = 0.18;
      this.sweetRing.scale.setScalar(0.96);
    }
  }
}

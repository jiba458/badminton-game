import * as THREE from 'three';
import { PHYSICS, COURT, SHOT_TYPES } from './constants.js';

export class Shuttlecock {
  constructor(scene) {
    this.scene = scene;
    this.pos = new THREE.Vector3(0, 1.2, 2.5);
    this.vel = new THREE.Vector3(0, 0, 0);
    this.inFlight = false;
    this.lastHitter = null; // 'player' | 'ai'
    this.shotType = SHOT_TYPES.CLEAR;
    this.dragMul = 1.0;

    // Spin & net-tumble state for authentic shuttlecock aerodynamics visuals
    this.spinAngle = 0;
    this.spinSpeed = 18;
    this.tumbleTimer = 0;
    this.tumbleAngle = 0;

    this.group = new THREE.Group();
    this.innerMesh = this._buildMesh();
    this.group.add(this.innerMesh);
    scene.add(this.group);

    // Ground shadow directly beneath shuttle
    this.shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.16, 24),
      new THREE.MeshBasicMaterial({ color: '#0b2239', transparent: true, opacity: 0.34, depthWrite: false })
    );
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.position.y = 0.012;
    scene.add(this.shadow);

    // Predicted landing marker
    this.landingMarker = new THREE.Group();
    const outerRing = new THREE.Mesh(
      new THREE.RingGeometry(0.23, 0.31, 32),
      new THREE.MeshBasicMaterial({
        color: '#ffd166',
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    outerRing.rotation.x = -Math.PI / 2;
    const innerDot = new THREE.Mesh(
      new THREE.CircleGeometry(0.075, 16),
      new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.82, depthWrite: false })
    );
    innerDot.rotation.x = -Math.PI / 2;
    this.landingMarker.add(outerRing, innerDot);
    this.landingMarker.position.y = 0.018;
    this.landingMarker.visible = false;
    scene.add(this.landingMarker);
    this.landingOuterMat = outerRing.material;

    // Motion Trail
    this.trailCount = 28;
    this.trailPoints = [];
    this.trailMeshes = [];
    const trailGeo = new THREE.SphereGeometry(0.035, 8, 8);
    for (let i = 0; i < this.trailCount; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: '#ffffff',
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const m = new THREE.Mesh(trailGeo, mat);
      m.visible = false;
      scene.add(m);
      this.trailMeshes.push(m);
    }

    this.predictedLanding = new THREE.Vector3(0, 0, 0);
    this.predictedFlightTime = 0;
  }

  _buildMesh() {
    const g = new THREE.Group();
    // Shuttle local axis: -Z is cork nose (direction of flight), +Z is 16-feather crown
    const corkMat = new THREE.MeshStandardMaterial({ color: '#fcfcfc', roughness: 0.32 });
    const bandMat = new THREE.MeshStandardMaterial({ color: '#e11d48', roughness: 0.38 });
    const stemMat = new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.42 });
    const vaneMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.45,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.94,
    });
    const threadMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.5 });

    // Hemispherical leather-wrapped cork nose + cylindrical cork base
    const corkNose = new THREE.Mesh(new THREE.SphereGeometry(0.034, 18, 14), corkMat);
    corkNose.scale.set(1, 1, 1.12);
    corkNose.position.z = -0.024;
    corkNose.castShadow = true;
    g.add(corkNose);

    const corkBase = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.022, 18), corkMat);
    corkBase.rotation.x = Math.PI / 2;
    corkBase.position.z = -0.008;
    g.add(corkBase);

    // Classic tournament trim ribbon around cork
    const trimBand = new THREE.Mesh(new THREE.CylinderGeometry(0.0348, 0.0348, 0.011, 18), bandMat);
    trimBand.rotation.x = Math.PI / 2;
    trimBand.position.z = -0.004;
    g.add(trimBand);

    // Two binding thread rings holding the 16 feather shafts
    const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.046, 0.0032, 6, 24), threadMat);
    ring1.position.z = 0.038;
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.060, 0.003, 6, 24), threadMat);
    ring2.position.z = 0.072;
    g.add(ring1, ring2);

    // 16 authentic overlapping goose feathers!
    const stemGeo = new THREE.CylinderGeometry(0.0022, 0.0032, 0.155, 5);
    const vaneShape = new THREE.Shape();
    vaneShape.moveTo(-0.006, 0.0);
    vaneShape.lineTo(0.007, 0.0);
    vaneShape.lineTo(0.018, 0.095);
    vaneShape.quadraticCurveTo(0.002, 0.112, -0.014, 0.095);
    vaneShape.closePath();
    const vaneGeo = new THREE.ShapeGeometry(vaneShape);

    const flareAngle = 0.34; // Cone flare angle
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const featherHolder = new THREE.Group();
      featherHolder.rotation.z = a;

      const featherPitch = new THREE.Group();
      featherPitch.position.set(0.031, 0, 0.002);
      // Tilt outward to form skirt cone, plus slight aerodynamic overlap twist
      featherPitch.rotation.y = flareAngle;
      featherPitch.rotation.x = 0.08;

      const stem = new THREE.Mesh(stemGeo, stemMat);
      stem.rotation.x = Math.PI / 2;
      stem.position.z = 0.076;
      featherPitch.add(stem);

      const vane = new THREE.Mesh(vaneGeo, vaneMat);
      vane.rotation.x = Math.PI / 2;
      vane.rotation.y = Math.PI / 2 + 0.22; // Shingled overlap of badminton feathers
      vane.position.z = 0.048;
      vane.castShadow = true;
      featherPitch.add(vane);

      featherHolder.add(featherPitch);
      g.add(featherHolder);
    }

    // Scale 1.48x for crisp broadcast camera readability while keeping realistic proportions
    g.scale.setScalar(1.48);
    return g;
  }

  launch(pos, vel, hitter, shotType = SHOT_TYPES.CLEAR, trailColor = '#ffffff', opts = {}) {
    this.pos.copy(pos);
    this.vel.copy(vel);
    this.inFlight = true;
    this.lastHitter = hitter;
    this.shotType = shotType;
    this.dragMul = opts.dragMul ?? 1.0;
    this.isMaxSmash = Boolean(opts.isMaxSmash);
    this.unreturnableSmash = false;
    this.unreturnableKmh = 0;
    this.trailColor = new THREE.Color(trailColor);
    this.trailPoints.length = 0;

    // Spin & net-tumble dynamics per technique
    const isTumbleShot =
      shotType === SHOT_TYPES.SPIN_NET ||
      shotType === SHOT_TYPES.CROSS_NET ||
      (shotType === SHOT_TYPES.SMASH_BLOCK && opts.tightTumble);

    if (isTumbleShot) {
      this.tumbleTimer = 0.52;
      this.tumbleAngle = 0;
      this.spinSpeed = 14;
    } else if (shotType === SHOT_TYPES.SLICE_DROP || shotType === SHOT_TYPES.BACKHAND_DROP) {
      this.tumbleTimer = 0.14;
      this.spinSpeed = 34; // Fast side-sliced axial spin
    } else {
      this.tumbleTimer = 0.07; // Brief turnover snap right off the string bed
      this.spinSpeed = 24 + vel.length() * 0.65;
    }

    this.updatePrediction();
  }

  placeForServe(pos, isBackhandServe = false) {
    this.pos.copy(pos);
    this.vel.set(0, 0, 0);
    this.inFlight = false;
    this.tumbleTimer = 0;
    this.trailPoints.length = 0;
    this.landingMarker.visible = false;
    for (const m of this.trailMeshes) m.visible = false;
    this.group.position.copy(this.pos);
    // On backhand short serve, player holds shuttle by feather tip with cork pointing down-toward racket
    this.group.rotation.set(isBackhandServe ? -Math.PI * 0.42 : Math.PI * 0.35, 0, 0);
    this.innerMesh.rotation.set(0, 0, 0);
    this.shadow.position.set(this.pos.x, 0.012, this.pos.z);
  }

  updatePrediction() {
    let x = this.pos.x;
    let y = this.pos.y;
    let z = this.pos.z;
    let vx = this.vel.x;
    let vy = this.vel.y;
    let vz = this.vel.z;
    const dt = 0.015;
    const k = PHYSICS.DRAG_K * this.dragMul;
    let t = 0;

    while (y > 0.05 && t < 4.5) {
      const spd = Math.hypot(vx, vy, vz);
      const drag = k * spd;
      vx += -drag * vx * dt;
      vy += (-PHYSICS.GRAVITY - drag * vy) * dt;
      vz += -drag * vz * dt;
      x += vx * dt;
      y += vy * dt;
      z += vz * dt;
      t += dt;
    }

    this.predictedLanding.set(x, 0.018, z);
    this.predictedFlightTime = t;

    const inSingles =
      Math.abs(x) <= COURT.HALF_SINGLES + 0.04 &&
      Math.abs(z) <= COURT.HALF_LENGTH + 0.04;

    this.landingMarker.position.set(x, 0.018, z);
    this.landingOuterMat.color.set(inSingles ? '#ffd166' : '#ff5b5b');
    this.landingMarker.visible = this.inFlight && z > -0.2;
  }

  step(dt, callbacks) {
    if (!this.inFlight) return;

    const prevZ = this.pos.z;
    const spd = this.vel.length();
    const drag = PHYSICS.DRAG_K * this.dragMul * spd;

    this.vel.x += -drag * this.vel.x * dt;
    this.vel.y += (-PHYSICS.GRAVITY - drag * this.vel.y) * dt;
    this.vel.z += -drag * this.vel.z * dt;

    this.pos.addScaledVector(this.vel, dt);

    // Net collision & realistic net-cord roll check (Z = 0 plane)
    if ((prevZ > 0 && this.pos.z <= 0) || (prevZ < 0 && this.pos.z >= 0)) {
      const frac = Math.abs(prevZ) / (Math.abs(prevZ) + Math.abs(this.pos.z) + 1e-6);
      const crossY = this.pos.y - this.vel.y * dt * (1 - frac);
      const crossX = this.pos.x - this.vel.x * dt * (1 - frac);

      if (Math.abs(crossX) <= COURT.HALF_DOUBLES + 0.08) {
        if (crossY < COURT.NET_HEIGHT_CENTER - 0.032) {
          // Blocked by net mesh
          this.pos.z = Math.sign(prevZ) * 0.05;
          this.vel.z *= -0.18;
          this.vel.x *= 0.35;
          this.vel.y = Math.min(this.vel.y * 0.25, -0.4);
          this.tumbleTimer = 0.45;
          callbacks?.onNetHit?.(true);
          this.updatePrediction();
        } else if (crossY < COURT.NET_HEIGHT_CENTER + 0.068) {
          // Net-cord clip! Shuttle tumbles over the white tape!
          this.vel.multiplyScalar(0.52);
          this.vel.y = Math.max(this.vel.y, 1.25);
          this.tumbleTimer = 0.55;
          callbacks?.onNetHit?.(false);
          this.updatePrediction();
        }
      }
    }

    if (this.pos.y <= 0.04) {
      this.pos.y = 0.04;
      this.inFlight = false;
      this.landingMarker.visible = false;
      callbacks?.onFloorHit?.(this.pos.clone());
    }
  }

  updateVisuals(dt, time) {
    this.group.position.copy(this.pos);

    if (this.inFlight && this.vel.lengthSq() > 0.05) {
      const lookTarget = this.pos.clone().sub(this.vel);
      this.group.lookAt(lookTarget);

      // Aerodynamic axial spin + net-play end-over-end tumble
      this.spinAngle += this.spinSpeed * dt;
      if (this.tumbleTimer > 0) {
        this.tumbleTimer = Math.max(0, this.tumbleTimer - dt);
        this.tumbleAngle += dt * 19;
        const wobble = Math.sin(this.tumbleAngle) * Math.min(1.65, this.tumbleTimer * 3.8);
        this.innerMesh.rotation.set(wobble, 0, this.spinAngle);
      } else {
        this.innerMesh.rotation.set(0, 0, this.spinAngle);
      }
    }

    // Ground shadow scales with height
    this.shadow.position.set(this.pos.x, 0.012, this.pos.z);
    const heightFactor = Math.max(0.26, 1 - this.pos.y / 9.5);
    this.shadow.scale.setScalar(heightFactor);
    this.shadow.material.opacity = 0.36 * heightFactor;

    if (this.landingMarker.visible) {
      const pulse = 1 + Math.sin(time * 9) * 0.09;
      this.landingMarker.scale.setScalar(pulse);
    }

    // Trail VFX tailored by shot intensity
    if (this.inFlight) {
      this.trailPoints.unshift(this.pos.clone());
      if (this.trailPoints.length > this.trailCount) {
        this.trailPoints.pop();
      }
      const isHeavyAttack =
        this.shotType === SHOT_TYPES.SMASH ||
        this.shotType === SHOT_TYPES.ROUND_HEAD_SMASH ||
        this.shotType === SHOT_TYPES.BACKHAND_SMASH ||
        this.shotType === SHOT_TYPES.NET_KILL;
      const isMediumAttack =
        this.shotType === SHOT_TYPES.STICK_SMASH ||
        this.shotType === SHOT_TYPES.DRIVE ||
        this.shotType === SHOT_TYPES.FAST_CLEAR ||
        this.shotType === SHOT_TYPES.NET_PUSH;

      const baseScale = this.isMaxSmash ? 2.05 : isHeavyAttack ? 1.58 : isMediumAttack ? 1.18 : 0.86;
      const baseAlpha = this.isMaxSmash ? 0.86 : isHeavyAttack ? 0.68 : isMediumAttack ? 0.45 : 0.28;

      for (let i = 0; i < this.trailMeshes.length; i++) {
        const m = this.trailMeshes[i];
        if (i < this.trailPoints.length) {
          const t = 1 - i / this.trailPoints.length;
          m.visible = true;
          m.position.copy(this.trailPoints[i]);
          m.scale.setScalar(baseScale * t);
          m.material.color.copy(this.trailColor || new THREE.Color('#ffffff'));
          m.material.opacity = baseAlpha * t * t;
        } else {
          m.visible = false;
        }
      }
    } else {
      for (const m of this.trailMeshes) {
        if (m.visible) {
          m.material.opacity *= Math.max(0, 1 - dt * 10);
          if (m.material.opacity < 0.02) m.visible = false;
        }
      }
    }
  }
}

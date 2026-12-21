import * as THREE from 'three';
import { PHYSICS, COURT, SHOT_TYPES, SMASH_CHARGE } from './constants.js';

/**
 * Simulate 2D shuttlecock flight (horizontal distance r, height y) under quadratic drag.
 */
function simulate2D(startY, speed, angleRad, distToNet, dragMul = 1.0) {
  let r = 0;
  let y = startY;
  let vr = speed * Math.cos(angleRad);
  let vy = speed * Math.sin(angleRad);
  const dt = 0.015;
  const k = PHYSICS.DRAG_K * dragMul;
  let netY = -1;
  let maxY = startY;
  let t = 0;

  while (y > 0.05 && t < 4.5) {
    const prevR = r;
    const prevY = y;
    const spd = Math.hypot(vr, vy);
    const drag = k * spd;
    vr += -drag * vr * dt;
    vy += (-PHYSICS.GRAVITY - drag * vy) * dt;
    r += vr * dt;
    y += vy * dt;
    t += dt;
    if (y > maxY) maxY = y;

    if (netY < 0 && prevR < distToNet && r >= distToNet) {
      const frac = (distToNet - prevR) / (r - prevR + 1e-6);
      netY = prevY + (y - prevY) * frac;
    }
  }
  return { range: r, netY, maxY, flightTime: t };
}

/**
 * Dedicated Charged Jump-Smash Solver:
 * Charge level (0..1) directly controls launch speed (from ~215 km/h light smash up to ~425 km/h MAX thunderbolt!),
 * solving for the exact downward laser angle that clears the net and stays in-bounds!
 */
function solveChargedSmash(startPos, dirX, dirZ, horizDist, distToNet, shotType, quality, bonuses, chargeInfo) {
  const charge = chargeInfo.ratio ?? 0.5;
  const isMaxSweet = charge >= SMASH_CHARGE.SWEET_MIN && charge <= SMASH_CHARGE.SWEET_MAX;
  const isOvercharged = charge > SMASH_CHARGE.OVERCHARGE;

  const smashMul =
    shotType === SHOT_TYPES.BACKHAND_SMASH
      ? Math.min(1.05, 0.92 * (bonuses.backhandPower ?? 1.0))
      : bonuses.smashSpeedMul ?? 1.0;

  // Map charge (0..1) -> real physical launch speed (m/s)
  // 31 m/s (~214 km/h) at 0% -> 51 m/s (~352 km/h) at 75% -> 57-62 m/s (395-430 km/h!) in Golden MAX Zone!
  let desiredSpeed = THREE.MathUtils.lerp(30.5, 53.5, Math.min(1, charge));
  if (isMaxSweet) {
    desiredSpeed += 5.8; // Explosive MAX Overdrive surge!
  } else if (isOvercharged) {
    desiredSpeed *= 0.82; // Held too long past apex -> loses snap
  }
  desiredSpeed *= smashMul * (0.90 + quality * 0.12);

  // Lower drag on high-charge laser smashes so the shuttle visibly streaks across the court
  const dragMul = isMaxSweet ? 0.86 : THREE.MathUtils.lerp(0.97, 0.89, charge);
  const minNetY = COURT.NET_HEIGHT_CENTER + (isOvercharged ? 0.02 : 0.058);

  // Maximum horizontal distance before hitting opponent's back baseline (keep good smashes IN-BOUNDS!)
  const distToBaseline = (COURT.HALF_LENGTH - 0.22 + Math.abs(startPos.z)) / (Math.abs(dirZ) + 1e-4);
  const clampedTargetDist = Math.min(horizDist, distToBaseline);

  // Binary search elevation angle [-26 deg, +14 deg] for desiredSpeed to hit clampedTargetDist
  let loDeg = -26.0;
  let hiDeg = 14.0;
  for (let iter = 0; iter < 18; iter++) {
    const midDeg = (loDeg + hiDeg) * 0.5;
    const sim = simulate2D(startPos.y, desiredSpeed, THREE.MathUtils.degToRad(midDeg), distToNet, dragMul);
    if (sim.range < clampedTargetDist) {
      loDeg = midDeg;
    } else {
      hiDeg = midDeg;
    }
  }

  let bestDeg = (loDeg + hiDeg) * 0.5;
  let check = simulate2D(startPos.y, desiredSpeed, THREE.MathUtils.degToRad(bestDeg), distToNet, dragMul);

  // Ensure net clearance when not overcharged (if struck from deep/mid height, raise angle just enough to clear tape)
  if (!isOvercharged && check.netY < minNetY) {
    for (let step = 0; step < 12; step++) {
      bestDeg += 1.4;
      check = simulate2D(startPos.y, desiredSpeed, THREE.MathUtils.degToRad(bestDeg), distToNet, dragMul);
      if (check.netY >= minNetY) break;
    }
    // If raising angle to clear the net makes desiredSpeed overshoot the baseline, trim speed just enough to pin the baseline!
    if (check.range > distToBaseline) {
      let sLo = 26.0;
      let sHi = desiredSpeed;
      const fixedRad = THREE.MathUtils.degToRad(bestDeg);
      for (let it = 0; it < 14; it++) {
        const sMid = (sLo + sHi) * 0.5;
        const sim2 = simulate2D(startPos.y, sMid, fixedRad, distToNet, dragMul);
        if (sim2.range > distToBaseline) {
          sHi = sMid;
        } else {
          sLo = sMid;
        }
      }
      desiredSpeed = (sLo + sHi) * 0.5;
    }
  }

  const rad = THREE.MathUtils.degToRad(bestDeg);
  const vh = desiredSpeed * Math.cos(rad);
  const vy = desiredSpeed * Math.sin(rad);

  return {
    velocity: new THREE.Vector3(dirX * vh, vy, dirZ * vh),
    launchSpeedMps: desiredSpeed,
    dragMul,
    isMaxSweet,
    isOvercharged,
  };
}

/**
 * Solves exact 3D launch velocity for 19 distinct authentic badminton shot types,
 * factoring in player legend bonuses and optional Jump-Smash Charge power.
 */
export function solveShotVelocity(
  startPos,
  targetX,
  targetZ,
  shotType,
  quality = 1.0,
  bonuses = {},
  chargeInfo = null
) {
  const dx = targetX - startPos.x;
  const dz = targetZ - startPos.z;
  const horizDist = Math.max(0.65, Math.hypot(dx, dz));
  const dirX = dx / horizDist;
  const dirZ = dz / horizDist;
  const distToNet = Math.abs(startPos.z) / (Math.abs(dirZ) + 1e-5);

  const isChargedSmashType =
    shotType === SHOT_TYPES.SMASH ||
    shotType === SHOT_TYPES.ROUND_HEAD_SMASH ||
    shotType === SHOT_TYPES.BACKHAND_SMASH;

  if (chargeInfo && isChargedSmashType) {
    return solveChargedSmash(
      startPos,
      dirX,
      dirZ,
      horizDist,
      distToNet,
      shotType,
      quality,
      bonuses,
      chargeInfo
    );
  }

  const netTight = bonuses.netTightness ?? 1.0;
  const steepBonus = bonuses.smashSteepBonus ?? 1.0;

  let angleDeg = 34;
  let minNetClearance = COURT.NET_HEIGHT_CENTER + 0.16;
  let dragMul = 1.0;

  switch (shotType) {
    case SHOT_TYPES.SMASH:
    case SHOT_TYPES.ROUND_HEAD_SMASH: {
      const highBonus = Math.max(0, startPos.y - 2.1) * 7.5;
      angleDeg = -8.5 - highBonus - steepBonus;
      angleDeg = Math.max(-23, Math.min(2, angleDeg));
      minNetClearance = COURT.NET_HEIGHT_CENTER + 0.065;
      dragMul = 0.94;
      break;
    }

    case SHOT_TYPES.STICK_SMASH: {
      const highBonus = Math.max(0, startPos.y - 1.95) * 6.0;
      angleDeg = -6.0 - highBonus - steepBonus * 0.6;
      angleDeg = Math.max(-18, Math.min(4, angleDeg));
      minNetClearance = COURT.NET_HEIGHT_CENTER + 0.07;
      dragMul = 0.96;
      break;
    }

    case SHOT_TYPES.BACKHAND_SMASH: {
      const highBonus = Math.max(0, startPos.y - 1.95) * 5.5;
      angleDeg = -5.5 - highBonus;
      angleDeg = Math.max(-15, Math.min(5, angleDeg));
      minNetClearance = COURT.NET_HEIGHT_CENTER + 0.08;
      dragMul = 0.96;
      break;
    }

    case SHOT_TYPES.NET_KILL: {
      angleDeg = startPos.y > 1.72 ? -18 - (startPos.y - 1.72) * 14 : -5;
      angleDeg = Math.max(-34, Math.min(3, angleDeg));
      minNetClearance = COURT.NET_HEIGHT_CENTER + 0.05;
      dragMul = 0.92;
      break;
    }

    case SHOT_TYPES.DRIVE: {
      angleDeg = startPos.y > 1.65 ? 3.5 : 10.5;
      minNetClearance = COURT.NET_HEIGHT_CENTER + 0.085;
      dragMul = 0.97;
      break;
    }

    case SHOT_TYPES.NET_PUSH: {
      angleDeg = startPos.y > 1.48 ? 11 : 19;
      minNetClearance = COURT.NET_HEIGHT_CENTER + 0.14;
      dragMul = 0.98;
      break;
    }

    case SHOT_TYPES.FAST_CLEAR: {
      angleDeg = 27;
      minNetClearance = COURT.NET_HEIGHT_CENTER + 0.68;
      dragMul = 0.98;
      break;
    }

    case SHOT_TYPES.SLICE_DROP:
    case SHOT_TYPES.BACKHAND_DROP: {
      angleDeg = startPos.y > 1.95 ? 4.5 : 16;
      minNetClearance = COURT.NET_HEIGHT_CENTER + 0.085 * netTight;
      dragMul = 1.15;
      break;
    }

    case SHOT_TYPES.SOFT_DROP: {
      angleDeg = startPos.y > 1.9 ? 11 : 24;
      minNetClearance = COURT.NET_HEIGHT_CENTER + 0.075 * netTight;
      dragMul = 1.10;
      break;
    }

    case SHOT_TYPES.SPIN_NET: {
      const margin = Math.max(0.032, 0.068 * netTight * (1.15 - quality * 0.2));
      angleDeg = startPos.y < 1.25 ? 38 : 24;
      minNetClearance = COURT.NET_HEIGHT_CENTER + margin;
      dragMul = 1.22;
      break;
    }

    case SHOT_TYPES.CROSS_NET: {
      const margin = Math.max(0.045, 0.085 * netTight);
      angleDeg = startPos.y < 1.3 ? 33 : 21;
      minNetClearance = COURT.NET_HEIGHT_CENTER + margin;
      dragMul = 1.16;
      break;
    }

    case SHOT_TYPES.SMASH_BLOCK: {
      const blockBonus = bonuses.blockQuality ?? 1.0;
      const margin = Math.max(0.045, (0.11 / blockBonus) * (1.2 - quality * 0.25));
      angleDeg = startPos.y < 1.0 ? 34 : 23;
      minNetClearance = COURT.NET_HEIGHT_CENTER + margin;
      dragMul = 1.14;
      break;
    }

    case SHOT_TYPES.LIFT: {
      angleDeg = 51;
      minNetClearance = COURT.NET_HEIGHT_CENTER + 1.35;
      dragMul = 1.0;
      break;
    }

    case SHOT_TYPES.BACKHAND_CLEAR: {
      angleDeg = 42;
      minNetClearance = COURT.NET_HEIGHT_CENTER + 0.95;
      dragMul = 1.02;
      break;
    }

    case SHOT_TYPES.SERVE_HIGH: {
      angleDeg = 54;
      minNetClearance = COURT.NET_HEIGHT_CENTER + 1.55;
      dragMul = 1.0;
      break;
    }

    case SHOT_TYPES.SERVE_SHORT: {
      angleDeg = 19;
      minNetClearance = COURT.NET_HEIGHT_CENTER + 0.065 * netTight;
      dragMul = 1.08;
      break;
    }

    case SHOT_TYPES.CLEAR:
    default: {
      angleDeg = 42;
      minNetClearance = COURT.NET_HEIGHT_CENTER + 1.15;
      dragMul = 1.0;
      break;
    }
  }

  if (quality < 0.62) {
    const popPenalty = (0.62 - quality) * 0.42;
    minNetClearance += popPenalty;
    if (angleDeg < 18) angleDeg += 8;
  }

  let bestSpeed = 20;
  let bestAngleRad = THREE.MathUtils.degToRad(angleDeg);

  for (let attempt = 0; attempt < 8; attempt++) {
    const angleRad = THREE.MathUtils.degToRad(angleDeg);
    let lo = 3.2;
    let hi = 78.0;

    for (let iter = 0; iter < 16; iter++) {
      const mid = (lo + hi) * 0.5;
      const sim = simulate2D(startPos.y, mid, angleRad, distToNet, dragMul);
      if (sim.range < horizDist) {
        lo = mid;
      } else {
        hi = mid;
      }
    }

    bestSpeed = (lo + hi) * 0.5;
    bestAngleRad = angleRad;
    const check = simulate2D(startPos.y, bestSpeed, angleRad, distToNet, dragMul);

    if (check.netY >= minNetClearance || attempt === 7) {
      break;
    }
    angleDeg += angleDeg < 5 ? 3.2 : 4.8;
  }

  let speedFactor = 1.0;
  if (shotType === SHOT_TYPES.SMASH || shotType === SHOT_TYPES.ROUND_HEAD_SMASH) {
    speedFactor = (quality > 0.85 ? 1.025 : 0.98) * (bonuses.smashSpeedMul ?? 1.0);
    if (speedFactor > 1.02) {
      bestAngleRad -= THREE.MathUtils.degToRad((speedFactor - 1.0) * 14);
    }
  } else if (shotType === SHOT_TYPES.STICK_SMASH) {
    speedFactor = bonuses.stickSmashMul ?? 1.0;
    if (speedFactor > 1.01) {
      bestAngleRad -= THREE.MathUtils.degToRad((speedFactor - 1.0) * 12);
    }
  } else if (shotType === SHOT_TYPES.BACKHAND_SMASH) {
    speedFactor = Math.min(1.06, 0.94 * (bonuses.backhandPower ?? 1.0));
  } else if (quality < 0.58) {
    speedFactor = 0.93;
  }

  const finalSpeed = bestSpeed * speedFactor;
  const vh = finalSpeed * Math.cos(bestAngleRad);
  const vy = finalSpeed * Math.sin(bestAngleRad);

  return {
    velocity: new THREE.Vector3(dirX * vh, vy, dirZ * vh),
    launchSpeedMps: finalSpeed,
    dragMul,
    isMaxSweet: false,
    isOvercharged: false,
  };
}

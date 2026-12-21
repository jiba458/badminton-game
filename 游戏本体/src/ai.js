import * as THREE from 'three';
import { COURT, SHOT_TYPES, SHOT_META, DIFFICULTY_PRESETS } from './constants.js';
import { solveShotVelocity } from './shotSolver.js';

export class BadmintonAI {
  constructor(character, difficulty = 'medium') {
    this.char = character;
    this.setDifficulty(difficulty);
    this.reactionTimer = 0;
    this.wrongFootDir = 0;
    this.isOverwhelmed = false;   // True when player's charged smash is too fast to reach!
    this.forceFramePop = false;   // True when a blistering body-smash overwhelms AI's racket!
    this.desperateDiveDone = false;
    this.targetX = 0;
    this.targetZ = -2.85;
    this.serveDelay = 0;
    this.serveIsShort = true;
  }

  setDifficulty(diffKey) {
    this.diffKey = diffKey;
    this.cfg = DIFFICULTY_PRESETS[diffKey] || DIFFICULTY_PRESETS.medium;
  }

  onPlayerHit(shuttle, extraDeceptionDelay = 0, powerInfo = {}) {
    this.char.triggerSplitStep();
    this.isOverwhelmed = false;
    this.forceFramePop = false;
    this.desperateDiveDone = false;

    const radarKmh = powerInfo.radarKmh || 0;
    const defRating = this.char.legend?.ratings?.defense ?? 92;
    // Legends with 100 Defense (Chen Long) withstand slightly faster smashes (+10 km/h)
    const speedThreshold = (this.cfg.maxReturnableKmh || 336) + (defRating - 92) * 1.25;

    const land = shuttle.predictedLanding;
    const spreadDist = Math.hypot(land.x - this.char.pos.x, land.z - this.char.pos.z);
    const inCourtGuess =
      Math.abs(land.x) <= COURT.HALF_SINGLES + 0.12 &&
      Math.abs(land.z) <= COURT.HALF_LENGTH + 0.12;

    let speedFreeze = 0;

    // SPEED-OVERWHELM MECHANIC: Charged Jump Smash exceeds AI's human reaction limit!
    if (radarKmh >= speedThreshold && inCourtGuess) {
      const excess = radarKmh - speedThreshold;
      // Placed away from AI's body (> 0.72m), OR absolute 375+ km/h laser (> 0.38m away) -> UNRETURNABLE BLOW-PAST!
      if (spreadDist > 0.72 || (excess > 26 && spreadDist > 0.38)) {
        this.isOverwhelmed = true;
        shuttle.unreturnableSmash = true;
        shuttle.unreturnableKmh = radarKmh;
        speedFreeze = 0.18 + Math.min(0.22, excess * 0.004);
      } else if (excess > 12 && Math.random() < 0.62) {
        // Blistering body smash right at AI: AI barely gets frame on it -> weak pop-up!
        this.forceFramePop = true;
      }
    }

    this.reactionTimer = this.cfg.reactionDelay + extraDeceptionDelay + speedFreeze;

    if (extraDeceptionDelay > 0.07 && !this.isOverwhelmed) {
      this.wrongFootDir = land.z > -2.5 ? -1 : 1;
    } else {
      this.wrongFootDir = 0;
    }
  }

  resetForRally() {
    this.reactionTimer = 0;
    this.wrongFootDir = 0;
    this.isOverwhelmed = false;
    this.forceFramePop = false;
    this.desperateDiveDone = false;
    this.targetX = 0;
    this.targetZ = -2.85;
    this.serveIsShort = Math.random() < 0.72;
  }

  update(dt, shuttle, player, gameState, onAIShot, onSqueak) {
    const bonuses = this.char.legend?.bonuses || {};
    const aiMoveSpeed = (bonuses.moveSpeed || 6.9) * this.cfg.speedMul;

    this.char.updateAnticipation(dt, shuttle);

    if (gameState === 'AI_SERVE') {
      this.char.updateMovement(dt, 0, 0, false, aiMoveSpeed, onSqueak);
      this.char.setServeStance(this.serveIsShort);
      this.serveDelay -= dt;
      if (this.serveDelay <= 0) {
        const isShort = this.serveIsShort;
        const shotType = isShort ? SHOT_TYPES.SERVE_SHORT : SHOT_TYPES.SERVE_HIGH;
        const diagSign = this.char.pos.x < 0 ? 1 : -1;
        const tx = diagSign * (0.45 + Math.random() * 1.45);
        const tz = isShort ? COURT.SHORT_SERVICE + 0.32 + Math.random() * 0.45 : COURT.HALF_LENGTH - 0.65;
        const startPos = shuttle.pos.clone();
        const solved = solveShotVelocity(startPos, tx, tz, shotType, 0.92, bonuses);
        this.char.triggerSwing(isShort ? 'SERVE_SHORT_BACKHAND' : 'SERVE_HIGH_FOREHAND', {
          ribbonColor: SHOT_META[shotType].color,
        });
        onAIShot(solved.velocity, shotType, solved.launchSpeedMps, solved.dragMul, false);
      }
      return;
    }

    if (gameState !== 'RALLY') {
      this.char.updateMovement(dt, 0, 0, false, aiMoveSpeed, onSqueak);
      return;
    }

    const comingToAI = shuttle.inFlight && shuttle.lastHitter === 'player';

    if (comingToAI) {
      if (this.reactionTimer > 0) {
        this.reactionTimer -= dt;
        if (this.wrongFootDir !== 0) {
          this.char.updateMovement(dt, 0, this.wrongFootDir * 0.6, false, aiMoveSpeed * 0.45, onSqueak);
          return;
        }
        // Stunned in place while thunderbolt smash streaks across the net!
        this.char.updateMovement(dt, 0, 0, false, aiMoveSpeed, onSqueak);
        return;
      } else {
        this.wrongFootDir = 0;
        const land = shuttle.predictedLanding;
        this.targetX = THREE.MathUtils.clamp(land.x, -COURT.HALF_DOUBLES - 0.5, COURT.HALF_DOUBLES + 0.5);
        this.targetZ = THREE.MathUtils.clamp(land.z, -COURT.HALF_LENGTH - 0.6, -0.62);
      }
    } else {
      const guardX = shuttle.pos.x * 0.18;
      this.targetX = guardX;
      this.targetZ = -2.75;
    }

    const dx = this.targetX - this.char.pos.x;
    const dz = this.targetZ - this.char.pos.z;
    const distToTarget = Math.hypot(dx, dz);
    const shouldSprint = comingToAI && distToTarget > 1.45;

    if (distToTarget > 0.12) {
      this.char.updateMovement(
        dt,
        dx,
        dz,
        shouldSprint,
        this.isOverwhelmed ? aiMoveSpeed * 0.72 : aiMoveSpeed,
        onSqueak
      );
    } else {
      this.char.updateMovement(dt, 0, 0, false, aiMoveSpeed, onSqueak);
    }

    // If overwhelmed by an unreturnable charged smash, perform a late desperate lunge whiff as shuttle streaks past!
    if (comingToAI && this.isOverwhelmed) {
      if (!this.desperateDiveDone && shuttle.pos.z < -0.5 && shuttle.pos.y < 1.35) {
        this.desperateDiveDone = true;
        this.char.triggerSwing('NET_LUNGE_FINESSE', {
          doLunge: true,
          lungeDepth: 1.0,
          ribbonColor: '#94a3b8',
        });
      }
      return; // Shuttle blows right past AI into the floor!
    }

    // Normal reach envelope check
    if (comingToAI && shuttle.pos.z < -0.14) {
      const reachRadius = (bonuses.reachRadius || 1.62) * 0.90;
      const maxReachH = bonuses.maxReachHeight || 3.25;
      const horizDist = Math.hypot(shuttle.pos.x - this.char.pos.x, shuttle.pos.z - this.char.pos.z);
      const isDescending = shuttle.vel.y < 1.9;
      const inHeightWindow = shuttle.pos.y >= 0.24 && shuttle.pos.y <= maxReachH;

      if (horizDist <= reachRadius && inHeightWindow && (isDescending || shuttle.pos.y < 2.25)) {
        this._executeTacticalShot(shuttle, player, horizDist, reachRadius, onAIShot);
      }
    }
  }

  _executeTacticalShot(shuttle, player, horizDist, reachRadius, onAIShot) {
    const pPos = player.pos;
    const sPos = shuttle.pos;
    const bonuses = this.char.legend?.bonuses || {};
    const profile = this.char.legend?.aiProfile || {};
    const jitter = this.cfg.accuracyJitter;
    const aggr = this.cfg.aggressiveness;

    // Forced weak frame pop-up from blistering body smash!
    if (this.forceFramePop) {
      this.forceFramePop = false;
      const tx = THREE.MathUtils.clamp((Math.random() - 0.5) * 2.2, -2.1, 2.1);
      const tz = 1.65 + Math.random() * 1.1; // Short juicy mid-front pop-up for player to kill!
      const solved = solveShotVelocity(sPos, tx, tz, SHOT_TYPES.LIFT, 0.42, bonuses);
      this.char.triggerSwing('NET_LUNGE_FINESSE', {
        doLunge: true,
        lungeDepth: 0.9,
        ribbonColor: '#94a3b8',
      });
      onAIShot(solved.velocity, SHOT_TYPES.LIFT, solved.launchSpeedMps, solved.dragMul, false, true);
      return;
    }

    const stretchRatio = horizDist / reachRadius;
    const lowPenalty = sPos.y < 0.78 ? (0.78 - sPos.y) * 0.55 : 0;
    const aiQuality = THREE.MathUtils.clamp(0.96 - stretchRatio * 0.32 - lowPenalty, 0.42, 0.98);

    const relX = sPos.x - this.char.pos.x;
    const backhandOffset = relX * this.char.handDir;
    const roundHeadLimit = bonuses.roundHeadRange ?? 0.7;

    const awaySign = pPos.x > 0.22 ? -1 : pPos.x < -0.22 ? 1 : Math.random() < 0.5 ? -1 : 1;
    let tx = awaySign * (1.25 + Math.random() * 1.05);
    let tz = 5.4;
    let shotType = SHOT_TYPES.CLEAR;
    let swingAnim = 'FOREHAND_CLEAR';
    let doJump = false;
    let doLunge = stretchRatio > 0.62 || sPos.z > -2.15;
    let isSignature = false;

    const incomingIsSmash =
      shuttle.shotType === SHOT_TYPES.SMASH ||
      shuttle.shotType === SHOT_TYPES.ROUND_HEAD_SMASH ||
      shuttle.shotType === SHOT_TYPES.STICK_SMASH ||
      shuttle.shotType === SHOT_TYPES.BACKHAND_SMASH;

    if (sPos.z > -2.25) {
      if (sPos.y >= 1.56 && sPos.z > -1.85 && Math.random() < aggr) {
        shotType = SHOT_TYPES.NET_KILL;
        swingAnim = 'NET_KILL';
        tz = 1.6 + Math.random() * 1.6;
        doLunge = true;
      } else if (sPos.y >= 1.06 && Math.random() < 0.68) {
        if (pPos.z < 2.35 && Math.random() < 0.52) {
          shotType = SHOT_TYPES.NET_PUSH;
          swingAnim = 'NET_LUNGE_FINESSE';
          tz = 5.4 + Math.random() * 0.95;
          tx = awaySign * (1.6 + Math.random() * 0.75);
        } else if (Math.random() < (profile.netCrossBias ?? 0.45)) {
          shotType = SHOT_TYPES.CROSS_NET;
          swingAnim = 'NET_LUNGE_FINESSE';
          tx = -Math.sign(sPos.x || awaySign) * (1.75 + Math.random() * 0.62);
          tz = 1.05 + Math.random() * 0.75;
          if (this.char.legend?.id === 'taitzuying') isSignature = true;
        } else {
          shotType = SHOT_TYPES.SPIN_NET;
          swingAnim = 'NET_LUNGE_FINESSE';
          tx = THREE.MathUtils.clamp(sPos.x + (Math.random() - 0.5) * 0.6, -2.2, 2.2);
          tz = 0.72 + Math.random() * 0.55;
          if (this.char.legend?.id === 'taufik') isSignature = true;
        }
        doLunge = true;
      } else {
        shotType = SHOT_TYPES.LIFT;
        swingAnim = 'UNDERHAND_LIFT';
        tz = 5.35 + Math.random() * 1.0;
        doLunge = true;
      }
    } else if (incomingIsSmash && sPos.y < 1.55) {
      const blockChance = 0.44 * (bonuses.blockQuality ?? 1.0);
      if (Math.random() < blockChance && aiQuality > 0.52) {
        shotType = SHOT_TYPES.SMASH_BLOCK;
        swingAnim = 'NET_LUNGE_FINESSE';
        tz = 0.85 + Math.random() * 0.85;
        tx = awaySign * (1.1 + Math.random() * 1.15);
        doLunge = true;
        if (this.char.legend?.id === 'chenlong') isSignature = true;
      } else {
        shotType = SHOT_TYPES.LIFT;
        swingAnim = 'UNDERHAND_LIFT';
        tz = 5.3 + Math.random() * 1.05;
        doLunge = stretchRatio > 0.5;
      }
    } else if (backhandOffset > roundHeadLimit && sPos.y > 1.15) {
      if (bonuses.canBackhandSmash && sPos.y > 1.82 && Math.random() < 0.72 * aggr) {
        shotType = SHOT_TYPES.BACKHAND_SMASH;
        swingAnim = 'BACKHAND_SMASH';
        doJump = true;
        tz = 2.8 + Math.random() * 2.0;
        isSignature = true;
      } else if (pPos.z > 3.8 && Math.random() < 0.55) {
        shotType = SHOT_TYPES.BACKHAND_DROP;
        swingAnim = 'BACKHAND_WHIP';
        tz = 1.15 + Math.random() * 0.95;
      } else {
        shotType = SHOT_TYPES.BACKHAND_CLEAR;
        swingAnim = 'BACKHAND_WHIP';
        tz = 5.1 + Math.random() * 1.2;
      }
    } else if (sPos.y >= 1.85) {
      const isRoundHead = backhandOffset > 0.22;
      const roll = Math.random();
      const smashProb = (profile.smashBias ?? 0.68) * aggr;

      if (roll < smashProb && sPos.z > -5.5) {
        const useStick = Math.random() < (profile.stickSmashBias ?? 0.45);
        if (useStick) {
          shotType = SHOT_TYPES.STICK_SMASH;
          swingAnim = 'STICK_SMASH';
          doJump = sPos.y > 2.25;
          tz = 2.6 + Math.random() * 1.8;
          tx = awaySign * (1.55 + Math.random() * 0.85);
          if (this.char.legend?.id === 'leechongwei') isSignature = true;
        } else if (isRoundHead) {
          shotType = SHOT_TYPES.ROUND_HEAD_SMASH;
          swingAnim = 'ROUND_HEAD_SMASH';
          doJump = sPos.y > 2.0;
          tz = 2.7 + Math.random() * 2.1;
          if (this.char.legend?.id === 'lindan') isSignature = true;
        } else {
          shotType = SHOT_TYPES.SMASH;
          swingAnim = 'JUMP_SMASH';
          doJump = sPos.y > 2.0;
          tz = (this.char.legend?.id === 'axelsen' ? 2.1 : 2.8) + Math.random() * 2.1;
          if (this.char.legend?.id === 'axelsen' && doJump) isSignature = true;
        }
      } else if (pPos.z > 3.7 && Math.random() < (profile.dropBias ?? 0.55)) {
        shotType = SHOT_TYPES.SLICE_DROP;
        swingAnim = 'SLICE_DROP';
        tz = 1.15 + Math.random() * 0.95;
        tx = awaySign * (1.35 + Math.random() * 1.0);
        if (this.char.legend?.id === 'taitzuying') isSignature = true;
      } else if (Math.random() < (profile.fastClearBias ?? 0.48)) {
        shotType = SHOT_TYPES.FAST_CLEAR;
        swingAnim = isRoundHead ? 'ROUND_HEAD_SMASH' : 'FOREHAND_CLEAR';
        tz = 5.75 + Math.random() * 0.7;
      } else {
        shotType = SHOT_TYPES.CLEAR;
        swingAnim = 'FOREHAND_CLEAR';
        tz = 5.65 + Math.random() * 0.85;
      }
    } else if (sPos.y >= 1.22 && sPos.z > -4.0 && Math.random() < (profile.driveBias ?? 0.55)) {
      shotType = SHOT_TYPES.DRIVE;
      swingAnim = backhandOffset > 0.25 ? 'BACKHAND_WHIP' : 'FLAT_DRIVE';
      tz = 3.8 + Math.random() * 1.8;
    } else {
      shotType = SHOT_TYPES.LIFT;
      swingAnim = 'UNDERHAND_LIFT';
      tz = 5.45 + Math.random() * 0.95;
    }

    tx += (Math.random() * 2 - 1) * jitter;
    tz += (Math.random() * 2 - 1) * jitter * 0.85;

    if (Math.random() < this.cfg.errorRate * (1.35 - aiQuality * 0.5)) {
      tx += Math.sign(tx || 1) * 0.55;
    } else {
      const margin = 0.16 - (bonuses.angleBonus || 0) * 0.5;
      tx = THREE.MathUtils.clamp(tx, -COURT.HALF_SINGLES + margin, COURT.HALF_SINGLES - margin);
      tz = THREE.MathUtils.clamp(tz, 0.72, COURT.HALF_LENGTH - 0.16);
    }

    const meta = SHOT_META[shotType] || SHOT_META[SHOT_TYPES.CLEAR];
    const solved = solveShotVelocity(sPos, tx, tz, shotType, aiQuality, bonuses);

    this.char.triggerSwing(swingAnim, {
      doJump,
      doLunge: !doJump && doLunge,
      lungeDepth: stretchRatio,
      ribbonColor: isSignature ? '#fbbf24' : meta.color,
    });

    onAIShot(solved.velocity, shotType, solved.launchSpeedMps, solved.dragMul, isSignature, false);
  }
}

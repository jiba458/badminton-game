import * as THREE from 'three';
import { COURT, SHOT_TYPES, SHOT_META, DIFFICULTY_PRESETS } from './constants.js';
import { solveShotVelocity } from './shotSolver.js';

export class BadmintonAI {
  constructor(character, difficulty = 'medium') {
    this.char = character;
    this.setDifficulty(difficulty);
    this.reactionTimer = 0;
    this.wrongFootDir = 0;
    this.targetX = 0;
    this.targetZ = -2.85;
    this.serveDelay = 0;
    this.serveIsShort = true;
  }

  setDifficulty(diffKey) {
    this.diffKey = diffKey;
    this.cfg = DIFFICULTY_PRESETS[diffKey] || DIFFICULTY_PRESETS.medium;
  }

  onPlayerHit(shuttle, extraDeceptionDelay = 0) {
    this.char.triggerSplitStep();
    this.reactionTimer = this.cfg.reactionDelay + extraDeceptionDelay;
    // Slight wrong-foot lean if player played a deceptive drop/cross shot
    if (extraDeceptionDelay > 0.07) {
      this.wrongFootDir = shuttle.predictedLanding.z > -2.5 ? -1 : 1; // Briefly leans wrong way!
    } else {
      this.wrongFootDir = 0;
    }
  }

  resetForRally() {
    this.reactionTimer = 0;
    this.wrongFootDir = 0;
    this.targetX = 0;
    this.targetZ = -2.85;
    this.serveIsShort = Math.random() < 0.72; // Pro singles favors backhand short serve + surprise flicks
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
        // Aim into diagonally opposite service box on player's side!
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
        // Brief deceptive wrong-foot hesitation!
        if (this.wrongFootDir !== 0) {
          this.char.updateMovement(dt, 0, this.wrongFootDir * 0.6, false, aiMoveSpeed * 0.45, onSqueak);
          return;
        }
      } else {
        this.wrongFootDir = 0;
        const land = shuttle.predictedLanding;
        this.targetX = THREE.MathUtils.clamp(land.x, -COURT.HALF_DOUBLES - 0.5, COURT.HALF_DOUBLES + 0.5);
        this.targetZ = THREE.MathUtils.clamp(land.z, -COURT.HALF_LENGTH - 0.6, -0.62);
      }
    } else {
      // Tactical center recovery (adjust slightly toward straight-line defense of last shot)
      const guardX = shuttle.pos.x * 0.18;
      this.targetX = guardX;
      this.targetZ = -2.75;
    }

    const dx = this.targetX - this.char.pos.x;
    const dz = this.targetZ - this.char.pos.z;
    const distToTarget = Math.hypot(dx, dz);
    const shouldSprint = comingToAI && distToTarget > 1.55;

    if (distToTarget > 0.12) {
      this.char.updateMovement(dt, dx, dz, shouldSprint, aiMoveSpeed, onSqueak);
    } else {
      this.char.updateMovement(dt, 0, 0, false, aiMoveSpeed, onSqueak);
    }

    // Attempt strike when shuttle enters AI's reachable envelope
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

    // Evaluate AI position quality (if player stretched the AI wide/low, AI return quality drops!)
    const stretchRatio = horizDist / reachRadius;
    const lowPenalty = sPos.y < 0.78 ? (0.78 - sPos.y) * 0.55 : 0;
    const aiQuality = THREE.MathUtils.clamp(0.96 - stretchRatio * 0.32 - lowPenalty, 0.42, 0.98);

    // Local X relative to AI (AI faces +Z, so local -X is Right, local +X is Left)
    // AI's handDir: +1 righty (forehand at -X, backhand at +X), -1 lefty (forehand at +X, backhand at -X)
    const relX = sPos.x - this.char.pos.x;
    const backhandOffset = relX * this.char.handDir; // > 0 means on AI's backhand side!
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

    // 1. FRONT-COURT NET ZONE (sPos.z > -2.25)
    if (sPos.z > -2.25) {
      if (sPos.y >= 1.56 && sPos.z > -1.85 && Math.random() < aggr) {
        // Punish loose high net ball with a Net Kill!
        shotType = SHOT_TYPES.NET_KILL;
        swingAnim = 'NET_KILL';
        tz = 1.6 + Math.random() * 1.6;
        doLunge = true;
      } else if (sPos.y >= 1.06 && Math.random() < 0.68) {
        // Tight net battle: Spin Net, Cross Net, or deceptive Net Push if player rushes forward!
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
        // Forced low defensive lift from tight net shot!
        shotType = SHOT_TYPES.LIFT;
        swingAnim = 'UNDERHAND_LIFT';
        tz = 5.35 + Math.random() * 1.0;
        doLunge = true;
      }
    }
    // 2. SMASH DEFENSE (absorbing player's smash in mid/back court)
    else if (incomingIsSmash && sPos.y < 1.55) {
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
    }
    // 3. BACKHAND SIDE (when shuttle is past round-the-head comfort zone)
    else if (backhandOffset > roundHeadLimit && sPos.y > 1.15) {
      if (bonuses.canBackhandSmash && sPos.y > 1.82 && Math.random() < 0.72 * aggr) {
        // Taufik Hidayat's Signature Backhand Smash!!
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
    }
    // 4. OVERHEAD & MID-COURT ATTACK / RALLY
    else if (sPos.y >= 1.85) {
      const isRoundHead = backhandOffset > 0.22;
      const roll = Math.random();
      const smashProb = (profile.smashBias ?? 0.68) * aggr;

      if (roll < smashProb && sPos.z > -5.5) {
        // Choose between Quick Stick Smash (Lee Chong Wei style) vs Full Jump Smash / Round-Head Smash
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
        // Deceptive Slice Drop when player is standing deep!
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
      // Midcourt Fast Flat Drive exchange!
      shotType = SHOT_TYPES.DRIVE;
      swingAnim = backhandOffset > 0.25 ? 'BACKHAND_WHIP' : 'FLAT_DRIVE';
      tz = 3.8 + Math.random() * 1.8;
    } else {
      // Underhand defensive lift
      shotType = SHOT_TYPES.LIFT;
      swingAnim = 'UNDERHAND_LIFT';
      tz = 5.45 + Math.random() * 0.95;
    }

    // Apply difficulty accuracy jitter & rare unforced error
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

    onAIShot(solved.velocity, shotType, solved.launchSpeedMps, solved.dragMul, isSignature);
  }
}

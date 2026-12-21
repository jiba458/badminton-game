import * as THREE from 'three';
import './style.css';
import { COURT, PHYSICS, SHOT_TYPES, SHOT_META, DIFFICULTY_PRESETS } from './constants.js';
import { LEGEND_ROSTER, getLegendById } from './roster.js';
import { SoundManager } from './audio.js';
import { buildArena } from './arena.js';
import { Shuttlecock } from './shuttlecock.js';
import { BadmintonPlayer } from './player.js';
import { solveShotVelocity } from './shotSolver.js';
import { BadmintonAI } from './ai.js';

// ---------- DOM Elements ----------
const canvas = document.getElementById('game-canvas');
const scorePlayerEl = document.getElementById('score-player');
const scoreAiEl = document.getElementById('score-ai');
const serveDotPlayer = document.getElementById('serve-dot-player');
const serveDotAi = document.getElementById('serve-dot-ai');
const chipPlayerEl = document.getElementById('chip-player');
const chipAiEl = document.getElementById('chip-ai');
const playerNameLabel = document.getElementById('player-name-label');
const aiNameLabel = document.getElementById('ai-name-label');
const matchMetaEl = document.getElementById('match-meta');
const rallyBadgeEl = document.getElementById('rally-badge');

const telemetryEl = document.getElementById('shot-telemetry');
const telemetrySigEl = document.getElementById('telemetry-sig');
const telemetryTypeEl = document.getElementById('telemetry-type');
const telemetrySpeedEl = document.getElementById('telemetry-speed');

const centerBanner = document.getElementById('center-banner');
const bannerMain = document.getElementById('banner-main');
const bannerSub = document.getElementById('banner-sub');
const timingToast = document.getElementById('timing-toast');
const servePrompt = document.getElementById('serve-prompt');
const staminaFill = document.getElementById('stamina-fill');
const staminaCharTag = document.getElementById('stamina-char-tag');

const menuOverlay = document.getElementById('menu-overlay');
const btnStartGame = document.getElementById('btn-start-game');
const btnRestart = document.getElementById('btn-restart');
const btnMenu = document.getElementById('btn-menu');
const btnSound = document.getElementById('btn-sound');

// Character selection DOM
const playerCharGrid = document.getElementById('player-char-grid');
const aiCharGrid = document.getElementById('ai-char-grid');
const playerHandPill = document.getElementById('player-hand-pill');
const aiStylePill = document.getElementById('ai-style-pill');
const detailName = document.getElementById('detail-name');
const detailTitle = document.getElementById('detail-title');
const detailTag = document.getElementById('detail-tag');
const playerStatsBars = document.getElementById('player-stats-bars');
const detailSigName = document.getElementById('detail-sig-name');
const detailSigDesc = document.getElementById('detail-sig-desc');

// ---------- Three.js Setup ----------
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;

const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.1, 120);
const camBasePos = new THREE.Vector3(0, 4.75, 11.35);
camera.position.copy(camBasePos);
camera.lookAt(0, 1.15, -1.2);

const arena = buildArena(scene);
const sound = new SoundManager();
const shuttle = new Shuttlecock(scene);

// Default iconic matchup: Lin Dan vs Lee Chong Wei!
let selectedPlayerId = 'lindan';
let selectedAiId = 'leechongwei';

const player = new BadmintonPlayer(scene, {
  isPlayer: true,
  legend: getLegendById(selectedPlayerId),
});

const aiChar = new BadmintonPlayer(scene, {
  isPlayer: false,
  legend: getLegendById(selectedAiId),
});

const ai = new BadmintonAI(aiChar, 'medium');

// ---------- Aiming Reticle on Opponent's Court ----------
const aimReticle = new THREE.Group();
const aimRingMat = new THREE.MeshBasicMaterial({
  color: '#38bdf8',
  transparent: true,
  opacity: 0.80,
  side: THREE.DoubleSide,
  depthWrite: false,
});
const aimRing = new THREE.Mesh(new THREE.RingGeometry(0.26, 0.34, 32), aimRingMat);
aimRing.rotation.x = -Math.PI / 2;
const aimDot = new THREE.Mesh(
  new THREE.CircleGeometry(0.065, 16),
  new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.92, depthWrite: false })
);
aimDot.rotation.x = -Math.PI / 2;
aimReticle.add(aimRing, aimDot);
aimReticle.position.set(0, 0.02, -4.5);
scene.add(aimReticle);

// ---------- Impact Burst Ring VFX ----------
const impactBursts = [];
function spawnImpactBurst(pos, colorHex, scale = 1.0) {
  const mesh = new THREE.Mesh(
    new THREE.RingGeometry(0.08, 0.16, 24),
    new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.92, side: THREE.DoubleSide, depthWrite: false })
  );
  mesh.position.copy(pos);
  mesh.lookAt(camera.position);
  scene.add(mesh);
  impactBursts.push({ mesh, age: 0, maxAge: 0.28, maxScale: 3.3 * scale });
}

// ---------- Game State ----------
let difficulty = 'medium';
let targetPoints = 11;
let scorePlayer = 0;
let scoreAi = 0;
let server = 'player';
let gameState = 'MENU';
let rallyHits = 0;
let stateTimer = 0;
let cameraShake = 0;
let cameraZoomPunch = 0;
let toastTimer = 0;
let telemetryTimer = 0;

// Input state
const keys = new Set();
const mouseNDC = new THREE.Vector2(0, 0);
const raycaster = new THREE.Raycaster();
const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const aimWorldPos = new THREE.Vector3(0, 0, -4.5);
let bufferedAction = null;

// ---------- Character Selection UI Builder ----------
function renderRosterMenu() {
  const pLegend = getLegendById(selectedPlayerId);
  const aLegend = getLegendById(selectedAiId);

  playerCharGrid.innerHTML = '';
  aiCharGrid.innerHTML = '';

  LEGEND_ROSTER.forEach((leg) => {
    // Player button
    const pBtn = document.createElement('button');
    pBtn.className = `char-btn ${leg.id === selectedPlayerId ? 'active' : ''}`;
    pBtn.innerHTML = `
      <div class="char-btn-top">
        <span class="jersey-dot" style="background:${leg.appearance.jerseyPrimary}"></span>
        <span class="char-btn-name">${leg.name}</span>
      </div>
      <div class="char-btn-sub">${leg.tag.split(' · ')[1] || leg.tag}</div>
    `;
    pBtn.addEventListener('click', () => {
      selectedPlayerId = leg.id;
      player.applyLegend(leg);
      renderRosterMenu();
      updateScoreUI();
    });
    playerCharGrid.appendChild(pBtn);

    // AI button
    const aBtn = document.createElement('button');
    aBtn.className = `char-btn ${leg.id === selectedAiId ? 'active' : ''}`;
    aBtn.innerHTML = `
      <div class="char-btn-top">
        <span class="jersey-dot" style="background:${leg.appearance.jerseyPrimary}"></span>
        <span class="char-btn-name">${leg.name}</span>
      </div>
      <div class="char-btn-sub">${leg.tag.split(' · ')[1] || leg.tag}</div>
    `;
    aBtn.addEventListener('click', () => {
      selectedAiId = leg.id;
      aiChar.applyLegend(leg);
      renderRosterMenu();
      updateScoreUI();
    });
    aiCharGrid.appendChild(aBtn);
  });

  // Update Player Legend Details
  playerHandPill.textContent = `${pLegend.handedness === 'left' ? '左手持拍' : '右手持拍'} · ${pLegend.heightM.toFixed(2)}m`;
  aiStylePill.textContent = `${aLegend.name} · ${aLegend.tag}`;
  detailName.textContent = pLegend.name;
  detailTitle.textContent = pLegend.title;
  detailTag.textContent = pLegend.tag;
  detailSigName.textContent = pLegend.signature.name;
  detailSigDesc.textContent = pLegend.signature.desc;

  const statItems = [
    ['重杀', pLegend.ratings.smash],
    ['步法', pLegend.ratings.speed],
    ['网前', pLegend.ratings.net],
    ['假动作', pLegend.ratings.deception],
    ['防守', pLegend.ratings.defense],
  ];
  playerStatsBars.innerHTML = statItems
    .map(
      ([label, val]) => `
      <div class="stat-row">
        <span class="stat-label">${label}</span>
        <div class="stat-track"><div class="stat-fill" style="width:${val}%"></div></div>
        <span class="stat-val">${val}</span>
      </div>`
    )
    .join('');
}

// ---------- HUD Helpers ----------
function updateScoreUI() {
  const pLegend = player.legend;
  const aLegend = aiChar.legend;
  scorePlayerEl.textContent = String(scorePlayer);
  scoreAiEl.textContent = String(scoreAi);
  serveDotPlayer.classList.toggle('active', server === 'player');
  serveDotAi.classList.toggle('active', server === 'ai');

  chipPlayerEl.style.background = pLegend.appearance.jerseyPrimary;
  chipAiEl.style.background = aLegend.appearance.jerseyPrimary;
  playerNameLabel.textContent = `${pLegend.name} (你)`;
  aiNameLabel.textContent = `${aLegend.name} (${DIFFICULTY_PRESETS[difficulty].label})`;
  staminaCharTag.textContent = `${pLegend.name} · 体能`;

  rallyBadgeEl.textContent = `回合 ${rallyHits}`;
  matchMetaEl.textContent = `${targetPoints}分制 · 单打`;
}

function showBanner(mainText, subText, duration = 1.6) {
  bannerMain.textContent = mainText;
  bannerSub.textContent = subText;
  centerBanner.classList.remove('hidden');
  if (duration > 0) {
    setTimeout(() => {
      if (gameState !== 'MATCH_OVER') centerBanner.classList.add('hidden');
    }, duration * 1000);
  }
}

function showTimingToast(text, level) {
  timingToast.textContent = text;
  timingToast.className = level; // 'signature' | 'perfect' | 'good' | 'weak'
  toastTimer = 0.85;
}

function showTelemetry(shotType, launchSpeedMps, isSignature = false) {
  const meta = SHOT_META[shotType] || SHOT_META[SHOT_TYPES.CLEAR];
  const kmh = Math.round(launchSpeedMps * meta.radarMul);
  telemetrySigEl.classList.toggle('hidden', !isSignature);
  telemetryTypeEl.textContent = `${meta.cn} ${meta.en}`;
  telemetrySpeedEl.textContent = `${kmh} km/h`;
  telemetryEl.style.borderLeftColor = isSignature ? '#f59e0b' : meta.color;
  telemetryEl.classList.remove('hidden');
  telemetryTimer = 2.0;
}

function startNewMatch() {
  sound.init();
  scorePlayer = 0;
  scoreAi = 0;
  server = 'player';
  rallyHits = 0;
  player.applyLegend(getLegendById(selectedPlayerId));
  aiChar.applyLegend(getLegendById(selectedAiId));
  ai.setDifficulty(difficulty);
  menuOverlay.classList.add('hidden');
  centerBanner.classList.add('hidden');
  setupServe();
  sound.play('whistle', 0.65, 0.02);
}

function setupServe() {
  rallyHits = 0;
  bufferedAction = null;
  ai.resetForRally();

  const serverScore = server === 'player' ? scorePlayer : scoreAi;
  const isEven = serverScore % 2 === 0;

  if (server === 'player') {
    const sx = isEven ? 0.95 : -0.95;
    player.resetPosition(sx, COURT.SHORT_SERVICE + 0.48);
    aiChar.resetPosition(-sx, -(COURT.SHORT_SERVICE + 1.15));
    const handOffset = player.handDir === 1 ? -0.18 : 0.18;
    shuttle.placeForServe(new THREE.Vector3(player.pos.x + handOffset, 1.02, player.pos.z - 0.36), true);
    gameState = 'PLAYER_SERVE';
    servePrompt.classList.remove('hidden');
  } else {
    const sx = isEven ? -0.95 : 0.95;
    aiChar.resetPosition(sx, -(COURT.SHORT_SERVICE + 0.48));
    player.resetPosition(-sx, COURT.SHORT_SERVICE + 1.32);
    const handOffset = aiChar.handDir === 1 ? -0.18 : 0.18;
    shuttle.placeForServe(new THREE.Vector3(aiChar.pos.x + handOffset, 1.02, aiChar.pos.z + 0.36), true);
    ai.serveDelay = 0.85;
    gameState = 'AI_SERVE';
    servePrompt.classList.add('hidden');
  }
  updateScoreUI();
}

function awardPoint(winner, reasonText) {
  if (gameState !== 'RALLY') return;
  gameState = 'POINT_PAUSE';
  stateTimer = 1.65;
  servePrompt.classList.add('hidden');

  if (winner === 'player') {
    scorePlayer += 1;
    server = 'player';
    arena.triggerCrowdCheer(1.5);
    sound.play('applause', 0.6, 0.05);
  } else {
    scoreAi += 1;
    server = 'ai';
    sound.play('whistle', 0.5, 0.03);
  }
  updateScoreUI();

  const lead = Math.abs(scorePlayer - scoreAi);
  const maxScore = Math.max(scorePlayer, scoreAi);
  const cap = targetPoints === 21 ? 30 : 15;
  const isMatchOver = (maxScore >= targetPoints && lead >= 2) || maxScore >= cap;

  if (isMatchOver) {
    gameState = 'MATCH_OVER';
    const winTitle =
      winner === 'player'
        ? `VICTORY! ${player.legend.name}获胜`
        : `DEFEAT ${aiChar.legend.name}获胜`;
    showBanner(winTitle, `最终比分 ${scorePlayer} : ${scoreAi} · 点击右上角“重开”或“选人”`, 0);
    arena.triggerCrowdCheer(3.0);
    sound.play('applause', 0.85, 0.04);
  } else {
    const who = winner === 'player' ? `${player.legend.name}得分！` : `${aiChar.legend.name}得分`;
    showBanner(reasonText, `${who}  (${scorePlayer} - ${scoreAi})`, 1.45);
  }
}

// ---------- Nuanced Player Shot Execution ----------
function executePlayerServe(isShort) {
  const bonuses = player.legend.bonuses || {};
  const isFlickDeception = !isShort && keys.has('KeyE');
  const shotType = isShort
    ? SHOT_TYPES.SERVE_SHORT
    : isFlickDeception
      ? SHOT_TYPES.FAST_CLEAR
      : SHOT_TYPES.SERVE_HIGH;

  // Enforce diagonal service court box direction or aimed target
  const serverIsRightBox = scorePlayer % 2 === 0;
  const minX = serverIsRightBox ? -COURT.HALF_SINGLES + 0.18 : 0.12;
  const maxX = serverIsRightBox ? -0.12 : COURT.HALF_SINGLES - 0.18;
  const tx = THREE.MathUtils.clamp(aimWorldPos.x, minX, maxX);

  const tz = isShort
    ? THREE.MathUtils.clamp(aimWorldPos.z, -(COURT.SHORT_SERVICE + 0.95), -(COURT.SHORT_SERVICE + 0.18))
    : THREE.MathUtils.clamp(aimWorldPos.z, -(COURT.HALF_LENGTH - 0.22), -5.0);

  const startPos = shuttle.pos.clone();
  const solved = solveShotVelocity(startPos, tx, tz, shotType, 0.95, bonuses);
  const meta = SHOT_META[shotType];

  // Modern backhand serve motion for short serve AND deceptive backhand flick serve!
  const serveAnim = isShort || isFlickDeception ? 'SERVE_SHORT_BACKHAND' : 'SERVE_HIGH_FOREHAND';
  player.triggerSwing(serveAnim, { ribbonColor: meta.color });
  shuttle.launch(startPos, solved.velocity, 'player', shotType, meta.color, { dragMul: solved.dragMul });

  sound.play(isShort ? 'drop' : 'clear', 0.85);
  spawnImpactBurst(startPos, meta.color, 0.8);

  rallyHits = 1;
  gameState = 'RALLY';
  servePrompt.classList.add('hidden');
  ai.onPlayerHit(shuttle, isFlickDeception ? 0.14 : 0);
  showTelemetry(shotType, solved.launchSpeedMps, false);
  updateScoreUI();
}

function tryExecutePlayerSwing(actionType) {
  if (gameState === 'PLAYER_SERVE') {
    executePlayerServe(actionType === 'RIGHT');
    return true;
  }

  if (gameState !== 'RALLY' || !shuttle.inFlight || shuttle.lastHitter === 'player') {
    return false;
  }

  if (shuttle.pos.z < -0.14) return false;

  const bonuses = player.legend.bonuses || {};
  const maxReach = bonuses.reachRadius || 1.64;
  const maxReachH = bonuses.maxReachHeight || 3.40;

  const horizDist = Math.hypot(shuttle.pos.x - player.pos.x, shuttle.pos.z - player.pos.z);
  const vertOK = shuttle.pos.y >= 0.20 && shuttle.pos.y <= maxReachH;

  if (horizDist > maxReach || !vertOK) {
    return false;
  }

  // 1. Evaluate Timing & Footwork Positioning Quality
  const sweetRadius = maxReach * 0.56;
  const distPenalty = Math.max(0, (horizDist - sweetRadius) / (maxReach - sweetRadius));
  const lowPenalty = shuttle.pos.y < 0.82 ? (0.82 - shuttle.pos.y) * 0.52 : 0;
  const highPenalty = shuttle.pos.y > maxReachH - 0.5 ? (shuttle.pos.y - (maxReachH - 0.5)) * 0.35 : 0;
  const quality = THREE.MathUtils.clamp(1.0 - distPenalty * 0.44 - lowPenalty - highPenalty, 0.38, 1.0);

  let timingLabel = quality >= 0.84 ? 'PERFECT!' : quality >= 0.62 ? 'GREAT' : 'STRETCHED 被动';
  let timingClass = quality >= 0.84 ? 'perfect' : quality >= 0.62 ? 'good' : 'weak';

  // 2. Analyze Biomechanical Context (Zone, Handedness Side, Incoming Shot, Modifier Key E)
  const isFinesseMod = keys.has('KeyE');
  const sPos = shuttle.pos;
  // Player stands at +Z facing -Z: world deltaX > 0 is screen right (local -X).
  const localShuttleX = -(sPos.x - player.pos.x);
  const backhandOffset = localShuttleX * player.handDir; // > 0 means on player's backhand side!
  const roundHeadLimit = bonuses.roundHeadRange ?? 0.72;

  const incomingIsSmash =
    shuttle.shotType === SHOT_TYPES.SMASH ||
    shuttle.shotType === SHOT_TYPES.ROUND_HEAD_SMASH ||
    shuttle.shotType === SHOT_TYPES.STICK_SMASH ||
    shuttle.shotType === SHOT_TYPES.BACKHAND_SMASH;

  const sideMargin = 0.14 - (bonuses.angleBonus || 0) * 0.5;
  let tx = THREE.MathUtils.clamp(aimWorldPos.x, -COURT.HALF_SINGLES + sideMargin, COURT.HALF_SINGLES - sideMargin);
  let tz = THREE.MathUtils.clamp(aimWorldPos.z, -(COURT.HALF_LENGTH - 0.15), -0.68);

  let shotType = SHOT_TYPES.CLEAR;
  let swingAnim = 'FOREHAND_CLEAR';
  let doJump = false;
  let doLunge = horizDist > sweetRadius * 1.12 || sPos.z < 2.25;
  let isSignature = false;
  let extraDeception = 0;

  // --- ZONE A: FRONT-COURT NET PLAY (sPos.z < 2.35) ---
  if (sPos.z < 2.35) {
    if (actionType === 'SPACE') {
      if (sPos.y >= 1.48 && sPos.z < 2.15) {
        shotType = SHOT_TYPES.NET_KILL;
        swingAnim = 'NET_KILL';
        doJump = sPos.y > 1.85;
        doLunge = !doJump;
        tz = THREE.MathUtils.clamp(tz, -3.4, -1.35);
      } else {
        shotType = SHOT_TYPES.LIFT;
        swingAnim = 'UNDERHAND_LIFT';
        doLunge = true;
        tz = THREE.MathUtils.clamp(tz, -COURT.HALF_LENGTH + 0.2, -5.0);
      }
    } else if (actionType === 'RIGHT') {
      // Cross-court net shot if aiming > 1.35m laterally across from shuttle!
      const crossSpan = Math.abs(tx - sPos.x);
      if (crossSpan > 1.35) {
        shotType = SHOT_TYPES.CROSS_NET;
        swingAnim = 'NET_LUNGE_FINESSE';
        tz = THREE.MathUtils.clamp(tz, -1.95, -0.82);
        extraDeception = (bonuses.deceptionDelay || 0.04) + (isFinesseMod ? 0.09 : 0.04);
        if (player.legend.id === 'taitzuying') isSignature = true;
      } else {
        shotType = SHOT_TYPES.SPIN_NET;
        swingAnim = 'NET_LUNGE_FINESSE';
        tz = THREE.MathUtils.clamp(tz, -1.35, -0.66);
        if (player.legend.id === 'taufik') isSignature = true;
      }
      doLunge = true;
    } else {
      // LEFT at net: Net Push past rushing AI if shuttle isn't scraping the floor, else Defensive Lift
      if (sPos.y >= 1.06) {
        shotType = SHOT_TYPES.NET_PUSH;
        swingAnim = 'NET_LUNGE_FINESSE';
        tz = THREE.MathUtils.clamp(tz, -COURT.HALF_LENGTH + 0.22, -4.85);
        extraDeception = (bonuses.deceptionDelay || 0.04) + 0.05;
      } else {
        shotType = SHOT_TYPES.LIFT;
        swingAnim = 'UNDERHAND_LIFT';
        tz = THREE.MathUtils.clamp(tz, -COURT.HALF_LENGTH + 0.22, -5.0);
      }
      doLunge = true;
    }
  }
  // --- ZONE B: SMASH DEFENSE COUNTER-PLAY ---
  else if (incomingIsSmash && sPos.y < 1.62) {
    if (actionType === 'RIGHT') {
      // Soft Smash Defense Block right back to the net! (Turns defense into instant offense!)
      shotType = SHOT_TYPES.SMASH_BLOCK;
      swingAnim = 'NET_LUNGE_FINESSE';
      doLunge = true;
      tz = THREE.MathUtils.clamp(tz, -1.85, -0.75);
      if (player.legend.id === 'chenlong') isSignature = true;
    } else if (actionType === 'LEFT' && sPos.y >= 1.08 && (isFinesseMod || aimWorldPos.z > -4.6)) {
      // Counter Flat Drive!
      shotType = SHOT_TYPES.DRIVE;
      swingAnim = backhandOffset > 0.2 ? 'BACKHAND_WHIP' : 'FLAT_DRIVE';
      tz = THREE.MathUtils.clamp(tz, -5.5, -3.2);
    } else {
      shotType = SHOT_TYPES.LIFT;
      swingAnim = 'UNDERHAND_LIFT';
      tz = THREE.MathUtils.clamp(tz, -COURT.HALF_LENGTH + 0.22, -5.1);
    }
  }
  // --- ZONE C: BACKHAND WING (past round-the-head reach) ---
  else if (backhandOffset > roundHeadLimit && sPos.y >= 1.05) {
    if (actionType === 'SPACE') {
      if (bonuses.canBackhandSmash && sPos.y >= 1.68) {
        // Taufik's Signature Backhand Jump Smash!
        shotType = SHOT_TYPES.BACKHAND_SMASH;
        swingAnim = 'BACKHAND_SMASH';
        doJump = player.stamina > 10;
        if (doJump) player.stamina = Math.max(0, player.stamina - 11);
        tz = THREE.MathUtils.clamp(tz, -5.2, -2.1);
        isSignature = true;
      } else {
        shotType = SHOT_TYPES.BACKHAND_CLEAR;
        swingAnim = 'BACKHAND_WHIP';
        tz = THREE.MathUtils.clamp(tz, -COURT.HALF_LENGTH + 0.25, -4.8);
      }
    } else if (actionType === 'RIGHT') {
      shotType = SHOT_TYPES.BACKHAND_DROP;
      swingAnim = 'BACKHAND_WHIP';
      tz = THREE.MathUtils.clamp(tz, -2.1, -0.82);
    } else {
      if (sPos.z < 4.1 && sPos.y < 1.8) {
        shotType = SHOT_TYPES.DRIVE;
        swingAnim = 'BACKHAND_WHIP';
        tz = THREE.MathUtils.clamp(tz, -5.6, -3.2);
      } else {
        shotType = SHOT_TYPES.BACKHAND_CLEAR;
        swingAnim = 'BACKHAND_WHIP';
        tz = THREE.MathUtils.clamp(tz, -COURT.HALF_LENGTH + 0.25, -4.9);
      }
    }
  }
  // --- ZONE D: FOREHAND & ROUND-THE-HEAD MID/BACKCOURT ---
  else {
    const isRoundHead = backhandOffset > 0.22;

    if (actionType === 'SPACE') {
      if (sPos.y >= 1.62) {
        // Quick Stick Smash if holding [E] OR mid-height ball (1.62m - 1.92m)
        if (isFinesseMod || sPos.y < 1.92) {
          shotType = SHOT_TYPES.STICK_SMASH;
          swingAnim = 'STICK_SMASH';
          doJump = sPos.y >= 2.05 && player.stamina > 8;
          if (doJump) player.stamina = Math.max(0, player.stamina - 7);
          tz = THREE.MathUtils.clamp(tz, -5.2, -2.2);
          if (player.legend.id === 'leechongwei') isSignature = true;
        } else if (isRoundHead) {
          shotType = SHOT_TYPES.ROUND_HEAD_SMASH;
          swingAnim = 'ROUND_HEAD_SMASH';
          doJump = player.stamina > 12;
          if (doJump) player.stamina = Math.max(0, player.stamina - 13 * (bonuses.staminaDrainMul ?? 1));
          tz = THREE.MathUtils.clamp(tz, -5.4, -2.0);
          if (player.legend.id === 'lindan') isSignature = true;
        } else {
          shotType = SHOT_TYPES.SMASH;
          swingAnim = 'JUMP_SMASH';
          doJump = player.stamina > 12;
          if (doJump) player.stamina = Math.max(0, player.stamina - 13 * (bonuses.staminaDrainMul ?? 1));
          const minSmashZ = player.legend.id === 'axelsen' ? -1.75 : -2.05;
          tz = THREE.MathUtils.clamp(tz, -5.5, minSmashZ);
          if (player.legend.id === 'axelsen' && doJump) isSignature = true;
        }
      } else {
        shotType = SHOT_TYPES.LIFT;
        swingAnim = 'UNDERHAND_LIFT';
        tz = THREE.MathUtils.clamp(tz, -COURT.HALF_LENGTH + 0.22, -4.9);
      }
    } else if (actionType === 'RIGHT') {
      if (sPos.y >= 1.52) {
        if (isFinesseMod || aimWorldPos.z > -1.32) {
          shotType = SHOT_TYPES.SOFT_DROP;
          swingAnim = 'SLICE_DROP';
          tz = THREE.MathUtils.clamp(tz, -1.45, -0.72);
          extraDeception = (bonuses.deceptionDelay || 0.04) + 0.05;
        } else {
          shotType = SHOT_TYPES.SLICE_DROP;
          swingAnim = 'SLICE_DROP';
          tz = THREE.MathUtils.clamp(tz, -2.35, -1.05);
          extraDeception = (bonuses.deceptionDelay || 0.04) + 0.04;
          if (player.legend.id === 'taitzuying') isSignature = true;
        }
      } else {
        shotType = SHOT_TYPES.SPIN_NET;
        swingAnim = 'NET_LUNGE_FINESSE';
        doLunge = true;
        tz = THREE.MathUtils.clamp(tz, -1.55, -0.72);
      }
    } else {
      // LEFT: Midcourt Flat Drive, Attacking Fast Clear (with E or deep aim), or High Clear
      if (sPos.z < 3.85 && sPos.y >= 1.15 && sPos.y <= 2.02 && !isFinesseMod && aimWorldPos.z > -5.2) {
        shotType = SHOT_TYPES.DRIVE;
        swingAnim = backhandOffset > 0.22 ? 'BACKHAND_WHIP' : 'FLAT_DRIVE';
        tz = THREE.MathUtils.clamp(tz, -5.7, -3.0);
      } else if (isFinesseMod) {
        shotType = SHOT_TYPES.FAST_CLEAR;
        swingAnim = isRoundHead ? 'ROUND_HEAD_SMASH' : 'FOREHAND_CLEAR';
        tz = THREE.MathUtils.clamp(tz, -COURT.HALF_LENGTH + 0.16, -5.5);
        extraDeception = 0.05;
      } else {
        shotType = SHOT_TYPES.CLEAR;
        swingAnim = sPos.y > 1.32 ? (isRoundHead ? 'ROUND_HEAD_SMASH' : 'FOREHAND_CLEAR') : 'UNDERHAND_LIFT';
        tz = THREE.MathUtils.clamp(tz, -COURT.HALF_LENGTH + 0.18, -4.9);
      }
    }
  }

  // Apply scatter when player is stretched out of position
  const scatter = (1 - quality) * 0.78;
  tx += (Math.random() * 2 - 1) * scatter;
  tz += (Math.random() * 2 - 1) * scatter;

  const meta = SHOT_META[shotType] || SHOT_META[SHOT_TYPES.CLEAR];
  const startPos = sPos.clone();
  const solved = solveShotVelocity(startPos, tx, tz, shotType, quality, bonuses);

  const ribbonColor = isSignature ? '#fbbf24' : meta.color;
  player.triggerSwing(swingAnim, {
    doJump,
    doLunge: !doJump && doLunge,
    lungeDepth: horizDist / maxReach,
    ribbonColor,
  });

  shuttle.launch(startPos, solved.velocity, 'player', shotType, ribbonColor, {
    dragMul: solved.dragMul,
    tightTumble: quality > 0.75,
  });

  // Audio & Camera Juice
  const isHeavyHit =
    shotType === SHOT_TYPES.SMASH ||
    shotType === SHOT_TYPES.ROUND_HEAD_SMASH ||
    shotType === SHOT_TYPES.BACKHAND_SMASH ||
    shotType === SHOT_TYPES.NET_KILL;

  if (quality < 0.52) {
    sound.play('frame', 0.82);
  } else if (isHeavyHit || shotType === SHOT_TYPES.STICK_SMASH) {
    sound.play('smash', isHeavyHit ? 1.0 : 0.88);
    cameraShake = isSignature ? 0.25 : quality >= 0.84 ? 0.19 : 0.11;
    if (quality >= 0.82) cameraZoomPunch = isSignature ? 0.38 : 0.24;
  } else if (
    shotType === SHOT_TYPES.SPIN_NET ||
    shotType === SHOT_TYPES.CROSS_NET ||
    shotType === SHOT_TYPES.SMASH_BLOCK ||
    shotType === SHOT_TYPES.SOFT_DROP ||
    shotType === SHOT_TYPES.SLICE_DROP ||
    shotType === SHOT_TYPES.BACKHAND_DROP
  ) {
    sound.play('drop', 0.84);
  } else {
    sound.play('clear', 0.88);
  }

  spawnImpactBurst(startPos, ribbonColor, isHeavyHit ? 1.5 : 0.95);

  if (isSignature && quality >= 0.72) {
    showTimingToast(`★ ${player.legend.signature.name} · ${meta.cn}`, 'signature');
  } else {
    showTimingToast(`${meta.cn} · ${timingLabel}`, timingClass);
  }
  showTelemetry(shotType, solved.launchSpeedMps, isSignature && quality >= 0.72);

  rallyHits += 1;
  ai.onPlayerHit(shuttle, extraDeception);
  updateScoreUI();
  return true;
}

// ---------- Event Listeners ----------
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

window.addEventListener('keydown', (e) => {
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
    e.preventDefault();
  }
  keys.add(e.code);

  if (e.code === 'Space' && !e.repeat) {
    sound.init();
    if (!tryExecutePlayerSwing('SPACE')) {
      bufferedAction = { type: 'SPACE', timer: 0.22 };
    }
  }
  if (e.code === 'Escape' && gameState !== 'MENU') {
    menuOverlay.classList.toggle('hidden');
  }
});

window.addEventListener('keyup', (e) => {
  keys.delete(e.code);
});

canvas.addEventListener('mousemove', (e) => {
  const rect = canvas.getBoundingClientRect();
  mouseNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  mouseNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
});

canvas.addEventListener('mousedown', (e) => {
  if (!menuOverlay.classList.contains('hidden')) return;
  sound.init();
  const action = e.button === 2 ? 'RIGHT' : 'LEFT';
  if (!tryExecutePlayerSwing(action)) {
    bufferedAction = { type: action, timer: 0.22 };
  }
});

canvas.addEventListener('contextmenu', (e) => e.preventDefault());

document.querySelectorAll('#difficulty-group button').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#difficulty-group button').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    difficulty = btn.dataset.diff;
    updateScoreUI();
  });
});

document.querySelectorAll('#points-group button').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#points-group button').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    targetPoints = Number(btn.dataset.pts);
    updateScoreUI();
  });
});

btnStartGame.addEventListener('click', () => startNewMatch());
btnRestart.addEventListener('click', () => startNewMatch());
btnMenu.addEventListener('click', () => menuOverlay.classList.toggle('hidden'));
btnSound.addEventListener('click', () => {
  const muted = sound.toggleMute();
  btnSound.textContent = muted ? '🔇' : '🔊';
});

// ---------- Main Loop ----------
let lastTime = performance.now();
let physicsAccum = 0;

function updateAimReticle() {
  raycaster.setFromCamera(mouseNDC, camera);
  const hit = new THREE.Vector3();
  if (raycaster.ray.intersectPlane(groundPlane, hit)) {
    aimWorldPos.x = THREE.MathUtils.clamp(hit.x, -COURT.HALF_SINGLES + 0.12, COURT.HALF_SINGLES - 0.12);
    aimWorldPos.z = THREE.MathUtils.clamp(hit.z, -(COURT.HALF_LENGTH - 0.12), -0.66);
  }
  aimReticle.position.set(aimWorldPos.x, 0.022, aimWorldPos.z);

  // Subtle zone color cue on reticle: emerald in tight net zone, gold in midcourt, sky blue deep
  if (aimWorldPos.z > -2.05) {
    aimRingMat.color.set('#10b981');
  } else if (aimWorldPos.z > -4.6) {
    aimRingMat.color.set('#fbbf24');
  } else {
    aimRingMat.color.set('#38bdf8');
  }
  aimReticle.visible = gameState === 'RALLY' || gameState === 'PLAYER_SERVE';
}

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  const elapsed = now * 0.001;

  updateAimReticle();

  // Player Movement & Anticipation
  let moveX = 0;
  let moveZ = 0;
  if (gameState === 'RALLY' || gameState === 'AI_SERVE') {
    if (keys.has('KeyA') || keys.has('ArrowLeft')) moveX -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) moveX += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) moveZ -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) moveZ += 1;
  }
  const isSprinting = keys.has('ShiftLeft') || keys.has('ShiftRight');
  const pSpeed = player.legend?.bonuses?.moveSpeed || 7.0;

  player.updateAnticipation(dt, shuttle);
  player.updateMovement(dt, moveX, moveZ, isSprinting, pSpeed, () => sound.play('squeak', 0.32, 0.08));

  if (gameState === 'PLAYER_SERVE' || gameState === 'MENU') {
    player.setServeStance(true);
    const handOffset = player.handDir === 1 ? -0.18 : 0.18;
    shuttle.placeForServe(new THREE.Vector3(player.pos.x + handOffset, 1.02, player.pos.z - 0.36), true);
  } else if (gameState === 'AI_SERVE') {
    const handOffset = aiChar.handDir === 1 ? -0.18 : 0.18;
    shuttle.placeForServe(new THREE.Vector3(aiChar.pos.x + handOffset, 1.02, aiChar.pos.z + 0.36), ai.serveIsShort);
  }

  if (bufferedAction) {
    bufferedAction.timer -= dt;
    if (tryExecutePlayerSwing(bufferedAction.type) || bufferedAction.timer <= 0) {
      bufferedAction = null;
    }
  }

  // Update AI
  ai.update(
    dt,
    shuttle,
    player,
    gameState,
    (velocity, shotType, launchSpeedMps, dragMul, isSignature) => {
      const startPos = shuttle.pos.clone();
      const meta = SHOT_META[shotType] || SHOT_META[SHOT_TYPES.CLEAR];
      const trailColor = isSignature ? '#fbbf24' : meta.color;
      shuttle.launch(startPos, velocity, 'ai', shotType, trailColor, { dragMul });

      const isAiSmash =
        shotType === SHOT_TYPES.SMASH ||
        shotType === SHOT_TYPES.ROUND_HEAD_SMASH ||
        shotType === SHOT_TYPES.BACKHAND_SMASH ||
        shotType === SHOT_TYPES.NET_KILL ||
        shotType === SHOT_TYPES.STICK_SMASH;

      sound.play(
        isAiSmash ? 'smash' : shotType.includes('DROP') || shotType.includes('NET') || shotType === SHOT_TYPES.SMASH_BLOCK ? 'drop' : 'clear',
        0.8
      );
      spawnImpactBurst(startPos, trailColor, isAiSmash ? 1.3 : 0.85);

      // Player automatic split-step reaction cue!
      player.triggerSplitStep();

      rallyHits += 1;
      gameState = 'RALLY';
      showTelemetry(shotType, launchSpeedMps, isSignature);
      updateScoreUI();
    },
    () => sound.play('squeak', 0.22, 0.1)
  );

  // 120Hz Aerodynamic Physics Integration
  physicsAccum += dt;
  while (physicsAccum >= PHYSICS.FIXED_DT) {
    physicsAccum -= PHYSICS.FIXED_DT;
    shuttle.step(PHYSICS.FIXED_DT, {
      onNetHit: (stopped) => {
        arena.triggerNetShake(stopped ? 1.2 : 0.7);
        sound.play('net', 0.85);
      },
      onFloorHit: (landPos) => {
        sound.play('floor', 0.75);
        if (gameState !== 'RALLY') return;

        const inX = Math.abs(landPos.x) <= COURT.HALF_SINGLES + 0.04;
        const inZ = Math.abs(landPos.z) <= COURT.HALF_LENGTH + 0.04;
        const landedOnPlayerSide = landPos.z >= 0;

        if (shuttle.lastHitter === 'player') {
          if (!landedOnPlayerSide && inX && inZ) {
            awardPoint('player', 'IN! 精准落点');
          } else if (landedOnPlayerSide) {
            awardPoint('ai', 'NET FAULT 挂网失误');
          } else {
            awardPoint('ai', 'OUT 出界');
          }
        } else {
          if (landedOnPlayerSide && inX && inZ) {
            awardPoint('ai', 'IN 对手得分');
          } else if (!landedOnPlayerSide) {
            awardPoint('player', 'OPPONENT NET 对手下网');
          } else {
            awardPoint('player', 'OUT 对手出界');
          }
        }
      },
    });
  }

  // Highlight Player Sweet-Spot Foot Ring
  if (gameState === 'RALLY' && shuttle.inFlight && shuttle.lastHitter === 'ai' && shuttle.pos.z > -0.1) {
    const reach = player.legend?.bonuses?.reachRadius || 1.64;
    const d = Math.hypot(shuttle.pos.x - player.pos.x, shuttle.pos.z - player.pos.z);
    if (d < reach * 0.56 && shuttle.pos.y > 0.75 && shuttle.pos.y < 2.95) {
      player.setSweetRingHighlight('perfect');
    } else if (d <= reach) {
      player.setSweetRingHighlight('good');
    } else {
      player.setSweetRingHighlight('idle');
    }
  } else {
    player.setSweetRingHighlight('idle');
  }

  if (gameState === 'POINT_PAUSE') {
    stateTimer -= dt;
    if (stateTimer <= 0) {
      setupServe();
    }
  }

  shuttle.updateVisuals(dt, elapsed);
  arena.update(dt, elapsed);

  for (let i = impactBursts.length - 1; i >= 0; i--) {
    const b = impactBursts[i];
    b.age += dt;
    const t = b.age / b.maxAge;
    if (t >= 1) {
      scene.remove(b.mesh);
      b.mesh.geometry.dispose();
      b.mesh.material.dispose();
      impactBursts.splice(i, 1);
    } else {
      b.mesh.scale.setScalar(1 + t * b.maxScale);
      b.mesh.material.opacity = (1 - t) * 0.85;
    }
  }

  // Broadcast Camera Tracking + Smash Zoom-Punch & Shake
  cameraZoomPunch = Math.max(0, cameraZoomPunch - dt * 1.8);
  const targetCamX = player.pos.x * 0.28;
  const targetCamZ = camBasePos.z + (player.pos.z - 3.2) * 0.12 - cameraZoomPunch;
  camera.position.x += (targetCamX - camera.position.x) * Math.min(1, dt * 4.8);
  camera.position.z += (targetCamZ - camera.position.z) * Math.min(1, dt * 5.2);
  camera.position.y = camBasePos.y - cameraZoomPunch * 0.25;

  if (cameraShake > 0.001) {
    camera.position.x += (Math.random() * 2 - 1) * cameraShake;
    camera.position.y += (Math.random() * 2 - 1) * cameraShake;
    cameraShake = Math.max(0, cameraShake - dt * 1.45);
  }
  camera.lookAt(player.pos.x * 0.14, 1.15, -1.2);

  // Stamina & Timers
  staminaFill.style.width = `${Math.round(player.stamina)}%`;
  staminaFill.style.background =
    player.stamina < 25
      ? 'linear-gradient(90deg, #ef4444, #f97316)'
      : 'linear-gradient(90deg, #10b981, #22d3ee)';

  if (toastTimer > 0) {
    toastTimer -= dt;
    if (toastTimer <= 0) timingToast.classList.add('hidden');
  }
  if (telemetryTimer > 0) {
    telemetryTimer -= dt;
    if (telemetryTimer <= 0) telemetryEl.classList.add('hidden');
  }

  renderer.render(scene, camera);
}

// Initialize UI & Preview Positions
renderRosterMenu();
player.resetPosition(0.95, COURT.SHORT_SERVICE + 0.48);
aiChar.resetPosition(-0.95, -(COURT.SHORT_SERVICE + 1.15));
shuttle.placeForServe(new THREE.Vector3(player.pos.x + 0.18, 1.02, player.pos.z - 0.36), true);
updateScoreUI();
requestAnimationFrame(animate);

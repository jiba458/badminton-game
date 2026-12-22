import * as THREE from 'three';
import './style.css';
import {
  COURT,
  PHYSICS,
  SHOT_TYPES,
  SHOT_META,
  DIFFICULTY_PRESETS,
  RALLY_PACE_PRESETS,
  SMASH_CHARGE,
} from './constants.js';
import { LEGEND_ROSTER, getLegendById } from './roster.js';
import { SoundManager } from './audio.js';
import { buildArena } from './arena.js';
import { Shuttlecock } from './shuttlecock.js';
import { BadmintonPlayer } from './player.js';
import { solveShotVelocity } from './shotSolver.js';
import { BadmintonAI } from './ai.js';
import { MultiplayerClient } from './network.js';

// ---------- DOM Elements ----------
const canvas = document.getElementById('game-canvas');
const slowmoVignette = document.getElementById('slowmo-vignette');
const smashChargeHud = document.getElementById('smash-charge-hud');
const chargeZoneLabel = document.getElementById('charge-zone-label');
const chargeKmhPreview = document.getElementById('charge-kmh-preview');
const chargeFillEl = document.getElementById('charge-fill');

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
const netPingBadge = document.getElementById('net-ping-badge');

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

// Character selection & Online Lobby DOM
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

const singleModePanel = document.getElementById('single-mode-panel');
const onlineModePanel = document.getElementById('online-mode-panel');
const onlineStatusPill = document.getElementById('online-status-pill');
const inputWsUrl = document.getElementById('input-ws-url');
const btnCreateRoom = document.getElementById('btn-create-room');
const inputRoomCode = document.getElementById('input-room-code');
const btnJoinRoom = document.getElementById('btn-join-room');
const lobbyRoomBox = document.getElementById('lobby-room-box');
const lobbyCodeDisplay = document.getElementById('lobby-code-display');
const lobbyRoleTag = document.getElementById('lobby-role-tag');
const lobbyYouName = document.getElementById('lobby-you-name');
const lobbyPeerName = document.getElementById('lobby-peer-name');
const onlineMsg = document.getElementById('online-msg');

// ---------- Three.js Setup ----------
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;

const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 130);
const camBasePos = new THREE.Vector3(0, 6.65, 14.75);
camera.position.copy(camBasePos);
camera.lookAt(0, 0.92, -0.45);

const arena = buildArena(scene);
const sound = new SoundManager();
const shuttle = new Shuttlecock(scene);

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

// ---------- Aiming Reticle ----------
const aimReticle = new THREE.Group();
const aimRingMat = new THREE.MeshBasicMaterial({
  color: '#38bdf8',
  transparent: true,
  opacity: 0.82,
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

// ---------- Impact Burst VFX ----------
const impactBursts = [];
function spawnImpactBurst(pos, colorHex, scale = 1.0) {
  const mesh = new THREE.Mesh(
    new THREE.RingGeometry(0.08, 0.16, 24),
    new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  mesh.position.copy(pos);
  mesh.lookAt(camera.position);
  scene.add(mesh);
  impactBursts.push({ mesh, age: 0, maxAge: 0.28, maxScale: 3.3 * scale });
}

// ---------- Game Mode, Pace, Charge & Multiplayer State ----------
let playMode = 'single'; // 'single' | 'online'
let difficulty = 'medium';
let paceKey = 'arcade';  // Default: 'arcade' (0.70x shuttle flight pace for maximum rally enjoyment!)
let targetPoints = 11;
let scorePlayer = 0;
let scoreAi = 0;
let server = 'player';   // 'player' | 'ai' ('ai' represents remote human peer in Online mode)
let gameState = 'MENU';
let rallyHits = 0;
let stateTimer = 0;
let hitStopTimer = 0;    // Crisp 55ms impact freeze on MAX Charged Jump Smash!
let cameraShake = 0;
let cameraZoomPunch = 0;
let toastTimer = 0;
let telemetryTimer = 0;

// Jump-Smash Charge State (Two-stage: Ground Pre-Charge while positioning -> Airborne Leap & Slow-Mo at strike window)
let smashCharging = false;
let smashAirborne = false;
let smashChargeStyle = 'FOREHAND';
let smashChargeRatio = 0;
let smashChargeAutoFired = false;
let spaceConsumedThisShot = false;

// Online Multiplayer State
let remotePeerState = null;
let netStateSendAccum = 0;
let pendingRemoteFloorFallback = 0;

const keys = new Set();
const mouseNDC = new THREE.Vector2(0, 0);
const raycaster = new THREE.Raycaster();
const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const aimWorldPos = new THREE.Vector3(0, 0, -4.5);
let bufferedAction = null; // { type: 'LEFT'|'RIGHT'|'SPACE', timer: number, chargeInfo?: object }

// ---------- Multiplayer Client Setup ----------
const net = new MultiplayerClient({
  onRoomCreated(code) {
    onlineStatusPill.textContent = `房间 ${code} · 等待对手`;
    lobbyRoomBox.classList.remove('hidden');
    lobbyCodeDisplay.textContent = code;
    lobbyRoleTag.textContent = '房主 (先发球)';
    onlineMsg.textContent = `房间创建成功！把 4 位房间码 [${code}] 发给好友（或在新标签页打开本页输入该房间码）即可开打。`;
    refreshLobbyPreview();
  },
  onRoomJoined(msg) {
    selectedAiId = msg.peerLegend || 'lindan';
    aiChar.applyLegend(getLegendById(selectedAiId));
    if (msg.targetPoints) setTargetPointsUI(msg.targetPoints);
    if (msg.paceKey) setPaceUI(msg.paceKey);
    onlineStatusPill.textContent = `已入房 ${msg.code}`;
    lobbyRoomBox.classList.remove('hidden');
    lobbyCodeDisplay.textContent = msg.code;
    lobbyRoleTag.textContent = '挑战者';
    onlineMsg.textContent = '已连接房主！你可以随时在左侧切换出战球星，等待房主点击下方按钮开赛。';
    renderRosterMenu();
    refreshLobbyPreview();
  },
  onPeerJoined(msg) {
    selectedAiId = msg.peerLegend || 'leechongwei';
    aiChar.applyLegend(getLegendById(selectedAiId));
    onlineStatusPill.textContent = `房间 ${net.roomCode} · 已就绪`;
    onlineMsg.textContent = '对手已进入房间！点击下方“开始联机对决”立即开球！';
    sound.init();
    sound.play('whistle', 0.4, 0.05);
    renderRosterMenu();
    refreshLobbyPreview();
  },
  onRoomError(errMsg) {
    onlineMsg.textContent = `❌ ${errMsg}`;
  },
  onLobbySync(msg) {
    if (msg.peerLegend) {
      selectedAiId = msg.peerLegend;
      aiChar.applyLegend(getLegendById(selectedAiId));
    }
    if (msg.targetPoints) setTargetPointsUI(msg.targetPoints);
    if (msg.paceKey) setPaceUI(msg.paceKey);
    renderRosterMenu();
    refreshLobbyPreview();
  },
  onMatchStart(msg) {
    const myLegendId = net.role === 'host' ? msg.hostLegend : msg.guestLegend;
    const oppLegendId = net.role === 'host' ? msg.guestLegend : msg.hostLegend;
    selectedPlayerId = myLegendId;
    selectedAiId = oppLegendId;
    if (msg.targetPoints) setTargetPointsUI(msg.targetPoints);
    if (msg.paceKey) setPaceUI(msg.paceKey);
    startOnlineMatch(net.role === 'host' ? 'player' : 'ai');
  },
  onPeerLeft(reason) {
    onlineStatusPill.textContent = '对手已断开';
    onlineMsg.textContent = `⚠️ ${reason || '对手已断开连接'}`;
    refreshLobbyPreview();
    if (playMode === 'online' && gameState !== 'MENU') {
      showBanner('对手已离线', '点击右上角菜单返回联机大厅', 0);
      gameState = 'MATCH_OVER';
    }
  },
  onPing(ms) {
    netPingBadge.textContent = `${ms < 60 ? '🟢' : ms < 130 ? '🟡' : '🔴'} ${ms}ms`;
  },
  onRelay(data) {
    handleOnlineRelay(data);
  },
});

function refreshLobbyPreview() {
  const pLeg = getLegendById(selectedPlayerId);
  const aLeg = getLegendById(selectedAiId);
  lobbyYouName.textContent = `你：${pLeg.name}`;
  lobbyPeerName.textContent = net.peerJoined ? `对手：${aLeg.name}` : '等待好友加入...';

  if (playMode === 'online') {
    if (!net.roomCode) {
      btnStartGame.textContent = '请先创建或加入房间';
      btnStartGame.disabled = true;
    } else if (!net.peerJoined) {
      btnStartGame.textContent = '等待好友加入房间...';
      btnStartGame.disabled = true;
    } else if (net.role === 'guest') {
      btnStartGame.textContent = '已就绪 · 等待房主开始比赛';
      btnStartGame.disabled = true;
    } else {
      btnStartGame.textContent = '开始 1v1 联机对决';
      btnStartGame.disabled = false;
    }
  } else {
    btnStartGame.textContent = '开始巅峰对决';
    btnStartGame.disabled = false;
  }
}

function setTargetPointsUI(pts) {
  targetPoints = Number(pts);
  document.querySelectorAll('#points-group button').forEach((b) => {
    b.classList.toggle('active', Number(b.dataset.pts) === targetPoints);
  });
  updateScoreUI();
}

function setPaceUI(pk) {
  if (!RALLY_PACE_PRESETS[pk]) return;
  paceKey = pk;
  document.querySelectorAll('#pace-group button').forEach((b) => {
    b.classList.toggle('active', b.dataset.pace === paceKey);
  });
  updateScoreUI();
}

// ---------- Handle Incoming Online 1v1 Packets ----------
function handleOnlineRelay(data) {
  if (!data || playMode !== 'online') return;

  switch (data.kind) {
    case 'STATE':
      remotePeerState = data;
      break;

    case 'SWING':
      aiChar.triggerSwing(data.style, {
        doJump: data.doJump,
        doLunge: data.doLunge,
        lungeDepth: data.lungeDepth,
        ribbonColor: data.ribbonColor,
        fromChargedCoil: data.fromChargedCoil,
      });
      break;

    case 'SHOT': {
      pendingRemoteFloorFallback = 0;
      const startPos = new THREE.Vector3(data.sx, data.sy, data.sz);
      const vel = new THREE.Vector3(data.vx, data.vy, data.vz);
      const meta = SHOT_META[data.shotType] || SHOT_META[SHOT_TYPES.CLEAR];
      const trailColor = data.isMaxSmash ? '#fde047' : data.isSignature ? '#fbbf24' : meta.color;

      shuttle.launch(startPos, vel, 'ai', data.shotType, trailColor, {
        dragMul: data.dragMul,
        isMaxSmash: data.isMaxSmash,
      });

      const isHeavy =
        data.shotType === SHOT_TYPES.SMASH ||
        data.shotType === SHOT_TYPES.ROUND_HEAD_SMASH ||
        data.shotType === SHOT_TYPES.BACKHAND_SMASH ||
        data.shotType === SHOT_TYPES.NET_KILL ||
        data.shotType === SHOT_TYPES.STICK_SMASH;

      sound.play(
        isHeavy
          ? 'smash'
          : data.shotType.includes('DROP') || data.shotType.includes('NET') || data.shotType === SHOT_TYPES.SMASH_BLOCK
            ? 'drop'
            : 'clear',
        0.85
      );
      spawnImpactBurst(startPos, trailColor, data.isMaxSmash ? 1.7 : isHeavy ? 1.3 : 0.85);
      player.triggerSplitStep();
      spaceConsumedThisShot = false;

      rallyHits = data.rallyHits || rallyHits + 1;
      gameState = 'RALLY';
      showTelemetry(data.shotType, data.launchSpeedMps, data.isSignature, data.isMaxSmash);
      updateScoreUI();
      break;
    }

    case 'POINT': {
      pendingRemoteFloorFallback = 0;
      // Remote peer reported point result (winner is from sender's perspective: 'me' -> 'ai', 'you' -> 'player')
      const localWinner = data.winner === 'you' ? 'player' : 'ai';
      applyPointResult(localWinner, data.reason);
      break;
    }
  }
}

// ---------- Roster UI ----------
function renderRosterMenu() {
  const pLegend = getLegendById(selectedPlayerId);
  const aLegend = getLegendById(selectedAiId);

  playerCharGrid.innerHTML = '';
  aiCharGrid.innerHTML = '';

  LEGEND_ROSTER.forEach((leg) => {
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
      if (playMode === 'online') net.syncLobby({ legendId: leg.id });
      renderRosterMenu();
      refreshLobbyPreview();
      updateScoreUI();
    });
    playerCharGrid.appendChild(pBtn);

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
      if (playMode === 'online') return;
      selectedAiId = leg.id;
      aiChar.applyLegend(leg);
      renderRosterMenu();
      updateScoreUI();
    });
    aiCharGrid.appendChild(aBtn);
  });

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
  const paceCfg = RALLY_PACE_PRESETS[paceKey] || RALLY_PACE_PRESETS.arcade;

  scorePlayerEl.textContent = String(scorePlayer);
  scoreAiEl.textContent = String(scoreAi);
  serveDotPlayer.classList.toggle('active', server === 'player');
  serveDotAi.classList.toggle('active', server === 'ai');

  chipPlayerEl.style.background = pLegend.appearance.jerseyPrimary;
  chipAiEl.style.background = aLegend.appearance.jerseyPrimary;
  playerNameLabel.textContent = `${pLegend.name} (你)`;
  aiNameLabel.textContent =
    playMode === 'online'
      ? `${aLegend.name} (联机对手)`
      : `${aLegend.name} (${DIFFICULTY_PRESETS[difficulty].label})`;
  staminaCharTag.textContent = `${pLegend.name} · 体能`;

  netPingBadge.classList.toggle('hidden', playMode !== 'online' || !net.connected);
  rallyBadgeEl.textContent = `回合 ${rallyHits}`;
  matchMetaEl.textContent = `${targetPoints}分 · ${paceCfg.label}`;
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
  timingToast.className = level;
  toastTimer = 0.95;
}

function computeRadarKmh(shotType, launchSpeedMps) {
  const meta = SHOT_META[shotType] || SHOT_META[SHOT_TYPES.CLEAR];
  return Math.round(launchSpeedMps * meta.radarMul);
}

function showTelemetry(shotType, launchSpeedMps, isSignature = false, isMaxSmash = false) {
  const meta = SHOT_META[shotType] || SHOT_META[SHOT_TYPES.CLEAR];
  const kmh = computeRadarKmh(shotType, launchSpeedMps);
  const showBadge = isMaxSmash || isSignature;
  telemetrySigEl.classList.toggle('hidden', !showBadge);
  if (showBadge) {
    telemetrySigEl.textContent = isMaxSmash ? '⚡ MAX 必杀' : '★ 招牌技';
  }
  telemetryTypeEl.textContent = `${meta.cn} ${meta.en}`;
  telemetrySpeedEl.textContent = `${kmh} km/h`;
  telemetryEl.style.borderLeftColor = isMaxSmash ? '#fde047' : isSignature ? '#f59e0b' : meta.color;
  telemetryEl.classList.remove('hidden');
  telemetryTimer = 2.2;
  return kmh;
}

function cancelActiveCharge() {
  smashCharging = false;
  smashAirborne = false;
  smashChargeRatio = 0;
  smashChargeAutoFired = false;
  player.cancelSmashCharge();
  smashChargeHud.classList.add('hidden');
  slowmoVignette.classList.add('hidden');
}

function startNewSingleMatch() {
  playMode = 'single';
  sound.init();
  scorePlayer = 0;
  scoreAi = 0;
  server = 'player';
  rallyHits = 0;
  cancelActiveCharge();
  player.applyLegend(getLegendById(selectedPlayerId));
  aiChar.applyLegend(getLegendById(selectedAiId));
  ai.setDifficulty(difficulty);
  menuOverlay.classList.add('hidden');
  centerBanner.classList.add('hidden');
  setupServe();
  sound.play('whistle', 0.65, 0.02);
}

function startOnlineMatch(initialServer) {
  playMode = 'online';
  sound.init();
  scorePlayer = 0;
  scoreAi = 0;
  server = initialServer;
  rallyHits = 0;
  remotePeerState = null;
  pendingRemoteFloorFallback = 0;
  cancelActiveCharge();
  player.applyLegend(getLegendById(selectedPlayerId));
  aiChar.applyLegend(getLegendById(selectedAiId));
  menuOverlay.classList.add('hidden');
  centerBanner.classList.add('hidden');
  setupServe();
  sound.play('whistle', 0.65, 0.02);
}

function setupServe() {
  rallyHits = 0;
  bufferedAction = null;
  pendingRemoteFloorFallback = 0;
  cancelActiveCharge();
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
    ai.serveDelay = 0.9;
    gameState = 'AI_SERVE';
    servePrompt.classList.add('hidden');
  }
  updateScoreUI();
}

function applyPointResult(winner, reasonText) {
  if (gameState !== 'RALLY') return;
  gameState = 'POINT_PAUSE';
  stateTimer = 1.75;
  servePrompt.classList.add('hidden');
  cancelActiveCharge();

  if (winner === 'player') {
    scorePlayer += 1;
    server = 'player';
    arena.triggerCrowdCheer(1.6);
    sound.play('applause', 0.65, 0.05);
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
    showBanner(winTitle, `最终比分 ${scorePlayer} : ${scoreAi} · 点击右上角“重开”或“模式/选人”`, 0);
    arena.triggerCrowdCheer(3.0);
    sound.play('applause', 0.85, 0.04);
  } else {
    const who = winner === 'player' ? `${player.legend.name}得分！` : `${aiChar.legend.name}得分`;
    showBanner(reasonText, `${who}  (${scorePlayer} - ${scoreAi})`, 1.55);
  }
}

function awardPointAuthoritative(winner, reasonText) {
  if (gameState !== 'RALLY') return;
  if (playMode === 'online') {
    // Notify remote peer (from our perspective: 'me' = we won, 'you' = peer won)
    net.sendRelay({
      kind: 'POINT',
      winner: winner === 'player' ? 'me' : 'you',
      reason: reasonText,
    });
  }
  applyPointResult(winner, reasonText);
}

// ---------- Broadcast Local Shot to Online Peer ----------
function broadcastOnlineShot(startPos, solved, shotType, swingAnim, swingOpts, isSignature, isMaxSmash) {
  if (playMode !== 'online') return;
  net.sendRelay({
    kind: 'SWING',
    style: swingAnim,
    doJump: swingOpts.doJump,
    doLunge: swingOpts.doLunge,
    lungeDepth: swingOpts.lungeDepth,
    ribbonColor: swingOpts.ribbonColor,
    fromChargedCoil: swingOpts.fromChargedCoil,
  });
  // Rotate 180 degrees around center of net (x -> -x, z -> -z) for symmetric rear-court view!
  net.sendRelay({
    kind: 'SHOT',
    sx: -startPos.x,
    sy: startPos.y,
    sz: -startPos.z,
    vx: -solved.velocity.x,
    vy: solved.velocity.y,
    vz: -solved.velocity.z,
    shotType,
    dragMul: solved.dragMul,
    launchSpeedMps: solved.launchSpeedMps,
    isSignature,
    isMaxSmash,
    rallyHits,
  });
}

// ---------- Player Shot & Jump-Smash Charge Execution ----------
function executePlayerServe(isShort) {
  const bonuses = player.legend.bonuses || {};
  const isFlickDeception = !isShort && keys.has('KeyE');
  const shotType = isShort
    ? SHOT_TYPES.SERVE_SHORT
    : isFlickDeception
      ? SHOT_TYPES.FAST_CLEAR
      : SHOT_TYPES.SERVE_HIGH;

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

  const serveAnim = isShort || isFlickDeception ? 'SERVE_SHORT_BACKHAND' : 'SERVE_HIGH_FOREHAND';
  const swingOpts = { ribbonColor: meta.color };
  player.triggerSwing(serveAnim, swingOpts);
  shuttle.launch(startPos, solved.velocity, 'player', shotType, meta.color, { dragMul: solved.dragMul });

  sound.play(isShort ? 'drop' : 'clear', 0.85);
  spawnImpactBurst(startPos, meta.color, 0.8);

  rallyHits = 1;
  gameState = 'RALLY';
  servePrompt.classList.add('hidden');
  const kmh = showTelemetry(shotType, solved.launchSpeedMps, false, false);

  if (playMode === 'single') {
    ai.onPlayerHit(shuttle, isFlickDeception ? 0.14 : 0, { radarKmh: kmh });
  } else {
    broadcastOnlineShot(startPos, solved, shotType, serveAnim, swingOpts, false, false);
  }
  updateScoreUI();
}

/**
 * Initiates Two-Stage Jump-Smash Charge when player presses/holds Space on an incoming ball:
 *  - Stage 1 (Pre-Charge): If ball is still far away, allows full-speed running to landing spot while pre-charging.
 *  - Stage 2 (Airborne Leap): Automatically leaps into coiled Shrimp-Arch pose & bullet-time as ball enters strike zone!
 */
function tryBeginJumpSmashCharge() {
  if (
    gameState !== 'RALLY' ||
    !shuttle.inFlight ||
    shuttle.lastHitter === 'player' ||
    spaceConsumedThisShot
  ) {
    return false;
  }
  // Holding E + Space triggers instant compact Stick Smash
  if (keys.has('KeyE')) return false;

  const sPos = shuttle.pos;
  const bonuses = player.legend.bonuses || {};
  const maxReach = bonuses.reachRadius || 1.64;
  const horizDist = Math.hypot(sPos.x - player.pos.x, sPos.z - player.pos.z);

  // Instant Front-Court Net Kill or Very Low Passive Rescue shouldn't enter jump charge — fire immediately!
  if (sPos.z < 2.05 && sPos.y >= 1.45 && horizDist <= maxReach * 1.05) {
    return false;
  }
  if (sPos.y < 1.08 && shuttle.vel.y <= 0 && horizDist <= maxReach * 1.05) {
    return false;
  }

  // Engage charge on any mid/backcourt incoming ball (or any ball currently above net height!)
  const isSmashableBall =
    shuttle.predictedLanding.z >= 1.65 ||
    (horizDist <= maxReach * 1.25 && sPos.y >= 1.25);

  if (!isSmashableBall) return false;

  const localShuttleX = -(sPos.x - player.pos.x);
  const backhandOffset = localShuttleX * player.handDir;
  const roundHeadLimit = bonuses.roundHeadRange ?? 0.72;

  smashChargeStyle = 'FOREHAND';
  if (backhandOffset > roundHeadLimit && bonuses.canBackhandSmash) {
    smashChargeStyle = 'BACKHAND';
  } else if (backhandOffset > 0.20) {
    smashChargeStyle = 'ROUND_HEAD';
  }

  smashCharging = true;
  smashChargeRatio = 0.08;
  smashChargeAutoFired = false;

  // Jump immediately if shuttle is already approaching strike zone; otherwise pre-charge while running!
  if (horizDist <= maxReach * 1.75 && sPos.z >= 0.0 && sPos.y >= 1.18) {
    smashAirborne = true;
    player.startSmashCharge(smashChargeStyle);
  } else {
    smashAirborne = false;
  }

  smashChargeHud.classList.remove('hidden');
  return true;
}

function tryExecutePlayerSwing(actionType, chargeInfo = null) {
  if (gameState === 'PLAYER_SERVE') {
    executePlayerServe(actionType === 'RIGHT');
    return true;
  }

  if (gameState !== 'RALLY' || !shuttle.inFlight || shuttle.lastHitter === 'player') {
    return false;
  }

  if (shuttle.pos.z < -0.14) return false;

  const bonuses = player.legend.bonuses || {};
  // Generous airborne strike envelope when unleashing a Charged Jump Smash!
  const reachBoost = chargeInfo ? 1.24 : 1.0;
  const maxReach = (bonuses.reachRadius || 1.64) * reachBoost;
  const maxReachH = (bonuses.maxReachHeight || 3.45) + (chargeInfo ? 0.45 : 0);

  const horizDist = Math.hypot(shuttle.pos.x - player.pos.x, shuttle.pos.z - player.pos.z);
  const vertOK = shuttle.pos.y >= 0.20 && shuttle.pos.y <= maxReachH;

  if (horizDist > maxReach || !vertOK) {
    return false;
  }

  const sweetRadius = maxReach * 0.60;
  const distPenalty = Math.max(0, (horizDist - sweetRadius) / (maxReach - sweetRadius));
  const lowPenalty = !chargeInfo && shuttle.pos.y < 0.82 ? (0.82 - shuttle.pos.y) * 0.52 : 0;
  const quality = THREE.MathUtils.clamp(1.0 - distPenalty * 0.40 - lowPenalty, 0.42, 1.0);

  let timingLabel = quality >= 0.82 ? 'PERFECT!' : quality >= 0.60 ? 'GREAT' : 'STRETCHED 被动';
  let timingClass = quality >= 0.82 ? 'perfect' : quality >= 0.60 ? 'good' : 'weak';

  const isFinesseMod = keys.has('KeyE');
  const rawShuttleY = shuttle.pos.y;
  const sPos = shuttle.pos.clone();
  // Elevate effective smash contact height when executing a Charged Jump Smash so it NEVER turns into a clear/lift!
  if (chargeInfo && rawShuttleY >= 0.98) {
    sPos.y = Math.max(sPos.y, 2.22 + Math.max(player.jumpY, 0.25) * 0.85);
  }

  const localShuttleX = -(sPos.x - player.pos.x);
  const backhandOffset = localShuttleX * player.handDir;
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

  // --- DEDICATED CHARGED JUMP-SMASH OVERRIDE (100% Guaranteed Smash — Never degrades into High Clear!) ---
  if (actionType === 'SPACE' && chargeInfo && rawShuttleY >= 0.98) {
    doJump = true;
    doLunge = false;
    if (player.stamina > 8) {
      player.stamina = Math.max(0, player.stamina - 11 * (bonuses.staminaDrainMul ?? 1));
    }
    if (backhandOffset > roundHeadLimit && bonuses.canBackhandSmash) {
      shotType = SHOT_TYPES.BACKHAND_SMASH;
      swingAnim = 'BACKHAND_SMASH';
      tz = THREE.MathUtils.clamp(tz, -5.4, -2.0);
      isSignature = true;
    } else if (backhandOffset > 0.20) {
      shotType = SHOT_TYPES.ROUND_HEAD_SMASH;
      swingAnim = 'ROUND_HEAD_SMASH';
      tz = THREE.MathUtils.clamp(tz, -5.5, -1.95);
      if (player.legend.id === 'lindan') isSignature = true;
    } else {
      shotType = SHOT_TYPES.SMASH;
      swingAnim = 'JUMP_SMASH';
      const minSmashZ = player.legend.id === 'axelsen' ? -1.72 : -1.95;
      tz = THREE.MathUtils.clamp(tz, -5.6, minSmashZ);
      if (player.legend.id === 'axelsen') isSignature = true;
    }
  } else if (sPos.z < 2.35 && !chargeInfo) {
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
  } else if (incomingIsSmash && sPos.y < 1.62 && !chargeInfo) {
    if (actionType === 'RIGHT') {
      shotType = SHOT_TYPES.SMASH_BLOCK;
      swingAnim = 'NET_LUNGE_FINESSE';
      doLunge = true;
      tz = THREE.MathUtils.clamp(tz, -1.85, -0.75);
      if (player.legend.id === 'chenlong') isSignature = true;
    } else if (actionType === 'LEFT' && sPos.y >= 1.08 && (isFinesseMod || aimWorldPos.z > -4.6)) {
      shotType = SHOT_TYPES.DRIVE;
      swingAnim = backhandOffset > 0.2 ? 'BACKHAND_WHIP' : 'FLAT_DRIVE';
      tz = THREE.MathUtils.clamp(tz, -5.5, -3.2);
    } else {
      shotType = SHOT_TYPES.LIFT;
      swingAnim = 'UNDERHAND_LIFT';
      tz = THREE.MathUtils.clamp(tz, -COURT.HALF_LENGTH + 0.22, -5.1);
    }
  } else if (backhandOffset > roundHeadLimit && sPos.y >= 1.05) {
    if (actionType === 'SPACE') {
      if (bonuses.canBackhandSmash && sPos.y >= 1.35) {
        shotType = SHOT_TYPES.BACKHAND_SMASH;
        swingAnim = 'BACKHAND_SMASH';
        doJump = player.stamina > 10;
        if (doJump) player.stamina = Math.max(0, player.stamina - 11);
        tz = THREE.MathUtils.clamp(tz, -5.3, -2.1);
        isSignature = true;
      } else if (sPos.y >= 1.42 && backhandOffset <= roundHeadLimit + 0.65) {
        // Stretch round-the-head stick smash instead of turning Space into a passive clear!
        shotType = SHOT_TYPES.STICK_SMASH;
        swingAnim = 'ROUND_HEAD_SMASH';
        tz = THREE.MathUtils.clamp(tz, -5.2, -2.3);
      } else {
        shotType = SHOT_TYPES.DRIVE;
        swingAnim = 'BACKHAND_WHIP';
        tz = THREE.MathUtils.clamp(tz, -5.5, -3.0);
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
  } else {
    const isRoundHead = backhandOffset > 0.22;

    if (actionType === 'SPACE') {
      if (sPos.y >= 1.16) {
        if (isFinesseMod || (!chargeInfo && sPos.y < 1.72)) {
          shotType = SHOT_TYPES.STICK_SMASH;
          swingAnim = 'STICK_SMASH';
          doJump = sPos.y >= 1.95 && player.stamina > 8;
          if (doJump) player.stamina = Math.max(0, player.stamina - 7);
          tz = THREE.MathUtils.clamp(tz, -5.2, -2.2);
          if (player.legend.id === 'leechongwei') isSignature = true;
        } else if (isRoundHead) {
          shotType = SHOT_TYPES.ROUND_HEAD_SMASH;
          swingAnim = 'ROUND_HEAD_SMASH';
          doJump = player.stamina > 10;
          if (doJump) player.stamina = Math.max(0, player.stamina - 12 * (bonuses.staminaDrainMul ?? 1));
          tz = THREE.MathUtils.clamp(tz, -5.5, -2.0);
          if (player.legend.id === 'lindan') isSignature = true;
        } else {
          shotType = SHOT_TYPES.SMASH;
          swingAnim = 'JUMP_SMASH';
          doJump = player.stamina > 10;
          if (doJump) player.stamina = Math.max(0, player.stamina - 12 * (bonuses.staminaDrainMul ?? 1));
          const minSmashZ = player.legend.id === 'axelsen' ? -1.75 : -2.05;
          tz = THREE.MathUtils.clamp(tz, -5.6, minSmashZ);
          if (player.legend.id === 'axelsen') isSignature = true;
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

  const scatter = (1 - quality) * (chargeInfo?.isMaxSweet ? 0.25 : 0.75);
  tx += (Math.random() * 2 - 1) * scatter;
  tz += (Math.random() * 2 - 1) * scatter;

  const meta = SHOT_META[shotType] || SHOT_META[SHOT_TYPES.CLEAR];
  const solved = solveShotVelocity(sPos, tx, tz, shotType, quality, bonuses, chargeInfo);
  const isMaxSmash = Boolean(solved.isMaxSweet);

  const ribbonColor = isMaxSmash ? '#fde047' : isSignature ? '#fbbf24' : meta.color;
  const swingOpts = {
    doJump,
    doLunge: !doJump && doLunge,
    lungeDepth: horizDist / maxReach,
    ribbonColor,
    fromChargedCoil: Boolean(chargeInfo),
  };
  player.triggerSwing(swingAnim, swingOpts);

  shuttle.launch(sPos, solved.velocity, 'player', shotType, ribbonColor, {
    dragMul: solved.dragMul,
    tightTumble: quality > 0.75,
    isMaxSmash,
  });

  spaceConsumedThisShot = true;
  cancelActiveCharge();

  const isHeavyHit =
    shotType === SHOT_TYPES.SMASH ||
    shotType === SHOT_TYPES.ROUND_HEAD_SMASH ||
    shotType === SHOT_TYPES.BACKHAND_SMASH ||
    shotType === SHOT_TYPES.NET_KILL;

  if (quality < 0.50) {
    sound.play('frame', 0.82);
  } else if (isHeavyHit || shotType === SHOT_TYPES.STICK_SMASH) {
    sound.play('smash', isMaxSmash ? 1.15 : isHeavyHit ? 1.0 : 0.88, isMaxSmash ? 0.02 : 0.06);
    cameraShake = isMaxSmash ? 0.34 : isSignature ? 0.24 : 0.16;
    cameraZoomPunch = isMaxSmash ? 0.52 : isSignature ? 0.35 : 0.20;
    // Crisp 55ms impact Hit-Stop on MAX Charged Thunderbolt in single-player!
    if (isMaxSmash && playMode === 'single') {
      hitStopTimer = 0.055;
    }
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

  spawnImpactBurst(sPos, ribbonColor, isMaxSmash ? 2.1 : isHeavyHit ? 1.45 : 0.95);
  if (isMaxSmash) {
    spawnImpactBurst(sPos, '#ff2e63', 1.35); // Dual shockwave ring!
  }

  const radarKmh = showTelemetry(shotType, solved.launchSpeedMps, isSignature && quality >= 0.70, isMaxSmash);

  if (isMaxSmash) {
    showTimingToast(`⚡ MAX 超限暴杀 · ${radarKmh} km/h!`, 'maxsmash');
  } else if (solved.isOvercharged) {
    showTimingToast('蓄力过晚 OVERCHARGED', 'weak');
  } else if (isSignature && quality >= 0.72) {
    showTimingToast(`★ ${player.legend.signature.name} · ${meta.cn}`, 'signature');
  } else {
    showTimingToast(`${meta.cn} · ${timingLabel}`, timingClass);
  }

  rallyHits += 1;
  if (playMode === 'single') {
    ai.onPlayerHit(shuttle, extraDeception, { radarKmh, isMaxSweet: isMaxSmash, shotType });
  } else {
    broadcastOnlineShot(sPos, solved, shotType, swingAnim, swingOpts, isSignature, isMaxSmash);
  }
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
  // Allow typing inside Online Room Code / Server inputs!
  if (document.activeElement && document.activeElement.tagName === 'INPUT') {
    return;
  }

  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
    e.preventDefault();
  }
  keys.add(e.code);

  if (e.code === 'Space' && !e.repeat) {
    if (!menuOverlay.classList.contains('hidden')) return;
    sound.init();
    // Try starting Airborne Jump-Smash Charge first; otherwise instant swing / buffer!
    if (!tryBeginJumpSmashCharge()) {
      if (!tryExecutePlayerSwing('SPACE', null)) {
        bufferedAction = { type: 'SPACE', timer: 0.24, chargeInfo: null };
      }
    }
  }
  if (e.code === 'Escape' && gameState !== 'MENU') {
    cancelActiveCharge();
    menuOverlay.classList.toggle('hidden');
  }
});

window.addEventListener('keyup', (e) => {
  keys.delete(e.code);

  if (e.code === 'Space' && smashCharging && !smashChargeAutoFired) {
    const effectiveRatio = Math.max(0.25, Math.min(0.98, smashChargeRatio));
    const lockedCharge = {
      ratio: effectiveRatio,
      isMaxSweet:
        smashChargeRatio >= SMASH_CHARGE.SWEET_MIN && smashChargeRatio <= SMASH_CHARGE.SWEET_MAX,
    };
    spaceConsumedThisShot = true;
    if (!tryExecutePlayerSwing('SPACE', lockedCharge)) {
      // Released slightly before shuttle reached racket -> keep jump & buffer locked charge for 0.60s!
      if (!smashAirborne) {
        player.startSmashCharge(smashChargeStyle);
      }
      smashCharging = false;
      smashAirborne = false;
      smashChargeHud.classList.add('hidden');
      slowmoVignette.classList.add('hidden');
      bufferedAction = { type: 'SPACE', timer: 0.60, chargeInfo: lockedCharge };
    }
  }
});

canvas.addEventListener('mousemove', (e) => {
  const rect = canvas.getBoundingClientRect();
  mouseNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  mouseNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
});

canvas.addEventListener('mousedown', (e) => {
  if (!menuOverlay.classList.contains('hidden')) return;
  sound.init();
  cancelActiveCharge();
  const action = e.button === 2 ? 'RIGHT' : 'LEFT';
  if (!tryExecutePlayerSwing(action, null)) {
    bufferedAction = { type: action, timer: 0.24, chargeInfo: null };
  }
});

canvas.addEventListener('contextmenu', (e) => e.preventDefault());

// Mode Tabs (Single vs Online 1v1)
document.querySelectorAll('#mode-tabs button').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#mode-tabs button').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    playMode = btn.dataset.mode;
    singleModePanel.classList.toggle('hidden', playMode !== 'single');
    onlineModePanel.classList.toggle('hidden', playMode !== 'online');
    refreshLobbyPreview();
    updateScoreUI();
  });
});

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
    setTargetPointsUI(btn.dataset.pts);
    if (playMode === 'online') net.syncLobby({ targetPoints });
  });
});

document.querySelectorAll('#pace-group button').forEach((btn) => {
  btn.addEventListener('click', () => {
    setPaceUI(btn.dataset.pace);
    if (playMode === 'online') net.syncLobby({ paceKey });
  });
});

btnCreateRoom.addEventListener('click', async () => {
  onlineMsg.textContent = '正在连接联机房间服务器...';
  try {
    await net.createRoom(selectedPlayerId, targetPoints, paceKey, inputWsUrl.value);
  } catch (err) {
    onlineMsg.textContent = `❌ ${err.message}`;
  }
});

btnJoinRoom.addEventListener('click', async () => {
  const code = inputRoomCode.value.trim();
  if (code.length < 4) {
    onlineMsg.textContent = '⚠️ 请输入 4 位数字房间码';
    return;
  }
  onlineMsg.textContent = `正在加入房间 ${code}...`;
  try {
    await net.joinRoom(code, selectedPlayerId, inputWsUrl.value);
  } catch (err) {
    onlineMsg.textContent = `❌ ${err.message}`;
  }
});

btnStartGame.addEventListener('click', () => {
  if (playMode === 'online') {
    net.requestStartMatch();
  } else {
    startNewSingleMatch();
  }
});

btnRestart.addEventListener('click', () => {
  if (playMode === 'online') {
    if (net.role === 'host' && net.peerJoined) {
      net.requestStartMatch();
    } else {
      menuOverlay.classList.remove('hidden');
    }
  } else {
    startNewSingleMatch();
  }
});

btnMenu.addEventListener('click', () => {
  cancelActiveCharge();
  menuOverlay.classList.toggle('hidden');
});

btnSound.addEventListener('click', () => {
  const muted = sound.toggleMute();
  btnSound.textContent = muted ? '🔇' : '🔊';
});

// ---------- Floating 3D Charge Gauge Screen Projection ----------
const _projVec = new THREE.Vector3();
function updateSmashChargeHUD(wallDt) {
  // Continuously engage charge if user started holding Space slightly before shuttle became eligible!
  if (
    !smashCharging &&
    !spaceConsumedThisShot &&
    keys.has('Space') &&
    menuOverlay.classList.contains('hidden') &&
    gameState === 'RALLY' &&
    shuttle.inFlight &&
    shuttle.lastHitter !== 'player'
  ) {
    tryBeginJumpSmashCharge();
  }

  if (!smashCharging) return;

  const bonuses = player.legend?.bonuses || {};
  const maxReach = bonuses.reachRadius || 1.64;
  const horizDist = Math.hypot(shuttle.pos.x - player.pos.x, shuttle.pos.z - player.pos.z);

  // Update charge style dynamically as player moves around incoming shuttle!
  const localShuttleX = -(shuttle.pos.x - player.pos.x);
  const backhandOffset = localShuttleX * player.handDir;
  const roundHeadLimit = bonuses.roundHeadRange ?? 0.72;
  if (backhandOffset > roundHeadLimit && bonuses.canBackhandSmash) {
    smashChargeStyle = 'BACKHAND';
  } else if (backhandOffset > 0.20) {
    smashChargeStyle = 'ROUND_HEAD';
  } else {
    smashChargeStyle = 'FOREHAND';
  }

  // Transition Stage 1 (Ground Pre-Charge) -> Stage 2 (Airborne Leap) when shuttle approaches strike zone!
  if (!smashAirborne && horizDist <= maxReach * 1.75 && shuttle.pos.z >= 0.0 && shuttle.pos.y >= 1.15) {
    smashAirborne = true;
    player.startSmashCharge(smashChargeStyle);
  }
  if (smashAirborne) {
    player.chargeStyle = smashChargeStyle;
  }

  const smashStat = player.legend?.ratings?.smash ?? 92;
  const statFillBoost = 0.94 + (smashStat - 90) * 0.012;

  if (!smashAirborne) {
    // Stage 1: Smoothly pre-charge up to 48% while running at full speed to landing spot!
    smashChargeRatio = Math.min(0.48, smashChargeRatio + SMASH_CHARGE.FILL_RATE * 0.65 * wallDt);
  } else {
    // Stage 2: Airborne full charge through Golden MAX sweet spot (76%-95%) up to 100%!
    smashChargeRatio = Math.min(1.0, smashChargeRatio + SMASH_CHARGE.FILL_RATE * statFillBoost * wallDt);
    player.chargeRatio = smashChargeRatio;
  }

  const pct = Math.min(100, Math.round(smashChargeRatio * 100));
  chargeFillEl.style.width = `${pct}%`;

  const isSweet =
    smashAirborne &&
    smashChargeRatio >= SMASH_CHARGE.SWEET_MIN &&
    smashChargeRatio <= SMASH_CHARGE.SWEET_MAX;
  smashChargeHud.classList.toggle('max-zone', isSweet);

  const smashMul = bonuses.smashSpeedMul ?? 1.0;
  let estSpeed = THREE.MathUtils.lerp(30.5, 53.5, Math.min(1, smashChargeRatio));
  if (isSweet) estSpeed += 5.8;
  const estKmh = Math.round(estSpeed * smashMul * 6.95);

  chargeZoneLabel.textContent = !smashAirborne
    ? '蓄势移动 READY...'
    : isSweet
      ? '⚡ MAX 松手绝杀!'
      : smashChargeRatio >= 0.96
        ? '满蓄待发 FULL!'
        : '跳杀蓄力 CHARGE';
  chargeKmhPreview.textContent = `${estKmh} km/h`;

  // Project 3D position beside player onto 2D screen!
  _projVec.set(player.pos.x + 0.78, 1.55 + player.jumpY, player.pos.z);
  _projVec.project(camera);
  const sx = (_projVec.x * 0.5 + 0.5) * window.innerWidth;
  const sy = (-_projVec.y * 0.5 + 0.5) * window.innerHeight;
  smashChargeHud.style.left = `${THREE.MathUtils.clamp(sx, 105, window.innerWidth - 105)}px`;
  smashChargeHud.style.top = `${THREE.MathUtils.clamp(sy, 75, window.innerHeight - 95)}px`;

  // Stage 3 Protection: If user keeps holding Space at full charge (>= 96%), automatically fire a powerful
  // Jump Smash the moment the shuttle enters optimal strike range (NEVER expiring into a High Clear!)
  if (smashAirborne && smashChargeRatio >= 0.96 && !smashChargeAutoFired) {
    const fullHoldCharge = { ratio: 0.90, isMaxSweet: false };
    if (tryExecutePlayerSwing('SPACE', fullHoldCharge)) {
      smashChargeAutoFired = true;
    }
  }

  if (!shuttle.inFlight) {
    cancelActiveCharge();
  }
}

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

  if (smashCharging) {
    const isSweet =
      smashChargeRatio >= SMASH_CHARGE.SWEET_MIN && smashChargeRatio <= SMASH_CHARGE.SWEET_MAX;
    aimRingMat.color.set(isSweet ? '#fde047' : '#fb923c');
    aimReticle.scale.setScalar(isSweet ? 0.82 : 1.05 - smashChargeRatio * 0.2);
  } else {
    aimReticle.scale.setScalar(1.0);
    if (aimWorldPos.z > -2.05) {
      aimRingMat.color.set('#10b981');
    } else if (aimWorldPos.z > -4.6) {
      aimRingMat.color.set('#fbbf24');
    } else {
      aimRingMat.color.set('#38bdf8');
    }
  }
  aimReticle.visible = gameState === 'RALLY' || gameState === 'PLAYER_SERVE';
}

function animate(now) {
  requestAnimationFrame(animate);
  const wallDt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  const elapsed = now * 0.001;

  // Crisp 55ms Hit-Stop freeze on MAX Smash impact!
  if (hitStopTimer > 0) {
    hitStopTimer -= wallDt;
    renderer.render(scene, camera);
    return;
  }

  updateAimReticle();
  updateSmashChargeHUD(wallDt);

  // Determine Dynamic Time Scale:
  // 1) Player movement stays 100% crisp (`wallDt`)
  // 2) Shuttlecock & AI run at comfortable Rally Pace (`0.70x` in Arcade mode),
  //    AND slow down to `0.28x` Bullet-Time when airborne charging a Jump Smash near the incoming shuttle!
  const paceCfg = RALLY_PACE_PRESETS[paceKey] || RALLY_PACE_PRESETS.arcade;
  let shuttleTimeScale = paceCfg.shuttleTimeScale;

  // Only trigger Bullet-Time slow-mo once the player has leaped into Stage 2 Airborne Charge near the shuttle!
  const nearForBulletTime =
    playMode === 'single' &&
    smashCharging &&
    smashAirborne &&
    shuttle.inFlight &&
    shuttle.lastHitter === 'ai' &&
    shuttle.pos.z > 0.0;

  if (nearForBulletTime) {
    shuttleTimeScale = paceCfg.chargeSlowMo;
    slowmoVignette.classList.remove('hidden');
  } else {
    slowmoVignette.classList.add('hidden');
  }

  const worldSimDt = wallDt * shuttleTimeScale;

  // Player Movement (runs at responsive wallDt so footwork never feels sluggish!)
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

  player.updateAnticipation(wallDt, shuttle);
  player.updateMovement(wallDt, moveX, moveZ, isSprinting, pSpeed, () =>
    sound.play('squeak', 0.32, 0.08)
  );

  // Stream local player pose at 30Hz in Online 1v1 PvP
  if (playMode === 'online' && net.peerJoined && gameState !== 'MENU') {
    netStateSendAccum += wallDt;
    if (netStateSendAccum >= 1 / 30) {
      netStateSendAccum = 0;
      net.sendRelay({
        kind: 'STATE',
        x: -player.pos.x,
        z: -player.pos.z,
        vx: -player.vel.x,
        vz: -player.vel.z,
        jumpY: player.jumpY,
        charging: player.isChargingSmash,
        chargeRatio: player.chargeRatio,
        chargeStyle: player.chargeStyle,
      });
    }
  }

  if (gameState === 'PLAYER_SERVE' || gameState === 'MENU') {
    player.setServeStance(true);
    const handOffset = player.handDir === 1 ? -0.18 : 0.18;
    shuttle.placeForServe(new THREE.Vector3(player.pos.x + handOffset, 1.02, player.pos.z - 0.36), true);
  } else if (gameState === 'AI_SERVE') {
    const isShort = playMode === 'online' ? true : ai.serveIsShort;
    aiChar.setServeStance(isShort);
    const handOffset = aiChar.handDir === 1 ? -0.18 : 0.18;
    shuttle.placeForServe(
      new THREE.Vector3(aiChar.pos.x + handOffset, 1.02, aiChar.pos.z + 0.36),
      isShort
    );
  }

  if (bufferedAction) {
    bufferedAction.timer -= wallDt;
    if (
      tryExecutePlayerSwing(bufferedAction.type, bufferedAction.chargeInfo) ||
      bufferedAction.timer <= 0
    ) {
      bufferedAction = null;
    }
  }

  // Update Opponent: AI in Single-Player OR Interpolated Human Peer in Online 1v1!
  if (playMode === 'single') {
    ai.update(
      worldSimDt,
      shuttle,
      player,
      gameState,
      (velocity, shotType, launchSpeedMps, dragMul, isSignature, isFramePop) => {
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

        if (isFramePop) {
          sound.play('frame', 0.85);
          showTimingToast('震飞拍框! 抓紧扑杀!', 'perfect');
        } else {
          sound.play(
            isAiSmash
              ? 'smash'
              : shotType.includes('DROP') ||
                  shotType.includes('NET') ||
                  shotType === SHOT_TYPES.SMASH_BLOCK
                ? 'drop'
                : 'clear',
            0.8
          );
        }
        spawnImpactBurst(startPos, trailColor, isAiSmash ? 1.3 : 0.85);
        player.triggerSplitStep();
        spaceConsumedThisShot = false;

        rallyHits += 1;
        gameState = 'RALLY';
        showTelemetry(shotType, launchSpeedMps, isSignature, false);
        updateScoreUI();
      },
      () => sound.play('squeak', 0.22, 0.1)
    );
  } else {
    aiChar.updateAnticipation(wallDt, shuttle);
    aiChar.updateRemoteOpponent(wallDt, remotePeerState);

    if (pendingRemoteFloorFallback > 0) {
      pendingRemoteFloorFallback -= wallDt;
      if (pendingRemoteFloorFallback <= 0 && gameState === 'RALLY') {
        const inX = Math.abs(shuttle.pos.x) <= COURT.HALF_SINGLES + 0.04;
        const inZ = Math.abs(shuttle.pos.z) <= COURT.HALF_LENGTH + 0.04;
        awardPointAuthoritative(inX && inZ ? 'player' : 'ai', inX && inZ ? 'IN! 精准得分' : 'OUT 出界');
      }
    }
  }

  // 120Hz Aerodynamic Physics Integration (scaled smoothly by shuttleTimeScale!)
  physicsAccum += worldSimDt;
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

        if (playMode === 'online') {
          // Defender-Authoritative Bounce Netcode:
          // - If ball lands on OUR side (+Z), we immediately resolve point & inform peer!
          // - If our shot hit into OUR side of net (+Z), we immediately resolve NET FAULT!
          // - If our shot crossed to PEER's side (-Z), wait up to 0.45s for peer's rescue or bounce packet!
          if (landedOnPlayerSide) {
            if (shuttle.lastHitter === 'player') {
              awardPointAuthoritative('ai', 'NET FAULT 挂网失误');
            } else {
              awardPointAuthoritative(inX && inZ ? 'ai' : 'player', inX && inZ ? 'IN 对手得分' : 'OUT 对手出界');
            }
          } else if (shuttle.lastHitter === 'ai') {
            awardPointAuthoritative('player', 'OPPONENT NET 对手下网');
          } else {
            pendingRemoteFloorFallback = 0.45;
          }
          return;
        }

        // Single-Player Point Resolution
        if (shuttle.lastHitter === 'player') {
          if (!landedOnPlayerSide && inX && inZ) {
            const callout = shuttle.unreturnableSmash
              ? `⚡ 绝杀钉地! (${shuttle.unreturnableKmh} km/h)`
              : 'IN! 漂亮得分';
            awardPointAuthoritative('player', callout);
          } else if (landedOnPlayerSide) {
            awardPointAuthoritative('ai', 'NET FAULT 挂网失误');
          } else {
            awardPointAuthoritative('ai', 'OUT 出界');
          }
        } else {
          if (landedOnPlayerSide && inX && inZ) {
            awardPointAuthoritative('ai', 'IN 对手得分');
          } else if (!landedOnPlayerSide) {
            awardPointAuthoritative('player', 'OPPONENT NET 对手下网');
          } else {
            awardPointAuthoritative('player', 'OUT 对手出界');
          }
        }
      },
    });
  }

  // Highlight Player Sweet-Spot Foot Ring
  if (gameState === 'RALLY' && shuttle.inFlight && shuttle.lastHitter === 'ai' && shuttle.pos.z > -0.1) {
    const reach = player.legend?.bonuses?.reachRadius || 1.64;
    const d = Math.hypot(shuttle.pos.x - player.pos.x, shuttle.pos.z - player.pos.z);
    if (d < reach * 0.56 && shuttle.pos.y > 0.75 && shuttle.pos.y < 3.1) {
      player.setSweetRingHighlight('perfect');
    } else if (d <= reach * 1.1) {
      player.setSweetRingHighlight('good');
    } else {
      player.setSweetRingHighlight('idle');
    }
  } else {
    player.setSweetRingHighlight('idle');
  }

  if (gameState === 'POINT_PAUSE') {
    stateTimer -= wallDt;
    if (stateTimer <= 0) {
      setupServe();
    }
  }

  shuttle.updateVisuals(worldSimDt, elapsed);
  arena.update(wallDt, elapsed);

  for (let i = impactBursts.length - 1; i >= 0; i--) {
    const b = impactBursts[i];
    b.age += wallDt;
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

  // Full-Court Unobstructed BWF Broadcast Camera + Dynamic Backcourt Pullback + Charge Zoom
  cameraZoomPunch = Math.max(0, cameraZoomPunch - wallDt * 1.8);
  const chargeFocusZoom = smashAirborne ? smashChargeRatio * 0.32 : 0;
  const backcourtPullback = Math.max(0, player.pos.z - 3.0) * 0.34;
  const targetCamX = player.pos.x * 0.26;
  const targetCamZ =
    camBasePos.z + backcourtPullback - cameraZoomPunch - chargeFocusZoom;
  camera.position.x += (targetCamX - camera.position.x) * Math.min(1, wallDt * 5.0);
  camera.position.z += (targetCamZ - camera.position.z) * Math.min(1, wallDt * 5.5);
  camera.position.y =
    camBasePos.y + backcourtPullback * 0.16 - cameraZoomPunch * 0.22 + (smashAirborne ? 0.14 : 0);

  if (cameraShake > 0.001) {
    camera.position.x += (Math.random() * 2 - 1) * cameraShake;
    camera.position.y += (Math.random() * 2 - 1) * cameraShake;
    cameraShake = Math.max(0, cameraShake - wallDt * 1.45);
  }
  camera.lookAt(player.pos.x * 0.15, 0.92 + player.jumpY * 0.15, -0.45);

  staminaFill.style.width = `${Math.round(player.stamina)}%`;
  staminaFill.style.background =
    player.stamina < 25
      ? 'linear-gradient(90deg, #ef4444, #f97316)'
      : 'linear-gradient(90deg, #10b981, #22d3ee)';

  if (toastTimer > 0) {
    toastTimer -= wallDt;
    if (toastTimer <= 0) timingToast.classList.add('hidden');
  }
  if (telemetryTimer > 0) {
    telemetryTimer -= wallDt;
    if (telemetryTimer <= 0) telemetryEl.classList.add('hidden');
  }

  renderer.render(scene, camera);
}

// Initialize UI & Preview Positions
renderRosterMenu();
refreshLobbyPreview();
player.resetPosition(0.95, COURT.SHORT_SERVICE + 0.48);
aiChar.resetPosition(-0.95, -(COURT.SHORT_SERVICE + 1.15));
shuttle.placeForServe(new THREE.Vector3(player.pos.x + 0.18, 1.02, player.pos.z - 0.36), true);
updateScoreUI();
requestAnimationFrame(animate);

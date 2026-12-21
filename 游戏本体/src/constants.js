// BWF Standard Badminton Court Dimensions (in meters)
export const COURT = {
  LENGTH: 13.4,           // Total length Z: -6.7 to +6.7
  HALF_LENGTH: 6.7,
  DOUBLES_WIDTH: 6.1,     // Total width X: -3.05 to +3.05
  HALF_DOUBLES: 3.05,
  SINGLES_WIDTH: 5.18,    // Singles width X: -2.59 to +2.59
  HALF_SINGLES: 2.59,
  SHORT_SERVICE: 1.98,    // Distance from net to short service line
  DOUBLES_BACK: 0.76,     // Distance from back boundary to doubles long service line
  NET_HEIGHT_CENTER: 1.524,
  NET_HEIGHT_POST: 1.55,
  LINE_WIDTH: 0.04,
};

// Authentic Badminton Shuttlecock Aerodynamics
export const PHYSICS = {
  GRAVITY: 9.81,
  DRAG_K: 0.195,          // Base quadratic aerodynamic drag factor (1/m)
  FIXED_DT: 1 / 120,      // High-precision 120Hz physics substeps
  SHUTTLE_RADIUS: 0.032,
  NET_TAPE_HALF_THICK: 0.06,
};

// Rich, authentic badminton shot vocabulary
export const SHOT_TYPES = {
  CLEAR: 'CLEAR',                     // 正手/头顶高远球 (Defensive deep high clear)
  FAST_CLEAR: 'FAST_CLEAR',           // 进攻平高球 (Punch clear pressing back corners)
  DRIVE: 'DRIVE',                     // 中场平抽快挡 (Fast flat drive)
  SLICE_DROP: 'SLICE_DROP',           // 滑板劈吊 (Fast deceptive slice drop from backcourt)
  SOFT_DROP: 'SOFT_DROP',             // 轻吊网前 (Soft tight drop)
  SPIN_NET: 'SPIN_NET',               // 贴网展搓/搓球 (Tumbling spinning net shot)
  CROSS_NET: 'CROSS_NET',             // 网前勾对角 (Deceptive cross-court net shot)
  NET_PUSH: 'NET_PUSH',               // 网前推球压底角 (Fast net push / flick past front court)
  NET_KILL: 'NET_KILL',               // 封网扑杀 (Front-court net kill)
  SMASH: 'SMASH',                     // 全力起跳重杀 (Full jump smash)
  ROUND_HEAD_SMASH: 'ROUND_HEAD_SMASH', // 头顶区突击重杀 (Around-the-head jump smash)
  STICK_SMASH: 'STICK_SMASH',         // 突击点杀 (Compact quick wrist stick smash)
  BACKHAND_SMASH: 'BACKHAND_SMASH',   // 背身反手重杀 (Signature backhand smash)
  BACKHAND_CLEAR: 'BACKHAND_CLEAR',   // 反手抽挑/高远 (Backhand whip clear/drive)
  BACKHAND_DROP: 'BACKHAND_DROP',     // 反手切吊过渡 (Backhand slice drop)
  SMASH_BLOCK: 'SMASH_BLOCK',         // 接杀卸力挡网 (Soft block to net off opponent smash)
  LIFT: 'LIFT',                       // 防守挑高球 (High defensive lift to baseline)
  SERVE_HIGH: 'SERVE_HIGH',           // 正手高远发球 (Forehand deep high serve)
  SERVE_SHORT: 'SERVE_SHORT',         // 反手网前短发球 (Modern backhand low short serve)
};

export const SHOT_META = {
  [SHOT_TYPES.CLEAR]:            { cn: '高远球',     en: 'HIGH CLEAR',       color: '#38bdf8', radarMul: 5.1 },
  [SHOT_TYPES.FAST_CLEAR]:       { cn: '进攻平高球', en: 'PUNCH CLEAR',      color: '#22d3ee', radarMul: 5.5 },
  [SHOT_TYPES.DRIVE]:            { cn: '平抽快挡',   en: 'FLAT DRIVE',       color: '#facc15', radarMul: 5.8 },
  [SHOT_TYPES.SLICE_DROP]:       { cn: '滑板劈吊',   en: 'SLICE DROP',       color: '#34d399', radarMul: 4.9 },
  [SHOT_TYPES.SOFT_DROP]:        { cn: '贴网轻吊',   en: 'TIGHT DROP',       color: '#2dd4bf', radarMul: 4.5 },
  [SHOT_TYPES.SPIN_NET]:         { cn: '网前展搓',   en: 'SPIN NET',         color: '#10b981', radarMul: 3.8 },
  [SHOT_TYPES.CROSS_NET]:        { cn: '网前勾对角', en: 'CROSS NET',        color: '#a78bfa', radarMul: 4.0 },
  [SHOT_TYPES.NET_PUSH]:         { cn: '网前推压',   en: 'NET PUSH',         color: '#fbbf24', radarMul: 5.3 },
  [SHOT_TYPES.NET_KILL]:         { cn: '封网扑杀',   en: 'NET KILL',         color: '#ff3d5a', radarMul: 6.2 },
  [SHOT_TYPES.SMASH]:            { cn: '起跳重杀',   en: 'JUMP SMASH',       color: '#ff4d2e', radarMul: 7.0 },
  [SHOT_TYPES.ROUND_HEAD_SMASH]: { cn: '头顶突击杀', en: 'ROUND-HEAD SMASH', color: '#ff2e63', radarMul: 7.1 },
  [SHOT_TYPES.STICK_SMASH]:      { cn: '突击点杀',   en: 'STICK SMASH',      color: '#fb923c', radarMul: 6.5 },
  [SHOT_TYPES.BACKHAND_SMASH]:   { cn: '惊世反手杀', en: 'BACKHAND SMASH',   color: '#f59e0b', radarMul: 6.6 },
  [SHOT_TYPES.BACKHAND_CLEAR]:   { cn: '反手弹抽',   en: 'BACKHAND WHIP',    color: '#60a5fa', radarMul: 5.0 },
  [SHOT_TYPES.BACKHAND_DROP]:    { cn: '反手切吊',   en: 'BACKHAND DROP',    color: '#6ee7b7', radarMul: 4.5 },
  [SHOT_TYPES.SMASH_BLOCK]:      { cn: '接杀挡网',   en: 'SMASH BLOCK',      color: '#2dd4bf', radarMul: 3.9 },
  [SHOT_TYPES.LIFT]:             { cn: '挑底线高球', en: 'DEFENSIVE LIFT',   color: '#60a5fa', radarMul: 5.0 },
  [SHOT_TYPES.SERVE_HIGH]:       { cn: '正手高发球', en: 'HIGH SERVE',       color: '#38bdf8', radarMul: 5.0 },
  [SHOT_TYPES.SERVE_SHORT]:      { cn: '反手发小球', en: 'SHORT SERVE',      color: '#34d399', radarMul: 3.7 },
};

export const DIFFICULTY_PRESETS = {
  easy: {
    label: '休闲',
    speedMul: 0.80,
    reactionDelay: 0.25,
    accuracyJitter: 0.52,
    aggressiveness: 0.45,
    errorRate: 0.10,
  },
  medium: {
    label: '竞技',
    speedMul: 0.96,
    reactionDelay: 0.13,
    accuracyJitter: 0.26,
    aggressiveness: 0.75,
    errorRate: 0.035,
  },
  hard: {
    label: '大师',
    speedMul: 1.08,
    reactionDelay: 0.055,
    accuracyJitter: 0.12,
    aggressiveness: 0.94,
    errorRate: 0.008,
  },
};

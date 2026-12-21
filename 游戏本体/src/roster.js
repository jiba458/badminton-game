/**
 * Playable Legendary Badminton Archetypes Roster
 * Each legend features realistic body proportions, handedness, distinct kit styling,
 * 5-dimension technical ratings, gameplay physics modifiers, signature moves, and AI tactical weights.
 */
export const LEGEND_ROSTER = [
  {
    id: 'lindan',
    name: '林丹',
    title: '超级丹 · 全满贯王者',
    tag: '左手持拍 · 头顶暴力突击',
    handedness: 'left',       // Authentic left-handed grip & footwork!
    heightM: 1.78,
    buildScale: [1.02, 1.0, 1.02],
    appearance: {
      skin: '#f2c29b',
      hair: '#171b24',
      hairStyle: 'spiky',
      jerseyPrimary: '#d92626',
      jerseySecondary: '#18181b',
      accent: '#f59e0b',
      shorts: '#14161f',
      shoePrimary: '#ef4444',
      headband: false,
      wristband: '#18181b',
      backText: 'LIN DAN',
    },
    ratings: {
      smash: 98,      // 重杀与头顶突击
      speed: 93,      // 步法连贯与爆发
      net: 92,        // 网前细腻度
      deception: 94,  // 太极控场与假动作
      defense: 96,    // 鱼跃防守与体能
    },
    bonuses: {
      moveSpeed: 7.05,
      reachRadius: 1.66,
      smashSpeedMul: 1.06,
      smashSteepBonus: 2.2,     // Steeper downward angle
      roundHeadRange: 0.95,     // Huge round-the-head overhead coverage!
      stickSmashMul: 1.02,
      netTightness: 0.90,       // Lower net clearance multiplier
      backhandPower: 0.92,
      blockQuality: 0.94,
      deceptionDelay: 0.06,     // Extra seconds added to opponent reaction on slice/cross shots
      staminaDrainMul: 0.86,
      jumpPower: 4.95,
    },
    signature: {
      name: '太极头顶暴杀',
      desc: '左手持拍！头顶区覆盖极广，反手高球可直接马来步绕头顶起跳轰出极限斜线/直线重杀。',
    },
    aiProfile: {
      smashBias: 0.82,
      stickSmashBias: 0.45,
      dropBias: 0.48,
      netCrossBias: 0.45,
      driveBias: 0.42,
      fastClearBias: 0.52,
    },
  },
  {
    id: 'leechongwei',
    name: '李宗伟',
    title: '拿督 · 极速弹簧王',
    tag: '弹簧步法 · 变速突击点杀',
    handedness: 'right',
    heightM: 1.72,
    buildScale: [0.97, 0.97, 0.97],
    appearance: {
      skin: '#f4c7a1',
      hair: '#1e2430',
      hairStyle: 'parted',
      jerseyPrimary: '#1d4ed8',
      jerseySecondary: '#0f172a',
      accent: '#facc15',
      shorts: '#0f172a',
      shoePrimary: '#facc15',
      headband: false,
      wristband: '#2563eb',
      backText: 'LEE C W',
    },
    ratings: {
      smash: 93,
      speed: 99,      // Fastest court speed & recovery!
      net: 93,
      deception: 91,
      defense: 96,
    },
    bonuses: {
      moveSpeed: 7.55,          // Fastest movement & split-step burst
      reachRadius: 1.65,
      smashSpeedMul: 1.03,
      smashSteepBonus: 1.4,
      roundHeadRange: 0.88,     // Famous Malay-step round-the-head speed
      stickSmashMul: 1.08,      // Devastating quick stick smash / point smash!
      netTightness: 0.91,
      backhandPower: 0.94,
      blockQuality: 0.95,
      deceptionDelay: 0.05,
      staminaDrainMul: 0.84,
      jumpPower: 5.05,
    },
    signature: {
      name: '弹簧步突击点杀',
      desc: '全场最快移动与回动！使用 [E+空格] 突击点杀或中场平抽时球速更快、收拍零硬直。',
    },
    aiProfile: {
      smashBias: 0.72,
      stickSmashBias: 0.80,
      dropBias: 0.44,
      netCrossBias: 0.42,
      driveBias: 0.75,
      fastClearBias: 0.60,
    },
  },
  {
    id: 'taufik',
    name: '陶菲克',
    title: '反手魔术师 · 网前艺术家',
    tag: '惊世反手重杀 · 极致贴网搓球',
    handedness: 'right',
    heightM: 1.76,
    buildScale: [0.99, 0.99, 0.99],
    appearance: {
      skin: '#eab68c',
      hair: '#18181b',
      hairStyle: 'parted',
      jerseyPrimary: '#1f2937',
      jerseySecondary: '#991b1b',
      accent: '#fbbf24',
      shorts: '#111827',
      shoePrimary: '#ffffff',
      headband: false,
      wristband: '#ffffff',
      backText: 'TAUFIK',
    },
    ratings: {
      smash: 92,
      speed: 90,
      net: 99,        // Unrivaled spinning net shots!
      deception: 97,
      defense: 88,
    },
    bonuses: {
      moveSpeed: 6.85,
      reachRadius: 1.62,
      smashSpeedMul: 1.02,
      smashSteepBonus: 1.2,
      roundHeadRange: 0.50,     // Prefers turning his back for lethal backhand!
      stickSmashMul: 1.02,
      netTightness: 0.72,       // Tightest net-cord spinning shots in the game!
      backhandPower: 1.16,      // Unlocks full-power Backhand Smash!
      canBackhandSmash: true,
      blockQuality: 0.96,
      deceptionDelay: 0.09,
      staminaDrainMul: 1.02,
      jumpPower: 4.8,
    },
    signature: {
      name: '惊世反手杀 & 贴网展搓',
      desc: '反手区按空格可直接轰出高速【背身反手重杀】！网前展搓与放网极度贴网翻滚，逼迫对手被动挑球。',
    },
    aiProfile: {
      smashBias: 0.70,
      stickSmashBias: 0.40,
      dropBias: 0.68,
      netCrossBias: 0.72,
      driveBias: 0.50,
      fastClearBias: 0.38,
    },
  },
  {
    id: 'axelsen',
    name: '安赛龙',
    title: '维京重炮 · 194cm 制空高塔',
    tag: '超高拦截图腾 · 陡峭钉地重炮',
    handedness: 'right',
    heightM: 1.94,
    buildScale: [1.05, 1.09, 1.05], // Visibly taller 1.94m frame & long limbs!
    appearance: {
      skin: '#fde0c8',
      hair: '#e6be74',
      hairStyle: 'parted',
      jerseyPrimary: '#e11d48',
      jerseySecondary: '#ffffff',
      accent: '#ffffff',
      shorts: '#be123c',
      shoePrimary: '#ffffff',
      headband: '#ffffff',
      wristband: '#e11d48',
      backText: 'AXELSEN',
    },
    ratings: {
      smash: 99,      // Steepest, heaviest overhead cannon
      speed: 88,
      net: 90,
      deception: 89,
      defense: 94,
    },
    bonuses: {
      moveSpeed: 6.72,
      reachRadius: 1.78,        // Longest wingspan & highest overhead reach!
      maxReachHeight: 3.62,
      smashSpeedMul: 1.08,
      smashSteepBonus: 3.8,     // Steepest smash angle in the game!
      roundHeadRange: 0.68,
      stickSmashMul: 1.04,
      netTightness: 0.94,
      backhandPower: 0.92,
      blockQuality: 0.92,
      deceptionDelay: 0.04,
      staminaDrainMul: 0.94,
      jumpPower: 4.85,
    },
    signature: {
      name: '194cm 制空钉地重炮',
      desc: '超长臂展可提前半拍拦截高球，起跳重杀拥有全场最陡峭的下压角度与最高球速。',
    },
    aiProfile: {
      smashBias: 0.90,
      stickSmashBias: 0.55,
      dropBias: 0.46,
      netCrossBias: 0.35,
      driveBias: 0.48,
      fastClearBias: 0.58,
    },
  },
  {
    id: 'taitzuying',
    name: '戴资颖',
    title: '假动作女王 · 球场魔术师',
    tag: '停顿滑板劈吊 · 鬼魅大对角',
    handedness: 'right',
    heightM: 1.63,
    buildScale: [0.93, 0.93, 0.93],
    appearance: {
      skin: '#f6cbb0',
      hair: '#1c1917',
      hairStyle: 'bun',         // Signature athletic high bun!
      jerseyPrimary: '#0d9488',
      jerseySecondary: '#f8fafc',
      accent: '#a855f7',
      shorts: '#1e1b4b',
      shoePrimary: '#ffffff',
      headband: '#a855f7',
      wristband: '#f8fafc',
      backText: 'TAI T Y',
    },
    ratings: {
      smash: 87,
      speed: 95,
      net: 98,
      deception: 100, // Maximum deception & cross-court angles!
      defense: 92,
    },
    bonuses: {
      moveSpeed: 7.28,
      reachRadius: 1.58,
      smashSpeedMul: 0.97,
      smashSteepBonus: 0.8,
      roundHeadRange: 0.76,
      stickSmashMul: 1.03,
      netTightness: 0.76,
      backhandPower: 0.96,
      blockQuality: 0.95,
      deceptionDelay: 0.16,     // Huge deception freeze on AI opponent when slicing/crossing!
      angleBonus: 0.14,         // Can hit sharper sideline angles safely inside lines
      staminaDrainMul: 0.90,
      jumpPower: 4.7,
    },
    signature: {
      name: '停顿假动作 & 滑板对角',
      desc: '劈吊、勾对角与网前推压自带强烈假动作停顿，大幅延迟对手启动，并能撕开更极限的边线大对角！',
    },
    aiProfile: {
      smashBias: 0.52,
      stickSmashBias: 0.62,
      dropBias: 0.82,
      netCrossBias: 0.86,
      driveBias: 0.62,
      fastClearBias: 0.65,
    },
  },
  {
    id: 'chenlong',
    name: '谌龙',
    title: '铜墙铁壁 · 防守反击大师',
    tag: '叹息之墙 · 接杀卸力挡网',
    handedness: 'right',
    heightM: 1.87,
    buildScale: [1.03, 1.05, 1.03],
    appearance: {
      skin: '#f3c6a2',
      hair: '#18181b',
      hairStyle: 'spiky',
      jerseyPrimary: '#0f766e',
      jerseySecondary: '#111827',
      accent: '#fbbf24',
      shorts: '#111827',
      shoePrimary: '#fbbf24',
      headband: false,
      wristband: '#fbbf24',
      backText: 'CHEN LONG',
    },
    ratings: {
      smash: 92,
      speed: 92,
      net: 93,
      deception: 88,
      defense: 100,   // Impenetrable defensive wall & stamina!
    },
    bonuses: {
      moveSpeed: 7.02,
      reachRadius: 1.75,        // Wide defensive lunge reach!
      smashSpeedMul: 1.03,
      smashSteepBonus: 2.0,
      roundHeadRange: 0.72,
      stickSmashMul: 1.01,
      netTightness: 0.84,
      backhandPower: 0.95,
      blockQuality: 1.12,       // Best Smash Block & tight defensive resets!
      deceptionDelay: 0.04,
      staminaDrainMul: 0.72,    // Lowest stamina consumption in long rallies!
      jumpPower: 4.85,
    },
    signature: {
      name: '叹息之墙 · 接杀挡网',
      desc: '超广防守跨步半径与最强体能续航！接对手重杀时按右键可打出极度贴网的【卸力挡网】，瞬间守转攻。',
    },
    aiProfile: {
      smashBias: 0.65,
      stickSmashBias: 0.48,
      dropBias: 0.58,
      netCrossBias: 0.48,
      driveBias: 0.44,
      fastClearBias: 0.45,
    },
  },
];

export function getLegendById(id) {
  return LEGEND_ROSTER.find((c) => c.id === id) || LEGEND_ROSTER[0];
}

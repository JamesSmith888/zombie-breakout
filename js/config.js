/* 尸潮突围：零号疫区 — 数据与规则配置 */
(function () {
  'use strict';
  const ZB = (window.ZB = window.ZB || {});

  const WORLD = {
    // 移动端横屏：逻辑画布 1280 × 720（16:9），每个房间正好一屏
    W: 1280,
    H: 720,
    FLOOR_Y: 600,
    WALL_L: 24,
    WALL_R: 1256,
    GRAVITY: 2050,
    MAX_ROOMS: 15,
  };

  /* ------------------------------------------------------------------ */
  /* 稀有度：当前只开放 blue / purple，pink / orange 预留给后续版本          */
  /* ------------------------------------------------------------------ */
  const RARITIES = {
    blue: {
      id: 'blue', name: '稀有', en: 'RARE', color: '#38bdf8', deep: '#0b3a55',
      glow: 'rgba(56,189,248,.55)', unlocked: true, order: 1,
      desc: '废土上最常见的改造装备，稳定可靠。',
    },
    purple: {
      id: 'purple', name: '史诗', en: 'EPIC', color: '#c084fc', deep: '#3b1d5e',
      glow: 'rgba(192,132,252,.6)', unlocked: true, order: 2,
      desc: '来自变异体核心或军方实验室的高阶装备，拥有第三条词条。',
    },
    pink: {
      id: 'pink', name: '传说', en: 'LEGENDARY', color: '#f472b6', deep: '#5a1b3d',
      glow: 'rgba(244,114,182,.55)', unlocked: false, order: 3,
      desc: '后续版本开放。',
    },
    orange: {
      id: 'orange', name: '神话', en: 'MYTHIC', color: '#fb923c', deep: '#5c2a0c',
      glow: 'rgba(251,146,60,.55)', unlocked: false, order: 4,
      desc: '后续版本开放。',
    },
  };

  const RARITY_ORDER = ['blue', 'purple', 'pink', 'orange'];

  const EQUIP_SLOTS = {
    weapon: { id: 'weapon', name: '武器', glyph: '武' },
    armor: { id: 'armor', name: '护甲', glyph: '甲' },
    boots: { id: 'boots', name: '战靴', glyph: '靴' },
    core: { id: 'core', name: '核心', glyph: '芯' },
  };
  const EQUIP_SLOT_ORDER = ['weapon', 'armor', 'boots', 'core'];

  const STAT_META = {
    damagePct: { label: '伤害', pct: true, weight: 150 },
    fireRatePct: { label: '射速', pct: true, weight: 120 },
    critChance: { label: '暴击率', pct: true, weight: 260 },
    maxHp: { label: '最大生命', pct: false, weight: 0.28, suffix: '' },
    armor: { label: '减伤', pct: true, weight: 320 },
    lifesteal: { label: '吸血', pct: true, weight: 420 },
    moveSpeedPct: { label: '移速', pct: true, weight: 120 },
    dashCooldownPct: { label: '翻滚冷却缩减', pct: true, weight: 90 },
    pickupRange: { label: '拾取范围', pct: false, weight: 0.12, suffix: 'px' },
  };

  /* ------------------------------------------------------------------ */
  /* 武器类型：决定角色手中枪械的外形与射击方式。默认装备为手枪。            */
  /* 外形与枪口位置由 anim.js 读取同一份参数绘制，保证子弹从枪口飞出。        */
  /* ------------------------------------------------------------------ */
  const GUNS = {
    pistol: {
      id: 'pistol', name: '手枪', en: 'PISTOL', glyph: '枪', trait: '单发点射 · 均衡', rarityHint: '默认装备',
      desc: '默认副武器。单发点射、后坐力小，射程与节奏均衡，适合任何距离。',
      pellets: 1, damageMult: 1.0, spread: 0.0, rangeMult: 0.95, fireRateMult: 1.0, bulletSpeedMult: 1.0,
      powerFactor: 1.0, knockMult: 1.0, recoil: 0.95, muzzleSize: 0.82, casing: '#e8b24a',
      muzzleLen: 31, muzzleY: -3.5, gripX: 8, gripY: 9, foreX: 3, foreY: 11, accent: '#63e8ff',
    },
    shotgun: {
      id: 'shotgun', name: '霰弹枪', en: 'SHOTGUN', glyph: '散', trait: '3 弹丸散射 · 近战爆发', rarityHint: '近距离特化',
      desc: '每次射击喷出 3 枚弹丸，近距离伤害集中；射程较短、射速偏慢，适合贴脸或对付大体型首领。',
      pellets: 3, damageMult: 0.45, spread: 0.13, rangeMult: 0.78, fireRateMult: 0.85, bulletSpeedMult: 0.92,
      powerFactor: 1.05, knockMult: 1.6, recoil: 1.5, muzzleSize: 1.55, casing: '#d94a3a',
      muzzleLen: 50, muzzleY: -2.5, gripX: 8, gripY: 9, foreX: 18, foreY: 8.5, accent: '#ffb45e',
    },
    smg: {
      id: 'smg', name: '冲锋枪', en: 'SMG', glyph: '冲', trait: '高射速连射 · 贴身压制', rarityHint: '射速特化',
      desc: '射速极快、弹道密集，单发伤害较低且散布略大；配合分裂弹道与命中特效可以形成弹幕。',
      pellets: 1, damageMult: 0.70, spread: 0.045, rangeMult: 0.84, fireRateMult: 1.50, bulletSpeedMult: 1.04,
      powerFactor: 1.02, knockMult: 0.7, recoil: 0.72, muzzleSize: 0.8, casing: '#e8b24a',
      muzzleLen: 42, muzzleY: -1.5, gripX: 7, gripY: 9, foreX: 17, foreY: 8.5, accent: '#8fefff',
    },
    rifle: {
      id: 'rifle', name: '步枪', en: 'RIFLE', glyph: '步', trait: '远射程 · 单发高伤', rarityHint: '中远距离主力',
      desc: '中远距离主力武器。单发伤害、射程与弹速更高，射速略慢，适合稳定点名和穿透后排。',
      pellets: 1, damageMult: 1.14, spread: 0.008, rangeMult: 1.16, fireRateMult: 0.94, bulletSpeedMult: 1.16,
      powerFactor: 1.06, knockMult: 1.15, recoil: 1.12, muzzleSize: 1.05, casing: '#c9a24a',
      muzzleLen: 54, muzzleY: -1.4, gripX: 8, gripY: 9, foreX: 18, foreY: 8.5, accent: '#b9f0ff',
    },
  };
  const CACHE_ROOMS = [1, 6, 12];
  const GUN_TYPE_ORDER = ['pistol', 'shotgun', 'smg', 'rifle'];
  // 装备部位掉落权重：武器稍高，保证玩家能较快体验不同枪械外形
  const EQUIP_SLOT_WEIGHTS = { weapon: 0.38, armor: 0.22, boots: 0.20, core: 0.20 };
  const GUN_DROP_WEIGHTS = {
    blue: { pistol: 0.28, shotgun: 0.26, smg: 0.22, rifle: 0.24 },
    purple: { pistol: 0.22, shotgun: 0.26, smg: 0.22, rifle: 0.30 },
  };

  /* 装备模板：每个部位、每个稀有度一套词条范围。粉色/橙色暂不进入掉落池。 */
  const WEAPON_TEMPLATES = {
    pistol: {
      blue: {
        names: ['制式手枪', '警用左轮', '消音手枪', '旧式手枪'],
        stats: { damagePct: [0.06, 0.09], fireRatePct: [0.03, 0.06] },
      },
      purple: {
        names: ['“渡鸦”重型手枪', '“送葬者”左轮', '“夜枭”消音手枪', '“零号”脉冲手枪'],
        stats: { damagePct: [0.12, 0.17], fireRatePct: [0.06, 0.10], critChance: [0.02, 0.04] },
      },
    },
    shotgun: {
      blue: {
        names: ['防暴霰弹枪', '双管霰弹枪', '短管喷子', '军规霰弹枪'],
        stats: { damagePct: [0.07, 0.11], fireRatePct: [0.03, 0.06] },
      },
      purple: {
        names: ['“屠夫”链锯霰弹枪', '“破门者”自动霰弹枪', '“暴君”重型霰弹枪', '“零号”龙息霰弹枪'],
        stats: { damagePct: [0.13, 0.19], fireRatePct: [0.06, 0.09], critChance: [0.02, 0.04] },
      },
    },
    smg: {
      blue: {
        names: ['战术冲锋枪', '乌兹冲锋枪', '警用冲锋枪', '折叠冲锋枪'],
        stats: { damagePct: [0.08, 0.12], fireRatePct: [0.07, 0.11] },
      },
      purple: {
        names: ['“蜂群”微型冲锋枪', '“夜枭”矢量冲锋枪', '“零号”脉冲冲锋枪', '“风暴”双持冲锋枪'],
        stats: { damagePct: [0.15, 0.21], fireRatePct: [0.11, 0.16], critChance: [0.03, 0.05] },
      },
    },
    rifle: {
      blue: {
        names: ['制式突击步枪', '改装卡宾枪', '旧军械库步枪', '精确射手步枪'],
        stats: { damagePct: [0.08, 0.12], fireRatePct: [0.02, 0.05] },
      },
      purple: {
        names: ['“渡鸦”精确步枪', '“猎手”重型步枪', '“破晓”电磁步枪', '“零号”反器材步枪'],
        stats: { damagePct: [0.14, 0.20], fireRatePct: [0.04, 0.08], critChance: [0.03, 0.05] },
      },
    },
  };

  const ITEM_TEMPLATES = {
    weapon: WEAPON_TEMPLATES,
    armor: {
      blue: {
        names: ['防暴护甲', '废土拼接胸甲', '加厚战术背心', '警用防弹衣'],
        stats: { maxHp: [15, 24], armor: [0.03, 0.06] },
      },
      purple: {
        names: ['纳米共生甲', '“壁垒”复合装甲', '疫变腺体护甲', '特种反应装甲'],
        stats: { maxHp: [28, 38], armor: [0.06, 0.09], lifesteal: [0.008, 0.015] },
      },
    },
    boots: {
      blue: {
        names: ['轻便战术靴', '防滑军靴', '改装跑鞋', '缓冲护踝靴'],
        stats: { moveSpeedPct: [0.05, 0.08], dashCooldownPct: [0.06, 0.10] },
      },
      purple: {
        names: ['“追猎者”推进靴', '磁悬浮战靴', '神经加速靴', '“幽灵”静音靴'],
        stats: { moveSpeedPct: [0.09, 0.13], dashCooldownPct: [0.11, 0.16], pickupRange: [24, 40] },
      },
    },
    core: {
      blue: {
        names: ['瞄准辅助芯片', '肾上腺素泵', '简易生命维持器', '拾荒者徽章'],
        stats: { critChance: [0.02, 0.04], lifesteal: [0.008, 0.015] },
      },
      purple: {
        names: ['“猎手”火控核心', '变异肾上腺核心', '“共生”纳米核心', '零号样本容器'],
        stats: { critChance: [0.04, 0.07], lifesteal: [0.015, 0.025], fireRatePct: [0.03, 0.05] },
      },
    },
  };

  /* ------------------------------------------------------------------ */
  /* 基础属性 & 强化血清                                                  */
  /* ------------------------------------------------------------------ */
  const BASE_STATS = {
    maxHp: 110,
    damage: 10,
    fireRate: 2.8,
    bulletSpeed: 820,
    bulletRange: 600,
    moveSpeed: 312,
    armor: 0,
    critChance: 0.05,
    critMult: 1.45,
    multishot: 1,
    pierce: 0,
    lifesteal: 0,
    explosive: 0,
    frost: 0,
    chain: 0,
    dashCooldown: 1.45,
    pickupRange: 96,
    luck: 0,
    // 百分比/平坦加成（由强化与装备叠加）
    damagePct: 0,
    fireRatePct: 0,
    moveSpeedPct: 0,
    dashCooldownPct: 0,
    maxHpFlat: 0,
    critChanceFlat: 0,
  };

  const BUFFS = [
    {
      id: 'rapid', glyph: '速', name: '高速弹匣', tier: 'blue', max: 3, weight: 10,
      desc: '自动射击速度 +15%', mods: { fireRatePct: 0.15 }, effect: '射速 +15%',
    },
    {
      id: 'power', glyph: '弹', name: '高爆弹头', tier: 'blue', max: 3, weight: 10,
      desc: '所有子弹伤害 +6%', mods: { damagePct: 0.06 }, effect: '伤害 +6%',
    },
    {
      id: 'crit', glyph: '暴', name: '暴击瞄准镜', tier: 'blue', max: 3, weight: 7,
      desc: '暴击率 +5%（暴击造成 1.45 倍伤害）', mods: { critChance: 0.05 }, effect: '暴击率 +5%',
    },
    {
      id: 'vitality', glyph: '体', name: '强健体魄', tier: 'blue', max: 3, weight: 9,
      desc: '最大生命 +18，并立刻回复 18 点生命', mods: { maxHp: 18 }, effect: '最大生命 +18', healOnPick: 18,
    },
    {
      id: 'armor', glyph: '甲', name: '防弹背心', tier: 'blue', max: 2, weight: 7,
      desc: '受到的伤害 -6%，最大生命 +8', mods: { armor: 0.06, maxHp: 8 }, effect: '减伤 +6% · 生命 +8',
    },
    {
      id: 'swift', glyph: '靴', name: '轻量战靴', tier: 'blue', max: 2, weight: 8,
      desc: '移动速度 +8%，翻滚冷却 -10%', mods: { moveSpeedPct: 0.08, dashCooldownPct: 0.10 }, effect: '移速 +8% · 翻滚冷却 -10%',
    },
    {
      id: 'leech', glyph: '嗜', name: '嗜血血清', tier: 'blue', max: 2, weight: 5,
      desc: '造成伤害的 2% 转化为生命', mods: { lifesteal: 0.02 }, effect: '吸血 +2%',
    },
    {
      id: 'luck', glyph: '运', name: '幸运血清', tier: 'blue', max: 1, weight: 4,
      desc: '装备与血清掉落率小幅提升', mods: { luck: 1 }, effect: '掉落率小幅提升',
    },
    {
      id: 'pierce', glyph: '穿', name: '穿甲弹', tier: 'purple', max: 1, weight: 5,
      desc: '子弹可额外穿透 1 个敌人', mods: { pierce: 1 }, effect: '穿透 +1',
    },
    {
      id: 'split', glyph: '分', name: '分裂弹道', tier: 'purple', max: 1, weight: 3,
      desc: '每次射击额外发射 1 发子弹', mods: { multishot: 1 }, effect: '弹道 +1',
    },
    {
      id: 'frost', glyph: '冰', name: '冰冻弹', tier: 'purple', max: 2, weight: 5,
      desc: '命中使敌人减速；叠加提升减速幅度与持续时间', mods: { frost: 1 }, effect: '命中减速',
    },
    {
      id: 'explosive', glyph: '爆', name: '爆裂弹', tier: 'purple', max: 2, weight: 4,
      desc: '命中引发小范围爆炸；叠加提升爆炸伤害与范围', mods: { explosive: 1 }, effect: '命中范围爆炸',
    },
    {
      id: 'chain', glyph: '链', name: '连锁闪电', tier: 'purple', max: 1, weight: 3,
      desc: '命中后闪电跳跃至附近 2 个敌人', mods: { chain: 1 }, effect: '闪电连锁',
    },
  ];
  const BUFF_MAP = {};
  BUFFS.forEach((b) => (BUFF_MAP[b.id] = b));

  /* ------------------------------------------------------------------ */
  /* 敌人基础数值                                                        */
  /* ------------------------------------------------------------------ */
  const ENEMIES = {
    shambler: {
      id: 'shambler', name: '蹒跚者', en: 'SHAMBLER', kind: 'minion',
      hp: 36, speed: 58, damage: 10, radius: 19, height: 62,
      attackRange: 64, windup: 0.46, strike: 0.22, recover: 0.55, attackCd: 0.65,
      knockResist: 0.25, score: 10, contactDmg: false,
      equipChance: 0.02, serumChance: 0.015, medkitChance: 0.055,
    },
    runner: {
      id: 'runner', name: '疾行者', en: 'RUNNER', kind: 'minion',
      hp: 26, speed: 148, damage: 9, radius: 17, height: 56,
      attackRange: 60, windup: 0.26, strike: 0.20, recover: 0.42, attackCd: 0.55,
      knockResist: 0.05, score: 12, contactDmg: false,
      equipChance: 0.025, serumChance: 0.015, medkitChance: 0.055,
    },
    spitter: {
      id: 'spitter', name: '喷吐者', en: 'SPITTER', kind: 'minion',
      hp: 45, speed: 48, damage: 12, radius: 22, height: 66,
      attackRange: 470, keepMin: 250, keepMax: 410, windup: 0.62, strike: 0.30, recover: 0.65, attackCd: 1.55,
      knockResist: 0.15, score: 16, contactDmg: false,
      equipChance: 0.03, serumChance: 0.02, medkitChance: 0.055,
    },
    butcher: {
      id: 'butcher', name: '屠夫', en: 'THE BUTCHER', title: '精英变异体 · 巢穴守卫', kind: 'miniboss',
      bossClass: 'cleaver', art: 'butcher', scale: 1,
      hp: 650, speed: 82, damage: 16, radius: 46, height: 142,
      knockResist: 0.92, score: 120, contactDmg: false,
      equipChance: 0.35, serumChance: 0.25, medkitChance: 0
    },
    brute: {
      id: 'brute', name: '裂颅者', en: 'SKULLCRACKER', title: '精英变异体 · 重锤屠戮者', kind: 'miniboss',
      bossClass: 'cleaver', art: 'butcher', scale: 1.12,
      hp: 800, speed: 95, damage: 18, radius: 51, height: 158,
      knockResist: 0.92, score: 180, contactDmg: false,
      equipChance: 0.35, serumChance: 0.25, medkitChance: 0
    },
    tyrantLesser: {
      id: 'tyrantLesser', name: '暴君雏体', en: 'TYRANT SPAWN', title: '零号衍生体 · 未成熟暴君', kind: 'miniboss',
      bossClass: 'colossus', art: 'tyrant', scale: 0.82,
      hp: 1000, speed: 72, damage: 16, radius: 55, height: 180,
      knockResist: 0.95, score: 220, contactDmg: false,
      equipChance: 0.35, serumChance: 0.25, medkitChance: 0
    },
    tyrant: {
      id: 'tyrant', name: '疫变暴君 · 零号', en: 'TYRANT ZERO', title: '零号疫源 · 最终变异体', kind: 'boss',
      bossClass: 'colossus', art: 'tyrant', scale: 1, isFinal: true,
      hp: 1600, speed: 78, damage: 18, radius: 66, height: 218,
      knockResist: 0.97, score: 500, contactDmg: false,
      equipChance: 0.35, serumChance: 0.25, medkitChance: 0
    },
  };

  /* ------------------------------------------------------------------ */
  /* 房间：3 个小怪房 → 小 Boss 房 → 大 Boss 房                            */
  /* 所有 x 为房间内局部坐标（0..1280），实际世界坐标 = base + x             */
  /* ------------------------------------------------------------------ */
  const ROOMS = [
    {
      id: 'metro_1', theme: 'metro', index: 0, code: 'A-01',
      name: '废弃地铁口', sub: '地面 · 感染爆发第 7 天', tag: '小怪区',
      floorY: 600,
      platforms: [
        { x: 168, y: 462, w: 208 },
        { x: 512, y: 370, w: 236 },
        { x: 902, y: 458, w: 214 }
      ],
      waves: [
        [
          { type: 'shambler', x: 700 },
          { type: 'shambler', x: 820 },
          { type: 'shambler', x: 940 }
        ],
        [
          { type: 'shambler', x: 700 },
          { type: 'shambler', x: 820 },
          { type: 'runner', x: 760 },
          { type: 'runner', x: 880 }
        ]
      ],
      tip: '保持移动，子弹会自动锁定最近目标；高台可以用二段跳上去。',
    },
    {
      id: 'parking_2', theme: 'parking', index: 1, code: 'B-02',
      name: '地下停车场', sub: 'B2 · 应急灯闪烁', tag: '小怪区',
      floorY: 600,
      platforms: [
        { x: 118, y: 452, w: 186 },
        { x: 396, y: 356, w: 198 },
        { x: 676, y: 448, w: 184 },
        { x: 962, y: 342, w: 202 }
      ],
      waves: [
        [
          { type: 'shambler', x: 700 },
          { type: 'shambler', x: 820 },
          { type: 'runner', x: 760 },
          { type: 'runner', x: 880 },
          { type: 'spitter', x: 900 }
        ],
        [
          { type: 'shambler', x: 700 },
          { type: 'shambler', x: 820 },
          { type: 'shambler', x: 940 },
          { type: 'runner', x: 760 },
          { type: 'spitter', x: 900 },
          { type: 'spitter', x: 1060 }
        ]
      ],
      tip: '喷吐者会留下腐蚀酸液，别在绿色毒池里恋战。',
    },
    {
      id: 'lab_3', theme: 'lab', index: 2, code: 'C-03',
      name: '隔离实验室', sub: 'B4 · 生物危害四级', tag: '小怪区',
      floorY: 600,
      platforms: [
        { x: 138, y: 500, w: 168 },
        { x: 406, y: 396, w: 210 },
        { x: 716, y: 298, w: 196 },
        { x: 974, y: 430, w: 184 }
      ],
      waves: [
        [
          { type: 'runner', x: 760 },
          { type: 'runner', x: 880 },
          { type: 'spitter', x: 900 },
          { type: 'spitter', x: 1060 },
          { type: 'shambler', x: 700 }
        ],
        [
          { type: 'shambler', x: 700 },
          { type: 'shambler', x: 820 },
          { type: 'shambler', x: 940 },
          { type: 'runner', x: 760 },
          { type: 'runner', x: 880 },
          { type: 'spitter', x: 900 }
        ],
        [
          { type: 'shambler', x: 700 },
          { type: 'shambler', x: 820 },
          { type: 'runner', x: 760 },
          { type: 'runner', x: 880 },
          { type: 'spitter', x: 900 },
          { type: 'spitter', x: 1060 }
        ]
      ],
      tip: '利用高台躲避酸液，但小心丧尸也会跳上来。',
    },
    {
      id: 'parking_4', theme: 'parking', index: 3, code: 'D-04',
      name: '地铁隧道', sub: 'B1 · 断轨与浓雾', tag: '小怪区',
      floorY: 600,
      platforms: [
        { x: 118, y: 452, w: 186 },
        { x: 396, y: 356, w: 198 },
        { x: 676, y: 448, w: 184 },
        { x: 962, y: 342, w: 202 }
      ],
      waves: [
        [
          { type: 'shambler', x: 700 },
          { type: 'shambler', x: 820 },
          { type: 'shambler', x: 940 },
          { type: 'runner', x: 760 },
          { type: 'runner', x: 880 }
        ],
        [
          { type: 'shambler', x: 700 },
          { type: 'shambler', x: 820 },
          { type: 'runner', x: 760 },
          { type: 'runner', x: 880 },
          { type: 'spitter', x: 900 }
        ],
        [
          { type: 'runner', x: 760 },
          { type: 'runner', x: 880 },
          { type: 'spitter', x: 900 },
          { type: 'spitter', x: 1060 },
          { type: 'shambler', x: 700 },
          { type: 'shambler', x: 820 }
        ]
      ],
      tip: '疾行者速度很快，翻滚的无敌帧能帮你穿过扑击。',
    },
    {
      id: 'lab_5', theme: 'lab', index: 4, code: 'E-05',
      name: '隔离区走廊', sub: 'B4 · 封锁线内侧', tag: '小怪区',
      floorY: 600,
      platforms: [
        { x: 138, y: 500, w: 168 },
        { x: 406, y: 396, w: 210 },
        { x: 716, y: 298, w: 196 },
        { x: 974, y: 430, w: 184 }
      ],
      waves: [
        [
          { type: 'runner', x: 760 },
          { type: 'runner', x: 880 },
          { type: 'runner', x: 1000 },
          { type: 'spitter', x: 900 },
          { type: 'spitter', x: 1060 }
        ],
        [
          { type: 'shambler', x: 700 },
          { type: 'shambler', x: 820 },
          { type: 'shambler', x: 940 },
          { type: 'runner', x: 760 },
          { type: 'runner', x: 880 },
          { type: 'spitter', x: 900 },
          { type: 'spitter', x: 1060 }
        ],
        [
          { type: 'runner', x: 760 },
          { type: 'runner', x: 880 },
          { type: 'runner', x: 1000 },
          { type: 'spitter', x: 900 },
          { type: 'spitter', x: 1060 },
          { type: 'shambler', x: 700 }
        ]
      ],
      tip: '酸液弹幕可以靠跳跃平台躲开，别贴着毒池输出。',
    },
    {
      id: 'metro_6', theme: 'metro', index: 5, code: 'F-06',
      name: '废弃医院', sub: 'B5 · 病号服的回声', tag: '小怪区',
      floorY: 600,
      platforms: [
        { x: 168, y: 462, w: 208 },
        { x: 512, y: 370, w: 236 },
        { x: 902, y: 458, w: 214 }
      ],
      waves: [
        [
          { type: 'shambler', x: 700 },
          { type: 'shambler', x: 820 },
          { type: 'shambler', x: 940 },
          { type: 'runner', x: 760 },
          { type: 'runner', x: 880 },
          { type: 'spitter', x: 900 }
        ],
        [
          { type: 'runner', x: 760 },
          { type: 'runner', x: 880 },
          { type: 'runner', x: 1000 },
          { type: 'spitter', x: 900 },
          { type: 'spitter', x: 1060 }
        ],
        [
          { type: 'shambler', x: 700 },
          { type: 'shambler', x: 820 },
          { type: 'shambler', x: 940 },
          { type: 'runner', x: 760 },
          { type: 'runner', x: 880 },
          { type: 'spitter', x: 900 },
          { type: 'spitter', x: 1060 }
        ]
      ],
      tip: '保持中距离，利用自动锁定逐个点名，不要被围住。',
    },
    {
      id: 'lab_7', theme: 'lab', index: 6, code: 'G-07',
      name: '感染广场', sub: 'B5 · 尸潮汇集', tag: '小怪区',
      floorY: 600,
      platforms: [
        { x: 138, y: 500, w: 168 },
        { x: 406, y: 396, w: 210 },
        { x: 716, y: 298, w: 196 },
        { x: 974, y: 430, w: 184 }
      ],
      waves: [
        [
          { type: 'runner', x: 760 },
          { type: 'runner', x: 880 },
          { type: 'runner', x: 1000 },
          { type: 'spitter', x: 900 },
          { type: 'spitter', x: 1060 }
        ],
        [
          { type: 'shambler', x: 700 },
          { type: 'shambler', x: 820 },
          { type: 'shambler', x: 940 },
          { type: 'runner', x: 760 },
          { type: 'runner', x: 880 },
          { type: 'spitter', x: 900 },
          { type: 'spitter', x: 1060 }
        ],
        [
          { type: 'runner', x: 760 },
          { type: 'runner', x: 880 },
          { type: 'runner', x: 1000 },
          { type: 'spitter', x: 900 },
          { type: 'spitter', x: 1060 },
          { type: 'spitter', x: 1140 },
          { type: 'shambler', x: 700 },
          { type: 'shambler', x: 820 }
        ]
      ],
      tip: '这里是小怪区的最后一道防线，前方将进入精英变异体巢穴。',
    },
    {
      id: 'nest_8', theme: 'nest', index: 7, code: 'H-08',
      name: '屠宰场入口', sub: 'B6 · 血腥气味', tag: '小 Boss',
      floorY: 600, isBoss: true, bossType: 'butcher',
      platforms: [
        { x: 92, y: 446, w: 178 },
        { x: 1010, y: 446, w: 178 },
        { x: 430, y: 338, w: 190 },
        { x: 660, y: 338, w: 190 }
      ],
      waves: [
        [{ type: 'butcher', x: 970 }],
      ],
      tip: '屠夫冲锋撞墙后会短暂眩晕——那是输出的最好时机。',
    },
    {
      id: 'nest_9', theme: 'nest', index: 8, code: 'I-09',
      name: '孵化厅', sub: 'B6 · 卵囊密布', tag: '小 Boss',
      floorY: 600, isBoss: true, bossType: 'brute',
      platforms: [
        { x: 92, y: 446, w: 178 },
        { x: 1010, y: 446, w: 178 },
        { x: 430, y: 338, w: 190 },
        { x: 660, y: 338, w: 190 }
      ],
      waves: [
        [{ type: 'brute', x: 970 }],
      ],
      tip: '裂颅者比屠夫更快更重，注意它的横扫范围。',
    },
    {
      id: 'core_10', theme: 'core', index: 9, code: 'J-10',
      name: '地下变电站', sub: 'B7 · 高压电弧', tag: '小 Boss',
      floorY: 600, isBoss: true, bossType: 'tyrantLesser',
      platforms: [
        { x: 80, y: 438, w: 170 },
        { x: 1030, y: 438, w: 170 },
        { x: 396, y: 334, w: 190 },
        { x: 694, y: 334, w: 190 }
      ],
      waves: [
        [{ type: 'tyrantLesser', x: 970 }],
      ],
      tip: '暴君雏体体型庞大，酸液弹幕覆盖广，利用高台拉扯。',
    },
    {
      id: 'nest_11', theme: 'nest', index: 10, code: 'K-11',
      name: '变异体产房', sub: 'B7 · 有机质增殖', tag: '小 Boss',
      floorY: 600, isBoss: true, bossType: 'butcher',
      platforms: [
        { x: 92, y: 446, w: 178 },
        { x: 1010, y: 446, w: 178 },
        { x: 430, y: 338, w: 190 },
        { x: 660, y: 338, w: 190 }
      ],
      waves: [
        [{ type: 'butcher', x: 970 }],
      ],
      tip: '屠夫会召来蹒跚者，优先清掉小怪再集火。',
    },
    {
      id: 'core_12', theme: 'core', index: 11, code: 'L-12',
      name: '核心回廊', sub: 'B8 · 熔岩裂纹', tag: '小 Boss',
      floorY: 600, isBoss: true, bossType: 'brute',
      platforms: [
        { x: 80, y: 438, w: 170 },
        { x: 1030, y: 438, w: 170 },
        { x: 396, y: 334, w: 190 },
        { x: 694, y: 334, w: 190 }
      ],
      waves: [
        [{ type: 'brute', x: 970 }],
      ],
      tip: '裂颅者冲锋距离长，引它撞墙换取输出窗口。',
    },
    {
      id: 'lab_13', theme: 'lab', index: 12, code: 'M-13',
      name: '隔离终廊', sub: 'B8 · 最后防线', tag: '小 Boss',
      floorY: 600, isBoss: true, bossType: 'tyrantLesser',
      platforms: [
        { x: 138, y: 500, w: 168 },
        { x: 406, y: 396, w: 210 },
        { x: 716, y: 298, w: 196 },
        { x: 974, y: 430, w: 184 }
      ],
      waves: [
        [{ type: 'tyrantLesser', x: 970 }],
      ],
      tip: '暴君雏体血量更厚，善用补给箱强化后再推进。',
    },
    {
      id: 'core_14', theme: 'core', index: 13, code: 'N-14',
      name: '反应堆前厅', sub: 'B9 · 核心预热', tag: '小 Boss',
      floorY: 600, isBoss: true, bossType: 'brute',
      platforms: [
        { x: 80, y: 438, w: 170 },
        { x: 1030, y: 438, w: 170 },
        { x: 396, y: 334, w: 190 },
        { x: 694, y: 334, w: 190 }
      ],
      waves: [
        [{ type: 'brute', x: 970 }],
      ],
      tip: '最终 Boss 就在下一道门后，调整好武器再进去。',
    },
    {
      id: 'core_15', theme: 'core', index: 14, code: 'O-15',
      name: '零号疫源', sub: 'B9 · 反应堆核心', tag: '最终 Boss',
      floorY: 600, isBoss: true, bossType: 'tyrant', isFinal: true,
      platforms: [
        { x: 80, y: 438, w: 170 },
        { x: 1030, y: 438, w: 170 },
        { x: 396, y: 334, w: 190 },
        { x: 694, y: 334, w: 190 }
      ],
      waves: [
        [{ type: 'tyrant', x: 970 }],
      ],
      tip: '暴君半血后进入狂暴形态：留意地面酸雨预警圈，撞墙眩晕依旧是破绽。',
    }
  ];

  /* ------------------------------------------------------------------ */
  /* 工具函数                                                            */
  /* ------------------------------------------------------------------ */
  function rand(min, max, rng) {
    rng = rng || Math.random;
    return min + (max - min) * rng();
  }
  function randInt(min, max, rng) {
    return Math.floor(rand(min, max + 1, rng));
  }
  function pick(arr, rng) {
    rng = rng || Math.random;
    return arr[Math.floor(rng() * arr.length)];
  }
  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }
  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  let _itemSeq = 1;
  function roundStat(key, value) {
    const meta = STAT_META[key];
    if (!meta) return value;
    if (meta.pct) return Math.round(value * 1000) / 1000;
    return Math.round(value);
  }
  function weightedPick(keys, weights, rng) {
    rng = rng || Math.random;
    let total = 0;
    for (const k of keys) total += (weights[k] || 0);
    let r = rng() * total;
    for (const k of keys) {
      r -= (weights[k] || 0);
      if (r <= 0) return k;
    }
    return keys[keys.length - 1];
  }
  function computeItemPower(stats, gunType) {
    let p = 0;
    for (const k in stats) {
      const meta = STAT_META[k];
      if (!meta) continue;
      p += stats[k] * meta.weight;
    }
    if (gunType && GUNS[gunType]) p *= GUNS[gunType].powerFactor;
    return Math.round(p * 10) / 10;
  }
  function createItem(rarity, slot, level, rng, forceGunType) {
    rng = rng || Math.random;
    let tpl, gunType = null;
    if (slot === 'weapon') {
      const weights = GUN_DROP_WEIGHTS[rarity];
      if (!weights) throw new Error('未开放的装备模板: ' + slot + '/' + rarity);
      gunType = forceGunType && GUNS[forceGunType] ? forceGunType : weightedPick(GUN_TYPE_ORDER, weights, rng);
      tpl = WEAPON_TEMPLATES[gunType][rarity];
    } else {
      tpl = ITEM_TEMPLATES[slot][rarity];
    }
    if (!tpl) throw new Error('未开放的装备模板: ' + slot + '/' + rarity);
    const scale = 1 + 0.075 * (Math.max(1, level) - 1);
    const stats = {};
    for (const key in tpl.stats) {
      const range = tpl.stats[key];
      const raw = rand(range[0], range[1], rng) * scale;
      stats[key] = roundStat(key, raw);
    }
    const item = {
      id: 'it_' + _itemSeq++,
      name: pick(tpl.names, rng),
      rarity: rarity,
      slot: slot,
      level: level,
      stats: stats,
      starter: false,
    };
    if (gunType) item.gunType = gunType;
    item.power = computeItemPower(stats, gunType);
    return item;
  }
  function createStarterWeapon() {
    const item = {
      id: 'starter_weapon',
      name: '幸存者制式手枪',
      rarity: 'blue',
      slot: 'weapon',
      gunType: 'pistol',
      level: 1,
      stats: { damagePct: 0.02, fireRatePct: 0.02 },
      starter: true,
    };
    item.power = computeItemPower(item.stats, 'pistol');
    return item;
  }
  function rollItemRarity(roomIndex, kind, luck, rng) {
    rng = rng || Math.random;
    const l = luck || 0;
    if (kind === 'boss') {
      return rng() < 0.68 + l * 0.06 ? 'purple' : 'blue';
    }
    if (kind === 'miniboss') {
      return rng() < 0.46 + l * 0.08 ? 'purple' : 'blue';
    }
    return rng() < 0.15 + l * 0.035 ? 'purple' : 'blue';
  }
  function formatStat(key, value) {
    const meta = STAT_META[key] || { label: key, pct: false };
    if (meta.pct) {
      const pct = Math.round(value * 1000) / 10;
      return meta.label + ' +' + pct + '%';
    }
    return meta.label + ' +' + Math.round(value) + (meta.suffix || '');
  }
  function formatItemStats(item) {
    return Object.keys(item.stats).map((k) => formatStat(k, item.stats[k]));
  }
  function formatItemSummary(item) {
    const parts = [];
    if (item.slot === 'weapon') parts.push((GUNS[item.gunType] || GUNS.pistol).name);
    formatItemStats(item).forEach((s) => parts.push(s));
    return parts.join(' · ');
  }

  /* 从强化池中按权重抽取不重复的 N 项（跳过已满层） */
  function rollBuffChoices(stacks, count, rng) {
    rng = rng || Math.random;
    const pool = BUFFS.filter((b) => (stacks[b.id] || 0) < b.max);
    const out = [];
    while (out.length < count && pool.length) {
      let total = 0;
      for (const b of pool) total += b.weight;
      let r = rng() * total;
      let idx = 0;
      for (let i = 0; i < pool.length; i++) {
        r -= pool[i].weight;
        if (r <= 0) { idx = i; break; }
        idx = i;
      }
      out.push(pool.splice(idx, 1)[0]);
    }
    return out;
  }
  function rollRandomBuff(stacks, rng) {
    const list = rollBuffChoices(stacks, 1, rng);
    return list[0] || null;
  }

  function buildStats(buffs, equipment) {
    const s = Object.assign({}, BASE_STATS);
    // 强化
    for (const id in buffs) {
      const n = buffs[id] || 0;
      if (!n) continue;
      const def = BUFF_MAP[id];
      if (!def) continue;
      for (const k in def.mods) {
        const v = def.mods[k] * n;
        if (k === 'maxHp') s.maxHpFlat += v;
        else if (k === 'critChance') s.critChanceFlat += v;
        else s[k] = (s[k] || 0) + v;
      }
    }
    // 装备
    for (const slot in equipment) {
      const item = equipment[slot];
      if (!item) continue;
      for (const k in item.stats) {
        const v = item.stats[k];
        if (k === 'maxHp') s.maxHpFlat += v;
        else if (k === 'critChance') s.critChanceFlat += v;
        else if (k === 'armor') s.armor += v;
        else if (k === 'lifesteal') s.lifesteal += v;
        else if (k === 'pickupRange') s.pickupRange += v;
        else if (k === 'damagePct') s.damagePct += v;
        else if (k === 'fireRatePct') s.fireRatePct += v;
        else if (k === 'moveSpeedPct') s.moveSpeedPct += v;
        else if (k === 'dashCooldownPct') s.dashCooldownPct += v;
      }
    }
    const weapon = equipment && equipment.weapon;
    const gun = GUNS[weapon && weapon.gunType] || GUNS.pistol;
    // 伤害/射速加成封顶，避免强化与高级装备叠乘后伤害失控
    const damagePct = Math.min(0.28, s.damagePct);
    const fireRatePct = Math.min(0.45, s.fireRatePct);
    const splitStacks = buffs.split || 0;
    // 分裂弹道每发子弹分摊伤害：总输出只提升约 35%，而不是翻倍
    const splitScale = (1 + 0.25 * splitStacks) * gun.pellets / (gun.pellets + splitStacks);
    const out = {
      maxHp: Math.round(s.maxHp + s.maxHpFlat),
      damage: s.damage * (1 + damagePct) * gun.damageMult * splitScale,
      fireRate: Math.min(7.5, s.fireRate * (1 + fireRatePct) * gun.fireRateMult),
      bulletSpeed: s.bulletSpeed * gun.bulletSpeedMult,
      bulletRange: s.bulletRange * gun.rangeMult,
      moveSpeed: Math.min(470, s.moveSpeed * (1 + s.moveSpeedPct)),
      armor: Math.min(0.62, s.armor),
      critChance: Math.min(0.55, s.critChance + s.critChanceFlat),
      critMult: s.critMult,
      multishot: gun.pellets + splitStacks,
      gun: gun,
      gunType: gun.id,
      gunName: gun.name,
      gunSpread: gun.spread,
      gunPellets: gun.pellets,
      pierce: s.pierce,
      lifesteal: s.lifesteal,
      explosive: s.explosive,
      frost: s.frost,
      chain: s.chain,
      dashCooldown: Math.max(0.62, s.dashCooldown * (1 - s.dashCooldownPct)),
      pickupRange: s.pickupRange,
      luck: s.luck,
    };
    return out;
  }

  ZB.CONFIG = {
    WORLD, RARITIES, RARITY_ORDER, EQUIP_SLOTS, EQUIP_SLOT_ORDER, STAT_META,
    GUNS, CACHE_ROOMS, GUN_TYPE_ORDER, GUN_DROP_WEIGHTS, EQUIP_SLOT_WEIGHTS, WEAPON_TEMPLATES,
    ITEM_TEMPLATES, BASE_STATS, BUFFS, BUFF_MAP, ENEMIES, ROOMS,
    rand, randInt, pick, clamp, lerp, weightedPick,
    createItem, createStarterWeapon, rollItemRarity, computeItemPower,
    formatStat, formatItemStats, formatItemSummary, rollBuffChoices, rollRandomBuff, buildStats,
  };
})();

/* 尸潮突围：零号疫区 — 主流程 / 战斗 / 界面交互 */
(function () {
  'use strict';
  const ZB = window.ZB;
  const C = ZB.CONFIG;
  const A = ZB.ANIM;
  const S = ZB.SCENERY;
  const Audio = ZB.Audio;
  const W = C.WORLD.W, H = C.WORLD.H, FLOOR = C.WORLD.FLOOR_Y;
  const GRAVITY = C.WORLD.GRAVITY;
  const clamp = C.clamp, rand = C.rand, lerp = C.lerp, pick = C.pick;
  const $ = (id) => document.getElementById(id);

  /* ================================================================== */
  /* 全局状态                                                            */
  /* ================================================================== */
  const G = {
    mode: 'title', overlay: null, codexReturn: null, transition: false, runToken: 0,
    clock: 0, titleTime: 0, runTime: 0,
    roomIndex: 0, roomBase: 0, cameraX: 0, shakeX: 0, shakeY: 0, shake: 0,
    flash: 0, flashColor: '255,60,50', hitStop: 0,
    player: null, target: null,
    enemies: [], bullets: [], enemyBullets: [], acidPools: [], hazards: [], pickups: [],
    particles: [], effects: [], floaters: [], afterimages: [],
    boss: null, bossGhost: 0, bossGhostId: null, bossDefeated: false,
    waveIndex: 0, waveState: 'intro', waveTimer: 0, spawnQueue: [], spawnTimer: 0,
    roomCleared: false, roomClearHandled: false, cache: null, portal: null, portalOpen: false, portalHintCd: 0,
    victoryTimer: -1, deathTimer: -1, guaranteedItemGiven: false, pendingBuffChoices: null,
    selectedItemId: null, lootLog: [], hpGhost: 100, hintTimer: 0, lastHpShown: -1,
    stats: { kills: 0, damageDealt: 0, damageTaken: 0, itemsFound: 0, serumsUsed: 0, buffPicks: 0 },
    input: { left: false, right: false, jump: false, jumpPressed: false, down: false, dashPressed: false },
    uid: 1, sfxLast: {}, debugInvincible: false,
  };

  let canvas, ctx, DPR = 1;
  let el = {};

  /* ================================================================== */
  /* 基础工具                                                            */
  /* ================================================================== */
  function sfx(name, gap) {
    const last = G.sfxLast[name] || -10;
    if (G.clock - last < (gap === undefined ? 0.035 : gap)) return;
    G.sfxLast[name] = G.clock;
    Audio.play(name);
  }
  function uid(prefix) { return prefix + '_' + (G.uid++); }
  function currentRoom() { return C.ROOMS[G.roomIndex]; }
  function easeOut(t) { return 1 - Math.pow(1 - clamp(t, 0, 1), 2.2); }
  function formatTime(sec) {
    sec = Math.max(0, sec);
    const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
    return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
  }
  function rarityName(r) { return (C.RARITIES[r] || {}).name || r; }
  function slotName(s) { return (C.EQUIP_SLOTS[s] || {}).name || s; }
  function itemGlyph(item) {
    if (!item) return '?';
    if (item.slot === 'weapon') return (C.GUNS[item.gunType] || C.GUNS.pistol).glyph;
    return C.EQUIP_SLOTS[item.slot].glyph;
  }
  function itemGunName(item) {
    return (C.GUNS[item && item.gunType] || C.GUNS.pistol).name;
  }
  function hexAlpha(hex, a) {
    const h = hex.replace('#', '');
    const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
    return 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')';
  }
  function rr(ctx, x, y, w, h, r, fill, stroke, lw) {
    r = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2));
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 2; ctx.lineJoin = 'round'; ctx.stroke(); }
  }
  function glow(ctx, x, y, r, rgba) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rgba);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }

  /* ================================================================== */
  /* 玩家 / 属性 / 装备                                                   */
  /* ================================================================== */
  function createPlayer() {
    const p = {
      x: 140, y: FLOOR, vx: 0, vy: 0, facing: 1, aimAngle: 0.02,
      onGround: true, onPlatform: null, airJumps: 1, coyote: 0, dropTimer: 0,
      hp: 100, maxHp: 100, radius: 16, height: 60,
      buffs: {}, equipment: { weapon: C.createStarterWeapon(), armor: null, boots: null, core: null }, bag: [],
      stats: null, fireTimer: 0, kick: 0, dashTimer: 0, dashCd: 0, dashDir: 1,
      invuln: 0, hurtTimer: 0, stunTimer: 0, flash: 0,
      action: 'idle', animTime: 0, alive: true, lastHurtBy: '', healAccum: 0, runDustTimer: 0,
    };
    p.stats = C.buildStats(p.buffs, p.equipment);
    p.maxHp = p.stats.maxHp; p.hp = p.maxHp;
    return p;
  }
  function recomputeStats(healDelta) {
    const p = G.player; if (!p) return;
    const oldMax = p.maxHp;
    p.stats = C.buildStats(p.buffs, p.equipment);
    p.maxHp = p.stats.maxHp;
    if (healDelta !== false && p.maxHp > oldMax) p.hp = Math.min(p.maxHp, p.hp + (p.maxHp - oldMax));
    p.hp = Math.min(p.hp, p.maxHp);
  }
  function approxDps() {
    const p = G.player; if (!p) return 0;
    const s = p.stats;
    const critFactor = 1 + s.critChance * (s.critMult - 1);
    const fxFactor = 1 + s.explosive * 0.18 + s.chain * 0.1;
    return s.damage * s.fireRate * s.multishot * critFactor * fxFactor;
  }
  function findTarget() {
    const p = G.player; if (!p || !p.alive) return null;
    let best = null;
    // 自动锁定距离跟随当前武器的有效射程（霰弹枪更近，步枪更远）
    let bestD = Math.max(360, p.stats.bulletRange + 36);
    for (const e of G.enemies) {
      if (e.state === 'dead' || e.state === 'spawn') continue;
      const tx = e.x, ty = e.y - e.height * 0.52;
      const d = Math.hypot(tx - p.x, ty - (p.y - 34));
      if (d < bestD) { bestD = d; best = e; }
    }
    return best;
  }
  function aimPointOf(e) {
    return { x: e.x, y: e.y - e.height * (e.isBoss ? 0.56 : 0.5) };
  }
  function addBuff(id, opts) {
    opts = opts || {};
    const p = G.player; const def = C.BUFF_MAP[id];
    if (!p || !def) return false;
    const cur = p.buffs[id] || 0;
    if (cur >= def.max) return false;
    p.buffs[id] = cur + 1;
    G.stats.buffPicks++;
    G.stats.serumsUsed++;
    recomputeStats(true);
    if (def.healOnPick) healPlayer(def.healOnPick, { silent: true });
    spawnBuffBurst(p.x, p.y - 36, def.tier);
    renderBuffDock();
    updateHud(true);
    if (!opts.silent) {
      sfx('serum', 0.05);
      toast({
        tier: def.tier, glyph: def.glyph,
        title: '强化血清 · ' + def.name + (p.buffs[id] > 1 ? ' ×' + p.buffs[id] : ''),
        sub: def.desc,
      });
      addFloater(p.x, p.y - 86, def.name, def.tier === 'purple' ? '#e0c4ff' : '#9fe8ff', 18, false, 1.1);
    }
    return true;
  }
  function applyRandomBuff() {
    const p = G.player;
    const def = C.rollRandomBuff(p.buffs);
    if (!def) {
      healPlayer(25, { silent: false });
      toast({ tier: 'green', glyph: '愈', title: '血清已满层', sub: '转化为应急治疗：生命 +25' });
      sfx('heal', 0.05);
      return;
    }
    addBuff(def.id);
  }
  function healPlayer(amount, opts) {
    opts = opts || {};
    const p = G.player; if (!p || !p.alive || amount <= 0) return 0;
    const before = p.hp;
    p.hp = Math.min(p.maxHp, p.hp + amount);
    const healed = p.hp - before;
    if (healed <= 0) return 0;
    if (opts.lifesteal) {
      p.healAccum += healed;
      if (p.healAccum >= 3) {
        const n = Math.round(p.healAccum);
        addFloater(p.x + rand(-8, 8), p.y - 74, '+' + n, '#86efac', 16, false, 0.6);
        p.healAccum -= n;
      }
    } else if (!opts.silent) {
      addFloater(p.x, p.y - 76, '+' + Math.round(healed), '#86efac', 21, false, 0.85);
    }
    if (opts.sound) sfx('heal', 0.05);
    return healed;
  }

  function addItemToBag(item) {
    const p = G.player;
    if (!item) return null;
    if (p.bag.length < 12) { p.bag.push(item); return null; }
    // 背包已满：替换战力最低的一件，否则分解
    let lowIdx = 0;
    for (let i = 1; i < p.bag.length; i++) if (p.bag[i].power < p.bag[lowIdx].power) lowIdx = i;
    if (item.power > p.bag[lowIdx].power + 0.5) {
      const removed = p.bag[lowIdx];
      p.bag[lowIdx] = item;
      return { replaced: removed };
    }
    return { salvaged: item };
  }
  function grantItem(item, source) {
    const p = G.player; if (!p || !item) return;
    G.stats.itemsFound++;
    G.lootLog.push(item);
    const eq = p.equipment[item.slot];
    const rarity = C.RARITIES[item.rarity];
    const summary = C.formatItemSummary(item);
    if (!eq || item.power > eq.power + 0.5) {
      p.equipment[item.slot] = item;
      if (eq) {
        const res = addItemToBag(eq);
        if (res && res.salvaged) healPlayer(6, { silent: true });
      }
      recomputeStats(true);
      spawnEquipBurst(p.x, p.y - 40, rarity.color);
      sfx('equip', 0.05);
      toast({
        tier: item.rarity, glyph: itemGlyph(item),
        title: (source === 'cache' ? '补给附赠 · 自动装备 ' : '自动装备 · ') + item.name + ' Lv.' + item.level,
        sub: '[' + rarity.name + '] ' + summary,
      });
      addFloater(p.x, p.y - 88, item.slot === 'weapon' ? '切换武器 · ' + itemGunName(item) : '装备升级', rarity.color, 18, false, 1.15);
      renderEquipStrip(); renderBuffDock(); updateHud(true);
    } else {
      const res = addItemToBag(item);
      if (res && res.salvaged) {
        healPlayer(6, { silent: true });
        sfx('pickup', 0.05);
        toast({
          tier: 'orange', glyph: '拆',
          title: '背包已满 · 分解 ' + item.name,
          sub: '转化为零件：生命 +6',
        });
      } else {
        sfx('pickup', 0.05);
        toast({
          tier: item.rarity, glyph: itemGlyph(item),
          title: '获得装备 · ' + item.name + ' Lv.' + item.level,
          sub: '[' + rarity.name + '] ' + summary + ' · 已放入背包',
        });
      }
      renderEquipStrip(); renderBuffDock(); updateHud(true);
    }
  }
  function equipFromBag(itemId) {
    const p = G.player; if (!p) return;
    const idx = p.bag.findIndex((it) => it.id === itemId);
    if (idx < 0) return;
    const item = p.bag[idx];
    const old = p.equipment[item.slot];
    p.bag.splice(idx, 1);
    p.equipment[item.slot] = item;
    if (old) p.bag.push(old);
    recomputeStats(true);
    sfx('equip', 0.05);
    G.selectedItemId = item.id;
    renderInventory(); renderEquipStrip(); updateHud(true);
  }

  /* ================================================================== */
  /* 粒子 / 特效 / 飘字                                                   */
  /* ================================================================== */
  function addParticle(o) {
    if (G.particles.length > 560) G.particles.splice(0, 20);
    G.particles.push(Object.assign({
      x: 0, y: 0, vx: 0, vy: 0, life: 0.4, maxLife: 0.4, size: 3, color: '#ffb066',
      gravity: 0, drag: 0, shape: 'circle', rot: 0, rotV: 0, alpha: 1,
    }, o));
  }
  function spawnDust(x, y, n, color, scale) {
    scale = scale || 1;
    for (let i = 0; i < n; i++) {
      addParticle({
        x: x + rand(-10, 10) * scale, y: y - rand(0, 5), vx: rand(-55, 55) * scale, vy: rand(-60, -12) * scale,
        life: rand(0.25, 0.5), maxLife: 0.5, size: rand(2.5, 5.5) * scale, color: color || '#9a8c7f',
        gravity: -20, drag: 0.08, shape: 'smoke', alpha: 0.42,
      });
    }
  }
  function spawnHitSparks(x, y, crit, frost) {
    const color = crit ? '#ffe066' : frost ? '#9fe8ff' : '#ffd9a8';
    const n = crit ? 10 : 6;
    for (let i = 0; i < n; i++) {
      const a = rand(0, Math.PI * 2), sp = rand(90, crit ? 300 : 210);
      addParticle({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30, life: rand(0.14, 0.3), maxLife: 0.3,
        size: rand(1.6, crit ? 3.6 : 2.8), color, gravity: 380, drag: 0.06, shape: 'spark', alpha: 0.95,
      });
    }
    addParticle({ x, y, life: 0.12, maxLife: 0.12, size: crit ? 26 : 16, color: crit ? '#ffe89a' : '#ffffff', shape: 'flash', alpha: 0.85 });
  }
  function spawnDeathBurst(e) {
    const boss = e.isBoss;
    const n = boss ? 46 : (e.type === 'spitter' ? 20 : 15);
    const colors = e.type === 'spitter' ? ['#9fe35a', '#6fa83a', '#d3ff7a', '#3a4a2a'] :
      e.type === 'runner' ? ['#9bb6b1', '#7a2024', '#5b817d', '#e8e1cf'] :
        e.def.bossClass === 'colossus' ? ['#ff7a2a', '#ffd27a', '#4a5a50', '#1b2627', '#ff4a1e'] :
          e.def.bossClass === 'cleaver' ? ['#7f1d20', '#839274', '#5b2a2a', '#aeb9bd'] :
            ['#8ea77a', '#6e2024', '#5b4a3d', '#3a332c'];
    for (let i = 0; i < n; i++) {
      const a = rand(-Math.PI, Math.PI), sp = rand(60, boss ? 360 : 230);
      addParticle({
        x: e.x + rand(-e.radius * 0.5, e.radius * 0.5), y: e.y - rand(10, e.height * 0.85),
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - rand(30, 150), life: rand(0.35, boss ? 1.0 : 0.65), maxLife: 0.9,
        size: rand(2.5, boss ? 8 : 5), color: pick(colors), gravity: 680, drag: 0.04,
        shape: boss && i % 5 === 0 ? 'square' : 'circle', alpha: 0.95, rot: rand(0, 6), rotV: rand(-8, 8),
      });
    }
    addEffect({ type: 'ring', x: e.x, y: e.y - e.height * 0.45, r0: 8, r1: boss ? 170 : 54, life: 0.32, maxLife: 0.32, color: boss ? '#ffb066' : '#b9e08a', width: boss ? 7 : 3 });
  }
  function spawnBlood(x, y, dir, n) {
    for (let i = 0; i < n; i++) {
      addParticle({
        x, y, vx: dir * rand(40, 230) + rand(-60, 60), vy: rand(-180, 40), life: rand(0.3, 0.55), maxLife: 0.55,
        size: rand(2, 4.5), color: i % 3 === 0 ? '#ffb0a0' : '#ff5a4a', gravity: 720, drag: 0.03, shape: 'circle', alpha: 0.95,
      });
    }
  }
  function spawnDebris(x, y, n, color) {
    for (let i = 0; i < n; i++) {
      addParticle({
        x: x + rand(-30, 30), y: y - rand(0, 16), vx: rand(-210, 210), vy: rand(-420, -120), life: rand(0.45, 0.95), maxLife: 0.95,
        size: rand(3, 7.5), color: color || '#b9a48a', gravity: 1250, drag: 0.015, shape: 'square', alpha: 0.95, rot: rand(0, 6), rotV: rand(-10, 10),
      });
    }
  }
  function spawnBuffBurst(x, y, tier) {
    const color = tier === 'purple' ? '#d8b4fe' : '#7fe8ff';
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + rand(-0.2, 0.2), sp = rand(70, 190);
      addParticle({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40, life: rand(0.35, 0.65), maxLife: 0.65, size: rand(2, 4.5), color, gravity: -60, drag: 0.08, shape: 'circle', alpha: 0.9 });
    }
    addEffect({ type: 'ring', x, y, r0: 10, r1: 70, life: 0.4, maxLife: 0.4, color, width: 4 });
  }
  function spawnEquipBurst(x, y, color) {
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2 + rand(-0.2, 0.2), sp = rand(90, 240);
      addParticle({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 50, life: rand(0.4, 0.75), maxLife: 0.75, size: rand(2, 4.5), color, gravity: 80, drag: 0.06, shape: 'spark', alpha: 0.95 });
    }
    addEffect({ type: 'ring', x, y, r0: 14, r1: 88, life: 0.45, maxLife: 0.45, color, width: 4 });
  }
  function addEffect(e) {
    if (G.effects.length > 60) G.effects.shift();
    e.maxLife = e.maxLife || e.life;
    G.effects.push(e);
  }
  function addFloater(x, y, text, color, size, crit, dur) {
    if (G.floaters.length > 70) G.floaters.shift();
    G.floaters.push({ x, y, text: String(text), color: color || '#fff', size: size || 18, life: dur || 0.8, maxLife: dur || 0.8, crit: !!crit, vy: crit ? 52 : 42 });
  }

  /* ================================================================== */
  /* 敌人生成 / 伤害 / 死亡                                               */
  /* ================================================================== */
  function spawnEnemy(type, localX, opts) {
    opts = opts || {};
    const def = C.ENEMIES[type];
    if (!def) return null;
    const base = G.roomBase; const p = G.player;
    let x = base + localX;
    if (!opts.isBossSpawn && !opts.summoned && Math.abs(x - p.x) < 190) x = base + (W - localX);
    x = clamp(x, base + 46, base + W - 46);
    const scale = def.kind === 'minion' ? 1 + G.roomIndex * 0.25 : 1;
    const hp = Math.round(def.hp * scale);
    const e = {
      id: uid('e'), type, def, x, y: FLOOR, vx: 0, vy: 0, facing: -1,
      hp, maxHp: hp, radius: def.radius, height: def.height, roomBase: base,
      state: 'spawn', stateTimer: 0, spawnTimer: def.kind === 'boss' ? 1.35 : def.kind === 'miniboss' ? 1.05 : 0.58,
      spawnMax: def.kind === 'boss' ? 1.35 : def.kind === 'miniboss' ? 1.05 : 0.58,
      animAction: 'idle', animTime: 0, flash: 0, slowTimer: 0, slowFactor: 1, knockVx: 0,
      onGround: true, onPlatform: null, attackCd: rand(0.3, 0.8), jumpCd: rand(0.6, 1.4), lungeVx: 0, hitPlayer: false,
      deathTimer: 0, isBoss: def.kind === 'boss' || def.kind === 'miniboss',
      bossClass: def.bossClass || null, art: def.art || type, scale: def.scale || 1,
      ignorePlatforms: def.kind !== 'minion', phase: 1, chargeDir: 0, chargeHit: false, enraged: false,
      slam66: false, slam33: false, slamQueued: false, pendingPhase: false, summon70: false, summon25: false,
      secondSlamTimer: 0, secondSlamScheduled: false, remove: false, spawnedByBoss: !!opts.summoned,
    };
    G.enemies.push(e);
    if (e.isBoss) {
      G.boss = e; G.bossGhost = e.hp; G.bossGhostId = e.id; G.bossDefeated = false;
    }
    return e;
  }
  function setAnim(e, action) {
    if (e.animAction !== action) { e.animAction = action; e.animTime = 0; }
  }
  function bossStart(e, state, timer, anim) {
    e.state = state; e.stateTimer = timer; e.animAction = anim; e.animTime = 0;
    e.vx = 0; e.hitPlayer = false; e.chargeHit = false;
  }
  function damageEnemy(e, dmg, opts) {
    opts = opts || {};
    if (!e || e.state === 'dead' || e.state === 'spawn') return 0;
    let mult = 1;
    if (e.state === 'stun') mult *= 1.3;
    const actual = Math.max(1, Math.round(dmg * mult));
    e.hp -= actual;
    G.stats.damageDealt += actual;
    e.flash = Math.max(e.flash, opts.crit ? 0.55 : 0.3);
    let color = '#ffffff';
    if (e.state === 'stun') color = '#ffb347';
    else if (opts.crit) color = '#ffe066';
    else if (opts.source === 'explosion') color = '#ffb066';
    else if (opts.source === 'chain') color = '#d0bfff';
    if (!opts.silentNumber) {
      addFloater(e.x + rand(-14, 14), e.y - e.height * 0.68 + rand(-10, 8), (opts.crit ? '✦' : '') + actual, color, opts.crit ? 27 : (e.isBoss ? 20 : 18), !!opts.crit);
    }
    if (e.hp <= 0) {
      e.hp = 0;
      killEnemy(e, opts);
    } else {
      if (!e.isBoss) e.knockVx += (opts.knockX || 0) * (1 - (e.def.knockResist || 0));
      if (e.isBoss && opts.bullet) sfx('bossHurt', 0.055);
    }
    return actual;
  }
  function killEnemy(e, opts) {
    if (!e || e.state === 'dead') return;
    const wasBoss = e.isBoss;
    e.state = 'dead'; e.hp = 0; e.vx = 0; e.vy = 0; e.knockVx = 0;
    e.animAction = 'dead'; e.animTime = 0;
    e.deathTimer = e.def.bossClass === 'colossus' ? 2.5 : e.def.bossClass === 'cleaver' ? 1.9 : 0.9;
    G.stats.kills++;
    spawnDeathBurst(e);
    sfx('kill', 0.04);
    if (wasBoss) onBossDeath(e); else dropLoot(e);
  }
  function dropLoot(e) {
    const p = G.player, def = e.def, luck = p.stats.luck;
    if (Math.random() < (def.equipChance || 0.025) + luck * 0.006) {
      const rarity = C.rollItemRarity(G.roomIndex, 'minion', luck);
      const slot = C.weightedPick(C.EQUIP_SLOT_ORDER, C.EQUIP_SLOT_WEIGHTS);
      const item = C.createItem(rarity, slot, Math.min(5, G.roomIndex + 1));
      spawnPickup('item', e.x, e.y - 12, { item }, rand(-75, 75), -rand(260, 350));
    }
    if (Math.random() < (def.serumChance || 0.03) + luck * 0.006) {
      spawnPickup('serum', e.x + rand(-14, 14), e.y - 12, {}, rand(-65, 65), -rand(250, 330));
    }
    if (Math.random() < (def.medkitChance || 0.045) + (p.hp < p.maxHp * 0.6 ? 0.03 : 0)) {
      spawnPickup('medkit', e.x + rand(-14, 14), e.y - 12, {}, rand(-55, 55), -rand(250, 320));
    }
  }
  function spawnPickup(kind, x, y, data, vx, vy) {
    const pk = Object.assign({
      id: uid('pk'), kind, x, y, vx: vx || 0, vy: vy || 0, age: 0, magnet: false, magnetForce: false,
      seed: rand(0, 10), baseY: FLOOR,
    }, data || {});
    G.pickups.push(pk);
    return pk;
  }
  function collectPickup(pk) {
    const p = G.player;
    if (pk.kind === 'item') {
      grantItem(pk.item, 'pickup');
    } else if (pk.kind === 'serum') {
      applyRandomBuff();
    } else if (pk.kind === 'medkit') {
      const healed = healPlayer(26, { sound: true });
      if (healed <= 0) return;
      sfx('heal', 0.05);
    }
    spawnPickupSpark(pk.x, pk.y - 20, pk.kind, pk.item);
  }
  function spawnPickupSpark(x, y, kind, item) {
    const color = kind === 'item' && item ? C.RARITIES[item.rarity].color : kind === 'medkit' ? '#ff7a7a' : '#a3f07a';
    for (let i = 0; i < 9; i++) {
      const a = rand(0, Math.PI * 2), sp = rand(50, 160);
      addParticle({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40, life: rand(0.25, 0.5), maxLife: 0.5, size: rand(1.8, 4), color, gravity: 60, drag: 0.07, shape: 'circle', alpha: 0.9 });
    }
  }
  function collectAllPickups() {
    const list = G.pickups.slice();
    G.pickups.length = 0;
    for (const pk of list) collectPickup(pk);
  }
  function spawnBossLoot(e, kind) {
    const p = G.player, luck = p.stats.luck;
    if (kind === 'miniboss') {
      // 7 个小 Boss 不再每件必掉：约 35% 概率掉 1 件，25% 概率掉血清
      if (Math.random() < (e.def.equipChance || 0.35) + luck * 0.02) {
        const rarity = C.rollItemRarity(3, 'miniboss', luck);
        const item = C.createItem(rarity, C.weightedPick(C.EQUIP_SLOT_ORDER, C.EQUIP_SLOT_WEIGHTS), 4);
        spawnPickup('item', e.x - 40, e.y - 50, { item }, rand(-90, 90), -rand(370, 450));
      }
      if (Math.random() < (e.def.serumChance || 0.25)) {
        spawnPickup('serum', e.x + 20, e.y - 50, {}, rand(-50, 50), -410);
      }
      if (p.hp < p.maxHp * 0.55) spawnPickup('medkit', e.x + 60, e.y - 50, {}, rand(40, 100), -380);
    } else {
      // 最终大 Boss：稳定 2 件，40% 概率第 3 件，且首件必为史诗（紫）
      const count = Math.random() < 0.4 ? 3 : 2;
      for (let i = 0; i < count; i++) {
        const rarity = i === 0 ? 'purple' : C.rollItemRarity(4, 'boss', luck);
        const item = C.createItem(rarity, C.weightedPick(C.EQUIP_SLOT_ORDER, C.EQUIP_SLOT_WEIGHTS), 5);
        const pk = spawnPickup('item', e.x - 70 + i * 70, e.y - 50, { item }, rand(-140, 140), -rand(420, 520));
        pk.magnetForce = true; pk.age = 1;
      }
      const pk = spawnPickup('serum', e.x, e.y - 50, {}, rand(-70, 70), -rand(420, 500));
      pk.magnetForce = true; pk.age = 1;
    }
  }
  function onBossDeath(e) {
    G.bossDefeated = true;
    G.enemyBullets.length = 0; G.acidPools.length = 0; G.hazards.length = 0;
    G.shake = Math.max(G.shake, 16); G.flash = 0.55; G.flashColor = '255,220,170';
    addEffect({ type: 'ring', x: e.x, y: e.y - e.height * 0.45, r0: 40, r1: 300, life: 0.65, maxLife: 0.65, color: '#ffb066', width: 10 });
    addEffect({ type: 'ring', x: e.x, y: e.y - e.height * 0.45, r0: 20, r1: 190, life: 0.45, maxLife: 0.45, color: '#fff0c0', width: 5 });
    for (const other of G.enemies) {
      if (other !== e && other.state !== 'dead') {
        other.hp = 0; other.state = 'dead'; other.animAction = 'dead'; other.animTime = 0; other.deathTimer = 0.8;
        spawnDeathBurst(other);
      }
    }
    sfx('roar', 0.2);
    if (!e.def.isFinal) {
      spawnBossLoot(e, 'miniboss');
      G.roomCleared = true; G.roomClearHandled = true; G.waveState = 'cleared';
      const hasCache = C.CACHE_ROOMS.indexOf(G.roomIndex) !== -1;
      if (hasCache) {
        G.cache = { x: G.roomBase + 1035, y: FLOOR, used: false, spawnTimer: 1.15, openAnim: 0 };
        G.portal = { x: G.roomBase + 1212, y: FLOOR, open: false, spawnTimer: 1.2 };
        G.portalOpen = false;
      } else {
        G.cache = null;
        G.portal = { x: G.roomBase + 1212, y: FLOOR, open: true, spawnTimer: 1.2 };
        G.portalOpen = true;
      }
      addFloater(e.x, e.y - e.height - 26, '巢穴守卫已倒下', '#ffd166', 24, true, 1.8);
      sfx('waveClear', 0.2);
      renderRoomTrack(); updateHud(true);
    } else {
      spawnBossLoot(e, 'boss');
      G.victoryTimer = 2.7;
      Audio.stopMusic();
    }
  }

  /* ================================================================== */
  /* 玩家伤害与死亡                                                       */
  /* ================================================================== */
  function damagePlayer(amount, sourceX, sourceName) {
    const p = G.player;
    if (!p || !p.alive || G.debugInvincible) return false;
    if (p.invuln > 0 || p.dashTimer > 0) return false;
    const dmg = Math.max(1, Math.round(amount * (1 - p.stats.armor)));
    p.hp -= dmg;
    G.stats.damageTaken += dmg;
    p.lastHurtBy = sourceName || '感染者';
    p.invuln = 0.75; p.hurtTimer = 0.3; p.flash = 0.6;
    const dir = (sourceX !== undefined && sourceX !== null) ? (p.x >= sourceX ? 1 : -1) : -p.facing;
    if (p.dashTimer <= 0) {
      p.vx = dir * 280; p.vy = -240; p.onGround = false; p.onPlatform = null; p.stunTimer = 0.18;
    }
    G.shake = Math.max(G.shake, 9); G.flash = Math.max(G.flash, 0.42); G.flashColor = '255,50,45';
    addFloater(p.x, p.y - 76, '-' + dmg, '#ff6b5e', 24, true, 0.9);
    spawnBlood(p.x, p.y - 36, dir, 10);
    sfx('hurt', 0.06);
    if (p.hp <= 0) { p.hp = 0; playerDie(sourceName); }
    updateHud(true);
    return true;
  }
  function playerDie(cause) {
    const p = G.player;
    p.alive = false; p.hp = 0; p.action = 'dead'; p.animTime = 0;
    p.vx = 0; p.vy = -190; p.onGround = false; p.onPlatform = null; p.dashTimer = 0; p.invuln = 0;
    p.lastHurtBy = cause || p.lastHurtBy || '感染者';
    G.deathTimer = 1.3; G.shake = Math.max(G.shake, 14); G.flash = 0.55; G.flashColor = '255,40,40';
    spawnBlood(p.x, p.y - 40, -p.facing, 18);
    clearInput();
  }

  /* ================================================================== */
  /* 武器 / 子弹 / 异常效果                                               */
  /* ================================================================== */
  function fireWeapon() {
    const p = G.player, st = p.stats;
    const gun = st.gun || C.GUNS.pistol;
    const aim = p.aimAngle;
    const count = st.multishot; // 手枪/冲锋枪/步枪为弹道数；霰弹枪为弹丸总数（含分裂弹道加成）
    const extra = Math.max(0, count - gun.pellets);
    let totalSpread = 0;
    if (gun.pellets > 1) totalSpread = gun.spread + extra * 0.06;
    else totalSpread = 0.105 * (count - 1);
    const jitter = (Math.random() * 2 - 1) * (gun.pellets > 1 ? gun.spread * 0.45 : gun.spread);
    const baseAim = aim + jitter;
    const mz = A.getMuzzle(p);
    const tint = gun.id === 'shotgun' ? '#ffcf8a' : gun.id === 'rifle' ? '#bfe8ff' : '#8fefff';
    const fxDone = { explosion: false, chain: false };
    for (let i = 0; i < count; i++) {
      const a = baseAim + (count > 1 ? (i - (count - 1) / 2) * (totalSpread / (count - 1)) : 0);
      const off = count > 1 ? (i - (count - 1) / 2) * 1.5 : 0;
      const ox = mz.x + Math.cos(a + Math.PI / 2) * off;
      const oy = mz.y + Math.sin(a + Math.PI / 2) * off;
      G.bullets.push({
        x: ox, y: oy, px: ox, py: oy, vx: Math.cos(a) * st.bulletSpeed, vy: Math.sin(a) * st.bulletSpeed,
        angle: a, life: st.bulletRange / st.bulletSpeed, damage: st.damage, baseDamage: st.damage,
        critChance: st.critChance, critMult: st.critMult, lifesteal: st.lifesteal,
        pierceLeft: st.pierce, explosive: st.explosive, frost: st.frost, chain: st.chain,
        knock: gun.knockMult || 1, tint: tint, trail: gun.id === 'shotgun' ? 0.018 : gun.id === 'smg' ? 0.02 : 0.025,
        hitSet: new Set(), chainHit: new Set(), fxDone: fxDone,
      });
    }
    addEffect({
      type: 'muzzle', x: mz.x, y: mz.y, angle: aim, life: gun.id === 'shotgun' ? 0.075 : 0.055,
      maxLife: gun.id === 'shotgun' ? 0.075 : 0.055, size: gun.muzzleSize || 1,
      color: gun.id === 'shotgun' ? '#ffd9a0' : '#ffe6a8',
    });
    if (gun.id === 'shotgun') {
      for (let i = 0; i < 4; i++) {
        addParticle({
          x: mz.x, y: mz.y, vx: Math.cos(aim) * rand(40, 150) + rand(-30, 30), vy: Math.sin(aim) * rand(40, 150) + rand(-40, 20),
          life: rand(0.25, 0.45), maxLife: 0.45, size: rand(4, 7), color: '#c9c2b5', gravity: -30, drag: 0.08, shape: 'smoke', alpha: 0.35,
        });
      }
    }
    // 抛壳
    const shellX = p.x + Math.cos(aim) * 18, shellY = p.y - 47 + Math.sin(aim) * 18;
    addParticle({
      x: shellX, y: shellY, vx: -Math.cos(aim) * 80 + rand(-30, 30), vy: rand(-170, -90),
      life: 0.55, maxLife: 0.55, size: gun.id === 'shotgun' ? 3.2 : gun.id === 'smg' ? 2.1 : 2.5, color: gun.casing || '#e8b24a',
      gravity: 900, drag: 0.02, shape: 'rect', rot: rand(0, 6), rotV: rand(-14, 14), alpha: 0.9,
    });
    p.kick = gun.recoil || 1;
    p.fireTimer += 1 / st.fireRate;
    G.shake = Math.max(G.shake, 0.55 + (gun.recoil || 1) * 0.8);
    sfx('shoot_' + gun.id, gun.id === 'smg' ? 0.026 : 0.034);
  }
  function applyFrost(e, level) {
    const isBoss = e.isBoss;
    const factor = isBoss ? Math.max(0.68, 0.9 - 0.045 * level) : Math.max(0.4, 0.74 - 0.11 * level);
    const dur = isBoss ? 0.7 + 0.15 * level : 1.1 + 0.3 * level;
    e.slowFactor = Math.min(e.slowTimer > 0 ? e.slowFactor : 1, factor);
    e.slowTimer = Math.max(e.slowTimer, dur);
  }
  function triggerExplosion(x, y, r, dmg, primary) {
    addEffect({ type: 'explosion', x, y, r, life: 0.34, maxLife: 0.34 });
    for (let i = 0; i < 8; i++) {
      const a = rand(0, Math.PI * 2), sp = rand(80, 260);
      addParticle({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40, life: rand(0.2, 0.45), maxLife: 0.45, size: rand(2.5, 5.5), color: i % 2 ? '#ffb066' : '#ffe08a', gravity: 180, drag: 0.05, shape: 'circle', alpha: 0.95 });
    }
    G.shake = Math.max(G.shake, 3);
    sfx('explosion', 0.06);
    for (const e of G.enemies) {
      if (!e || e === primary || e.state === 'dead' || e.state === 'spawn') continue;
      const cx = e.x, cy = e.y - e.height * 0.48;
      if (Math.hypot(cx - x, cy - y) < r + e.radius * 0.55) {
        damageEnemy(e, dmg, { source: 'explosion', knockX: (e.x >= x ? 1 : -1) * 90 });
      }
    }
  }
  function triggerChain(x, y, dmg, level, primary, chainHit) {
    let from = { x, y };
    const jumps = 1 + level;
    for (let j = 0; j < jumps; j++) {
      let best = null, bestD = 240;
      for (const e of G.enemies) {
        if (!e || e === primary || e.state === 'dead' || e.state === 'spawn' || chainHit.has(e.id)) continue;
        const cx = e.x, cy = e.y - e.height * 0.5;
        const d = Math.hypot(cx - from.x, cy - from.y);
        if (d < bestD) { bestD = d; best = e; }
      }
      if (!best) break;
      chainHit.add(best.id);
      const to = { x: best.x, y: best.y - best.height * 0.5 };
      const pts = [from];
      const segs = 4;
      for (let k = 1; k < segs; k++) {
        const t = k / segs;
        pts.push({ x: lerp(from.x, to.x, t) + rand(-16, 16), y: lerp(from.y, to.y, t) + rand(-16, 16) });
      }
      pts.push(to);
      addEffect({ type: 'lightning', points: pts, life: 0.18, maxLife: 0.18 });
      damageEnemy(best, dmg, { source: 'chain' });
      from = to;
    }
  }
  function updateBullets(dt) {
    const base = G.roomBase, p = G.player;
    for (let i = G.bullets.length - 1; i >= 0; i--) {
      const b = G.bullets[i];
      b.px = b.x; b.py = b.y;
      b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
      if (b.life <= 0 || b.x < base + 10 || b.x > base + W - 10 || b.y < 12 || b.y > FLOOR + 4) {
        if (b.life <= 0 && b.y > FLOOR - 6) spawnDust(b.x, FLOOR, 1, '#ffcf8a', 0.6);
        G.bullets.splice(i, 1);
        continue;
      }
      let removed = false;
      for (const e of G.enemies) {
        if (!e || e.state === 'dead' || e.state === 'spawn') continue;
        if (b.hitSet.has(e.id)) continue;
        const halfW = e.radius * (e.isBoss ? 1.02 : 0.95) + 4;
        const top = e.y - e.height * 0.95, bottom = e.y - 4;
        if (b.x < e.x - halfW || b.x > e.x + halfW || b.y < top || b.y > bottom) continue;
        // 命中
        b.hitSet.add(e.id);
        const crit = Math.random() < b.critChance;
        const dmg = b.damage * (crit ? b.critMult : 1);
        const actual = damageEnemy(e, dmg, { crit, bullet: true, knockX: (b.vx >= 0 ? 1 : -1) * 70 * (b.knock || 1) });
        if (actual > 0) {
          if (b.lifesteal > 0 && p.alive) healPlayer(actual * b.lifesteal, { lifesteal: true });
          if (b.frost > 0 && e.state !== 'dead') applyFrost(e, b.frost);
          if (b.explosive > 0 && !b.fxDone.explosion) {
            b.fxDone.explosion = true;
            triggerExplosion(b.x, b.y, 40 + b.explosive * 8, b.baseDamage * (0.28 + b.explosive * 0.06), e);
          }
          if (b.chain > 0 && !b.fxDone.chain) {
            b.fxDone.chain = true;
            b.chainHit.add(e.id);
            triggerChain(b.x, b.y, b.baseDamage * 0.35, b.chain, e, b.chainHit);
          }
          spawnHitSparks(b.x, b.y, crit, b.frost > 0);
          sfx(crit ? 'crit' : 'hit', 0.035);
        }
        if (b.pierceLeft > 0) { b.pierceLeft--; }
        else { G.bullets.splice(i, 1); removed = true; }
        break;
      }
      if (removed) continue;
    }
  }

  /* ================================================================== */
  /* 敌人 AI：小怪                                                        */
  /* ================================================================== */
  function enemyJump(e, power) {
    e.vy = -power; e.onGround = false; e.onPlatform = null;
  }
  function updateMinion(e, dt) {
    const p = G.player, def = e.def, base = e.roomBase;
    const dx = p.x - e.x, dir = dx >= 0 ? 1 : -1, adx = Math.abs(dx), dy = p.y - e.y;
    const slow = e.slowTimer > 0 ? e.slowFactor : 1;
    e.attackCd -= dt; e.jumpCd -= dt;
    e.lungeVx = 0;
    if (!p.alive) {
      if (e.state === 'windup' || e.state === 'strike') { e.state = 'chase'; e.attackCd = 1.0; setAnim(e, 'idle'); }
    }
    if (e.type === 'shambler') {
      if (e.state === 'chase') {
        e.facing = dir;
        const wantMove = adx > def.attackRange - 8 || Math.abs(dy) > 72;
        e.vx = wantMove ? dir * def.speed * slow : 0;
        setAnim(e, wantMove ? 'walk' : 'idle');
        if (e.onGround && dy < -55 && adx < 250 && e.jumpCd <= 0) { enemyJump(e, 780); e.jumpCd = 1.5; }
        if (p.alive && adx < def.attackRange && Math.abs(dy) < 74 && e.attackCd <= 0) {
          bossStart(e, 'windup', def.windup, 'windup'); e.facing = dir;
        }
      } else if (e.state === 'windup') {
        e.vx = 0; e.facing = dir; e.stateTimer -= dt;
        if (e.stateTimer <= 0) { e.state = 'strike'; e.stateTimer = def.strike; e.animAction = 'attack'; e.animTime = 0; e.lungeVx = dir * 300; e.hitPlayer = false; }
      } else if (e.state === 'strike') {
        e.vx = e.lungeVx * slow; e.facing = dir;
        if (!e.hitPlayer && adx < def.attackRange + 18 && Math.abs(dy) < 78) {
          if (damagePlayer(def.damage, e.x, def.name)) e.hitPlayer = true;
        }
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) { e.state = 'recover'; e.stateTimer = def.recover; e.animAction = 'idle'; e.animTime = 0; e.vx = 0; e.attackCd = def.attackCd + rand(0, 0.3); }
      } else if (e.state === 'recover') {
        e.vx = 0; e.stateTimer -= dt;
        if (e.stateTimer <= 0) e.state = 'chase';
      }
    } else if (e.type === 'runner') {
      if (e.state === 'chase') {
        e.facing = dir;
        const wantMove = adx > def.attackRange - 6 || Math.abs(dy) > 60;
        e.vx = wantMove ? dir * def.speed * slow : 0;
        setAnim(e, wantMove ? 'run' : 'idle');
        if (e.onGround && dy < -55 && adx < 280 && e.jumpCd <= 0) { enemyJump(e, 860); e.jumpCd = 1.2; }
        if (p.alive && adx < def.attackRange + 24 && Math.abs(dy) < 95 && e.attackCd <= 0) {
          bossStart(e, 'windup', def.windup, 'windup'); e.facing = dir;
        }
      } else if (e.state === 'windup') {
        e.vx = 0; e.facing = dir; e.stateTimer -= dt;
        if (e.stateTimer <= 0) {
          e.state = 'strike'; e.stateTimer = def.strike; e.animAction = 'attack'; e.animTime = 0;
          e.lungeVx = dir * 470; e.vy = -210; e.onGround = false; e.onPlatform = null; e.hitPlayer = false;
        }
      } else if (e.state === 'strike') {
        e.vx = e.lungeVx * slow; e.facing = dir;
        if (!e.hitPlayer && adx < 58 && Math.abs(dy) < 92) {
          if (damagePlayer(def.damage, e.x, def.name)) e.hitPlayer = true;
        }
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) { e.state = 'recover'; e.stateTimer = def.recover; e.animAction = 'idle'; e.animTime = 0; e.vx = 0; e.attackCd = def.attackCd + rand(0, 0.3); }
      } else if (e.state === 'recover') {
        e.vx = 0; e.stateTimer -= dt;
        if (e.stateTimer <= 0) e.state = 'chase';
      }
    } else if (e.type === 'spitter') {
      if (e.state === 'chase') {
        e.facing = dir;
        const dist = Math.hypot(dx, dy * 1.1);
        if (dist < def.keepMin) { e.vx = -dir * def.speed * slow; setAnim(e, 'walk'); }
        else if (dist > def.keepMax) { e.vx = dir * def.speed * slow; setAnim(e, 'walk'); }
        else { e.vx = 0; setAnim(e, 'idle'); }
        // 若玩家在平台上且距离较近，尝试跳上平台
        if (e.onGround && dy < -70 && adx < 190 && e.jumpCd <= 0) { enemyJump(e, 800); e.jumpCd = 2.0; }
        if (p.alive && adx < def.attackRange && Math.abs(dy) < 280 && e.attackCd <= 0) {
          bossStart(e, 'windup', def.windup, 'windup'); e.facing = dir;
        }
      } else if (e.state === 'windup') {
        e.vx = 0; e.facing = dir; e.stateTimer -= dt;
        if (e.stateTimer <= 0) {
          e.state = 'strike'; e.stateTimer = def.strike; e.animAction = 'attack'; e.animTime = 0;
          fireAcidGlob(e);
        }
      } else if (e.state === 'strike') {
        e.vx = 0; e.stateTimer -= dt;
        if (e.stateTimer <= 0) { e.state = 'recover'; e.stateTimer = def.recover; e.animAction = 'idle'; e.animTime = 0; e.attackCd = def.attackCd + rand(0, 0.6); }
      } else if (e.state === 'recover') {
        e.vx = 0; e.stateTimer -= dt;
        if (e.stateTimer <= 0) e.state = 'chase';
      }
    }
    void base;
  }
  function fireAcidGlob(e) {
    const p = G.player;
    const sx = e.x + e.facing * 12, sy = e.y - e.height * 0.72;
    const tx = p.x, ty = p.y - 32;
    const a = Math.atan2(ty - sy, tx - sx) + rand(-0.035, 0.035);
    const speed = 365;
    G.enemyBullets.push({ type: 'acid', x: sx, y: sy, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, r: 9.5, damage: e.def.damage || 12, life: 3.4, trail: 0, hit: false, seed: rand(0, 6) });
    addEffect({ type: 'muzzle', x: sx, y: sy, angle: a, life: 0.1, maxLife: 0.1, size: 1.9, color: '#9df05a' });
    for (let i = 0; i < 4; i++) addParticle({ x: sx, y: sy, vx: Math.cos(a) * rand(40, 130) + rand(-40, 40), vy: Math.sin(a) * rand(40, 130) + rand(-50, 20), life: rand(0.2, 0.4), maxLife: 0.4, size: rand(2, 4), color: '#b9f36a', gravity: 200, drag: 0.05, shape: 'circle', alpha: 0.9 });
    sfx('spit', 0.08);
  }

  /* ================================================================== */
  /* 敌人 AI：Boss                                                        */
  /* ================================================================== */
  function bossIntro(e) {
    e.state = 'intro'; e.stateTimer = e.def.bossClass === 'colossus' ? 1.2 : 0.95; e.animAction = 'roar'; e.animTime = 0;
    e.vx = 0; e.attackCd = 0.55;
    showBanner('WARNING', e.def.name, e.def.title, true, 2.2);
    sfx('roar', 0.2);
    G.shake = Math.max(G.shake, 10);
    addEffect({ type: 'ring', x: e.x, y: e.y - e.height * 0.45, r0: 30, r1: 190, life: 0.55, maxLife: 0.55, color: '#ff9a5c', width: 7 });
    for (let i = 0; i < 12; i++) addParticle({ x: e.x + rand(-e.radius, e.radius), y: e.y - rand(0, e.height * 0.7), vx: rand(-120, 120), vy: rand(-180, -40), life: rand(0.4, 0.8), maxLife: 0.8, size: rand(3, 6), color: '#c9b9a0', gravity: 240, drag: 0.03, shape: 'smoke', alpha: 0.4 });
    updateHud(true);
  }
  function bossCrash(e) {
    bossStart(e, 'stun', e.def.bossClass === 'cleaver' ? 1.35 : 1.5, 'stun');
    e.vx = 0; G.shake = Math.max(G.shake, 13); G.hitStop = 0.04;
    sfx('slam', 0.08);
    addEffect({ type: 'ring', x: e.x, y: e.y - e.height * 0.3, r0: 20, r1: 150, life: 0.42, maxLife: 0.42, color: '#ffcf8a', width: 6 });
    spawnDebris(e.x + e.facing * e.radius, e.y - 40, 12, '#c9b9a0');
    addFloater(e.x, e.y - e.height - 30, '撞墙眩晕 · 破绽!', '#ffd166', 22, true, 1.2);
    toast({ tier: 'orange', glyph: '破', title: e.def.name + ' 撞墙眩晕', sub: '短时间内受到额外 30% 伤害，抓住输出窗口' });
    updateHud(true);
  }
  function spawnShockwaves(e, speed, damage) {
    for (const dir of [-1, 1]) {
      G.enemyBullets.push({
        type: 'shock', x: e.x + dir * e.radius * 0.85, y: FLOOR, vx: dir * speed, vy: 0, dir,
        r: 26, damage, life: 1.75, hit: false, color: (e.def.bossClass === 'colossus' && e.phase === 2) ? '#ff7a3a' : '#ffb066',
      });
    }
  }
  function doBossSlam(e) {
    const phase2 = e.def.bossClass === 'colossus' && e.phase === 2;
    G.shake = Math.max(G.shake, e.def.bossClass === 'colossus' ? 14 : 11); G.hitStop = 0.035;
    sfx('slam', 0.08);
    addEffect({ type: 'ring', x: e.x, y: FLOOR, r0: 30, r1: e.def.bossClass === 'colossus' ? 220 : 160, life: 0.45, maxLife: 0.45, color: '#ffb066', width: 8, flat: true });
    addEffect({ type: 'ring', x: e.x, y: FLOOR, r0: 10, r1: e.def.bossClass === 'colossus' ? 130 : 100, life: 0.3, maxLife: 0.3, color: '#fff0c0', width: 4, flat: true });
    spawnDebris(e.x, 592, e.def.bossClass === 'colossus' ? 18 : 12, '#b9a48a');
    const p = G.player;
    const directR = e.def.bossClass === 'colossus' ? 168 : 135;
    if (p.alive && Math.abs(p.x - e.x) < directR && p.y > 540) damagePlayer(e.def.bossClass === 'colossus' ? 15 : 14, e.x, e.def.name);
    spawnShockwaves(e, phase2 ? 580 : 520, 15);
    if (e.def.bossClass === 'cleaver') {
      bossSummon(e, [['shambler', 150], ['shambler', 1130]], '屠夫咆哮着召来了蹒跚者');
    }
  }
  function doSecondSlam(e) {
    if (e.state === 'dead') return;
    G.shake = Math.max(G.shake, 11); sfx('slam', 0.08);
    addEffect({ type: 'ring', x: e.x, y: FLOOR, r0: 24, r1: 190, life: 0.4, maxLife: 0.4, color: '#ff7a3a', width: 7, flat: true });
    spawnDebris(e.x, 592, 12, '#b9a48a');
    spawnShockwaves(e, 580, 15);
    const p = G.player;
    if (p.alive && Math.abs(p.x - e.x) < 150 && p.y > 540) damagePlayer(14, e.x, e.def.name);
  }
  function bossPhase2Roar(e) {
    G.enemyBullets.length = 0; G.hazards.length = 0;
    G.shake = Math.max(G.shake, 16); G.flash = 0.65; G.flashColor = '255,130,70';
    sfx('roar', 0.1);
    addEffect({ type: 'ring', x: e.x, y: e.y - e.height * 0.5, r0: 40, r1: 380, life: 0.72, maxLife: 0.72, color: '#ff6b3a', width: 12 });
    addEffect({ type: 'ring', x: e.x, y: e.y - e.height * 0.5, r0: 20, r1: 250, life: 0.52, maxLife: 0.52, color: '#ffd27a', width: 6 });
    const p = G.player;
    if (p.alive) {
      const dx = p.x - e.x;
      if (Math.abs(dx) < 440) { p.vx = (dx >= 0 ? 1 : -1) * 540; p.vy = -280; p.onGround = false; p.onPlatform = null; p.stunTimer = 0.34; }
    }
    showBanner('PHASE II', '狂暴形态', '暴君的核心开始过载', true, 2.0);
    toast({ tier: 'red', glyph: '狂', title: '疫变暴君进入狂暴形态', sub: '腐蚀酸雨、双重震地与高速冲锋已解锁' });
    G.bossGhost = e.hp;
    updateHud(true);
  }
  function bossSummon(e, list, msg) {
    let spawned = 0;
    for (const [type, localX] of list) {
      const adds = G.enemies.filter((x) => x.state !== 'dead' && !x.isBoss).length;
      if (adds >= 6) break;
      spawnEnemy(type, localX, { summoned: true });
      spawned++;
    }
    if (spawned > 0) {
      toast({ tier: 'orange', glyph: '召', title: msg, sub: '清理小怪，或优先集火首领' });
      sfx('spit', 0.1);
    }
  }
  function chooseBossAttack(e, adx, dir) {
    if (e.def.bossClass === 'cleaver') {
      if (adx < 190) {
        e.facing = dir; bossStart(e, 'cleaveWindup', 0.55, 'windup'); sfx('telegraph', 0.06);
      } else {
        e.facing = dir; e.chargeDir = dir; bossStart(e, 'chargeWindup', 0.8, 'chargeWindup'); sfx('charge', 0.1);
      }
    } else {
      const phase2 = e.phase === 2 && !!e.def.isFinal;
      if (adx < 250) {
        e.facing = dir; bossStart(e, 'slamWindup', phase2 ? 0.72 : 0.8, 'slamWindup'); sfx('telegraph', 0.06);
      } else {
        const r = Math.random();
        if (phase2) {
          if (r < 0.34) { e.facing = dir; e.chargeDir = dir; bossStart(e, 'chargeWindup', 0.76, 'chargeWindup'); sfx('charge', 0.1); }
          else if (r < 0.67) { e.facing = dir; bossStart(e, 'barrageWindup', 0.58, 'barrageWindup'); sfx('telegraph', 0.06); }
          else { e.facing = dir; bossStart(e, 'rain', 0.85, 'rain'); sfx('telegraph', 0.06); }
        } else {
          if (r < 0.5) { e.facing = dir; e.chargeDir = dir; bossStart(e, 'chargeWindup', 0.8, 'chargeWindup'); sfx('charge', 0.1); }
          else { e.facing = dir; bossStart(e, 'barrageWindup', 0.65, 'barrageWindup'); sfx('telegraph', 0.06); }
        }
      }
    }
  }
  function fireBossBarrage(e) {
    const p = G.player, phase2 = e.phase === 2 && !!e.def.isFinal;
    const sx = e.x + e.facing * 26, sy = e.y - e.height * 0.74;
    const tx = p.x, ty = p.y - 32;
    const baseA = Math.atan2(ty - sy, tx - sx);
    const n = phase2 ? 4 : 3, spread = phase2 ? 0.46 : 0.3, speed = phase2 ? 390 : 365;
    for (let i = 0; i < n; i++) {
      const a = baseA + (n === 1 ? 0 : (i / (n - 1) - 0.5) * spread);
      G.enemyBullets.push({ type: 'acid', x: sx, y: sy, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, r: phase2 ? 11 : 10, damage: 10, life: 4.2, trail: 0, hit: false, seed: rand(0, 6) });
    }
    addEffect({ type: 'muzzle', x: sx, y: sy, angle: baseA, life: 0.13, maxLife: 0.13, size: 2.5, color: '#9df05a' });
    for (let i = 0; i < 8; i++) addParticle({ x: sx, y: sy, vx: Math.cos(baseA) * rand(60, 220) + rand(-70, 70), vy: Math.sin(baseA) * rand(60, 220) + rand(-70, 70), life: rand(0.25, 0.5), maxLife: 0.5, size: rand(2.5, 5), color: '#b9f36a', gravity: 180, drag: 0.05, shape: 'circle', alpha: 0.9 });
    sfx('spit', 0.08);
  }
  function spawnToxicRain(e) {
    const p = G.player, base = e.roomBase;
    const xs = [];
    let tries = 0;
    while (xs.length < 5 && tries < 90) {
      tries++;
      let x;
      if (xs.length === 0) x = p.x + rand(-18, 18);
      else if (xs.length === 1) x = p.x + (p.x > base + 640 ? -1 : 1) * rand(95, 155);
      else x = p.x + rand(-340, 340);
      x = clamp(x, base + 70, base + 1210);
      if (xs.every((o) => Math.abs(o - x) > 74)) xs.push(x);
    }
    xs.forEach((x, i) => {
      const dur = 1.10 + i * 0.035;
      G.hazards.push({ x, r: 56, timer: dur, maxTimer: dur, state: 'warn', burstTimer: 0, damage: 13, hit: false, seed: rand(0, 9) });
    });
    sfx('telegraph', 0.06);
    addFloater(e.x, e.y - e.height - 24, '腐蚀酸雨', '#b9f36a', 20, false, 0.9);
  }
  function updateBoss(e, dt) {
    const p = G.player, def = e.def, base = e.roomBase;
    const dx = p.x - e.x, adx = Math.abs(dx), dir = dx >= 0 ? 1 : -1;
    const slow = e.slowTimer > 0 ? e.slowFactor : 1;
    const enraged = e.enraged || (e.def.bossClass === 'colossus' && e.phase === 2);
    // 阈值触发
    if (e.def.bossClass === 'cleaver') {
      if (!e.slam66 && e.hp <= e.maxHp * 0.66) { e.slam66 = true; e.slamQueued = true; }
      if (!e.slam33 && e.hp <= e.maxHp * 0.33) { e.slam33 = true; e.slamQueued = true; }
      if (!e.enraged && e.hp <= e.maxHp * 0.30) {
        e.enraged = true;
        addFloater(e.x, e.y - e.height - 24, '狂暴', '#ff6b4a', 24, true, 1.2);
      }
    } else if (e.def.bossClass === 'colossus') {
      if (e.def.isFinal && e.phase === 1 && e.hp <= e.maxHp * 0.55) { e.phase = 2; e.pendingPhase = true; }
      if (e.def.isFinal && !e.summon70 && e.hp <= e.maxHp * 0.70) {
        e.summon70 = true;
        bossSummon(e, [['runner', 140], ['runner', 1140], ['spitter', 900]], '暴君召唤了疾行者与喷吐者');
      }
      if (e.def.isFinal && !e.summon25 && e.hp <= e.maxHp * 0.25) {
        e.summon25 = true;
        bossSummon(e, [['shambler', 140], ['shambler', 1140], ['spitter', 1020]], '暴君召唤了最后的守卫');
      }
    }
    // 二段震地延迟
    if (e.secondSlamTimer > 0) {
      e.secondSlamTimer -= dt;
      if (e.secondSlamTimer <= 0) { e.secondSlamTimer = 0; doSecondSlam(e); }
    }
    switch (e.state) {
      case 'intro':
        e.vx = 0; e.stateTimer -= dt;
        if (e.stateTimer <= 0) { e.state = 'chase'; setAnim(e, 'idle'); e.attackCd = 0.5; }
        break;
      case 'chase': {
        e.facing = dir;
        if (e.def.bossClass === 'colossus' && e.pendingPhase) {
          e.pendingPhase = false; e.facing = dir; bossStart(e, 'roar', 1.1, 'roar'); bossPhase2Roar(e); break;
        }
        if (e.def.bossClass === 'cleaver' && e.slamQueued) {
          e.slamQueued = false; e.facing = dir; bossStart(e, 'slamWindup', 0.52, 'slamWindup'); sfx('telegraph', 0.06); break;
        }
        const desired = e.def.bossClass === 'cleaver' ? 150 : 215;
        const spd = def.speed * (enraged ? 1.25 : 1) * slow;
        if (adx > desired) { e.vx = dir * spd; setAnim(e, 'walk'); }
        else { e.vx = 0; setAnim(e, 'idle'); }
        e.attackCd -= dt;
        if (e.attackCd <= 0 && p.alive && adx < 600) chooseBossAttack(e, adx, dir);
        break;
      }
      case 'cleaveWindup':
        e.vx = 0; e.facing = dir; e.stateTimer -= dt;
        if (e.stateTimer <= 0) {
          e.state = 'cleave'; e.stateTimer = 0.34; e.animAction = 'cleave'; e.animTime = 0; e.hitPlayer = false;
          addEffect({ type: 'slash', x: e.x + e.facing * 20, y: e.y - e.height * 0.5, dir: e.facing, range: 188, life: 0.25, maxLife: 0.25, color: '#ffd0a0' });
          sfx('dash', 0.05); G.shake = Math.max(G.shake, 5);
        }
        break;
      case 'cleave': {
        e.vx = 0; e.stateTimer -= dt;
        if (!e.hitPlayer && p.alive) {
          const forward = dx * e.facing;
          if (forward > -35 && forward < 198 && Math.abs(p.y - e.y) < 125 && p.y > e.y - 150) {
            if (damagePlayer(def.damage, e.x, def.name)) e.hitPlayer = true;
          }
        }
        if (e.stateTimer <= 0) {
          bossStart(e, 'recover', enraged ? 0.4 : 0.55, 'idle');
          e.attackCd = (enraged ? 0.7 : 1.0) + rand(0, 0.25);
        }
        break;
      }
      case 'slamWindup':
        e.vx = 0; e.facing = dir; e.stateTimer -= dt;
        if (e.stateTimer <= 0) { bossStart(e, 'slam', 0.5, 'slam'); doBossSlam(e); }
        break;
      case 'slam':
        e.vx = 0; e.stateTimer -= dt;
        if (e.def.bossClass === 'colossus' && e.phase === 2 && !e.secondSlamScheduled) { e.secondSlamScheduled = true; e.secondSlamTimer = 0.34; }
        if (e.stateTimer <= 0) {
          bossStart(e, 'recover', 0.65, 'idle');
          e.secondSlamScheduled = false;
          e.attackCd = (e.phase === 2 && e.def.isFinal ? 0.85 : 1.05) + rand(0, 0.2);
        }
        break;
      case 'chargeWindup':
        e.vx = 0; e.facing = e.chargeDir || dir; e.stateTimer -= dt;
        if (e.stateTimer <= 0) {
          e.state = 'charge'; e.stateTimer = e.def.bossClass === 'cleaver' ? 0.95 : 0.9;
          e.animAction = 'charge'; e.animTime = 0; e.chargeHit = false;
          const spd = (e.def.bossClass === 'cleaver' ? 540 : 570) * (enraged ? 1.10 : 1) * slow;
          e.vx = (e.chargeDir || dir) * spd;
          sfx('charge', 0.1); G.shake = Math.max(G.shake, 4);
        }
        break;
      case 'charge': {
        e.stateTimer -= dt;
        if (!e.chargeHit && p.alive) {
          const withinX = Math.abs(p.x - e.x) < e.radius + 26;
          const vertical = p.y > e.y - e.height * 0.82;
          if (withinX && vertical) {
            if (damagePlayer(def.damage + 2, e.x, def.name)) {
              e.chargeHit = true;
              if (p.alive) { p.vx = (e.chargeDir || e.facing) * 520; p.vy = -300; p.onGround = false; p.onPlatform = null; p.stunTimer = 0.24; }
            }
          }
        }
        const minX = base + C.WORLD.WALL_L + e.radius + 4, maxX = base + C.WORLD.WALL_R - e.radius - 4;
        const nx = e.x + e.vx * dt;
        if (nx <= minX || nx >= maxX) {
          e.x = nx <= minX ? minX : maxX; e.vx = 0; bossCrash(e); break;
        }
        if (e.stateTimer <= 0) { bossStart(e, 'recover', 0.45, 'idle'); e.attackCd = 0.85; }
        break;
      }
      case 'stun':
        e.vx = 0; e.stateTimer -= dt;
        if (e.stateTimer <= 0) { e.state = 'chase'; setAnim(e, 'idle'); e.attackCd = 0.5; }
        break;
      case 'barrageWindup':
        e.vx = 0; e.facing = dir; e.stateTimer -= dt;
        if (e.stateTimer <= 0) { bossStart(e, 'barrage', 0.48, 'barrage'); fireBossBarrage(e); }
        break;
      case 'barrage':
        e.vx = 0; e.stateTimer -= dt;
        if (e.stateTimer <= 0) {
          bossStart(e, 'recover', 0.5, 'idle');
          e.attackCd = (e.phase === 2 && e.def.isFinal ? 0.88 : 1.05) + rand(0, 0.2);
        }
        break;
      case 'rain':
        e.vx = 0; e.facing = dir; e.stateTimer -= dt;
        if (e.stateTimer <= 0) { spawnToxicRain(e); bossStart(e, 'recover', 0.55, 'idle'); e.attackCd = 0.85 + rand(0, 0.2); }
        break;
      case 'roar':
        e.vx = 0; e.stateTimer -= dt;
        if (e.stateTimer <= 0) { bossStart(e, 'chase', 0, 'idle'); e.attackCd = 0.5; }
        break;
      case 'recover':
        e.vx = 0; e.stateTimer -= dt;
        if (e.stateTimer <= 0) { e.state = 'chase'; setAnim(e, 'idle'); }
        break;
      default:
        break;
    }
  }
  function applyEnemyPhysics(e, dt) {
    e.x += e.vx * dt;
    e.vy += GRAVITY * dt;
    if (e.vy > 1500) e.vy = 1500;
    const prevY = e.y;
    e.y += e.vy * dt;
    let landed = false;
    if (!e.ignorePlatforms && e.vy >= 0) {
      const plats = currentRoom().platforms, base = G.roomBase;
      for (const pl of plats) {
        const x1 = base + pl.x - 8, x2 = base + pl.x + pl.w + 8;
        if (e.x >= x1 && e.x <= x2 && prevY <= pl.y + 3 && e.y >= pl.y) {
          e.y = pl.y; e.vy = 0; e.onGround = true; e.onPlatform = pl; landed = true; break;
        }
      }
    }
    if (!landed) {
      if (e.y >= FLOOR) { e.y = FLOOR; e.vy = 0; e.onGround = true; e.onPlatform = null; }
      else { e.onGround = false; }
    }
    e.x = clamp(e.x, e.roomBase + C.WORLD.WALL_L + e.radius * 0.8, e.roomBase + C.WORLD.WALL_R - e.radius * 0.8);
  }
  function updateEnemies(dt) {
    for (let i = G.enemies.length - 1; i >= 0; i--) {
      const e = G.enemies[i];
      updateEnemy(e, dt);
      if (e.remove) {
        if (G.boss === e) { G.boss = null; G.bossGhost = 0; }
        G.enemies.splice(i, 1);
      }
    }
  }
  function updateEnemy(e, dt) {
    e.animTime += dt;
    if (e.flash > 0) e.flash = Math.max(0, e.flash - dt * 5.5);
    if (e.slowTimer > 0) { e.slowTimer -= dt; if (e.slowTimer <= 0) e.slowFactor = 1; }
    if (e.state === 'dead') {
      e.deathTimer -= dt;
      applyEnemyPhysics(e, dt);
      if (e.deathTimer <= 0) e.remove = true;
      return;
    }
    if (e.state === 'spawn') {
      e.spawnTimer -= dt; e.animAction = 'idle';
      if (e.spawnTimer <= 0) {
        if (e.isBoss) bossIntro(e); else { e.state = 'chase'; e.animTime = 0; }
      }
      applyEnemyPhysics(e, dt);
      return;
    }
    if (e.isBoss) updateBoss(e, dt); else updateMinion(e, dt);
    if (Math.abs(e.knockVx) > 2) { e.x += e.knockVx * dt; e.knockVx *= Math.pow(0.0015, dt); }
    else e.knockVx = 0;
    applyEnemyPhysics(e, dt);
  }

  /* ================================================================== */
  /* 敌方弹幕 / 酸池 / 酸雨预警                                            */
  /* ================================================================== */
  function spawnAcidPool(x, r, life) {
    if (G.acidPools.length > 14) G.acidPools.shift();
    G.acidPools.push({ x: clamp(x, G.roomBase + 40, G.roomBase + W - 40), y: FLOOR, r: r || 48, life: life || 2.6, maxLife: life || 2.6, tick: 0.1, seed: rand(0, 9) });
  }
  function updateEnemyBullets(dt) {
    const p = G.player, base = G.roomBase;
    for (let i = G.enemyBullets.length - 1; i >= 0; i--) {
      const b = G.enemyBullets[i];
      if (b.type === 'acid') {
        b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt; b.trail -= dt;
        if (b.trail <= 0) {
          b.trail = 0.045;
          addParticle({ x: b.x + rand(-4, 4), y: b.y + rand(-4, 4), vx: rand(-20, 20), vy: rand(10, 50), life: rand(0.2, 0.4), maxLife: 0.4, size: rand(2.5, 5), color: b.r > 10 ? '#ffb04a' : '#9df05a', gravity: 160, drag: 0.05, shape: 'circle', alpha: 0.65 });
        }
        if (p.alive && Math.hypot(p.x - b.x, (p.y - 32) - b.y) < b.r + 19) {
          damagePlayer(b.damage, b.x, '腐蚀酸液');
          spawnAcidSplash(b.x, b.y);
          G.enemyBullets.splice(i, 1);
          continue;
        }
        if (b.y >= FLOOR - 2) {
          spawnAcidPool(b.x, 46, 2.6);
          spawnAcidSplash(b.x, FLOOR - 4);
          G.enemyBullets.splice(i, 1);
          continue;
        }
        if (b.life <= 0 || b.x < base + 8 || b.x > base + W - 8 || b.y < 8) {
          G.enemyBullets.splice(i, 1);
        }
      } else if (b.type === 'shock') {
        b.x += b.vx * dt; b.life -= dt;
        if (!b.hit && p.alive && p.y > 566 && Math.abs(p.x - b.x) < 35) {
          if (damagePlayer(b.damage, b.x, '震荡波')) b.hit = true;
        }
        if (b.life <= 0 || b.x < base + C.WORLD.WALL_L + 8 || b.x > base + C.WORLD.WALL_R - 8) {
          spawnDust(b.x, FLOOR - 6, 5, '#ffb066', 1.1);
          G.enemyBullets.splice(i, 1);
        }
      }
    }
  }
  function spawnAcidSplash(x, y) {
    addEffect({ type: 'ring', x, y, r0: 6, r1: 40, life: 0.25, maxLife: 0.25, color: '#b9f36a', width: 3 });
    for (let i = 0; i < 8; i++) {
      const a = rand(-Math.PI, 0), sp = rand(50, 180);
      addParticle({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30, life: rand(0.25, 0.5), maxLife: 0.5, size: rand(2.5, 5), color: i % 2 ? '#b9f36a' : '#6fbf3a', gravity: 700, drag: 0.03, shape: 'circle', alpha: 0.9 });
    }
    sfx('acid', 0.07);
  }
  function updateAcidPools(dt) {
    const p = G.player;
    for (let i = G.acidPools.length - 1; i >= 0; i--) {
      const a = G.acidPools[i];
      a.life -= dt; a.tick -= dt;
      if (a.tick <= 0) {
        a.tick = 0.45;
        if (p.alive && p.onGround && !p.onPlatform && Math.abs(p.x - a.x) < a.r - 8 && Math.abs(p.y - FLOOR) < 14) {
          damagePlayer(5, a.x, '腐蚀酸液');
        }
        addParticle({ x: a.x + rand(-a.r * 0.6, a.r * 0.6), y: FLOOR - 4, vx: rand(-15, 15), vy: rand(-60, -20), life: rand(0.3, 0.55), maxLife: 0.55, size: rand(2, 4.5), color: '#b9f36a', gravity: 60, drag: 0.05, shape: 'circle', alpha: 0.55 });
      }
      if (a.life <= 0) G.acidPools.splice(i, 1);
    }
  }
  function updateHazards(dt) {
    const p = G.player;
    for (let i = G.hazards.length - 1; i >= 0; i--) {
      const h = G.hazards[i];
      if (h.state === 'warn') {
        h.timer -= dt;
        if (h.timer <= 0) {
          h.state = 'burst'; h.burstTimer = 0.44;
          addEffect({ type: 'geyser', x: h.x, r: h.r, life: 0.45, maxLife: 0.45 });
          addEffect({ type: 'ring', x: h.x, y: FLOOR, r0: 20, r1: h.r * 1.4, life: 0.35, maxLife: 0.35, color: '#b9f36a', width: 5, flat: true });
          spawnAcidPool(h.x, 44, 2.0);
          G.shake = Math.max(G.shake, 5);
          sfx('acid', 0.06);
          if (!h.hit && p.alive && Math.abs(p.x - h.x) < h.r * 0.82 && p.y > 140) {
            if (damagePlayer(h.damage, h.x, '腐蚀酸雨')) h.hit = true;
          }
        }
      } else {
        h.burstTimer -= dt;
        if (h.burstTimer <= 0) G.hazards.splice(i, 1);
      }
    }
  }

  /* ================================================================== */
  /* 玩家更新 / 物理                                                      */
  /* ================================================================== */
  function clearInput() {
    G.input.left = G.input.right = G.input.jump = G.input.jumpPressed = G.input.down = G.input.dashPressed = false;
  }
  function startDash(p, move) {
    p.dashDir = move !== 0 ? move : (p.facing || 1);
    p.dashTimer = 0.17; p.dashCd = p.stats.dashCooldown; p.invuln = Math.max(p.invuln, 0.28);
    p.vy = 0; p.stunTimer = 0; p.facing = p.dashDir;
    p.action = 'dash'; p.animTime = 0;
    sfx('dash', 0.05);
    spawnDust(p.x, p.y, 6, '#8fefff', 1);
    addEffect({ type: 'ring', x: p.x, y: p.y - 28, r0: 10, r1: 48, life: 0.22, maxLife: 0.22, color: '#8fefff', width: 3 });
    G.afterimages.push({ x: p.x, y: p.y, facing: p.dashDir, aimAngle: p.aimAngle, animTime: 0.08, life: 0.24, maxLife: 0.24 });
  }
  function applyPlayerPhysics(p, dt) {
    const room = currentRoom(), base = G.roomBase;
    const prevY = p.y;
    p.x += p.vx * dt;
    p.x = clamp(p.x, base + C.WORLD.WALL_L + p.radius, base + C.WORLD.WALL_R - p.radius);
    if (p.onGround && p.onPlatform) {
      const pl = p.onPlatform;
      if (p.x < base + pl.x - 6 || p.x > base + pl.x + pl.w + 6) {
        p.onGround = false; p.onPlatform = null; p.coyote = 0.08; p.airJumps = Math.max(p.airJumps, 1);
      }
    }
    p.vy += GRAVITY * dt * (p.dashTimer > 0 ? 0.22 : 1);
    if (p.vy > 1450) p.vy = 1450;
    p.y += p.vy * dt;
    let landed = false;
    if (p.vy >= 0 && p.dropTimer <= 0) {
      for (const pl of room.platforms) {
        const x1 = base + pl.x - 2, x2 = base + pl.x + pl.w + 2;
        if (p.x >= x1 && p.x <= x2 && prevY <= pl.y + 2 && p.y >= pl.y) {
          p.y = pl.y; p.vy = 0; p.onGround = true; p.onPlatform = pl; p.airJumps = 1; landed = true; break;
        }
      }
    }
    if (!landed) {
      if (p.y >= FLOOR) {
        p.y = FLOOR; p.vy = 0; p.onGround = true; p.onPlatform = null; p.airJumps = 1; p.coyote = 0;
      } else {
        if (p.onGround) p.coyote = 0.09;
        p.onGround = false;
      }
    }
  }
  function updatePlayer(dt) {
    const p = G.player, st = p.stats, input = G.input;
    if (!p.alive) {
      p.vx *= Math.pow(0.01, dt);
      p.animTime += dt;
      applyPlayerPhysics(p, dt);
      return;
    }
    p.invuln = Math.max(0, p.invuln - dt);
    p.hurtTimer = Math.max(0, p.hurtTimer - dt);
    p.stunTimer = Math.max(0, p.stunTimer - dt);
    p.dashCd = Math.max(0, p.dashCd - dt);
    p.dropTimer = Math.max(0, p.dropTimer - dt);
    p.kick = Math.max(0, p.kick - dt * 13);
    p.flash = Math.max(0, p.flash - dt * 5);
    if (p.coyote > 0) p.coyote -= dt;

    const target = findTarget();
    G.target = target;
    if (target) {
      const tp = aimPointOf(target);
      p.aimAngle = Math.atan2(tp.y - (p.y - 47), tp.x - p.x);
    }

    let move = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    if (input.dashPressed) {
      input.dashPressed = false;
      if (p.dashCd <= 0 && p.dashTimer <= 0) startDash(p, move);
    }
    if (input.jumpPressed) {
      input.jumpPressed = false;
      if (p.stunTimer <= 0) {
        if (p.onGround && p.onPlatform && input.down && p.dropTimer <= 0) {
          p.dropTimer = 0.24; p.onGround = false; p.onPlatform = null; p.y += 5; p.vy = 90; p.coyote = 0;
          sfx('jump', 0.04); spawnDust(p.x, p.y, 4);
        } else if (p.onGround || p.coyote > 0) {
          p.vy = -770; p.onGround = false; p.onPlatform = null; p.coyote = 0; p.airJumps = 1;
          sfx('jump', 0.04); spawnDust(p.x, p.y, 5);
          p.action = 'jump'; p.animTime = 0;
        } else if (p.airJumps > 0) {
          p.airJumps--; p.vy = -720;
          sfx('doubleJump', 0.04);
          addEffect({ type: 'ring', x: p.x, y: p.y - 4, r0: 6, r1: 36, life: 0.25, maxLife: 0.25, color: '#8fefff', width: 3 });
          spawnDust(p.x, p.y - 2, 4, '#8fefff');
          p.action = 'jump'; p.animTime = 0;
        }
      }
    }
    if (!input.jump && p.vy < -280 && !p.onGround) p.vy = -280;

    if (p.dashTimer > 0) {
      p.dashTimer -= dt;
      p.vx = p.dashDir * 880;
      if (p.dashTimer <= 0) p.vx = p.dashDir * Math.min(Math.abs(p.vx), st.moveSpeed);
    } else if (p.stunTimer > 0) {
      p.vx *= Math.pow(0.015, dt);
    } else {
      p.vx = move * st.moveSpeed;
    }

    if (p.dashTimer > 0) p.facing = p.dashDir;
    else if (target) p.facing = target.x >= p.x ? 1 : -1;
    else if (move !== 0) p.facing = move;

    if (!target) {
      const rest = p.facing === 1 ? 0.02 : Math.PI - 0.02;
      let diff = rest - p.aimAngle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      p.aimAngle += diff * Math.min(1, dt * 9);
    }

    p.fireTimer -= dt;
    if (target && p.stunTimer <= 0 && p.dashTimer <= 0) {
      if (p.fireTimer <= 0) fireWeapon();
    } else {
      p.fireTimer = Math.min(p.fireTimer, 0);
    }

    const wasGround = p.onGround;
    applyPlayerPhysics(p, dt);
    if (!wasGround && p.onGround) spawnDust(p.x, p.y, 5);

    let act;
    if (p.hurtTimer > 0) act = 'hurt';
    else if (p.dashTimer > 0) act = 'dash';
    else if (!p.onGround) act = p.vy < 0 ? 'jump' : 'fall';
    else if (Math.abs(p.vx) > 24) act = 'run';
    else act = 'idle';
    if (p.action !== act) { p.action = act; p.animTime = 0; }
    else p.animTime += dt;

    if (act === 'run' && p.onGround) {
      p.runDustTimer -= dt;
      if (p.runDustTimer <= 0) { p.runDustTimer = 0.2; spawnDust(p.x - p.facing * 10, p.y, 1, '#9a8c7f', 0.55); }
    }
    // 冲刺残影
    if (p.dashTimer > 0) {
      G.afterimages.push({ x: p.x, y: p.y, facing: p.dashDir, aimAngle: p.aimAngle, animTime: 0.06, life: 0.2, maxLife: 0.2 });
    }
  }

  /* ================================================================== */
  /* 拾取物 / 补给箱 / 传送门                                              */
  /* ================================================================== */
  function updatePickups(dt) {
    const p = G.player;
    for (let i = G.pickups.length - 1; i >= 0; i--) {
      const pk = G.pickups[i];
      pk.age += dt;
      const tx = p.x, ty = p.y - 30;
      const dx = tx - pk.x, dy = ty - pk.y;
      const dist = Math.max(0.001, Math.hypot(dx, dy));
      let range = pk.kind === 'item' ? Math.max(120, p.stats.pickupRange) : pk.kind === 'serum' ? Math.max(96, p.stats.pickupRange) : 72;
      if (pk.magnetForce) range = 3000;
      if (pk.kind === 'medkit' && p.hp >= p.maxHp - 1 && !pk.magnetForce) range = -1;
      const canMagnet = pk.age > 0.4 && p.alive && dist < range;
      if (canMagnet || pk.magnet) {
        pk.magnet = true;
        const sp = pk.magnetForce ? 820 : 440 + Math.max(0, range - dist) * 1.3;
        pk.x += (dx / dist) * sp * dt;
        pk.y += (dy / dist) * sp * dt;
        pk.vx = 0; pk.vy = 0;
        if (dist < 25) {
          collectPickup(pk);
          G.pickups.splice(i, 1);
        }
      } else {
        pk.vy += 1500 * dt;
        pk.x += pk.vx * dt;
        pk.y += pk.vy * dt;
        pk.vx *= Math.pow(0.08, dt);
        if (pk.y >= FLOOR) {
          pk.y = FLOOR;
          if (pk.vy > 250) pk.vy = -pk.vy * 0.33;
          else { pk.vy = 0; pk.vx = 0; }
        }
        pk.x = clamp(pk.x, G.roomBase + 40, G.roomBase + W - 40);
      }
    }
  }
  function updateCachePortal(dt) {
    const p = G.player;
    if (G.cache) {
      if (G.cache.spawnTimer > 0) G.cache.spawnTimer -= dt;
      else if (!G.cache.used && p.alive && Math.abs(p.x - G.cache.x) < 56 && Math.abs(p.y - G.cache.y) < 95) {
        openCache();
        return;
      }
    }
    if (G.portal) {
      if (G.portal.spawnTimer > 0) G.portal.spawnTimer -= dt;
      else if (p.alive && Math.abs(p.x - G.portal.x) < 50 && Math.abs(p.y - G.portal.y) < 110) {
        if (!G.portal.open) {
          if (G.portalHintCd <= 0) {
            G.portalHintCd = 2.4;
            toast({ tier: 'orange', glyph: '锁', title: '传送门尚未开放', sub: '先领取区域尽头的强化补给' });
            sfx('deny', 0.1);
          }
        } else if (G.roomIndex < C.ROOMS.length - 1) {
          startRoomTransition(G.roomIndex + 1);
        }
      }
    }
  }

  /* ================================================================== */
  /* 波次 / 房间流程                                                      */
  /* ================================================================== */
  function startWave() {
    const room = currentRoom();
    const wave = room.waves[G.waveIndex];
    if (!wave) { G.waveState = 'fighting'; return; }
    G.spawnQueue = wave.map((s) => ({ type: s.type, x: s.x, opts: (s.type === 'butcher' || s.type === 'tyrant') ? { isBossSpawn: true } : {} }));
    G.spawnTimer = 0.05; G.waveState = 'spawning';
  }
  function updateWaves(dt) {
    const room = currentRoom();
    if (G.roomCleared) return;
    if (G.waveState === 'intro') {
      G.waveTimer -= dt;
      if (G.waveTimer <= 0) startWave();
    } else if (G.waveState === 'spawning') {
      G.spawnTimer -= dt;
      if (G.spawnTimer <= 0 && G.spawnQueue.length) {
        const s = G.spawnQueue.shift();
        spawnEnemy(s.type, s.x, s.opts);
        G.spawnTimer = 0.27;
        if (!G.spawnQueue.length) G.waveState = 'fighting';
      }
    } else if (G.waveState === 'fighting') {
      const alive = G.enemies.some((e) => e.state !== 'dead');
      if (!alive) {
        if (G.waveIndex < room.waves.length - 1) {
          G.waveIndex++;
          G.waveState = 'intro'; G.waveTimer = 0.95;
          toast({ tier: 'orange', glyph: '波', title: '第 ' + G.waveIndex + ' 波已清除', sub: '下一波感染者正在逼近' });
          sfx('waveClear', 0.1);
          updateHud(true);
        } else if (room.isBoss) {
          if (!G.bossDefeated) { /* 等 Boss 死亡回调处理 */ }
        } else {
          onRoomCleared();
        }
      }
    }
  }
  function onRoomCleared() {
    if (G.roomClearHandled) return;
    G.roomClearHandled = true; G.roomCleared = true; G.waveState = 'cleared';
    const hasCache = C.CACHE_ROOMS.indexOf(G.roomIndex) !== -1;
    if (hasCache) {
      G.cache = { x: G.roomBase + 1035, y: FLOOR, used: false, spawnTimer: 0.55, openAnim: 0 };
      G.portal = { x: G.roomBase + 1212, y: FLOOR, open: false, spawnTimer: 0.75 };
      G.portalOpen = false;
    } else {
      G.cache = null;
      G.portal = { x: G.roomBase + 1212, y: FLOOR, open: true, spawnTimer: 0.55 };
      G.portalOpen = true;
    }
    sfx('waveClear', 0.1);
    toast({
      tier: 'cyan', glyph: '清', title: '区域已肃清',
      sub: hasCache ? '领取强化补给后，传送门将开放' : '传送门已开启，前往下一区域',
    });
    addFloater(G.player.x, G.player.y - 86, '区域肃清', '#8fefff', 22, true, 1.2);
    renderRoomTrack(); updateHud(true);
  }
  function openCache() {
    if (!G.cache || G.cache.used) return;
    G.cache.used = true; G.cache.openAnim = 0.5;
    clearInput();
    healPlayer(40, { silent: true });
    addFloater(G.player.x, G.player.y - 76, '+40', '#86efac', 20, false, 0.9);
    spawnBuffBurst(G.cache.x, G.cache.y - 34, 'blue');
    sfx('pickup', 0.05);
    const choices = C.rollBuffChoices(G.player.buffs, 3);
    if (!choices.length) {
      healPlayer(25, { silent: true });
      toast({ tier: 'green', glyph: '愈', title: '所有强化均已满层', sub: '补给箱转化为应急治疗：生命 +25' });
      finishCache();
      return;
    }
    G.pendingBuffChoices = choices;
    G.overlay = 'buff';
    Audio.pauseMusic(true);
    renderBuffChoices();
    showOnlyScreen('buffScreen');
    sfx('click', 0.02);
  }
  function chooseBuff(index) {
    if (G.overlay !== 'buff' || !G.pendingBuffChoices) return;
    const def = G.pendingBuffChoices[index];
    if (!def) return;
    G.pendingBuffChoices = null;
    closeOverlay();
    addBuff(def.id);
    finishCache();
  }
  function finishCache() {
    if (G.portal) G.portal.open = true;
    G.portalOpen = true;
    if (G.roomIndex === 1 && !G.guaranteedItemGiven) {
      G.guaranteedItemGiven = true;
      const gt = C.weightedPick(['shotgun', 'smg', 'rifle'], { shotgun: 0.36, smg: 0.32, rifle: 0.32 });
      const item = C.createItem('blue', 'weapon', 1, Math.random, gt);
      grantItem(item, 'cache');
    }
    if (G.portal) {
      addEffect({ type: 'ring', x: G.portal.x, y: G.portal.y - 60, r0: 20, r1: 100, life: 0.5, maxLife: 0.5, color: '#63e8ff', width: 4 });
      sfx('portal', 0.1);
      addFloater(G.portal.x, G.portal.y - 190, '传送门已开放', '#8fefff', 20, false, 1.3);
    }
    renderBuffDock(); updateHud(true);
  }
  function loadRoom(index, initial) {
    const room = C.ROOMS[index];
    G.roomIndex = index; G.roomBase = index * W; G.cameraX = G.roomBase;
    G.enemies = []; G.bullets = []; G.enemyBullets = []; G.acidPools = []; G.hazards = []; G.pickups = [];
    G.effects = []; G.floaters = []; G.particles = []; G.afterimages = [];
    G.boss = null; G.bossGhost = 0; G.bossGhostId = null; G.bossDefeated = false;
    G.waveIndex = 0; G.waveState = 'intro'; G.waveTimer = room.isBoss ? 0.6 : 0.8;
    G.spawnQueue = []; G.spawnTimer = 0;
    G.roomCleared = false; G.roomClearHandled = false; G.cache = null; G.portal = null; G.portalOpen = false; G.portalHintCd = 0;
    G.victoryTimer = -1; G.deathTimer = -1; G.transition = false;
    G.shake = 0; G.flash = 0; G.hitStop = 0; G.target = null;
    const p = G.player;
    p.x = G.roomBase + 140; p.y = FLOOR; p.vx = 0; p.vy = 0; p.onGround = true; p.onPlatform = null;
    p.airJumps = 1; p.coyote = 0; p.dropTimer = 0; p.dashTimer = 0; p.stunTimer = 0; p.hurtTimer = 0;
    p.facing = 1; p.aimAngle = 0.02; p.invuln = Math.max(p.invuln, initial ? 0.9 : 0.75);
    if (p.alive) { p.action = 'idle'; p.animTime = 0; }
    Audio.setMusicMode(room.isBoss ? 'boss' : 'explore');
    renderRoomTrack(); renderEquipStrip(); renderBuffDock(); updateHud(true);
    showBanner(room.code, room.name, room.sub, room.isBoss, 2.1);
    if (!initial) {
      // 进入新区域时提示本区要点
      toast({ tier: 'cyan', glyph: '讯', title: room.name + ' · ' + room.sub, sub: room.tip });
    } else {
      toast({ tier: 'cyan', glyph: '讯', title: room.tip, sub: '武器会自动锁定最近目标，专注走位与翻滚' });
    }
  }
  function startRun() {
    G.runToken++;
    Audio.resume();
    hideAllScreens();
    el.fade.classList.remove('show');
    el.hud.classList.remove('hidden');
    el.toasts.innerHTML = '';
    el.banner.classList.remove('show');
    G.mode = 'playing'; G.overlay = null; G.codexReturn = null; G.transition = false;
    G.runTime = 0; G.uid = 1; G.sfxLast = {};
    G.stats = { kills: 0, damageDealt: 0, damageTaken: 0, itemsFound: 0, serumsUsed: 0, buffPicks: 0 };
    G.lootLog = []; G.guaranteedItemGiven = false; G.pendingBuffChoices = null; G.selectedItemId = null;
    G.hintTimer = 0; el.hint.classList.remove('fade');
    G.player = createPlayer();
    G.hpGhost = G.player.hp; G.lastHpShown = -1;
    clearInput();
    loadRoom(0, true);
    Audio.startMusic('explore');
    updateHud(true);
  }
  function startRoomTransition(nextIndex) {
    if (G.transition) return;
    G.transition = true; clearInput();
    sfx('portal', 0.1);
    el.fade.classList.add('show');
    const token = G.runToken;
    setTimeout(() => {
      if (G.runToken !== token || G.mode !== 'playing') return;
      loadRoom(nextIndex, false);
      el.fade.classList.remove('show');
      setTimeout(() => {
        if (G.runToken !== token) return;
        G.transition = false; clearInput();
      }, 280);
    }, 290);
  }
  function goTitle() {
    G.runToken++;
    hideAllScreens();
    el.fade.classList.remove('show');
    el.hud.classList.add('hidden');
    el.start.classList.remove('hidden');
    el.toasts.innerHTML = '';
    el.banner.classList.remove('show');
    G.mode = 'title'; G.overlay = null; G.codexReturn = null; G.transition = false; G.titleTime = 0;
    G.pendingBuffChoices = null; G.enemies = []; G.bullets = []; G.enemyBullets = []; G.pickups = []; G.effects = []; G.floaters = []; G.particles = [];
    clearInput();
    Audio.stopMusic();
    updateSoundLabels();
  }
  function restartRun() { startRun(); }

  /* ================================================================== */
  /* 结算                                                                */
  /* ================================================================== */
  function showGameOver() {
    if (G.mode !== 'playing') return;
    G.mode = 'gameover'; G.overlay = null; G.deathTimer = -1;
    Audio.stopMusic(); Audio.play('gameover');
    const p = G.player, room = currentRoom();
    el.goSub.textContent = '被 ' + (p.lastHurtBy || '感染者') + ' 击杀 · 倒在了 ' + room.code + ' ' + room.name;
    const cells = [
      ['存活时间', formatTime(G.runTime)],
      ['击杀感染者', G.stats.kills],
      ['造成伤害', Math.round(G.stats.damageDealt)],
      ['承受伤害', Math.round(G.stats.damageTaken)],
      ['获得装备', G.stats.itemsFound],
      ['血清强化', G.stats.buffPicks],
    ];
    el.goStats.innerHTML = cells.map((c) => `<div class="rs-cell"><span>${c[0]}</span><b>${c[1]}</b></div>`).join('');
    showOnlyScreen('gameoverScreen');
  }
  function computeRating() {
    let score = 100;
    score -= Math.min(52, G.stats.damageTaken * 0.55);
    score -= Math.max(0, (G.runTime - 300) / 14);
    if (score >= 86) return 'S';
    if (score >= 72) return 'A';
    if (score >= 55) return 'B';
    return 'C';
  }
  function showVictory() {
    if (G.mode !== 'playing') return;
    if (!G.player.alive) { showGameOver(); return; }
    G.mode = 'victory'; G.overlay = null; G.victoryTimer = -1;
    Audio.stopMusic(); Audio.play('victory');
    const rating = computeRating();
    el.vicRating.textContent = rating;
    const cells = [
      ['行动用时', formatTime(G.runTime)],
      ['击杀感染者', G.stats.kills],
      ['造成伤害', Math.round(G.stats.damageDealt)],
      ['承受伤害', Math.round(G.stats.damageTaken)],
      ['获得装备', G.stats.itemsFound],
      ['血清强化', G.stats.buffPicks],
    ];
    el.vicStats.innerHTML = cells.map((c) => `<div class="rs-cell"><span>${c[0]}</span><b>${c[1]}</b></div>`).join('');
    // 收获列表
    let html = '';
    const seen = new Set();
    const p = G.player;
    const allItems = [];
    C.EQUIP_SLOT_ORDER.forEach((s) => { if (p.equipment[s]) allItems.push(p.equipment[s]); });
    p.bag.forEach((it) => allItems.push(it));
    allItems.forEach((it) => { if (!seen.has(it.id)) { seen.add(it.id); html += `<span class="loot-item ${it.rarity}"><i>${itemGlyph(it)}</i>${it.name} Lv.${it.level}</span>`; } });
    Object.keys(p.buffs).forEach((id) => {
      const def = C.BUFF_MAP[id], n = p.buffs[id];
      if (def && n > 0) html += `<span class="loot-item ${def.tier}"><i>${def.glyph}</i>${def.name} ×${n}</span>`;
    });
    el.vicLoot.innerHTML = html || '<span class="loot-empty">这次行动没有留下任何装备记录。</span>';
    showOnlyScreen('victoryScreen');
  }
  function renderPauseSummary() {
    const p = G.player, room = currentRoom();
    const buffs = Object.keys(p.buffs).filter((id) => p.buffs[id] > 0);
    const buffHtml = buffs.length ? buffs.map((id) => {
      const def = C.BUFF_MAP[id], n = p.buffs[id];
      return `<span class="buff-badge ${def.tier}" title="${def.name} ×${n}：${def.desc}">${def.glyph}<b>${n}</b></span>`;
    }).join('') : '<span class="loot-empty">尚未获得强化</span>';
    el.pauseSummary.innerHTML = `
      <div class="ps-row"><span>当前位置</span><b>${room.code} ${room.name}</b></div>
      <div class="ps-row"><span>生命 / 减伤</span><b>${Math.ceil(p.hp)} / ${p.maxHp} · ${Math.round(p.stats.armor * 100)}%</b></div>
      <div class="ps-row"><span>击杀 / 用时</span><b>${G.stats.kills} · ${formatTime(G.runTime)}</b></div>
      <div class="ps-row"><span>已装备</span><b>${C.EQUIP_SLOT_ORDER.filter((s) => p.equipment[s]).length} / 4</b></div>
      <div class="ps-buffs">${buffHtml}</div>`;
  }

  /* ================================================================== */
  /* 界面：HUD / 提示 / 弹层                                               */
  /* ================================================================== */
  function showOnlyScreen(id) {
    ['startScreen', 'pauseScreen', 'inventoryScreen', 'buffScreen', 'codexScreen', 'gameoverScreen', 'victoryScreen'].forEach((sid) => {
      const node = $(sid);
      if (node) node.classList.toggle('hidden', sid !== id);
    });
  }
  function hideAllScreens() {
    ['startScreen', 'pauseScreen', 'inventoryScreen', 'buffScreen', 'codexScreen', 'gameoverScreen', 'victoryScreen'].forEach((sid) => {
      const node = $(sid);
      if (node) node.classList.add('hidden');
    });
  }
  function openPause() {
    if (G.mode !== 'playing' || G.overlay || !G.player || !G.player.alive) return;
    clearInput();
    G.overlay = 'pause';
    Audio.pauseMusic(true);
    renderPauseSummary();
    showOnlyScreen('pauseScreen');
    sfx('click', 0.02);
  }
  function openInventory() {
    if (G.mode !== 'playing' || G.overlay || !G.player || !G.player.alive) return;
    clearInput();
    G.overlay = 'inventory';
    Audio.pauseMusic(true);
    const p = G.player;
    let valid = G.selectedItemId && (p.bag.some((i) => i.id === G.selectedItemId) || C.EQUIP_SLOT_ORDER.some((s) => p.equipment[s] && p.equipment[s].id === G.selectedItemId));
    if (!valid) G.selectedItemId = p.bag.length ? p.bag[0].id : (p.equipment.weapon ? p.equipment.weapon.id : null);
    renderInventory();
    showOnlyScreen('inventoryScreen');
    sfx('click', 0.02);
  }
  function closeOverlay() {
    if (G.overlay === 'codex') { closeCodex(); return; }
    const wasBuff = G.overlay === 'buff';
    G.overlay = null;
    hideAllScreens();
    if (G.mode === 'playing') {
      el.hud.classList.remove('hidden');
      Audio.pauseMusic(false);
      clearInput();
      updateHud(true);
    }
    void wasBuff;
  }
  function openCodex(returnTo) {
    G.codexReturn = returnTo;
    G.overlay = 'codex';
    renderCodex();
    el.codexScreen.classList.remove('hidden');
    sfx('click', 0.02);
  }
  function closeCodex() {
    el.codexScreen.classList.add('hidden');
    if (G.codexReturn === 'inventory') {
      G.overlay = 'inventory';
      renderInventory();
      el.inventoryScreen.classList.remove('hidden');
    } else {
      G.overlay = null;
      if (G.mode === 'title') { el.start.classList.remove('hidden'); }
    }
    G.codexReturn = null;
  }
  function toast(opts) {
    if (!el.toasts) return;
    const node = document.createElement('div');
    node.className = 'toast ' + (opts.tier || '');
    node.innerHTML = (opts.glyph ? `<span class="toast-glyph">${opts.glyph}</span>` : '') +
      `<div class="toast-body"><div class="toast-title">${opts.title || ''}</div>${opts.sub ? `<div class="toast-sub">${opts.sub}</div>` : ''}</div>`;
    el.toasts.appendChild(node);
    while (el.toasts.children.length > 4) el.toasts.removeChild(el.toasts.firstChild);
    const dur = opts.duration || 3600;
    setTimeout(() => {
      if (!node.parentNode) return;
      node.classList.add('out');
      setTimeout(() => { if (node.parentNode) node.parentNode.removeChild(node); }, 380);
    }, dur);
  }
  function showBanner(code, title, sub, isBoss, duration) {
    el.bbCode.textContent = code || '';
    el.bbTitle.textContent = title || '';
    el.bbSub.textContent = sub || '';
    el.banner.classList.toggle('boss', !!isBoss);
    el.banner.classList.add('show');
    if (G._bannerTimer) clearTimeout(G._bannerTimer);
    G._bannerTimer = setTimeout(() => { el.banner.classList.remove('show'); }, (duration || 2.2) * 1000);
  }
  function renderRoomTrack() {
    if (!el.roomTrack) return;
    const nodes = el.roomTrack.querySelectorAll('.track-node');
    nodes.forEach((node, i) => {
      node.classList.toggle('current', i === G.roomIndex);
      node.classList.toggle('done', i < G.roomIndex);
    });
    const conns = el.roomTrack.querySelectorAll('.track-conn');
    conns.forEach((c, i) => c.classList.toggle('done', i < G.roomIndex));
  }
  function buildRoomTrack() {
    let html = '';
    C.ROOMS.forEach((r, i) => {
      if (i > 0) html += `<span class="track-conn" data-conn="${i - 1}"></span>`;
      html += `<div class="track-node ${r.isBoss ? 'boss' : ''} ${r.isFinal ? 'final' : ''}" data-node="${i}" title="${r.code} ${r.name}"><b>${r.code.charAt(0)}</b></div>`;
    });
    el.roomTrack.innerHTML = html;
  }
  function renderEquipStrip() {
    if (!el.equipStrip || !G.player) return;
    const p = G.player;
    el.equipStrip.innerHTML = C.EQUIP_SLOT_ORDER.map((slot) => {
      const it = p.equipment[slot];
      const def = C.EQUIP_SLOTS[slot];
      const cls = it ? `filled ${it.rarity}` : 'empty';
      const glyph = it ? itemGlyph(it) : def.glyph;
      const title = def.name + '：' + (it ? `[${rarityName(it.rarity)}] ${it.name} Lv.${it.level}${it.slot === 'weapon' ? '（' + itemGunName(it) + '）' : ''}` : '未装备');
      return `<div class="es-slot ${cls}" title="${title}">${glyph}${it ? `<small>${it.level}</small>` : ''}</div>`;
    }).join('');
  }
  function renderBuffDock() {
    if (!el.buffDock || !G.player) return;
    const p = G.player;
    const ids = C.BUFFS.filter((b) => (p.buffs[b.id] || 0) > 0);
    if (!ids.length) {
      el.buffDock.innerHTML = '<span class="buff-empty">暂无强化 · 拾取血清或开启强化补给</span>';
      return;
    }
    el.buffDock.innerHTML = ids.map((b) => {
      const n = p.buffs[b.id];
      return `<span class="buff-badge ${b.tier}" title="${b.name} ×${n}：${b.desc}">${b.glyph}<b>${n}</b></span>`;
    }).join('');
  }
  function updateHud(force) {
    if (!G.player || G.mode === 'title') return;
    const p = G.player, st = p.stats, room = currentRoom();
    const pct = clamp(p.hp / p.maxHp, 0, 1);
    el.hpFill.style.width = (pct * 100).toFixed(1) + '%';
    el.hpLag.style.width = (clamp(G.hpGhost / p.maxHp, 0, 1) * 100).toFixed(1) + '%';
    const hpVal = Math.max(0, Math.ceil(p.hp));
    const hpLabel = hpVal + ' / ' + p.maxHp;
    if (force || el._hpLabel !== hpLabel) { el.hpText.textContent = hpLabel; el._hpLabel = hpLabel; }
    el.hpBar.classList.toggle('low', pct <= 0.3 && p.alive);
    const dashPct = clamp(1 - p.dashCd / st.dashCooldown, 0, 1);
    el.dashFill.style.width = (dashPct * 100).toFixed(0) + '%';
    el.dashWrap.classList.toggle('ready', p.dashCd <= 0);
    const armorTxt = '减伤 ' + Math.round(st.armor * 100) + '%';
    if (force || el._armor !== armorTxt) { el.armorChip.textContent = armorTxt; el._armor = armorTxt; }
    const dpsTxt = 'DPS ' + Math.round(approxDps());
    if (force || el._dps !== dpsTxt) { el.dpsChip.textContent = dpsTxt; el._dps = dpsTxt; }
    if (force || el._roomCode !== room.code) { el.hudRoomTag.textContent = room.code; el._roomCode = room.code; }
    if (force || el._roomName !== room.name) { el.roomName.textContent = room.name; el._roomName = room.name; }
    let waveTxt;
    if (G.roomCleared) waveTxt = '区域已肃清';
    else if (room.isBoss) {
      if (G.boss && G.boss.state !== 'dead') waveTxt = G.boss.type === 'tyrant' && G.boss.phase === 2 ? '狂暴形态' : '首领战';
      else waveTxt = G.bossDefeated ? '首领已击败' : '首领即将出现';
    } else {
      waveTxt = '第 ' + (G.waveIndex + 1) + ' / ' + room.waves.length + ' 波';
    }
    if (force || el._wave !== waveTxt) { el.waveText.textContent = waveTxt; el._wave = waveTxt; }
    // Boss 血条
    const boss = G.boss;
    const showBoss = !!(boss && boss.state !== 'dead' && !G.bossDefeated && G.mode === 'playing');
    if (showBoss) {
      el.bossBar.classList.remove('hidden');
      const bpct = clamp(boss.hp / boss.maxHp, 0, 1);
      el.bossFill.style.width = (bpct * 100).toFixed(1) + '%';
      el.bossLag.style.width = (clamp(G.bossGhost / boss.maxHp, 0, 1) * 100).toFixed(1) + '%';
      el.bossBar.classList.toggle('phase2', boss.def.bossClass === 'colossus' && boss.phase === 2);
      const tag = boss.def.isFinal ? '最终 BOSS' : '小 BOSS';
      const phase = boss.def.isFinal ? (boss.phase === 2 ? '阶段 II · 狂暴' : '阶段 I') : (boss.enraged ? '狂暴' : '精英');
      if (force || el._bossId !== boss.id) {
        el.bossTag.textContent = tag;
        el.bossName.textContent = boss.def.name;
        el.bossSub.textContent = boss.def.title;
        el._bossId = boss.id;
      }
      if (force || el._bossPhase !== phase) { el.bossPhase.textContent = phase; el._bossPhase = phase; }
    } else {
      el.bossBar.classList.add('hidden');
      if (G._bossId) { el._bossId = null; el._bossPhase = null; }
    }
  }

  /* ================================================================== */
  /* 背包渲染                                                             */
  /* ================================================================== */
  function findItemById(id) {
    const p = G.player; if (!p || !id) return null;
    for (const s of C.EQUIP_SLOT_ORDER) if (p.equipment[s] && p.equipment[s].id === id) return { item: p.equipment[s], equipped: true, slot: s };
    const it = p.bag.find((x) => x.id === id);
    return it ? { item: it, equipped: false, slot: it.slot } : null;
  }
  function renderInventory() {
    const p = G.player; if (!p) return;
    const selId = G.selectedItemId;
    // 已装备
    el.invEquipped.innerHTML = C.EQUIP_SLOT_ORDER.map((slot) => {
      const it = p.equipment[slot];
      const def = C.EQUIP_SLOTS[slot];
      if (!it) {
        return `<div class="eq-card empty"><span class="item-glyph">${def.glyph}</span><div class="eq-info"><div class="eq-name">未装备</div><div class="eq-sub">${def.name}栏位为空</div></div></div>`;
      }
      const sub = C.formatItemSummary(it);
      return `<div class="eq-card ${it.rarity} ${selId === it.id ? 'selected' : ''}" data-select="${it.id}">
        <span class="item-glyph">${itemGlyph(it)}</span>
        <div class="eq-info"><div class="eq-name">${it.name}<span class="slot-tag">${def.name}${it.slot === 'weapon' ? ' · ' + itemGunName(it) : ''}</span></div><div class="eq-sub">${sub}</div></div>
        <span class="eq-power">${Math.round(it.power)}</span>
      </div>`;
    }).join('');
    // 背包
    el.invBagCount.textContent = p.bag.length + ' / 12';
    let bagHtml = '';
    for (let i = 0; i < 12; i++) {
      const it = p.bag[i];
      if (!it) { bagHtml += '<div class="bag-cell empty"></div>'; continue; }
      bagHtml += `<div class="bag-cell ${it.rarity} ${selId === it.id ? 'selected' : ''}" data-item="${it.id}" title="${it.name}">
        <span class="bag-lv">Lv.${it.level}</span><span class="bag-power">${Math.round(it.power)}</span>
        <span class="item-glyph">${itemGlyph(it)}</span>
        <span class="bag-name">${it.name}</span>
      </div>`;
    }
    el.invBag.innerHTML = bagHtml;
    // 属性
    const s = p.stats;
    const fx = [];
    if (s.explosive > 0) fx.push('爆裂 ' + s.explosive);
    if (s.frost > 0) fx.push('冰冻 ' + s.frost);
    if (s.chain > 0) fx.push('连锁 ' + s.chain);
    if (s.pierce > 0) fx.push('穿透 ' + s.pierce);
    const statRows = [
      ['当前武器', s.gunName], ['伤害/弹丸', s.damage.toFixed(1)], ['射速', s.fireRate.toFixed(1) + ' /s'], ['弹丸数', s.multishot],
      ['暴击率', Math.round(s.critChance * 100) + '%'], ['暴击伤害', Math.round(s.critMult * 100) + '%'],
      ['减伤', Math.round(s.armor * 100) + '%'], ['移速', Math.round(s.moveSpeed)],
      ['吸血', (s.lifesteal * 100).toFixed(1) + '%'], ['翻滚冷却', s.dashCooldown.toFixed(2) + 's'],
      ['射程', Math.round(s.bulletRange)], ['特效', fx.length ? fx.join(' · ') : '无'],
    ];
    el.invStats.innerHTML = statRows.map((r) => `<div class="stat-cell"><span>${r[0]}</span><b>${r[1]}</b></div>`).join('');
    // 详情
    const found = findItemById(selId);
    if (!found) {
      el.invDetail.innerHTML = '<div class="detail-empty">点击左侧已装备栏或中间背包物品<br>查看属性与战力对比</div>';
      return;
    }
    const it = found.item, rarity = C.RARITIES[it.rarity], def = C.EQUIP_SLOTS[it.slot];
    const gunInfo = it.slot === 'weapon' ? (C.GUNS[it.gunType] || C.GUNS.pistol) : null;
    let html = `<span class="detail-rarity ${it.rarity}">${rarity.name} · ${rarity.en}</span>
      <div class="detail-name">${it.name}</div>
      <div class="detail-meta">${def.name}${gunInfo ? ' · ' + gunInfo.name + ' · ' + gunInfo.trait : ''} · Lv.${it.level}${it.starter ? ' · 初始装备' : ''} · 战力 ${Math.round(it.power)}</div>`;
    if (gunInfo) {
      html += `<div class="detail-note" style="margin-bottom:${'calc(var(--u) * 10)'}">${gunInfo.desc}</div>`;
    }
    html += '<div class="detail-stats">';
    Object.keys(it.stats).forEach((k) => {
      const meta = C.STAT_META[k] || { label: k };
      html += `<div class="detail-stat"><span>${meta.label}</span><b>${C.formatStat(k, it.stats[k]).replace(meta.label + ' ', '')}</b></div>`;
    });
    html += '</div>';
    if (found.equipped) {
      html += `<div class="compare-title">当前状态</div><div class="detail-note">这件装备已穿戴。${it.slot === 'weapon' && it.starter ? '初始武器为手枪；继续深入，拾取更高战力或不同枪型的武器会自动替换，也可以在背包里手动换装。' : '在背包中选中其他同部位装备可查看对比。'}</div>`;
      html += `<div class="detail-actions"><div class="detail-power"><span>装备战力</span><b>${Math.round(it.power)}</b></div><button class="equip-btn" disabled>当前已装备</button></div>`;
    } else {
      const eq = p.equipment[it.slot];
      const keys = new Set(Object.keys(it.stats).concat(eq ? Object.keys(eq.stats) : []));
      html += `<div class="compare-title">对比当前${eq ? '装备' : '空栏位'}</div>`;
      if (!eq) {
        html += `<div class="compare-row"><span>空栏位 → 新装备</span><span class="up">直接提升</span></div>`;
      } else if (it.slot === 'weapon' && eq.gunType !== it.gunType) {
        const g1 = C.GUNS[eq.gunType] || C.GUNS.pistol, g2 = gunInfo || C.GUNS.pistol;
        html += `<div class="compare-row"><span>枪械外形与射击</span><span class="up">${g1.name} → ${g2.name}</span></div>`;
      }
      keys.forEach((k) => {
        const meta = C.STAT_META[k] || { label: k };
        const a = it.stats[k] || 0, b = eq ? (eq.stats[k] || 0) : 0;
        const diff = a - b;
        let diffTxt, cls;
        if (Math.abs(diff) < 0.0005) { diffTxt = '持平'; cls = 'same'; }
        else if (meta.pct) { diffTxt = (diff > 0 ? '+' : '') + (Math.round(diff * 1000) / 10) + '%'; cls = diff > 0 ? 'up' : 'down'; }
        else { diffTxt = (diff > 0 ? '+' : '') + Math.round(diff); cls = diff > 0 ? 'up' : 'down'; }
        html += `<div class="compare-row"><span>${meta.label}</span><span class="${cls}">${diffTxt}</span></div>`;
      });
      const pdiff = eq ? it.power - eq.power : it.power;
      html += `<div class="detail-actions">
        <div class="detail-power"><span>战力 ${eq ? Math.round(eq.power) + ' → ' : ''}${Math.round(it.power)}</span><b class="${pdiff >= 0 ? 'up' : 'down'}">${pdiff >= 0 ? '+' : ''}${Math.round(pdiff)}</b></div>
        <button class="equip-btn" id="btnEquipItem" data-equip="${it.id}">装备此物品</button>
        <div class="detail-note">手动换装不会丢失旧装备，原装备会退回背包。</div>
      </div>`;
    }
    el.invDetail.innerHTML = html;
  }

  /* ================================================================== */
  /* 强化选择 / 图鉴 渲染                                                  */
  /* ================================================================== */
  function renderBuffChoices() {
    const p = G.player, choices = G.pendingBuffChoices || [];
    el.buffCards.innerHTML = choices.map((b, i) => {
      const cur = p.buffs[b.id] || 0;
      const tierTxt = b.tier === 'purple' ? '史诗强化' : '稀有强化';
      return `<button class="buff-card ${b.tier}" data-index="${i}">
        <span class="item-glyph">${b.glyph}</span>
        <span class="buff-tier">${tierTxt} · ${rarityName(b.tier)}</span>
        <span class="buff-name">${b.name}</span>
        <span class="buff-desc">${b.desc}</span>
        <span class="buff-stack">当前 <b>${cur} / ${b.max}</b> 层 → 选择后 <b>${cur + 1} / ${b.max}</b> 层</span>
      </button>`;
    }).join('');
  }
  function renderCodex() {
    const sampleMap = {
      blue: [
        ['weapon', '制式手枪', '手枪 · 默认'], ['weapon', '防暴霰弹枪', '霰弹枪'], ['weapon', '战术冲锋枪', '冲锋枪'], ['weapon', '制式突击步枪', '步枪'],
        ['armor', '防暴护甲', '护甲'], ['boots', '轻便战术靴', '战靴'], ['core', '瞄准辅助芯片', '核心'],
      ],
      purple: [
        ['weapon', '“渡鸦”重型手枪', '手枪'], ['weapon', '“屠夫”链锯霰弹枪', '霰弹枪'], ['weapon', '“蜂群”微型冲锋枪', '冲锋枪'], ['weapon', '“渡鸦”精确步枪', '步枪'],
        ['armor', '纳米共生甲', '护甲'], ['boots', '“追猎者”推进靴', '战靴'], ['core', '“猎手”火控核心', '核心'],
      ],
      pink: [], orange: [],
    };
    const rarityCards = C.RARITY_ORDER.map((rid) => {
      const r = C.RARITIES[rid];
      const samples = sampleMap[rid] || [];
      return `<div class="rarity-card ${rid} ${r.unlocked ? '' : 'locked'}">
        <div class="rc-top"><span class="rc-name">${r.name}</span><span class="rc-en">${r.en}</span></div>
        <div class="rc-status">${r.unlocked ? '已开放 · 可掉落' : '后续版本开放'}</div>
        <div class="rc-desc" style="margin-top:8px">${r.desc}</div>
        <div class="rc-samples">${samples.length ? samples.map((s) => `<div class="rc-sample"><span>${s[1]}</span><small>${s[2] || slotName(s[0])}</small></div>`).join('') : '<div class="rc-sample"><span>高阶装备池预留</span><small>未开放</small></div>'}</div>
      </div>`;
    }).join('');
    const rules = [
      ['武器与外形', '默认装备「幸存者制式手枪」。武器掉落分手枪、霰弹枪、冲锋枪、步枪四类，角色手中的枪会随当前武器实时改变外形，射击方式也各不相同。'],
      ['掉落规则', '普通感染者仅约 2% 概率掉落装备，血清约 1.5%；7 个小 Boss / 精英各约 35% 概率掉 1 件；只有最终大 Boss「疫变暴君」稳定掉 2 件（40% 概率再掉 1 件，且首件必为史诗紫）。强化补给箱仅出现在 B-02、G-07、M-13。粉/橙暂不进入掉落池。'],
      ['自动装备', '拾取后若战力高于当前同部位装备会自动替换，旧装备退回背包；也可以在背包里手动换装，体验不同枪型的手感。'],
    ];
    const buffRows = C.BUFFS.map((b) => `<div class="buff-codex-row"><span class="buff-badge ${b.tier}">${b.glyph}</span><div><b>${b.name} <small style="color:${b.tier === 'purple' ? '#d8b4fe' : '#7dd3fc'}">· ${rarityName(b.tier)} · 最多 ${b.max} 层</small></b><span>${b.desc}</span></div></div>`).join('');
    el.codexBody.innerHTML = `
      <div class="codex-section">
        <h3>武器外形 <small>默认装备为手枪；换装后角色手中的枪械外形与开火方式同步变化</small></h3>
        <div class="codex-guns"><canvas id="codexGunCanvas"></canvas></div>
      </div>
      <div class="codex-section">
        <h3>颜色分级 <small>当前仅蓝色与紫色进入掉落池；粉色与橙色已预留，后续版本开放</small></h3>
        <div class="rarity-grid">${rarityCards}</div>
      </div>
      <div class="codex-section">
        <h3>掉落与装备规则</h3>
        <div class="codex-rules">${rules.map((r) => `<div class="codex-rule"><b>${r[0]}</b><span>${r[1]}</span></div>`).join('')}</div>
      </div>
      <div class="codex-section">
        <h3>强化血清一览 <small>共 ${C.BUFFS.length} 种，可叠加；击败感染者有概率掉落，开启强化补给可三选一</small></h3>
        <div class="buff-codex">${buffRows}</div>
      </div>`;
    const gunCanvas = $('codexGunCanvas');
    if (gunCanvas && A.drawWeaponLineup) A.drawWeaponLineup(gunCanvas);
  }

  /* ================================================================== */
  /* 渲染：场景与实体                                                     */
  /* ================================================================== */
  function drawShadow(x, y, rx, ry, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha === undefined ? 0.36 : alpha;
    ctx.fillStyle = '#010305';
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  function drawTitleScene() {
    const t = G.titleTime;
    const room = C.ROOMS[0];
    const bg = S.getBackground(0);
    if (bg) ctx.drawImage(bg, 0, 0, W, H);
    S.drawAmbient(ctx, room, 0, t);
    S.drawPlatforms(ctx, room, 0, 0, t);
    ctx.fillStyle = 'rgba(8,10,14,.18)'; ctx.fillRect(0, 560, W, 160);
    const chars = [
      { id: 'player', x: 642, y: 600, s: 1.48, action: 'idle', facing: 1, aim: 0.03, phase: 0.4 },
      { id: 'shambler', x: 792 + Math.sin(t * 0.55) * 14, y: 600, s: 1.38, action: 'walk', facing: -1, phase: 0.2 },
      { id: 'shambler', x: 872 + Math.sin(t * 0.5 + 1.3) * 12, y: 600, s: 1.32, action: 'walk', facing: -1, phase: 1.2 },
      { id: 'runner', x: 946, y: 600, s: 1.32, action: 'idle', facing: -1, phase: 0.6 },
      { id: 'spitter', x: 1022, y: 600, s: 1.2, action: 'idle', facing: -1, phase: 1.9 },
    ];
    for (const c of chars) drawShadow(c.x, c.y + 2, 38 * c.s * 0.62, 9 * c.s * 0.62, 0.4);
    for (let i = 1; i < chars.length; i++) {
      const c = chars[i];
      A.drawCharacter(ctx, c.id, c.x, c.y, { action: c.action, time: t + c.phase, facing: c.facing, scale: c.s, clock: t + c.phase, aimAngle: Math.PI, flash: 0 });
    }
    A.drawCharacter(ctx, 'player', chars[0].x, chars[0].y, { action: 'idle', time: t, facing: 1, aimAngle: 0.03, scale: 1.48, clock: t, flash: 0, gunType: 'pistol', gunRarity: 'blue' });
    S.drawForeground(ctx, room, t);
    const g = ctx.createLinearGradient(0, 0, 760, 0);
    g.addColorStop(0, 'rgba(3,7,11,.72)'); g.addColorStop(0.55, 'rgba(3,7,11,.36)'); g.addColorStop(1, 'rgba(3,7,11,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 760, H);
    const g2 = ctx.createLinearGradient(880, 0, 1280, 0);
    g2.addColorStop(0, 'rgba(3,7,11,0)'); g2.addColorStop(1, 'rgba(3,7,11,.55)');
    ctx.fillStyle = g2; ctx.fillRect(880, 0, 400, H);
  }

  function drawPickupBeams(camX) {
    for (const pk of G.pickups) {
      const x = pk.x - camX;
      let color = '#a3f07a';
      if (pk.kind === 'item' && pk.item) color = C.RARITIES[pk.item.rarity].color;
      else if (pk.kind === 'medkit') color = '#ff7a7a';
      const h = pk.kind === 'item' ? 170 : 110;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createLinearGradient(0, pk.y - h, 0, pk.y);
      g.addColorStop(0, hexAlpha(color, 0));
      g.addColorStop(0.55, hexAlpha(color, 0.2));
      g.addColorStop(1, hexAlpha(color, 0.42));
      ctx.fillStyle = g;
      ctx.fillRect(x - (pk.kind === 'item' ? 13 : 7), pk.y - h, pk.kind === 'item' ? 26 : 14, h);
      ctx.restore();
      // 地面光环
      const pulse = 0.65 + 0.35 * Math.sin(G.clock * 4 + pk.seed);
      ctx.save();
      ctx.globalAlpha = 0.6 * pulse;
      ctx.strokeStyle = color; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(x, Math.min(pk.y, FLOOR) + 2, pk.kind === 'item' ? 22 : 15, 6, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
  }
  function drawPickupIcons(camX) {
    for (const pk of G.pickups) {
      const x = pk.x - camX;
      const bob = Math.sin(G.clock * 3.2 + pk.seed) * 3.5;
      const cy = pk.y - 34 + bob;
      if (pk.kind === 'item' && pk.item) {
        const r = C.RARITIES[pk.item.rarity], color = r.color;
        ctx.save();
        ctx.translate(x, cy);
        ctx.rotate(Math.sin(G.clock * 1.8 + pk.seed) * 0.12);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        glow(ctx, 0, 0, 38, hexAlpha(color, 0.32));
        ctx.restore();
        ctx.save(); ctx.rotate(Math.PI / 4);
        rr(ctx, -15, -15, 30, 30, 6, r.deep, color, 2.4);
        ctx.restore();
        ctx.fillStyle = '#f4fbff'; ctx.font = '900 17px "PingFang SC","Microsoft YaHei",sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(itemGlyph(pk.item), 0, 1);
        ctx.restore();
        // 名称标签
        if (!pk.magnet) {
          const label = pk.item.name + ' · Lv.' + pk.item.level;
          ctx.font = '800 12px "PingFang SC","Microsoft YaHei",sans-serif';
          const tw = ctx.measureText(label).width + 16;
          const ly = cy - 46;
          rr(ctx, x - tw / 2, ly - 11, tw, 22, 7, 'rgba(5,10,14,.88)', hexAlpha(color, 0.75), 1.4);
          ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(label, x, ly + 0.5);
        }
      } else if (pk.kind === 'serum') {
        ctx.save();
        ctx.translate(x, cy); ctx.rotate(-0.45 + Math.sin(G.clock * 2 + pk.seed) * 0.1);
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, 0, 0, 30, 'rgba(163,240,122,.35)'); ctx.restore();
        rr(ctx, -8, -16, 16, 32, 8, '#1c3b24', '#a3f07a', 2.2);
        rr(ctx, -5, -8, 10, 17, 4, '#a3f07a', null);
        rr(ctx, -6, -19, 12, 6, 2.5, '#d7f7c2', '#0c1a10', 1.5);
        ctx.fillStyle = 'rgba(255,255,255,.65)'; ctx.fillRect(-3.5, -5, 2.5, 10);
        ctx.restore();
        if (!pk.magnet) {
          const label = '强化血清';
          ctx.font = '800 11.5px "PingFang SC","Microsoft YaHei",sans-serif';
          const tw = ctx.measureText(label).width + 14;
          rr(ctx, x - tw / 2, cy - 44, tw, 20, 7, 'rgba(5,10,14,.86)', 'rgba(163,240,122,.6)', 1.3);
          ctx.fillStyle = '#c7f7a4'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(label, x, cy - 33.5);
        }
      } else if (pk.kind === 'medkit') {
        ctx.save();
        ctx.translate(x, cy);
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, 0, 0, 26, 'rgba(255,110,110,.28)'); ctx.restore();
        rr(ctx, -13, -11, 26, 22, 5, '#d9423a', '#3a0c0b', 2.2);
        rr(ctx, -2.5, -7, 5, 14, 1.5, '#fff3ee', null);
        rr(ctx, -7, -2.5, 14, 5, 1.5, '#fff3ee', null);
        ctx.restore();
        if (!pk.magnet) {
          const label = '医疗包';
          ctx.font = '800 11.5px "PingFang SC","Microsoft YaHei",sans-serif';
          const tw = ctx.measureText(label).width + 14;
          rr(ctx, x - tw / 2, cy - 40, tw, 20, 7, 'rgba(5,10,14,.86)', 'rgba(255,130,120,.55)', 1.3);
          ctx.fillStyle = '#ffc2ba'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(label, x, cy - 29.5);
        }
      }
    }
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  }
  function drawPortalAndCache(camX) {
    // 强化补给箱
    if (G.cache && G.cache.spawnTimer <= 0) {
      const x = G.cache.x - camX, y = G.cache.y;
      const used = G.cache.used;
      const pulse = 0.6 + 0.4 * Math.sin(G.clock * 3.2);
      drawShadow(x, y + 2, 34, 9, 0.4);
      if (!used) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createLinearGradient(0, y - 130, 0, y);
        g.addColorStop(0, 'rgba(120,240,255,0)'); g.addColorStop(0.6, 'rgba(120,240,255,.14)'); g.addColorStop(1, 'rgba(120,240,255,.35)');
        ctx.fillStyle = g; ctx.fillRect(x - 18, y - 130, 36, 130);
        glow(ctx, x, y - 42, 52, 'rgba(110,235,255,.28)');
        ctx.restore();
        ctx.strokeStyle = `rgba(120,240,255,${0.35 + 0.25 * pulse})`; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.ellipse(x, y + 2, 30 + pulse * 3, 9 + pulse, 0, 0, Math.PI * 2); ctx.stroke();
      }
      // 底座
      rr(ctx, x - 24, y - 18, 48, 18, 4, '#1b2a33', '#060b10', 3);
      rr(ctx, x - 16, y - 46, 32, 30, 5, used ? '#1a242b' : '#274350', '#070d12', 3);
      rr(ctx, x - 10, y - 52, 20, 8, 3, used ? '#2a343a' : '#4a7a8a', '#070d12', 2.5);
      if (!used) {
        rr(ctx, x - 8, y - 40, 16, 14, 3, '#a3f07a', '#0c1a10', 1.8);
        ctx.fillStyle = 'rgba(255,255,255,.65)'; ctx.fillRect(x - 4, y - 37, 3, 8);
        // 悬浮箭头
        const ay = y - 78 + Math.sin(G.clock * 3) * 4;
        ctx.fillStyle = 'rgba(140,245,255,.85)';
        ctx.beginPath(); ctx.moveTo(x, ay - 8); ctx.lineTo(x + 9, ay + 2); ctx.lineTo(x + 3, ay + 2); ctx.lineTo(x + 3, ay + 9); ctx.lineTo(x - 3, ay + 9); ctx.lineTo(x - 3, ay + 2); ctx.lineTo(x - 9, ay + 2); ctx.closePath(); ctx.fill();
        // 标签
        const label = '强化补给 · 靠近开启';
        ctx.font = '800 12.5px "PingFang SC","Microsoft YaHei",sans-serif';
        const tw = ctx.measureText(label).width + 18;
        rr(ctx, x - tw / 2, y - 122, tw, 24, 8, 'rgba(5,10,14,.88)', 'rgba(120,240,255,.65)', 1.5);
        ctx.fillStyle = '#c4f7ff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(label, x, y - 109.5);
      } else {
        ctx.fillStyle = 'rgba(140,170,185,.55)'; ctx.font = '700 11.5px "PingFang SC","Microsoft YaHei",sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('补给已领取', x, y - 66);
      }
      ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    }
    // 传送门
    if (G.portal && G.portal.spawnTimer <= 0) {
      const x = G.portal.x - camX, y = G.portal.y, open = G.portal.open;
      drawShadow(x, y + 2, 36, 9, 0.4);
      if (open) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        glow(ctx, x, y - 78, 130, 'rgba(80,210,255,.25)');
        const g = ctx.createLinearGradient(0, y - 160, 0, y);
        g.addColorStop(0, 'rgba(100,235,255,0)'); g.addColorStop(0.5, 'rgba(100,235,255,.35)'); g.addColorStop(1, 'rgba(160,245,255,.75)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.ellipse(x, y - 78, 30, 78, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        // 传送门旋涡
        ctx.save();
        ctx.translate(x, y - 78);
        for (let i = 0; i < 4; i++) {
          const a = G.clock * (1.6 + i * 0.35) + i * 1.7;
          ctx.strokeStyle = i % 2 ? 'rgba(190,250,255,.7)' : 'rgba(90,220,255,.55)';
          ctx.lineWidth = 3.5 - i * 0.5;
          ctx.beginPath(); ctx.ellipse(0, 0, 24 - i * 4, 70 - i * 12, 0.25 * Math.sin(a), a, a + 2.1); ctx.stroke();
        }
        ctx.strokeStyle = 'rgba(160,245,255,.75)'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(0, 0, 29, 76, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
        // 底座光环
        ctx.strokeStyle = `rgba(120,240,255,${0.5 + 0.3 * Math.sin(G.clock * 4)})`; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(x, y + 2, 36, 10, 0, 0, Math.PI * 2); ctx.stroke();
        // 上升粒子
        for (let i = 0; i < 4; i++) {
          const t = (G.clock * 0.8 + i * 0.25) % 1;
          ctx.fillStyle = `rgba(170,245,255,${(1 - t) * 0.75})`;
          ctx.beginPath(); ctx.arc(x + Math.sin(i * 2.4 + G.clock * 2) * 20, y - 10 - t * 130, 2.4, 0, Math.PI * 2); ctx.fill();
        }
        // 标签（贴近右墙时自动向左收，避免被屏幕裁切）
        const label = '进入下一区域 →';
        ctx.font = '800 13px "PingFang SC","Microsoft YaHei",sans-serif';
        const tw = ctx.measureText(label).width + 22;
        const lx = Math.min(x, W - tw / 2 - 12);
        rr(ctx, lx - tw / 2, y - 190, tw, 26, 8, 'rgba(5,10,14,.9)', 'rgba(120,240,255,.75)', 1.5);
        ctx.fillStyle = '#d3fbff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(label, lx, y - 176.5);
      } else {
        ctx.save();
        ctx.strokeStyle = 'rgba(255,170,100,.45)'; ctx.lineWidth = 3; ctx.setLineDash([7, 6]);
        ctx.beginPath(); ctx.ellipse(x, y - 70, 24, 64, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
        ctx.fillStyle = 'rgba(255,180,110,.75)'; ctx.font = '800 12px "PingFang SC","Microsoft YaHei",sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        const label = '传送门未开放 · 先领取补给';
        const tw = ctx.measureText(label).width + 22;
        const lx = Math.min(x, W - tw / 2 - 12);
        rr(ctx, lx - tw / 2, y - 158, tw, 24, 8, 'rgba(5,10,14,.85)', 'rgba(255,160,90,.45)', 1.3);
        ctx.fillStyle = 'rgba(255,190,130,.9)'; ctx.fillText(label, lx, y - 145.5);
      }
      ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    }
  }
  function drawAcidPools(camX) {
    for (const a of G.acidPools) {
      const x = a.x - camX;
      const fade = clamp(a.life / 0.5, 0, 1);
      ctx.save();
      ctx.globalAlpha = fade;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, FLOOR, a.r * 1.25, 'rgba(150,240,80,.16)'); ctx.restore();
      ctx.fillStyle = 'rgba(70,130,40,.5)';
      ctx.beginPath(); ctx.ellipse(x, FLOOR + 2, a.r, a.r * 0.3, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(190,255,110,.65)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(x, FLOOR + 2, a.r * 0.86, a.r * 0.24, 0, 0, Math.PI * 2); ctx.stroke();
      for (let i = 0; i < 4; i++) {
        const ph = (G.clock * 0.9 + i * 0.27 + a.seed) % 1;
        const bx = x + Math.sin(a.seed + i * 2.1) * a.r * 0.55;
        ctx.fillStyle = `rgba(200,255,120,${(1 - ph) * 0.7})`;
        ctx.beginPath(); ctx.arc(bx, FLOOR - ph * 14, 2.5 + (1 - ph) * 2, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
  }
  function drawHazardsGround(camX) {
    for (const h of G.hazards) {
      const x = h.x - camX;
      if (h.state === 'warn') {
        const prog = 1 - clamp(h.timer / h.maxTimer, 0, 1);
        ctx.save();
        ctx.globalAlpha = 0.9;
        // 地面预警圈
        ctx.fillStyle = `rgba(150,240,80,${0.10 + prog * 0.16})`;
        ctx.beginPath(); ctx.ellipse(x, FLOOR + 2, h.r, h.r * 0.3, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(190,255,110,.85)'; ctx.lineWidth = 2.5; ctx.setLineDash([8, 5]);
        ctx.beginPath(); ctx.ellipse(x, FLOOR + 2, h.r, h.r * 0.3, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        // 内圈进度
        ctx.fillStyle = 'rgba(190,255,110,.22)';
        ctx.beginPath(); ctx.ellipse(x, FLOOR + 2, h.r * prog, h.r * 0.3 * prog, 0, 0, Math.PI * 2); ctx.fill();
        // 垂直落点提示
        const g = ctx.createLinearGradient(0, 150, 0, FLOOR);
        g.addColorStop(0, 'rgba(170,255,90,0)'); g.addColorStop(1, `rgba(170,255,90,${0.07 + prog * 0.08})`);
        ctx.fillStyle = g; ctx.fillRect(x - h.r * 0.55, 150, h.r * 1.1, FLOOR - 150);
        // 下落液滴
        for (let i = 0; i < 3; i++) {
          const ph = (G.clock * 2.2 + i * 0.33 + h.seed) % 1;
          ctx.fillStyle = `rgba(200,255,120,${(1 - ph) * 0.7})`;
          ctx.beginPath(); ctx.ellipse(x + Math.sin(h.seed + i * 2) * h.r * 0.4, 150 + ph * 440, 3, 7, 0, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
      }
    }
  }
  function drawEnemyTelegraphsGround(camX) {
    for (const e of G.enemies) {
      if (e.state === 'dead' || e.state === 'spawn') continue;
      const ex = e.x - camX;
      const pulse = 0.65 + 0.35 * Math.sin(G.clock * 12);
      if (e.isBoss && e.state === 'chargeWindup') {
        const dir = e.chargeDir || e.facing;
        const base = e.roomBase;
        const minX = base + C.WORLD.WALL_L, maxX = base + C.WORLD.WALL_R;
        const endWorld = dir > 0 ? maxX : minX;
        const x1 = Math.min(ex, endWorld - camX), x2 = Math.max(ex, endWorld - camX);
        ctx.save();
        ctx.globalAlpha = 0.55 + 0.25 * pulse;
        const g = ctx.createLinearGradient(ex, 0, endWorld - camX, 0);
        g.addColorStop(0, 'rgba(255,70,45,.30)'); g.addColorStop(1, 'rgba(255,70,45,.04)');
        ctx.fillStyle = g; ctx.fillRect(x1, FLOOR - 20, x2 - x1, 20);
        ctx.strokeStyle = 'rgba(255,100,70,.85)'; ctx.lineWidth = 2.5; ctx.setLineDash([10, 7]);
        ctx.beginPath(); ctx.moveTo(x1, FLOOR - 20); ctx.lineTo(x2, FLOOR - 20); ctx.stroke();
        ctx.setLineDash([]);
        // 方向箭头
        for (let k = 1; k <= 3; k++) {
          const ax = ex + dir * (60 + k * 50 + ((G.clock * 160) % 50));
          if ((dir > 0 && ax < endWorld) || (dir < 0 && ax > endWorld)) {
            ctx.fillStyle = 'rgba(255,120,80,.8)';
            ctx.beginPath(); ctx.moveTo(ax - camX + dir * 10, FLOOR - 10); ctx.lineTo(ax - camX - dir * 5, FLOOR - 17); ctx.lineTo(ax - camX - dir * 5, FLOOR - 3); ctx.closePath(); ctx.fill();
          }
        }
        ctx.restore();
      }
      if (e.def.bossClass === 'cleaver' && e.state === 'cleaveWindup') {
        ctx.save();
        ctx.translate(ex, e.y - e.height * 0.5);
        ctx.scale(e.facing, 1);
        ctx.globalAlpha = 0.45 + 0.25 * pulse;
        const g = ctx.createRadialGradient(0, 0, 20, 0, 0, 192);
        g.addColorStop(0, 'rgba(255,90,50,.05)'); g.addColorStop(1, 'rgba(255,90,50,.26)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 192, -0.95, 0.55); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(255,120,80,.85)'; ctx.lineWidth = 3; ctx.setLineDash([12, 8]);
        ctx.beginPath(); ctx.arc(0, 0, 192, -0.95, 0.55); ctx.stroke();
        ctx.restore();
      }
      if (e.isBoss && e.state === 'slamWindup') {
        const r = e.def.bossClass === 'colossus' ? (e.phase === 2 ? 195 : 175) : 140;
        ctx.save();
        ctx.globalAlpha = 0.5 + 0.3 * pulse;
        ctx.fillStyle = 'rgba(255,90,45,.12)';
        ctx.beginPath(); ctx.ellipse(ex, FLOOR + 2, r, r * 0.3, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(255,120,75,.85)'; ctx.lineWidth = 3; ctx.setLineDash([12, 8]);
        ctx.beginPath(); ctx.ellipse(ex, FLOOR + 2, r, r * 0.3, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
    }
  }
  function drawEnemyEntity(e, camX) {
    const x = e.x - camX;
    if (e.state === 'spawn') {
      const prog = 1 - clamp(e.spawnTimer / e.spawnMax, 0, 1);
      drawShadow(x, e.y + 2, e.radius * 1.1, e.radius * 0.32, 0.3);
      ctx.save();
      ctx.globalAlpha = 0.7;
      ctx.fillStyle = 'rgba(4,8,10,.7)';
      ctx.beginPath(); ctx.ellipse(x, e.y + 1, e.radius * (0.8 + prog * 0.5), e.radius * 0.3, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = e.isBoss ? 'rgba(255,110,60,.8)' : 'rgba(160,230,110,.7)'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.ellipse(x, e.y + 1, e.radius * (0.5 + prog * 0.8), e.radius * 0.3 * (0.5 + prog), 0, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
      A.drawCharacter(ctx, e.art || e.type, x, e.y, {
        action: 'idle', time: e.animTime, facing: e.facing, scale: e.scale || 1, clock: G.clock, phase2: e.def.bossClass === 'colossus' && e.phase === 2,
        alpha: 0.15 + prog * 0.85, flash: 0,
      });
      // 升起烟雾
      for (let i = 0; i < 3; i++) {
        const t = (G.clock * 1.3 + i * 0.33) % 1;
        ctx.fillStyle = `rgba(10,18,20,${(1 - t) * 0.45})`;
        ctx.beginPath(); ctx.arc(x + Math.sin(i * 2.3 + e.id.length) * e.radius * 0.7, e.y - t * e.height * 0.7, 5 + t * 8, 0, Math.PI * 2); ctx.fill();
      }
      return;
    }
    const isDead = e.state === 'dead';
    const deadAlpha = isDead && !e.isBoss ? clamp(e.deathTimer / 0.45, 0, 1) : 1;
    if (e.isBoss) drawShadow(x, e.y + 3, e.radius * 1.5, e.radius * 0.38, 0.45);
    else drawShadow(x, e.y + 2, e.radius * 1.05, e.radius * 0.3, 0.36);
    if (e.slowTimer > 0 && !isDead) {
      ctx.save(); ctx.globalAlpha = 0.55;
      ctx.strokeStyle = '#9fe8ff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(x, e.y + 2, e.radius * 1.15, e.radius * 0.32, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
    A.drawCharacter(ctx, e.art || e.type, x, e.y, {
      action: e.animAction, time: e.animTime, facing: e.facing, scale: e.scale || 1, clock: G.clock,
      phase2: e.def.bossClass === 'colossus' && e.phase === 2, flash: e.flash, alpha: deadAlpha,
    });
    if (e.def.bossClass === 'colossus' && e.phase === 2 && !isDead) {
      // 狂暴光环
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(x, e.y - e.height * 0.55, 30, x, e.y - e.height * 0.55, e.height * 0.78);
      g.addColorStop(0, 'rgba(255,90,40,.0)'); g.addColorStop(0.72, 'rgba(255,90,40,.10)'); g.addColorStop(1, 'rgba(255,70,30,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, e.y - e.height * 0.55, e.height * 0.78, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }
  function drawEnemyOverlays(camX) {
    for (const e of G.enemies) {
      if (e.state === 'dead' || e.state === 'spawn') continue;
      const x = e.x - camX;
      if (!e.isBoss) {
        // 小血条
        const w = e.type === 'spitter' ? 46 : e.type === 'shambler' ? 40 : 34;
        const by = e.y - e.height - 13;
        if (e.hp < e.maxHp || e.state === 'windup' || e.state === 'strike') {
          rr(ctx, x - w / 2, by, w, 5, 2.5, 'rgba(5,9,12,.85)', 'rgba(0,0,0,.8)', 1);
          const pct = clamp(e.hp / e.maxHp, 0, 1);
          rr(ctx, x - w / 2 + 1, by + 1, (w - 2) * pct, 3, 1.5, pct > 0.5 ? '#ff7a4a' : '#ff4747', null);
        }
        if (e.slowTimer > 0) {
          ctx.fillStyle = '#9fe8ff'; ctx.beginPath(); ctx.arc(x + w / 2 + 5, by + 2.5, 2.6, 0, Math.PI * 2); ctx.fill();
        }
        // 起手警告
        if (e.state === 'windup') {
          const isSpit = e.type === 'spitter';
          const col = isSpit ? '#b9f36a' : '#ff6b4a';
          const y = e.y - e.height - 32 - Math.abs(Math.sin(G.clock * 14)) * 4;
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(Math.PI / 4);
          rr(ctx, -10, -10, 20, 20, 3, 'rgba(8,12,14,.88)', col, 2.4);
          ctx.rotate(-Math.PI / 4);
          ctx.fillStyle = col; ctx.font = '900 16px "Arial Black",Impact,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText('!', 0, 1);
          ctx.restore();
        }
      } else {
        // Boss 头顶状态
        const topY = e.y - e.height - 26;
        let warn = '';
        if (e.state === 'chargeWindup') warn = '冲锋预警';
        else if (e.state === 'cleaveWindup') warn = '横扫预警';
        else if (e.state === 'slamWindup') warn = '震地预警';
        else if (e.state === 'barrageWindup') warn = '酸液弹幕';
        else if (e.state === 'rain') warn = '腐蚀酸雨';
        else if (e.state === 'roar') warn = '狂暴咆哮';
        else if (e.state === 'stun') warn = '眩晕 · 破绽';
        if (warn) {
          ctx.save();
          const col = e.state === 'stun' ? '#ffd166' : '#ff8a5a';
          ctx.font = '900 15px "PingFang SC","Microsoft YaHei",sans-serif';
          const tw = ctx.measureText(warn).width + 22;
          const yy = topY + Math.sin(G.clock * 8) * 3;
          rr(ctx, x - tw / 2, yy - 15, tw, 28, 8, 'rgba(8,10,14,.86)', col, 1.8);
          ctx.fillStyle = col; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(warn, x, yy);
          if (e.state === 'stun') {
            // 眩晕星星
            for (let i = 0; i < 3; i++) {
              const a = G.clock * 4 + i * 2.1;
              const sx = x + Math.cos(a) * 32, sy = yy - 20 + Math.sin(a) * 7;
              ctx.fillStyle = '#ffe28a';
              ctx.beginPath();
              for (let k = 0; k < 8; k++) {
                const rr2 = k % 2 === 0 ? 5 : 2.2, ang = k * Math.PI / 4;
                if (k === 0) ctx.moveTo(sx + Math.cos(ang) * rr2, sy + Math.sin(ang) * rr2);
                else ctx.lineTo(sx + Math.cos(ang) * rr2, sy + Math.sin(ang) * rr2);
              }
              ctx.closePath(); ctx.fill();
            }
          }
          ctx.restore();
        }
      }
    }
  }
  function drawPlayerEntity(camX) {
    const p = G.player; if (!p) return;
    const x = p.x - camX;
    drawShadow(x, p.y + 2, 19, 5.5, 0.38);
    // 冲刺残影
    const gunType = p.stats ? p.stats.gunType : 'pistol';
    const gunRarity = p.equipment.weapon ? p.equipment.weapon.rarity : 'blue';
    for (const a of G.afterimages) {
      const al = clamp(a.life / a.maxLife, 0, 1) * 0.28;
      A.drawCharacter(ctx, 'player', a.x - camX, a.y, { action: 'dash', time: a.animTime, facing: a.facing, aimAngle: a.aimAngle, scale: 1, clock: G.clock, flash: 0, alpha: al, gunType: gunType, gunRarity: gunRarity });
    }
    let alpha = 1;
    if (p.alive && p.invuln > 0 && p.dashTimer <= 0) alpha = 0.62 + 0.38 * Math.abs(Math.sin(G.clock * 26));
    A.drawCharacter(ctx, 'player', x, p.y, {
      action: p.action, time: p.animTime, facing: p.facing, aimAngle: p.aimAngle, kick: p.kick,
      scale: 1, clock: G.clock, flash: p.flash, alpha: alpha, gunType: gunType, gunRarity: gunRarity,
    });
    if (p.alive && p.invuln > 0 && p.dashTimer <= 0) {
      ctx.save();
      ctx.globalAlpha = 0.25 + 0.15 * Math.sin(G.clock * 16);
      ctx.strokeStyle = '#8fefff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(x, p.y - 28, 24, 38, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
  }
  function drawBullets(camX) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const b of G.bullets) {
      const x = b.x - camX, y = b.y;
      const tr = b.trail || 0.024;
      const tx = x - b.vx * tr, ty = y - b.vy * tr;
      const color = b.explosive > 0 ? '#ffb066' : b.frost > 0 ? '#9fe8ff' : (b.tint || '#8fefff');
      ctx.strokeStyle = hexAlpha(color, 0.55); ctx.lineWidth = 6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(x, y); ctx.stroke();
      ctx.strokeStyle = '#f4fdff'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(tx + (x - tx) * 0.35, ty + (y - ty) * 0.35); ctx.lineTo(x, y); ctx.stroke();
      ctx.fillStyle = hexAlpha(color, 0.55);
      ctx.beginPath(); ctx.arc(x, y, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(x, y, 2.6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  function drawEnemyProjectiles(camX) {
    for (const b of G.enemyBullets) {
      const x = b.x - camX, y = b.y;
      if (b.type === 'acid') {
        const big = b.r > 10;
        const col = big ? '#ffb04a' : '#a3f07a';
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        glow(ctx, x, y, b.r * 2.8, big ? 'rgba(255,140,60,.35)' : 'rgba(150,240,80,.32)');
        ctx.restore();
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.arc(x, y, b.r, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#1c3318'; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,.6)';
        ctx.beginPath(); ctx.arc(x - b.r * 0.3, y - b.r * 0.35, b.r * 0.32, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = hexAlpha(col, 0.45);
        ctx.beginPath(); ctx.arc(x - b.vx * 0.035, y - b.vy * 0.035, b.r * 0.7, 0, Math.PI * 2); ctx.fill();
      } else if (b.type === 'shock') {
        const x2 = x, y2 = FLOOR;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createLinearGradient(x2 - 30, 0, x2 + 30, 0);
        g.addColorStop(0, 'rgba(255,110,50,0)'); g.addColorStop(0.5, 'rgba(255,170,90,.55)'); g.addColorStop(1, 'rgba(255,110,50,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.ellipse(x2, y2, 34, 46, 0, Math.PI, Math.PI * 2); ctx.fill();
        ctx.restore();
        ctx.strokeStyle = b.color || '#ffb066'; ctx.lineWidth = 5; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x2 - 18, y2); ctx.quadraticCurveTo(x2, y2 - 56, x2 + 18, y2); ctx.stroke();
        ctx.strokeStyle = '#fff3d6'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(x2 - 12, y2); ctx.quadraticCurveTo(x2, y2 - 40, x2 + 12, y2); ctx.stroke();
        // 地面碎屑
        for (let i = 0; i < 2; i++) {
          const px = x2 - b.vx * 0.02 * (i + 1);
          ctx.fillStyle = `rgba(255,180,110,${0.5 - i * 0.18})`;
          ctx.beginPath(); ctx.arc(px, y2 - 4 - i * 8, 5 - i * 1.5, 0, Math.PI * 2); ctx.fill();
        }
      }
    }
  }
  function drawEffects(camX) {
    for (const e of G.effects) {
      const k = 1 - clamp(e.life / e.maxLife, 0, 1);
      const alpha = 1 - k;
      if (e.type === 'ring') {
        const rad = lerp(e.r0, e.r1, easeOut(k));
        ctx.save();
        ctx.globalAlpha = alpha * 0.95;
        ctx.strokeStyle = e.color || '#ffb066';
        ctx.lineWidth = Math.max(1, (e.width || 4) * (1 - k * 0.55));
        ctx.beginPath();
        if (e.flat) ctx.ellipse(e.x - camX, e.y, rad, rad * 0.3, 0, 0, Math.PI * 2);
        else ctx.arc(e.x - camX, e.y, rad, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (e.type === 'explosion') {
        const x = e.x - camX, rad = e.r * (0.45 + 0.65 * easeOut(k));
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = alpha;
        const g = ctx.createRadialGradient(x, e.y, 0, x, e.y, rad);
        g.addColorStop(0, 'rgba(255,245,200,.9)'); g.addColorStop(0.35, 'rgba(255,150,70,.7)'); g.addColorStop(1, 'rgba(255,80,30,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, e.y, rad, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      } else if (e.type === 'muzzle') {
        const x = e.x - camX, y = e.y;
        const len = 32 * (e.size || 1), col = e.color || '#ffe6a8';
        ctx.save();
        ctx.translate(x, y); ctx.rotate(e.angle);
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = alpha;
        const g = ctx.createLinearGradient(0, 0, len, 0);
        g.addColorStop(0, col); g.addColorStop(1, hexAlpha(col, 0));
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.moveTo(0, -5 * (e.size || 1)); ctx.lineTo(len, -11 * (e.size || 1)); ctx.lineTo(len * 0.65, 0); ctx.lineTo(len, 11 * (e.size || 1)); ctx.lineTo(0, 5 * (e.size || 1)); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(3, 0, 5 * (e.size || 1), 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      } else if (e.type === 'slash') {
        const x = e.x - camX;
        ctx.save();
        ctx.translate(x, e.y); ctx.scale(e.dir || 1, 1);
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = alpha * 0.9;
        const r = e.range * (0.78 + 0.22 * easeOut(k));
        ctx.strokeStyle = e.color || '#ffd0a0'; ctx.lineWidth = 18 * (1 - k * 0.5); ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(0, 0, r, -1.0 + k * 0.25, 0.55 + k * 0.2); ctx.stroke();
        ctx.strokeStyle = '#fff5e0'; ctx.lineWidth = 5 * (1 - k * 0.5);
        ctx.beginPath(); ctx.arc(0, 0, r, -0.95 + k * 0.25, 0.5 + k * 0.2); ctx.stroke();
        ctx.restore();
      } else if (e.type === 'lightning') {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = alpha;
        ctx.lineJoin = 'round'; ctx.lineCap = 'round';
        const pts = e.points;
        for (const pass of [[12, 'rgba(140,220,255,.35)'], [5, 'rgba(190,240,255,.9)'], [2, '#ffffff']]) {
          ctx.strokeStyle = pass[1]; ctx.lineWidth = pass[0];
          ctx.beginPath(); ctx.moveTo(pts[0].x - camX, pts[0].y);
          for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x - camX, pts[i].y);
          ctx.stroke();
        }
        ctx.restore();
      } else if (e.type === 'geyser') {
        const x = e.x - camX;
        const h = 400 * easeOut(Math.min(1, k * 1.6));
        const w = e.r * 0.85 * (1 - k * 0.35);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = alpha * 0.95;
        const g = ctx.createLinearGradient(0, FLOOR, 0, FLOOR - h);
        g.addColorStop(0, 'rgba(220,255,150,.9)'); g.addColorStop(0.35, 'rgba(150,240,80,.65)'); g.addColorStop(1, 'rgba(150,240,80,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.moveTo(x - w, FLOOR + 2); ctx.quadraticCurveTo(x - w * 0.55, FLOOR - h * 0.55, x - w * 0.18, FLOOR - h);
        ctx.lineTo(x + w * 0.18, FLOOR - h); ctx.quadraticCurveTo(x + w * 0.55, FLOOR - h * 0.55, x + w, FLOOR + 2); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,230,.75)';
        ctx.beginPath(); ctx.ellipse(x, FLOOR - h * 0.3, w * 0.28, h * 0.3, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        // 溅射液滴
        for (let i = 0; i < 4; i++) {
          const a = -Math.PI / 2 + (i - 1.5) * 0.36;
          const dist = 40 + k * 90;
          ctx.fillStyle = `rgba(190,255,110,${alpha * 0.8})`;
          ctx.beginPath(); ctx.arc(x + Math.cos(a) * dist, FLOOR - 60 - Math.sin(-a) * dist * 0.9, 4.5, 0, Math.PI * 2); ctx.fill();
        }
      }
    }
  }
  function drawParticles(camX) {
    for (const pt of G.particles) {
      const a = clamp(pt.life / pt.maxLife, 0, 1) * pt.alpha;
      const x = pt.x - camX, y = pt.y;
      ctx.save();
      ctx.globalAlpha = a;
      if (pt.shape === 'smoke') {
        ctx.fillStyle = pt.color;
        ctx.beginPath(); ctx.arc(x, y, pt.size * (1.6 - a * 0.6), 0, Math.PI * 2); ctx.fill();
      } else if (pt.shape === 'flash') {
        ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createRadialGradient(x, y, 0, x, y, pt.size);
        g.addColorStop(0, pt.color); g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, pt.size, 0, Math.PI * 2); ctx.fill();
      } else if (pt.shape === 'spark') {
        ctx.strokeStyle = pt.color; ctx.lineWidth = pt.size; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - pt.vx * 0.028, y - pt.vy * 0.028); ctx.stroke();
      } else if (pt.shape === 'square' || pt.shape === 'rect') {
        ctx.translate(x, y); ctx.rotate(pt.rot);
        ctx.fillStyle = pt.color;
        ctx.fillRect(-pt.size / 2, -pt.size / 2, pt.shape === 'rect' ? pt.size * 0.6 : pt.size, pt.size);
      } else {
        ctx.fillStyle = pt.color;
        ctx.beginPath(); ctx.arc(x, y, pt.size, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
  }
  function drawFloaters(camX) {
    ctx.save();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const f of G.floaters) {
      const a = clamp(f.life / (f.maxLife * 0.45), 0, 1);
      const x = f.x - camX, y = f.y;
      const size = f.size * (f.crit ? 1 + 0.1 * Math.sin((1 - f.life / f.maxLife) * Math.PI) : 1);
      ctx.globalAlpha = a;
      ctx.font = `900 ${size}px "PingFang SC","Microsoft YaHei",sans-serif`;
      ctx.lineWidth = Math.max(3, size * 0.22); ctx.strokeStyle = 'rgba(4,8,12,.9)'; ctx.lineJoin = 'round';
      ctx.strokeText(f.text, x, y);
      ctx.fillStyle = f.color; ctx.fillText(f.text, x, y);
    }
    ctx.restore();
  }

  /* ================================================================== */
  /* 渲染主循环                                                           */
  /* ================================================================== */
  function render() {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (G.mode === 'title') {
      drawTitleScene();
      return;
    }
    const camX = G.cameraX + G.shakeX;
    // 背景：绘制相机附近可能可见的房间
    const first = clamp(Math.floor(camX / W), 0, C.ROOMS.length - 1);
    for (let i = first; i <= Math.min(C.ROOMS.length - 1, first + 1); i++) {
      const bx = i * W - camX;
      if (bx > W + 40 || bx < -W - 40) continue;
      const bg = S.getBackground(i);
      if (bg) ctx.drawImage(bg, bx, 0, W, H);
      S.drawAmbient(ctx, C.ROOMS[i], bx, G.clock + i * 2.7);
      S.drawPlatforms(ctx, C.ROOMS[i], i * W, camX, G.clock);
    }
    // 地面酸池 / 酸雨预警 / 敌方地面预警
    drawAcidPools(camX);
    drawHazardsGround(camX);
    drawEnemyTelegraphsGround(camX);
    // 传送门与补给箱（角色后方）
    drawPortalAndCache(camX);
    // 拾取光柱
    drawPickupBeams(camX);
    // 角色：死亡敌人 → 存活敌人（按 y 排序）→ 玩家
    const dead = [], alive = [];
    for (const e of G.enemies) (e.state === 'dead' ? dead : alive).push(e);
    dead.sort((a, b) => a.y - b.y);
    alive.sort((a, b) => a.y - b.y);
    for (const e of dead) drawEnemyEntity(e, camX);
    for (const e of alive) drawEnemyEntity(e, camX);
    if (G.player) drawPlayerEntity(camX);
    // 拾取物图标 / 敌方弹幕 / 子弹 / 特效 / 粒子 / 飘字
    drawPickupIcons(camX);
    drawEnemyProjectiles(camX);
    drawBullets(camX);
    drawEffects(camX);
    drawParticles(camX);
    drawEnemyOverlays(camX);
    drawFloaters(camX);
    // 前景暗角与低血量红边
    S.drawForeground(ctx, currentRoom(), G.clock);
    if (G.player && G.player.alive && G.player.hp / G.player.maxHp < 0.3) {
      const pulse = 0.5 + 0.5 * Math.sin(G.clock * 5);
      const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.34, W / 2, H / 2, H * 0.82);
      g.addColorStop(0, 'rgba(255,30,30,0)');
      g.addColorStop(1, `rgba(255,30,30,${0.16 + 0.12 * pulse})`);
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    }
    // 屏幕闪白/闪红
    if (G.flash > 0.01) {
      ctx.fillStyle = `rgba(${G.flashColor},${Math.min(0.6, G.flash * 0.6)})`;
      ctx.fillRect(0, 0, W, H);
    }
  }

  /* ================================================================== */
  /* 更新循环                                                             */
  /* ================================================================== */
  function updateCameraAndFx(dt) {
    const target = G.roomIndex * W;
    G.cameraX += (target - G.cameraX) * Math.min(1, dt * 6);
    if (Math.abs(target - G.cameraX) < 0.4) G.cameraX = target;
    G.shake = Math.max(0, G.shake - dt * 44);
    if (G.shake < 0.04) G.shake = 0;
    G.shakeX = (Math.random() * 2 - 1) * G.shake;
    G.shakeY = (Math.random() * 2 - 1) * G.shake * 0.65;
    G.flash = Math.max(0, G.flash - dt * 2.3);
    if (G.portalHintCd > 0) G.portalHintCd -= dt;
    if (G.cache) {
      if (G.cache.spawnTimer > 0) G.cache.spawnTimer -= dt;
      if (G.cache.openAnim > 0) G.cache.openAnim -= dt;
    }
    if (G.portal && G.portal.spawnTimer > 0) G.portal.spawnTimer -= dt;
    const p = G.player;
    if (p) G.hpGhost = Math.max(p.hp, G.hpGhost + (p.hp - G.hpGhost) * Math.min(1, dt * 2.6));
    if (G.boss) G.bossGhost = Math.max(G.boss.hp, G.bossGhost + (G.boss.hp - G.bossGhost) * Math.min(1, dt * 2.2));
  }
  function updateParticles(dt) {
    for (let i = G.particles.length - 1; i >= 0; i--) {
      const pt = G.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) { G.particles.splice(i, 1); continue; }
      pt.x += pt.vx * dt; pt.y += pt.vy * dt;
      pt.vy += pt.gravity * dt;
      if (pt.drag) { const d = Math.pow(1 - pt.drag, dt * 60); pt.vx *= d; pt.vy *= d; }
      if (pt.rotV) pt.rot += pt.rotV * dt;
    }
    for (let i = G.afterimages.length - 1; i >= 0; i--) {
      G.afterimages[i].life -= dt;
      if (G.afterimages[i].life <= 0) G.afterimages.splice(i, 1);
    }
  }
  function updateEffects(dt) {
    for (let i = G.effects.length - 1; i >= 0; i--) {
      G.effects[i].life -= dt;
      if (G.effects[i].life <= 0) G.effects.splice(i, 1);
    }
  }
  function updateFloaters(dt) {
    for (let i = G.floaters.length - 1; i >= 0; i--) {
      const f = G.floaters[i];
      f.life -= dt; f.y -= f.vy * dt;
      if (f.life <= 0) G.floaters.splice(i, 1);
    }
  }
  function updatePlaying(dt) {
    if (G.overlay || G.transition) return;
    G.runTime += dt;
    G.hintTimer += dt;
    if (G.hintTimer > 11 && el.hint) el.hint.classList.add('fade');
    if (G.hitStop > 0) { G.hitStop -= dt; updateHud(false); return; }
    updateCameraAndFx(dt);
    const p = G.player;
    if (!p) return;
    // 大 Boss 击杀后的胜利结算等待
    if (G.victoryTimer > 0) {
      G.victoryTimer -= dt;
      if (G.victoryTimer <= 0) {
        if (p.alive) { collectAllPickups(); updateHud(true); showVictory(); } else showGameOver();
        return;
      }
    }
    if (G.deathTimer > 0) {
      G.deathTimer -= dt;
      if (G.deathTimer <= 0) { showGameOver(); return; }
    }
    updatePlayer(dt);
    updateWaves(dt);
    updateEnemies(dt);
    updateBullets(dt);
    updateEnemyBullets(dt);
    updateHazards(dt);
    updateAcidPools(dt);
    updatePickups(dt);
    updateEffects(dt);
    updateParticles(dt);
    updateFloaters(dt);
    updateCachePortal(dt);
    updateHud(false);
  }

  let _lastTs = 0;
  function frame(ts) {
    const dt = Math.min(0.045, _lastTs ? (ts - _lastTs) / 1000 : 0.016);
    _lastTs = ts;
    G.clock += dt;
    if (G.mode === 'title') {
      G.titleTime += dt;
    } else if (G.mode === 'playing') {
      updatePlaying(dt);
    }
    render();
    requestAnimationFrame(frame);
  }

  /* ================================================================== */
  /* 输入与事件绑定                                                       */
  /* ================================================================== */
  const KEYMAP = {
    KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
    KeyS: 'down', ArrowDown: 'down', KeyW: 'jump', ArrowUp: 'jump', Space: 'jump',
  };
  function onKeyDown(e) {
    const code = e.code;
    // 输入框不拦截（当前没有输入框，保持通用）
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (code === 'Digit1' || code === 'Digit2' || code === 'Digit3') {
      if (G.overlay === 'buff') { e.preventDefault(); chooseBuff(Number(code.slice(5)) - 1); return; }
    }
    if (code === 'KeyM') { e.preventDefault(); toggleMute(); return; }
    if (code === 'KeyI' || code === 'Tab') {
      if (G.mode === 'playing' && G.overlay !== 'buff' && G.overlay !== 'codex' && G.overlay !== 'pause') {
        e.preventDefault();
        if (G.overlay === 'inventory') closeOverlay(); else if (!G.overlay) openInventory();
      }
      return;
    }
    if (code === 'Escape' || code === 'KeyP') {
      if (G.overlay === 'codex') { e.preventDefault(); closeCodex(); return; }
      if (G.overlay === 'inventory' || G.overlay === 'pause') { e.preventDefault(); closeOverlay(); return; }
      if (G.overlay === 'buff') return;
      if (G.mode === 'playing') { e.preventDefault(); openPause(); return; }
    }
    if (code === 'Enter') {
      if (G.mode === 'title') { e.preventDefault(); startRun(); return; }
      if (G.mode === 'gameover' || G.mode === 'victory') { e.preventDefault(); startRun(); return; }
    }
    const action = KEYMAP[code];
    if (!action) return;
    if (G.mode === 'playing' && !G.overlay && !G.transition) {
      e.preventDefault();
      if (action === 'jump') {
        if (!e.repeat) G.input.jumpPressed = true;
        G.input.jump = true;
      } else {
        G.input[action] = true;
      }
    }
  }
  function onKeyUp(e) {
    const action = KEYMAP[e.code];
    if (!action) return;
    if (action === 'jump') G.input.jump = false;
    else G.input[action] = false;
  }
  function toggleMute() {
    Audio.resume();
    const m = Audio.toggleMuted();
    updateSoundLabels();
    if (!m) sfx('click', 0.02);
  }
  function updateSoundLabels() {
    const label = Audio.muted ? '静' : '♪';
    if (el.btnSound) el.btnSound.textContent = label;
    if (el.btnTitleSound) el.btnTitleSound.textContent = '音效：' + (Audio.muted ? '关' : '开');
  }
  function updateRotateHint() {
    if (!el.rotateHint) return;
    const narrowPortrait = window.innerHeight > window.innerWidth && window.innerWidth <= 900;
    el.rotateHint.classList.toggle('show', narrowPortrait && !document.body.classList.contains('force-landscape'));
  }
  async function forceLandscape() {
    document.body.classList.add('force-landscape');
    updateRotateHint();
    Audio.resume();
    try {
      if (document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen();
    } catch (e) { /* 嵌入预览或桌面浏览器可能不允许全屏，忽略即可 */ }
    try {
      if (screen.orientation && screen.orientation.lock) await screen.orientation.lock('landscape');
    } catch (e) { /* 不支持方向锁定时，下方用 CSS 虚拟旋转兜底 */ }
    const coarse = (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) || (navigator.maxTouchPoints > 0);
    const stillPortrait = window.innerHeight > window.innerWidth;
    document.body.classList.toggle('virtual-landscape', !!(coarse && stillPortrait));
    if (el.btnForceLandscapeTop) el.btnForceLandscapeTop.textContent = '⛶ 已横屏';
    if (G.mode === 'playing') toast({ tier: 'cyan', glyph: '横', title: '已切换为横屏模式', sub: '已隐藏竖屏提示；支持的设备将自动全屏并锁定方向' });
    sfx('click', 0.02);
  }
  function playAnyway() {
    document.body.classList.add('force-landscape');
    document.body.classList.remove('virtual-landscape');
    updateRotateHint();
    sfx('click', 0.02);
  }
  function bindTouch() {
    const nodes = document.querySelectorAll('[data-touch]');
    nodes.forEach((node) => {
      const act = node.getAttribute('data-touch');
      const down = (e) => {
        e.preventDefault();
        document.body.classList.add('is-touch');
        if (G.mode !== 'playing' || G.overlay || G.transition) return;
        if (act === 'jump') { G.input.jump = true; G.input.jumpPressed = true; }
        else if (act === 'dash') { G.input.dashPressed = true; }
        else G.input[act] = true;
      };
      const up = (e) => {
        e.preventDefault();
        if (act === 'jump') G.input.jump = false;
        else if (act !== 'dash') G.input[act] = false;
      };
      node.addEventListener('pointerdown', down);
      node.addEventListener('pointerup', up);
      node.addEventListener('pointercancel', up);
      node.addEventListener('pointerleave', up);
    });
    window.addEventListener('touchstart', () => { document.body.classList.add('is-touch'); }, { passive: true, once: true });
    if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) document.body.classList.add('is-touch');
  }
  function bindUi() {
    $('btnStart').addEventListener('click', () => startRun());
    $('btnHow').addEventListener('click', () => {
      Audio.resume();
      el.briefCard.classList.remove('pulse');
      void el.briefCard.offsetWidth;
      el.briefCard.classList.add('pulse');
      sfx('click', 0.02);
    });
    $('btnTitleCodex').addEventListener('click', () => openCodex('title'));
    $('btnTitleArt').addEventListener('click', () => window.open('art-preview.html', '_blank'));
    $('btnTitleSound').addEventListener('click', toggleMute);
    $('btnForceLandscape').addEventListener('click', forceLandscape);
    $('btnPlayAnyway').addEventListener('click', playAnyway);
    $('btnForceLandscapeTop').addEventListener('click', forceLandscape);

    $('btnBag').addEventListener('click', openInventory);
    $('btnPause').addEventListener('click', openPause);
    $('btnSound').addEventListener('click', toggleMute);
    el.equipStrip.addEventListener('click', openInventory);

    $('btnResume').addEventListener('click', closeOverlay);
    $('btnRestartPause').addEventListener('click', startRun);
    $('btnQuit').addEventListener('click', goTitle);

    $('btnInvClose').addEventListener('click', closeOverlay);
    $('btnInvCodex').addEventListener('click', () => openCodex('inventory'));
    $('btnCodexClose').addEventListener('click', closeCodex);
    el.invEquipped.addEventListener('click', (e) => {
      const card = e.target.closest('.eq-card[data-select]');
      if (!card) return;
      G.selectedItemId = card.getAttribute('data-select');
      renderInventory();
    });
    el.invBag.addEventListener('click', (e) => {
      const cell = e.target.closest('.bag-cell[data-item]');
      if (!cell) return;
      G.selectedItemId = cell.getAttribute('data-item');
      renderInventory();
    });
    el.invDetail.addEventListener('click', (e) => {
      const btn = e.target.closest('#btnEquipItem');
      if (!btn) return;
      equipFromBag(btn.getAttribute('data-equip'));
    });
    el.buffCards.addEventListener('click', (e) => {
      const card = e.target.closest('.buff-card[data-index]');
      if (!card) return;
      chooseBuff(Number(card.getAttribute('data-index')));
    });
    $('btnRetry').addEventListener('click', startRun);
    $('btnGoTitle').addEventListener('click', goTitle);
    $('btnAgain').addEventListener('click', startRun);
    $('btnVicTitle').addEventListener('click', goTitle);

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', () => {
      clearInput();
      if (G.mode === 'playing' && !G.overlay && G.player && G.player.alive) openPause();
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && G.mode === 'playing' && !G.overlay && G.player && G.player.alive) openPause();
    });
    window.addEventListener('pointerdown', () => { Audio.resume(); }, { passive: true });
    window.addEventListener('resize', updateRotateHint);
    window.addEventListener('orientationchange', () => {
      setTimeout(() => {
        if (window.innerWidth > window.innerHeight) document.body.classList.remove('virtual-landscape');
        updateRotateHint();
      }, 260);
    });
    document.addEventListener('fullscreenchange', updateRotateHint);
    bindTouch();
  }

  /* ================================================================== */
  /* 初始化                                                               */
  /* ================================================================== */
  function cacheEls() {
    el = {
      hud: $('hud'), hpFill: $('hpFill'), hpLag: $('hpLag'), hpText: $('hpText'), hpBar: document.querySelector('.hpbar'),
      dashFill: $('dashFill'), dashWrap: document.querySelector('.dash-wrap'), armorChip: $('armorChip'), dpsChip: $('dpsChip'),
      hudRoomTag: $('hudRoomTag'), roomName: $('roomName'), waveText: $('waveText'), roomTrack: $('roomTrack'),
      bossBar: $('bossBar'), bossTag: $('bossTag'), bossName: $('bossName'), bossPhase: $('bossPhase'), bossSub: $('bossSub'), bossFill: $('bossFill'), bossLag: $('bossLag'),
      equipStrip: $('equipStrip'), buffDock: $('buffDock'), toasts: $('toasts'), hint: $('hintBar'),
      banner: $('bigBanner'), bbCode: $('bbCode'), bbTitle: $('bbTitle'), bbSub: $('bbSub'),
      start: $('startScreen'), pause: $('pauseScreen'), inventory: $('inventoryScreen'), buff: $('buffScreen'), codex: $('codexScreen'),
      gameover: $('gameoverScreen'), victory: $('victoryScreen'), fade: $('fadeOverlay'),
      pauseScreen: $('pauseScreen'), inventoryScreen: $('inventoryScreen'), buffScreen: $('buffScreen'), codexScreen: $('codexScreen'),
      gameoverScreen: $('gameoverScreen'), victoryScreen: $('victoryScreen'),
      btnSound: $('btnSound'), btnTitleSound: $('btnTitleSound'), briefCard: $('briefCard'),
      rotateHint: $('rotateHint'), btnForceLandscape: $('btnForceLandscape'), btnPlayAnyway: $('btnPlayAnyway'), btnForceLandscapeTop: $('btnForceLandscapeTop'),
      pauseSummary: $('pauseSummary'), invEquipped: $('invEquipped'), invBag: $('invBag'), invBagCount: $('invBagCount'),
      invStats: $('invStats'), invDetail: $('invDetail'), buffCards: $('buffCards'), codexBody: $('codexBody'),
      goSub: $('goSub'), goStats: $('goStats'), vicRating: $('vicRating'), vicStats: $('vicStats'), vicLoot: $('vicLoot'),
    };
  }
  function init() {
    cacheEls();
    canvas = $('gameCanvas');
    DPR = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
    ctx = canvas.getContext('2d');
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    S.buildAll(DPR);
    buildRoomTrack();
    bindUi();
    updateSoundLabels();
    updateRotateHint();
    G.mode = 'title'; G.overlay = null;
    hideAllScreens();
    el.hud.classList.add('hidden');
    el.start.classList.remove('hidden');
    requestAnimationFrame(frame);
  }

  // 暴露给自动化测试与调试（不影响正常游玩）
  ZB.GAME = {
    state: G,
    startRun, goTitle, loadRoom, spawnEnemy, damageEnemy, killEnemy, grantItem, addBuff, equipFromBag,
    openInventory, closeOverlay, openPause, openCodex, closeCodex, chooseBuff, openCache, addBuff,
    showVictory, showGameOver,
    damagePlayer, collectAllPickups, startRoomTransition, render, updatePlaying,
    get currentRoom() { return currentRoom(); },
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

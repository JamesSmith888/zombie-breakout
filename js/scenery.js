/* 尸潮突围：零号疫区 — 场景美术（移动端横屏 1280×720：预渲染背景 + 动态氛围 + 平台） */
(function () {
  'use strict';
  const ZB = (window.ZB = window.ZB || {});
  const C = ZB.CONFIG;
  const W = C.WORLD.W, H = C.WORLD.H, FLOOR = C.WORLD.FLOOR_Y;

  function seeded(seed) {
    let s = seed >>> 0;
    return function () {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }
  const rand = (rng, a, b) => a + (b - a) * rng();

  function fillPoly(ctx, pts, fill) {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
    ctx.fillStyle = fill; ctx.fill();
  }
  function strokePoly(ctx, pts, color, lw) {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
    ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.stroke();
  }
  function rr(ctx, x, y, w, h, r, fill, stroke, lw) {
    r = Math.min(r, w / 2, h / 2);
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
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 2; ctx.stroke(); }
  }
  function glow(ctx, x, y, r, color) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  function hazardStrip(ctx, x, y, w, h, c1, c2, step) {
    ctx.save();
    ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    ctx.fillStyle = c1; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = c2;
    step = step || 18;
    for (let i = -h; i < w + h; i += step) {
      ctx.beginPath();
      ctx.moveTo(x + i, y + h);
      ctx.lineTo(x + i + step / 2, y + h);
      ctx.lineTo(x + i + step / 2 + h, y);
      ctx.lineTo(x + i + h, y);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  function hexToRgba(hex, a) {
    const h = hex.replace('#', '');
    return 'rgba(' + parseInt(h.slice(0, 2), 16) + ',' + parseInt(h.slice(2, 4), 16) + ',' + parseInt(h.slice(4, 6), 16) + ',' + a + ')';
  }
  function crackedFloor(ctx, rng, baseColor, accent) {
    const g = ctx.createLinearGradient(0, FLOOR, 0, H);
    g.addColorStop(0, baseColor);
    g.addColorStop(1, '#05080b');
    ctx.fillStyle = g;
    ctx.fillRect(0, FLOOR, W, H - FLOOR);
    ctx.fillStyle = accent;
    ctx.fillRect(0, FLOOR, W, 2.5);
    ctx.strokeStyle = 'rgba(0,0,0,.55)';
    for (let i = 0; i < 16; i++) {
      let x = rand(rng, 20, W - 20), y = rand(rng, FLOOR + 8, H - 12);
      ctx.lineWidth = rand(rng, 1, 2.2);
      ctx.beginPath(); ctx.moveTo(x, y);
      for (let k = 0; k < 3; k++) {
        x += rand(rng, -24, 24); y += rand(rng, 2, 11);
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    for (let i = 0; i < 46; i++) {
      const x = rand(rng, 0, W), y = rand(rng, FLOOR + 6, H - 6);
      ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.25)';
      ctx.fillRect(x, y, rand(rng, 2, 7), rand(rng, 1.5, 4));
    }
  }
  function skyline(ctx, rng, baseY, color, minH, maxH, litColor, litChance) {
    let x = -20;
    while (x < W + 40) {
      const w = rand(rng, 42, 104);
      const h = rand(rng, minH, maxH);
      const top = baseY - h;
      ctx.fillStyle = color;
      ctx.fillRect(x, top, w, h);
      if (rng() < 0.55) {
        const bw = rand(rng, 12, 34), bh = rand(rng, 8, 26), bx = x + rand(rng, 0, w - bw);
        fillPoly(ctx, [[bx, top], [bx + bw, top], [bx + bw * 0.7, top + bh], [bx + bw * 0.3, top + bh * 0.6]], color);
      }
      const cols = Math.max(1, Math.floor((w - 12) / 15));
      const rows = Math.max(1, Math.floor((h - 18) / 20));
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          if (rng() < litChance) {
            ctx.fillStyle = litColor;
            ctx.globalAlpha = rand(rng, 0.25, 0.8);
            ctx.fillRect(x + 9 + c * 15, top + 12 + r * 20, 6, 8);
            ctx.globalAlpha = 1;
          } else if (rng() < 0.45) {
            ctx.fillStyle = 'rgba(0,0,0,.28)';
            ctx.fillRect(x + 9 + c * 15, top + 12 + r * 20, 6, 8);
          }
        }
      }
      x += w + rand(rng, 3, 16);
    }
  }
  function drawCar(ctx, x, y, s, body, glass, flip) {
    ctx.save(); ctx.translate(x, y); ctx.scale(flip ? -s : s, s);
    rr(ctx, -72, -30, 144, 32, 12, body, '#05080b', 3);
    fillPoly(ctx, [[-44, -30], [-28, -52], [22, -52], [44, -30]], body);
    strokePoly(ctx, [[-44, -30], [-28, -52], [22, -52], [44, -30]], '#05080b', 3);
    fillPoly(ctx, [[-34, -32], [-23, -47], [2, -47], [2, -32]], glass);
    fillPoly(ctx, [[7, -47], [19, -47], [33, -32], [7, -32]], glass);
    for (const wx of [-43, 43]) {
      ctx.beginPath(); ctx.arc(wx, -2, 13, 0, Math.PI * 2); ctx.fillStyle = '#080b0e'; ctx.fill();
      ctx.beginPath(); ctx.arc(wx, -2, 6, 0, Math.PI * 2); ctx.fillStyle = '#39434a'; ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,.10)'; ctx.fillRect(-60, -25, 30, 3);
    ctx.restore();
  }
  function deadTree(ctx, x, baseY, h, color, rng) {
    ctx.strokeStyle = color; ctx.lineCap = 'round';
    function branch(bx, by, ang, len, w, depth) {
      const ex = bx + Math.cos(ang) * len, ey = by + Math.sin(ang) * len;
      ctx.lineWidth = w;
      ctx.beginPath(); ctx.moveTo(bx, by);
      ctx.quadraticCurveTo(bx + Math.cos(ang) * len * 0.5 + rand(rng, -6, 6), by + Math.sin(ang) * len * 0.5, ex, ey);
      ctx.stroke();
      if (depth > 0) {
        branch(ex, ey, ang - rand(rng, 0.3, 0.7), len * 0.66, w * 0.62, depth - 1);
        branch(ex, ey, ang + rand(rng, 0.3, 0.7), len * 0.62, w * 0.62, depth - 1);
      }
    }
    branch(x, baseY, -Math.PI / 2 + rand(rng, -0.1, 0.1), h * 0.45, h * 0.085, 3);
  }
  function carSilhouette(ctx, x, y, s, color, rng) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    rr(ctx, -80, -34, 160, 36, 13, color, '#030507', 3);
    fillPoly(ctx, [[-48, -34], [-30, -58], [22, -58], [48, -34]], color);
    strokePoly(ctx, [[-48, -34], [-30, -58], [22, -58], [48, -34]], '#030507', 3);
    fillPoly(ctx, [[-38, -36], [-25, -53], [0, -53], [0, -36]], 'rgba(120,190,200,.10)');
    fillPoly(ctx, [[6, -53], [20, -53], [36, -36], [6, -36]], 'rgba(120,190,200,.07)');
    ctx.fillStyle = 'rgba(255,255,255,.06)'; ctx.fillRect(-64, -28, 38, 3);
    for (const wx of [-46, 46]) {
      ctx.beginPath(); ctx.arc(wx, -1, 14, 0, Math.PI * 2); ctx.fillStyle = '#040608'; ctx.fill();
      ctx.beginPath(); ctx.arc(wx, -1, 6, 0, Math.PI * 2); ctx.fillStyle = '#2a353a'; ctx.fill();
    }
    if (rng() < 0.8) fillPoly(ctx, [[8, -51], [16, -44], [12, -39], [5, -46]], '#05090c');
    ctx.restore();
  }

  /* ================================================================== */
  /* 房间 0：废弃地铁口                                                    */
  /* ================================================================== */
  function bgMetro(ctx) {
    const rng = seeded(101);
    const sky = ctx.createLinearGradient(0, 0, 0, FLOOR);
    sky.addColorStop(0, '#160b14');
    sky.addColorStop(0.4, '#45151a');
    sky.addColorStop(0.72, '#9b341d');
    sky.addColorStop(1, '#d96a2f');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, FLOOR);
    glow(ctx, 930, 240, 330, 'rgba(255,120,50,.38)');
    const sun = ctx.createRadialGradient(930, 240, 10, 930, 240, 112);
    sun.addColorStop(0, '#ffd27a'); sun.addColorStop(0.55, '#ff7a3c'); sun.addColorStop(1, '#c3321f');
    ctx.fillStyle = sun; ctx.beginPath(); ctx.arc(930, 240, 108, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < 12; i++) {
      const y = rand(rng, 90, 420), w = rand(rng, 180, 520), h = rand(rng, 10, 28), x = rand(rng, -100, W);
      ctx.fillStyle = i % 2 ? 'rgba(20,8,14,.35)' : 'rgba(255,130,70,.10)';
      ctx.beginPath(); ctx.ellipse(x, y, w, h, 0, 0, Math.PI * 2); ctx.fill();
    }
    skyline(ctx, rng, 500, '#33161a', 50, 150, '#ff9b52', 0.10);
    ctx.fillStyle = 'rgba(180,70,40,.20)'; ctx.fillRect(0, 430, W, 70);
    skyline(ctx, rng, 600, '#1d1014', 110, 300, '#ffb060', 0.14);
    // 高架桥残骸
    fillPoly(ctx, [[-10, 200], [560, 160], [660, 190], [660, 218], [-10, 258]], '#150d11');
    fillPoly(ctx, [[-10, 248], [660, 208], [660, 232], [-10, 272]], '#0d080b');
    for (let x = 60; x < 600; x += 170) {
      ctx.fillStyle = '#120b0f'; ctx.fillRect(x, 250, 34, 350);
      fillPoly(ctx, [[x - 20, 600], [x + 54, 600], [x + 44, 560], [x - 10, 560]], '#120b0f');
    }
    ctx.strokeStyle = '#2b181a'; ctx.lineWidth = 3;
    for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(650, 192 + i * 7); ctx.lineTo(676 + i * 6, 180 + i * 9); ctx.stroke(); }
    // 地铁口
    ctx.fillStyle = '#120c10'; ctx.fillRect(1006, 420, 250, 180);
    fillPoly(ctx, [[988, 420], [1258, 402], [1258, 436], [988, 450]], '#1e1418');
    fillPoly(ctx, [[1000, 420], [1244, 404], [1244, 416], [1000, 432]], '#3a1d1d');
    fillPoly(ctx, [[1040, 452], [1180, 442], [1180, 600], [1040, 600]], '#070506');
    const ent = ctx.createLinearGradient(0, 450, 0, 600);
    ent.addColorStop(0, 'rgba(255,140,60,.35)'); ent.addColorStop(1, 'rgba(255,90,40,0)');
    ctx.fillStyle = ent; fillPoly(ctx, [[1040, 452], [1180, 442], [1180, 600], [1040, 600]], ent);
    for (let i = 0; i < 4; i++) { ctx.fillStyle = i % 2 ? '#241a1c' : '#1a1315'; ctx.fillRect(1048 + i * 5, 540 + i * 15, 124 - i * 10, 15); }
    rr(ctx, 1044, 372, 150, 40, 5, '#1b1b1f', '#0a0a0c', 3);
    ctx.fillStyle = '#ffb13c'; ctx.font = '900 24px "Arial Black",Impact,sans-serif'; ctx.textBaseline = 'middle';
    ctx.fillText('METRO', 1056, 392);
    ctx.fillStyle = '#f4ede0'; ctx.font = '900 26px "Arial Black",Impact,sans-serif';
    ctx.fillText('4', 1156, 392);
    ctx.fillStyle = '#d9482b'; ctx.beginPath(); ctx.arc(1178, 392, 7, 0, Math.PI * 2); ctx.fill();
    ctx.textBaseline = 'alphabetic';
    deadTree(ctx, 92, 602, 330, '#0e090c', seeded(77));
    deadTree(ctx, 438, 604, 250, '#100a0d', seeded(31));
    drawCar(ctx, 610, 600, 1.05, '#1c1519', '#3a2a2a', false);
    drawCar(ctx, 748, 596, 0.85, '#241a1a', '#4a2f2a', true);
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i % 2 ? '#3c352a' : '#4a4132';
      ctx.beginPath(); ctx.ellipse(210 + i * 31, 588 - (i % 2) * 12, 22, 13, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#17120d'; ctx.lineWidth = 2; ctx.stroke();
    }
    crackedFloor(ctx, rng, '#231a1b', 'rgba(255,150,80,.45)');
    ctx.fillStyle = 'rgba(255,120,60,.08)';
    ctx.beginPath(); ctx.ellipse(930, 660, 330, 42, 0, 0, Math.PI * 2); ctx.fill();
    rr(ctx, 34, 512, 10, 90, 3, '#1a1315');
    fillPoly(ctx, [[20, 486], [96, 486], [110, 500], [96, 514], [20, 514]], '#c9b98a');
    ctx.fillStyle = '#231a15'; ctx.font = '800 15px "PingFang SC","Microsoft YaHei",sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('安全区 2km', 62, 506);
    ctx.textAlign = 'left';
  }

  /* ================================================================== */
  /* 房间 1：地下停车场                                                    */
  /* ================================================================== */
  function bgParking(ctx) {
    const rng = seeded(202);
    const wall = ctx.createLinearGradient(0, 0, 0, FLOOR);
    wall.addColorStop(0, '#07161a'); wall.addColorStop(0.55, '#0e2529'); wall.addColorStop(1, '#132b2e');
    ctx.fillStyle = wall; ctx.fillRect(0, 0, W, FLOOR);
    for (let i = 0; i < 70; i++) {
      ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,.018)' : 'rgba(0,0,0,.12)';
      ctx.fillRect(rand(rng, 0, W), rand(rng, 120, FLOOR), rand(rng, 2, 6), rand(rng, 30, 160));
    }
    ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.fillRect(0, 430, W, 170);
    ctx.strokeStyle = 'rgba(214,170,60,.18)'; ctx.lineWidth = 3;
    for (let x = 40; x < W; x += 160) { ctx.beginPath(); ctx.moveTo(x, 470); ctx.lineTo(x - 26, 600); ctx.stroke(); }
    ctx.fillStyle = '#071013'; ctx.fillRect(0, 0, W, 92);
    ctx.fillStyle = '#0d1c20'; ctx.fillRect(0, 88, W, 14);
    ctx.fillStyle = '#13262b'; ctx.fillRect(0, 102, W, 7);
    for (let x = 40; x < W; x += 210) {
      ctx.fillStyle = '#0a1518'; ctx.fillRect(x, 0, 34, 92);
      ctx.fillStyle = '#1a3035'; ctx.fillRect(x + 4, 0, 5, 92);
    }
    rr(ctx, 0, 112, W, 12, 0, '#16292d');
    rr(ctx, 0, 124, W, 5, 0, '#0a1416');
    for (let x = 90; x < W; x += 260) rr(ctx, x, 108, 16, 20, 2, '#263b40');
    for (let i = 0; i < 5; i++) {
      const x = 120 + i * 250;
      rr(ctx, x, 140, 118, 10, 4, '#1a2a2e', '#060c0e', 2);
      rr(ctx, x + 8, 147, 102, 5, 2, i === 2 ? '#6e7a78' : '#d9f2ec');
    }
    const pillars = [110, 440, 790, 1130];
    for (let i = 0; i < pillars.length; i++) {
      const x = pillars[i];
      const g = ctx.createLinearGradient(x, 0, x + 82, 0);
      g.addColorStop(0, '#1a3237'); g.addColorStop(0.5, '#234147'); g.addColorStop(1, '#0f2024');
      ctx.fillStyle = g; ctx.fillRect(x, 90, 82, 510);
      ctx.fillStyle = '#0a1518'; ctx.fillRect(x - 8, 90, 98, 20);
      ctx.fillStyle = '#0a1518'; ctx.fillRect(x - 6, 566, 94, 34);
      hazardStrip(ctx, x, 500, 82, 42, '#d8a72c', '#1a1710', 24);
      hazardStrip(ctx, x, 548, 82, 20, '#d8a72c', '#1a1710', 24);
      ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(x, 500, 82, 4);
      ctx.fillStyle = 'rgba(230,240,235,.8)'; ctx.font = '900 34px "Arial Black",Impact,sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('B2', x + 41, 230);
      ctx.font = '800 17px "Arial Black",Impact,sans-serif'; ctx.fillStyle = 'rgba(230,240,235,.4)';
      ctx.fillText('0' + (i + 1), x + 41, 258);
      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(x + 82, 110, 14, 490);
    }
    carSilhouette(ctx, 278, 590, 0.96, '#132226', rng);
    carSilhouette(ctx, 616, 592, 1.02, '#1c2522', rng);
    carSilhouette(ctx, 962, 588, 0.94, '#161c22', rng);
    carSilhouette(ctx, 1222, 596, 0.8, '#20221e', rng);
    rr(ctx, 498, 330, 156, 48, 5, '#0c2b20', '#06130f', 3);
    ctx.fillStyle = '#6effb4'; ctx.font = '900 22px "Arial Black",Impact,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('EXIT  →', 576, 354);
    glow(ctx, 576, 354, 100, 'rgba(80,255,170,.16)');
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    rr(ctx, 856, 310, 58, 76, 4, '#5a1d1d', '#0c0808', 3);
    rr(ctx, 864, 320, 42, 24, 2, 'rgba(255,255,255,.14)', null);
    ctx.fillStyle = '#f0e3d3'; ctx.font = '800 12px "PingFang SC",sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('消防', 885, 376); ctx.textAlign = 'left';
    for (const [x, c] of [[368, '#3c2a1d'], [400, '#243b3c']]) {
      rr(ctx, x, 536, 30, 64, 5, c, '#080c0d', 3);
      ctx.fillStyle = 'rgba(255,255,255,.10)'; ctx.fillRect(x + 5, 544, 5, 46);
      ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(x, 556, 30, 3); ctx.fillRect(x, 578, 30, 3);
    }
    crackedFloor(ctx, rng, '#142428', 'rgba(120,220,210,.35)');
    ctx.strokeStyle = 'rgba(214,170,60,.32)'; ctx.lineWidth = 4;
    for (let x = 80; x < W; x += 210) { ctx.beginPath(); ctx.moveTo(x, 606); ctx.lineTo(x - 34, 714); ctx.stroke(); }
    for (const [x, y, rx, ry] of [[260, 650, 90, 14], [700, 678, 130, 16], [1040, 642, 80, 11]]) {
      ctx.fillStyle = 'rgba(90,200,190,.07)';
      ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
    }
  }

  /* ================================================================== */
  /* 房间 2：隔离实验室                                                    */
  /* ================================================================== */
  function drawContainmentTube(ctx, x, top, w, h, seed, tint) {
    const rng = seeded(seed);
    rr(ctx, x - 8, top - 16, w + 16, 22, 4, '#1c323a', '#061014', 3);
    rr(ctx, x - 8, top + h - 8, w + 16, 24, 4, '#1c323a', '#061014', 3);
    const g = ctx.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, 'rgba(20,60,60,.65)');
    g.addColorStop(0.35, 'rgba(90,220,170,.16)');
    g.addColorStop(0.7, 'rgba(30,90,80,.35)');
    g.addColorStop(1, 'rgba(10,30,32,.7)');
    rr(ctx, x, top, w, h, w / 2, g, 'rgba(130,220,200,.32)', 3);
    const liq = ctx.createLinearGradient(0, top + h * 0.35, 0, top + h);
    liq.addColorStop(0, 'rgba(120,255,170,.10)');
    liq.addColorStop(1, tint || 'rgba(80,230,130,.34)');
    ctx.save();
    rr(ctx, x, top, w, h, w / 2, null, null);
    ctx.clip();
    ctx.fillStyle = liq; ctx.fillRect(x, top + h * 0.42, w, h * 0.6);
    ctx.fillStyle = 'rgba(4,16,14,.55)';
    const cx = x + w / 2 + rand(rng, -4, 4);
    ctx.beginPath(); ctx.ellipse(cx, top + h * 0.58, w * 0.26, h * 0.13, 0.08, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(cx - w * 0.16, top + h * 0.62, w * 0.32, h * 0.2);
    ctx.beginPath(); ctx.arc(cx + w * 0.04, top + h * 0.47, w * 0.2, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < 7; i++) {
      const bx = x + rand(rng, 8, w - 8), by = top + rand(rng, h * 0.42, h - 10), br = rand(rng, 1.5, 4);
      ctx.strokeStyle = 'rgba(190,255,220,.4)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(bx, by, br, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
    rr(ctx, x + w * 0.18, top + 18, 5, h - 42, 3, 'rgba(230,255,250,.16)', null);
    ctx.strokeStyle = 'rgba(190,255,230,.25)'; ctx.lineWidth = 1.5;
    for (let i = 1; i < 6; i++) {
      const yy = top + (h * i) / 6;
      ctx.beginPath(); ctx.moveTo(x + w - 12, yy); ctx.lineTo(x + w - 2, yy); ctx.stroke();
    }
  }
  function bgLab(ctx) {
    const rng = seeded(303);
    const wall = ctx.createLinearGradient(0, 0, 0, FLOOR);
    wall.addColorStop(0, '#05131a'); wall.addColorStop(0.5, '#0a222b'); wall.addColorStop(1, '#0d2b33');
    ctx.fillStyle = wall; ctx.fillRect(0, 0, W, FLOOR);
    ctx.strokeStyle = 'rgba(130,200,205,.055)'; ctx.lineWidth = 2;
    for (let x = 0; x < W; x += 80) { ctx.beginPath(); ctx.moveTo(x, 100); ctx.lineTo(x, FLOOR); ctx.stroke(); }
    for (let y = 100; y < FLOOR; y += 80) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    ctx.fillStyle = '#041015'; ctx.fillRect(0, 0, W, 86);
    ctx.fillStyle = '#0d2027'; ctx.fillRect(0, 82, W, 10);
    for (let x = 0; x < W; x += 160) { ctx.fillStyle = '#08181e'; ctx.fillRect(x, 0, 26, 84); }
    for (let i = 0; i < 6; i++) {
      const x = 100 + i * 210, len = rand(rng, 40, 130);
      ctx.strokeStyle = i % 2 ? '#162c33' : '#0e1d22'; ctx.lineWidth = rand(rng, 3, 6); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x, 88); ctx.quadraticCurveTo(x + rand(rng, -20, 20), 88 + len * 0.6, x + rand(rng, -30, 30), 88 + len); ctx.stroke();
    }
    rr(ctx, 318, 128, 648, 292, 10, 'rgba(14,48,54,.75)', '#1c3e46', 8);
    ctx.save();
    rr(ctx, 326, 136, 632, 276, 6, null, null); ctx.clip();
    const glass = ctx.createLinearGradient(0, 136, 0, 412);
    glass.addColorStop(0, 'rgba(18,66,68,.7)'); glass.addColorStop(1, 'rgba(8,26,32,.9)');
    ctx.fillStyle = glass; ctx.fillRect(326, 136, 632, 276);
    for (let i = 0; i < 4; i++) {
      const cx = 400 + i * 145;
      ctx.fillStyle = 'rgba(90,200,150,.10)'; ctx.fillRect(cx - 32, 170, 64, 200);
      ctx.strokeStyle = 'rgba(140,230,200,.16)'; ctx.lineWidth = 2; ctx.strokeRect(cx - 32, 170, 64, 200);
      ctx.fillStyle = 'rgba(2,10,10,.6)';
      ctx.beginPath(); ctx.ellipse(cx, 280, 17, 40, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(cx, 230, 14, 0, Math.PI * 2); ctx.fill();
    }
    fillPoly(ctx, [[350, 136], [470, 136], [380, 412], [326, 412]], 'rgba(180,240,240,.055)');
    fillPoly(ctx, [[520, 136], [560, 136], [470, 412], [430, 412]], 'rgba(180,240,240,.035)');
    ctx.restore();
    for (let x = 336; x < 960; x += 58) {
      ctx.fillStyle = '#284a52';
      ctx.beginPath(); ctx.arc(x, 132, 3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(x, 416, 3, 0, Math.PI * 2); ctx.fill();
    }
    ctx.save();
    ctx.translate(642, 250); ctx.globalAlpha = 0.30;
    ctx.strokeStyle = '#f0c14b'; ctx.fillStyle = '#f0c14b'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.arc(0, 0, 46, 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < 3; i++) {
      const a = -Math.PI / 2 + i * (Math.PI * 2 / 3);
      ctx.beginPath(); ctx.arc(Math.cos(a) * 22, Math.sin(a) * 22, 18, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(Math.cos(a) * 22, Math.sin(a) * 22, 6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
    ctx.fillStyle = 'rgba(210,235,235,.35)'; ctx.font = '900 17px "Arial Black",Impact,sans-serif';
    ctx.fillText('BIOHAZARD · B4', 334, 156);
    drawContainmentTube(ctx, 100, 250, 128, 330, 31, 'rgba(80,230,140,.34)');
    drawContainmentTube(ctx, 1052, 250, 128, 330, 47, 'rgba(110,230,170,.30)');
    rr(ctx, 24, 180, 60, 396, 5, '#0c1e25', '#041014', 3);
    for (let y = 200; y < 540; y += 28) {
      ctx.fillStyle = '#0a171c'; ctx.fillRect(32, y, 44, 18);
      ctx.fillStyle = rng() > 0.4 ? '#5fffc0' : '#ff6a4a'; ctx.globalAlpha = 0.8;
      ctx.fillRect(36, y + 7, 3, 3); ctx.fillRect(42, y + 7, 3, 3); ctx.fillRect(48, y + 7, 3, 3);
      ctx.fillStyle = 'rgba(120,200,200,.14)'; ctx.fillRect(56, y + 6, 14, 3);
      ctx.globalAlpha = 1;
    }
    rr(ctx, 1008, 470, 150, 130, 6, '#0b1c22', '#041014', 3);
    rr(ctx, 1018, 384, 76, 58, 5, '#07171c', '#1c3a42', 4);
    ctx.fillStyle = 'rgba(100,230,210,.55)'; ctx.font = '800 12px monospace';
    ctx.fillText('T-VIRUS', 1024, 400); ctx.fillText('CONTAIN', 1024, 415); ctx.fillText('BROKEN', 1024, 430);
    ctx.fillStyle = '#ff5b4a'; ctx.fillRect(1064, 395, 20, 4);
    rr(ctx, 1110, 392, 50, 50, 4, '#07171c', '#1c3a42', 4);
    ctx.strokeStyle = '#ff6a4a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(1135, 417, 13, 0, Math.PI * 2); ctx.stroke();
    rr(ctx, 300, 462, 150, 34, 3, 'rgba(200,150,40,.14)', 'rgba(240,190,80,.35)', 2);
    ctx.fillStyle = 'rgba(240,205,120,.65)'; ctx.font = '800 14px "PingFang SC","Microsoft YaHei",sans-serif';
    ctx.fillText('⚠ 生物危害四级 · 禁止入内', 310, 484);
    crackedFloor(ctx, rng, '#0f242b', 'rgba(120,230,220,.4)');
    ctx.strokeStyle = 'rgba(150,220,220,.08)'; ctx.lineWidth = 2;
    for (let x = 0; x < W; x += 110) { ctx.beginPath(); ctx.moveTo(x, FLOOR + 2); ctx.lineTo(x - 60, H); ctx.stroke(); }
    for (const y of [630, 668, 706]) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    ctx.fillStyle = 'rgba(100,240,160,.07)';
    ctx.beginPath(); ctx.ellipse(164, 640, 120, 26, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(1116, 640, 120, 26, 0, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < 22; i++) {
      const x = rand(rng, 60, W - 60), y = rand(rng, 606, 700);
      fillPoly(ctx, [[x, y], [x + rand(rng, 4, 10), y - 2], [x + 3, y + rand(rng, 3, 7)]], 'rgba(170,240,230,.16)');
    }
  }

  /* ================================================================== */
  /* 房间 3：变异体巢穴                                                    */
  /* ================================================================== */
  function bgNest(ctx) {
    const rng = seeded(404);
    const wall = ctx.createLinearGradient(0, 0, 0, FLOOR);
    wall.addColorStop(0, '#12080b'); wall.addColorStop(0.5, '#241014'); wall.addColorStop(1, '#3a1718');
    ctx.fillStyle = wall; ctx.fillRect(0, 0, W, FLOOR);
    for (let i = 0; i < 26; i++) {
      const x = rand(rng, 0, W), y = rand(rng, 60, 560), rx = rand(rng, 50, 160), ry = rand(rng, 30, 90);
      ctx.fillStyle = i % 3 === 0 ? 'rgba(90,30,34,.35)' : i % 3 === 1 ? 'rgba(50,18,22,.45)' : 'rgba(120,45,40,.16)';
      ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rand(rng, -0.6, 0.6), 0, Math.PI * 2); ctx.fill();
    }
    for (const side of [0, 1]) {
      const dir = side ? 1 : -1, ox = side ? W + 20 : -20;
      for (let i = 0; i < 5; i++) {
        const w = 70 - i * 8;
        ctx.strokeStyle = '#0b0607'; ctx.lineWidth = w + 8;
        ctx.beginPath();
        ctx.moveTo(ox, 160 + i * 86);
        ctx.quadraticCurveTo(ox - dir * (240 - i * 22), 40 + i * 70, ox - dir * (360 - i * 28), 420 + i * 30);
        ctx.stroke();
        ctx.strokeStyle = i % 2 ? '#5a4b40' : '#473c34'; ctx.lineWidth = w;
        ctx.stroke();
        ctx.strokeStyle = 'rgba(220,200,170,.10)'; ctx.lineWidth = 8; ctx.stroke();
      }
    }
    const cx = 640, cy = 350;
    glow(ctx, cx, cy, 360, 'rgba(255,100,50,.16)');
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const ex = cx + Math.cos(a) * rand(rng, 100, 180), ey = cy + Math.sin(a) * rand(rng, 70, 120);
      ctx.fillStyle = i % 2 ? 'rgba(86,30,34,.75)' : 'rgba(64,24,30,.8)';
      ctx.beginPath(); ctx.ellipse(ex, ey, rand(rng, 65, 110), rand(rng, 40, 70), a, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(20,8,10,.65)'; ctx.lineWidth = 5; ctx.stroke();
    }
    const core = ctx.createRadialGradient(cx, cy, 6, cx, cy, 90);
    core.addColorStop(0, 'rgba(255,150,80,.55)'); core.addColorStop(0.45, 'rgba(170,50,35,.55)'); core.addColorStop(1, 'rgba(40,12,14,0)');
    ctx.fillStyle = core; ctx.beginPath(); ctx.ellipse(cx, cy, 120, 90, 0, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + 0.2;
      ctx.strokeStyle = i % 2 ? 'rgba(150,40,40,.55)' : 'rgba(90,25,30,.65)';
      ctx.lineWidth = rand(rng, 2, 6);
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 40, cy + Math.sin(a) * 28);
      ctx.bezierCurveTo(cx + Math.cos(a + 0.25) * 160, cy + Math.sin(a + 0.25) * 120, cx + Math.cos(a - 0.2) * 290, cy + Math.sin(a - 0.2) * 200, cx + Math.cos(a) * 420, cy + Math.sin(a) * 300);
      ctx.stroke();
    }
    for (let i = 0; i < 9; i++) {
      const x = 120 + i * 132 + rand(rng, -24, 24), len = rand(rng, 40, 130);
      ctx.strokeStyle = '#2a1417'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + rand(rng, -10, 10), len); ctx.stroke();
      const ey = len + rand(rng, 20, 44);
      glow(ctx, x, ey, 48, 'rgba(255,130,60,.12)');
      ctx.fillStyle = i % 3 === 0 ? '#6b3327' : i % 3 === 1 ? '#4e2a2e' : '#5b2d25';
      ctx.beginPath(); ctx.ellipse(x, ey, rand(rng, 16, 26), rand(rng, 22, 36), rand(rng, -0.3, 0.3), 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(15,6,7,.7)'; ctx.lineWidth = 4; ctx.stroke();
      ctx.fillStyle = 'rgba(255,180,110,.28)';
      ctx.beginPath(); ctx.ellipse(x - 5, ey - 6, 5, 8, -0.3, 0, Math.PI * 2); ctx.fill();
    }
    for (const [bx, by, n] of [[180, 592, 7], [1060, 594, 8], [430, 600, 4]]) {
      for (let i = 0; i < n; i++) {
        const x = bx + rand(rng, -60, 60), y = by + rand(rng, -22, 4);
        ctx.save(); ctx.translate(x, y); ctx.rotate(rand(rng, -0.9, 0.9));
        rr(ctx, -22, -4, 44, 8, 4, i % 2 ? '#a79c82' : '#8a806a', '#100b0b', 2.5);
        ctx.beginPath(); ctx.arc(-22, 0, 5, 0, Math.PI * 2); ctx.fillStyle = '#a79c82'; ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(22, 0, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.restore();
      }
    }
    const fg = ctx.createLinearGradient(0, FLOOR, 0, H);
    fg.addColorStop(0, '#2e1518'); fg.addColorStop(1, '#0b0507');
    ctx.fillStyle = fg; ctx.fillRect(0, FLOOR, W, H - FLOOR);
    ctx.fillStyle = 'rgba(255,110,70,.28)'; ctx.fillRect(0, FLOOR, W, 3);
    ctx.strokeStyle = 'rgba(15,10,10,.5)'; ctx.lineWidth = 3;
    for (let x = 0; x < W; x += 42) { ctx.beginPath(); ctx.moveTo(x, FLOOR + 12); ctx.lineTo(x - 26, H); ctx.stroke(); }
    for (const y of [630, 664, 700]) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    for (const [x, y, rx, ry] of [[260, 660, 100, 16], [760, 684, 150, 18], [1150, 650, 80, 13]]) {
      glow(ctx, x, y, rx * 1.5, 'rgba(255,120,50,.16)');
      ctx.fillStyle = 'rgba(255,120,50,.22)';
      ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,200,120,.18)';
      ctx.beginPath(); ctx.ellipse(x - rx * 0.2, y - 3, rx * 0.45, ry * 0.35, 0, 0, Math.PI * 2); ctx.fill();
    }
    for (const side of [0, 1]) {
      const ox = side ? W + 10 : -10, dir = side ? 1 : -1;
      ctx.strokeStyle = 'rgba(50,18,22,.9)'; ctx.lineWidth = 22; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(ox, 560); ctx.quadraticCurveTo(ox - dir * 80, 610, ox - dir * 130, 700); ctx.stroke();
      ctx.strokeStyle = 'rgba(96,36,38,.8)'; ctx.lineWidth = 11; ctx.stroke();
    }
  }

  /* ================================================================== */
  /* 房间 4：零号疫源反应堆                                                */
  /* ================================================================== */
  function bgCore(ctx) {
    const rng = seeded(505);
    const wall = ctx.createLinearGradient(0, 0, 0, FLOOR);
    wall.addColorStop(0, '#0a0911'); wall.addColorStop(0.55, '#1c0f16'); wall.addColorStop(1, '#36161a');
    ctx.fillStyle = wall; ctx.fillRect(0, 0, W, FLOOR);
    ctx.strokeStyle = 'rgba(120,100,110,.08)'; ctx.lineWidth = 3;
    for (let x = 0; x < W; x += 128) { ctx.beginPath(); ctx.moveTo(x, 80); ctx.lineTo(x, FLOOR); ctx.stroke(); }
    for (let y = 180; y < FLOOR; y += 140) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    ctx.fillStyle = '#06070c'; ctx.fillRect(0, 0, W, 96);
    hazardStrip(ctx, 0, 90, W, 16, '#c7962a', '#141118', 28);
    ctx.fillStyle = '#0d0e15'; ctx.fillRect(0, 106, W, 12);
    for (let x = 60; x < W; x += 220) {
      ctx.fillStyle = '#12141c'; ctx.fillRect(x, 0, 26, 90);
      ctx.fillStyle = '#1d202a'; ctx.fillRect(x + 4, 0, 5, 90);
    }
    const cx = 880, cy = 320;
    glow(ctx, cx, cy, 420, 'rgba(255,90,40,.20)');
    ctx.strokeStyle = '#08090e'; ctx.lineWidth = 64; ctx.beginPath(); ctx.arc(cx, cy, 250, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#1d2029'; ctx.lineWidth = 50; ctx.beginPath(); ctx.arc(cx, cy, 250, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#343846'; ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(cx, cy, 276, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,150,70,.35)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(cx, cy, 224, 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      ctx.save(); ctx.translate(cx + Math.cos(a) * 250, cy + Math.sin(a) * 250); ctx.rotate(a + Math.PI / 2);
      rr(ctx, -18, -22, 36, 44, 5, '#2c303c', '#07080c', 4);
      ctx.fillStyle = '#ff7a3a'; ctx.globalAlpha = 0.65; ctx.fillRect(-10, -4, 20, 8); ctx.globalAlpha = 1;
      ctx.restore();
    }
    const well = ctx.createRadialGradient(cx, cy, 20, cx, cy, 225);
    well.addColorStop(0, '#ffd27a'); well.addColorStop(0.2, '#ff7a2a'); well.addColorStop(0.48, '#8a1f1c'); well.addColorStop(0.78, '#2a0d15'); well.addColorStop(1, '#0b0810');
    ctx.fillStyle = well; ctx.beginPath(); ctx.arc(cx, cy, 222, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + rand(rng, -0.15, 0.15);
      ctx.strokeStyle = i % 2 ? 'rgba(50,10,14,.55)' : 'rgba(255,170,90,.20)';
      ctx.lineWidth = rand(rng, 4, 12);
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 40, cy + Math.sin(a) * 40);
      ctx.bezierCurveTo(cx + Math.cos(a + 0.3) * 110, cy + Math.sin(a + 0.3) * 110, cx + Math.cos(a - 0.2) * 170, cy + Math.sin(a - 0.2) * 170, cx + Math.cos(a) * 220, cy + Math.sin(a) * 220);
      ctx.stroke();
    }
    const orb = ctx.createRadialGradient(cx - 12, cy - 14, 4, cx, cy, 72);
    orb.addColorStop(0, '#fff3c4'); orb.addColorStop(0.28, '#ffb24a'); orb.addColorStop(0.62, '#ff5a24'); orb.addColorStop(1, '#8a1a16');
    ctx.fillStyle = orb; ctx.beginPath(); ctx.arc(cx, cy, 68, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(30,8,10,.7)'; ctx.lineWidth = 8; ctx.stroke();
    for (let i = 0; i < 7; i++) {
      const a = rand(rng, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,240,190,.45)'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * 12, cy + Math.sin(a) * 12);
      ctx.quadraticCurveTo(cx + Math.cos(a + 0.3) * 36, cy + Math.sin(a + 0.3) * 36, cx + Math.cos(a + 0.15) * 58, cy + Math.sin(a + 0.15) * 58);
      ctx.stroke();
    }
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + 0.2;
      ctx.strokeStyle = 'rgba(8,8,12,.85)'; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * 280, cy + Math.sin(a) * 280); ctx.lineTo(cx + Math.cos(a) * 430, cy + Math.sin(a) * 430); ctx.stroke();
    }
    for (let i = 0; i < 3; i++) {
      const x = 40 + i * 46;
      ctx.fillStyle = '#0c0d14'; ctx.fillRect(x, 120, 28, 480);
      ctx.fillStyle = '#1d202b'; ctx.fillRect(x + 4, 120, 5, 480);
      ctx.fillStyle = '#2b2e3a'; ctx.fillRect(x - 5, 230 + i * 90, 38, 16);
      ctx.fillStyle = 'rgba(255,120,60,.35)'; ctx.fillRect(x + 8, 234 + i * 90, 12, 8);
    }
    rr(ctx, 170, 486, 190, 114, 6, '#0d0f16', '#05060a', 4);
    rr(ctx, 184, 420, 90, 62, 5, '#070a10', '#242936', 4);
    ctx.fillStyle = 'rgba(255,150,80,.7)'; ctx.font = '800 12px monospace';
    ctx.fillText('CORE 00', 192, 438); ctx.fillText('CRITICAL', 192, 455);
    ctx.fillStyle = '#ff5a36'; ctx.fillRect(252, 432, 14, 14);
    rr(ctx, 288, 426, 58, 54, 4, '#070a10', '#242936', 4);
    ctx.strokeStyle = '#ffb04a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(317, 453, 15, 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = i % 3 === 0 ? '#ff5a36' : i % 3 === 1 ? '#ffb04a' : '#4fd9ff';
      ctx.globalAlpha = 0.75; ctx.fillRect(186 + i * 20, 560, 10, 6); ctx.globalAlpha = 1;
    }
    rr(ctx, 1120, 150, 120, 44, 4, 'rgba(200,150,40,.14)', 'rgba(255,180,80,.35)', 2);
    ctx.fillStyle = 'rgba(255,210,140,.75)'; ctx.font = '900 16px "Arial Black",Impact,sans-serif';
    ctx.fillText('⚠ CORE 00', 1130, 178);
    const fg = ctx.createLinearGradient(0, FLOOR, 0, H);
    fg.addColorStop(0, '#22181c'); fg.addColorStop(1, '#07070a');
    ctx.fillStyle = fg; ctx.fillRect(0, FLOOR, W, H - FLOOR);
    ctx.fillStyle = 'rgba(255,140,70,.4)'; ctx.fillRect(0, FLOOR, W, 3);
    ctx.strokeStyle = 'rgba(8,8,10,.6)'; ctx.lineWidth = 3;
    for (let x = 0; x < W; x += 48) { ctx.beginPath(); ctx.moveTo(x, FLOOR + 8); ctx.lineTo(x - 24, H); ctx.stroke(); }
    for (const y of [628, 660, 696]) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    for (let i = 0; i < 7; i++) {
      let x = rand(rng, 80, W - 80), y = rand(rng, FLOOR + 16, H - 10);
      ctx.strokeStyle = 'rgba(255,120,50,.28)'; ctx.lineWidth = rand(rng, 2, 5); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x, y);
      for (let k = 0; k < 3; k++) { x += rand(rng, 18, 46); y += rand(rng, -8, 8); ctx.lineTo(x, y); }
      ctx.stroke();
    }
    glow(ctx, cx, 650, 360, 'rgba(255,110,50,.13)');
  }

  const BG_FNS = { metro: bgMetro, parking: bgParking, lab: bgLab, nest: bgNest, core: bgCore };

  /* ================================================================== */
  /* 动态氛围层                                                            */
  /* ================================================================== */
  function ambientParticles(ctx, x, time, seed, count, color, rise, drift, sizeMax) {
    for (let i = 0; i < count; i++) {
      const s = seed + i * 37.13;
      const px = ((Math.sin(s) * 0.5 + 0.5) * (W + 80) + time * (8 + (i % 5) * 4) * drift + Math.sin(time * 0.6 + i) * 18) % (W + 80) - 40;
      const base = (Math.cos(s * 1.7) * 0.5 + 0.5);
      const py = ((base * 620 - time * rise * (0.4 + (i % 4) * 0.22)) % 640 + 640) % 640 + 20;
      const a = 0.18 + 0.28 * (0.5 + 0.5 * Math.sin(time * 1.7 + i * 1.3));
      const r = 1 + ((i * 7) % 10) / 10 * sizeMax;
      ctx.globalAlpha = a;
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.arc(x + px, py, r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  function drawAmbient(ctx, room, x, time) {
    const theme = room.theme;
    if (theme === 'metro') {
      glow(ctx, x + 930, 240, 260 + Math.sin(time * 0.7) * 20, 'rgba(255,120,55,.10)');
      ambientParticles(ctx, x, time, 11, 34, '#ffb066', 26, 1, 2.4);
      for (let i = 0; i < 3; i++) {
        const fx = ((time * (8 + i * 5) + i * 420) % (W + 500)) - 250;
        ctx.fillStyle = 'rgba(255,150,90,.035)';
        ctx.beginPath(); ctx.ellipse(x + fx, 520 - i * 28, 260, 46, 0, 0, Math.PI * 2); ctx.fill();
      }
    } else if (theme === 'parking') {
      const flick = [1, 0.9, Math.sin(time * 23) > 0.2 ? 1 : 0.25, 0.95, Math.sin(time * 17 + 1) > 0.35 ? 1 : 0.35];
      for (let i = 0; i < 5; i++) {
        const lx = 179 + i * 250;
        const g = ctx.createLinearGradient(0, 150, 0, 520);
        g.addColorStop(0, 'rgba(170,240,225,' + (0.13 * flick[i]) + ')');
        g.addColorStop(1, 'rgba(170,240,225,0)');
        fillPoly(ctx, [[lx - 70, 150], [lx + 70, 150], [lx + 170, 560], [lx - 170, 560]], g);
      }
      glow(ctx, x + 576, 354, 130 + Math.sin(time * 2) * 10, 'rgba(80,255,170,.08)');
      ambientParticles(ctx, x, time, 23, 18, '#9fe8dc', 4, 0.3, 1.6);
    } else if (theme === 'lab') {
      const a = time * 0.9;
      for (let i = 0; i < 2; i++) {
        const bx = x + 350 + i * 600, by = 96;
        ctx.save();
        ctx.translate(bx, by); ctx.rotate(a + i * Math.PI);
        const g = ctx.createLinearGradient(0, 0, 420, 0);
        g.addColorStop(0, 'rgba(255,60,45,.20)'); g.addColorStop(1, 'rgba(255,60,45,0)');
        fillPoly(ctx, [[0, -8], [430, -90], [430, 90], [0, 8]], g);
        ctx.restore();
        glow(ctx, bx, by, 34, 'rgba(255,80,60,.4)');
      }
      glow(ctx, x + 164, 420, 150 + Math.sin(time * 2.2) * 16, 'rgba(90,240,150,.10)');
      glow(ctx, x + 1116, 420, 150 + Math.sin(time * 2.2 + 1.6) * 16, 'rgba(90,240,150,.10)');
      ambientParticles(ctx, x, time, 37, 20, '#a8f0d8', 7, 0.4, 1.6);
    } else if (theme === 'nest') {
      glow(ctx, x + 640, 350, 260 + Math.sin(time * 1.8) * 30, 'rgba(255,95,50,.12)');
      glow(ctx, x + 640, 610, 420, 'rgba(255,110,60,' + (0.04 + 0.03 * Math.sin(time * 2.4)) + ')');
      ambientParticles(ctx, x, time, 53, 30, '#ff9b5e', 16, 0.7, 2.2);
      ambientParticles(ctx, x, time, 71, 16, '#b7e06a', 22, 0.5, 1.8);
    } else if (theme === 'core') {
      const pulse = 0.5 + 0.5 * Math.sin(time * 2.4);
      glow(ctx, x + 880, 320, 280 + pulse * 45, 'rgba(255,110,50,.15)');
      glow(ctx, x + 880, 320, 120 + pulse * 20, 'rgba(255,190,100,.20)');
      ctx.save();
      ctx.translate(x + 880, 320); ctx.rotate(time * 0.35);
      ctx.strokeStyle = 'rgba(255,170,90,.10)'; ctx.lineWidth = 22;
      ctx.beginPath(); ctx.arc(0, 0, 360, 0.2, 1.4); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, 360, Math.PI + 0.2, Math.PI + 1.4); ctx.stroke();
      ctx.restore();
      ambientParticles(ctx, x, time, 97, 38, '#ffb066', 30, 0.9, 2.4);
    }
  }

  /* ================================================================== */
  /* 平台绘制                                                              */
  /* ================================================================== */
  const PLATFORM_ACCENT = { metro: '#ff9a4a', parking: '#f0c44a', lab: '#63e8d8', nest: '#ff7a4a', core: '#ff9a4a' };
  function drawPlatforms(ctx, room, roomBase, camX, time) {
    const accent = PLATFORM_ACCENT[room.theme] || '#ff9a4a';
    for (const p of room.platforms) {
      const x = roomBase + p.x - camX, y = p.y, w = p.w;
      for (const cx of [x + 26, x + w - 26]) {
        ctx.strokeStyle = 'rgba(8,10,14,.85)'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(cx, -10); ctx.lineTo(cx, y - 10); ctx.stroke();
        ctx.strokeStyle = 'rgba(110,120,125,.35)'; ctx.lineWidth = 1.5;
        for (let yy = 6; yy < y - 14; yy += 18) { ctx.beginPath(); ctx.ellipse(cx, yy, 3.5, 7, 0, 0, Math.PI * 2); ctx.stroke(); }
      }
      ctx.strokeStyle = '#0a0f14'; ctx.lineWidth = 9; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x + 16, y + 8); ctx.lineTo(x + 58, y + 46); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + w - 16, y + 8); ctx.lineTo(x + w - 58, y + 46); ctx.stroke();
      ctx.strokeStyle = '#2a353d'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(x + 16, y + 8); ctx.lineTo(x + 58, y + 46); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + w - 16, y + 8); ctx.lineTo(x + w - 58, y + 46); ctx.stroke();
      rr(ctx, x + 4, y + 6, w, 14, 5, 'rgba(0,0,0,.35)', null);
      rr(ctx, x, y - 7, w, 17, 4, '#1a252d', '#070b0f', 3.5);
      rr(ctx, x + 2, y - 8, w - 4, 6, 3, '#34444f', null);
      ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fillRect(x + 8, y - 7, w - 16, 1.8);
      hazardStrip(ctx, x + 6, y + 2, w - 12, 5, '#d7a437', '#1b1812', 14);
      for (let rx = x + 16; rx < x + w - 10; rx += 28) {
        ctx.fillStyle = '#0a1014'; ctx.beginPath(); ctx.arc(rx, y + 10, 2.2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(180,200,210,.35)'; ctx.beginPath(); ctx.arc(rx - 0.6, y + 9.4, 1, 0, Math.PI * 2); ctx.fill();
      }
      for (const lx of [x + 8, x + w - 8]) {
        const a = 0.55 + 0.35 * Math.sin(time * 3 + lx * 0.02);
        ctx.save();
        ctx.globalAlpha = a * 0.35;
        glow(ctx, lx, y + 1, 20, hexToRgba(accent, 0.8));
        ctx.restore();
        ctx.globalAlpha = a; ctx.fillStyle = accent;
        ctx.beginPath(); ctx.arc(lx, y + 1, 3.4, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
      }
      ctx.strokeStyle = accent; ctx.globalAlpha = 0.35; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x + 10, y - 7); ctx.lineTo(x + w - 10, y - 7); ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  /* 前后景暗角与雾 */
  let _vignette = null;
  function getVignette() {
    if (_vignette) return _vignette;
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d');
    const rg = g.createRadialGradient(W / 2, H * 0.48, H * 0.34, W / 2, H * 0.5, H * 0.85);
    rg.addColorStop(0, 'rgba(0,0,0,0)');
    rg.addColorStop(0.72, 'rgba(2,4,8,.28)');
    rg.addColorStop(1, 'rgba(1,2,5,.72)');
    g.fillStyle = rg; g.fillRect(0, 0, W, H);
    _vignette = c;
    return c;
  }
  function drawForeground(ctx, room, time) {
    ctx.drawImage(getVignette(), 0, 0, W, H);
    const fog = ctx.createLinearGradient(0, H - 150, 0, H);
    fog.addColorStop(0, 'rgba(10,16,20,0)');
    fog.addColorStop(1, 'rgba(5,8,12,.38)');
    ctx.fillStyle = fog; ctx.fillRect(0, H - 150, W, 150);
    if (room.theme === 'core' || room.theme === 'nest') {
      ctx.fillStyle = 'rgba(255,90,40,' + (0.03 + 0.015 * Math.sin(time * 2.5)) + ')';
      ctx.fillRect(0, 0, W, H);
    }
  }

  const bgCache = [];
  function buildAll(dpr) {
    dpr = dpr || 1;
    for (let i = 0; i < C.ROOMS.length; i++) {
      const room = C.ROOMS[i];
      const c = document.createElement('canvas');
      c.width = Math.round(W * dpr);
      c.height = Math.round(H * dpr);
      const g = c.getContext('2d');
      g.scale(dpr, dpr);
      (BG_FNS[room.theme] || bgMetro)(g);
      bgCache[i] = c;
    }
  }
  function getBackground(index) {
    if (!bgCache.length) return null;
    return bgCache[index % bgCache.length];
  }

  ZB.SCENERY = { buildAll, getBackground, drawAmbient, drawPlatforms, drawForeground, getVignette };
})();

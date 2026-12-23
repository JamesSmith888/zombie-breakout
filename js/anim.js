/* 尸潮突围：零号疫区 — 姿势关键帧 + Canvas 骨骼绘制
 * 每个角色都有一套按动作组织的关键帧姿势集（待机 / 移动 / 起手 / 攻击 / 受击 / 倒地 等），
 * 运行时在关键帧之间插值，再用同一套姿势驱动矢量骨骼渲染。
 */
(function () {
  'use strict';
  const ZB = (window.ZB = window.ZB || {});
  const C = ZB.CONFIG;
  const clamp = C.clamp;

  const OUT = '#070b10';
  const DEFAULT_POSE = {
    bob: 0, lean: 0.08, head: 0, jaw: 0.2,
    armF: 1.2, foreF: 1.1, armB: 1.3, foreB: 1.2,
    legF: 1.55, kneeF: 1.58, legB: 1.6, kneeB: 1.63,
    rot: 0, wpn: 0.15, sac: 0, core: 0,
  };

  function P(dur, loop, frames, ease) {
    return { dur: dur, loop: !!loop, frames: frames, ease: ease || 'linear' };
  }
  const f = (t, obj) => Object.assign({ t: t }, obj);

  /* ================================================================== */
  /* 一、动作姿势集（关键帧）                                             */
  /* 角度约定：0 朝右/前，+PI/2 朝下，-PI/2 朝上                         */
  /* ================================================================== */
  const ACTIONS = {
    /* ---------------------------- 幸存者 ---------------------------- */
    player: {
      idle: P(1.9, true, [
        f(0.0, { bob: 0, lean: 0.055, head: 0.0, legF: 1.53, kneeF: 1.57, legB: 1.6, kneeB: 1.63 }),
        f(0.5, { bob: 1.7, lean: 0.085, head: 0.03, legF: 1.55, kneeF: 1.6, legB: 1.6, kneeB: 1.66 }),
        f(1.0, { bob: 0, lean: 0.055, head: 0.0, legF: 1.53, kneeF: 1.57, legB: 1.6, kneeB: 1.63 }),
      ]),
      run: P(0.46, true, [
        f(0.0, { bob: 0, lean: 0.19, head: 0.02, legF: 0.92, kneeF: 1.34, legB: 2.18, kneeB: 2.46 }),
        f(0.25, { bob: -2.8, lean: 0.16, head: 0.0, legF: 1.45, kneeF: 1.72, legB: 1.78, kneeB: 2.34 }),
        f(0.5, { bob: 0, lean: 0.19, head: 0.02, legF: 2.18, kneeF: 2.46, legB: 0.92, kneeB: 1.34 }),
        f(0.75, { bob: -2.8, lean: 0.16, head: 0.0, legF: 1.78, kneeF: 2.34, legB: 1.45, kneeB: 1.72 }),
        f(1.0, { bob: 0, lean: 0.19, head: 0.02, legF: 0.92, kneeF: 1.34, legB: 2.18, kneeB: 2.46 }),
      ]),
      jump: P(0.46, false, [
        f(0.0, { bob: 2, lean: 0.12, head: 0.02, legF: 1.18, kneeF: 1.82, legB: 1.9, kneeB: 2.3 }),
        f(0.55, { bob: -2, lean: 0.08, head: 0.0, legF: 0.98, kneeF: 1.72, legB: 2.02, kneeB: 2.45 }),
        f(1.0, { bob: 0, lean: 0.05, head: 0.03, legF: 1.22, kneeF: 1.62, legB: 1.9, kneeB: 2.18 }),
      ], 'out'),
      fall: P(0.55, true, [
        f(0.0, { bob: 0, lean: 0.02, head: 0.05, legF: 1.26, kneeF: 1.58, legB: 1.86, kneeB: 2.08 }),
        f(0.5, { bob: 1, lean: 0.06, head: 0.02, legF: 1.34, kneeF: 1.68, legB: 1.8, kneeB: 2.18 }),
        f(1.0, { bob: 0, lean: 0.02, head: 0.05, legF: 1.26, kneeF: 1.58, legB: 1.86, kneeB: 2.08 }),
      ]),
      dash: P(0.22, false, [
        f(0.0, { bob: 2, lean: 0.44, head: 0.06, legF: 1.02, kneeF: 1.72, legB: 2.18, kneeB: 2.5 }),
        f(0.5, { bob: 3, lean: 0.52, head: 0.02, legF: 0.84, kneeF: 1.48, legB: 2.3, kneeB: 2.6 }),
        f(1.0, { bob: 0, lean: 0.24, head: 0.03, legF: 1.3, kneeF: 1.58, legB: 1.92, kneeB: 2.2 }),
      ], 'out'),
      hurt: P(0.3, false, [
        f(0.0, { bob: 1, lean: -0.2, head: -0.22, legF: 1.32, kneeF: 1.55, legB: 1.82, kneeB: 2.06 }),
        f(0.55, { bob: 0, lean: -0.08, head: -0.1, legF: 1.42, kneeF: 1.58, legB: 1.72, kneeB: 1.9 }),
        f(1.0, { bob: 0, lean: 0.055, head: 0, legF: 1.53, kneeF: 1.57, legB: 1.6, kneeB: 1.63 }),
      ], 'out'),
      dead: P(0.7, false, [
        f(0.0, { bob: 1, lean: -0.22, head: -0.25, legF: 1.35, kneeF: 1.55, legB: 1.8, kneeB: 2.02, armF: 1.05, foreF: 0.9, armB: 1.4, foreB: 1.25 }),
        f(0.4, { bob: 2, lean: -0.3, head: -0.3, rot: -0.55, legF: 1.2, kneeF: 1.5, legB: 1.95, kneeB: 2.2, armF: 0.55, foreF: 0.15, armB: 2.1, foreB: 1.9 }),
        f(1.0, { bob: -2, lean: -0.05, head: -0.1, rot: -1.44, legF: 1.28, kneeF: 1.58, legB: 1.86, kneeB: 2.15, armF: 0.2, foreF: -0.15, armB: 2.72, foreB: 2.5 }),
      ], 'out'),
    },

    /* --------------------------- 蹒跚者 ----------------------------- */
    shambler: {
      idle: P(1.9, true, [
        f(0.0, { bob: 0, lean: 0.3, head: 0.18, jaw: 0.35, armF: 0.56, foreF: 0.34, armB: 0.8, foreB: 0.56, legF: 1.52, kneeF: 1.58, legB: 1.62, kneeB: 1.7 }),
        f(0.33, { bob: 1.6, lean: 0.37, head: 0.28, jaw: 0.56, armF: 0.48, foreF: 0.24, armB: 0.87, foreB: 0.64, legF: 1.5, kneeF: 1.6, legB: 1.64, kneeB: 1.74 }),
        f(0.66, { bob: 0.5, lean: 0.27, head: 0.12, jaw: 0.26, armF: 0.62, foreF: 0.42, armB: 0.72, foreB: 0.5, legF: 1.53, kneeF: 1.58, legB: 1.61, kneeB: 1.69 }),
        f(1.0, { bob: 0, lean: 0.3, head: 0.18, jaw: 0.35, armF: 0.56, foreF: 0.34, armB: 0.8, foreB: 0.56, legF: 1.52, kneeF: 1.58, legB: 1.62, kneeB: 1.7 }),
      ]),
      walk: P(0.95, true, [
        f(0.0, { bob: 0, lean: 0.32, head: 0.2, jaw: 0.4, armF: 0.55, foreF: 0.3, armB: 0.85, foreB: 0.6, legF: 1.14, kneeF: 1.38, legB: 1.96, kneeB: 2.2 }),
        f(0.25, { bob: -2, lean: 0.38, head: 0.3, jaw: 0.5, armF: 0.45, foreF: 0.2, armB: 0.95, foreB: 0.7, legF: 1.55, kneeF: 1.72, legB: 1.7, kneeB: 2.1 }),
        f(0.5, { bob: 0, lean: 0.3, head: 0.15, jaw: 0.35, armF: 0.7, foreF: 0.45, armB: 0.72, foreB: 0.48, legF: 1.96, kneeF: 2.2, legB: 1.18, kneeB: 1.42 }),
        f(0.75, { bob: -2, lean: 0.36, head: 0.26, jaw: 0.45, armF: 0.5, foreF: 0.28, armB: 0.9, foreB: 0.66, legF: 1.7, kneeF: 2.1, legB: 1.55, kneeB: 1.72 }),
        f(1.0, { bob: 0, lean: 0.32, head: 0.2, jaw: 0.4, armF: 0.55, foreF: 0.3, armB: 0.85, foreB: 0.6, legF: 1.14, kneeF: 1.38, legB: 1.96, kneeB: 2.2 }),
      ]),
      windup: P(0.46, false, [
        f(0.0, { bob: 0, lean: 0.3, head: 0.2, jaw: 0.4, armF: 0.56, foreF: 0.34, armB: 0.8, foreB: 0.56, legF: 1.4, kneeF: 1.55, legB: 1.72, kneeB: 1.9 }),
        f(0.6, { bob: 1, lean: -0.04, head: -0.15, jaw: 0.82, armF: -1.15, foreF: -1.35, armB: -0.95, foreB: -1.15, legF: 1.35, kneeF: 1.55, legB: 1.75, kneeB: 1.95 }),
        f(1.0, { bob: 2, lean: 0.12, head: -0.05, jaw: 1.0, armF: -1.5, foreF: -1.56, armB: -1.25, foreB: -1.42, legF: 1.3, kneeF: 1.5, legB: 1.8, kneeB: 2.0 }),
      ], 'out'),
      attack: P(0.24, false, [
        f(0.0, { bob: 2, lean: 0.12, head: -0.05, jaw: 1.0, armF: -1.5, foreF: -1.56, armB: -1.25, foreB: -1.42, legF: 1.3, kneeF: 1.5, legB: 1.8, kneeB: 2.0 }),
        f(0.45, { bob: 2, lean: 0.64, head: 0.18, jaw: 1.0, armF: 0.25, foreF: 0.04, armB: 0.52, foreB: 0.26, legF: 1.0, kneeF: 1.26, legB: 1.96, kneeB: 2.2 }),
        f(1.0, { bob: 1, lean: 0.5, head: 0.12, jaw: 0.62, armF: 0.56, foreF: 0.3, armB: 0.76, foreB: 0.5, legF: 1.1, kneeF: 1.34, legB: 1.9, kneeB: 2.14 }),
      ], 'out'),
      hurt: P(0.25, false, [
        f(0.0, { bob: 1, lean: -0.14, head: -0.32, jaw: 0.72, armF: 0.2, foreF: -0.12, armB: -0.1, foreB: -0.42, legF: 1.45, kneeF: 1.6, legB: 1.7, kneeB: 1.9 }),
        f(1.0, { bob: 0, lean: 0.22, head: 0.1, jaw: 0.45, armF: 0.5, foreF: 0.32, armB: 0.76, foreB: 0.52, legF: 1.5, kneeF: 1.58, legB: 1.64, kneeB: 1.72 }),
      ], 'out'),
      dead: P(0.62, false, [
        f(0.0, { bob: 1, lean: -0.16, head: -0.34, jaw: 0.8, armF: 0.18, foreF: -0.15, armB: -0.15, foreB: -0.45, legF: 1.45, kneeF: 1.6, legB: 1.72, kneeB: 1.92 }),
        f(0.4, { bob: 2, lean: -0.36, head: -0.36, jaw: 0.9, rot: -0.55, armF: 0.0, foreF: -0.35, armB: -0.5, foreB: -0.8, legF: 1.2, kneeF: 1.5, legB: 1.9, kneeB: 2.15 }),
        f(1.0, { bob: -2, lean: -0.06, head: -0.15, jaw: 0.95, rot: -1.45, armF: -0.25, foreF: -0.6, armB: 2.5, foreB: 2.3, legF: 1.25, kneeF: 1.62, legB: 1.9, kneeB: 2.25 }),
      ], 'out'),
    },

    /* --------------------------- 疾行者 ----------------------------- */
    runner: {
      idle: P(1.25, true, [
        f(0.0, { bob: 2, lean: 0.44, head: -0.1, jaw: 0.3, armF: 0.86, foreF: 1.0, armB: 1.1, foreB: 1.25, legF: 1.24, kneeF: 1.76, legB: 1.66, kneeB: 2.06 }),
        f(0.36, { bob: 1.4, lean: 0.4, head: 0.04, jaw: 0.48, armF: 0.78, foreF: 0.9, armB: 1.02, foreB: 1.15, legF: 1.27, kneeF: 1.8, legB: 1.64, kneeB: 2.04 }),
        f(0.66, { bob: 2.4, lean: 0.47, head: -0.15, jaw: 0.34, armF: 0.92, foreF: 1.06, armB: 1.16, foreB: 1.3, legF: 1.22, kneeF: 1.74, legB: 1.68, kneeB: 2.08 }),
        f(1.0, { bob: 2, lean: 0.44, head: -0.1, jaw: 0.3, armF: 0.86, foreF: 1.0, armB: 1.1, foreB: 1.25, legF: 1.24, kneeF: 1.76, legB: 1.66, kneeB: 2.06 }),
      ]),
      run: P(0.46, true, [
        f(0.0, { bob: 0, lean: 0.56, head: -0.08, jaw: 0.62, armF: 0.72, foreF: 0.36, armB: 2.18, foreB: 2.0, legF: 0.84, kneeF: 1.14, legB: 2.16, kneeB: 2.56 }),
        f(0.25, { bob: -3, lean: 0.61, head: -0.1, jaw: 0.55, armF: 0.54, foreF: 0.2, armB: 2.32, foreB: 2.16, legF: 1.34, kneeF: 2.16, legB: 1.86, kneeB: 2.56 }),
        f(0.5, { bob: 0, lean: 0.56, head: -0.08, jaw: 0.62, armF: 0.86, foreF: 0.5, armB: 2.05, foreB: 1.94, legF: 2.16, kneeF: 2.56, legB: 0.84, kneeB: 1.14 }),
        f(0.75, { bob: -3, lean: 0.61, head: -0.1, jaw: 0.55, armF: 0.7, foreF: 0.34, armB: 2.26, foreB: 2.1, legF: 1.86, kneeF: 2.56, legB: 1.34, kneeB: 2.16 }),
        f(1.0, { bob: 0, lean: 0.56, head: -0.08, jaw: 0.62, armF: 0.72, foreF: 0.36, armB: 2.18, foreB: 2.0, legF: 0.84, kneeF: 1.14, legB: 2.16, kneeB: 2.56 }),
      ]),
      windup: P(0.26, false, [
        f(0.0, { bob: 3, lean: 0.4, head: -0.15, jaw: 0.6, armF: 1.2, foreF: 1.3, armB: 1.5, foreB: 1.6, legF: 1.15, kneeF: 1.8, legB: 1.75, kneeB: 2.2 }),
        f(1.0, { bob: 5, lean: 0.28, head: -0.22, jaw: 0.85, armF: 2.1, foreF: 2.0, armB: 2.4, foreB: 2.3, legF: 1.06, kneeF: 1.94, legB: 1.92, kneeB: 2.42 }),
      ], 'out'),
      attack: P(0.22, false, [
        f(0.0, { bob: 5, lean: 0.28, head: -0.22, jaw: 0.85, armF: 2.1, foreF: 2.0, armB: 2.4, foreB: 2.3, legF: 1.06, kneeF: 1.94, legB: 1.92, kneeB: 2.42 }),
        f(0.42, { bob: -8, lean: 0.72, head: 0.12, jaw: 1.0, armF: 0.14, foreF: -0.16, armB: 0.44, foreB: 0.08, legF: 0.78, kneeF: 1.2, legB: 2.28, kneeB: 2.6 }),
        f(1.0, { bob: 2, lean: 0.5, head: 0.0, jaw: 0.62, armF: 0.5, foreF: 0.2, armB: 0.82, foreB: 0.5, legF: 1.02, kneeF: 1.46, legB: 2.0, kneeB: 2.3 }),
      ], 'out'),
      hurt: P(0.22, false, [
        f(0.0, { bob: 1, lean: 0.0, head: -0.32, jaw: 0.8, armF: 0.3, foreF: 0.0, armB: 0.0, foreB: -0.4, legF: 1.3, kneeF: 1.68, legB: 1.76, kneeB: 2.1 }),
        f(1.0, { bob: 2, lean: 0.38, head: -0.08, jaw: 0.5, armF: 0.8, foreF: 0.9, armB: 1.02, foreB: 1.16, legF: 1.26, kneeF: 1.76, legB: 1.66, kneeB: 2.06 }),
      ], 'out'),
      dead: P(0.55, false, [
        f(0.0, { bob: 1, lean: 0.05, head: -0.34, jaw: 0.85, armF: 0.26, foreF: 0.0, armB: -0.1, foreB: -0.4, legF: 1.3, kneeF: 1.7, legB: 1.8, kneeB: 2.12 }),
        f(0.45, { bob: 2, lean: -0.2, head: -0.3, jaw: 0.9, rot: -0.6, armF: 0.1, foreF: -0.3, armB: -0.4, foreB: -0.7, legF: 1.1, kneeF: 1.5, legB: 1.9, kneeB: 2.2 }),
        f(1.0, { bob: -2, lean: 0.0, head: -0.2, jaw: 0.95, rot: -1.45, armF: -0.2, foreF: -0.55, armB: 2.55, foreB: 2.35, legF: 1.18, kneeF: 1.7, legB: 1.95, kneeB: 2.3 }),
      ], 'out'),
    },

    /* --------------------------- 喷吐者 ----------------------------- */
    spitter: {
      idle: P(2.0, true, [
        f(0.0, { bob: 1, lean: 0.1, head: 0.0, jaw: 0.18, armF: 1.12, foreF: 1.3, armB: 1.26, foreB: 1.46, legF: 1.45, kneeF: 1.6, legB: 1.7, kneeB: 1.85, sac: 0 }),
        f(0.5, { bob: 2.4, lean: 0.15, head: 0.06, jaw: 0.3, armF: 1.02, foreF: 1.2, armB: 1.16, foreB: 1.36, legF: 1.43, kneeF: 1.58, legB: 1.72, kneeB: 1.88, sac: 0.55 }),
        f(1.0, { bob: 1, lean: 0.1, head: 0.0, jaw: 0.18, armF: 1.12, foreF: 1.3, armB: 1.26, foreB: 1.46, legF: 1.45, kneeF: 1.6, legB: 1.7, kneeB: 1.85, sac: 0 }),
      ]),
      walk: P(1.1, true, [
        f(0.0, { bob: 1, lean: 0.14, head: 0.02, jaw: 0.22, armF: 1.1, foreF: 1.28, armB: 1.24, foreB: 1.44, legF: 1.22, kneeF: 1.42, legB: 1.86, kneeB: 2.04, sac: 0.15 }),
        f(0.25, { bob: 3.2, lean: 0.2, head: 0.08, jaw: 0.34, armF: 0.98, foreF: 1.16, armB: 1.36, foreB: 1.56, legF: 1.5, kneeF: 1.66, legB: 1.64, kneeB: 1.9, sac: 0.55 }),
        f(0.5, { bob: 1, lean: 0.13, head: 0.0, jaw: 0.22, armF: 1.22, foreF: 1.4, armB: 1.12, foreB: 1.32, legF: 1.86, kneeF: 2.04, legB: 1.22, kneeB: 1.42, sac: 0.15 }),
        f(0.75, { bob: 3.2, lean: 0.19, head: 0.06, jaw: 0.34, armF: 1.04, foreF: 1.22, armB: 1.3, foreB: 1.5, legF: 1.64, kneeF: 1.9, legB: 1.5, kneeB: 1.66, sac: 0.55 }),
        f(1.0, { bob: 1, lean: 0.14, head: 0.02, jaw: 0.22, armF: 1.1, foreF: 1.28, armB: 1.24, foreB: 1.44, legF: 1.22, kneeF: 1.42, legB: 1.86, kneeB: 2.04, sac: 0.15 }),
      ]),
      windup: P(0.62, false, [
        f(0.0, { bob: 1, lean: 0.12, head: 0.02, jaw: 0.25, armF: 1.1, foreF: 1.28, armB: 1.24, foreB: 1.44, legF: 1.42, kneeF: 1.58, legB: 1.72, kneeB: 1.9, sac: 0.2 }),
        f(0.5, { bob: 2, lean: -0.14, head: -0.44, jaw: 0.58, armF: 0.36, foreF: -0.2, armB: 2.56, foreB: 2.86, legF: 1.34, kneeF: 1.52, legB: 1.8, kneeB: 1.98, sac: 0.8 }),
        f(1.0, { bob: 3, lean: -0.28, head: -0.62, jaw: 0.95, armF: 0.24, foreF: -0.34, armB: 2.68, foreB: 2.96, legF: 1.28, kneeF: 1.48, legB: 1.86, kneeB: 2.04, sac: 1.0 }),
      ], 'out'),
      attack: P(0.3, false, [
        f(0.0, { bob: 3, lean: -0.28, head: -0.62, jaw: 0.95, armF: 0.24, foreF: -0.34, armB: 2.68, foreB: 2.96, legF: 1.28, kneeF: 1.48, legB: 1.86, kneeB: 2.04, sac: 0.9 }),
        f(0.38, { bob: -1, lean: 0.46, head: 0.34, jaw: 1.0, armF: 0.84, foreF: 0.5, armB: 1.84, foreB: 1.62, legF: 1.1, kneeF: 1.34, legB: 1.96, kneeB: 2.18, sac: 0.25 }),
        f(1.0, { bob: 1, lean: 0.2, head: 0.1, jaw: 0.5, armF: 1.0, foreF: 1.18, armB: 1.36, foreB: 1.54, legF: 1.3, kneeF: 1.5, legB: 1.82, kneeB: 2.0, sac: 0.35 }),
      ], 'out'),
      hurt: P(0.25, false, [
        f(0.0, { bob: 1, lean: -0.14, head: -0.3, jaw: 0.7, armF: 0.5, foreF: 0.2, armB: 0.7, foreB: 0.5, legF: 1.36, kneeF: 1.54, legB: 1.8, kneeB: 2.0, sac: 0.8 }),
        f(1.0, { bob: 1.6, lean: 0.12, head: 0.02, jaw: 0.35, armF: 1.04, foreF: 1.22, armB: 1.24, foreB: 1.42, legF: 1.44, kneeF: 1.6, legB: 1.72, kneeB: 1.88, sac: 0.3 }),
      ], 'out'),
      dead: P(0.65, false, [
        f(0.0, { bob: 1, lean: -0.14, head: -0.32, jaw: 0.85, armF: 0.45, foreF: 0.15, armB: 0.66, foreB: 0.45, legF: 1.36, kneeF: 1.54, legB: 1.8, kneeB: 2.0, sac: 1.0 }),
        f(0.4, { bob: 3, lean: -0.3, head: -0.3, jaw: 0.95, rot: -0.55, armF: 0.2, foreF: -0.2, armB: -0.3, foreB: -0.6, legF: 1.18, kneeF: 1.5, legB: 1.88, kneeB: 2.15, sac: 0.3 }),
        f(1.0, { bob: -2, lean: 0.0, head: -0.12, jaw: 0.95, rot: -1.45, armF: -0.2, foreF: -0.55, armB: 2.5, foreB: 2.3, legF: 1.25, kneeF: 1.62, legB: 1.9, kneeB: 2.2, sac: 0 }),
      ], 'out'),
    },

    /* ---------------------------- 屠夫 ------------------------------ */
    butcher: {
      idle: P(1.9, true, [
        f(0.0, { bob: 0, lean: 0.1, head: 0.05, jaw: 0.22, armF: 1.22, foreF: 1.04, armB: 1.28, foreB: 1.18, legF: 1.5, kneeF: 1.56, legB: 1.65, kneeB: 1.72, wpn: 0.18 }),
        f(0.5, { bob: 2.8, lean: 0.16, head: 0.09, jaw: 0.42, armF: 1.16, foreF: 0.98, armB: 1.22, foreB: 1.1, legF: 1.49, kneeF: 1.58, legB: 1.66, kneeB: 1.76, wpn: 0.22 }),
        f(1.0, { bob: 0, lean: 0.1, head: 0.05, jaw: 0.22, armF: 1.22, foreF: 1.04, armB: 1.28, foreB: 1.18, legF: 1.5, kneeF: 1.56, legB: 1.65, kneeB: 1.72, wpn: 0.18 }),
      ]),
      walk: P(0.86, true, [
        f(0.0, { bob: 0, lean: 0.16, head: 0.05, jaw: 0.3, armF: 1.3, foreF: 1.14, armB: 1.06, foreB: 0.94, legF: 1.08, kneeF: 1.3, legB: 2.0, kneeB: 2.26, wpn: 0.2 }),
        f(0.25, { bob: -4, lean: 0.12, head: 0.08, jaw: 0.36, armF: 1.24, foreF: 1.08, armB: 1.16, foreB: 1.04, legF: 1.46, kneeF: 1.72, legB: 1.74, kneeB: 2.16, wpn: 0.18 }),
        f(0.5, { bob: 0, lean: 0.16, head: 0.05, jaw: 0.3, armF: 1.08, foreF: 0.92, armB: 1.34, foreB: 1.22, legF: 2.0, kneeF: 2.26, legB: 1.08, kneeB: 1.3, wpn: 0.16 }),
        f(0.75, { bob: -4, lean: 0.12, head: 0.08, jaw: 0.36, armF: 1.16, foreF: 1.0, armB: 1.24, foreB: 1.12, legF: 1.74, kneeF: 2.16, legB: 1.46, kneeB: 1.72, wpn: 0.18 }),
        f(1.0, { bob: 0, lean: 0.16, head: 0.05, jaw: 0.3, armF: 1.3, foreF: 1.14, armB: 1.06, foreB: 0.94, legF: 1.08, kneeF: 1.3, legB: 2.0, kneeB: 2.26, wpn: 0.2 }),
      ]),
      windup: P(0.55, false, [
        f(0.0, { bob: 0, lean: 0.14, head: 0.05, jaw: 0.35, armF: 1.22, foreF: 1.04, armB: 1.28, foreB: 1.18, legF: 1.42, kneeF: 1.55, legB: 1.72, kneeB: 1.9, wpn: 0.18 }),
        f(0.55, { bob: -2, lean: -0.12, head: -0.12, jaw: 0.65, armF: -1.25, foreF: -1.5, armB: 0.92, foreB: 0.62, legF: 1.38, kneeF: 1.55, legB: 1.74, kneeB: 1.94, wpn: -0.25 }),
        f(1.0, { bob: -3, lean: -0.2, head: -0.16, jaw: 0.8, armF: -1.52, foreF: -1.72, armB: 0.86, foreB: 0.56, legF: 1.34, kneeF: 1.52, legB: 1.78, kneeB: 1.98, wpn: -0.32 }),
      ], 'out'),
      cleave: P(0.34, false, [
        f(0.0, { bob: -3, lean: -0.2, head: -0.16, jaw: 0.8, armF: -1.52, foreF: -1.72, armB: 0.86, foreB: 0.56, legF: 1.34, kneeF: 1.52, legB: 1.78, kneeB: 1.98, wpn: -0.32 }),
        f(0.42, { bob: 4, lean: 0.58, head: 0.18, jaw: 1.0, armF: 0.34, foreF: 0.14, armB: 1.9, foreB: 1.68, legF: 1.02, kneeF: 1.28, legB: 1.98, kneeB: 2.22, wpn: 0.6 }),
        f(1.0, { bob: 1, lean: 0.44, head: 0.12, jaw: 0.7, armF: 0.68, foreF: 0.52, armB: 1.52, foreB: 1.36, legF: 1.14, kneeF: 1.38, legB: 1.9, kneeB: 2.14, wpn: 0.34 }),
      ], 'out'),
      chargeWindup: P(0.8, false, [
        f(0.0, { bob: 0, lean: 0.14, head: 0.05, jaw: 0.35, armF: 1.2, foreF: 1.02, armB: 1.26, foreB: 1.16, legF: 1.42, kneeF: 1.55, legB: 1.72, kneeB: 1.9, wpn: 0.18 }),
        f(0.5, { bob: 6, lean: 0.36, head: -0.16, jaw: 0.72, armF: 2.1, foreF: 2.3, armB: 0.64, foreB: 0.36, legF: 1.2, kneeF: 1.64, legB: 1.94, kneeB: 2.3, wpn: 0.22 }),
        f(1.0, { bob: 9, lean: 0.44, head: -0.22, jaw: 0.9, armF: 2.24, foreF: 2.44, armB: 0.36, foreB: 0.08, legF: 1.12, kneeF: 1.66, legB: 2.0, kneeB: 2.38, wpn: 0.2 }),
      ], 'out'),
      charge: P(0.34, true, [
        f(0.0, { bob: 2, lean: 0.72, head: -0.26, jaw: 0.9, armF: 2.26, foreF: 2.46, armB: 0.22, foreB: -0.02, legF: 0.94, kneeF: 1.32, legB: 2.2, kneeB: 2.52, wpn: 0.2 }),
        f(0.25, { bob: -3, lean: 0.76, head: -0.26, jaw: 0.85, armF: 2.3, foreF: 2.5, armB: 0.16, foreB: -0.08, legF: 1.36, kneeF: 2.06, legB: 1.84, kneeB: 2.52, wpn: 0.22 }),
        f(0.5, { bob: 2, lean: 0.72, head: -0.26, jaw: 0.9, armF: 2.26, foreF: 2.46, armB: 0.22, foreB: -0.02, legF: 2.2, kneeF: 2.52, legB: 0.94, kneeB: 1.32, wpn: 0.2 }),
        f(0.75, { bob: -3, lean: 0.76, head: -0.26, jaw: 0.85, armF: 2.3, foreF: 2.5, armB: 0.16, foreB: -0.08, legF: 1.84, kneeF: 2.52, legB: 1.36, kneeB: 2.06, wpn: 0.22 }),
        f(1.0, { bob: 2, lean: 0.72, head: -0.26, jaw: 0.9, armF: 2.26, foreF: 2.46, armB: 0.22, foreB: -0.02, legF: 0.94, kneeF: 1.32, legB: 2.2, kneeB: 2.52, wpn: 0.2 }),
      ]),
      slam: P(0.52, false, [
        f(0.0, { bob: -4, lean: -0.14, head: -0.2, jaw: 0.8, armF: -1.38, foreF: -1.52, armB: -1.26, foreB: -1.42, legF: 1.4, kneeF: 1.55, legB: 1.72, kneeB: 1.92, wpn: -0.25 }),
        f(0.42, { bob: 10, lean: 0.56, head: 0.2, jaw: 1.0, armF: 0.78, foreF: 0.56, armB: 0.84, foreB: 0.62, legF: 1.12, kneeF: 1.62, legB: 1.98, kneeB: 2.38, wpn: 0.25 }),
        f(1.0, { bob: 8, lean: 0.5, head: 0.16, jaw: 0.85, armF: 0.8, foreF: 0.58, armB: 0.86, foreB: 0.64, legF: 1.16, kneeF: 1.62, legB: 1.96, kneeB: 2.34, wpn: 0.22 }),
      ], 'out'),
      roar: P(0.82, false, [
        f(0.0, { bob: 2, lean: 0.16, head: 0.06, jaw: 0.4, armF: 1.2, foreF: 1.02, armB: 1.24, foreB: 1.14, legF: 1.44, kneeF: 1.56, legB: 1.7, kneeB: 1.84, wpn: 0.18 }),
        f(0.35, { bob: -3, lean: -0.16, head: -0.38, jaw: 1.0, armF: 0.32, foreF: -0.16, armB: 0.56, foreB: 0.14, legF: 1.4, kneeF: 1.54, legB: 1.74, kneeB: 1.9, wpn: 0.05 }),
        f(0.7, { bob: -2, lean: -0.12, head: -0.32, jaw: 0.95, armF: 0.38, foreF: -0.1, armB: 0.6, foreB: 0.18, legF: 1.42, kneeF: 1.55, legB: 1.72, kneeB: 1.88, wpn: 0.08 }),
        f(1.0, { bob: 1, lean: 0.1, head: 0.03, jaw: 0.45, armF: 1.1, foreF: 0.94, armB: 1.2, foreB: 1.1, legF: 1.48, kneeF: 1.56, legB: 1.66, kneeB: 1.74, wpn: 0.16 }),
      ], 'out'),
      hurt: P(0.28, false, [
        f(0.0, { bob: 1, lean: -0.08, head: -0.2, jaw: 0.55, armF: 0.94, foreF: 0.76, armB: 1.02, foreB: 0.9, legF: 1.42, kneeF: 1.55, legB: 1.74, kneeB: 1.92, wpn: 0.1 }),
        f(1.0, { bob: 0, lean: 0.1, head: 0.05, jaw: 0.28, armF: 1.2, foreF: 1.02, armB: 1.26, foreB: 1.16, legF: 1.5, kneeF: 1.56, legB: 1.65, kneeB: 1.72, wpn: 0.18 }),
      ], 'out'),
      stun: P(1.0, true, [
        f(0.0, { bob: 10, lean: 0.42, head: 0.42, jaw: 0.45, armF: 1.32, foreF: 1.12, armB: 1.36, foreB: 1.26, legF: 1.14, kneeF: 1.64, legB: 1.96, kneeB: 2.34, wpn: 0.28 }),
        f(0.5, { bob: 11.6, lean: 0.47, head: 0.5, jaw: 0.56, armF: 1.36, foreF: 1.16, armB: 1.4, foreB: 1.3, legF: 1.13, kneeF: 1.65, legB: 1.97, kneeB: 2.36, wpn: 0.3 }),
        f(1.0, { bob: 10, lean: 0.42, head: 0.42, jaw: 0.45, armF: 1.32, foreF: 1.12, armB: 1.36, foreB: 1.26, legF: 1.14, kneeF: 1.64, legB: 1.96, kneeB: 2.34, wpn: 0.28 }),
      ]),
      dead: P(0.95, false, [
        f(0.0, { bob: 1, lean: -0.1, head: -0.24, jaw: 0.7, armF: 0.9, foreF: 0.72, armB: 0.98, foreB: 0.86, legF: 1.42, kneeF: 1.55, legB: 1.74, kneeB: 1.92, wpn: 0.1 }),
        f(0.4, { bob: 8, lean: 0.34, head: 0.2, jaw: 0.85, rot: 0.52, armF: 0.7, foreF: 0.5, armB: 0.78, foreB: 0.58, legF: 1.22, kneeF: 1.72, legB: 1.9, kneeB: 2.3, wpn: 0.2 }),
        f(1.0, { bob: -2, lean: 0.06, head: 0.1, jaw: 0.8, rot: 1.36, armF: 0.3, foreF: 0.1, armB: 0.56, foreB: 0.34, legF: 1.36, kneeF: 1.62, legB: 1.84, kneeB: 2.06, wpn: 0.05 }),
      ], 'out'),
    },

    /* -------------------------- 疫变暴君 ---------------------------- */
    tyrant: {
      idle: P(2.2, true, [
        f(0.0, { bob: 0, lean: 0.12, head: 0.04, jaw: 0.2, armF: 1.12, foreF: 0.96, armB: 1.22, foreB: 1.08, legF: 1.5, kneeF: 1.56, legB: 1.65, kneeB: 1.72, core: 0.2 }),
        f(0.5, { bob: 3.6, lean: 0.18, head: 0.08, jaw: 0.42, armF: 1.05, foreF: 0.88, armB: 1.16, foreB: 1.0, legF: 1.48, kneeF: 1.58, legB: 1.66, kneeB: 1.76, core: 0.8 }),
        f(1.0, { bob: 0, lean: 0.12, head: 0.04, jaw: 0.2, armF: 1.12, foreF: 0.96, armB: 1.22, foreB: 1.08, legF: 1.5, kneeF: 1.56, legB: 1.65, kneeB: 1.72, core: 0.2 }),
      ]),
      walk: P(1.02, true, [
        f(0.0, { bob: 0, lean: 0.18, head: 0.04, jaw: 0.3, armF: 1.22, foreF: 1.06, armB: 1.0, foreB: 0.86, legF: 1.04, kneeF: 1.26, legB: 2.02, kneeB: 2.28, core: 0.3 }),
        f(0.25, { bob: -5, lean: 0.14, head: 0.07, jaw: 0.36, armF: 1.14, foreF: 0.98, armB: 1.1, foreB: 0.96, legF: 1.46, kneeF: 1.74, legB: 1.74, kneeB: 2.18, core: 0.5 }),
        f(0.5, { bob: 0, lean: 0.18, head: 0.04, jaw: 0.3, armF: 1.0, foreF: 0.84, armB: 1.26, foreB: 1.12, legF: 2.02, kneeF: 2.28, legB: 1.04, kneeB: 1.26, core: 0.3 }),
        f(0.75, { bob: -5, lean: 0.14, head: 0.07, jaw: 0.36, armF: 1.1, foreF: 0.94, armB: 1.16, foreB: 1.02, legF: 1.74, kneeF: 2.18, legB: 1.46, kneeB: 1.74, core: 0.5 }),
        f(1.0, { bob: 0, lean: 0.18, head: 0.04, jaw: 0.3, armF: 1.22, foreF: 1.06, armB: 1.0, foreB: 0.86, legF: 1.04, kneeF: 1.26, legB: 2.02, kneeB: 2.28, core: 0.3 }),
      ]),
      slamWindup: P(0.8, false, [
        f(0.0, { bob: 0, lean: 0.14, head: 0.04, jaw: 0.32, armF: 1.12, foreF: 0.96, armB: 1.2, foreB: 1.06, legF: 1.42, kneeF: 1.56, legB: 1.72, kneeB: 1.9, core: 0.4 }),
        f(0.55, { bob: -4, lean: -0.12, head: -0.2, jaw: 0.7, armF: -1.2, foreF: -1.46, armB: -1.05, foreB: -1.36, legF: 1.38, kneeF: 1.55, legB: 1.74, kneeB: 1.94, core: 0.9 }),
        f(1.0, { bob: -6, lean: -0.2, head: -0.26, jaw: 0.9, armF: -1.48, foreF: -1.66, armB: -1.3, foreB: -1.56, legF: 1.34, kneeF: 1.52, legB: 1.78, kneeB: 1.98, core: 1.0 }),
      ], 'out'),
      slam: P(0.48, false, [
        f(0.0, { bob: -6, lean: -0.2, head: -0.26, jaw: 0.9, armF: -1.48, foreF: -1.66, armB: -1.3, foreB: -1.56, legF: 1.34, kneeF: 1.52, legB: 1.78, kneeB: 1.98, core: 1.0 }),
        f(0.42, { bob: 11, lean: 0.56, head: 0.2, jaw: 1.0, armF: 0.78, foreF: 0.56, armB: 0.84, foreB: 0.62, legF: 1.1, kneeF: 1.62, legB: 1.98, kneeB: 2.4, core: 1.0 }),
        f(1.0, { bob: 9, lean: 0.5, head: 0.16, jaw: 0.85, armF: 0.8, foreF: 0.58, armB: 0.86, foreB: 0.64, legF: 1.14, kneeF: 1.62, legB: 1.96, kneeB: 2.36, core: 0.9 }),
      ], 'out'),
      barrageWindup: P(0.65, false, [
        f(0.0, { bob: 0, lean: 0.14, head: 0.04, jaw: 0.3, armF: 1.1, foreF: 0.94, armB: 1.2, foreB: 1.06, legF: 1.42, kneeF: 1.56, legB: 1.72, kneeB: 1.9, core: 0.4 }),
        f(0.55, { bob: -2, lean: -0.16, head: -0.42, jaw: 0.86, armF: 0.46, foreF: 0.14, armB: 0.86, foreB: 0.56, legF: 1.38, kneeF: 1.55, legB: 1.74, kneeB: 1.94, core: 1.0 }),
        f(1.0, { bob: -4, lean: -0.24, head: -0.52, jaw: 1.0, armF: 0.32, foreF: 0.0, armB: 0.96, foreB: 0.66, legF: 1.34, kneeF: 1.52, legB: 1.78, kneeB: 1.98, core: 1.0 }),
      ], 'out'),
      barrage: P(0.46, false, [
        f(0.0, { bob: -4, lean: -0.24, head: -0.52, jaw: 1.0, armF: 0.32, foreF: 0.0, armB: 0.96, foreB: 0.66, legF: 1.34, kneeF: 1.52, legB: 1.78, kneeB: 1.98, core: 1.0 }),
        f(0.4, { bob: 4, lean: 0.42, head: 0.32, jaw: 1.0, armF: 0.94, foreF: 0.72, armB: 1.5, foreB: 1.3, legF: 1.14, kneeF: 1.38, legB: 1.94, kneeB: 2.2, core: 0.8 }),
        f(1.0, { bob: 2, lean: 0.26, head: 0.14, jaw: 0.62, armF: 1.0, foreF: 0.84, armB: 1.34, foreB: 1.18, legF: 1.28, kneeF: 1.48, legB: 1.84, kneeB: 2.04, core: 0.6 }),
      ], 'out'),
      chargeWindup: P(0.8, false, [
        f(0.0, { bob: 0, lean: 0.14, head: 0.04, jaw: 0.3, armF: 1.12, foreF: 0.96, armB: 1.2, foreB: 1.06, legF: 1.42, kneeF: 1.56, legB: 1.72, kneeB: 1.9, core: 0.4 }),
        f(0.5, { bob: 7, lean: 0.36, head: -0.16, jaw: 0.78, armF: 0.56, foreF: 0.26, armB: 1.9, foreB: 1.74, legF: 1.2, kneeF: 1.66, legB: 1.94, kneeB: 2.32, core: 0.9 }),
        f(1.0, { bob: 10, lean: 0.44, head: -0.22, jaw: 0.95, armF: 0.3, foreF: 0.02, armB: 2.1, foreB: 1.94, legF: 1.12, kneeF: 1.68, legB: 2.0, kneeB: 2.4, core: 1.0 }),
      ], 'out'),
      charge: P(0.36, true, [
        f(0.0, { bob: 3, lean: 0.72, head: -0.26, jaw: 0.92, armF: 0.12, foreF: -0.1, armB: 2.22, foreB: 2.06, legF: 0.92, kneeF: 1.3, legB: 2.2, kneeB: 2.52, core: 0.8 }),
        f(0.25, { bob: -4, lean: 0.76, head: -0.26, jaw: 0.86, armF: 0.08, foreF: -0.14, armB: 2.28, foreB: 2.12, legF: 1.36, kneeF: 2.08, legB: 1.84, kneeB: 2.52, core: 0.7 }),
        f(0.5, { bob: 3, lean: 0.72, head: -0.26, jaw: 0.92, armF: 0.12, foreF: -0.1, armB: 2.22, foreB: 2.06, legF: 2.2, kneeF: 2.52, legB: 0.92, kneeB: 1.3, core: 0.8 }),
        f(0.75, { bob: -4, lean: 0.76, head: -0.26, jaw: 0.86, armF: 0.08, foreF: -0.14, armB: 2.28, foreB: 2.12, legF: 1.84, kneeF: 2.52, legB: 1.36, kneeB: 2.08, core: 0.7 }),
        f(1.0, { bob: 3, lean: 0.72, head: -0.26, jaw: 0.92, armF: 0.12, foreF: -0.1, armB: 2.22, foreB: 2.06, legF: 0.92, kneeF: 1.3, legB: 2.2, kneeB: 2.52, core: 0.8 }),
      ]),
      rain: P(0.85, false, [
        f(0.0, { bob: 0, lean: 0.14, head: 0.04, jaw: 0.4, armF: 1.1, foreF: 0.94, armB: 1.2, foreB: 1.06, legF: 1.42, kneeF: 1.56, legB: 1.72, kneeB: 1.9, core: 0.6 }),
        f(0.4, { bob: -4, lean: -0.14, head: -0.36, jaw: 0.9, armF: -0.86, foreF: -1.1, armB: -0.66, foreB: -0.94, legF: 1.38, kneeF: 1.54, legB: 1.74, kneeB: 1.94, core: 1.0 }),
        f(0.72, { bob: -5, lean: -0.18, head: -0.42, jaw: 1.0, armF: -0.94, foreF: -1.2, armB: -0.76, foreB: -1.02, legF: 1.36, kneeF: 1.53, legB: 1.76, kneeB: 1.96, core: 1.0 }),
        f(1.0, { bob: 1, lean: 0.16, head: 0.04, jaw: 0.5, armF: 1.0, foreF: 0.84, armB: 1.14, foreB: 1.0, legF: 1.46, kneeF: 1.56, legB: 1.68, kneeB: 1.8, core: 0.7 }),
      ], 'out'),
      roar: P(1.05, false, [
        f(0.0, { bob: 2, lean: 0.16, head: 0.06, jaw: 0.4, armF: 1.1, foreF: 0.94, armB: 1.2, foreB: 1.06, legF: 1.44, kneeF: 1.56, legB: 1.7, kneeB: 1.84, core: 0.5 }),
        f(0.32, { bob: -4, lean: -0.16, head: -0.38, jaw: 1.0, armF: 0.3, foreF: -0.16, armB: 0.56, foreB: 0.14, legF: 1.4, kneeF: 1.54, legB: 1.74, kneeB: 1.9, core: 1.0 }),
        f(0.7, { bob: -3, lean: -0.12, head: -0.32, jaw: 0.96, armF: 0.38, foreF: -0.08, armB: 0.62, foreB: 0.2, legF: 1.42, kneeF: 1.55, legB: 1.72, kneeB: 1.88, core: 1.0 }),
        f(1.0, { bob: 1, lean: 0.1, head: 0.03, jaw: 0.45, armF: 1.06, foreF: 0.9, armB: 1.18, foreB: 1.04, legF: 1.48, kneeF: 1.56, legB: 1.66, kneeB: 1.74, core: 0.6 }),
      ], 'out'),
      hurt: P(0.26, false, [
        f(0.0, { bob: 1, lean: 0.02, head: -0.16, jaw: 0.5, armF: 0.98, foreF: 0.82, armB: 1.1, foreB: 0.96, legF: 1.44, kneeF: 1.55, legB: 1.72, kneeB: 1.9, core: 0.7 }),
        f(1.0, { bob: 0, lean: 0.12, head: 0.04, jaw: 0.26, armF: 1.1, foreF: 0.94, armB: 1.2, foreB: 1.06, legF: 1.5, kneeF: 1.56, legB: 1.65, kneeB: 1.72, core: 0.3 }),
      ], 'out'),
      stun: P(1.05, true, [
        f(0.0, { bob: 12, lean: 0.42, head: 0.4, jaw: 0.45, armF: 1.24, foreF: 1.06, armB: 1.3, foreB: 1.16, legF: 1.12, kneeF: 1.64, legB: 1.98, kneeB: 2.36, core: 0.15 }),
        f(0.5, { bob: 13.8, lean: 0.47, head: 0.48, jaw: 0.56, armF: 1.28, foreF: 1.1, armB: 1.34, foreB: 1.2, legF: 1.11, kneeF: 1.65, legB: 1.99, kneeB: 2.38, core: 0.08 }),
        f(1.0, { bob: 12, lean: 0.42, head: 0.4, jaw: 0.45, armF: 1.24, foreF: 1.06, armB: 1.3, foreB: 1.16, legF: 1.12, kneeF: 1.64, legB: 1.98, kneeB: 2.36, core: 0.15 }),
      ]),
      dead: P(1.15, false, [
        f(0.0, { bob: 1, lean: 0.02, head: -0.2, jaw: 0.75, armF: 0.94, foreF: 0.78, armB: 1.06, foreB: 0.92, legF: 1.44, kneeF: 1.55, legB: 1.72, kneeB: 1.9, core: 0.8 }),
        f(0.38, { bob: 10, lean: 0.34, head: 0.18, jaw: 0.9, rot: 0.5, armF: 0.7, foreF: 0.5, armB: 0.78, foreB: 0.58, legF: 1.22, kneeF: 1.72, legB: 1.9, kneeB: 2.3, core: 0.5 }),
        f(1.0, { bob: -2, lean: 0.06, head: 0.1, jaw: 0.85, rot: 1.34, armF: 0.28, foreF: 0.08, armB: 0.52, foreB: 0.3, legF: 1.36, kneeF: 1.62, legB: 1.84, kneeB: 2.06, core: 0.1 }),
      ], 'out'),
    },
  };

  const CHARACTER_META = {
    player: {
      name: '渡鸦', role: '幸存者', tag: '默认手枪 · 枪械随装备切换 · 战术翻滚',
      desc: '零号疫区唯一的深入者。防毒面罩下是特制的战术目镜，橙色围巾是旧小队留下的最后标记。默认携带制式手枪；换装霰弹枪、冲锋枪或步枪后，手中枪械的外形与射击方式会同步改变。',
      sheetPoses: [
        { action: 'idle', label: '待机', time: 0.3 },
        { action: 'run', label: '奔跑', time: 0.1 },
        { action: 'jump', label: '跳跃', time: 0.2 },
        { action: 'dash', label: '翻滚', time: 0.1 },
        { action: 'hurt', label: '受击', time: 0.02 },
        { action: 'dead', label: '倒地', time: 0.7 },
      ],
    },
    shambler: {
      name: '蹒跚者', role: '普通感染者', tag: '近战 · 缓慢逼近',
      desc: '最常见的感染者。佝偻的脊背、拖行的脚步和永远合不拢的下颚，攻击前会高高举起双臂。',
      sheetPoses: [
        { action: 'idle', label: '待机', time: 0.2 },
        { action: 'walk', label: '蹒跚', time: 0.1 },
        { action: 'windup', label: '起手', time: 0.44 },
        { action: 'attack', label: '扑抓', time: 0.1 },
        { action: 'hurt', label: '受击', time: 0.02 },
        { action: 'dead', label: '倒地', time: 0.62 },
      ],
    },
    runner: {
      name: '疾行者', role: '敏捷感染者', tag: '突进 · 高速扑击',
      desc: '穿着破损病号服的感染者，四肢细长、脊椎外露。起手时会压低身体，随后像弹簧一样扑向猎物。',
      sheetPoses: [
        { action: 'idle', label: '待机', time: 0.1 },
        { action: 'run', label: '疾跑', time: 0.1 },
        { action: 'windup', label: '蓄力', time: 0.25 },
        { action: 'attack', label: '飞扑', time: 0.09 },
        { action: 'hurt', label: '受击', time: 0.02 },
        { action: 'dead', label: '倒地', time: 0.55 },
      ],
    },
    spitter: {
      name: '喷吐者', role: '远程感染者', tag: '酸液 · 保持距离',
      desc: '背部与腹腔长满发光毒囊的肥胖感染者。喷吐前会向后仰头、毒囊剧烈鼓胀，随后吐出腐蚀酸液。',
      sheetPoses: [
        { action: 'idle', label: '待机', time: 0.2 },
        { action: 'walk', label: '移动', time: 0.2 },
        { action: 'windup', label: '蓄毒', time: 0.6 },
        { action: 'attack', label: '喷吐', time: 0.11 },
        { action: 'hurt', label: '受击', time: 0.02 },
        { action: 'dead', label: '倒地', time: 0.65 },
      ],
    },
    butcher: {
      name: '屠夫', role: '小 Boss · 巢穴守卫', tag: '巨斧横扫 · 冲锋 · 震地',
      desc: '巢穴里最危险的变异体，围着染血围裙、手持半人高的砍骨刀。冲锋撞墙后会陷入眩晕，那是它最大的破绽。',
      sheetPoses: [
        { action: 'idle', label: '待机', time: 0.3 },
        { action: 'walk', label: '重步', time: 0.1 },
        { action: 'windup', label: '举刀', time: 0.55 },
        { action: 'cleave', label: '横扫', time: 0.14 },
        { action: 'charge', label: '冲锋', time: 0.08 },
        { action: 'dead', label: '倒地', time: 0.95 },
      ],
    },
    tyrant: {
      name: '疫变暴君 · 零号', role: '大 Boss · 零号疫源', tag: '震地 · 酸液弹幕 · 酸雨 · 狂暴',
      desc: '与反应堆核心融合的零号感染者，胸腔里的橙红核心是整片疫区的能量源。半血后进入狂暴形态，攻击频率与范围全面提升。',
      sheetPoses: [
        { action: 'idle', label: '待机', time: 0.3 },
        { action: 'walk', label: '重步', time: 0.1 },
        { action: 'slamWindup', label: '举拳', time: 0.8 },
        { action: 'slam', label: '震地', time: 0.2 },
        { action: 'barrage', label: '喷吐', time: 0.18 },
        { action: 'dead', label: '倒地', time: 1.15 },
      ],
    },
  };

  const DIMS = {
    player: { thigh: 14, shin: 14, torso: 25, headR: 10, upper: 12.5, fore: 12.5, shoulderW: 12, hipW: 8 },
    shambler: { thigh: 13, shin: 13, torso: 25, headR: 10, upper: 12, fore: 12, shoulderW: 12, hipW: 8 },
    runner: { thigh: 14, shin: 14, torso: 22, headR: 9, upper: 14, fore: 14, shoulderW: 9, hipW: 6 },
    spitter: { thigh: 10, shin: 10, torso: 22, headR: 9.5, upper: 11, fore: 11, shoulderW: 17, hipW: 14 },
    butcher: { thigh: 30, shin: 28, torso: 52, headR: 15, upper: 28, fore: 28, shoulderW: 30, hipW: 20 },
    tyrant: { thigh: 44, shin: 42, torso: 82, headR: 20, upper: 44, fore: 42, shoulderW: 46, hipW: 30 },
  };

  /* ================================================================== */
  /* 二、姿势采样与骨架                                                    */
  /* ================================================================== */
  function samplePose(charId, action, time) {
    const defs = ACTIONS[charId] || ACTIONS.shambler;
    const def = defs[action] || defs.idle;
    let u;
    if (def.loop) u = (((time % def.dur) + def.dur) % def.dur) / def.dur;
    else u = clamp(time / def.dur, 0, 1);
    const fr = def.frames;
    let i = 0;
    while (i < fr.length - 2 && u > fr[i + 1].t) i++;
    const a = fr[i], b = fr[i + 1] || fr[i];
    let k = b.t > a.t ? (u - a.t) / (b.t - a.t) : 0;
    k = clamp(k, 0, 1);
    if (def.ease === 'out') k = 1 - Math.pow(1 - k, 2.2);
    else if (def.ease === 'in') k = Math.pow(k, 1.8);
    const out = {};
    const keys = new Set(Object.keys(DEFAULT_POSE).concat(Object.keys(a), Object.keys(b)));
    keys.forEach((key) => {
      const av = a[key] !== undefined ? a[key] : (DEFAULT_POSE[key] || 0);
      const bv = b[key] !== undefined ? b[key] : (DEFAULT_POSE[key] || 0);
      out[key] = av + (bv - av) * k;
    });
    return out;
  }
  function getActionDuration(charId, action) {
    const defs = ACTIONS[charId] || ACTIONS.shambler;
    const def = defs[action] || defs.idle;
    return def.dur;
  }
  function getActionLoop(charId, action) {
    const defs = ACTIONS[charId] || ACTIONS.shambler;
    const def = defs[action] || defs.idle;
    return !!def.loop;
  }

  function polar(origin, angle, len) {
    return { x: origin.x + Math.cos(angle) * len, y: origin.y + Math.sin(angle) * len };
  }

  function buildRig(pose, d) {
    const legLen = d.thigh + d.shin;
    const hip = { x: 0, y: -legLen + pose.bob };
    const lean = pose.lean;
    const neck = { x: hip.x + Math.sin(lean) * d.torso, y: hip.y - Math.cos(lean) * d.torso };
    const ha = lean + pose.head;
    const head = {
      x: neck.x + Math.sin(ha) * (d.headR + 2.5),
      y: neck.y - Math.cos(ha) * (d.headR + 2.5),
    };
    const perp = { x: Math.cos(lean), y: Math.sin(lean) };
    const tp = (u, v) => ({
      x: hip.x + (neck.x - hip.x) * u + perp.x * v,
      y: hip.y + (neck.y - hip.y) * u + perp.y * v,
    });
    const hipF = { x: hip.x + 1.5, y: hip.y };
    const hipB = { x: hip.x - 1.5, y: hip.y };
    const kneeF = polar(hipF, pose.legF, d.thigh);
    const ankleF = polar(kneeF, pose.kneeF, d.shin);
    const kneeB = polar(hipB, pose.legB, d.thigh);
    const ankleB = polar(kneeB, pose.kneeB, d.shin);
    const shF = tp(0.88, d.shoulderW * 0.42);
    const shB = tp(0.9, -d.shoulderW * 0.42);
    const elbowF = polar(shF, pose.armF, d.upper);
    const handF = polar(elbowF, pose.foreF, d.fore);
    const elbowB = polar(shB, pose.armB, d.upper);
    const handB = polar(elbowB, pose.foreB, d.fore);
    return {
      hip, neck, head, ha, lean, perp, tp,
      hipF, hipB, kneeF, ankleF, kneeB, ankleB,
      shF, shB, elbowF, handF, elbowB, handB,
    };
  }

  /* ================================================================== */
  /* 三、矢量绘制基础工具                                                  */
  /* ================================================================== */
  const _tintCache = new Map();
  function hexToRgb(hex) {
    let h = hex.replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }
  function mixHex(a, b, t) {
    const key = a + b + t.toFixed(2);
    let v = _tintCache.get(key);
    if (v) return v;
    const ca = hexToRgb(a), cb = hexToRgb(b);
    const r = Math.round(ca[0] + (cb[0] - ca[0]) * t);
    const g = Math.round(ca[1] + (cb[1] - ca[1]) * t);
    const bl = Math.round(ca[2] + (cb[2] - ca[2]) * t);
    v = '#' + ((1 << 24) + (r << 16) + (g << 8) + bl).toString(16).slice(1);
    _tintCache.set(key, v);
    return v;
  }
  function tintFn(o) {
    const f = clamp(o.flash || 0, 0, 1) * 0.82;
    if (f <= 0.01) return (c) => c;
    return (c) => mixHex(c, '#ffffff', f);
  }

  function pathPoly(ctx, pts) {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
  }
  function poly(ctx, pts, fill, stroke, lw) {
    pathPoly(ctx, pts);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 2.5; ctx.lineJoin = 'round'; ctx.stroke(); }
  }
  function rrPath(ctx, x, y, w, h, r) {
    r = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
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
  }
  function rr(ctx, x, y, w, h, r, fill, stroke, lw) {
    rrPath(ctx, x, y, w, h, r);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 2.5; ctx.lineJoin = 'round'; ctx.stroke(); }
  }
  function circ(ctx, x, y, r, fill, stroke, lw) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 2.5; ctx.stroke(); }
  }
  function ell(ctx, x, y, rx, ry, rot, fill, stroke, lw) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rot || 0, 0, Math.PI * 2);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 2.5; ctx.stroke(); }
  }
  function limb(ctx, pts, w, fill, outlineW, outlineCol) {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.strokeStyle = outlineCol || OUT;
    ctx.lineWidth = w + (outlineW === undefined ? 3 : outlineW);
    ctx.stroke();
    ctx.strokeStyle = fill;
    ctx.lineWidth = w;
    ctx.stroke();
  }
  function glow(ctx, x, y, r, rgba) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rgba);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  function drawFoot(ctx, ankle, dir, color, T, big) {
    const len = big || 7;
    limb(ctx, [{ x: ankle.x - 2, y: ankle.y - 1 }, { x: ankle.x + len, y: ankle.y + 1.5 }], big ? 8 : 5.5, color, 3);
  }
  function drawClaws(ctx, hand, angle, len, color) {
    for (let i = -1; i <= 1; i++) {
      const a = angle + i * 0.28;
      const tip = { x: hand.x + Math.cos(a) * len, y: hand.y + Math.sin(a) * len };
      limb(ctx, [hand, tip], 1.6, color, 1.8);
    }
  }
  function solveArm(shoulder, target, l1, l2, bend) {
    let dx = target.x - shoulder.x, dy = target.y - shoulder.y;
    let d = Math.hypot(dx, dy);
    d = clamp(d, Math.abs(l1 - l2) + 1, l1 + l2 - 0.5);
    const base = Math.atan2(dy, dx);
    const cosA = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1);
    const a1 = base + bend * Math.acos(cosA);
    const elbow = { x: shoulder.x + Math.cos(a1) * l1, y: shoulder.y + Math.sin(a1) * l1 };
    const hand = { x: shoulder.x + dx * (d / Math.max(0.001, Math.hypot(dx, dy))), y: shoulder.y + dy * (d / Math.max(0.001, Math.hypot(dx, dy))) };
    // 目标可能超出臂长，hand 沿 shoulder->target 方向截断
    const tl = Math.hypot(dx, dy) || 1;
    hand.x = shoulder.x + dx / tl * d;
    hand.y = shoulder.y + dy / tl * d;
    return { elbow, hand };
  }

  /* ================================================================== */
  /* 四、角色绘制                                                         */
  /* ================================================================== */
  /* ---------- 枪械外形：原点在枪身基准点，+x 为枪口方向 ---------- */
  function drawGunPistol(ctx, T, accent) {
    const metal = T('#334854'), metalL = T('#5c6e78'), dark = T('#18242c'), grip = T('#16222b');
    // 握把与防滑纹
    poly(ctx, [{ x: 7, y: 2.5 }, { x: 14.5, y: 2.5 }, { x: 12.8, y: 17 }, { x: 5.2, y: 16 }], grip, OUT, 2.4);
    for (let i = 0; i < 3; i++) limb(ctx, [{ x: 7.6 + i * 1.7, y: 6 + i * 2.4 }, { x: 12.4 + i * 0.9, y: 6.4 + i * 2.4 }], 1.2, T('#2b3a44'), 0.5, T('#2b3a44'));
    // 扳机护圈
    ctx.beginPath(); ctx.moveTo(13.5, 3.2); ctx.quadraticCurveTo(20, 9.5, 13.8, 9.2); ctx.strokeStyle = OUT; ctx.lineWidth = 3.4; ctx.stroke();
    ctx.strokeStyle = metalL; ctx.lineWidth = 1.6; ctx.stroke();
    // 套筒座
    rr(ctx, 1, -1, 22, 5.6, 2, metal, OUT, 2.2);
    // 套筒
    rr(ctx, -2, -7.2, 30.5, 7, 2.2, metalL, OUT, 2.4);
    for (let i = 0; i < 3; i++) limb(ctx, [{ x: 0.8 + i * 2.2, y: -6 }, { x: 1.8 + i * 2.2, y: -1.8 }], 1.2, T('#1a2730'), 0.5, T('#1a2730'));
    rr(ctx, 8, -6, 8, 2.4, 1, T('#0c151b'), null);
    // 稀有度色条与枪灯
    rr(ctx, 18, -5.2, 7.5, 1.8, 0.9, accent, null);
    circ(ctx, 27.2, -5.2, 1.1, accent, null);
    // 准星
    rr(ctx, 23.2, -9.2, 2, 2.2, 0.6, T('#1b2830'), OUT, 1.2);
    rr(ctx, 0.2, -9, 2.4, 2, 0.6, T('#1b2830'), OUT, 1.2);
    // 枪口
    rr(ctx, 27.5, -6, 4.2, 5, 1.3, T('#1a242c'), OUT, 1.8);
    rr(ctx, 30.2, -4.8, 1.2, 2.6, 0.5, '#0a1116', null);
  }
  function drawGunSmg(ctx, T, accent) {
    const metal = T('#334854'), metalL = T('#5c6e78'), dark = T('#18242c'), grip = T('#142029');
    // 折叠枪托
    limb(ctx, [{ x: -13, y: -2.5 }, { x: -4, y: -1.8 }, { x: 1, y: -1.8 }], 3.2, metal, 2.6);
    rr(ctx, -16, -6.5, 4.2, 11.5, 1.5, dark, OUT, 2.2);
    // 机匣
    rr(ctx, 0, -5.6, 24, 10.2, 2.4, metal, OUT, 2.4);
    // 顶部导轨 + 红点镜
    rr(ctx, 3, -8.4, 16, 2.8, 1.1, dark, OUT, 1.8);
    rr(ctx, 10, -12, 6.2, 4.2, 1.4, T('#1b2830'), OUT, 1.8);
    circ(ctx, 14.8, -9.9, 1.3, accent, null);
    // 枪管护套
    rr(ctx, 22, -4.8, 15, 6.4, 2.2, T('#1b2a33'), OUT, 2.2);
    for (let i = 0; i < 3; i++) rr(ctx, 24.5 + i * 4, -2.8, 2.2, 2.2, 0.8, T('#0b1318'), null);
    // 枪管与枪口
    rr(ctx, 35, -3, 6.2, 3.2, 1.2, metalL, OUT, 1.9);
    rr(ctx, 39.5, -4, 3.2, 5.2, 1.1, dark, OUT, 1.8);
    // 长弹匣
    poly(ctx, [{ x: 8.5, y: 4.2 }, { x: 15, y: 4.2 }, { x: 17.4, y: 22.5 }, { x: 11.2, y: 23.5 }], dark, OUT, 2.2);
    rr(ctx, 11.2, 14.2, 6.2, 2.4, 1, accent, null);
    // 握把与扳机护圈
    poly(ctx, [{ x: 2, y: 4 }, { x: 7.6, y: 4 }, { x: 9.2, y: 13.2 }, { x: 4.4, y: 13.8 }], grip, OUT, 2.1);
    ctx.beginPath(); ctx.moveTo(8, 4.5); ctx.quadraticCurveTo(12.5, 9.5, 8.5, 9.5); ctx.strokeStyle = OUT; ctx.lineWidth = 2.8; ctx.stroke();
    // 前握把
    rr(ctx, 15.2, 3.6, 4.4, 7.6, 1.6, grip, OUT, 1.9);
    rr(ctx, 3.5, -4.2, 10, 1.8, 0.9, accent, null);
  }
  function drawGunShotgun(ctx, T, accent) {
    const metal = T('#3a4a52'), metalL = T('#6b7c84'), dark = T('#1a242c'), wood = T('#5a3a26'), woodD = T('#3d2719'), grip = T('#2a1e17');
    // 木质枪托
    poly(ctx, [{ x: -18, y: 0 }, { x: -6, y: -1.8 }, { x: 2, y: -1.8 }, { x: 2, y: 7.4 }, { x: -6, y: 7.4 }, { x: -12, y: 11.6 }, { x: -18, y: 10.4 }], wood, OUT, 2.5);
    limb(ctx, [{ x: -6, y: 0.5 }, { x: -7, y: 6 }], 1.4, woodD, 0.6, woodD);
    rr(ctx, -19.5, -1, 4, 12.4, 1.5, T('#141c22'), OUT, 2.2);
    // 机匣
    rr(ctx, 0, -6, 22, 11, 2.6, metal, OUT, 2.4);
    rr(ctx, 3, -4.4, 11, 1.8, 0.9, accent, null);
    // 粗枪管与散热肋
    rr(ctx, 20, -5.4, 28, 5, 2, metalL, OUT, 2.3);
    rr(ctx, 20, -6.8, 27, 1.6, 0.8, dark, OUT, 1.5);
    // 弹仓管
    rr(ctx, 21, 0.2, 24, 4.2, 1.7, dark, OUT, 2.1);
    rr(ctx, 43, 0.8, 3.4, 3, 1, metalL, null);
    // 泵动护木
    rr(ctx, 16, 0.6, 13.4, 6.6, 2.3, wood, OUT, 2.3);
    for (let i = 0; i < 4; i++) limb(ctx, [{ x: 18.2 + i * 3, y: 2 }, { x: 18.6 + i * 3, y: 5.8 }], 1.2, woodD, 0.5, woodD);
    // 枪口制退器
    rr(ctx, 46, -6.4, 5, 6.2, 1.5, dark, OUT, 2.1);
    rr(ctx, 48, -4.8, 2.2, 3, 0.8, '#0a1116', null);
    // 鬼环照门
    circ(ctx, 17.5, -9.2, 2.6, null, dark, 2);
    // 弹壳挂架
    rr(ctx, 4.2, 2.6, 2.6, 7, 1, T('#d94a3a'), OUT, 1.4);
    rr(ctx, 7.6, 2.6, 2.6, 7, 1, T('#d9a43a'), OUT, 1.4);
    // 握把与扳机护圈
    poly(ctx, [{ x: 5.5, y: 4.5 }, { x: 11, y: 4.5 }, { x: 12.6, y: 13 }, { x: 8, y: 13.6 }], grip, OUT, 2.1);
    ctx.beginPath(); ctx.moveTo(11, 5); ctx.quadraticCurveTo(15.6, 9.8, 11.6, 9.8); ctx.strokeStyle = OUT; ctx.lineWidth = 2.8; ctx.stroke();
  }
  function drawGunRifle(ctx, T, accent) {
    const metal = T('#334854'), metalL = T('#5c6e78'), dark = T('#18242c'), grip = T('#142029');
    // 枪托
    poly(ctx, [{ x: -18, y: 0 }, { x: -6, y: -1.8 }, { x: 2, y: -1.8 }, { x: 2, y: 7.2 }, { x: -7, y: 7.2 }, { x: -13, y: 10.8 }, { x: -18, y: 9.2 }], T('#26343d'), OUT, 2.5);
    // 枪管与枪口
    rr(ctx, 36, -3.3, 14, 3.8, 1.4, metalL, OUT, 2);
    rr(ctx, 49, -4.2, 5.4, 5.8, 1.6, dark, OUT, 2.1);
    // 护木与散热槽
    rr(ctx, 17, -4.6, 21, 8.4, 2.4, T('#1b2a33'), OUT, 2.3);
    for (let i = 0; i < 3; i++) limb(ctx, [{ x: 22 + i * 4.6, y: -2.4 }, { x: 24 + i * 4.6, y: 2.2 }], 1.3, T('#0c151b'), 0.6, T('#0c151b'));
    // 机匣
    rr(ctx, 0, -5.2, 27, 9.6, 2.6, metal, OUT, 2.4);
    rr(ctx, 4.5, -3.8, 16, 2.1, 1, accent, null);
    // 弹匣
    poly(ctx, [{ x: 10.5, y: 4.2 }, { x: 17.4, y: 4.2 }, { x: 20.4, y: 17 }, { x: 13.4, y: 18 }], T('#24333c'), OUT, 2.2);
    // 握把与扳机护圈
    poly(ctx, [{ x: 3.8, y: 4 }, { x: 9, y: 4 }, { x: 10.9, y: 12.6 }, { x: 6.8, y: 13.5 }], grip, OUT, 2.1);
    ctx.beginPath(); ctx.moveTo(9.2, 4.6); ctx.quadraticCurveTo(14, 9.6, 9.8, 9.6); ctx.strokeStyle = OUT; ctx.lineWidth = 2.8; ctx.stroke();
    // 瞄准镜
    rr(ctx, 5.5, -10, 15, 5.2, 2, T('#19252d'), OUT, 2.1);
    circ(ctx, 19.2, -7.4, 2.1, accent, OUT, 1.2);
    rr(ctx, 8.5, -5.2, 3, 1.4, 0.5, T('#0e181f'), null);
    rr(ctx, 15.5, -5.2, 3, 1.4, 0.5, T('#0e181f'), null);
    // 准星
    poly(ctx, [{ x: 43.2, y: -4.4 }, { x: 44.8, y: -7.4 }, { x: 46.4, y: -4.4 }], dark, OUT, 1.5);
    // 前握把
    rr(ctx, 18.2, 3.8, 4.2, 6.6, 1.6, grip, OUT, 1.9);
  }
  function drawGunShape(ctx, gunId, T, accent) {
    if (gunId === 'shotgun') drawGunShotgun(ctx, T, accent);
    else if (gunId === 'smg') drawGunSmg(ctx, T, accent);
    else if (gunId === 'rifle') drawGunRifle(ctx, T, accent);
    else drawGunPistol(ctx, T, accent);
  }

  function drawPlayer(ctx, p, o) {
    const d = DIMS.player;
    const r = buildRig(p, d);
    const T = tintFn(o);
    const clock = o.clock || 0;
    const action = o.action || 'idle';
    let aim = o.aimAngle === undefined ? 0 : o.aimAngle;
    const facing = o.facing || 1;
    const localAim = facing === 1 ? aim : Math.PI - aim;
    const dx = Math.cos(localAim), dy = Math.sin(localAim);
    const px = -dy, py = dx;
    const kick = (o.kick || 0) * 4;
    const dead = action === 'dead';
    const gunId = C.GUNS[o.gunType] ? o.gunType : 'pistol';
    const gun = C.GUNS[gunId];
    const accent = o.gunRarity === 'purple' ? '#d8b4fe' : gun.accent;

    // 枪身基准点与双手 IK 目标（不同枪械的握持点不同）
    const g0 = { x: r.shF.x + dx * (2 - kick) + px * 4, y: r.shF.y + dy * (2 - kick) + py * 4 };
    const G = { x: g0.x + dx * gun.gripX + px * gun.gripY, y: g0.y + dy * gun.gripX + py * gun.gripY };
    const F = { x: g0.x + dx * gun.foreX + px * gun.foreY, y: g0.y + dy * gun.foreX + py * gun.foreY };
    const armFront = dead ? { elbow: r.elbowF, hand: r.handF } : solveArm(r.shF, G, d.upper, d.fore, 1);
    const armBack = dead ? { elbow: r.elbowB, hand: r.handB } : solveArm(r.shB, F, d.upper, d.fore, 1);

    // 1) 围巾尾巴（在身体后方飘动）
    const wave = Math.sin(clock * 6.4 + 0.4);
    const wave2 = Math.sin(clock * 8.1 + 1.3);
    const amp = (action === 'run' ? 6 : action === 'dash' ? 8 : 4) + Math.abs(wave) * 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(r.neck.x - 2, r.neck.y + 4);
    ctx.bezierCurveTo(r.neck.x - 13, r.neck.y + 1 + wave * amp, r.neck.x - 25, r.neck.y + 13 - wave * amp, r.neck.x - 42, r.neck.y + 4 + wave2 * amp * 1.2);
    ctx.strokeStyle = OUT; ctx.lineWidth = 10; ctx.stroke();
    ctx.strokeStyle = T('#e9622e'); ctx.lineWidth = 6.2; ctx.stroke();
    ctx.strokeStyle = T('#ff9a52'); ctx.lineWidth = 2; ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(r.neck.x - 2, r.neck.y + 6);
    ctx.bezierCurveTo(r.neck.x - 11, r.neck.y + 7 - wave * amp * 0.6, r.neck.x - 21, r.neck.y + 16 + wave * amp * 0.5, r.neck.x - 32, r.neck.y + 12 - wave2 * amp);
    ctx.strokeStyle = OUT; ctx.lineWidth = 8; ctx.stroke();
    ctx.strokeStyle = T('#d45224'); ctx.lineWidth = 4.6; ctx.stroke();

    // 2) 背包
    const pack = r.tp(0.42, -d.hipW - 5);
    ctx.save();
    ctx.translate(pack.x, pack.y);
    ctx.rotate(r.lean);
    rr(ctx, -12, -13, 17, 28, 5, T('#26333a'), OUT, 3);
    rr(ctx, -9, -7, 9, 10, 2.5, T('#34464f'), null);
    rr(ctx, -8, 6, 10, 5, 1.5, T('#1b262c'), null);
    circ(ctx, -3.5, -2, 2.4, T('#7defff'), OUT, 1.4);
    glow(ctx, -3.5, -2, 9, 'rgba(90,225,255,.35)');
    ctx.restore();

    // 3) 后腿 / 前腿
    const pantsB = T('#162430'), pantsF = T('#223646'), boot = T('#0b1118');
    limb(ctx, [r.hipB, r.kneeB, r.ankleB], 8.6, pantsB, 3.2);
    drawFoot(ctx, r.ankleB, 1, boot, T);
    circ(ctx, r.kneeB.x, r.kneeB.y, 4.6, T('#2c3d49'), OUT, 2);
    limb(ctx, [r.hipF, r.kneeF, r.ankleF], 9.2, pantsF, 3.2);
    drawFoot(ctx, r.ankleF, 1, boot, T);
    circ(ctx, r.kneeF.x, r.kneeF.y, 5, T('#3d5564'), OUT, 2);
    // 大腿枪套
    const hol = { x: (r.hipF.x + r.kneeF.x) / 2, y: (r.hipF.y + r.kneeF.y) / 2 };
    ctx.save(); ctx.translate(hol.x + 3, hol.y); ctx.rotate(Math.atan2(r.kneeF.y - r.hipF.y, r.kneeF.x - r.hipF.x) - Math.PI / 2);
    rr(ctx, -4, -3, 8, 12, 2, T('#121b23'), OUT, 2);
    ctx.restore();

    // 4) 躯干
    const torsoPts = [
      r.tp(0.0, -d.hipW), r.tp(0.0, d.hipW),
      r.tp(0.9, d.shoulderW * 0.95), r.tp(1.04, d.shoulderW * 0.55),
      r.tp(1.04, -d.shoulderW * 0.55), r.tp(0.9, -d.shoulderW * 0.95),
    ];
    poly(ctx, torsoPts, T('#1b3743'), OUT, 3.2);
    // 胸甲
    const plate = [r.tp(0.3, -7), r.tp(0.84, -9), r.tp(0.92, 4), r.tp(0.78, 10), r.tp(0.28, 8)];
    poly(ctx, plate, T('#2b4d5c'), OUT, 2.4);
    // 胸甲高光与细节
    limb(ctx, [r.tp(0.42, -4), r.tp(0.74, -5.5)], 1.8, T('#4e7888'), 0.6, T('#4e7888'));
    rr(ctx, 0, 0, 1, 1, 0, null, null);
    // 斜挎橙色背带
    limb(ctx, [r.tp(0.98, -8), r.tp(0.18, 8)], 3.8, T('#e9622e'), 2.2);
    // 腰带与腰包
    limb(ctx, [r.tp(0.06, -d.hipW), r.tp(0.06, d.hipW)], 4.2, T('#101820'), 2);
    const buckle = r.tp(0.06, 3);
    rr(ctx, buckle.x - 2.5, buckle.y - 2.5, 5, 5, 1.2, T('#f0b23e'), OUT, 1.4);
    const pouch = r.tp(0.1, -6);
    rr(ctx, pouch.x - 4, pouch.y - 1, 8, 9, 2.2, T('#2a3943'), OUT, 2);

    // 5) 后臂（较暗，先画在躯干前侧）
    limb(ctx, [r.shB, armBack.elbow, armBack.hand], 6.4, T('#132a35'), 3);
    circ(ctx, armBack.hand.x, armBack.hand.y, 3.6, T('#0d151c'), OUT, 1.8);

    // 6) 头部
    ctx.save();
    ctx.translate(r.head.x, r.head.y);
    ctx.rotate(r.ha);
    // 兜帽
    ell(ctx, -1.5, -0.5, 12.2, 12.6, 0, T('#142c37'), OUT, 3.2);
    // 面部
    ell(ctx, 3.2, 1.5, 7.4, 8.2, 0, T('#d8b59b'), OUT, 2.4);
    // 兜帽边缘
    ctx.beginPath();
    ctx.arc(-1.2, -0.6, 10.4, -1.15, 0.85);
    ctx.strokeStyle = T('#2c5362'); ctx.lineWidth = 2.6; ctx.lineCap = 'round'; ctx.stroke();
    // 护目镜发光
    glow(ctx, 5.5, -1.2, 13, 'rgba(86,228,255,.35)');
    rr(ctx, -0.8, -4.2, 12, 5.4, 2.4, T('#0b1d26'), OUT, 2);
    rr(ctx, 0.8, -3.1, 8.6, 3.2, 1.5, T('#63e8ff'), null);
    rr(ctx, 2.2, -2.6, 4.2, 1.1, 0.5, '#eafcff', null);
    // 呼吸面罩
    rr(ctx, 1.2, 3.2, 9, 6.8, 2.4, T('#1c2a33'), OUT, 2);
    circ(ctx, 8.3, 6.1, 2.2, T('#3f5d6b'), OUT, 1.2);
    // 兜帽顶部小灯
    rr(ctx, -5.5, -11.5, 5, 4, 1.5, T('#263d49'), OUT, 1.6);
    ctx.restore();

    // 7) 当前武器（手枪 / 霰弹枪 / 冲锋枪 / 步枪，沿瞄准方向旋转；倒地时武器脱手不画）
    if (!dead) {
      ctx.save();
      ctx.translate(g0.x, g0.y);
      ctx.rotate(localAim);
      drawGunShape(ctx, gunId, T, T(accent));
      ctx.restore();
    }

    // 8) 前臂与手套（压在枪身上；倒地时自然摊开）
    limb(ctx, [r.shF, armFront.elbow, armFront.hand], 7, T('#224350'), 3);
    if (!dead) {
      // 前臂橙色谱带
      const bandP = { x: (armFront.elbow.x * 0.35 + armFront.hand.x * 0.65), y: (armFront.elbow.y * 0.35 + armFront.hand.y * 0.65) };
      circ(ctx, bandP.x, bandP.y, 3.8, T('#e9622e'), OUT, 1.8);
    }
    circ(ctx, armFront.hand.x, armFront.hand.y, 3.9, T('#0d161d'), OUT, 1.9);
    // 肩甲
    circ(ctx, r.shF.x - 1, r.shF.y + 1, 6.6, T('#2c4d5c'), OUT, 2.4);
  }

  function drawShambler(ctx, p, o) {
    const d = DIMS.shambler;
    const r = buildRig(p, d);
    const T = tintFn(o);
    const clock = o.clock || 0;
    const skin = T('#8ea77a'), skinD = T('#6d8660'), cloth = T('#6b5a4b'), clothD = T('#493d34');
    const pants = T('#3c4048'), pantsD = T('#282c33'), blood = T('#6e2024');
    const eye = T('#e2ff58');

    // 后臂
    limb(ctx, [r.shB, r.elbowB, r.handB], 6.4, skinD, 3);
    drawClaws(ctx, r.handB, p.foreB, 5, T('#c9c0a8'));

    // 后腿 / 前腿（前腿小腿裸露）
    limb(ctx, [r.hipB, r.kneeB], 9.4, pantsD, 3.2);
    limb(ctx, [r.kneeB, r.ankleB], 7.6, pantsD, 3);
    drawFoot(ctx, r.ankleB, 1, T('#2b2a28'), T, 6.5);
    limb(ctx, [r.hipF, r.kneeF], 9.8, pants, 3.2);
    limb(ctx, [r.kneeF, r.ankleF], 7.2, skinD, 3);
    drawFoot(ctx, r.ankleF, 1, T('#77705f'), T, 7);

    // 躯干：破烂外套 + 内衫
    const body = [
      r.tp(0.0, -d.hipW), r.tp(0.0, d.hipW),
      r.tp(0.86, d.shoulderW * 0.95), r.tp(1.02, d.shoulderW * 0.52),
      r.tp(1.02, -d.shoulderW * 0.52), r.tp(0.86, -d.shoulderW * 0.95),
    ];
    poly(ctx, body, cloth, OUT, 3.2);
    // 内衫破口
    poly(ctx, [r.tp(0.28, -2), r.tp(0.9, -3), r.tp(0.82, 8), r.tp(0.5, 5), r.tp(0.26, 8)], T('#a39a86'), OUT, 2);
    // 血渍
    ell(ctx, r.tp(0.55, 3).x, r.tp(0.55, 3).y, 5.5, 3.8, 0.4, blood, null);
    ell(ctx, r.tp(0.34, -4).x, r.tp(0.34, -4).y, 3.4, 2.4, -0.3, blood, null);
    // 外翻的破布条
    poly(ctx, [r.tp(0.74, -10), r.tp(0.9, -11), r.tp(0.66, -15)], clothD, OUT, 2);
    poly(ctx, [r.tp(0.2, 8), r.tp(0.02, 12), r.tp(0.3, 11)], clothD, OUT, 2);

    // 脖子
    limb(ctx, [r.tp(0.98, 0), { x: r.head.x - 1, y: r.head.y + 5 }], 6.4, skinD, 2.6);

    // 头
    ctx.save();
    ctx.translate(r.head.x, r.head.y);
    ctx.rotate(r.ha);
    // 颅骨
    ell(ctx, 0, 0, 10.6, 11.2, 0, skin, OUT, 3);
    // 头发残片
    poly(ctx, [{ x: -9, y: -4 }, { x: -4, y: -11 }, { x: 1, y: -10.5 }, { x: -1, y: -6 }, { x: -5, y: -3 }], T('#3a332c'), OUT, 1.6);
    // 耳朵
    circ(ctx, -4.2, 1, 2.6, skinD, OUT, 1.6);
    // 眼窝
    ell(ctx, 3.2, -2.4, 4.2, 3.6, -0.15, T('#26301f'), OUT, 1.4);
    ell(ctx, 8.4, -1.8, 2.8, 3, 0.1, T('#26301f'), OUT, 1.4);
    glow(ctx, 4.2, -2.2, 10, 'rgba(220,255,80,.35)');
    circ(ctx, 4, -2.2, 1.8, eye, null);
    circ(ctx, 9, -1.6, 1.3, eye, null);
    // 鼻腔
    poly(ctx, [{ x: 7, y: 1 }, { x: 9.4, y: 3 }, { x: 6.4, y: 3 }], skinD, OUT, 1.2);
    // 口腔与下颌
    const open = p.jaw * 5.4;
    ell(ctx, 5.2, 4.2 + open * 0.35, 4.8, 1.6 + open * 0.45, 0.08, T('#1c1512'), OUT, 1.6);
    ctx.save();
    ctx.translate(4.2, 5.4 + open);
    ctx.rotate(0.1 + p.jaw * 0.34);
    rr(ctx, -1.6, -1.4, 8.8, 4.2, 2, skinD, OUT, 2);
    // 牙齿
    for (let i = 0; i < 3; i++) rr(ctx, 1 + i * 2.2, -2.4, 1.4, 2, 0.4, T('#ded7b8'), null);
    ctx.restore();
    // 嘴角血痕
    limb(ctx, [{ x: 8.6, y: 4.5 + open * 0.4 }, { x: 9.4, y: 9 + open * 0.3 }], 1.4, blood, 0.8, blood);
    ctx.restore();

    // 前臂（伸向前方）
    limb(ctx, [r.shF, r.elbowF, r.handF], 6.8, skin, 3);
    circ(ctx, r.shF.x - 1, r.shF.y + 1, 5.4, cloth, OUT, 2.2);
    circ(ctx, r.handF.x, r.handF.y, 3.4, skin, OUT, 1.8);
    drawClaws(ctx, r.handF, p.foreF, 5.5, T('#d8cfb5'));
    // 肩头破布
    poly(ctx, [r.tp(0.86, -11), r.tp(1.04, -9), r.tp(0.92, -16)], clothD, OUT, 1.8);
    void clock;
  }

  function drawRunner(ctx, p, o) {
    const d = DIMS.runner;
    const r = buildRig(p, d);
    const T = tintFn(o);
    const skin = T('#9bb6b1'), skinD = T('#7d9995'), gown = T('#7da6a0'), gownD = T('#5b817d');
    const blood = T('#7a2024'), bone = T('#e8e1cf'), eye = T('#ffd24a');

    // 后臂（细长带爪）
    limb(ctx, [r.shB, r.elbowB, r.handB], 5.2, skinD, 2.8);
    drawClaws(ctx, r.handB, p.foreB, 8, bone);

    // 后腿
    limb(ctx, [r.hipB, r.kneeB, r.ankleB], 6.6, skinD, 2.8);
    drawFoot(ctx, r.ankleB, 1, skinD, T, 6.5);
    drawClaws(ctx, r.ankleB, p.kneeB + 0.2, 4, bone);

    // 病号服下摆（在腿前）
    const skirt = [
      r.tp(0.12, -d.hipW - 2), r.tp(0.05, d.hipW + 1),
      { x: r.hip.x + 11, y: r.hip.y + 9 }, { x: r.hip.x + 5, y: r.hip.y + 4 },
      { x: r.hip.x + 1, y: r.hip.y + 10 }, { x: r.hip.x - 6, y: r.hip.y + 5 },
      { x: r.hip.x - 11, y: r.hip.y + 11 },
    ];
    poly(ctx, skirt, gownD, OUT, 2.6);
    ell(ctx, r.hip.x + 3, r.hip.y + 6, 3.2, 2, 0.2, blood, null);

    // 前腿
    limb(ctx, [r.hipF, r.kneeF, r.ankleF], 6.8, skin, 2.8);
    drawFoot(ctx, r.ankleF, 1, skin, T, 6.5);
    drawClaws(ctx, r.ankleF, p.kneeF + 0.2, 4, bone);
    circ(ctx, r.kneeF.x, r.kneeF.y, 3.2, skin, OUT, 1.8);

    // 躯干病号服
    const body = [
      r.tp(0.0, -d.hipW), r.tp(0.0, d.hipW),
      r.tp(0.84, d.shoulderW * 0.95), r.tp(1.02, d.shoulderW * 0.55),
      r.tp(1.02, -d.shoulderW * 0.55), r.tp(0.84, -d.shoulderW * 0.95),
    ];
    poly(ctx, body, gown, OUT, 3);
    // 病号服V领与血迹
    poly(ctx, [r.tp(0.98, 1), r.tp(0.72, 2), r.tp(0.86, 7)], skinD, OUT, 1.8);
    ell(ctx, r.tp(0.5, -3).x, r.tp(0.5, -3).y, 4, 2.8, -0.4, blood, null);
    ell(ctx, r.tp(0.3, 4).x, r.tp(0.3, 4).y, 2.6, 2, 0.3, blood, null);
    limb(ctx, [r.tp(0.72, -7), r.tp(0.46, 8)], 2, gownD, 1.2);
    // 外露脊椎骨刺
    for (let i = 0; i < 4; i++) {
      const u = 0.36 + i * 0.15;
      const base = r.tp(u, -d.shoulderW * 0.9);
      const tip = r.tp(u + 0.05, -d.shoulderW * 0.9 - 6.5);
      poly(ctx, [base, { x: base.x - 2.5, y: base.y - 2 }, tip], bone, OUT, 1.6);
    }

    // 脖子
    limb(ctx, [r.tp(0.99, 0), { x: r.head.x - 1, y: r.head.y + 5 }], 4.6, skinD, 2.4);

    // 头
    ctx.save();
    ctx.translate(r.head.x, r.head.y);
    ctx.rotate(r.ha);
    // 颅骨
    ell(ctx, 0, -0.5, 9.4, 9.8, 0, skin, OUT, 2.8);
    // 头顶缝合线
    limb(ctx, [{ x: -5, y: -8 }, { x: 3, y: -6.5 }], 1.4, T('#405552'), 0.8, T('#405552'));
    for (let i = 0; i < 3; i++) limb(ctx, [{ x: -3.5 + i * 2.6, y: -8.4 }, { x: -2.8 + i * 2.6, y: -5.4 }], 1, T('#405552'), 0.4, T('#405552'));
    // 眼窝 + 琥珀色发光眼
    ell(ctx, 3, -2, 3.6, 3.2, -0.1, T('#1a2424'), OUT, 1.4);
    ell(ctx, 7.8, -1.6, 2.6, 2.8, 0.1, T('#1a2424'), OUT, 1.4);
    glow(ctx, 4.4, -1.8, 11, 'rgba(255,210,74,.4)');
    circ(ctx, 3.8, -1.8, 1.6, eye, null);
    circ(ctx, 8.2, -1.4, 1.2, eye, null);
    // 鼻腔凹陷
    ell(ctx, 6.8, 1.2, 1.4, 1, 0, T('#33403f'), null);
    // 裂开的大嘴
    const open = p.jaw * 6.2;
    poly(ctx, [{ x: 1.5, y: 3.2 }, { x: 9.6, y: 2.8 }, { x: 8.8, y: 5.2 + open * 0.7 }, { x: 2.4, y: 5.6 + open * 0.5 }], T('#1b1210'), OUT, 1.8);
    // 上排尖牙
    for (let i = 0; i < 4; i++) poly(ctx, [{ x: 2.6 + i * 1.7, y: 3.3 }, { x: 3.4 + i * 1.7, y: 3.3 }, { x: 3 + i * 1.7, y: 5.2 }], bone, null);
    // 下颌
    ctx.save();
    ctx.translate(4.5, 5.4 + open);
    ctx.rotate(0.14 + p.jaw * 0.32);
    rr(ctx, -1.4, -1.2, 6.8, 3, 1.5, skinD, OUT, 1.8);
    for (let i = 0; i < 3; i++) poly(ctx, [{ x: 0.4 + i * 1.8, y: -1.2 }, { x: 1.2 + i * 1.8, y: -1.2 }, { x: 0.8 + i * 1.8, y: -3.2 }], bone, null);
    ctx.restore();
    // 挂在耳边的破口罩
    ctx.save();
    ctx.translate(-6.5, 4.5); ctx.rotate(0.5);
    rr(ctx, -3, 0, 8, 6, 1.5, T('#b7d4cf'), OUT, 1.5);
    limb(ctx, [{ x: -3, y: 2 }, { x: -10, y: -2 }], 1, T('#d7e6e3'), 0.5, T('#d7e6e3'));
    ctx.restore();
    ctx.restore();

    // 前臂 + 利爪
    limb(ctx, [r.shF, r.elbowF, r.handF], 5.6, skin, 2.8);
    circ(ctx, r.handF.x, r.handF.y, 2.9, skin, OUT, 1.6);
    drawClaws(ctx, r.handF, p.foreF, 9, bone);
    // 肩头骨刺
    const sp = r.tp(0.92, -d.shoulderW * 0.6);
    poly(ctx, [{ x: sp.x - 2, y: sp.y + 2 }, { x: sp.x - 1, y: sp.y - 2 }, { x: sp.x - 7, y: sp.y - 7 }], bone, OUT, 1.5);
  }

  function drawSpitter(ctx, p, o) {
    const d = DIMS.spitter;
    const r = buildRig(p, d);
    const T = tintFn(o);
    const clock = o.clock || 0;
    const skin = T('#9da67d'), skinD = T('#7d8960'), belly = T('#b9bd8e');
    const sac = T('#8bd44a'), sacHi = T('#d3ff7a'), sacD = T('#4d7d2c');
    const pants = T('#4a4f57'), pantsD = T('#343941'), eye = T('#d6ff5a');
    const pulse = 1 + 0.05 * Math.sin(clock * 4.2 + (o.phase || 0)) + (p.sac || 0) * 0.14;

    // 背部毒囊（先画，位于躯干后方）
    const sacDefs = [
      { u: 0.48, v: -d.shoulderW - 7, rx: 17, ry: 19, rot: -0.25 },
      { u: 0.76, v: -d.shoulderW - 2, rx: 14, ry: 16, rot: -0.1 },
      { u: 0.2, v: -d.shoulderW - 1, rx: 13, ry: 15, rot: 0.25 },
    ];
    for (const s of sacDefs) {
      const c = r.tp(s.u, s.v);
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(r.lean + s.rot);
      glow(ctx, 0, 0, s.rx * 1.9 * pulse, 'rgba(150,240,80,.22)');
      ell(ctx, 0, 0, s.rx * pulse, s.ry * pulse, 0, sac, OUT, 3.2);
      ell(ctx, -3, -4, s.rx * 0.45 * pulse, s.ry * 0.4 * pulse, 0, sacD, null);
      circ(ctx, 3, -5, 3.2 * pulse, sacHi, null);
      circ(ctx, -4, 4, 2.2, sacHi, null);
      ell(ctx, 4, 5, 2.6, 3.4, 0.3, sacD, null);
      ctx.restore();
    }

    // 后臂
    limb(ctx, [r.shB, r.elbowB, r.handB], 6.8, skinD, 3);
    circ(ctx, r.handB.x, r.handB.y, 3.6, skinD, OUT, 1.8);

    // 短粗腿
    limb(ctx, [r.hipB, r.kneeB, r.ankleB], 10.4, pantsD, 3.2);
    drawFoot(ctx, r.ankleB, 1, T('#2b2a28'), T, 7);
    limb(ctx, [r.hipF, r.kneeF, r.ankleF], 10.8, pants, 3.2);
    drawFoot(ctx, r.ankleF, 1, T('#3a3833'), T, 7.5);

    // 躯干 + 大肚子
    const body = [
      r.tp(0.0, -d.hipW), r.tp(0.0, d.hipW),
      r.tp(0.82, d.shoulderW * 0.92), r.tp(1.02, d.shoulderW * 0.55),
      r.tp(1.02, -d.shoulderW * 0.55), r.tp(0.82, -d.shoulderW * 0.92),
    ];
    poly(ctx, body, skin, OUT, 3.4);
    const bc = r.tp(0.4, 6);
    ell(ctx, bc.x, bc.y, 18.5, 19.5, r.lean + 0.08, belly, OUT, 3);
    // 肚子上的青筋与斑点
    ctx.beginPath();
    ctx.moveTo(bc.x - 10, bc.y - 6);
    ctx.quadraticCurveTo(bc.x - 3, bc.y + 2, bc.x - 8, bc.y + 11);
    ctx.strokeStyle = T('#7b9a56'); ctx.lineWidth = 1.6; ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(bc.x + 2, bc.y - 11);
    ctx.quadraticCurveTo(bc.x + 8, bc.y - 2, bc.x + 4, bc.y + 8);
    ctx.strokeStyle = T('#7b9a56'); ctx.lineWidth = 1.6; ctx.stroke();
    ell(ctx, bc.x + 7, bc.y - 3, 3.4, 4.6, 0.4, T('#7e925a'), null);
    ell(ctx, bc.x - 5, bc.y + 5, 2.6, 3.2, -0.2, T('#7e925a'), null);
    // 破背心边缘
    limb(ctx, [r.tp(0.86, -d.shoulderW * 0.8), r.tp(0.66, -d.shoulderW * 0.3)], 3.2, pants, 1.8);

    // 前臂
    limb(ctx, [r.shF, r.elbowF, r.handF], 7.2, skin, 3);
    circ(ctx, r.handF.x, r.handF.y, 3.8, skin, OUT, 1.9);

    // 连接毒囊的管子（脖子后方）
    const t0 = r.tp(0.92, -d.shoulderW * 0.55);
    const t1 = r.tp(0.7, -d.shoulderW - 8);
    ctx.beginPath();
    ctx.moveTo(t0.x, t0.y);
    ctx.quadraticCurveTo(t0.x - 13, t0.y - 12, t1.x, t1.y);
    ctx.strokeStyle = OUT; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.stroke();
    ctx.strokeStyle = sacD; ctx.lineWidth = 3; ctx.stroke();

    // 脖子
    limb(ctx, [r.tp(0.99, 2), { x: r.head.x - 1, y: r.head.y + 5 }], 7, skinD, 2.8);

    // 头
    ctx.save();
    ctx.translate(r.head.x, r.head.y);
    ctx.rotate(r.ha);
    ell(ctx, 0, 0, 10.2, 10.8, 0, skin, OUT, 3);
    // 头顶毒囊小泡
    ell(ctx, -3, -9.5, 5.6, 4.4, -0.2, sac, OUT, 2.2);
    circ(ctx, -3.5, -10.2, 1.6, sacHi, null);
    // 小眼睛
    ell(ctx, 3, -3, 2.8, 2.2, -0.1, T('#223018'), OUT, 1.2);
    ell(ctx, 8, -2.4, 2.1, 2, 0.1, T('#223018'), OUT, 1.2);
    glow(ctx, 5, -2.6, 9, 'rgba(214,255,90,.35)');
    circ(ctx, 3.8, -2.8, 1.3, eye, null);
    circ(ctx, 8.4, -2.2, 1.1, eye, null);
    // 鼻腔
    ell(ctx, 6.4, 0.8, 1.6, 1.1, 0, T('#586446'), null);
    // 大嘴 + 喉咙毒光
    const open = p.jaw * 7;
    glow(ctx, 6.5, 5 + open * 0.4, 9 + p.jaw * 6, 'rgba(170,255,80,' + (0.3 + p.jaw * 0.35) + ')');
    ell(ctx, 5.4, 4.8 + open * 0.35, 5.4, 2 + open * 0.45, 0.08, T('#1c2812'), OUT, 1.8);
    ell(ctx, 5.6, 5.4 + open * 0.4, 3.2, 1 + open * 0.3, 0.08, T('#86d44a'), null);
    ctx.save();
    ctx.translate(4.4, 6 + open);
    ctx.rotate(0.1 + p.jaw * 0.36);
    rr(ctx, -1.8, -1.4, 9.4, 4.4, 2, skinD, OUT, 2);
    for (let i = 0; i < 3; i++) rr(ctx, 1 + i * 2.2, -2.4, 1.4, 2.2, 0.4, T('#e3e0b4'), null);
    ctx.restore();
    // 口水
    if (p.jaw > 0.35) {
      const dl = 5 + p.jaw * 7;
      limb(ctx, [{ x: 7.6, y: 7 + open * 0.5 }, { x: 8.2, y: 7 + open * 0.5 + dl }], 1.8, T('#a8f05a'), 0.9, T('#5a8a2c'));
    }
    ctx.restore();

    // 从嘴角通向后背毒囊的软管
    const m = { x: r.head.x - 2, y: r.head.y + 5 };
    ctx.beginPath();
    ctx.moveTo(m.x, m.y);
    ctx.quadraticCurveTo(m.x - 16, m.y + 10, t1.x - 2, t1.y + 6);
    ctx.strokeStyle = OUT; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.stroke();
    ctx.strokeStyle = T('#3f5a3a'); ctx.lineWidth = 2.4; ctx.stroke();
  }

  /* 屠夫 */
  function drawButcher(ctx, p, o) {
    const d = DIMS.butcher;
    const r = buildRig(p, d);
    const T = tintFn(o);
    const clock = o.clock || 0;
    const skin = T('#839274'), skinD = T('#65745a'), skinM = T('#6f5c78'), skinMD = T('#4f3f59');
    const apron = T('#6b2b2b'), apronD = T('#451b1f'), pants = T('#2b3036'), pantsD = T('#1d2126');
    const metal = T('#aeb9bd'), metalD = T('#5d6a70'), blood = T('#7f1d20'), eye = T('#ff5a36');

    // 后臂：变异的巨爪（先画）
    const mutW = 16;
    limb(ctx, [r.shB, r.elbowB, r.handB], mutW, skinM, 4);
    // 前臂骨刺
    for (let i = 0; i < 2; i++) {
      const u = 0.3 + i * 0.4;
      const bx = r.elbowB.x + (r.handB.x - r.elbowB.x) * u;
      const by = r.elbowB.y + (r.handB.y - r.elbowB.y) * u;
      poly(ctx, [{ x: bx - 3, y: by - 2 }, { x: bx + 3, y: by + 2 }, { x: bx - 8, y: by - 13 }], T('#c9c0a8'), OUT, 2.2);
    }
    circ(ctx, r.handB.x, r.handB.y, 16, skinM, OUT, 4);
    // 巨爪尖刺
    for (let i = -1; i <= 1; i++) {
      const a = p.foreB + i * 0.34;
      const tip = { x: r.handB.x + Math.cos(a) * 23, y: r.handB.y + Math.sin(a) * 23 };
      limb(ctx, [r.handB, tip], 5.2, T('#d3cab2'), 3.2);
    }
    circ(ctx, r.handB.x - 4, r.handB.y - 4, 6, T('#8b77a0'), null);

    // 腿
    limb(ctx, [r.hipB, r.kneeB, r.ankleB], 17, pantsD, 4.2);
    limb(ctx, [{ x: r.ankleB.x - 4, y: r.ankleB.y - 2 }, { x: r.ankleB.x + 16, y: r.ankleB.y + 3 }], 13, T('#12161b'), 4);
    limb(ctx, [r.hipF, r.kneeF, r.ankleF], 18, pants, 4.2);
    limb(ctx, [{ x: r.ankleF.x - 4, y: r.ankleF.y - 2 }, { x: r.ankleF.x + 17, y: r.ankleF.y + 3 }], 14, T('#171c22'), 4);
    circ(ctx, r.kneeF.x, r.kneeF.y, 9, T('#3d444b'), OUT, 3.5);
    // 膝盖金属护片
    rr(ctx, r.kneeF.x - 5, r.kneeF.y - 7, 11, 14, 3, metalD, OUT, 2.6);

    // 躯干
    const body = [
      r.tp(0.0, -d.hipW), r.tp(0.0, d.hipW),
      r.tp(0.78, d.shoulderW * 0.96), r.tp(1.03, d.shoulderW * 0.56),
      r.tp(1.03, -d.shoulderW * 0.56), r.tp(0.78, -d.shoulderW * 0.96),
    ];
    poly(ctx, body, skin, OUT, 4.2);
    // 胸口裸露的肌肉/伤口
    poly(ctx, [r.tp(0.62, -8), r.tp(0.95, -4), r.tp(0.86, 11), r.tp(0.58, 6)], skinD, OUT, 2.6);
    ell(ctx, r.tp(0.7, 2).x, r.tp(0.7, 2).y, 7, 9, 0.3, blood, null);
    limb(ctx, [r.tp(0.58, -3), r.tp(0.9, -2)], 2.4, T('#d8cdb8'), 1.2, OUT);
    limb(ctx, [r.tp(0.58, 2), r.tp(0.88, 3)], 2.4, T('#d8cdb8'), 1.2, OUT);
    // 染血围裙
    const apronPts = [
      r.tp(0.92, -9), r.tp(0.92, 13), r.tp(0.22, 17), r.tp(-0.06, 14),
      { x: r.hip.x + 16, y: r.hip.y + 23 }, { x: r.hip.x + 5, y: r.hip.y + 30 },
      { x: r.hip.x - 7, y: r.hip.y + 24 }, { x: r.hip.x - 18, y: r.hip.y + 28 },
      r.tp(-0.06, -15), r.tp(0.22, -17),
    ];
    poly(ctx, apronPts, apron, OUT, 3.4);
    // 围裙血渍与褶皱
    ell(ctx, r.tp(0.45, 3).x, r.tp(0.45, 3).y, 10, 6, 0.2, apronD, null);
    ell(ctx, r.hip.x + 3, r.hip.y + 12, 7, 9, 0.2, apronD, null);
    limb(ctx, [r.tp(0.86, -11), r.tp(0.42, -8)], 4, T('#2e2525'), 2.2);
    limb(ctx, [r.tp(0.86, 15), r.tp(0.42, 17)], 4, T('#2e2525'), 2.2);
    // 腰链
    limb(ctx, [r.tp(0.02, -d.hipW - 2), { x: r.hip.x - 24, y: r.hip.y + 8 }, { x: r.hip.x - 18, y: r.hip.y + 18 }], 2.6, metalD, 2.2);

    // 脖子
    limb(ctx, [r.tp(0.98, 1), { x: r.head.x - 1, y: r.head.y + 8 }], 12, skinD, 3.4);

    // 头
    ctx.save();
    ctx.translate(r.head.x, r.head.y);
    ctx.rotate(r.ha);
    // 皮头套
    ell(ctx, -1, -0.5, 15.4, 16, 0, T('#3b3330'), OUT, 4);
    // 面部裸露区
    ell(ctx, 6, 3, 9.2, 9.6, 0.1, skin, OUT, 3);
    // 金属面罩（遮住上半脸）
    poly(ctx, [{ x: -6, y: -8 }, { x: 13, y: -6 }, { x: 14.5, y: 1.5 }, { x: 2, y: 2.5 }, { x: -5, y: 0 }], metal, OUT, 3);
    // 铆钉
    for (let i = 0; i < 3; i++) circ(ctx, 1 + i * 5, -4.5, 1.4, metalD, OUT, 1);
    // 独眼红光
    glow(ctx, 8, -2.4, 14, 'rgba(255,90,54,.45)');
    circ(ctx, 8, -2.2, 3.8, T('#26110c'), OUT, 2);
    circ(ctx, 8.6, -2.2, 2, eye, null);
    // 呼吸孔
    rr(ctx, 9, 5.5, 8, 5.5, 2, T('#2b2f31'), OUT, 2);
    // 下颌 + 獠牙
    const open = p.jaw * 5;
    ell(ctx, 7, 9 + open * 0.4, 5.2, 2 + open * 0.45, 0.05, T('#1b1210'), OUT, 2);
    ctx.save();
    ctx.translate(5.5, 11 + open);
    ctx.rotate(0.1 + p.jaw * 0.3);
    rr(ctx, -2, -2, 11.5, 5.4, 2.4, skinD, OUT, 2.6);
    for (let i = 0; i < 4; i++) poly(ctx, [{ x: 0.5 + i * 2.4, y: -2 }, { x: 2 + i * 2.4, y: -2 }, { x: 1.2 + i * 2.4, y: -5.2 }], T('#e6dfc8'), null);
    ctx.restore();
    // 头部缝合线
    for (let i = 0; i < 3; i++) limb(ctx, [{ x: -11, y: -7 + i * 5 }, { x: -7, y: -6 + i * 5 }], 1.6, T('#b5a58e'), 0.8, T('#b5a58e'));
    ctx.restore();

    // 前臂 + 砍骨刀
    limb(ctx, [r.shF, r.elbowF, r.handF], 15, skin, 4);
    circ(ctx, r.shF.x - 1, r.shF.y + 1, 15, skinD, OUT, 3.6);
    // 肩甲
    poly(ctx, [r.tp(0.84, 8), r.tp(1.02, 9), r.tp(0.98, 24), r.tp(0.76, 22), r.tp(0.72, 13)], metalD, OUT, 3.2);
    // 砍骨刀（以手为轴，随前臂角度）
    ctx.save();
    ctx.translate(r.handF.x, r.handF.y);
    ctx.rotate(p.foreF + (p.wpn || 0));
    // 握柄
    rr(ctx, -12, -4, 26, 8, 3, T('#3a2a20'), OUT, 3);
    for (let i = 0; i < 3; i++) limb(ctx, [{ x: -6 + i * 7, y: -4 }, { x: -4 + i * 7, y: 4 }], 1.8, T('#8c7a68'), 0.8, T('#8c7a68'));
    // 刀身
    const blade = [
      { x: 14, y: -8 }, { x: 62, y: -22 }, { x: 72, y: -18 }, { x: 76, y: 8 },
      { x: 62, y: 16 }, { x: 26, y: 12 }, { x: 14, y: 8 },
    ];
    poly(ctx, blade, metal, OUT, 3.6);
    // 刀刃高光
    limb(ctx, [{ x: 24, y: 9 }, { x: 61, y: 12 }, { x: 71, y: 4 }], 3.2, T('#e8f0f2'), 1.2, OUT);
    // 刀面血槽
    limb(ctx, [{ x: 26, y: -3 }, { x: 55, y: -12 }], 2.4, metalD, 1.2, OUT);
    // 血渍
    ell(ctx, 48, 2, 12, 5, -0.1, blood, null);
    ell(ctx, 65, -4, 5, 3, 0.3, blood, null);
    // 挂环
    circ(ctx, 16, 0, 4.2, metalD, OUT, 2.4);
    ctx.restore();
    circ(ctx, r.handF.x, r.handF.y, 9.5, skin, OUT, 3.4);
    void clock;
  }

  /* 疫变暴君 */
  function drawTyrant(ctx, p, o) {
    const d = DIMS.tyrant;
    const r = buildRig(p, d);
    const T = tintFn(o);
    const clock = o.clock || 0;
    const phase2 = !!o.phase2;
    const hide = T('#34453f'), hideD = T('#24312e'), hideL = T('#455b52');
    const plate = T('#1b2627'), plateL = T('#2e3d3e'), bone = T('#b9b294'), boneD = T('#7e7a64');
    const blood = T('#6e1a1b');
    const coreBase = phase2 ? '#ff4a1e' : '#ff7a2a';
    const coreHot = phase2 ? '#ffd27a' : '#ffd27a';
    const corePulse = 0.75 + 0.25 * Math.sin(clock * (phase2 ? 7 : 4.2)) + (p.core || 0) * 0.3;

    // 背部骨刺（先画）
    for (let i = 0; i < 4; i++) {
      const u = 0.34 + i * 0.16;
      const base = r.tp(u, -d.shoulderW * 0.86);
      const tip = r.tp(u + 0.08, -d.shoulderW * 0.86 - 28 - i * 3);
      poly(ctx, [r.tp(u - 0.05, -d.shoulderW * 0.86), tip, r.tp(u + 0.05, -d.shoulderW * 0.86)], boneD, OUT, 3.2);
    }
    // 背部软管
    ctx.beginPath();
    const tubeA = r.tp(0.86, -d.shoulderW * 0.7);
    ctx.moveTo(tubeA.x, tubeA.y);
    ctx.bezierCurveTo(tubeA.x - 34, tubeA.y - 22, tubeA.x - 40, tubeA.y + 24, tubeA.x - 16, tubeA.y + 42);
    ctx.strokeStyle = OUT; ctx.lineWidth = 11; ctx.lineCap = 'round'; ctx.stroke();
    ctx.strokeStyle = hideD; ctx.lineWidth = 6; ctx.stroke();

    // 后臂（较细但依然巨大，带骨刃）
    limb(ctx, [r.shB, r.elbowB, r.handB], 26, hideD, 5.5);
    // 前臂骨刃
    const bladeA = p.foreB;
    const bladeBase = r.elbowB;
    poly(ctx, [
      { x: bladeBase.x - 10, y: bladeBase.y - 14 },
      { x: bladeBase.x + Math.cos(bladeA) * 50, y: bladeBase.y + Math.sin(bladeA) * 50 },
      { x: bladeBase.x + Math.cos(bladeA + 0.45) * 30, y: bladeBase.y + Math.sin(bladeA + 0.45) * 30 },
      { x: bladeBase.x + 10, y: bladeBase.y + 12 },
    ], boneD, OUT, 4.2);
    circ(ctx, r.handB.x, r.handB.y, 20, hideD, OUT, 5);
    for (let i = -1; i <= 1; i++) {
      const a = p.foreB + i * 0.32;
      limb(ctx, [r.handB, { x: r.handB.x + Math.cos(a) * 30, y: r.handB.y + Math.sin(a) * 30 }], 7, bone, 4);
    }

    // 腿
    limb(ctx, [r.hipB, r.kneeB, r.ankleB], 34, hideD, 6);
    limb(ctx, [{ x: r.ankleB.x - 8, y: r.ankleB.y - 4 }, { x: r.ankleB.x + 34, y: r.ankleB.y + 6 }], 24, T('#11181b'), 6);
    limb(ctx, [r.hipF, r.kneeF, r.ankleF], 36, hide, 6);
    limb(ctx, [{ x: r.ankleF.x - 8, y: r.ankleF.y - 4 }, { x: r.ankleF.x + 36, y: r.ankleF.y + 6 }], 25, T('#151d20'), 6);
    // 膝甲
    poly(ctx, [r.tp(0.0, 0), { x: r.kneeF.x - 16, y: r.kneeF.y - 10 }, { x: r.kneeF.x + 16, y: r.kneeF.y - 6 }, { x: r.kneeF.x + 12, y: r.kneeF.y + 18 }, { x: r.kneeF.x - 12, y: r.kneeF.y + 16 }], plate, OUT, 4.5);
    limb(ctx, [{ x: r.kneeF.x - 8, y: r.kneeF.y + 2 }, { x: r.kneeF.x + 8, y: r.kneeF.y + 4 }], 3.4, plateL, 1.2, plateL);

    // 躯干
    const body = [
      r.tp(0.0, -d.hipW), r.tp(0.0, d.hipW),
      r.tp(0.74, d.shoulderW * 0.98), r.tp(1.02, d.shoulderW * 0.58),
      r.tp(1.02, -d.shoulderW * 0.58), r.tp(0.74, -d.shoulderW * 0.98),
    ];
    poly(ctx, body, hide, OUT, 6);
    // 胸腹肌理阴影
    ell(ctx, r.tp(0.26, 6).x, r.tp(0.26, 6).y, 26, 20, 0.3, hideD, null);
    // 腹部甲片
    poly(ctx, [r.tp(0.1, -22), r.tp(0.46, -20), r.tp(0.5, 8), r.tp(0.16, 12)], plate, OUT, 4.5);
    limb(ctx, [r.tp(0.16, -6), r.tp(0.44, -4)], 3.2, plateL, 1.2, plateL);
    limb(ctx, [r.tp(0.14, 3), r.tp(0.46, 4)], 3.2, plateL, 1.2, plateL);
    // 胸口裂口与核心
    const cc = r.tp(0.68, 6);
    // 肋骨
    for (let i = 0; i < 3; i++) {
      const ribY = cc.y - 16 + i * 16;
      ctx.beginPath();
      ctx.moveTo(cc.x - 28, ribY - 3);
      ctx.quadraticCurveTo(cc.x - 2, ribY - 10, cc.x + 26, ribY + 1);
      ctx.strokeStyle = OUT; ctx.lineWidth = 9; ctx.lineCap = 'round'; ctx.stroke();
      ctx.strokeStyle = bone; ctx.lineWidth = 5; ctx.stroke();
    }
    // 核心发光
    const coreR = 16 * (0.92 + 0.08 * Math.sin(clock * (phase2 ? 7 : 4.2))) + (p.core || 0) * 4;
    glow(ctx, cc.x, cc.y, 62 * corePulse, phase2 ? 'rgba(255,80,30,.55)' : 'rgba(255,130,45,.42)');
    glow(ctx, cc.x, cc.y, 34, 'rgba(255,205,110,.65)');
    circ(ctx, cc.x, cc.y, coreR, T(coreBase), OUT, 4);
    circ(ctx, cc.x - 3, cc.y - 3, coreR * 0.5, coreHot, null);
    // 核心周围熔岩裂纹
    const cracks = [
      [r.tp(0.78, 14), r.tp(0.92, 22), r.tp(0.88, 32)],
      [r.tp(0.6, 20), r.tp(0.52, 30), r.tp(0.58, 40)],
      [r.tp(0.74, -4), r.tp(0.82, -18), r.tp(0.94, -24)],
    ];
    for (const cr of cracks) {
      limb(ctx, cr, 3.2, phase2 ? T('#ff8a3c') : T('#d65a22'), 2, OUT);
    }
    // 胸甲碎块（肩膀两侧）
    poly(ctx, [r.tp(0.74, 16), r.tp(0.98, 24), r.tp(1.0, 40), r.tp(0.76, 36), r.tp(0.66, 24)], plate, OUT, 4.5);
    poly(ctx, [r.tp(0.8, 20), r.tp(0.94, 25), r.tp(0.92, 33), r.tp(0.78, 30)], plateL, null);

    // 脖子
    limb(ctx, [r.tp(0.98, 4), { x: r.head.x - 2, y: r.head.y + 10 }], 22, hideD, 5);

    // 头
    ctx.save();
    ctx.translate(r.head.x, r.head.y);
    ctx.rotate(r.ha);
    // 颅骨
    ell(ctx, 0, 0, 19, 17.5, 0, hideL, OUT, 5);
    // 头顶骨板
    poly(ctx, [{ x: -16, y: -7 }, { x: -8, y: -17 }, { x: 8, y: -16 }, { x: 13, y: -8 }, { x: 0, y: -10 }], plate, OUT, 3.6);
    // 三只眼
    glow(ctx, 8, -2, 26, phase2 ? 'rgba(255,80,30,.55)' : 'rgba(255,140,50,.45)');
    ell(ctx, 4, -3.5, 4.2, 3.2, -0.1, T('#1c100b'), OUT, 2);
    ell(ctx, 11.5, -3, 3.4, 2.8, 0.1, T('#1c100b'), OUT, 2);
    ell(ctx, 0, -8, 2.6, 2.2, -0.2, T('#1c100b'), OUT, 1.6);
    circ(ctx, 4.8, -3.4, 1.9, T('#ffb23e'), null);
    circ(ctx, 12, -2.9, 1.6, T('#ffb23e'), null);
    circ(ctx, 0.2, -7.8, 1.2, T('#ffb23e'), null);
    // 鼻骨
    ell(ctx, 11, 1.5, 2.4, 1.6, 0.2, T('#1b2627'), null);
    // 巨口 + 獠牙
    const open = p.jaw * 12;
    glow(ctx, 8, 8 + open * 0.4, 18 + p.jaw * 10, 'rgba(255,110,40,' + (0.25 + p.jaw * 0.3) + ')');
    poly(ctx, [{ x: 0, y: 5 }, { x: 18, y: 5.5 }, { x: 17, y: 9 + open * 0.7 }, { x: 2, y: 10 + open * 0.5 }], T('#190e0b'), OUT, 2.8);
    for (let i = 0; i < 5; i++) poly(ctx, [{ x: 2.4 + i * 3, y: 5.4 }, { x: 4.6 + i * 3, y: 5.4 }, { x: 3.4 + i * 3, y: 9.2 }], bone, null);
    ctx.save();
    ctx.translate(7.5, 10 + open);
    ctx.rotate(0.1 + p.jaw * 0.34);
    rr(ctx, -4, -2.6, 16, 6.6, 3, hideD, OUT, 3);
    for (let i = 0; i < 4; i++) poly(ctx, [{ x: 0 + i * 3.2, y: -2.4 }, { x: 2 + i * 3.2, y: -2.4 }, { x: 1 + i * 3.2, y: -6.8 }], bone, null);
    ctx.restore();
    ctx.restore();

    // 前臂（巨大主爪）
    limb(ctx, [r.shF, r.elbowF, r.handF], 32, hide, 6);
    // 前臂骨板
    const ea = Math.atan2(r.handF.y - r.elbowF.y, r.handF.x - r.elbowF.x);
    ctx.save();
    ctx.translate(r.elbowF.x, r.elbowF.y);
    ctx.rotate(ea);
    rr(ctx, -14, -18, 40, 14, 5, plate, OUT, 4.5);
    poly(ctx, [{ x: 10, y: -18 }, { x: 22, y: -34 }, { x: 28, y: -17 }], bone, OUT, 3.6);
    ctx.restore();
    circ(ctx, r.handF.x, r.handF.y, 25, hide, OUT, 5.5);
    for (let i = -1; i <= 1; i++) {
      const a = p.foreF + i * 0.33;
      const tip = { x: r.handF.x + Math.cos(a) * 40, y: r.handF.y + Math.sin(a) * 40 };
      limb(ctx, [r.handF, tip], 9.5, bone, 5);
    }
    // 前肩巨型甲壳
    const shC = r.tp(0.9, 26);
    ctx.save();
    ctx.translate(shC.x, shC.y);
    ctx.rotate(r.lean + 0.15);
    ell(ctx, 0, 0, 30, 23, 0, plate, OUT, 5.5);
    ell(ctx, -2, -4, 21, 13, 0, plateL, null);
    poly(ctx, [{ x: -12, y: -18 }, { x: 0, y: -40 }, { x: 10, y: -18 }], bone, OUT, 4);
    poly(ctx, [{ x: 10, y: -16 }, { x: 26, y: -32 }, { x: 24, y: -12 }], boneD, OUT, 3.6);
    ctx.restore();

    // 狂暴状态下的胸口火焰粒子（静态装饰）
    if (phase2) {
      for (let i = 0; i < 4; i++) {
        const a = clock * 2.4 + i * 1.7;
        const rr2 = 24 + i * 7;
        const fx = cc.x + Math.cos(a) * rr2;
        const fy = cc.y - 6 + Math.sin(a * 1.3) * 10;
        glow(ctx, fx, fy, 8, 'rgba(255,150,60,.55)');
      }
    }
  }

  /* ================================================================== */
  /* 五、统一绘制入口 + 枪口计算                                            */
  /* ================================================================== */
  const DRAWERS = {
    player: drawPlayer, shambler: drawShambler, runner: drawRunner,
    spitter: drawSpitter, butcher: drawButcher, tyrant: drawTyrant,
  };

  function drawCharacter(ctx, charId, x, y, opts) {
    opts = opts || {};
    const drawer = DRAWERS[charId] || drawShambler;
    const pose = opts.pose || samplePose(charId, opts.action || 'idle', opts.time || 0);
    const scale = opts.scale === undefined ? 1 : opts.scale;
    const facing = opts.facing === undefined ? 1 : opts.facing;
    ctx.save();
    ctx.translate(x, y);
    if (opts.alpha !== undefined) ctx.globalAlpha = opts.alpha;
    ctx.scale(facing * scale, scale);
    if (pose.rot) {
      ctx.translate(0, -8);
      ctx.rotate(pose.rot);
      ctx.translate(0, 8);
    }
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    drawer(ctx, pose, Object.assign({ facing: facing }, opts, { pose: pose }));
    ctx.restore();
  }

  function getMuzzle(player) {
    const st = player.stats || {};
    const gun = st.gun || C.GUNS[st.gunType] || C.GUNS[player.gunType] || C.GUNS.pistol;
    const aim = player.aimAngle || 0;
    const dx = Math.cos(aim), dy = Math.sin(aim), px = -dy, py = dx;
    // 与 drawPlayer 中枪身基准点 g0 对齐：肩部 + 枪口长度 + 枪管中心偏移
    const sx = player.x, sy = player.y - 47;
    const dist = 2 + gun.muzzleLen;
    const off = 4 + (gun.muzzleY || 0);
    return { x: sx + dx * dist + px * off, y: sy + dy * dist + py * off };
  }

  /* 把角色和姿势画成设定集大图（供 art-preview 与 PNG 导出使用） */
  const SHEET_SCALE = { player: 3.0, shambler: 3.0, runner: 3.0, spitter: 3.0, butcher: 1.72, tyrant: 1.3 };
  function drawPoseSheet(canvas, charId) {
    const meta = CHARACTER_META[charId];
    if (!meta) return;
    const cols = 6;
    const W = 1920, H = 620;
    if (canvas.width !== W) canvas.width = W;
    if (canvas.height !== H) canvas.height = H;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, W, H);
    // 背景
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#0b131b');
    bg.addColorStop(0.62, '#0f1b24');
    bg.addColorStop(1, '#080d12');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    // 顶部信息
    ctx.fillStyle = '#ff7a3c'; ctx.fillRect(0, 0, W, 6);
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#f2f7f8';
    ctx.font = '900 42px "PingFang SC","Microsoft YaHei",sans-serif';
    ctx.fillText(meta.name, 46, 72);
    const nameW = ctx.measureText(meta.name).width;
    ctx.fillStyle = '#7fe3ff';
    ctx.font = '700 20px "PingFang SC","Microsoft YaHei",sans-serif';
    ctx.fillText(' / ' + meta.role, 46 + nameW, 70);
    ctx.fillStyle = '#8fa6b3';
    ctx.font = '500 18px "PingFang SC","Microsoft YaHei",sans-serif';
    ctx.fillText(meta.desc, 46, 108);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#5f7886';
    ctx.font = '700 16px "Arial Black",Impact,sans-serif';
    ctx.fillText('ZOMBIE BREAKOUT · POSE SHEET / ' + charId.toUpperCase(), W - 42, 68);
    ctx.textAlign = 'left';

    const cellW = W / cols;
    const top = 142;
    const bottom = H - 30;
    const baseline = bottom - 62;
    const scale = SHEET_SCALE[charId] || 2.4;
    for (let i = 0; i < cols; i++) {
      const x0 = i * cellW;
      // 网格
      ctx.strokeStyle = 'rgba(120,170,190,.12)'; ctx.lineWidth = 1.5;
      ctx.strokeRect(x0 + 14, top, cellW - 28, bottom - top);
      // 序号 + 标签
      ctx.fillStyle = 'rgba(127,227,255,.55)';
      ctx.font = '700 16px "Arial Black",Impact,sans-serif';
      ctx.fillText('0' + (i + 1), x0 + 30, top + 32);
      ctx.fillStyle = '#e8f1f4';
      ctx.font = '800 22px "PingFang SC","Microsoft YaHei",sans-serif';
      ctx.fillText(meta.sheetPoses[i].label, x0 + 30, top + 62);
      ctx.fillStyle = '#5f7886';
      ctx.font = '600 14px "PingFang SC","Microsoft YaHei",sans-serif';
      ctx.fillText(meta.sheetPoses[i].action, x0 + 30, top + 84);
      // 地面阴影 + 基准线
      const sp = meta.sheetPoses[i];
      let cx = x0 + cellW / 2 + (charId === 'tyrant' || charId === 'butcher' ? 6 : 0);
      let poseScale = scale;
      if (sp.action === 'dead') {
        if (charId === 'tyrant') { cx -= 52; poseScale *= 0.84; }
        else if (charId === 'butcher') { cx -= 36; poseScale *= 0.9; }
        else if (charId === 'player') { cx += 16; poseScale *= 0.94; }
        else { cx += 10; poseScale *= 0.94; }
      }
      ctx.strokeStyle = 'rgba(120,170,190,.18)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x0 + 34, baseline + 2); ctx.lineTo(x0 + cellW - 34, baseline + 2); ctx.stroke();
      ctx.save();
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = '#020507';
      ctx.beginPath(); ctx.ellipse(cx, baseline + 2, 74, 10, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      // 角色（姿势设定集默认展示初始手枪）
      drawCharacter(ctx, charId, cx, baseline, {
        action: sp.action, time: sp.time, facing: 1, scale: poseScale,
        aimAngle: 0, clock: 0.6, phase2: false, kick: 0,
        gunType: 'pistol', gunRarity: 'blue',
      });
    }
    // 底部说明
    ctx.fillStyle = '#516a77';
    ctx.font = '500 15px "PingFang SC","Microsoft YaHei",sans-serif';
    ctx.fillText('关键姿势由同一套骨骼与动作关键帧实时生成 · 游戏内动作在相邻关键帧之间连续插值', 46, H - 12);
  }

  /* 四类武器外形总览（横屏 4 栏：手枪 / 霰弹枪 / 冲锋枪 / 步枪） */
  function drawWeaponLineup(canvas) {
    const W = 1600, H = 500;
    if (canvas.width !== W) canvas.width = W;
    if (canvas.height !== H) canvas.height = H;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, W, H);
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#0b131b'); bg.addColorStop(0.65, '#0f1c25'); bg.addColorStop(1, '#070c11');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#ff7a3c'; ctx.fillRect(0, 0, W, 5);
    const order = C.GUN_TYPE_ORDER || ['pistol', 'shotgun', 'smg', 'rifle'];
    const panelW = W / 4;
    const colors = ['#63e8ff', '#ffb45e', '#8fefff', '#b9f0ff'];
    for (let i = 0; i < order.length; i++) {
      const gun = C.GUNS[order[i]];
      const x0 = i * panelW;
      const cx = x0 + panelW / 2;
      ctx.save();
      ctx.fillStyle = i % 2 ? 'rgba(12,24,33,.35)' : 'rgba(9,19,27,.25)';
      ctx.fillRect(x0 + 13, 17, panelW - 26, H - 34);
      ctx.strokeStyle = 'rgba(120,170,190,.16)'; ctx.lineWidth = 1.5;
      ctx.strokeRect(x0 + 12, 16, panelW - 24, H - 32);
      // 标题：中文名 + 英文名按实际宽度排布
      ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      ctx.font = '900 28px "PingFang SC","Microsoft YaHei",sans-serif';
      const nw = ctx.measureText(gun.name).width;
      ctx.font = '800 13px "Arial Black",Impact,sans-serif';
      const ew = ctx.measureText(gun.en).width;
      const totalW = nw + 10 + ew;
      const tx0 = cx - totalW / 2;
      ctx.fillStyle = '#f3fafb'; ctx.font = '900 28px "PingFang SC","Microsoft YaHei",sans-serif';
      ctx.fillText(gun.name, tx0, 56);
      ctx.fillStyle = colors[i % colors.length]; ctx.font = '800 13px "Arial Black",Impact,sans-serif';
      ctx.fillText(gun.en, tx0 + nw + 10, 54);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffb37a'; ctx.font = '700 14px "PingFang SC","Microsoft YaHei",sans-serif';
      ctx.fillText((i === 0 ? '默认装备 · ' : '') + gun.trait, cx, 80);
      // 放大枪械轮廓
      const gScale = gun.id === 'pistol' ? 4.15 : gun.id === 'smg' ? 3.35 : gun.id === 'shotgun' ? 3.05 : 3.0;
      ctx.save();
      ctx.translate(cx - ((gun.muzzleLen - 18) / 2) * gScale, 172);
      ctx.scale(gScale, gScale);
      drawGunShape(ctx, gun.id, (c) => c, gun.accent);
      ctx.restore();
      // 手持比例参考
      ctx.save();
      ctx.globalAlpha = 0.35; ctx.fillStyle = '#010305';
      ctx.beginPath(); ctx.ellipse(cx, 446, 92, 12, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      drawCharacter(ctx, 'player', cx, 440, {
        action: 'idle', time: 0.35, facing: 1, aimAngle: 0.05, scale: 1.65, clock: 0.7,
        gunType: gun.id, gunRarity: 'blue', kick: 0,
      });
      ctx.fillStyle = '#8fa6b3'; ctx.font = '600 13.5px "PingFang SC","Microsoft YaHei",sans-serif';
      const stats = '弹丸 ' + gun.pellets + ' · 射速 ×' + gun.fireRateMult.toFixed(2) + ' · 射程 ×' + gun.rangeMult.toFixed(2);
      ctx.fillText(stats, cx, 474);
      ctx.restore();
    }
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  }

  /* 从配置生成一个角色的“姿势表”摘要（用于设定集页面展示） */
  function getActionSummary(charId) {
    const defs = ACTIONS[charId] || {};
    return Object.keys(defs).map((name) => ({ name, dur: defs[name].dur, loop: defs[name].loop, count: defs[name].frames.length }));
  }

  ZB.ANIM = {
    ACTIONS, CHARACTER_META, DIMS, DRAWERS,
    samplePose, getActionDuration, getActionLoop, getActionSummary,
    drawCharacter, drawPoseSheet, drawWeaponLineup, drawGunShape, getMuzzle, buildRig, SHEET_SCALE,
  };
})();

import Phaser from "./phaser.js";
import { AddBlend, gameWidth } from "./constants.js";

export function expandRing(scene, x, y, startRadius, endRadius, duration, filled = false, pulsing = false, color = 16777215) {
  const ringGraphics = scene.add.graphics().setScrollFactor(0).setDepth(55).setBlendMode(AddBlend);
  const ringState = { r: startRadius, t: 0 };
  scene.tweens.add({
    targets: ringState,
    r: endRadius,
    t: 1,
    duration,
    ease: filled && !pulsing ? "Quad.Out" : "Linear",
    onUpdate: () => {
      const progress = ringState.t;
      const alpha = pulsing ? (progress < 0.5 ? 2 * progress : 2 * (1 - progress)) : 1 - progress;
      ringGraphics.clear();
      if (filled) {
        ringGraphics.fillStyle(color, Math.max(0, alpha));
        ringGraphics.fillCircle(x, y, ringState.r);
      } else {
        ringGraphics.lineStyle(4, color, Math.max(0, alpha));
        ringGraphics.strokeCircle(x, y, ringState.r);
      }
    },
    onComplete: () => ringGraphics.destroy(),
  });
}

export function spawnExplosion(scene, color = 16777215, ringColor = 16777215) {
  const offset = 200;
  const burstX = offset + (gameWidth - 400) * Math.random();
  const burstY = offset + 240 * Math.random();
  expandRing(scene, burstX, burstY, 40, 140 + 60 * Math.random(), 500, true, true, ringColor);
  scene.add
    .particles(burstX, burstY, "GJ_WebSheet", {
      frame: "square.png",
      speed: { min: 520, max: 920 },
      angle: { min: 0, max: 360 },
      scale: { start: 0.4, end: 0.13 },
      alpha: { start: 1, end: 0 },
      lifespan: { min: 0, max: 500 },
      stopAfter: 25,
      blendMode: AddBlend,
      tint: color,
      x: { min: -20, max: 20 },
      y: { min: -20, max: 20 },
    })
    .setScrollFactor(0)
    .setDepth(57);
}

export class Streak {
  constructor(scene, textureKey, fadeTime, minSeg, strokeWidth, maxSeg, color = 16777215, opacity = 1) {
    this._color = color;
    this._opacity = opacity;
    this._fadeDelta = 1 / fadeTime;
    this._minSegSq = minSeg * minSeg;
    this._maxSeg = maxSeg;
    this._maxPoints = 5 * Math.floor(60 * fadeTime + 2);
    this._stroke = strokeWidth;
    this._pts = [];
    this._posR = { x: 0, y: 0 };
    this._posInit = false;
    this._active = false;
    this._gfx = scene.add.graphics();
    this._gfx.setBlendMode(Phaser.BlendModes.ADD);
  }

  addToContainer(container, depth) {
    container.add(this._gfx);
    this._gfx.setDepth(depth);
  }

  setPosition(x, y) {
    this._posR.x = x;
    this._posR.y = y;
    this._posInit = true;
  }

  start() {
    this._active = true;
  }

  stop() {
    this._active = false;
  }

  reset() {
    this._pts = [];
    this._posInit = false;
    this._gfx.clear();
  }

  update(dt) {
    if (!this._posInit) {
      this._gfx.clear();
      return;
    }
    const fadeStep = dt * this._fadeDelta;
    let writeIdx = 0;
    for (let i = 0; i < this._pts.length; i++) {
      this._pts[i].state -= fadeStep;
      if (this._pts[i].state > 0) {
        if (writeIdx !== i) this._pts[writeIdx] = this._pts[i];
        writeIdx++;
      }
    }
    this._pts.length = writeIdx;

    if (this._active && this._pts.length < this._maxPoints) {
      const ptCount = this._pts.length;
      let canAdd = true;
      if (ptCount > 0) {
        const lastPt = this._pts[ptCount - 1];
        const dx = this._posR.x - lastPt.x;
        const dy = this._posR.y - lastPt.y;
        const distSq = dx * dx + dy * dy;
        if (this._maxSeg > 0 && Math.sqrt(distSq) > this._maxSeg) {
          this._pts.length = 0;
        } else if (distSq < this._minSegSq) {
          canAdd = false;
        } else if (ptCount > 1) {
          const prevPt = this._pts[ptCount - 2];
          const dx2 = this._posR.x - prevPt.x;
          const dy2 = this._posR.y - prevPt.y;
          if (dx2 * dx2 + dy2 * dy2 < 2 * this._minSegSq) canAdd = false;
        }
      }
      if (canAdd) this._pts.push({ x: this._posR.x, y: this._posR.y, state: 1 });
    }

    this._gfx.clear();
    const ptCount2 = this._pts.length;
    if (ptCount2 >= 2) {
      for (let i = 0; i < ptCount2 - 1; i++) {
        const ptA = this._pts[i];
        const ptB = this._pts[i + 1];
        const alpha = 0.5 * (ptA.state + ptB.state) * this._opacity;
        this._gfx.lineStyle(this._stroke, this._color, alpha);
        this._gfx.lineBetween(ptA.x, ptA.y, ptB.x, ptB.y);
      }
    }
  }
}
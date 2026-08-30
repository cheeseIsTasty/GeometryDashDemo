import { colorChannel1Id, colorChannel2Id } from "./constants.js";

export class ColorTween {
  constructor(from, to, duration) {
    this.from = { ...from };
    this.to = { ...to };
    this.duration = duration;
    this.elapsed = 0;
    this.done = duration <= 0;
    this.current = duration <= 0 ? { ...to } : { ...from };
  }

  step(dt) {
    if (this.done) return;
    this.elapsed += dt;
    const progress = this.duration > 0 ? Math.min(this.elapsed / this.duration, 1) : 1;
    if (progress >= 1) {
      this.current = { ...this.to };
      this.done = true;
    } else {
      this.current = {
        r: Math.round(this.from.r + (this.to.r - this.from.r) * progress),
        g: Math.round(this.from.g + (this.to.g - this.from.g) * progress),
        b: Math.round(this.from.b + (this.to.b - this.from.b) * progress),
      };
    }
  }
}

export class ColorManager {
  constructor() {
    this.reset();
  }

  reset() {
    this._colors = {
      [colorChannel1Id]: { r: 0, g: 102, b: 255 },
      [colorChannel2Id]: { r: 0, g: 68, b: 170 },
    };
    this._actions = {};
  }

  triggerColor(index, target, duration) {
    const current = { ...this.getColor(index) };
    this._actions[index] = new ColorTween(current, target, duration);
    if (duration <= 0) this._colors[index] = { ...target };
  }

  step(dt) {
    for (const key in this._actions) {
      const tween = this._actions[key];
      tween.step(dt);
      this._colors[key] = { ...tween.current };
      if (tween.done) delete this._actions[key];
    }
  }

  getColor(index) {
    return this._colors[index] || { r: 255, g: 255, b: 255 };
  }

  getHex(index) {
    const color = this.getColor(index);
    return (color.r << 16) | (color.g << 8) | color.b;
  }
}
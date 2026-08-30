import {
  AddBlend,
  gravity,
  gameToScreenY,
  greenTint,
  hazardType,
  motionCoeff,
  playerScreenX,
  portalCubeType,
  portalFlyType,
  solidType,
  tileSize,
  yellowTint,
} from "./constants.js";
import { createLayerSprite, findFrameInAtlas } from "./atlas.js";
import { Streak } from "./effects.js";

export class PlayerState {
  constructor() {
    this.reset();
  }

  reset() {
    this.y = 30;
    this.lastY = 30;
    this.lastGroundPosY = 30;
    this.yVelocity = 0;
    this.onGround = true;
    this.canJump = true;
    this.isJumping = false;
    this.gravityFlipped = false;
    this.isFlying = false;
    this.wasBoosted = false;
    this.collideTop = 0;
    this.collideBottom = 0;
    this.onCeiling = false;
    this.upKeyDown = false;
    this.upKeyPressed = false;
    this.isDead = false;
  }
}

export class Player {
  constructor(scene, playerData, gameLayer) {
    this._scene = scene;
    this.p = playerData;
    this._gameLayer = gameLayer;
    this._rotation = 0;
    this.rotateActionActive = false;
    this.rotateActionTime = 0;
    this.rotateActionDuration = 0;
    this.rotateActionStart = 0;
    this.rotateActionTotal = 0;
    this._showHitboxes = false;
    this._lastLandObject = null;
    this._lastXOffset = 0;
    this._lastCameraX = 0;
    this._lastCameraY = 0;
    this._endAnimating = false;
    this._createSprites();
    this._initParticles(scene);
    scene.events.on("shutdown", () => this._cleanupExplosion());
  }

  _createSprites() {
    const scene = this._scene;
    const screenY = gameToScreenY(this.p.y);
    const screenX = playerScreenX;

    this._playerGlowLayer = createLayerSprite(scene, screenX, screenY, "player_01_glow_001.png", 9, false);
    this._playerSpriteLayer = createLayerSprite(scene, screenX, screenY, "player_01_001.png", 10, true);
    this._playerOverlayLayer = createLayerSprite(scene, screenX, screenY, "player_01_2_001.png", 8, true);
    this._playerExtraLayer = createLayerSprite(scene, screenX, screenY, "player_01_extra_001.png", 12, true);

    if (this._playerGlowLayer) {
      this._playerGlowLayer.sprite.setTint(yellowTint);
      this._playerGlowLayer.sprite._glowEnabled = false;
    }
    if (this._playerSpriteLayer) this._playerSpriteLayer.sprite.setTint(greenTint);
    else {
      const fallbackCube = scene.add.rectangle(screenX, screenY, tileSize, tileSize, greenTint).setDepth(10);
      this._playerSpriteLayer = { sprite: fallbackCube };
    }
    if (this._playerOverlayLayer) this._playerOverlayLayer.sprite.setTint(yellowTint);

    this._shipGlowLayer = createLayerSprite(scene, screenX, screenY, "ship_01_glow_001.png", 9, false);
    this._shipSpriteLayer = createLayerSprite(scene, screenX, screenY, "ship_01_001.png", 10, false);
    this._shipOverlayLayer = createLayerSprite(scene, screenX, screenY, "ship_01_2_001.png", 8, false);
    this._shipExtraLayer = createLayerSprite(scene, screenX, screenY, "ship_01_extra_001.png", 12, false);

    if (this._shipGlowLayer) {
      this._shipGlowLayer.sprite.setTint(yellowTint);
      this._shipGlowLayer.sprite._glowEnabled = false;
    }
    if (this._shipSpriteLayer) this._shipSpriteLayer.sprite.setTint(greenTint);
    else {
      const fallbackShip = scene.add
        .polygon(
          screenX,
          screenY,
          [
            { x: -72, y: 40 },
            { x: 72, y: 0 },
            { x: -72, y: -40 },
            { x: -40, y: 0 },
          ],
          greenTint,
        )
        .setDepth(10)
        .setVisible(false);
      this._shipSpriteLayer = { sprite: fallbackShip };
    }
    if (this._shipOverlayLayer) this._shipOverlayLayer.sprite.setTint(yellowTint);

    this.playerSprite = this._playerSpriteLayer.sprite;
    this.shipSprite = this._shipSpriteLayer.sprite;
    this._playerLayers = [this._playerSpriteLayer, this._playerGlowLayer, this._playerOverlayLayer, this._playerExtraLayer];
    this._shipLayers = [this._shipSpriteLayer, this._shipGlowLayer, this._shipOverlayLayer, this._shipExtraLayer];
    this._allLayers = [...this._playerLayers, ...this._shipLayers];
  }

  _initParticles(scene) {
    this._particleEmitter = scene
      .add.particles(0, 0, "GJ_WebSheet", {
        frame: "square.png",
        speed: { min: 110, max: 190 },
        angle: { min: 225, max: 315 },
        lifespan: { min: 150, max: 450 },
        scale: { start: 0.5, end: 0 },
        gravityY: 600,
        frequency: 1000 / 30,
        blendMode: "ADD",
        alpha: { start: 1, end: 0 },
        tint: greenTint,
      })
      .stop()
      .setDepth(9);
    this._gameLayer.container.add(this._particleEmitter);

    this._flyParticleEmitter = scene
      .add.particles(0, 0, "GJ_WebSheet", {
        frame: "square.png",
        speed: { min: 22, max: 38 },
        angle: { min: 225, max: 315 },
        lifespan: { min: 150, max: 450 },
        scale: { start: 0.5, end: 0 },
        gravityY: 600,
        frequency: 1000 / 30,
        blendMode: "ADD",
        tint: { start: 16737280, end: 16711680 },
        alpha: { start: 1, end: 0 },
      })
      .stop()
      .setDepth(9);
    this._gameLayer.container.add(this._flyParticleEmitter);

    this._flyParticle2Emitter = scene
      .add.particles(0, 0, "GJ_WebSheet", {
        frame: "square.png",
        speed: { min: 220, max: 380 },
        angle: { min: 180, max: 360 },
        lifespan: { min: 150, max: 450 },
        scale: { start: 0.75, end: 0 },
        gravityY: 600,
        frequency: 1000 / 30,
        blendMode: "ADD",
        tint: { start: 16760320, end: 16711680 },
        alpha: { start: 1, end: 0 },
      })
      .stop()
      .setDepth(9);
    this._gameLayer.container.add(this._flyParticle2Emitter);

    this._shipDragEmitter = scene
      .add.particles(0, 0, "GJ_WebSheet", {
        frame: "square.png",
        x: { min: -18, max: 18 },
        speed: { min: 149.2 * 1.5, max: 229.2 * 1.5 },
        angle: { min: 205, max: 295 },
        lifespan: { min: 80, max: 220 },
        scale: { start: 0.375, end: 0 },
        gravityX: -700,
        gravityY: 600,
        frequency: 25,
        blendMode: "ADD",
        alpha: { start: 1, end: 0 },
      })
      .stop()
      .setDepth(22);
    this._shipDragActive = false;
    this._particleActive = false;
    this._flyParticle2Active = false;
    this._flyParticleActive = false;

    const landParticleConfig = {
      frame: "square.png",
      speed: { min: 250, max: 350 },
      angle: { min: 210, max: 330 },
      lifespan: { min: 50, max: 600 },
      scale: { start: 0.625, end: 0 },
      gravityY: 1000,
      blendMode: "ADD",
      alpha: { start: 1, end: 0 },
      tint: greenTint,
      emitting: false,
    };
    this._landEmitter1 = scene.add.particles(0, 0, "GJ_WebSheet", { ...landParticleConfig });
    this._landEmitter2 = scene.add.particles(0, 0, "GJ_WebSheet", { ...landParticleConfig });
    this._aboveContainer = scene.add.container(0, 0).setDepth(13);
    this._aboveContainer.add(this._landEmitter1);
    this._aboveContainer.add(this._landEmitter2);
    this._landIdx = false;

    this._streak = new Streak(this._scene, "streak_01", 0.231, 10, 8, 100, yellowTint, 0.7);
    this._streak.addToContainer(this._gameLayer.container, 8);
  }

  _updateParticles(cameraX, cameraY, dt) {
    if (this.p.isDead) return;
    const playerWorldX = this._scene._playerWorldX;
    const playerScreenY = gameToScreenY(this.p.y);

    this._particleEmitter.particleX = playerWorldX - 20;
    this._particleEmitter.particleY = playerScreenY + 26;
    const groundParticlesOn = this.p.onGround && !this.p.isFlying;
    if (groundParticlesOn && !this._particleActive) {
      this._particleEmitter.start();
      this._particleActive = true;
    } else if (!groundParticlesOn && this._particleActive) {
      this._particleEmitter.stop();
      this._particleActive = false;
    }

    const cosR = Math.cos(this._rotation);
    const sinR = Math.sin(this._rotation);
    const flyDx = -24;
    const flyDy = 18;
    const emitterX = playerWorldX + flyDx * cosR - flyDy * sinR;
    const emitterY = playerScreenY + flyDx * sinR + flyDy * cosR;
    const randomOffset = 2 * (2 * Math.random() - 1) * 2;
    this._flyParticleEmitter.particleX = emitterX;
    this._flyParticleEmitter.particleY = emitterY + randomOffset;
    this._flyParticle2Emitter.particleX = emitterX;
    this._flyParticle2Emitter.particleY = emitterY + randomOffset;
    this._streak.setPosition(emitterX + 8, emitterY);
    this._streak.update(dt);

    const isFlying = this.p.isFlying;
    if (isFlying && !this._flyParticleActive) {
      this._flyParticleEmitter.start();
      this._flyParticleActive = true;
    } else if (!isFlying && this._flyParticleActive) {
      this._flyParticleEmitter.stop();
      this._flyParticleActive = false;
    }
    const upBoostActive = this.p.isFlying && this.p.upKeyDown;
    if (upBoostActive && !this._flyParticle2Active) {
      this._flyParticle2Emitter.start();
      this._flyParticle2Active = true;
    } else if (!upBoostActive && this._flyParticle2Active) {
      this._flyParticle2Emitter.stop();
      this._flyParticle2Active = false;
    }
    this._shipDragEmitter.x = playerScreenX;
    this._shipDragEmitter.particleY = gameToScreenY(this.p.y) + cameraY + 30;
    const shipDragOn = this.p.isFlying && this.p.onGround && !this.p.onCeiling;
    if (shipDragOn && !this._shipDragActive) {
      this._shipDragEmitter.start();
      this._shipDragActive = true;
    } else if (!shipDragOn && this._shipDragActive) {
      this._shipDragEmitter.stop();
      this._shipDragActive = false;
    }
  }

  setCubeVisible(visible) {
    this._playerSpriteLayer.sprite.setVisible(visible);
    if (this._playerGlowLayer) this._playerGlowLayer.sprite.setVisible(visible && this._playerGlowLayer.sprite._glowEnabled);
    if (this._playerOverlayLayer) this._playerOverlayLayer.sprite.setVisible(visible);
    if (this._playerExtraLayer) this._playerExtraLayer.sprite.setVisible(visible);
  }

  setShipVisible(visible) {
    this._shipSpriteLayer.sprite.setVisible(visible);
    if (this._shipGlowLayer) this._shipGlowLayer.sprite.setVisible(visible && this._shipGlowLayer.sprite._glowEnabled);
    if (this._shipOverlayLayer) this._shipOverlayLayer.sprite.setVisible(visible);
    if (this._shipExtraLayer) this._shipExtraLayer.sprite.setVisible(visible);
  }

  syncSprites(cameraX, cameraY, dt, xOverride) {
    if (this._endAnimating) return;
    const screenX = xOverride !== undefined ? xOverride : playerScreenX;
    const screenY = gameToScreenY(this.p.y) + cameraY;
    const rotation = this._rotation;
    this._lastCameraX = cameraX;
    this._lastCameraY = cameraY;
    this._aboveContainer.x = -cameraX;
    this._aboveContainer.y = cameraY;

    if (this.p.isFlying) {
      const offset = 10;
      const cosR = Math.cos(rotation);
      const sinR = Math.sin(rotation);
      const shipDx = -offset * sinR;
      const shipDy = offset * cosR;
      const playerDx = offset * sinR;
      const playerDy = -offset * cosR;
      for (const layer of this._shipLayers) {
        if (layer) {
          layer.sprite.x = screenX + shipDx;
          layer.sprite.y = screenY + shipDy;
          layer.sprite.rotation = rotation;
        }
      }
      for (const layer of this._playerLayers) {
        if (layer) {
          layer.sprite.x = screenX + playerDx;
          layer.sprite.y = screenY + playerDy;
          layer.sprite.rotation = rotation;
        }
      }
    } else {
      for (const layer of this._allLayers) {
        if (layer) {
          layer.sprite.x = screenX;
          layer.sprite.y = screenY;
          layer.sprite.rotation = rotation;
        }
      }
    }
    this._updateParticles(cameraX, cameraY, dt);
  }

  enterShipMode(portal = null) {
    if (this.p.isFlying) return;
    this.p.isFlying = true;
    this._scene.toggleGlitter(true);
    this.p.yVelocity *= 0.5;
    this.p.onGround = false;
    this.p.canJump = false;
    this.p.isJumping = false;
    this.stopRotation();
    this._rotation = 0;
    this._particleEmitter.stop();
    this._flyParticle2Active = false;
    this._streak.reset();
    this._streak.start();
    this.setShipVisible(true);
    for (const layer of this._playerLayers) {
      if (layer) layer.sprite.setScale(0.55);
    }
    let playerY = this.p.y;
    if (portal) playerY = portal.portalY !== undefined ? portal.portalY : portal.y;
    this._gameLayer.setFlyMode(true, playerY);
  }

  exitShipMode() {
    if (this.p.isFlying) {
      this.p.isFlying = false;
      this._scene.toggleGlitter(false);
      this.p.yVelocity *= 0.5;
      this.p.onGround = false;
      this.p.canJump = false;
      this.p.isJumping = false;
      this.stopRotation();
      this._rotation = 0;
      this._flyParticleEmitter.stop();
      this._flyParticleActive = false;
      this._flyParticle2Emitter.stop();
      this._flyParticle2Active = false;
      this._shipDragEmitter.stop();
      this._shipDragActive = false;
      this._particleActive = false;
      this._streak.stop();
      this._streak.reset();
      this.setShipVisible(false);
      this.setCubeVisible(true);
      for (const layer of this._playerLayers) {
        if (layer) layer.sprite.setScale(1);
      }
      this._gameLayer.setFlyMode(false, 0);
    }
  }

  hitGround() {
    const wasInAir = !this.p.onGround;
    if (this.p.isFlying) this.p.lastGroundY = this.p.y;
    this.p.yVelocity = 0;
    this.p.onGround = true;
    this.p.canJump = true;
    this.p.isJumping = false;
    this.stopRotation();
    if (wasInAir && !this.p.isFlying) {
      this._landIdx = !this._landIdx;
      const landEmitter = this._landIdx ? this._landEmitter1 : this._landEmitter2;
      const x = this._lastCameraX + playerScreenX;
      const y = gameToScreenY(this.p.y) + 30;
      landEmitter.explode(10, x, y);
    }
  }

  killPlayer() {
    if (this.p.isDead) return;
    this.p.isDead = true;
    this._scene.toggleGlitter(false);
    this._particleEmitter.stop();
    this._particleActive = false;
    this._flyParticleEmitter.stop();
    this._flyParticleActive = false;
    this._flyParticle2Emitter.stop();
    this._flyParticle2Active = false;
    this._shipDragEmitter.stop();
    this._shipDragActive = false;
    this._streak.stop();
    this._streak.reset();

    const scene = this._scene;
    const playerScreenXValue = scene._playerWorldX - scene._cameraX;
    const playerScreenYValue = gameToScreenY(this.p.y) + this._lastCameraY;
    const explosionScale = 0.9;

    scene.add
      .particles(playerScreenXValue, playerScreenYValue, "GJ_WebSheet", {
        frame: "square.png",
        speed: { min: 200, max: 800 },
        angle: { min: 0, max: 360 },
        scale: { start: 18 / 32, end: 0 },
        alpha: { start: 1, end: 0 },
        lifespan: { min: 50, max: 800 },
        quantity: 100,
        stopAfter: 100,
        blendMode: AddBlend,
        tint: greenTint,
        x: { min: -20, max: 20 },
        y: { min: -20, max: 20 },
      })
      .setScrollFactor(0)
      .setDepth(15);

    const flashGfx = scene.add.graphics().setScrollFactor(0).setDepth(15).setBlendMode(AddBlend);
    const tweenObj = { t: 0 };
    scene.tweens.add({
      targets: tweenObj,
      t: 1,
      duration: 500,
      ease: "Quad.Out",
      onUpdate: () => {
        const flashRadius = 18 + 144 * tweenObj.t;
        const flashAlpha = 1 - tweenObj.t;
        flashGfx.clear();
        flashGfx.fillStyle(greenTint, flashAlpha);
        flashGfx.fillCircle(playerScreenXValue, playerScreenYValue, flashRadius);
      },
      onComplete: () => flashGfx.destroy(),
    });
    this._createExplosionPieces(playerScreenXValue, playerScreenYValue, explosionScale);
    this.setCubeVisible(false);
    this.setShipVisible(false);
  }

  _createExplosionPieces(x, y, scale) {
    const scene = this._scene;
    const halfSize = 40 * scale;
    const texSize = Math.round(2 * halfSize);
    const renderTexture = scene.make.renderTexture({ x: 0, y: 0, width: texSize, height: texSize, add: false });
    const layers = [
      this._playerGlowLayer,
      this._playerOverlayLayer,
      this._shipGlowLayer,
      this._shipOverlayLayer,
      this._playerSpriteLayer,
      this._playerExtraLayer,
      this._shipSpriteLayer,
      this._shipExtraLayer,
    ];
    for (const layer of layers) {
      if (!layer || !layer.sprite.visible) continue;
      const sprite = layer.sprite;
      renderTexture.draw(sprite, texSize / 2 + (sprite.x - x), texSize / 2 + (sprite.y - y));
    }
    const texKey = "__deathRT_" + Date.now();
    renderTexture.saveTexture(texKey);
    const texture = scene.textures.get(texKey);
    let cols = 2 + Math.round(2 * Math.random());
    let rows = 2 + Math.round(2 * Math.random());
    const rand = Math.random();
    if (rand > 0.95) cols = 1;
    else if (rand > 0.9) rows = 1;
    const pieceSpace = 9.34740324 * 0.8;
    const xVelBase = 0.5 * pieceSpace;
    const xVelVar = 1 * pieceSpace;
    const randVariance = 0.45;
    const colWidth = texSize / cols;
    const rowHeight = texSize / rows;
    const colWidths = [];
    const rowHeights = [];
    const colOffsets = [0];
    const rowOffsets = [0];
    let colSum = 0;
    let rowSum = 0;
    for (let i = 0; i < cols - 1; i++) {
      const colW = Math.round(colWidth * (0.55 + Math.random() * randVariance * 2));
      colWidths.push(colW);
      colSum += colW;
      colOffsets.push(colSum);
    }
    colWidths.push(texSize - colSum);
    for (let i = 0; i < rows - 1; i++) {
      const rowH = Math.round(rowHeight * (0.55 + Math.random() * randVariance * 2));
      rowHeights.push(rowH);
      rowSum += rowH;
      rowOffsets.push(rowSum);
    }
    rowHeights.push(texSize - rowSum);
    this._explosionPieces = [];
    this._explosionContainer = scene.add.container(x, y).setDepth(16);
    let pieceIndex = 0;
    for (let ci = 0; ci < cols; ci++) {
      const colW2 = colWidths[ci];
      const colOff = colOffsets[ci];
      for (let ri = 0; ri < rows; ri++) {
        const rowH2 = rowHeights[ri];
        const rowOff = rowOffsets[ri];
        if (colW2 <= 0 || rowH2 <= 0) continue;
        pieceIndex++;
        const pieceKey = "piece_" + ci + "_" + ri;
        texture.add(pieceKey, 0, colOff, rowOff, colW2, rowH2);
        const pieceSprite = scene.add.image(0, 0, texKey, pieceKey);
        pieceSprite.x = colOff + colW2 / 2 - texSize / 2;
        pieceSprite.y = -(rowOff + rowH2 / 2 - texSize / 2);
        this._explosionContainer.add(pieceSprite);
        let pieceParticle = null;
        if (pieceIndex % 2 === 0) {
          const particleLifespan = 200 + 200 * Math.random();
          const pieceSpriteRef = pieceSprite;
          pieceParticle = scene.add
            .particles(0, 0, "GJ_WebSheet", {
              frame: "square.png",
              speed: 0,
              scale: { start: 0.5, end: 0 },
              alpha: { start: 1, end: 0 },
              lifespan: particleLifespan,
              frequency: 25,
              quantity: 1,
              emitting: true,
              blendMode: AddBlend,
              tint: greenTint,
              emitCallback: (particle) => {
                particle.x = pieceSpriteRef.x + 3 * (2 * Math.random() - 1) * 2;
                particle.y = pieceSpriteRef.y + 3 * (2 * Math.random() - 1) * 2;
              },
            });
          this._explosionContainer.addAt(pieceParticle, 0);
        }
        const pieceData = {
          spr: pieceSprite,
          particle: pieceParticle,
          xVel: xVelBase + (2 * Math.random() - 1) * xVelVar,
          yVel: -(12 + 6 * (2 * Math.random() - 1)),
          timer: 1.4,
          fadeTime: 0.5,
          rotDelta: (360 * (2 * Math.random() - 1)) / 60,
          halfSize: Math.min(colW2, rowH2) / 2,
        };
        this._explosionPieces.push(pieceData);
      }
    }
    this._explosionGroundSY = gameToScreenY(0) + this._lastCameraY;
    this._explosionRT = renderTexture;
    this._explosionTexKey = texKey;
  }

  updateExplosionPieces(dt) {
    if (!this._explosionPieces || this._explosionPieces.length === 0) return;
    const deltaSec = dt / 1000;
    const step = Math.min(60 * deltaSec * 0.9, 2);
    const gravityStep = 0.5 * step * 2;
    const groundY = this._explosionGroundSY - this._explosionContainer.y;
    let i = 0;
    while (i < this._explosionPieces.length) {
      const piece = this._explosionPieces[i];
      if ((piece.timer -= deltaSec) > 0) {
        piece.yVel += gravityStep;
        piece.xVel *= 0.98 + 0.02 * (1 - step);
        let newX = piece.spr.x + piece.xVel * step;
        let newY = piece.spr.y + piece.yVel * step;
        const groundLimit = groundY - piece.halfSize;
        if (newY > groundLimit && piece.yVel > 0) {
          newY = groundLimit;
          piece.yVel *= -0.8;
          if (Math.abs(piece.yVel) < 3) piece.yVel = -3;
        }
        piece.spr.x = newX;
        piece.spr.y = newY;
        piece.spr.angle += piece.rotDelta * step;
        if (piece.timer < piece.fadeTime) {
          const fadeAlpha = piece.timer / piece.fadeTime;
          piece.spr.setAlpha(fadeAlpha);
          if (piece.particle) piece.particle.setAlpha(fadeAlpha);
        }
        i++;
      } else {
        if (piece.particle) {
          piece.particle.stop();
          piece.particle.destroy();
        }
        piece.spr.destroy();
        this._explosionPieces.splice(i, 1);
      }
    }
    if (this._explosionPieces.length === 0) this._cleanupExplosion();
  }

  _cleanupExplosion() {
    if (this._explosionPieces) {
      for (const piece of this._explosionPieces) {
        if (piece.particle) {
          piece.particle.stop();
          piece.particle.destroy();
        }
        if (piece.spr) piece.spr.destroy();
      }
    }
    if (this._explosionContainer) {
      this._explosionContainer.destroy();
      this._explosionContainer = null;
    }
    if (this._explosionTexKey) {
      this._scene.textures.remove(this._explosionTexKey);
      this._explosionTexKey = null;
    }
    if (this._explosionRT) {
      this._explosionRT.destroy();
      this._explosionRT = null;
    }
    this._explosionPieces = null;
  }

  _playPortalShine(portal) {
    const scene = this._scene;
    const x = portal.x;
    const screenY = gameToScreenY(portal.portalY);
    const frameNames = ["portalshine_02_front_001.png", "portalshine_02_back_001.png"];
    const containers = [this._gameLayer.topContainer, this._gameLayer.container];
    for (let i = 0; i < 2; i++) {
      const frameEntry = findFrameInAtlas(scene, frameNames[i]);
      if (!frameEntry) continue;
      const sprite = scene.add.image(x, screenY, frameEntry.atlas, frameEntry.frame);
      sprite.setBlendMode(AddBlend);
      sprite.setAlpha(0);
      containers[i].add(sprite);
      scene.tweens.add({
        targets: sprite,
        alpha: { from: 0, to: 1 },
        duration: 50,
        onComplete: () => {
          scene.tweens.add({
            targets: sprite,
            alpha: 0,
            duration: 400,
            onComplete: () => sprite.destroy(),
          });
        },
      });
    }
  }

  _checkSnapJump(obj) {
    const offsets = [
      { dx: 240, dy: 60 },
      { dx: 300, dy: -60 },
      { dx: 180, dy: 120 },
    ];
    const lastLandObj = this._lastLandObject;
    if (lastLandObj && lastLandObj !== obj && lastLandObj.type === solidType) {
      const lastX = lastLandObj.x;
      const lastY = lastLandObj.y;
      const objX = obj.x;
      const objY = obj.y;
      const flipMod = this.p.gravityFlipped ? -1 : 1;
      let found = false;
      for (const offset of offsets) {
        if (Math.abs(objX - (lastX + offset.dx)) <= 2 && Math.abs(objY - (lastY + offset.dy * flipMod)) <= 2) {
          found = true;
          break;
        }
      }
      if (found) {
        const desiredX = obj.x + this._lastXOffset;
        const playerWorldX = this._scene._playerWorldX;
        let newWorldX;
        if (Math.abs(desiredX - playerWorldX) <= 2) newWorldX = desiredX;
        else newWorldX = desiredX > playerWorldX ? playerWorldX + 2 : playerWorldX - 2;
        this._scene._playerWorldX = newWorldX;
      }
    }
    this._lastLandObject = obj;
    this._lastXOffset = this._scene._playerWorldX - obj.x;
  }

  _isFallingPastThreshold() {
    return this.p.gravityFlipped ? this.p.yVelocity > 0.25 : this.p.yVelocity < -0.25;
  }

  flipMod() {
    return this.p.gravityFlipped ? -1 : 1;
  }

  runRotateAction() {
    this.rotateActionActive = true;
    this.rotateActionTime = 0;
    this.rotateActionDuration = 0.39 / motionCoeff;
    this.rotateActionStart = this._rotation;
    this.rotateActionTotal = Math.PI * this.flipMod();
  }

  stopRotation() {
    this.rotateActionActive = false;
  }

  updateRotateAction(dt) {
    if (!this.rotateActionActive) return;
    this.rotateActionTime += dt;
    if (this.rotateActionTime >= this.rotateActionDuration) this.rotateActionActive = false;
    const progress = Math.min(this.rotateActionTime / this.rotateActionDuration, 1);
    this._rotation = this.rotateActionStart + this.rotateActionTotal * progress;
  }

  convertToClosestRotation() {
    const quarterTurn = Math.PI / 2;
    return Math.round(this._rotation / quarterTurn) * quarterTurn;
  }

  slerp2D(from, to, t) {
    let delta = to - from;
    while (delta > Math.PI) delta -= 2 * Math.PI;
    while (delta < -Math.PI) delta += 2 * Math.PI;
    return from + delta * t;
  }

  updateGroundRotation(dt) {
    const targetRotation = this.convertToClosestRotation();
    const snapSpeed = 0.1575 * 3;
    const t = Math.min(1 * dt, snapSpeed * dt);
    this._rotation = this.slerp2D(this._rotation, targetRotation, t);
  }

  updateShipRotation(dt) {
    const vY = -(this.p.y - this.p.lastY);
    const vX = 10.3860036 * dt;
    if (vX * vX + vY * vY >= 0.6 * dt) {
      const targetAngle = Math.atan2(vY, vX);
      const slowness = 0.15;
      const t = Math.min(1 * dt, slowness * dt);
      this._rotation = this.slerp2D(this._rotation, targetAngle, t);
    }
  }

  playerIsFalling() {
    return this.p.gravityFlipped ? this.p.yVelocity > 3.832796 : this.p.yVelocity < 3.832796;
  }

  updateJump(dt) {
    if (this.p.isFlying) {
      this._updateFlyJump(dt);
      return;
    }
    if (this.p.upKeyDown && this.p.canJump) {
      this.p.isJumping = true;
      this.p.onGround = false;
      this.p.canJump = false;
      this.p.upKeyPressed = false;
      this.p.yVelocity = 22.360064 * this.flipMod();
      this.runRotateAction();
    } else if (this.p.isJumping) {
      this.p.yVelocity -= gravity * dt * this.flipMod();
      if (this.playerIsFalling()) {
        this.p.isJumping = false;
        this.p.onGround = false;
      }
    } else {
      if (this.playerIsFalling()) this.p.canJump = false;
      this.p.yVelocity -= gravity * dt * this.flipMod();
      if (this.p.gravityFlipped) this.p.yVelocity = Math.min(this.p.yVelocity, 30);
      else this.p.yVelocity = Math.max(this.p.yVelocity, -30);
      if (this._isFallingPastThreshold() && !this.rotateActionActive) this.runRotateAction();
      if (this.playerIsFalling()) {
        const isFallingFast = this.p.gravityFlipped ? this.p.yVelocity > 4 : this.p.yVelocity < -4;
        if (isFallingFast) this.p.onGround = false;
      }
    }
  }

  _updateFlyJump(dt) {
    let thrust = 0.8;
    if (this.p.upKeyDown && !this.p.wasBoosted) thrust = -1;
    if (!this.p.upKeyDown && !this.playerIsFalling()) thrust = 1.2;
    let drag = 0.4;
    if (this.p.upKeyDown && this.playerIsFalling()) drag = 0.5;
    this.p.yVelocity -= gravity * dt * this.flipMod() * thrust * drag;
    if (this.p.upKeyDown) this.p.onGround = false;
    if (!this.p.wasBoosted) {
      if (this.p.gravityFlipped) {
        this.p.yVelocity = Math.max(this.p.yVelocity, -16);
        this.p.yVelocity = Math.min(this.p.yVelocity, 12.8);
      } else {
        this.p.yVelocity = Math.max(this.p.yVelocity, -12.8);
        this.p.yVelocity = Math.min(this.p.yVelocity, 16);
      }
    }
  }

  checkCollisions(cameraX) {
    const halfHeight = 30;
    const playerX = cameraX + playerScreenX;
    const y = this.p.y;
    const lastY = this.p.lastY;
    const leeway = this.p.isFlying ? 12 : 20;

    this.p.collideTop = 0;
    this.p.collideBottom = 0;
    this.p.onCeiling = false;
    let hitSomething = false;
    const nearby = this._gameLayer.getNearbySectionObjects(playerX);

    for (const obj of nearby) {
      const left = obj.x - obj.w / 2;
      const right = obj.x + obj.w / 2;
      const top = obj.y - obj.h / 2;
      const bottom = obj.y + obj.h / 2;
      if (playerX + 30 <= left || playerX - 30 >= right || y + halfHeight <= top || y - halfHeight >= bottom) continue;

      if (obj.type === portalFlyType) {
        if (!obj.activated) {
          obj.activated = true;
          this._playPortalShine(obj);
          this.enterShipMode(obj);
        }
      } else if (obj.type === portalCubeType) {
        if (!obj.activated) {
          obj.activated = true;
          this._playPortalShine(obj);
          this.exitShipMode();
        }
      } else if (obj.type === hazardType) {
        this.killPlayer();
        return;
      } else if (obj.type === solidType) {
        let topY = y - halfHeight + leeway;
        let topYPrev = lastY - halfHeight + leeway;
        let bottomY = y + halfHeight - leeway;
        let bottomYPrev = lastY + halfHeight - leeway;
        const tolerance = 9;
        const isOverlapping =
          playerX + tolerance > left && playerX - tolerance < right && y + tolerance > top && y - tolerance < bottom;
        const isGoingDown = (this.p.yVelocity <= 0 || this.p.onGround) && (topY >= bottom || topYPrev >= bottom);
        if (isOverlapping && !isGoingDown) {
          this.killPlayer();
          return;
        }
        if (playerX + 30 - 5 > left && playerX - 30 + 5 < right) {
          if ((topY >= bottom || topYPrev >= bottom) && (this.p.yVelocity <= 0 || this.p.onGround)) {
            this.p.y = bottom + halfHeight;
            this.hitGround();
            hitSomething = true;
            this.p.collideBottom = bottom;
            if (!this.p.isFlying) this._checkSnapJump(obj);
            continue;
          }
          if ((bottomY <= top || bottomYPrev <= top) && (this.p.yVelocity >= 0 || this.p.onGround) && this.p.isFlying) {
            this.p.y = top - halfHeight;
            this.hitGround();
            this.p.onCeiling = true;
            this.p.collideTop = top;
            continue;
          }
        }
      }
    }

    if (this.p.collideTop !== 0 && this.p.collideBottom !== 0) {
      if (Math.abs(this.p.collideTop - this.p.collideBottom) < 48) {
        this.killPlayer();
        return;
      }
    }

    const floorY = this._gameLayer.getFloorY();
    if (!hitSomething && this.p.y <= floorY + 30) {
      this.p.y = floorY + 30;
      this.hitGround();
    }
    const ceilingY = this._gameLayer.getCeilingY();
    if (ceilingY !== null && this.p.y >= ceilingY - 30) {
      this.p.y = ceilingY - 30;
      this.hitGround();
      this.p.onCeiling = true;
    }
    if (this.p.isFlying) {
      const belowFloor = this.p.y <= floorY + 30;
      const aboveCeiling = ceilingY !== null && this.p.y >= ceilingY - 30;
      if (!hitSomething && !belowFloor && this.p.collideTop === 0 && !aboveCeiling) this.p.onGround = false;
    }
  }

  drawHitboxes(gfx, cameraX, cameraY) {
    gfx.clear();
    if (!this._showHitboxes) return;
    const halfWidth = 30;
    const halfHeight = 30;
    const playerX = cameraX + playerScreenX;
    const y = this.p.y;
    const leeway = this.p.isFlying ? 12 : 20;
    const nearby = this._gameLayer.getNearbySectionObjects(playerX);
    for (const obj of nearby) {
      const objScreenX = obj.x - cameraX;
      const objScreenY = gameToScreenY(obj.y) + cameraY;
      let color = 65280;
      if (obj.type === hazardType) color = 16729156;
      else if (obj.type === portalFlyType || obj.type === portalCubeType) color = 4491519;
      gfx.lineStyle(2, color, 0.7);
      gfx.strokeRect(objScreenX - obj.w / 2, objScreenY - obj.h / 2, obj.w, obj.h);
    }
    const screenX = playerScreenX;
    const screenY = gameToScreenY(y) + cameraY;
    gfx.lineStyle(2, 65535, 0.8);
    gfx.strokeRect(screenX - halfWidth, screenY - halfHeight, tileSize, tileSize);
    gfx.lineStyle(2, 16776960, 0.8);
    gfx.strokeRect(screenX - halfWidth + 5, screenY - halfHeight, 50, tileSize);
    gfx.lineStyle(2, 16711680, 0.8);
    gfx.strokeRect(screenX - halfWidth, screenY - halfHeight + 5, tileSize, 50);
    let topY = gameToScreenY(y - halfHeight + leeway) + cameraY;
    let bottomY = gameToScreenY(y + halfHeight - leeway) + cameraY;
    gfx.lineStyle(2, 16746496, 0.9);
    gfx.lineBetween(screenX - halfWidth - 8, topY, screenX + halfWidth + 8, topY);
    gfx.lineBetween(screenX - halfWidth - 8, bottomY, screenX + halfWidth + 8, bottomY);
    gfx.lineStyle(2, 16777215, 1);
    gfx.strokeRect(screenX - 9, screenY - 9, 36, 18);
  }

  setShowHitboxes(enabled) {
    this._showHitboxes = enabled;
  }

  playEndAnimation(endX, onComplete, endGameY) {
    this._endAnimating = true;
    const scene = this._scene;
    const portalGameY = endGameY || 240;
    const playerWorldX = scene._playerWorldX;
    const playerY = this.p.y;
    const targetX = endX + 100;
    const targetY = portalGameY - 40;
    const startX = playerWorldX;
    const startY = playerY;
    const controlX = playerWorldX + 80;
    const controlY = portalGameY + 300;
    const visibleLayers = [
      this._playerSpriteLayer,
      this._playerGlowLayer,
      this._playerOverlayLayer,
      this._playerExtraLayer,
      this._shipSpriteLayer,
      this._shipGlowLayer,
      this._shipOverlayLayer,
      this._shipExtraLayer,
    ]
      .filter((layer) => layer && layer.sprite.visible)
      .map((layer) => layer.sprite);

    this._particleEmitter.stop();
    this._flyParticleEmitter.stop();
    this._flyParticle2Emitter.stop();
    this._shipDragEmitter.stop();

    const isFlying = this.p.isFlying;
    const shipLayers = [this._shipSpriteLayer, this._shipGlowLayer, this._shipOverlayLayer, this._shipExtraLayer];
    const playerLayers = [this._playerSpriteLayer, this._playerGlowLayer, this._playerOverlayLayer, this._playerExtraLayer];
    const mappedLayers = visibleLayers.map((spr) => {
      let localY = 0;
      if (isFlying) {
        const isShip = shipLayers.some((l) => l && l.sprite === spr);
        const isPlayer = playerLayers.some((l) => l && l.sprite === spr);
        if (isShip) localY = 10;
        else if (isPlayer) localY = -10;
      }
      return { spr, localY };
    });
    const streak = this._streak;
    const tweenObj = { val: 0 };
    scene.tweens.add({
      targets: tweenObj,
      val: 1,
      duration: 1000,
      ease: (t) => Math.pow(t, 1.2),
      onUpdate: () => {
        const t = tweenObj.val;
        const bezierX =
          Math.pow(1 - t, 3) * startX + 3 * Math.pow(1 - t, 2) * t * startX + 3 * (1 - t) * t * t * controlX + t * t * t * targetX;
        const bezierY =
          Math.pow(1 - t, 3) * startY + 3 * Math.pow(1 - t, 2) * t * startY + 3 * (1 - t) * t * t * controlY + t * t * t * targetY;
        const screenX = bezierX - scene._cameraX;
        const screenYVal = gameToScreenY(bezierY) + scene._cameraY;
        const alpha = 1 - t * t;
        const baseRot = mappedLayers[0].spr.rotation;
        const cosR = Math.cos(baseRot);
        const sinR = Math.sin(baseRot);
        for (const mappedLayer of mappedLayers) {
          const dx = -mappedLayer.localY * sinR;
          const dy = mappedLayer.localY * cosR;
          mappedLayer.spr.setPosition(screenX + dx, screenYVal + dy);
          mappedLayer.spr.setAlpha(alpha);
        }
        streak.setPosition(bezierX, gameToScreenY(bezierY));
        streak.update(scene.game.loop.delta / 1000);
      },
      onComplete: () => {
        for (const mappedL of mappedLayers) mappedL.spr.setVisible(false);
        streak.stop();
        streak.reset();
        onComplete();
      },
    });
    for (const layer of visibleLayers) {
      scene.tweens.add({
        targets: layer,
        angle: layer.angle + 360,
        duration: 1000,
        ease: (t) => Math.pow(t, 1.5),
      });
    }
  }

  reset() {
    this._cleanupExplosion();
    this._endAnimating = false;
    this._lastLandObject = null;
    this._lastXOffset = 0;
    this.stopRotation();
    this.rotateActionTime = 0;
    this._rotation = 0;
    this._lastCameraX = 0;
    this._lastCameraY = 0;
    this.setCubeVisible(true);
    this.setShipVisible(false);
    for (const layer of this._allLayers) {
      if (layer) layer.sprite.setAlpha(1);
    }
    for (const layer of this._playerLayers) {
      if (layer) layer.sprite.setScale(1);
    }
    this._particleEmitter.stop();
    this._particleActive = false;
    this._flyParticleEmitter.stop();
    this._flyParticleActive = false;
    this._flyParticle2Emitter.stop();
    this._flyParticle2Active = false;
    this._shipDragEmitter.stop();
    this._shipDragActive = false;
    this._streak.stop();
    this._streak.reset();
  }
}
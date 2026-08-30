import Phaser from "./phaser.js";
import {
  AddBlend,
  NormalBlend,
  ceilingHeight,
  gameToScreenY,
  gameWidth,
  greenTint,
  gridSize,
  hazardType,
  playerScreenX,
  portalCubeType,
  portalFlyType,
  solidType,
  verticalOffset,
} from "./constants.js";
import { findFrameInAtlas, addImage } from "./atlas.js";
import { GameObject, getObjectDef, typeHazard, typePortal, typeSolid, typeSpeed, typeTrigger } from "./object-defs.js";
import { parseLevelData } from "./level-data.js";

const SECTION_SIZE = 400;
const EFFECT_MARGIN = 140;
const EFFECT_OFFSET = 200;

export class GameLayer {
  constructor(scene, cameraXRef) {
    this._scene = scene;
    this._cameraXRef = cameraXRef;
    this.additiveContainer = scene.add.container(0, 0).setDepth(-1);
    this.container = scene.add.container(0, 0);
    this.topContainer = scene.add.container(0, 0).setDepth(13);
    this.objects = [];
    this.endXPos = 0;
    this._groundY = 0;
    this._ceilingY = null;
    this._flyGroundActive = false;
    this._groundAnimFrom = 0;
    this._groundAnimTo = 0;
    this._groundAnimTime = 0;
    this._groundAnimDuration = 0;
    this._groundAnimating = false;
    this._groundTargetValue = 0;
    this._flyFloorY = 0;
    this._flyCeilingY = 0;
    this.flyCameraTarget = null;
    this._colorTriggers = [];
    this._colorTriggerIdx = 0;
    this._audioScaleSprites = [];
    this._enterEffectTriggers = [];
    this._enterEffectTriggerIdx = 0;
    this._activeEnterEffect = 0;
    this._activeExitEffect = 0;
    this._sections = [];
    this._sectionContainers = [];
    this._collisionSections = [];
    this._nearbyBuffer = [];
    this._visMinSec = -1;
    this._visMaxSec = -1;
    this._groundStartScreenY = gameToScreenY(0);
    this._ceilingStartScreenY = 0;
    this._buildGround();
  }

  loadLevel(levelId) {
    const { objects } = parseLevelData(levelId);
    this._spawnLevelObjects(objects);
  }

  _buildGround() {
    const scene = this._scene;
    const groundFrame = scene.textures.getFrame("GJ_WebSheet", "groundSquare_01_001.png");
    this._tileW = groundFrame ? groundFrame.width : 1012;
    this._groundTiles = [];
    this._ceilingTiles = [];

    const tileCount = Math.ceil(gameWidth / this._tileW) + 2;
    const groundScreenY = gameToScreenY(0);
    const startWorldX = -playerScreenX;

    for (let i = 0; i < tileCount; i++) {
      const tileWorldX = startWorldX + i * this._tileW;

      const groundTile = scene.add.image(0, groundScreenY, "GJ_WebSheet", "groundSquare_01_001.png");
      groundTile.setOrigin(0, 0);
      groundTile.setTint(17578);
      groundTile.setDepth(20);
      groundTile._worldX = tileWorldX;
      this._groundTiles.push(groundTile);

      const ceilingTile = scene.add.image(0, groundScreenY, "GJ_WebSheet", "groundSquare_01_001.png");
      ceilingTile.setOrigin(0, 1);
      ceilingTile.setFlipY(true);
      ceilingTile.setTint(17578);
      ceilingTile.setDepth(20);
      ceilingTile.setVisible(false);
      ceilingTile._worldX = tileWorldX;
      this._ceilingTiles.push(ceilingTile);
    }
    this._maxGroundWorldX = startWorldX + (tileCount - 1) * this._tileW;

    const floorLineFrame = scene.textures.getFrame("GJ_WebSheet", "floorLine_01_001.png");
    const floorLineWidth = floorLineFrame ? floorLineFrame.width : 888;
    const floorLineScale = gameWidth / floorLineWidth;

    this._groundLine = scene.add
      .image(gameWidth / 2, groundScreenY - 1, "GJ_WebSheet", "floorLine_01_001.png")
      .setOrigin(0.5, 0)
      .setScale(floorLineScale, 1)
      .setBlendMode(AddBlend)
      .setDepth(21)
      .setScrollFactor(0);

    this._ceilingLine = scene.add
      .image(gameWidth / 2, groundScreenY + 1, "GJ_WebSheet", "floorLine_01_001.png")
      .setOrigin(0.5, 1)
      .setScale(floorLineScale, 1)
      .setFlipY(true)
      .setBlendMode(AddBlend)
      .setDepth(21)
      .setScrollFactor(0)
      .setVisible(false);

    const shadowAlpha = 100 / 255;
    this._groundShadowL = scene.add
      .image(-1, groundScreenY, "GJ_WebSheet", "groundSquareShadow_001.png")
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(22)
      .setAlpha(shadowAlpha)
      .setScale(0.7, 1)
      .setBlendMode(NormalBlend);

    this._groundShadowR = scene.add
      .image(gameWidth + 1, groundScreenY, "GJ_WebSheet", "groundSquareShadow_001.png")
      .setOrigin(1, 0)
      .setScrollFactor(0)
      .setDepth(22)
      .setAlpha(shadowAlpha)
      .setScale(0.7, 1)
      .setFlipX(true)
      .setBlendMode(NormalBlend);

    this._ceilingShadowL = scene.add
      .image(-1, groundScreenY, "GJ_WebSheet", "groundSquareShadow_001.png")
      .setOrigin(0, 1)
      .setScrollFactor(0)
      .setDepth(22)
      .setAlpha(shadowAlpha)
      .setScale(0.7, 1)
      .setFlipY(true)
      .setBlendMode(NormalBlend)
      .setVisible(false);

    this._ceilingShadowR = scene.add
      .image(gameWidth + 1, groundScreenY, "GJ_WebSheet", "groundSquareShadow_001.png")
      .setOrigin(1, 1)
      .setScrollFactor(0)
      .setDepth(22)
      .setAlpha(shadowAlpha)
      .setScale(0.7, 1)
      .setFlipX(true)
      .setFlipY(true)
      .setBlendMode(NormalBlend)
      .setVisible(false);
  }

  resizeScreen() {
    const scene = this._scene;
    const tileWidth = this._tileW;
    const tileCount = Math.ceil(gameWidth / tileWidth) + 2;
    const groundScreenY = gameToScreenY(0);

    while (this._groundTiles.length < tileCount) {
      const newWorldX = this._maxGroundWorldX + tileWidth;

      const groundTile = scene.add.image(0, groundScreenY, "GJ_WebSheet", "groundSquare_01_001.png");
      groundTile.setOrigin(0, 0);
      groundTile.setDepth(20);
      groundTile.setTint((this._groundTiles[0] && this._groundTiles[0].tintTopLeft) || 17578);
      groundTile._worldX = newWorldX;
      this._groundTiles.push(groundTile);

      const ceilingTile = scene.add.image(0, groundScreenY, "GJ_WebSheet", "groundSquare_01_001.png");
      ceilingTile.setOrigin(0, 1);
      ceilingTile.setFlipY(true);
      ceilingTile.setTint((this._groundTiles[0] && this._groundTiles[0].tintTopLeft) || 17578);
      ceilingTile.setDepth(20);
      ceilingTile.setVisible(false);
      ceilingTile._worldX = newWorldX;
      this._ceilingTiles.push(ceilingTile);
      this._maxGroundWorldX = newWorldX;
    }

    const floorLineFrame = scene.textures.getFrame("GJ_WebSheet", "floorLine_01_001.png");
    const floorLineScale = gameWidth / (floorLineFrame ? floorLineFrame.width : 888);
    this._groundLine.x = gameWidth / 2;
    this._groundLine.setScale(floorLineScale, 1);
    this._ceilingLine.x = gameWidth / 2;
    this._ceilingLine.setScale(floorLineScale, 1);
    this._groundShadowR.x = gameWidth + 1;
    this._ceilingShadowR.x = gameWidth + 1;
  }

  updateGroundTiles(cameraY = 0) {
    const cameraXValue = this._cameraXRef.value;
    const tileWidth = this._tileW;
    let maxWorldX = this._maxGroundWorldX || -Infinity;

    let groundScreenY;
    let ceilingScreenY;
    if (this._flyGroundActive && this._groundTargetValue > 0.001) {
      const animValue = this._groundTargetValue;
      const groundTargetY = 620;
      const ceilingTargetY = 20;
      groundScreenY = this._groundStartScreenY + (groundTargetY - this._groundStartScreenY) * animValue;
      ceilingScreenY = this._ceilingStartScreenY + (ceilingTargetY - this._ceilingStartScreenY) * animValue;
      const floorScreenY = gameToScreenY(0) + cameraY;
      if (groundScreenY > floorScreenY) groundScreenY = floorScreenY;
    } else {
      groundScreenY = gameToScreenY(0) + cameraY;
      ceilingScreenY = 0;
    }

    for (let i = 0; i < this._groundTiles.length; i++) {
      const groundTile = this._groundTiles[i];
      const ceilingTile = this._ceilingTiles[i];
      if (groundTile._worldX + tileWidth <= cameraXValue) {
        groundTile._worldX = maxWorldX + tileWidth;
        ceilingTile._worldX = groundTile._worldX;
        maxWorldX = groundTile._worldX;
        this._maxGroundWorldX = maxWorldX;
      }
      const tileScreenX = groundTile._worldX - cameraXValue;
      groundTile.x = tileScreenX;
      groundTile.y = groundScreenY;
      ceilingTile.x = tileScreenX;
      ceilingTile.y = ceilingScreenY;
      ceilingTile.setVisible(this._flyGroundActive && this._groundTargetValue > 0);
    }

    this._groundLine.y = groundScreenY;
    if (this._flyGroundActive && this._groundTargetValue > 0) {
      this._ceilingLine.y = ceilingScreenY;
      this._ceilingLine.setVisible(true);
    } else {
      this._ceilingLine.setVisible(false);
    }
    this._groundShadowL.y = groundScreenY;
    this._groundShadowR.y = groundScreenY;

    const flyGroundVisible = this._flyGroundActive && this._groundTargetValue > 0;
    this._ceilingShadowL.y = ceilingScreenY;
    this._ceilingShadowR.y = ceilingScreenY;
    this._ceilingShadowL.setVisible(flyGroundVisible);
    this._ceilingShadowR.setVisible(flyGroundVisible);
  }

  shiftGroundTiles(offset) {
    for (let i = 0; i < this._groundTiles.length; i++) {
      this._groundTiles[i]._worldX += offset;
      this._ceilingTiles[i]._worldX += offset;
    }
    this._maxGroundWorldX += offset;
  }

  resetGroundTiles(startX) {
    const tileWidth = this._tileW;
    for (let i = 0; i < this._groundTiles.length; i++) {
      this._groundTiles[i]._worldX = startX + i * tileWidth;
      this._ceilingTiles[i]._worldX = startX + i * tileWidth;
    }
    this._maxGroundWorldX = startX + (this._groundTiles.length - 1) * tileWidth;
    this.resetGroundState();
  }

  resetGroundState() {
    this._flyGroundActive = false;
    this._groundTargetValue = 0;
    this._groundAnimating = false;
    this._groundY = 0;
    this._ceilingY = null;
    this.flyCameraTarget = null;
  }

  _computeFlyBounds(playerY) {
    let floorY = playerY - 300;
    floorY = Math.floor(floorY / gridSize) * gridSize;
    floorY = Math.max(0, floorY);
    return { floorY, ceilingY: floorY + ceilingHeight };
  }

  setFlyMode(enabled, playerY) {
    if (enabled) {
      const bounds = this._computeFlyBounds(playerY);
      this._flyFloorY = bounds.floorY;
      this._flyCeilingY = bounds.ceilingY;
      this._flyGroundActive = true;
      const flyTargetY = this._flyFloorY + 300;
      this.flyCameraTarget = flyTargetY - 320 + verticalOffset;
      if (this.flyCameraTarget < 0) this.flyCameraTarget = 0;
      const sceneCameraY = (this._scene && this._scene._cameraY) || 0;
      this._groundStartScreenY = gameToScreenY(0) + sceneCameraY;
      this._ceilingStartScreenY = 0;
      this._groundAnimFrom = this._groundTargetValue;
      this._groundAnimTo = 1;
      this._groundAnimTime = 0;
      this._groundAnimDuration = 0.5;
      this._groundAnimating = true;
    } else {
      this.flyCameraTarget = null;
      this._groundAnimFrom = this._groundTargetValue;
      this._groundAnimTo = 0;
      this._groundAnimTime = 0;
      this._groundAnimDuration = 0.5;
      this._groundAnimating = true;
    }
  }

  stepGroundAnimation(dt) {
    if (!this._groundAnimating) return;
    this._groundAnimTime += dt;
    const progress = this._groundAnimDuration > 0 ? Math.min(this._groundAnimTime / this._groundAnimDuration, 1) : 1;
    this._groundTargetValue = this._groundAnimFrom + (this._groundAnimTo - this._groundAnimFrom) * progress;
    if (progress >= 1) {
      this._groundAnimating = false;
      this._groundTargetValue = this._groundAnimTo;
      if (this._groundAnimTo === 0) this._flyGroundActive = false;
    }
  }

  getFloorY() {
    return this._flyGroundActive ? this._flyFloorY : 0;
  }

  getCeilingY() {
    return this._flyGroundActive ? this._flyCeilingY : null;
  }

  _computeSpriteOffset(scene, frameName) {
    const frameEntry = findFrameInAtlas(scene, frameName);
    if (!frameEntry) return { dx: 0, dy: 0 };
    const frameObj = scene.textures.get(frameEntry.atlas).get(frameEntry.frame);
    if (!frameObj) return { dx: 0, dy: 0 };
    const customData = frameObj.customData || {};
    if (customData.gjSpriteOffset) {
      return { dx: customData.gjSpriteOffset.x || 0, dy: -(customData.gjSpriteOffset.y || 0) };
    }
    const realWidth = frameObj.realWidth;
    const realHeight = frameObj.realHeight;
    const width = frameObj.width;
    const height = frameObj.height;
    let srcX = 0;
    let srcY = 0;
    if (customData.spriteSourceSize) {
      srcX = customData.spriteSourceSize.x || 0;
      srcY = customData.spriteSourceSize.y || 0;
    }
    return { dx: realWidth / 2 - (srcX + width / 2), dy: realHeight / 2 - (srcY + height / 2) };
  }

  _applyVisualProps(scene, sprite, frameName, props, def = null) {
    if (!sprite) return;
    const { dx, dy } = this._computeSpriteOffset(scene, frameName);
    if (props.flipX) sprite.setFlipX(true);
    if (props.flipY) sprite.setFlipY(true);
    const totalAngle = (sprite.getData("gjBaseRotationDeg") || 0) + props.rot;
    if (totalAngle !== 0) sprite.setAngle(totalAngle);
    if (props.scale !== 1) sprite.setScale(props.scale);
    if (def) {
      if (def.tint !== undefined) sprite.setTint(def.tint);
      else if (def.black) sprite.setTint(0);
    }
  }

  _addVisualSprite(sprite, def = null) {
    if (!sprite) return;
    if (def && def.blend === "additive") {
      sprite.setBlendMode(AddBlend);
      sprite._eeLayer = 0;
    } else if (def && def._portalFront) {
      sprite._eeLayer = 2;
    } else if (def && def.z !== undefined && def.z < 0) {
      sprite._eeLayer = 0;
    } else {
      sprite._eeLayer = 1;
    }
  }

  _getGlowFrameName(frameName) {
    return frameName && frameName.endsWith("_001.png") ? frameName.replace("_001.png", "_glow_001.png") : null;
  }

  _addGlowSprite(scene, x, y, frameName, props, worldX) {
    const glowFrameName = this._getGlowFrameName(frameName);
    if (!glowFrameName) return;
    if (!findFrameInAtlas(scene, glowFrameName) && !scene.textures.exists(glowFrameName)) return;
    const glowSprite = addImage(scene, x, y, glowFrameName);
    if (glowSprite) {
      this._applyVisualProps(scene, glowSprite, glowFrameName, props);
      glowSprite.setBlendMode(AddBlend);
      glowSprite._eeLayer = 0;
      if (worldX !== undefined) {
        glowSprite._eeWorldX = worldX;
        glowSprite._eeBaseY = y;
        this._addToSection(glowSprite);
      }
    }
  }

  _spawnLevelObjects(objects) {
    const scene = this._scene;
    this._lastObjectX = 0;

    for (const rawObj of objects) {
      const objDef = getObjectDef(rawObj.id);

      if (objDef && objDef.type === typeTrigger) {
        if (rawObj.id === 29 || rawObj.id === 30) {
          this._colorTriggers.push({
            x: 2 * rawObj.x,
            index: rawObj.id === 29 ? 1000 : 1001,
            color: {
              r: parseInt(rawObj._raw[7] ?? 255, 10),
              g: parseInt(rawObj._raw[8] ?? 255, 10),
              b: parseInt(rawObj._raw[9] ?? 255, 10),
            },
            duration: parseFloat(rawObj._raw[10] ?? 0),
            tintGround: rawObj._raw[14] === "1",
          });
        }
        if (objDef.enterEffect) {
          this._enterEffectTriggers.push({ x: 2 * rawObj.x, effect: objDef.enterEffect });
        }
        continue;
      }

      const worldX = 2 * rawObj.x;
      const gameY = 2 * rawObj.y;
      if (worldX > this._lastObjectX) this._lastObjectX = worldX;

      let frame = objDef ? objDef.frame : null;
      if (objDef && objDef.randomFrames) {
        frame = objDef.randomFrames[Math.floor(Math.random() * objDef.randomFrames.length)];
      }
      if (frame) {
        const spriteX = worldX;
        const spriteScreenY = gameToScreenY(gameY);
        const isBackLayer = (objDef.type === typePortal || objDef.type === typeSpeed) && frame.includes("_front_");

        if (isBackLayer) {
          const backFrame = frame.replace("_front_", "_back_");
          const backSprite = addImage(scene, spriteX, spriteScreenY, backFrame);
          if (backSprite) {
            this._applyVisualProps(scene, backSprite, backFrame, rawObj);
            backSprite._eeLayer = 1;
            backSprite._eeWorldX = worldX;
            backSprite._eeBaseY = spriteScreenY;
            this._addToSection(backSprite);
          }
        }

        if (objDef.glow) this._addGlowSprite(scene, spriteX, spriteScreenY, frame, rawObj, worldX);

        const layerDef = isBackLayer ? { ...objDef, _portalFront: true } : objDef;
        const mainSprite = addImage(scene, spriteX, spriteScreenY, frame);
        if (mainSprite) {
          this._applyVisualProps(scene, mainSprite, frame, rawObj, objDef);
          this._addVisualSprite(mainSprite, layerDef);
          mainSprite._eeWorldX = worldX;
          mainSprite._eeBaseY = spriteScreenY;
          this._addToSection(mainSprite);
        }

        if (objDef && (objDef.type === typeSolid || objDef.type === typeHazard)) {
          const frame2Name = frame.replace("_001.png", "_2_001.png");
          const sprite2 = findFrameInAtlas(scene, frame2Name) ? addImage(scene, spriteX, spriteScreenY, frame2Name) : null;
          if (sprite2) {
            this._applyVisualProps(scene, sprite2, frame2Name, rawObj);
            this._addVisualSprite(sprite2);
            sprite2._eeWorldX = worldX;
            sprite2._eeBaseY = spriteScreenY;
            this._addToSection(sprite2);
          }
        }

        if (objDef.children) {
          for (const child of objDef.children) {
            let childDx = child.dx || 0;
            let childDy = child.dy || 0;
            if (child.localDx !== undefined || child.localDy !== undefined) {
              let localDx = child.localDx || 0;
              let localDy = child.localDy || 0;
              if (rawObj.flipX) localDx = -localDx;
              if (rawObj.flipY) localDy = -localDy;
              const rotRadians = ((rawObj.rot || 0) * Math.PI) / 180;
              childDx = localDx * Math.cos(rotRadians) - localDy * Math.sin(rotRadians);
              childDy = localDx * Math.sin(rotRadians) + localDy * Math.cos(rotRadians);
            }
            const childSprite = addImage(scene, spriteX + childDx, spriteScreenY + childDy, child.frame);
            if (childSprite) {
              this._applyVisualProps(scene, childSprite, child.frame, rawObj, child);
              if (child.audioScale) {
                childSprite.setScale(0.1);
                childSprite.setAlpha(0.9);
                childSprite._eeAudioScale = true;
                this._audioScaleSprites.push(childSprite);
              }
              if ((child.z !== undefined ? child.z : -1) < 0) {
                childSprite._eeLayer = 1;
                childSprite._eeBehindParent = true;
              } else {
                this._addVisualSprite(childSprite, child);
              }
              childSprite._eeWorldX = worldX + childDx;
              childSprite._eeBaseY = spriteScreenY + childDy;
              this._addToSection(childSprite);
            }
          }
        }
      }

      if (objDef && objDef.portalParticle && frame) {
        const particleScale = 2;
        const emitterX = worldX - 5 * particleScale;
        const emitterScreenY = gameToScreenY(gameY);
        const emitZone = {
          getRandomPoint: (point) => {
            const angle = ((190 * Math.random() + 85) * Math.PI) / 180;
            const dist = 20 * particleScale + 40 * Math.random() * particleScale;
            point.x = Math.cos(angle) * dist;
            point.y = Math.sin(angle) * dist;
            return point;
          },
        };
        const emitSpeed = 20;
        const particleEmitter = scene.add.particles(emitterX, emitterScreenY, "GJ_WebSheet", {
          frame: "square.png",
          lifespan: { min: 200, max: 1000 },
          speed: 0,
          scale: { start: 0.75, end: 0.125 },
          alpha: { start: 0.5, end: 0 },
          tint: objDef.portalParticleColor,
          blendMode: Phaser.BlendModes.ADD,
          frequency: 20,
          maxParticles: 0,
          emitting: true,
          emitZone: { type: "random", source: emitZone },
          emitCallback: (particle) => {
            const dx = -particle.x;
            const dy = -particle.y;
            const dist = Math.sqrt(dx * dx + dy * dy) || 1;
            const lifeSec = particle.life / 1000;
            const speed = (dist - emitSpeed) / (lifeSec || 0.3);
            particle.velocityX = (dx / dist) * speed;
            particle.velocityY = (dy / dist) * speed;
          },
        });
        particleEmitter.setDepth(14);
        particleEmitter._eeLayer = 2;
        particleEmitter._eeWorldX = worldX;
        particleEmitter._eeBaseY = emitterScreenY;
        this._addToSection(particleEmitter);
      }

      if (objDef) {
        if (objDef.type === typeSolid && objDef.gridW > 0 && objDef.gridH > 0) {
          const objWidth = objDef.gridW * gridSize;
          const objHeight = objDef.gridH * gridSize;
          const solidObj = new GameObject(solidType, worldX, gameY, objWidth, objHeight);
          this.objects.push(solidObj);
          this._addCollisionToSection(solidObj);
        } else if (objDef.type === typeHazard) {
          let hitboxWidth = 0;
          let hitboxHeight = 0;
          if (objDef.spriteW > 0 && objDef.spriteH > 0 && objDef.hitboxScaleX !== undefined && objDef.hitboxScaleY !== undefined) {
            hitboxWidth = objDef.spriteW * objDef.hitboxScaleX * 2;
            hitboxHeight = objDef.spriteH * objDef.hitboxScaleY * 2;
          } else if (objDef.gridW > 0 && objDef.gridH > 0) {
            hitboxWidth = 12 * objDef.gridW;
            hitboxHeight = 24 * objDef.gridH;
          }
          if (hitboxWidth > 0 && hitboxHeight > 0) {
            const hazardObj = new GameObject(hazardType, worldX, gameY, hitboxWidth, hitboxHeight);
            this.objects.push(hazardObj);
            this._addCollisionToSection(hazardObj);
          }
        } else if (objDef.type === typePortal) {
          const portalWidth = 90;
          const portalHeight = objDef.gridH * gridSize;
          let portalType = null;
          if (objDef.sub === "fly") portalType = portalFlyType;
          else if (objDef.sub === "cube") portalType = portalCubeType;
          if (portalType) {
            const portalObj = new GameObject(portalType, worldX, gameY, portalWidth, portalHeight);
            portalObj.portalY = gameY;
            this.objects.push(portalObj);
            this._addCollisionToSection(portalObj);
          }
        }
      }
    }

    this._colorTriggers.sort((a, b) => a.x - b.x);
    this._enterEffectTriggers.sort((a, b) => a.x - b.x);
    this.endXPos = Math.max(gameWidth + 1200, this._lastObjectX + 680);
  }

  createEndPortal(scene) {
    if (this.endXPos <= 0) return;
    const portalX = this.endXPos;
    const portalScreenY = gameToScreenY(240);
    const barCount = Math.round(16);

    this._endPortalContainer = scene.add.container(portalX, portalScreenY);
    for (let i = 0; i < barCount; i++) {
      const barSprite = scene.add
        .image(0, (i - Math.floor(barCount / 2)) * gridSize, "GJ_WebSheet", "square_02_001.png")
        .setAngle(-90);
      this._endPortalContainer.add(barSprite);
    }
    this.container.add(this._endPortalContainer);

    this._endPortalShine = scene.add.image(portalX - 58, portalScreenY, "GJ_WebSheet", "gradientBar.png");
    const shineFrame = scene.textures.getFrame("GJ_WebSheet", "gradientBar.png");
    const shineHeight = (shineFrame ? shineFrame.height : 0) || 64;
    this._endPortalShine.setBlendMode(AddBlend);
    this._endPortalShine.setTint(greenTint);
    this._endPortalShine.setScale(1, 960 / shineHeight);
    this.additiveContainer.add(this._endPortalShine);

    const emitterX = portalX - 30;
    const emitZone = {
      getRandomPoint: (point) => {
        const angle = ((85 + 190 * Math.random()) * Math.PI) / 180;
        const dist = 320 + 80 * (2 * Math.random() - 1);
        point.x = Math.cos(angle) * dist;
        point.y = Math.sin(angle) * dist;
        return point;
      },
    };
    this._endPortalEmitter = scene.add.particles(emitterX, portalScreenY, "GJ_WebSheet", {
      frame: "square.png",
      lifespan: { min: 200, max: 1000 },
      speed: 0,
      scale: { start: 0.75, end: 0.125 },
      alpha: { start: 1, end: 0 },
      tint: greenTint,
      blendMode: Phaser.BlendModes.ADD,
      frequency: 10,
      maxParticles: 100,
      emitting: true,
      emitZone: { type: "random", source: emitZone },
      emitCallback: (particle) => {
        const dx = -particle.x;
        const dy = -particle.y;
        const dist = Math.sqrt(dx * dx + dy * dy) || 1;
        const speed = (dist - 20) / (particle.life / 1000 || 0.3);
        particle.velocityX = (dx / dist) * speed;
        particle.velocityY = (dy / dist) * speed;
      },
    });
    this._endPortalEmitter.setDepth(14);
    this.topContainer.add(this._endPortalEmitter);
    this._endPortalGameY = 240;
  }

  updateEndPortalY(cameraY, isFlying) {
    if (!this._endPortalContainer) return;
    const targetGameY = 140 + cameraY;
    const finalGameY = isFlying ? targetGameY : Math.max(240, targetGameY);
    const screenY = gameToScreenY(finalGameY);
    this._endPortalContainer.y = screenY;
    this._endPortalShine.y = screenY;
    this._endPortalEmitter.y = screenY;
    this._endPortalGameY = finalGameY;
  }

  checkColorTriggers(cameraX) {
    const result = [];
    while (this._colorTriggerIdx < this._colorTriggers.length) {
      const trigger = this._colorTriggers[this._colorTriggerIdx];
      if (trigger.x > cameraX) break;
      result.push(trigger);
      this._colorTriggerIdx++;
    }
    return result;
  }

  resetColorTriggers() {
    this._colorTriggerIdx = 0;
  }

  _addToSection(sprite) {
    const sectionIndex = Math.max(0, Math.floor(sprite._eeWorldX / SECTION_SIZE));
    if (!this._sections[sectionIndex]) this._sections[sectionIndex] = [];
    this._sections[sectionIndex].push(sprite);

    const layer = sprite._eeLayer !== undefined ? sprite._eeLayer : 1;
    if (layer === 2) {
      this.topContainer.add(sprite);
      return;
    }
    if (!this._sectionContainers[sectionIndex]) {
      const containers = {
        additive: this._scene.add.container(0, 0),
        normal: this._scene.add.container(0, 0),
      };
      this.additiveContainer.add(containers.additive);
      this.container.add(containers.normal);
      this._sectionContainers[sectionIndex] = containers;
    }
    const sectionContainers = this._sectionContainers[sectionIndex];
    if (layer === 0) {
      sectionContainers.additive.add(sprite);
    } else if (sprite._eeBehindParent) {
      sectionContainers.normal.addAt(sprite, 0);
    } else {
      sectionContainers.normal.add(sprite);
    }
  }

  _addCollisionToSection(obj) {
    const sectionIndex = Math.max(0, Math.floor(obj.x / SECTION_SIZE));
    if (!this._collisionSections[sectionIndex]) this._collisionSections[sectionIndex] = [];
    this._collisionSections[sectionIndex].push(obj);
  }

  _setSectionVisible(sectionIndex, visible) {
    const containers = this._sectionContainers[sectionIndex];
    if (containers) {
      containers.additive.visible = visible;
      containers.normal.visible = visible;
    }
  }

  updateVisibility(cameraX) {
    const lastSection = this._sectionContainers.length - 1;
    if (lastSection < 0) return;
    const minSection = Math.max(0, Math.floor((cameraX - EFFECT_MARGIN) / SECTION_SIZE));
    const maxSection = Math.min(lastSection, Math.floor((cameraX + gameWidth + EFFECT_MARGIN) / SECTION_SIZE));
    const oldMinSec = this._visMinSec;
    const oldMaxSec = this._visMaxSec;

    if (oldMinSec < 0) {
      for (let i = 0; i <= lastSection; i++) this._setSectionVisible(i, i >= minSection && i <= maxSection);
      this._visMinSec = minSection;
      this._visMaxSec = maxSection;
      return;
    }

    if (minSection !== oldMinSec || maxSection !== oldMaxSec) {
      if (minSection > oldMinSec) {
        for (let i = oldMinSec; i <= Math.min(minSection - 1, oldMaxSec); i++) this._setSectionVisible(i, false);
      }
      if (maxSection < oldMaxSec) {
        for (let i = Math.max(maxSection + 1, oldMinSec); i <= oldMaxSec; i++) this._setSectionVisible(i, false);
      }
      if (minSection < oldMinSec) {
        for (let i = minSection; i <= Math.min(oldMinSec - 1, maxSection); i++) this._setSectionVisible(i, true);
      }
      if (maxSection > oldMaxSec) {
        for (let i = Math.max(oldMaxSec + 1, minSection); i <= maxSection; i++) this._setSectionVisible(i, true);
      }
      this._visMinSec = minSection;
      this._visMaxSec = maxSection;
    }
  }

  getNearbySectionObjects(x) {
    const sectionIndex = Math.max(0, Math.floor(x / SECTION_SIZE));
    const startSection = Math.max(0, sectionIndex - 1);
    const endSection = Math.min(this._collisionSections.length - 1, sectionIndex + 1);
    const buffer = this._nearbyBuffer;
    buffer.length = 0;
    for (let i = startSection; i <= endSection; i++) {
      const section = this._collisionSections[i];
      if (section) {
        for (let j = 0; j < section.length; j++) buffer.push(section[j]);
      }
    }
    return buffer;
  }

  checkEnterEffectTriggers(cameraX) {
    while (this._enterEffectTriggerIdx < this._enterEffectTriggers.length) {
      const trigger = this._enterEffectTriggers[this._enterEffectTriggerIdx];
      if (trigger.x > cameraX) break;
      this._activeEnterEffect = trigger.effect;
      this._activeExitEffect = trigger.effect;
      this._enterEffectTriggerIdx++;
    }
  }

  resetEnterEffectTriggers() {
    this._enterEffectTriggerIdx = 0;
    this._activeEnterEffect = 0;
    this._activeExitEffect = 0;
    for (let i = 0; i < this._sections.length; i++) {
      this._setSectionVisible(i, true);
      const section = this._sections[i];
      if (section) {
        for (let j = 0; j < section.length; j++) {
          const sprite = section[j];
          sprite._eeActive = false;
          sprite.visible = true;
          sprite.x = sprite._eeWorldX;
          sprite.y = sprite._eeBaseY;
          if (!sprite._eeAudioScale) sprite.setScale(1);
          sprite.setAlpha(1);
        }
      }
    }
  }

  applyEnterEffects(cameraX) {
    const leftX = cameraX;
    const rightX = cameraX + gameWidth;
    const centerX = cameraX + gameWidth / 2;
    const startSection = Math.max(0, Math.floor((leftX - EFFECT_MARGIN) / SECTION_SIZE));
    const endSection = Math.min(this._sections.length - 1, Math.floor((rightX + EFFECT_MARGIN) / SECTION_SIZE));

    for (let i = startSection; i <= endSection; i++) {
      const section = this._sections[i];
      if (!section) continue;
      const sectionX = i * SECTION_SIZE;
      const isFullyVisible = sectionX >= leftX + EFFECT_MARGIN && sectionX + SECTION_SIZE <= rightX - EFFECT_MARGIN;

      for (let j = 0; j < section.length; j++) {
        const sprite = section[j];
        if (isFullyVisible) {
          if (sprite._eeActive) {
            sprite._eeActive = false;
            sprite.y = sprite._eeBaseY;
            sprite.x = sprite._eeWorldX;
            if (!sprite._eeAudioScale) sprite.setScale(1);
            sprite.setAlpha(1);
          }
          continue;
        }

        const spriteWorldX = sprite._eeWorldX;
        const isRightSide = spriteWorldX > centerX;
        let progress;
        if (isRightSide) {
          progress = Math.max(0, Math.min(1, (rightX - spriteWorldX) / EFFECT_MARGIN));
        } else {
          progress = Math.max(0, Math.min(1, (spriteWorldX - leftX) / EFFECT_MARGIN));
        }
        if (progress >= 1) {
          if (sprite._eeActive) {
            sprite._eeActive = false;
            sprite.y = sprite._eeBaseY;
            sprite.x = sprite._eeWorldX;
            if (!sprite._eeAudioScale) sprite.setScale(1);
            sprite.setAlpha(1);
          }
          continue;
        }

        sprite._eeActive = true;
        const effect = isRightSide ? this._activeEnterEffect : this._activeExitEffect;
        const invProgress = 1 - progress;
        let targetY = sprite._eeBaseY;
        let targetX = sprite._eeWorldX;
        let targetAlpha = progress;
        let targetScale = 1;
        switch (effect) {
          case 0:
            break;
          case 1:
            targetY = sprite._eeBaseY + EFFECT_OFFSET * invProgress;
            break;
          case 2:
            targetY = sprite._eeBaseY - EFFECT_OFFSET * invProgress;
            break;
          case 3:
            targetX = sprite._eeWorldX - EFFECT_OFFSET * invProgress;
            break;
          case 4:
            targetX = sprite._eeWorldX + EFFECT_OFFSET * invProgress;
            break;
          case 5:
            if (!sprite._eeAudioScale) targetScale = progress;
            break;
          case 6:
            if (!sprite._eeAudioScale) targetScale = 1 + 0.75 * invProgress;
            break;
        }
        if (sprite.x !== targetX) sprite.x = targetX;
        if (sprite.y !== targetY) sprite.y = targetY;
        if (sprite.alpha !== targetAlpha) sprite.alpha = targetAlpha;
        if (!sprite._eeAudioScale && sprite.scaleX !== targetScale) sprite.setScale(targetScale);
      }
    }
  }

  setGroundColor(color) {
    for (const tile of this._groundTiles) tile.setTint(color);
    for (const tile of this._ceilingTiles) tile.setTint(color);
  }

  updateAudioScale(scale) {
    for (const sprite of this._audioScaleSprites) sprite.setScale(scale);
  }

  resetVisibility() {
    this._visMinSec = -1;
    this._visMaxSec = -1;
  }

  resetObjects() {
    for (const obj of this.objects) obj.activated = false;
    for (const sprite of this._audioScaleSprites) sprite.setScale(0.1);
  }
}
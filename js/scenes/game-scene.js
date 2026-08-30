import Phaser from "../phaser.js";
import {
  AddBlend,
  baselineY,
  colorChannel1Id,
  colorChannel2Id,
  gameHeight,
  gameToScreenY,
  gameWidth,
  greenTint,
  motionCoeff,
  onResize,
  playerScreenX,
  rotateStep,
  scrollCoeff,
  verticalOffset,
  yellowTint,
} from "../constants.js";
import { GameLayer } from "../game-layer.js";
import { Player, PlayerState } from "../player.js";
import { ColorManager } from "../color-manager.js";
import { AudioManager } from "../audio-manager.js";
import { expandRing, spawnExplosion } from "../effects.js";

export class GameScene extends Phaser.Scene {
  constructor() {
    super({ key: "GameScene" });
  }

  create() {
    this._bgSpeedX = 0.1;
    this._bgSpeedY = 0.1;
    this._menuCameraX = -playerScreenX;
    this._prevCameraX = -playerScreenX;
    this._bg = this.add
      .tileSprite(0, 0, gameWidth, gameHeight, "game_bg_01")
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(-10);

    const bgTextureHeight = this.textures.get("game_bg_01").source[0].height;
    this._bgInitY = bgTextureHeight - gameHeight - verticalOffset;
    this._cameraX = -playerScreenX;
    this._cameraY = 0;
    this._cameraXRef = { value: -playerScreenX, _v: -playerScreenX };

    this._state = new PlayerState();
    this._level = new GameLayer(this, this._cameraXRef);
    this._player = new Player(this, this._state, this._level);
    this._colorManager = new ColorManager();
    this._audio = new AudioManager(this);

    const levelData = this.cache.text.get("level_1");
    if (levelData) this._level.loadLevel(levelData);
    this._level.createEndPortal(this);

    this._glitterCenterX = 0;
    this._glitterCenterY = baselineY;
    this._glitterEmitter = this.add
      .particles(0, 0, "GJ_WebSheet", {
        frame: "square.png",
        speed: 0,
        scale: { start: 0.375, end: 0 },
        alpha: { start: 1, end: 0 },
        lifespan: { min: 200, max: 1800 },
        frequency: 60,
        blendMode: AddBlend,
        tint: greenTint,
        emitting: false,
        emitCallback: (particle) => {
          particle.x = this._glitterCenterX + (2 * Math.random() - 1) * (gameWidth / 1.8);
          particle.y = this._glitterCenterY + 320 * (2 * Math.random() - 1);
        },
      });
    this._level.additiveContainer.add(this._glitterEmitter);

    this._bg.setTint(this._colorManager.getHex(colorChannel1Id));
    this._level.setGroundColor(this._colorManager.getHex(colorChannel2Id));
    this._level.additiveContainer.setVisible(false);
    this._level.container.setVisible(false);
    this._level.topContainer.setVisible(false);

    this._attempts = 1;
    this._bestPercent = 0;
    this._lastPercent = 0;
    this._endPortalGameY = 240;
    this._resetGameplayState();
    this._totalJumps = 0;
    this._playTime = 0;
    this._menuActive = true;
    this._slideIn = false;
    this._slideGroundX = null;
    this._firstPlay = true;
    this._player.setCubeVisible(false);
    this._player.setShipVisible(false);

    this._logo = this.add.image(0, 100, "GJ_WebSheet", "GJ_logo_001.png").setScrollFactor(0).setDepth(30);
    this._robLogo = this.add
      .image(160, 555, "GJ_WebSheet", "RobTopLogoBig_001.png")
      .setScrollFactor(0)
      .setDepth(30)
      .setScale(0.9);
    this._copyrightText = this.add
      .text(0, 625, "\u00a9 2026 RobTop Games \u00b7 geometrydash.com", {
        fontSize: "14px",
        color: "#ffffff",
        fontFamily: "Arial",
      })
      .setOrigin(1, 1)
      .setScrollFactor(0)
      .setDepth(30)
      .setAlpha(0.3);
    this._tryMeImg = this.add.image(0, 182.5, "GJ_WebSheet", "tryMe_001.png").setScrollFactor(0).setDepth(30);
    this._downloadBtns = [];

    const downloadLinks = [
      { key: "downloadSteam_001", url: "https://store.steampowered.com/app/322170/Geometry_Dash" },
      {
        key: "downloadGoogle_001",
        url: "https://play.google.com/store/apps/details?id=com.robtopx.geometryjump&hl=en",
      },
      { key: "downloadApple_001", url: "https://apps.apple.com/us/app/geometry-dash/id625334537" },
    ];
    for (let i = 0; i < downloadLinks.length; i++) {
      const link = downloadLinks[i];
      const buttonScale = 1 / 1.5;
      const button = this.add
        .image(0, 0, "GJ_WebSheet", link.key + ".png")
        .setScrollFactor(0)
        .setDepth(30)
        .setScale(buttonScale)
        .setInteractive();
      this._makeBouncyButton(
        button,
        buttonScale,
        () => window.open(link.url, "_blank"),
        () => this._menuActive,
      );
      this._downloadBtns.push(button);
    }

    const isFullscreen = this.scale.isFullscreen;
    this._menuFsBtn = this.add
      .image(33, 33, "GJ_WebSheet", isFullscreen ? "toggleFullscreenOff_001.png" : "toggleFullscreenOn_001.png")
      .setScrollFactor(0)
      .setDepth(30)
      .setScale(0.64)
      .setAlpha(0.8)
      .setTint(Phaser.Display.Color.GetColor(0, Math.round(102), 255))
      .setInteractive();
    this._expandHitArea(this._menuFsBtn, 1.5);
    this._makeBouncyButton(
      this._menuFsBtn,
      0.64,
      () => {
        const willBeFullscreen = !this.scale.isFullscreen;
        this._menuFsBtn.setTexture("GJ_WebSheet", willBeFullscreen ? "toggleFullscreenOff_001.png" : "toggleFullscreenOn_001.png");
        this._expandHitArea(this._menuFsBtn, 1.5);
        this._toggleFullscreen();
      },
      () => this._menuActive,
    );

    this._menuInfoBtn = this.add
      .image(gameWidth - 30 - 3, 33, "GJ_WebSheet", "GJ_infoIcon_001.png")
      .setScrollFactor(0)
      .setDepth(30)
      .setScale(0.64)
      .setAlpha(0.8)
      .setTint(Phaser.Display.Color.GetColor(0, Math.round(102), 255))
      .setInteractive();
    this._expandHitArea(this._menuInfoBtn, 1.5);
    this._makeBouncyButton(
      this._menuInfoBtn,
      0.64,
      () => {
        this._buildInfoPopup();
      },
      () => this._menuActive && !this._infoPopup,
    );

    this._menuGlitter = this.add
      .particles(0, 0, "GJ_WebSheet", {
        frame: "square.png",
        speed: 0,
        scale: { start: 0.5, end: 0 },
        alpha: { start: 0.6, end: 0.2 },
        lifespan: { min: 1000, max: 2000 },
        frequency: 35,
        blendMode: AddBlend,
        tint: 20670,
        x: { min: -130, max: 130 },
        y: { min: -100, max: 100 },
      })
      .setScrollFactor(0)
      .setDepth(29);

    this._playBtn = this.add.image(0, 0, "GJ_WebSheet", "GJ_playBtn_001.png").setScrollFactor(0).setDepth(30).setInteractive();
    this._playBtnPressed = false;
    this._makeBouncyButton(
      this._playBtn,
      1,
      () => {
        this._audio.playEffect("playSound_01", { volume: 1 });
        this._startGame();
      },
      () => this._menuActive && !this._playBtnPressed,
    );

    this._positionMenuItems();
    this._spaceWasDown = false;
    this._spaceKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
    this._upKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.UP);

    this._pauseBtn = this.add
      .image(gameWidth - 30, 30, "GJ_WebSheet", "GJ_pauseBtn_clean_001.png")
      .setScrollFactor(0)
      .setDepth(30)
      .setAlpha(75 / 255)
      .setVisible(false);
    this._pauseBtn.setInteractive();
    this._expandHitArea(this._pauseBtn, 2);
    this._pauseBtn.on("pointerdown", () => this._pauseGame());

    this._escKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.ESC);
    this._escKey.on("down", () => {
      if (this._paused) this._resumeGame();
      else if (!this._menuActive && !this._slideIn && !this._state.isDead && !this._levelWon) this._pauseGame();
    });

    this._paused = false;
    this._pauseContainer = null;
    this._sfxVolume = this.game.registry.get("userSfxVol") ?? 1;

    this.input.on("pointerdown", () => {
      if (!this._menuActive && !this._paused) this._pushButton();
    });
    this.input.on("pointerup", () => {
      if (!this._menuActive && !this._paused) this._releaseButton();
    });
    window.addEventListener("pointerup", () => this._releaseButton());
    window.addEventListener("touchend", () => this._releaseButton());

    this.scale.on("enterfullscreen", () => this._onFullscreenChange(true));
    this.scale.on("leavefullscreen", () => this._onFullscreenChange(false));

    this._buildHUD();

    document.addEventListener("visibilitychange", () => {
      if (document.hidden) this._audio.pauseMusic();
      else if (!this._menuActive && !this._paused && !this._state.isDead && !this._levelWon) this._audio.resumeMusic();
    });
    window.addEventListener("orientationchange", () => {
      this.time.delayedCall(100, () => this.scale.refresh());
    });
    window.addEventListener("resize", () => {
      this.scale.refresh();
    });

    if (this.game.registry.get("fadeInFromBlack")) {
      this.game.registry.remove("fadeInFromBlack");
      this.cameras.main.fadeIn(400, 0, 0, 0);
    }
  }

  _buildHUD() {
    this._attemptsLabel = this.add
      .bitmapText(0, 0, "bigFont", "Attempt\x201", 65)
      .setOrigin(0.5, 0.5)
      .setVisible(false);
    this._level.topContainer.add(this._attemptsLabel);
    this._positionAttemptsLabel();

    this._fpsText = this.add
      .text(gameWidth - 20, 10, "", { fontSize: "28px", fill: "#ff0000", fontFamily: "Arial" })
      .setOrigin(1, 0)
      .setScrollFactor(0)
      .setDepth(999)
      .setVisible(false);
    this._fpsAccum = 0;
    this._fpsFrames = 0;
    this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.H).on("down", () => {
      this._fpsText.setVisible(!this._fpsText.visible);
    });
  }

  toggleGlitter(visible) {
    if (visible) this._glitterEmitter.start();
    else this._glitterEmitter.stop();
  }

  _setParticleTimeScale(timeScale) {
    const applyScale = (obj) => {
      if (obj && obj.type === "ParticleEmitter") obj.timeScale = timeScale;
      if (obj && obj.list) obj.list.forEach(applyScale);
    };
    applyScale(this._level.container);
    applyScale(this._level.topContainer);
    if (this._glitterEmitter) this._glitterEmitter.timeScale = timeScale;
  }

  _pauseGame() {
    if (this._paused || this._menuActive || this._slideIn || this._state.isDead || this._levelWon) return;
    this._paused = true;
    this._pauseBtn.setVisible(false);
    this._audio.pauseMusic();
    this._setParticleTimeScale(0);
    this._buildPauseOverlay();
  }

  _resumeGame() {
    if (!this._paused) return;
    this._setParticleTimeScale(1);
    this._paused = false;
    this._pauseBtn.setVisible(true).setAlpha(75 / 255);
    this._audio.resumeMusic();
    if (this._pauseContainer) {
      this._pauseContainer.destroy();
      this._pauseContainer = null;
    }
  }

  _buildPauseOverlay() {
    const centerX = gameWidth / 2;
    const centerY = 320;
    const panelWidth = gameWidth - 40;

    this._pauseContainer = this.add.container(0, 0).setScrollFactor(0).setDepth(100);
    const dimRect = this.add.rectangle(centerX, centerY, gameWidth, gameHeight, 0, 75 / 255).setInteractive();
    this._pauseContainer.add(dimRect);

    const borderSize = 0.325 * this.textures.get("square04_001").source[0].width;
    const panel = this._drawScale9(centerX, centerY, panelWidth, 600, "square04_001", borderSize, 0, 150 / 255);
    this._pauseContainer.add(panel);

    const isFullscreen = this.scale.isFullscreen;
    const fsBtn = this.add
      .image(centerX - panelWidth / 2 + 40, 60, "GJ_WebSheet", isFullscreen ? "toggleFullscreenOff_001.png" : "toggleFullscreenOn_001.png")
      .setScale(0.64)
      .setInteractive();
    this._expandHitArea(fsBtn, 2.5);
    this._pauseContainer.add(fsBtn);
    this._makeBouncyButton(fsBtn, 0.64, () => {
      const willBeFullscreen = !this.scale.isFullscreen;
      fsBtn.setTexture("GJ_WebSheet", willBeFullscreen ? "toggleFullscreenOff_001.png" : "toggleFullscreenOn_001.png");
      this._expandHitArea(fsBtn, 2.5);
      this._toggleFullscreen();
    });
    this._pauseContainer.add(this.add.bitmapText(centerX, 65, "bigFont", "Stereo Madness", 40).setOrigin(0.5, 0.5));

    const progressY = 170;
    const bestPct = this._bestPercent || 0;
    const progressBg = this.add.image(centerX, progressY, "GJ_WebSheet", "GJ_progressBar_001.png").setTint(0).setAlpha(125 / 255);
    this._pauseContainer.add(progressBg);

    const barFrame = this.textures.getFrame("GJ_WebSheet", "GJ_progressBar_001.png");
    const barWidth = barFrame ? barFrame.width : 680;
    const barHeight = barFrame ? barFrame.height : 40;
    const fillWidth = Math.max(1, Math.floor(barWidth * (bestPct / 100)));
    const fillBar = this.add
      .image(0, 0, "GJ_WebSheet", "GJ_progressBar_001.png")
      .setTint(65280)
      .setScale(0.992, 0.86)
      .setOrigin(0, 0.5)
      .setCrop(0, 0, fillWidth, barHeight);
    fillBar.setPosition(centerX - (0.992 * barWidth) / 2, progressY);
    this._pauseContainer.add(fillBar);
    this._pauseContainer.add(this.add.bitmapText(centerX, progressY, "bigFont", bestPct + "%", 30).setOrigin(0.5, 0.5).setScale(0.7));
    this._pauseContainer.add(this.add.bitmapText(centerX, 130, "bigFont", "Normal Mode", 30).setOrigin(0.5, 0.5).setScale(0.78));

    const pauseButtons = [
      {
        frame: "GJ_replayBtn_001.png",
        action: () => {
          this._resumeGame();
          this._restartLevel();
        },
      },
      { frame: "GJ_playBtn2_001.png", action: () => this._resumeGame() },
      {
        frame: "GJ_menuBtn_001.png",
        action: () => {
          this._audio.playEffect("quitSound_01");
          this._audio.stopMusic();
          this._resumeGame();
          this.scene.restart();
        },
      },
    ];
    const buttonWidths = pauseButtons.map((config) => {
      const frameWidth = this.textures.getFrame("GJ_WebSheet", config.frame);
      return frameWidth ? frameWidth.width : 246;
    });
    let xOffset = centerX - (buttonWidths.reduce((acc, w) => acc + w, 0) + 40 * (pauseButtons.length - 1)) / 2;
    for (let i = 0; i < pauseButtons.length; i++) {
      const config = pauseButtons[i];
      const btnWidth = buttonWidths[i];
      const btn = this.add.image(xOffset + btnWidth / 2, 330, "GJ_WebSheet", config.frame).setInteractive();
      this._pauseContainer.add(btn);
      this._makeBouncyButton(btn, 1, config.action);
      xOffset += btnWidth + 40;
    }

    const sliderY = 500;
    const sliderScale = 0.7;
    const grooveFrame = this.textures.getFrame("GJ_WebSheet", "slidergroove.png");
    const grooveWidth = grooveFrame ? grooveFrame.width : 420;
    const buildSlider = (x, iconFrame, value, onChange) => {
      this._pauseContainer.add(this.add.image(x - 180 - 5, sliderY, "GJ_WebSheet", iconFrame).setScale(1.2));
      const trackWidth = (grooveWidth - 8) * sliderScale;
      const trackX = x - (grooveWidth * sliderScale) / 2 + 2.8;
      const fillWidth = value * trackWidth;
      const fillTrack = this.add
        .tileSprite(trackX, sliderY, fillWidth > 0 ? fillWidth : 1, 11.2, "sliderBar")
        .setOrigin(0, 0.5)
        .setVisible(fillWidth > 0);
      this._pauseContainer.add(fillTrack);
      const groove = this.add.image(x, sliderY, "GJ_WebSheet", "slidergroove.png").setScale(sliderScale);
      this._pauseContainer.add(groove);
      const thumbX = trackX + value * trackWidth;
      const thumb = this.add
        .image(thumbX, sliderY, "GJ_WebSheet", "sliderthumb.png")
        .setScale(sliderScale)
        .setInteractive({ draggable: true, useHandCursor: true });
      this._pauseContainer.add(thumb);
      thumb.on("pointerdown", () => thumb.setTexture("GJ_WebSheet", "sliderthumbsel.png"));
      thumb.on("pointerup", () => thumb.setTexture("GJ_WebSheet", "sliderthumb.png"));
      thumb.on("pointerout", () => thumb.setTexture("GJ_WebSheet", "sliderthumb.png"));
      thumb.on("drag", (pointer, dragX) => {
        thumb.x = Math.max(trackX, Math.min(trackX + trackWidth, dragX));
        const ratio = (thumb.x - trackX) / trackWidth;
        const clampedRatio = ratio < 0.03 ? 0 : ratio;
        fillTrack.width = Math.max(1, clampedRatio * trackWidth);
        fillTrack.setVisible(clampedRatio > 0);
        onChange(clampedRatio);
      });
    };
    buildSlider(centerX - 200, "gj_songIcon_001.png", this._audio.getUserMusicVolume(), (value) =>
      this._audio.setUserMusicVolume(value),
    );
    buildSlider(centerX + 200, "GJ_sfxIcon_001.png", this._sfxVolume, (value) => {
      this._sfxVolume = value;
      this.game.registry.set("userSfxVol", value);
    });
  }

  _buildInfoPopup() {
    if (this._infoPopup) return;
    const centerX = gameWidth / 2;
    const centerY = 320;
    const panelHeight = 336;

    this._infoPopup = this.add.container(0, 0).setScrollFactor(0).setDepth(200);
    const dimRect = this.add.rectangle(centerX, centerY, gameWidth, gameHeight, 0, 100 / 255).setInteractive();
    this._infoPopup.add(dimRect);

    const borderSize = 0.325 * this.textures.get("GJ_square02").source[0].width;
    const panel = this._drawScale9(centerX, centerY, 480, panelHeight, "GJ_square02", borderSize, 16777215, 1);
    this._infoPopup.add(panel);

    const closeBtn = this.add.image(centerX - 240 + 20, 172, "GJ_WebSheet", "GJ_closeBtn_001.png").setScale(0.8).setInteractive();
    this._infoPopup.add(closeBtn);
    this._expandHitArea(closeBtn, 2);
    this._makeBouncyButton(closeBtn, 0.8, () => this._closeInfoPopup());

    let textY = 206;
    const creditsTitle = this.add.bitmapText(centerX, textY, "bigFont", "Credits", 40).setOrigin(0.5, 0.5);
    this._infoPopup.add(creditsTitle);
    textY += 70;
    const madeByText = this.add
      .bitmapText(centerX, textY, "goldFont", "Made by RobTop Games", 40)
      .setOrigin(0.5, 0.5)
      .setScale(0.6);
    this._infoPopup.add(madeByText);
    textY += 60;
    const songText = this.add
      .bitmapText(centerX, textY, "goldFont", "Song: Stereo Madness", 40)
      .setOrigin(0.5, 0.5)
      .setScale(0.6);
    this._infoPopup.add(songText);
    textY += 30;
    const byText = this.add
      .bitmapText(centerX - 20, textY, "goldFont", "by ForeverBound", 40)
      .setOrigin(0.5, 0.5)
      .setScale(0.6);
    this._infoPopup.add(byText);
    const ytX = centerX - 10 + (0.6 * byText.width) / 2;
    const ytIcon = this.add
      .image(ytX + 20 + 50 - 10, textY + 2, "GJ_WebSheet", "gj_ytIcon_001.png")
      .setScale(0.5)
      .setInteractive();
    this._infoPopup.add(ytIcon);
    this._expandHitArea(ytIcon, 2);
    this._makeBouncyButton(ytIcon, 0.5, () => {
      window.open("https://www.youtube.com/watch?v=JhKyKEDxo8Q", "_blank");
    });

    const copyrightText = this.add
      .text(centerX, 446, "\u00a9 2026 RobTop Games. All rights reserved.", {
        fontSize: "12px",
        color: "#000000",
        fontFamily: "Arial",
      })
      .setOrigin(0.5, 0.5)
      .setAlpha(0.7)
      .setResolution(2);
    this._infoPopup.add(copyrightText);
    const legalText = this.add
      .text(centerX, 463, "Unauthorized copying, distribution, or hosting of this demo is prohibited.", {
        fontSize: "12px",
        color: "#000000",
        fontFamily: "Arial",
      })
      .setOrigin(0.5, 0.5)
      .setAlpha(0.7)
      .setResolution(2);
    this._infoPopup.add(legalText);
  }

  _closeInfoPopup() {
    if (this._infoPopup) {
      this._infoPopup.destroy();
      this._infoPopup = null;
    }
  }

  _expandHitArea(obj, multiplier) {
    const width = obj.width;
    const height = obj.height;
    const padX = (width * (multiplier - 1)) / 2;
    const padY = (height * (multiplier - 1)) / 2;
    obj.input.hitArea.setTo(-padX, -padY, width + 2 * padX, height + 2 * padY);
  }

  _makeBouncyButton(button, baseScale, onClick, isEnabled) {
    const pressedScale = 1.26 * baseScale;
    button.on("pointerdown", () => {
      if (isEnabled && !isEnabled()) return;
      button._pressed = true;
      this.tweens.killTweensOf(button, "scale");
      this.tweens.add({ targets: button, scale: pressedScale, duration: 300, ease: "Bounce.Out" });
    });
    button.on("pointerout", () => {
      if (button._pressed) {
        button._pressed = false;
        this.tweens.killTweensOf(button, "scale");
        this.tweens.add({ targets: button, scale: baseScale, duration: 400, ease: "Bounce.Out" });
      }
    });
    button.on("pointerup", () => {
      if (button._pressed) {
        button._pressed = false;
        this.tweens.killTweensOf(button, "scale");
        button.setScale(baseScale);
        onClick();
      }
    });
    return button;
  }

  _toggleFullscreen() {
    if (this.scale.isFullscreen) this.scale.stopFullscreen();
    else {
      this.scale.startFullscreen();
      try {
        screen.orientation.lock("landscape").catch(() => {});
      } catch (error) {}
    }
  }

  _drawScale9(x, y, width, height, textureKey, borderSize, tint, alpha) {
    const container = this.add.container(x, y);
    const texture = this.textures.get(textureKey);
    const source = texture.source[0];
    const sourceWidth = source.width;
    const sourceHeight = source.height;
    const innerWidth = width - 2 * borderSize;
    const innerHeight = height - 2 * borderSize;
    const pieces = [
      { sx: 0, sy: 0, sw: borderSize, sh: borderSize, dx: -width / 2, dy: -height / 2, dw: borderSize, dh: borderSize },
      { sx: borderSize, sy: 0, sw: sourceWidth - 2 * borderSize, sh: borderSize, dx: -width / 2 + borderSize, dy: -height / 2, dw: innerWidth, dh: borderSize },
      { sx: sourceWidth - borderSize, sy: 0, sw: borderSize, sh: borderSize, dx: width / 2 - borderSize, dy: -height / 2, dw: borderSize, dh: borderSize },
      { sx: 0, sy: borderSize, sw: borderSize, sh: sourceHeight - 2 * borderSize, dx: -width / 2, dy: -height / 2 + borderSize, dw: borderSize, dh: innerHeight },
      { sx: borderSize, sy: borderSize, sw: sourceWidth - 2 * borderSize, sh: sourceHeight - 2 * borderSize, dx: -width / 2 + borderSize, dy: -height / 2 + borderSize, dw: innerWidth, dh: innerHeight },
      { sx: sourceWidth - borderSize, sy: borderSize, sw: borderSize, sh: sourceHeight - 2 * borderSize, dx: width / 2 - borderSize, dy: -height / 2 + borderSize, dw: borderSize, dh: innerHeight },
      { sx: 0, sy: sourceHeight - borderSize, sw: borderSize, sh: borderSize, dx: -width / 2, dy: height / 2 - borderSize, dw: borderSize, dh: borderSize },
      { sx: borderSize, sy: sourceHeight - borderSize, sw: sourceWidth - 2 * borderSize, sh: borderSize, dx: -width / 2 + borderSize, dy: height / 2 - borderSize, dw: innerWidth, dh: borderSize },
      { sx: sourceWidth - borderSize, sy: sourceHeight - borderSize, sw: borderSize, sh: borderSize, dx: width / 2 - borderSize, dy: height / 2 - borderSize, dw: borderSize, dh: borderSize },
    ];
    for (let i = 0; i < pieces.length; i++) {
      const piece = pieces[i];
      const frameKey = "_s9_" + i;
      if (!texture.has(frameKey)) texture.add(frameKey, 0, piece.sx, piece.sy, piece.sw, piece.sh);
      const pieceImg = this.add
        .image(piece.dx, piece.dy, textureKey, frameKey)
        .setOrigin(0, 0)
        .setDisplaySize(piece.dw, piece.dh);
      if (tint !== undefined) pieceImg.setTint(tint);
      if (alpha !== undefined) pieceImg.setAlpha(alpha);
      container.add(pieceImg);
    }
    return container;
  }

  _startGame() {
    if (!this._menuActive) return;
    this._menuActive = false;
    this._slideIn = true;
    if (this._menuGlitter) {
      this._menuGlitter.destroy();
      this._menuGlitter = null;
    }
    if (this._playBtn) {
      this.tweens.killTweensOf(this._playBtn);
      this.tweens.add({
        targets: this._playBtn,
        scale: 0.01,
        duration: 200,
        ease: "Quad.In",
        onComplete: () => {
          this._playBtn.destroy();
          this._playBtn = null;
        },
      });
    }
    if (this._robLogo) {
      this.tweens.add({
        targets: this._robLogo,
        y: gameHeight + this._robLogo.height,
        duration: 300,
        ease: "Quad.In",
        onComplete: () => {
          this._robLogo.destroy();
          this._robLogo = null;
        },
      });
    }
    if (this._copyrightText) {
      this.tweens.add({
        targets: this._copyrightText,
        y: 680,
        duration: 300,
        ease: "Quad.In",
        onComplete: () => {
          this._copyrightText.destroy();
          this._copyrightText = null;
        },
      });
    }
    if (this._menuFsBtn) {
      this.tweens.add({
        targets: this._menuFsBtn,
        y: -this._menuFsBtn.height,
        duration: 300,
        ease: "Quad.In",
        onComplete: () => {
          this._menuFsBtn.destroy();
          this._menuFsBtn = null;
        },
      });
    }
    if (this._menuInfoBtn) {
      this.tweens.add({
        targets: this._menuInfoBtn,
        y: -this._menuInfoBtn.height,
        duration: 300,
        ease: "Quad.In",
        onComplete: () => {
          this._menuInfoBtn.destroy();
          this._menuInfoBtn = null;
        },
      });
    }
    this._closeInfoPopup();
    if (this._tryMeImg) {
      this.tweens.add({
        targets: this._tryMeImg,
        y: -this._tryMeImg.height,
        duration: 300,
        ease: "Quad.In",
        onComplete: () => {
          this._tryMeImg.destroy();
          this._tryMeImg = null;
        },
      });
    }
    if (this._downloadBtns) {
      for (const button of this._downloadBtns) {
        this.tweens.killTweensOf(button);
        this.tweens.add({
          targets: button,
          y: gameHeight + button.height,
          duration: 300,
          ease: "Quad.In",
          onComplete: () => button.destroy(),
        });
      }
      this._downloadBtns = null;
    }
    if (this._logo) {
      this.tweens.add({
        targets: this._logo,
        y: -this._logo.height,
        duration: 300,
        ease: "Quad.In",
        onComplete: () => {
          this._logo.destroy();
          this._logo = null;
        },
      });
    }
    this._cameraX = -playerScreenX;
    this._cameraY = 0;
    this._cameraXRef._v = this._cameraX;
    this._prevCameraX = this._cameraX;
    const cameraShift = this._cameraX - (this._menuCameraX || 0);
    this._level.shiftGroundTiles(cameraShift);
    this._playerWorldX = this._cameraX;
    this._state.y = 30;
    this._state.onGround = true;
    this._level.additiveContainer.setVisible(true);
    this._level.container.setVisible(true);
    this._level.topContainer.setVisible(true);
    this._player.setCubeVisible(true);
    this._player.reset();
    this._attemptsLabel.setVisible(this._attempts > 1);
    this._positionAttemptsLabel();
  }

  _pushButton() {
    if (this._menuActive) {
      this._audio.playEffect("playSound_01", { volume: 1 });
      this._startGame();
      return;
    }
    if (this._slideIn || this._state.isDead) return;
    this._state.upKeyDown = true;
    this._state.upKeyPressed = true;
    if (!this._state.isFlying && this._state.canJump) {
      this._player.updateJump(0);
      this._totalJumps++;
    }
  }

  _releaseButton() {
    this._state.upKeyDown = false;
    this._state.upKeyPressed = false;
  }

  _positionMenuItems() {
    const centerX = gameWidth / 2;
    if (this._logo) this._logo.x = centerX;
    if (this._menuInfoBtn) this._menuInfoBtn.x = gameWidth - 30 - 3;
    if (this._copyrightText) this._copyrightText.x = gameWidth - 20;
    if (this._tryMeImg) this._tryMeImg.x = centerX + 175;
    if (this._menuGlitter) {
      this._menuGlitter.x = centerX;
      this._menuGlitter.y = 320;
    }
    if (this._playBtn) {
      this._playBtn.x = centerX;
      this.tweens.killTweensOf(this._playBtn, "y");
      this._playBtn.y = 320;
      this.tweens.add({
        targets: this._playBtn,
        y: 324,
        duration: 750,
        ease: "Quad.InOut",
        yoyo: true,
        repeat: -1,
      });
    }
    if (this._downloadBtns) {
      const startX = gameWidth - 130;
      const y = 555;
      const spacing = 210;
      for (let i = 0; i < this._downloadBtns.length; i++) this._downloadBtns[i].setPosition(startX - i * spacing, y);
    }
  }

  _positionAttemptsLabel() {
    let labelX = this._cameraX + gameWidth / 2;
    if (this._attempts > 1) labelX += 100;
    this._attemptsLabel.setPosition(labelX, 150);
  }

  _resetGameplayState() {
    this._cameraX = -playerScreenX;
    this._cameraY = 0;
    this._cameraXRef._v = -playerScreenX;
    this._prevCameraX = -playerScreenX;
    this._playerWorldX = 0;
    this._deltaBuffer = 0;
    this._deathTimer = 0;
    this._deathSoundPlayed = false;
    this._newBestShown = false;
    this._hadNewBest = false;
    this._levelWon = false;
    this._endCameraOverride = false;
    this._endCamTween = null;
    this._spaceWasDown = false;
  }

  _restartLevel() {
    this._attempts++;
    const oldCameraX = this._cameraX;
    this._resetGameplayState();
    this._state.reset();
    this._player.reset();
    this._glitterEmitter.stop();
    this._level.resetObjects();
    this._level.shiftGroundTiles(this._cameraX - oldCameraX);
    this._level.resetGroundState();
    this._level.resetColorTriggers();
    this._level.resetEnterEffectTriggers();
    this._level.resetVisibility();
    this._colorManager.reset();
    this._audio.reset();
    this._audio.startMusic();
    this._paused = false;
    if (this._pauseContainer) {
      this._pauseContainer.destroy();
      this._pauseContainer = null;
    }
    this._pauseBtn.setVisible(true).setAlpha(75 / 255);
    this._attemptsLabel.setText("Attempt " + this._attempts);
    this._attemptsLabel.setVisible(true);
    this._positionAttemptsLabel();
  }

  _onFullscreenChange() {
    onResize(1138);
    this.time.delayedCall(200, () => this._applyScreenResize());
  }

  _applyScreenResize() {
    this.scale.setGameSize(gameWidth, gameHeight);
    this.scale.refresh();
    this._bg.setSize(gameWidth, gameHeight);
    this._pauseBtn.x = gameWidth - 30;
    if (this._menuActive) this._positionMenuItems();
    if (this._paused && this._pauseContainer) {
      this._pauseContainer.destroy();
      this._pauseContainer = null;
      this._buildPauseOverlay();
    }
    this._level.resizeScreen();
    if (!this._menuActive) {
      const oldCameraX = this._cameraX;
      this._cameraX = this._playerWorldX - playerScreenX;
      this._cameraXRef._v = this._cameraX;
      this._level.additiveContainer.x = -this._cameraX;
      this._level.additiveContainer.y = this._cameraY;
      this._level.container.x = -this._cameraX;
      this._level.container.y = this._cameraY;
      this._level.topContainer.x = -this._cameraX;
      this._level.topContainer.y = this._cameraY;
      this._level.shiftGroundTiles(this._cameraX - oldCameraX);
      this._level.updateGroundTiles(this._cameraY);
      this._level.updateVisibility(this._cameraX);
      this._level.applyEnterEffects(this._cameraX);
      const offset = this._playerWorldX - this._cameraX;
      this._player.syncSprites(this._cameraX, this._cameraY, 0, offset);
    }
  }

  _updateBackground() {
    this._bg.tilePositionX += (this._cameraX - this._prevCameraX) * this._bgSpeedX;
    this._prevCameraX = this._cameraX;
    this._bg.tilePositionY = this._bgInitY - this._cameraY * this._bgSpeedY;
  }

  _updateCameraY(delta) {
    let cameraY = this._cameraY;
    let targetY = cameraY;
    if (this._level.flyCameraTarget !== null) {
      targetY = this._level.flyCameraTarget;
    } else {
      const playerY = this._state.y;
      const upperBound = 140;
      const lowerBound = 80;
      const viewBottom = cameraY - verticalOffset + 320;
      if (playerY > viewBottom + upperBound) targetY = playerY - 320 - upperBound + verticalOffset;
      else if (playerY < viewBottom - lowerBound) targetY = playerY - 320 + lowerBound + verticalOffset;
    }
    if (targetY < 0) targetY = 0;
    if (delta !== 0) {
      cameraY += (targetY - cameraY) / (10 / delta);
      if (cameraY < 0) cameraY = 0;
      this._cameraY = cameraY;
    }
  }

  _quantizeDelta(deltaMs) {
    const accumMs = deltaMs / 1000 + this._deltaBuffer;
    let steps = Math.round(accumMs / rotateStep);
    if (steps < 0) steps = 0;
    if (steps > 60) steps = 60;
    const quantizedMs = steps * rotateStep;
    this._deltaBuffer = accumMs - quantizedMs;
    return 60 * quantizedMs;
  }

  update(time, delta) {
    this._fpsAccum += delta;
    this._fpsFrames++;
    if (this._fpsAccum >= 250) {
      this._fpsText.setText(Math.round((1000 * this._fpsFrames) / this._fpsAccum));
      this._fpsAccum = 0;
      this._fpsFrames = 0;
    }
    if (this._paused) {
      this._deltaBuffer = 0;
      return;
    }

    if (this._menuActive) {
      if ((this._spaceKey.isDown || this._upKey.isDown) && !this._spaceWasDown) {
        this._spaceWasDown = true;
        this._audio.playEffect("playSound_01", { volume: 1 });
        this._startGame();
        return;
      }
      this._spaceWasDown = this._spaceKey.isDown || this._upKey.isDown;
      const menuDelta = Math.min((delta / 1000) * 60, 2);
      const menuSpeedFactor = 0.25;
      this._menuCameraX = (this._menuCameraX || 0) + menuDelta * scrollCoeff * motionCoeff * menuSpeedFactor;
      const savedCameraX = this._cameraX;
      this._cameraX = this._menuCameraX;
      this._updateBackground();
      this._cameraX = savedCameraX;
      this._prevCameraX = this._menuCameraX;
      this._cameraXRef._v = this._menuCameraX;
      this._level.stepGroundAnimation(delta / 1000);
      this._level.updateGroundTiles(this._cameraY);
      return;
    }

    if (this._slideIn) {
      const slideQuantizedDelta = this._quantizeDelta(delta);
      this._playerWorldX += slideQuantizedDelta * scrollCoeff * motionCoeff;
      const slideFactor = 0.25;
      this._slideGroundX = (this._slideGroundX || this._cameraX) + slideQuantizedDelta * scrollCoeff * motionCoeff * slideFactor;
      this._cameraXRef._v = this._slideGroundX;
      const playerOffset = this._playerWorldX - this._cameraX;
      this._player.updateGroundRotation(slideQuantizedDelta * motionCoeff);
      this._player.syncSprites(this._cameraX, this._cameraY, delta / 1000, playerOffset);
      this._level.additiveContainer.x = -this._cameraX;
      this._level.additiveContainer.y = this._cameraY;
      this._level.container.x = -this._cameraX;
      this._level.container.y = this._cameraY;
      this._level.topContainer.x = -this._cameraX;
      this._level.topContainer.y = this._cameraY;
      this._level.updateVisibility(this._cameraX);
      this._updateBackground();
      this._level.stepGroundAnimation(delta / 1000);
      this._level.updateGroundTiles(this._cameraY);
      if (this._playerWorldX >= 0) {
        this._slideIn = false;
        this._deltaBuffer = 0;
        this._playerWorldX = 0;
        this._cameraX = this._playerWorldX - playerScreenX;
        this._cameraXRef._v = this._cameraX;
        const groundShift = this._cameraX - this._slideGroundX;
        this._level.shiftGroundTiles(groundShift);
        if (this._firstPlay) {
          this._firstPlay = false;
          this._audio.startMusic();
        }
        this._pauseBtn.setVisible(true).setAlpha(0);
        this.tweens.add({ targets: this._pauseBtn, alpha: 75 / 255, duration: 500 });
      }
      return;
    }

    const jumpPressed = this._spaceKey.isDown || this._upKey.isDown;
    if (jumpPressed && !this._spaceWasDown) {
      this._pushButton();
    } else if (!jumpPressed && this._spaceWasDown) {
      this._releaseButton();
    }
    this._spaceWasDown = jumpPressed;
    if (
      this.input.activePointer.isDown &&
      !this._state.upKeyDown &&
      !this._state.isDead
    ) {
      this._state.upKeyDown = true;
    }
    this._level.updateEndPortalY(this._cameraY, this._state.isFlying);
    if (!this._levelWon && !this._state.isDead && this._level.endXPos > 0) {
      const winProximity = 600;
      if (this._playerWorldX >= this._level.endXPos - winProximity) {
        this._levelWon = true;
        this._endPortalGameY = this._level._endPortalGameY || 240;
        this._triggerEndPortal();
      }
    }

    if (this._levelWon) {
      this._deltaBuffer = 0;
      if (this._endCamTween) {
        const endCamTween = this._endCamTween;
        this._cameraX = endCamTween.fromX + (endCamTween.toX - endCamTween.fromX) * endCamTween.p;
        this._cameraY = endCamTween.fromY + (endCamTween.toY - endCamTween.fromY) * endCamTween.p;
      }
      this._cameraXRef._v = this._cameraX;
      this._level.additiveContainer.x = -this._cameraX;
      this._level.additiveContainer.y = this._cameraY;
      this._level.container.x = -this._cameraX;
      this._level.container.y = this._cameraY;
      this._level.topContainer.x = -this._cameraX;
      this._level.topContainer.y = this._cameraY;
      this._updateBackground();
      this._level.stepGroundAnimation(delta / 1000);
      this._level.updateGroundTiles(this._cameraY);
      return;
    }

    if (this._state.isDead) {
      if (!this._deathSoundPlayed) {
        this._audio.stopMusic();
        this._audio.playEffect("explode_11", { volume: 0.65 });
        this._deathSoundPlayed = true;
      }
      if (!this._newBestShown) {
        this._newBestShown = true;
        const levelLength = this._level.endXPos || 6000;
        const playerWorldXAtDeath = this._playerWorldX;
        this._lastPercent = Math.min(99, Math.max(0, Math.floor((playerWorldXAtDeath / levelLength) * 100)));
        if (this._lastPercent > this._bestPercent) {
          this._bestPercent = this._lastPercent;
          this._hadNewBest = true;
          this._showNewBest();
        }
      }
      this._player.updateExplosionPieces(delta);
      this._deathTimer += delta;
      const deathDelay = this._hadNewBest ? 1400 : 1000;
      if (this._deathTimer > deathDelay) this._restartLevel();
      return;
    }

    this._playTime += delta / 1000;
    this._audio.update(delta / 1000);
    this._level.updateAudioScale(this._audio.getMeteringValue());

    const gameplayQuantizedDelta = this._quantizeDelta(delta);
    let subStepCount = gameplayQuantizedDelta > 0 ? Math.max(1, Math.round(4 * gameplayQuantizedDelta)) : 0;
    if (subStepCount > 60) subStepCount = 60;
    const subStepDelta = subStepCount > 0 ? gameplayQuantizedDelta / subStepCount : 0;
    const scaledSubDelta = subStepDelta * motionCoeff;
    const playerStartY = this._state.y;

    for (let subStepIndex = 0; subStepIndex < subStepCount; subStepIndex++) {
      this._state.lastY = this._state.y;
      this._player.updateJump(scaledSubDelta);
      this._state.y += this._state.yVelocity * scaledSubDelta;
      this._player.checkCollisions(this._playerWorldX - playerScreenX);
      this._playerWorldX += subStepDelta * scrollCoeff * motionCoeff;
      if (!this._state.isFlying) {
        if (this._state.onGround) this._player.updateGroundRotation(scaledSubDelta);
        else if (this._player.rotateActionActive) this._player.updateRotateAction(rotateStep);
      }
    }
    this._state.lastY = playerStartY;

    if (!this._endCameraOverride) {
      const desiredCamX = this._playerWorldX - playerScreenX;
      if (this._level.endXPos > 0) {
        const endCameraX = this._level.endXPos - gameWidth;
        if (desiredCamX >= endCameraX - 200) {
          this._endCameraOverride = true;
          this._cameraX = desiredCamX;
          const endCameraY = -140 + (this._level._endPortalGameY || 240);
          const easePower = 1.8;
          const smoothEase = (easeProgress) =>
            easeProgress < 0.5 ? Math.pow(2 * easeProgress, easePower) / 2 : 1 - Math.pow(2 * (1 - easeProgress), easePower) / 2;
          this._endCamTween = {
            p: 0,
            fromX: this._cameraX,
            toX: endCameraX,
            fromY: this._cameraY,
            toY: endCameraY,
          };
          this.tweens.add({ targets: this._endCamTween, p: 1, duration: 1200, ease: smoothEase });
        } else {
          this._cameraX = desiredCamX;
        }
      } else {
        this._cameraX = desiredCamX;
      }
    }
    if (this._endCameraOverride && this._endCamTween) {
      const overrideEndCamTween = this._endCamTween;
      this._cameraX = overrideEndCamTween.fromX + (overrideEndCamTween.toX - overrideEndCamTween.fromX) * overrideEndCamTween.p;
      this._cameraY = overrideEndCamTween.fromY + (overrideEndCamTween.toY - overrideEndCamTween.fromY) * overrideEndCamTween.p;
    }

    this._cameraXRef._v = this._cameraX;
    if (!this._endCameraOverride) this._updateCameraY(gameplayQuantizedDelta);
    this._level.additiveContainer.x = -this._cameraX;
    this._level.additiveContainer.y = this._cameraY;
    this._level.container.x = -this._cameraX;
    this._level.container.y = this._cameraY;
    this._level.topContainer.x = -this._cameraX;
    this._level.topContainer.y = this._cameraY;

    const triggerPlayerWorldX = this._playerWorldX;
    const colorTriggers = this._level.checkColorTriggers(triggerPlayerWorldX);
    for (const colorTrigger of colorTriggers) {
      this._colorManager.triggerColor(colorTrigger.index, colorTrigger.color, colorTrigger.duration);
      if (colorTrigger.tintGround) this._colorManager.triggerColor(colorChannel2Id, colorTrigger.color, colorTrigger.duration);
    }
    this._colorManager.step(delta / 1000);
    this._bg.setTint(this._colorManager.getHex(colorChannel1Id));
    this._level.setGroundColor(this._colorManager.getHex(colorChannel2Id));
    this._level.updateVisibility(this._cameraX);
    this._level.checkEnterEffectTriggers(triggerPlayerWorldX);
    this._level.applyEnterEffects(this._cameraX);
    this._glitterCenterX = this._cameraX + gameWidth / 2;
    this._glitterCenterY = baselineY - this._cameraY;
    this._updateBackground();
    this._level.stepGroundAnimation(delta / 1000);
    this._level.updateGroundTiles(this._cameraY);
    if (this._state.isFlying) this._player.updateShipRotation(gameplayQuantizedDelta);

    const finalPlayerOffset = this._playerWorldX - this._cameraX;
    this._player.syncSprites(this._cameraX, this._cameraY, delta / 1000, finalPlayerOffset);
  }

  _showNewBest() {
    const centerX = gameWidth / 2;
    const badge = this.add.image(0, 0, "GJ_WebSheet", "GJ_newBest_001.png").setOrigin(0.5, 1);
    const pctText = this.add
      .bitmapText(0, 2, "bigFont", this._lastPercent + "%", 65)
      .setOrigin(0.5, 0)
      .setScale(1.1);
    const container = this.add
      .container(centerX, 300, [badge, pctText])
      .setScrollFactor(0)
      .setDepth(60)
      .setScale(0.01);
    this.tweens.add({
      targets: container,
      scale: 1,
      duration: 400,
      ease: "Elastic.Out",
      easeParams: [1, 0.6],
      onComplete: () => {
        this.tweens.add({
          targets: container,
          scale: 0.01,
          duration: 200,
          delay: 700,
          ease: "Quad.In",
          onComplete: () => {
            container.setVisible(false);
            container.destroy();
          },
        });
      },
    });
  }

  _triggerEndPortal() {
    this._player.playEndAnimation(this._level.endXPos, () => this._levelComplete(), this._endPortalGameY);
  }

  _levelComplete() {
    const endX = this._level.endXPos - this._cameraX;
    const endY = gameToScreenY(this._endPortalGameY) + this._cameraY;
    for (let i = 0; i < 5; i++) {
      this.time.delayedCall(50 * i, () => expandRing(this, endX, endY, 10, gameWidth, 500, false, true, greenTint));
    }
    expandRing(this, endX, endY, 10, 1000, 500, true, false, greenTint);
    this._showCompleteEffect();
  }

  _showCompleteEffect() {
    this._audio.fadeOutMusic(1500);
    this.sound.play("endStart_02", { volume: 0.8 });
    this._spawnLightBeams(
      this,
      this._level.endXPos - this._cameraX + 60,
      gameToScreenY(this._endPortalGameY) + this._cameraY,
      greenTint,
    );
    this.cameras.main.shake(1950, 0.004);
    this.time.delayedCall(1950, () => this._showCompleteText());
  }

  _spawnLightBeams(scene, x, y, color) {
    const scale = 2;
    const rayCount = 8;
    const baseHalfWidth = 1 * scale;
    const minWidth = 30 * scale;
    const widthJitter = 20 * scale;
    const maxHeight = Math.round(Math.sqrt(gameWidth ** 2 + 102400)) + 32.5 * scale;
    const minDuration = 180;
    const durationJitter = 40;
    const startDelayBase = 195;
    const delayOffset = 40;
    const delayJitter = 40;
    const minAlpha = 155 / 255;
    const alphaJitter = 100 / 255;
    const holdDelay = 400;
    const startAngle = -135;
    const angleStep = 90 / rayCount;
    const angles = Array.from({ length: rayCount }, (unused, index) => startAngle + index * angleStep);
    for (let i = angles.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [angles[i], angles[j]] = [angles[j], angles[i]];
    }
    let maxDelay = 0;
    const beams = [];
    for (let i = 0; i < rayCount; i++) {
      const delay = i * startDelayBase + delayOffset + delayJitter * (2 * Math.random() - 1);
      const width = minWidth + widthJitter * (2 * Math.random() - 1);
      const duration = minDuration + durationJitter * (2 * Math.random() - 1);
      const alpha = Math.min(1, Math.max(0, minAlpha + alphaJitter * (2 * Math.random() - 1)));
      const angle = angles[i] + angleStep * Math.random() + 180;
      const beam = scene.add
        .graphics()
        .setScrollFactor(0)
        .setDepth(-1)
        .setBlendMode(AddBlend)
        .setPosition(x, y)
        .setAngle(angle)
        .setAlpha(alpha)
        .setVisible(false);
      const state = { h: 1, w: baseHalfWidth };
      scene.time.delayedCall(Math.max(0, delay), () => {
        beam.setVisible(true);
        scene.tweens.add({
          targets: state,
          h: maxHeight,
          w: width,
          duration: duration,
          ease: "Quad.Out",
          onUpdate: () => {
            const halfWidth = baseHalfWidth + (state.w - baseHalfWidth) / 4;
            beam.clear();
            beam.fillStyle(color, 1);
            beam.beginPath();
            beam.moveTo(-halfWidth / 2, 0);
            beam.lineTo(halfWidth / 2, 0);
            beam.lineTo(state.w / 2, state.h);
            beam.lineTo(-state.w / 2, state.h);
            beam.closePath();
            beam.fillPath();
          },
        });
      });
      if (delay > maxDelay) maxDelay = delay;
      beams.push(beam);
    }
    scene.time.delayedCall(maxDelay + holdDelay, () => {
      for (const beam of beams) {
        const fadeDelay = 200 * Math.random();
        const fadeDuration = 400 + 100 * (2 * Math.random() - 1);
        scene.tweens.add({
          targets: beam,
          alpha: 0,
          delay: fadeDelay,
          duration: fadeDuration,
          onComplete: () => beam.destroy(),
        });
      }
    });
  }

  _showCompleteText() {
    const centerX = gameWidth / 2;
    const banner = this.add
      .image(centerX, 250, "GJ_WebSheet", "GJ_levelComplete_001.png")
      .setScrollFactor(0)
      .setDepth(60)
      .setScale(0.01);
    this.tweens.add({
      targets: banner,
      scale: 1.1,
      duration: 660,
      ease: "Elastic.Out",
      easeParams: [1, 0.6],
      onComplete: () => {
        this.tweens.add({
          targets: banner,
          scale: 0.01,
          duration: 220,
          delay: 880,
          ease: "Quad.In",
          onComplete: () => {
            banner.setVisible(false);
            banner.destroy();
          },
        });
      },
    });

    const colors = [greenTint, 16777215];
    for (let i = 0; i < 2; i++) {
      this.add
        .particles(centerX, 250, "GJ_WebSheet", {
          frame: "square.png",
          speed: { min: 300, max: 700 },
          angle: { min: 0, max: 360 },
          scale: { start: 0.4, end: 0.13 },
          lifespan: { min: 0, max: 1000 },
          quantity: 50,
          stopAfter: 200,
          blendMode: AddBlend,
          tint: colors[i],
          x: { min: -800, max: 800 },
          y: { min: -80, max: 80 },
        })
        .setScrollFactor(0)
        .setDepth(59);
    }

    const endX = this._level.endXPos - this._cameraX;
    const endY = gameToScreenY(this._endPortalGameY) + this._cameraY;
    expandRing(this, endX, endY, 10, gameWidth, 800, true, false, greenTint);
    expandRing(this, centerX, 250, 10, 1000, 800, true, false, greenTint);
    for (let i = 0; i < 5; i++) {
      this.time.delayedCall(50 * i, () => expandRing(this, endX, endY, 10, gameWidth, 500, false, true, greenTint));
    }
    for (let i = 0; i < 10; i++) {
      const burstDelay = 150 * i + (160 * Math.random() - 80);
      this.time.delayedCall(Math.max(0, burstDelay), () => spawnExplosion(this, greenTint, yellowTint));
    }
    this.time.delayedCall(1500, () => this._showEndLayer());
  }

  _showEndLayer() {
    if (this._pauseBtn) this.tweens.add({ targets: this._pauseBtn, alpha: 0, duration: 300 });
    const centerX = gameWidth / 2;
    const centerY = 320;
    this._endLayerOverlay = this.add
      .rectangle(centerX, centerY, gameWidth, gameHeight, 0, 0)
      .setScrollFactor(0)
      .setDepth(200)
      .setInteractive();
    this._endLayerInternal = this.add.container(0, -640).setScrollFactor(0).setDepth(201);
    this.tweens.add({ targets: this._endLayerOverlay, alpha: 100 / 255, duration: 1000 });

    const progress = { p: 0 };
    this.tweens.add({
      targets: progress,
      p: 1,
      duration: 1000,
      ease: "Bounce.Out",
      onUpdate: () => {
        this._endLayerInternal.y = 650 * progress.p - 640;
      },
      onComplete: () => this._playStarAward(),
    });

    const panelWidth = 712;
    const panelHeight = 460;
    const panelX = (gameWidth - panelWidth) / 2;
    this._endLayerInternal.add(this.add.rectangle(panelX + 356, 310, panelWidth, panelHeight, 0, 180 / 255));

    const sideFrame = this.textures.getFrame("GJ_WebSheet", "GJ_table_side_001.png");
    const sideScale = sideFrame ? panelHeight / sideFrame.height : 1;
    this._endLayerInternal.add(
      this.add.image(panelX - 40, 80, "GJ_WebSheet", "GJ_table_side_001.png").setOrigin(0, 0).setScale(1, sideScale),
    );
    this._endLayerInternal.add(
      this.add
        .image(panelX + panelWidth + 40, 80, "GJ_WebSheet", "GJ_table_side_001.png")
        .setOrigin(1, 0)
        .setFlipX(true)
        .setScale(1, sideScale),
    );

    const tableTop = this.add.image(panelX + 356, 70, "GJ_WebSheet", "GJ_table_top_001.png");
    this._endLayerInternal.add(tableTop);
    this._endLayerInternal.add(this.add.image(panelX + 356, 560, "GJ_WebSheet", "GJ_table_bottom_001.png"));

    const chainY = tableTop.y - 65;
    this._endLayerInternal.add(this.add.image(centerX - 312, chainY, "GJ_WebSheet", "chain_01_001.png").setOrigin(0.5, 1));
    this._endLayerInternal.add(this.add.image(centerX + 312, chainY, "GJ_WebSheet", "chain_01_001.png").setOrigin(0.5, 1));
    this._endLayerInternal.add(this.add.image(centerX, 170, "GJ_WebSheet", "GJ_levelComplete_001.png").setScale(0.8));

    const textScale = 0.8;
    let textY = 250;
    this._endLayerInternal.add(
      this.add
        .bitmapText(centerX, textY, "goldFont", "Attempts: " + this._attempts, 40)
        .setOrigin(0.5, 0.5)
        .setScale(textScale),
    );
    textY += 48;
    this._endLayerInternal.add(
      this.add.bitmapText(centerX, textY, "goldFont", "Jumps: " + this._totalJumps, 40).setOrigin(0.5, 0.5).setScale(textScale),
    );
    textY += 48;
    const totalSeconds = Math.floor(this._playTime);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    const timeStr =
      hours > 0
        ? String(hours).padStart(2, "0") +
          ":" +
          String(minutes).padStart(2, "0") +
          ":" +
          String(seconds).padStart(2, "0")
        : String(minutes).padStart(2, "0") + ":" + String(seconds).padStart(2, "0");
    const praiseY = textY;
    this._endLayerInternal.add(
      this.add.bitmapText(centerX, textY, "goldFont", "Time: " + timeStr, 40).setOrigin(0.5, 0.5).setScale(textScale),
    );

    const phrases = [
      "Awesome!",
      "Good\nJob!",
      "Well\nDone!",
      "Impressive!",
      "Amazing!",
      "Incredible!",
      "Skillful!",
      "Brilliant!",
      "Not\nbad!",
      "Warp\nSpeed!",
      "Challenge\nBreaker!",
      "Reflex\nMaster!",
      "I am\nspeechless...",
      "You are...\nThe One!",
      "How is this\npossible!?",
      "You beat\nme...",
    ];
    const phrase = phrases[Math.floor(Math.random() * phrases.length)];
    const sideOffset = 225;
    this._endLayerInternal.add(
      this.add
        .bitmapText(centerX + sideOffset, praiseY, "bigFont", phrase, 40)
        .setOrigin(0.5, 0.5)
        .setScale(0.8)
        .setCenterAlign(),
    );
    this._endLayerInternal.add(
      this.add.image(centerX - sideOffset, 352.5, "GJ_WebSheet", "getIt_001.png").setScale(1 / 1.5),
    );

    const downloadLinks = [
      { key: "downloadApple_001", url: "https://apps.apple.com/us/app/geometry-dash/id625334537" },
      {
        key: "downloadGoogle_001",
        url: "https://play.google.com/store/apps/details?id=com.robtopx.geometryjump&hl=en",
      },
      { key: "downloadSteam_001", url: "https://store.steampowered.com/app/322170/Geometry_Dash" },
    ];
    for (let i = 0; i < downloadLinks.length; i++) {
      const link = downloadLinks[i];
      const dx = (i - 1) * sideOffset;
      const btnScale = 1 / 1.5;
      const button = this.add
        .image(centerX + dx, 437.5, "GJ_WebSheet", link.key + ".png")
        .setScale(btnScale)
        .setInteractive();
      this._endLayerInternal.add(button);
      this._makeBouncyButton(button, btnScale, () => window.open(link.url, "_blank"));
    }

    this._endStarX = centerX + sideOffset;
    this._endStarY = praiseY - 77.5;

    const endButtons = [
      { frame: "GJ_replayBtn_001.png", dx: -200, action: () => this._hideEndLayer(() => this._restartLevel()) },
      {
        frame: "GJ_menuBtn_001.png",
        dx: 200,
        action: () => {
          this._audio.playEffect("quitSound_01");
          this._audio.stopMusic();
          this.game.registry.set("fadeInFromBlack", true);
          this.cameras.main.fadeOut(400, 0, 0, 0, (camera, progress) => {
            if (progress >= 1) this.scene.restart();
          });
        },
      },
    ];
    for (const config of endButtons) {
      const button = this.add.image(centerX + config.dx, 555, "GJ_WebSheet", config.frame).setInteractive();
      this._endLayerInternal.add(button);
      this._makeBouncyButton(button, 1, config.action);
    }
  }

  _playStarAward() {
    if (!this._endLayerInternal) return;
    const starX = this._endStarX;
    const starY = this._endStarY;
    const star = this.add.image(starX, starY, "GJ_WebSheet", "GJ_bigStar_001.png").setScale(3).setAlpha(0);
    this._endLayerInternal.add(star);
    this.tweens.add({
      targets: star,
      scale: 0.8,
      alpha: 1,
      duration: 300,
      delay: 0,
      ease: "Bounce.Out",
    });
    this.time.delayedCall(100, () => {
      this._audio.playEffect("highscoreGet02");
      const burstX = this._endStarX;
      const burstY = starY + this._endLayerInternal.y;
      this.add
        .particles(burstX, burstY, "GJ_WebSheet", {
          frame: "square.png",
          speed: { min: 200, max: 600 },
          angle: { min: 0, max: 360 },
          scale: { start: 0.5, end: 0 },
          alpha: { start: 1, end: 0 },
          lifespan: { min: 200, max: 600 },
          quantity: 30,
          stopAfter: 30,
          blendMode: AddBlend,
          tint: 16776960,
        })
        .setScrollFactor(0)
        .setDepth(202);
      const ringGraphic = this.add.graphics().setScrollFactor(0).setDepth(202).setBlendMode(AddBlend);
      const progress = { t: 0 };
      this.tweens.add({
        targets: progress,
        t: 1,
        duration: 400,
        ease: "Quad.Out",
        onUpdate: () => {
          ringGraphic.clear();
          ringGraphic.fillStyle(16776960, 1 - progress.t);
          ringGraphic.fillCircle(burstX, burstY, 20 + 200 * progress.t);
        },
        onComplete: () => ringGraphic.destroy(),
      });
    });
  }

  _hideEndLayer(onComplete) {
    if (!this._endLayerInternal) {
      if (onComplete) onComplete();
      return;
    }
    const progress = { p: 0 };
    this.tweens.add({
      targets: progress,
      p: 1,
      duration: 500,
      ease: (easeProgress) =>
        easeProgress < 0.5 ? Math.pow(2 * easeProgress, 2) / 2 : 1 - Math.pow(2 * (1 - easeProgress), 2) / 2,
      onUpdate: () => {
        this._endLayerInternal.y = -640 * progress.p;
      },
      onComplete: () => {
        this._endLayerInternal.destroy();
        this._endLayerInternal = null;
        if (this._endLayerOverlay) {
          this._endLayerOverlay.destroy();
          this._endLayerOverlay = null;
        }
        if (onComplete) onComplete();
      },
    });
    this.tweens.add({ targets: this._endLayerOverlay, alpha: 0, duration: 500 });
  }
}
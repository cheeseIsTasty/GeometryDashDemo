import Phaser from "../phaser.js";
import { setBlendModes } from "../constants.js";
import { buildBitmapFont } from "../bitmap-font.js";

export class BootScene extends Phaser.Scene {
  constructor() {
    super({ key: "BootScene" });
  }

  preload() {
    const game = this.game;
    if (game.renderer.type === Phaser.WEBGL) {
      const gl = game.renderer.gl;
      setBlendModes(game.renderer.addBlendMode([gl.SRC_ALPHA, gl.ONE], gl.FUNC_ADD), game.renderer.addBlendMode([gl.DST_COLOR, gl.ONE_MINUS_SRC_ALPHA], gl.FUNC_ADD));
    }

    const camWidth = this.cameras.main.width;
    const camHeight = this.cameras.main.height;
    const barWidth = 0.6 * camWidth;
    const loadBar = this.add.rectangle(camWidth / 2, camHeight / 2, barWidth, 8, 65280).setOrigin(0.5, 0.5);
    loadBar.scaleX = 0;
    this.load.on("progress", (progress) => {
      loadBar.scaleX = progress;
    });

    this.load.atlas("GJ_WebSheet", "assets/GJ_WebSheet.png", "assets/GJ_WebSheet.json");
    this.load.image("bigFont", "assets/bigFont.png");
    this.load.text("bigFontFnt", "assets/bigFont.fnt");
    this.load.image("goldFont", "assets/goldFont.png");
    this.load.text("goldFontFnt", "assets/goldFont.fnt");
    this.load.image("game_bg_01", "assets/game_bg_01_001.png");
    this.load.image("sliderBar", "assets/sliderBar.png");
    this.load.image("square04_001", "assets/square04_001.png");
    this.load.image("GJ_square02", "assets/GJ_square02.png");
    this.load.text("level_1", "assets/1.txt");
    this.load.audio("stereo_madness", "assets/StereoMadness.mp3");
    this.load.audio("explode_11", "assets/explode_11.ogg");
    this.load.audio("endStart_02", "assets/endStart_02.ogg");
    this.load.audio("playSound_01", "assets/playSound_01.ogg");
    this.load.audio("quitSound_01", "assets/quitSound_01.ogg");
    this.load.audio("highscoreGet02", "assets/highscoreGet02.ogg");
  }

  create() {
    const bigFontData = this.cache.text.get("bigFontFnt");
    if (bigFontData) buildBitmapFont(this, "bigFont", bigFontData);
    const goldFontData = this.cache.text.get("goldFontFnt");
    if (goldFontData) buildBitmapFont(this, "goldFont", goldFontData);
    this.scene.start("GameScene");
  }
}
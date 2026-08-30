import Phaser from "./phaser.js";
import { gameHeight, gameWidth } from "./constants.js";
import { BootScene } from "./scenes/boot-scene.js";
import { GameScene } from "./scenes/game-scene.js";

const hostname = window.location.hostname;
const allowedHost = [103, 101, 111, 109, 101, 116, 114, 121, 100, 97, 115, 104, 46, 99, 111, 109]
  .map((charCode) => String.fromCharCode(charCode))
  .join("");
if (!(hostname === allowedHost || hostname === "www." + allowedHost || hostname.endsWith("." + allowedHost) || hostname === "localhost")) {
  document.body.innerHTML = "";
  throw new Error("");
}

const gameConfig = {
  type: Phaser.AUTO,
  width: gameWidth,
  height: gameHeight,
  resolution: 1,
  fps: { smoothStep: true },
  backgroundColor: "#000000",
  parent: document.body,
  input: { windowEvents: false },
  render: { powerPreference: "high-performance" },
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: [BootScene, GameScene],
};

new Phaser.Game(gameConfig);
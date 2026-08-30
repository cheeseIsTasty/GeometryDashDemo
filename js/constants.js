import Phaser from "./phaser.js";

export let gameWidth = Math.round(10240 / 9);
export const gameHeight = 640;
export const gridSize = 60;
export const verticalOffset = 180;
export let playerScreenX = gameWidth / 2 - 150;

export function onResize(width) {
  gameWidth = width;
  playerScreenX = width / 2 - 150;
}

export const rotateStep = 1 / 240;
export const scrollCoeff = 11.540004;
export const motionCoeff = 0.9;
export const gravity = 1.916398;
export const ceilingHeight = 600;
export const tileSize = gridSize;
export const greenTint = 65280;
export const yellowTint = 65535;
export const solidType = "solid";
export const hazardType = "hazard";
export const portalFlyType = "portal_fly";
export const portalCubeType = "portal_cube";
export const baselineY = 460;
export const colorChannel1Id = 1000;
export const colorChannel2Id = 1001;

export let AddBlend = Phaser.BlendModes.ADD;
export let NormalBlend = Phaser.BlendModes.NORMAL;

export function setBlendModes(addBlend, normalBlend) {
  AddBlend = addBlend;
  NormalBlend = normalBlend;
}

export function gameToScreenY(gameY) {
  return baselineY - gameY;
}
const webSheetKeys = ["GJ_WebSheet"];

export function findFrameInAtlas(scene, frameName) {
  for (const atlasName of webSheetKeys) {
    if (scene.textures.exists(atlasName) && scene.textures.get(atlasName).has(frameName)) {
      return { atlas: atlasName, frame: frameName };
    }
  }
  return null;
}

export function addImage(scene, x, y, key) {
  const atlasRef = findFrameInAtlas(scene, key);
  if (atlasRef) return scene.add.image(x, y, atlasRef.atlas, atlasRef.frame);
  if (scene.textures.exists(key)) return scene.add.image(x, y, key);
  return null;
}

export function createLayerSprite(scene, x, y, frame, depth, visible) {
  const frameEntry = findFrameInAtlas(scene, frame);
  if (!frameEntry) return null;
  const sprite = scene.add.image(x, y, frameEntry.atlas, frameEntry.frame);
  sprite.setDepth(depth);
  sprite.setVisible(visible);
  return { sprite };
}
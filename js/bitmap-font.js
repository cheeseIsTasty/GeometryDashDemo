export function buildBitmapFont(scene, fontKey, fntText) {
  const texture = scene.textures.get(fontKey);
  const source = texture.source[0];
  const sourceWidth = source.width;
  const sourceHeight = source.height;
  const fontData = { font: fontKey, size: 0, lineHeight: 0, chars: {} };
  const kernings = [];

  for (const line of fntText.split("\n")) {
    const parts = line.trim().split(/\s+/);
    if (!parts.length) continue;
    const key = parts[0];
    const attrs = {};
    for (let i = 1; i < parts.length; i++) {
      const eq = parts[i].indexOf("=");
      if (eq >= 0) {
        attrs[parts[i].slice(0, eq)] = parts[i].slice(eq + 1).replace(/^"|"$/g, "");
      }
    }
    if (key === "info") {
      fontData.size = parseInt(attrs.size, 10);
    } else if (key === "common") {
      fontData.lineHeight = parseInt(attrs.lineHeight, 10);
    } else if (key === "char") {
      const charId = parseInt(attrs.id, 10);
      const charX = parseInt(attrs.x, 10);
      const charY = parseInt(attrs.y, 10);
      const charWidth = parseInt(attrs.width, 10);
      const charHeight = parseInt(attrs.height, 10);
      const u0 = charX / sourceWidth;
      const v0 = charY / sourceHeight;
      const u1 = (charX + charWidth) / sourceWidth;
      const v1 = (charY + charHeight) / sourceHeight;
      fontData.chars[charId] = {
        x: charX,
        y: charY,
        width: charWidth,
        height: charHeight,
        centerX: Math.floor(charWidth / 2),
        centerY: Math.floor(charHeight / 2),
        xOffset: parseInt(attrs.xoffset, 10),
        yOffset: parseInt(attrs.yoffset, 10),
        xAdvance: parseInt(attrs.xadvance, 10),
        data: {},
        kerning: {},
        u0, v0, u1, v1,
      };
      if (charWidth !== 0 && charHeight !== 0) {
        const charStr = String.fromCharCode(charId);
        const charFrame = texture.add(charStr, 0, charX, charY, charWidth, charHeight);
        charFrame && charFrame.setUVs(charWidth, charHeight, u0, v0, u1, v1);
      }
    } else if (key === "kerning") {
      kernings.push({
        first: parseInt(attrs.first, 10),
        second: parseInt(attrs.second, 10),
        amount: parseInt(attrs.amount, 10),
      });
    }
  }

  for (const { first, second, amount } of kernings) {
    if (fontData.chars[second]) fontData.chars[second].kerning[first] = amount;
  }

  scene.cache.bitmapFont.add(fontKey, { data: fontData, texture: fontKey, frame: null });
}
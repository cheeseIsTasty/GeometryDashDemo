import pako from "./pako.js";

export function parseObjectString(str) {
  const parts = str.split(",");
  const attrs = {};
  for (let i = 0; i + 1 < parts.length; i += 2) {
    const key = parseInt(parts[i], 10);
    attrs[key] = parts[i + 1];
  }
  const id = parseInt(attrs[1] || "0", 10);
  if (id === 0) return null;
  return {
    id,
    x: parseFloat(attrs[2] || "0"),
    y: parseFloat(attrs[3] || "0"),
    flipX: attrs[4] === "1",
    flipY: attrs[5] === "1",
    rot: parseFloat(attrs[6] || "0"),
    scale: parseFloat(attrs[32] || "1"),
    zLayer: parseInt(attrs[24] || "0", 10),
    zOrder: parseInt(attrs[25] || "0", 10),
    groups: attrs[57] || "",
    color1: parseInt(attrs[21] || "0", 10),
    color2: parseInt(attrs[22] || "0", 10),
    _raw: attrs,
  };
}

function decodeBase64(str) {
  let base64 = str.replace(/-/g, "+").replace(/_/g, "/");
  while (base64.length % 4 !== 0) base64 += "=";
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

export function parseLevelData(encodedString) {
  const inflated = pako.inflate(decodeBase64(encodedString.trim()));
  const decoded = new TextDecoder().decode(inflated);
  const sections = decoded.split(";");
  const settings = sections.length > 0 ? sections[0] : "";
  const objects = [];
  for (let i = 1; i < sections.length; i++) {
    if (sections[i].length === 0) continue;
    const obj = parseObjectString(sections[i]);
    if (obj) objects.push(obj);
  }
  return { settings, objects };
}
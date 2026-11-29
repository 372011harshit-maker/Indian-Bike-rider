import * as THREE from 'three';

export interface PbrTextureSet {
  carbonMap: THREE.CanvasTexture;
  carbonNormal: THREE.CanvasTexture;
  tireNormal: THREE.CanvasTexture;
  tireRoughness: THREE.CanvasTexture;
  brushedNormal: THREE.CanvasTexture;
  paintFlakeNormal: THREE.CanvasTexture;
  seatLeatherNormal: THREE.CanvasTexture;
  rotorMap: THREE.CanvasTexture;
  rotorNormal: THREE.CanvasTexture;
  roadMap: THREE.CanvasTexture;
  roadNormal: THREE.CanvasTexture;
  roadRoughness: THREE.CanvasTexture;
  scratchMap: THREE.CanvasTexture;
  scratchNormal: THREE.CanvasTexture;
  plateWhiteMap: THREE.CanvasTexture;
  plateYellowMap: THREE.CanvasTexture;
  truckArtRearMap: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  smokeSprite: THREE.CanvasTexture;
  headlightConeTex: THREE.CanvasTexture;
  tftDashMap: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return [canvas, canvas.getContext('2d')!];
}

function createCarbonTextures(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
} {
  const size = 512;
  const [cMap, ctxMap] = makeCanvas(size, size);
  const [cNorm, ctxNorm] = makeCanvas(size, size);

  const cell = 16;
  for (let y = 0; y < size; y += cell) {
    for (let x = 0; x < size; x += cell) {
      const ix = (x / cell) | 0;
      const iy = (y / cell) | 0;
      const weave = (ix + iy) % 2 === 0;

      const grad = weave
        ? ctxMap.createLinearGradient(x, y, x + cell, y)
        : ctxMap.createLinearGradient(x, y, x, y + cell);
      grad.addColorStop(0, '#101014');
      grad.addColorStop(0.5, '#2f303a');
      grad.addColorStop(1, '#0c0c10');
      ctxMap.fillStyle = grad;
      ctxMap.fillRect(x, y, cell, cell);

      ctxNorm.fillStyle = weave ? 'rgb(154, 128, 250)' : 'rgb(128, 154, 250)';
      ctxNorm.fillRect(x, y, cell, cell);
      ctxNorm.fillStyle = 'rgb(104, 104, 238)';
      ctxNorm.fillRect(x, y, cell, 2);
      ctxNorm.fillRect(x, y, 2, cell);
    }
  }

  const map = new THREE.CanvasTexture(cMap);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(6, 6);
  map.anisotropy = maxAnisotropy;

  const normal = new THREE.CanvasTexture(cNorm);
  normal.wrapS = normal.wrapT = THREE.RepeatWrapping;
  normal.repeat.set(6, 6);
  normal.anisotropy = maxAnisotropy;

  return { map, normal };
}

function createTireTextures(maxAnisotropy: number): {
  normal: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
} {
  const w = 512;
  const h = 256;
  const [cNorm, ctxNorm] = makeCanvas(w, h);
  const [cRough, ctxRough] = makeCanvas(w, h);

  ctxNorm.fillStyle = 'rgb(128,128,255)';
  ctxNorm.fillRect(0, 0, w, h);

  ctxRough.fillStyle = 'rgb(198,198,198)';
  ctxRough.fillRect(0, 0, w, h);

  for (let i = 0; i < 4500; i++) {
    const rx = Math.random() * w;
    const ry = Math.random() * h;
    const n = 120 + Math.floor(Math.random() * 16);
    ctxNorm.fillStyle = `rgb(${n},${n},250)`;
    ctxNorm.fillRect(rx, ry, 2, 2);
  }

  ctxNorm.strokeStyle = 'rgb(88, 168, 210)';
  ctxNorm.lineWidth = 5;
  ctxRough.strokeStyle = 'rgb(245, 245, 245)';
  ctxRough.lineWidth = 5;

  for (let x = -64; x < w + 64; x += 32) {
    ctxNorm.beginPath();
    ctxNorm.moveTo(x, h * 0.45);
    ctxNorm.lineTo(x + 28, h * 0.14);
    ctxNorm.stroke();

    ctxRough.beginPath();
    ctxRough.moveTo(x, h * 0.45);
    ctxRough.lineTo(x + 28, h * 0.14);
    ctxRough.stroke();

    ctxNorm.beginPath();
    ctxNorm.moveTo(x + 16, h * 0.55);
    ctxNorm.lineTo(x + 44, h * 0.86);
    ctxNorm.stroke();

    ctxRough.beginPath();
    ctxRough.moveTo(x + 16, h * 0.55);
    ctxRough.lineTo(x + 44, h * 0.86);
    ctxRough.stroke();
  }

  const normal = new THREE.CanvasTexture(cNorm);
  normal.wrapS = normal.wrapT = THREE.RepeatWrapping;
  normal.repeat.set(4, 1);
  normal.anisotropy = maxAnisotropy;

  const roughness = new THREE.CanvasTexture(cRough);
  roughness.wrapS = roughness.wrapT = THREE.RepeatWrapping;
  roughness.repeat.set(4, 1);
  roughness.anisotropy = maxAnisotropy;

  return { normal, roughness };
}

function createBrushedMetalNormal(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const [c, ctx] = makeCanvas(size, size);
  ctx.fillStyle = 'rgb(128,128,255)';
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y++) {
    const shade = 114 + Math.floor(Math.random() * 28);
    ctx.fillStyle = `rgb(${shade}, 128, 250)`;
    ctx.fillRect(0, y, size, 1);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createPaintFlakeNormal(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const [c, ctx] = makeCanvas(size, size);
  ctx.fillStyle = 'rgb(128,128,255)';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const nx = 112 + Math.floor(Math.random() * 32);
    const ny = 112 + Math.floor(Math.random() * 32);
    ctx.fillStyle = `rgb(${nx},${ny},252)`;
    ctx.fillRect(x, y, 1.5, 1.5);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(10, 10);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createSeatLeatherNormal(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const [c, ctx] = makeCanvas(size, size);
  ctx.fillStyle = 'rgb(128,128,255)';
  ctx.fillRect(0, 0, size, size);

  // Micro-pebbled leather grip grain
  for (let y = 0; y < size; y += 6) {
    for (let x = 0; x < size; x += 6) {
      const nx = 104 + Math.floor(Math.random() * 48);
      const ny = 104 + Math.floor(Math.random() * 48);
      ctx.fillStyle = `rgb(${nx},${ny},242)`;
      ctx.beginPath();
      ctx.arc(x + 3, y + 3, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 5);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createRotorTextures(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
} {
  const size = 512;
  const [cMap, ctxMap] = makeCanvas(size, size);
  const [cNorm, ctxNorm] = makeCanvas(size, size);
  const cx = size / 2;
  const cy = size / 2;

  ctxMap.fillStyle = '#cdd1d9';
  ctxMap.fillRect(0, 0, size, size);
  ctxNorm.fillStyle = 'rgb(128,128,255)';
  ctxNorm.fillRect(0, 0, size, size);

  for (let r = 108; r < 248; r += 2.5) {
    const tone = 185 + Math.floor(Math.random() * 40);
    ctxMap.strokeStyle = `rgb(${tone},${tone},${tone + 5})`;
    ctxMap.lineWidth = 1.2;
    ctxMap.beginPath();
    ctxMap.arc(cx, cy, r, 0, Math.PI * 2);
    ctxMap.stroke();
  }

  const numSpokes = 20;
  for (let i = 0; i < numSpokes; i++) {
    const baseAngle = (i / numSpokes) * Math.PI * 2;
    for (let j = 0; j < 4; j++) {
      const r = 146 + j * 24;
      const a = baseAngle + j * 0.065;
      const hx = cx + Math.cos(a) * r;
      const hy = cy + Math.sin(a) * r;

      ctxMap.fillStyle = '#27272a';
      ctxMap.beginPath();
      ctxMap.arc(hx, hy, 5.2, 0, Math.PI * 2);
      ctxMap.fill();

      ctxNorm.fillStyle = 'rgb(92, 92, 195)';
      ctxNorm.beginPath();
      ctxNorm.arc(hx, hy, 6.2, 0, Math.PI * 2);
      ctxNorm.fill();
    }
  }

  const map = new THREE.CanvasTexture(cMap);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;

  const normal = new THREE.CanvasTexture(cNorm);
  normal.anisotropy = maxAnisotropy;

  return { map, normal };
}

function createRoadTextures(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
} {
  const size = 1024;
  const [cMap, ctxMap] = makeCanvas(size, size);
  const [cNorm, ctxNorm] = makeCanvas(size, size);
  const [cRough, ctxRough] = makeCanvas(size, size);

  ctxMap.fillStyle = '#14161b';
  ctxMap.fillRect(0, 0, size, size);

  ctxNorm.fillStyle = 'rgb(128,128,255)';
  ctxNorm.fillRect(0, 0, size, size);

  ctxRough.fillStyle = 'rgb(152,152,152)';
  ctxRough.fillRect(0, 0, size, size);

  for (let i = 0; i < 45; i++) {
    const rx = Math.random() * size;
    const ry = Math.random() * size;
    const rad = 45 + Math.random() * 140;
    const g = ctxRough.createRadialGradient(rx, ry, 5, rx, ry, rad);
    g.addColorStop(0, 'rgba(38, 38, 38, 0.58)');
    g.addColorStop(1, 'rgba(152, 152, 152, 0)');
    ctxRough.fillStyle = g;
    ctxRough.beginPath();
    ctxRough.arc(rx, ry, rad, 0, Math.PI * 2);
    ctxRough.fill();
  }

  for (let i = 0; i < 20000; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const v = 16 + Math.floor(Math.random() * 26);
    ctxMap.fillStyle = `rgb(${v},${v},${v + 3})`;
    ctxMap.fillRect(x, y, 2, 2);

    const nx = 110 + Math.floor(Math.random() * 36);
    const ny = 110 + Math.floor(Math.random() * 36);
    ctxNorm.fillStyle = `rgb(${nx},${ny},244)`;
    ctxNorm.fillRect(x, y, 2, 2);
  }

  ctxMap.fillStyle = 'rgba(249, 115, 22, 0.78)';
  ctxMap.fillRect(0, 118, size, 12);
  ctxMap.fillRect(0, size - 130, size, 12);

  ctxMap.fillStyle = 'rgba(228, 228, 231, 0.85)';
  for (let x = 24; x < size; x += 256) {
    ctxMap.fillRect(x, size / 2 - 8, 128, 16);
  }

  const map = new THREE.CanvasTexture(cMap);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(8, 3);
  map.anisotropy = maxAnisotropy;

  const normal = new THREE.CanvasTexture(cNorm);
  normal.wrapS = normal.wrapT = THREE.RepeatWrapping;
  normal.repeat.set(8, 3);
  normal.anisotropy = maxAnisotropy;

  const roughness = new THREE.CanvasTexture(cRough);
  roughness.wrapS = roughness.wrapT = THREE.RepeatWrapping;
  roughness.repeat.set(8, 3);
  roughness.anisotropy = maxAnisotropy;

  return { map, normal, roughness };
}

function createContactShadow(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const grad = ctx.createRadialGradient(128, 128, 18, 128, 128, 122);
  grad.addColorStop(0, 'rgba(0,0,0,0.92)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.52)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
}

function createSmokeSprite(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const puffs = [
    [128, 128, 110, 0.75],
    [98, 112, 68, 0.45],
    [156, 136, 72, 0.42],
  ];
  for (const [px, py, r, a] of puffs) {
    const grad = ctx.createRadialGradient(px, py, 6, px, py, r);
    grad.addColorStop(0, `rgba(228,228,231,${a})`);
    grad.addColorStop(0.5, `rgba(180,180,192,${a * 0.42})`);
    grad.addColorStop(1, 'rgba(161,161,170,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createHeadlightConeTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const grad = ctx.createRadialGradient(24, 128, 6, 145, 128, 126);
  grad.addColorStop(0, 'rgba(255, 245, 214, 0.85)');
  grad.addColorStop(0.45, 'rgba(255, 232, 182, 0.36)');
  grad.addColorStop(1, 'rgba(255, 220, 160, 0)');

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(12, 128);
  ctx.lineTo(256, 20);
  ctx.lineTo(256, 236);
  ctx.closePath();
  ctx.clip();
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createTftDashTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 256);
  ctx.fillStyle = '#09090b';
  ctx.fillRect(0, 0, 512, 256);

  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = i > 11 ? '#ef4444' : i > 7 ? '#f97316' : '#fbbf24';
    ctx.fillRect(28 + i * 28, 32, 20, 40);
  }

  ctx.fillStyle = '#fafafa';
  ctx.font = 'bold 88px sans-serif';
  ctx.fillText('000', 38, 184);

  ctx.fillStyle = '#f97316';
  ctx.font = 'bold 54px sans-serif';
  ctx.fillText('N', 396, 174);

  ctx.fillStyle = '#a1a1aa';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('km/h  SPORT', 42, 226);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createScratchTextures(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
} {
  const size = 256;
  const [cMap, ctxMap] = makeCanvas(size, size);
  const [cNorm, ctxNorm] = makeCanvas(size, size);

  ctxMap.clearRect(0, 0, size, size);
  ctxNorm.fillStyle = 'rgb(128,128,255)';
  ctxNorm.fillRect(0, 0, size, size);

  // Dark primer scuff patches
  for (let i = 0; i < 14; i++) {
    const x = 24 + Math.random() * (size - 48);
    const y = 32 + Math.random() * (size - 64);
    const rx = 18 + Math.random() * 34;
    const ry = 8 + Math.random() * 14;
    const g = ctxMap.createRadialGradient(x, y, 2, x, y, rx);
    g.addColorStop(0, 'rgba(38, 38, 42, 0.58)');
    g.addColorStop(0.65, 'rgba(72, 72, 80, 0.28)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctxMap.save();
    ctxMap.translate(x, y);
    ctxMap.rotate((Math.random() - 0.5) * 0.45);
    ctxMap.scale(1, ry / rx);
    ctxMap.fillStyle = g;
    ctxMap.beginPath();
    ctxMap.arc(0, 0, rx, 0, Math.PI * 2);
    ctxMap.fill();
    ctxMap.restore();
  }

  // Sharp metallic horizontal & diagonal scrape lines
  for (let i = 0; i < 42; i++) {
    const x0 = Math.random() * size * 0.7;
    const y0 = 18 + Math.random() * (size - 36);
    const len = 36 + Math.random() * 110;
    const dy = (Math.random() - 0.5) * 26;
    const bright = 185 + Math.floor(Math.random() * 55);
    ctxMap.strokeStyle = `rgba(${bright},${bright},${bright + 8}, ${0.45 + Math.random() * 0.42})`;
    ctxMap.lineWidth = 1.1 + Math.random() * 2.2;
    ctxMap.beginPath();
    ctxMap.moveTo(x0, y0);
    ctxMap.lineTo(x0 + len, y0 + dy);
    ctxMap.stroke();

    // Gouge normal edge
    ctxNorm.strokeStyle = i % 2 === 0 ? 'rgb(96, 168, 224)' : 'rgb(160, 88, 224)';
    ctxNorm.lineWidth = 2.0;
    ctxNorm.beginPath();
    ctxNorm.moveTo(x0, y0);
    ctxNorm.lineTo(x0 + len, y0 + dy);
    ctxNorm.stroke();
  }

  const map = new THREE.CanvasTexture(cMap);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;

  const normal = new THREE.CanvasTexture(cNorm);
  normal.anisotropy = maxAnisotropy;

  return { map, normal };
}

function createIndianPlateTexture(
  bgHex: string,
  text: string,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 64);
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 256, 64);

  ctx.strokeStyle = '#18181b';
  ctx.lineWidth = 5;
  ctx.strokeRect(3, 3, 250, 58);

  // Blue IND HSRP band on left
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(6, 6, 30, 52);
  ctx.fillStyle = '#e0f2fe';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('IND', 21, 46);

  // Plate registration text
  ctx.fillStyle = '#09090b';
  ctx.font = 'bold 24px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(text, 144, 41);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createTruckArtRearTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 256);
  ctx.fillStyle = '#7c2d12';
  ctx.fillRect(0, 0, 512, 256);

  // Decorative top marigold arch & border
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(10, 10, 492, 236);
  ctx.fillStyle = '#065f46';
  ctx.fillRect(20, 20, 472, 216);

  // Red & white reflective chevron strip at bottom
  for (let x = 20; x < 492; x += 36) {
    ctx.fillStyle = (x / 36) % 2 === 0 ? '#ef4444' : '#f8fafc';
    ctx.fillRect(x, 204, 36, 26);
  }

  // Central painted banner
  ctx.fillStyle = '#fef3c7';
  ctx.fillRect(46, 48, 420, 62);
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 4;
  ctx.strokeRect(46, 48, 420, 62);

  ctx.fillStyle = '#b91c1c';
  ctx.font = 'bold 34px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HORN  OK  PLEASE', 256, 91);

  // Lotus / Peacock colorful crest motif
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.arc(256, 156, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.arc(256, 156, 13, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#fde68a';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('BHARAT CARRIERS', 132, 162);
  ctx.fillText('ALL INDIA PERMIT', 382, 162);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createPbrTextureSet(maxAnisotropy: number): PbrTextureSet {
  const carbon = createCarbonTextures(maxAnisotropy);
  const tire = createTireTextures(maxAnisotropy);
  const brushedNormal = createBrushedMetalNormal(maxAnisotropy);
  const paintFlakeNormal = createPaintFlakeNormal(maxAnisotropy);
  const seatLeatherNormal = createSeatLeatherNormal(maxAnisotropy);
  const rotor = createRotorTextures(maxAnisotropy);
  const road = createRoadTextures(maxAnisotropy);
  const scratch = createScratchTextures(maxAnisotropy);
  const plateWhiteMap = createIndianPlateTexture('#f8fafc', 'MH12 AB 4821', maxAnisotropy);
  const plateYellowMap = createIndianPlateTexture('#facc15', 'DL1C Q 9042', maxAnisotropy);
  const truckArtRearMap = createTruckArtRearTexture(maxAnisotropy);
  const contactShadow = createContactShadow();
  const smokeSprite = createSmokeSprite();
  const headlightConeTex = createHeadlightConeTexture();
  const tftDashMap = createTftDashTexture(maxAnisotropy);

  return {
    carbonMap: carbon.map,
    carbonNormal: carbon.normal,
    tireNormal: tire.normal,
    tireRoughness: tire.roughness,
    brushedNormal,
    paintFlakeNormal,
    seatLeatherNormal,
    rotorMap: rotor.map,
    rotorNormal: rotor.normal,
    roadMap: road.map,
    roadNormal: road.normal,
    roadRoughness: road.roughness,
    scratchMap: scratch.map,
    scratchNormal: scratch.normal,
    plateWhiteMap,
    plateYellowMap,
    truckArtRearMap,
    contactShadow,
    smokeSprite,
    headlightConeTex,
    tftDashMap,
    dispose: () => {
      carbon.map.dispose();
      carbon.normal.dispose();
      tire.normal.dispose();
      tire.roughness.dispose();
      brushedNormal.dispose();
      paintFlakeNormal.dispose();
      seatLeatherNormal.dispose();
      rotor.map.dispose();
      rotor.normal.dispose();
      road.map.dispose();
      road.normal.dispose();
      road.roughness.dispose();
      scratch.map.dispose();
      scratch.normal.dispose();
      plateWhiteMap.dispose();
      plateYellowMap.dispose();
      truckArtRearMap.dispose();
      contactShadow.dispose();
      smokeSprite.dispose();
      headlightConeTex.dispose();
      tftDashMap.dispose();
    },
  };
}

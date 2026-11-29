import * as THREE from 'three';

export interface CityTextureSet {
  skyscraperMap: THREE.CanvasTexture;
  skyscraperNormal: THREE.CanvasTexture;
  skyscraperRoughness: THREE.CanvasTexture;
  skyscraperEmissive: THREE.CanvasTexture;
  apartmentMap: THREE.CanvasTexture;
  apartmentNormal: THREE.CanvasTexture;
  brickWallMap: THREE.CanvasTexture;
  brickWallNormal: THREE.CanvasTexture;
  urbanGroundMap: THREE.CanvasTexture;
  urbanGroundNormal: THREE.CanvasTexture;
  forecourtMap: THREE.CanvasTexture;
  forecourtNormal: THREE.CanvasTexture;
  grassMap: THREE.CanvasTexture;
  grassNormal: THREE.CanvasTexture;
  countryGrassMap: THREE.CanvasTexture;
  barkMap: THREE.CanvasTexture;
  barkNormal: THREE.CanvasTexture;
  foliageMap: THREE.CanvasTexture;
  foliageNormal: THREE.CanvasTexture;
  waterMap: THREE.CanvasTexture;
  waterNormal: THREE.CanvasTexture;
  petrolSignMap: THREE.CanvasTexture;
  totemPriceMap: THREE.CanvasTexture;
  speedSignMap: THREE.CanvasTexture;
  dhabaSignMap: THREE.CanvasTexture;
  marketSignMap: THREE.CanvasTexture;
  gantrySignMap: THREE.CanvasTexture;
  mallSignMap: THREE.CanvasTexture;
  hospitalSignMap: THREE.CanvasTexture;
  schoolSignMap: THREE.CanvasTexture;
  hotelSignMap: THREE.CanvasTexture;
  busSignMap: THREE.CanvasTexture;
  tunnelSignMap: THREE.CanvasTexture;
  showroomSignMap: THREE.CanvasTexture;
  railwaySignMap: THREE.CanvasTexture;
  teaStallSignMap: THREE.CanvasTexture;
  shutterMap: THREE.CanvasTexture;
  plateWhiteMap: THREE.CanvasTexture;
  plateYellowMap: THREE.CanvasTexture;
  truckArtRearMap: THREE.CanvasTexture;
  scratchMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  roadAsphaltMap: THREE.CanvasTexture;
  roadAsphaltNormal: THREE.CanvasTexture;
  roadAsphaltRoughness: THREE.CanvasTexture;
  redWhiteCurbMap: THREE.CanvasTexture;
  riverBedMap: THREE.CanvasTexture;
  shopInteriorMap: THREE.CanvasTexture;
  trainCoachSideMap: THREE.CanvasTexture;
  lightGlowSprite: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function createSkyscraperTextures(anisotropy: number) {
  const w = 512;
  const h = 1024;
  const [cMap, ctxMap] = makeCanvas(w, h);
  const [cNorm, ctxNorm] = makeCanvas(w, h);
  const [cRough, ctxRough] = makeCanvas(w, h);
  const [cEmis, ctxEmis] = makeCanvas(w, h);

  ctxMap.fillStyle = '#475569';
  ctxMap.fillRect(0, 0, w, h);

  ctxNorm.fillStyle = 'rgb(128,128,255)';
  ctxNorm.fillRect(0, 0, w, h);

  ctxRough.fillStyle = 'rgb(148,148,148)';
  ctxRough.fillRect(0, 0, w, h);

  ctxEmis.fillStyle = '#000000';
  ctxEmis.fillRect(0, 0, w, h);

  const cols = 8;
  const rows = 24;
  const padX = 7;
  const padY = 6;
  const cellW = w / cols;
  const cellH = h / rows;

  for (let r = 0; r < rows; r++) {
    if (r % 4 === 0) {
      ctxMap.fillStyle = '#94a3b8';
      ctxMap.fillRect(0, r * cellH, w, 6);
      ctxNorm.fillStyle = 'rgb(128,148,242)';
      ctxNorm.fillRect(0, r * cellH, w, 6);
    } else {
      ctxMap.fillStyle = '#64748b';
      ctxMap.fillRect(0, r * cellH, w, 3);
    }

    for (let c = 0; c < cols; c++) {
      const x = c * cellW + padX;
      const y = r * cellH + padY;
      const ww = cellW - padX * 2;
      const wh = cellH - padY * 2;

      const lit = Math.random() > 0.3;
      const grad = ctxMap.createLinearGradient(x, y, x, y + wh);
      if (lit) {
        grad.addColorStop(0, '#7dd3fc');
        grad.addColorStop(0.55, '#3b82f6');
        grad.addColorStop(1, '#1e3a8a');
      } else {
        grad.addColorStop(0, '#334155');
        grad.addColorStop(1, '#0f172a');
      }
      ctxMap.fillStyle = grad;
      ctxMap.fillRect(x, y, ww, wh);

      // Subtle vertical curtain reflection highlight
      ctxMap.fillStyle = 'rgba(255,255,255,0.16)';
      ctxMap.fillRect(x + 3, y + 2, 7, wh - 4);

      ctxNorm.fillStyle = 'rgb(128,128,255)';
      ctxNorm.fillRect(x, y, ww, wh);
      ctxNorm.fillStyle = 'rgb(128,160,235)';
      ctxNorm.fillRect(x, y, ww, 3);
      ctxNorm.fillStyle = 'rgb(96,128,235)';
      ctxNorm.fillRect(x, y, 3, wh);

      ctxRough.fillStyle = 'rgb(24,24,24)';
      ctxRough.fillRect(x, y, ww, wh);

      if (lit) {
        const warm = Math.random() > 0.42;
        ctxEmis.fillStyle = warm ? '#fde68a' : '#bae6fd';
        ctxEmis.fillRect(x + 2, y + 2, ww - 4, wh - 4);
      }
    }
  }

  const map = new THREE.CanvasTexture(cMap);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = anisotropy;

  const normal = new THREE.CanvasTexture(cNorm);
  normal.wrapS = normal.wrapT = THREE.RepeatWrapping;
  normal.anisotropy = anisotropy;

  const roughness = new THREE.CanvasTexture(cRough);
  roughness.wrapS = roughness.wrapT = THREE.RepeatWrapping;
  roughness.anisotropy = anisotropy;

  const emissive = new THREE.CanvasTexture(cEmis);
  emissive.colorSpace = THREE.SRGBColorSpace;
  emissive.wrapS = emissive.wrapT = THREE.RepeatWrapping;
  emissive.anisotropy = anisotropy;

  return { map, normal, roughness, emissive };
}

function createApartmentTextures(anisotropy: number) {
  const size = 512;
  const [c, ctx] = makeCanvas(size, size);
  const [cn, ctxN] = makeCanvas(size, size);

  ctx.fillStyle = '#ddd0be';
  ctx.fillRect(0, 0, size, size);
  ctxN.fillStyle = 'rgb(128,128,255)';
  ctxN.fillRect(0, 0, size, size);

  for (let i = 0; i < 11000; i++) {
    const px = Math.random() * size;
    const py = Math.random() * size;
    const shade = 200 + Math.floor(Math.random() * 28);
    ctx.fillStyle = `rgb(${shade},${shade - 12},${shade - 26})`;
    ctx.fillRect(px, py, 2, 2);

    const nx = 118 + Math.floor(Math.random() * 20);
    const ny = 118 + Math.floor(Math.random() * 20);
    ctxN.fillStyle = `rgb(${nx},${ny},248)`;
    ctxN.fillRect(px, py, 2, 2);
  }

  for (let y = 0; y < size; y += 128) {
    ctx.fillStyle = '#a8a29e';
    ctx.fillRect(0, y, size, 12);
    ctxN.fillStyle = 'rgb(128,158,240)';
    ctxN.fillRect(0, y, size, 12);

    for (let x = 28; x < size; x += 120) {
      ctx.fillStyle = '#e7e5e4';
      ctx.fillRect(x - 4, y + 24, 76, 62);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(x, y + 28, 68, 54);
      ctx.fillStyle = '#334155';
      ctx.fillRect(x + 32, y + 28, 4, 54);

      // Subtle warm interior shade in occasional apartment windows
      if ((x + y) % 240 === 28) {
        ctx.fillStyle = 'rgba(253, 224, 71, 0.18)';
        ctx.fillRect(x + 2, y + 30, 28, 50);
      }

      ctx.fillStyle = '#9a3412';
      ctx.fillRect(x - 8, y + 86, 84, 12);
      ctxN.fillStyle = 'rgb(128,98,236)';
      ctxN.fillRect(x - 8, y + 86, 84, 12);
    }
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = anisotropy;

  const normal = new THREE.CanvasTexture(cn);
  normal.wrapS = normal.wrapT = THREE.RepeatWrapping;
  normal.anisotropy = anisotropy;

  return { map, normal };
}

function createBrickWallTextures(anisotropy: number) {
  const size = 512;
  const [c, ctx] = makeCanvas(size, size);
  const [cn, ctxN] = makeCanvas(size, size);

  ctx.fillStyle = '#b45309';
  ctx.fillRect(0, 0, size, size);
  ctxN.fillStyle = 'rgb(128,128,255)';
  ctxN.fillRect(0, 0, size, size);

  const rows = 16;
  const cols = 8;
  const bh = size / rows;
  const bw = size / cols;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (bw / 2);
    for (let col = -1; col <= cols; col++) {
      const bx = col * bw + offset;
      const by = r * bh;
      const tone = 140 + Math.floor(Math.random() * 40);
      ctx.fillStyle = `rgb(${tone}, ${Math.round(tone * 0.48)}, ${Math.round(tone * 0.25)})`;
      ctx.fillRect(bx + 2, by + 2, bw - 4, bh - 4);

      // Beveled mortar normal
      ctxN.fillStyle = 'rgb(128,156,240)';
      ctxN.fillRect(bx, by, bw, 3);
      ctxN.fillStyle = 'rgb(98,128,240)';
      ctxN.fillRect(bx, by, 3, bh);
    }
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 2);
  map.anisotropy = anisotropy;

  const normal = new THREE.CanvasTexture(cn);
  normal.wrapS = normal.wrapT = THREE.RepeatWrapping;
  normal.repeat.set(3, 2);
  normal.anisotropy = anisotropy;

  return { map, normal };
}

function createUrbanGroundTextures(anisotropy: number) {
  const size = 512;
  const [c, ctx] = makeCanvas(size, size);
  const [cn, ctxN] = makeCanvas(size, size);

  ctx.fillStyle = '#2b2f38';
  ctx.fillRect(0, 0, size, size);
  ctxN.fillStyle = 'rgb(128,128,255)';
  ctxN.fillRect(0, 0, size, size);

  // Subtle concrete paving grid
  const step = 64;
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.45)';
  ctx.lineWidth = 2;
  ctxN.strokeStyle = 'rgb(128, 102, 228)';
  ctxN.lineWidth = 2;
  for (let p = 0; p <= size; p += step) {
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();

    ctxN.beginPath();
    ctxN.moveTo(p, 0);
    ctxN.lineTo(p, size);
    ctxN.stroke();
  }

  // Fine mineral grain
  for (let i = 0; i < 12000; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const v = 34 + Math.floor(Math.random() * 24);
    ctx.fillStyle = `rgb(${v},${v + 3},${v + 8})`;
    ctx.fillRect(x, y, 2, 2);

    const nx = 114 + Math.floor(Math.random() * 28);
    const ny = 114 + Math.floor(Math.random() * 28);
    ctxN.fillStyle = `rgb(${nx},${ny},246)`;
    ctxN.fillRect(x, y, 2, 2);
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(48, 48);
  map.anisotropy = anisotropy;

  const normal = new THREE.CanvasTexture(cn);
  normal.wrapS = normal.wrapT = THREE.RepeatWrapping;
  normal.repeat.set(48, 48);
  normal.anisotropy = anisotropy;

  return { map, normal };
}

function createForecourtTextures(anisotropy: number) {
  const size = 512;
  const [c, ctx] = makeCanvas(size, size);
  const [cn, ctxN] = makeCanvas(size, size);

  ctx.fillStyle = '#3f4654';
  ctx.fillRect(0, 0, size, size);
  ctxN.fillStyle = 'rgb(128,128,255)';
  ctxN.fillRect(0, 0, size, size);

  // Interlocking concrete paver pattern
  const pw = 64;
  const ph = 32;
  for (let y = 0; y < size; y += ph) {
    const off = ((y / ph) % 2) * (pw / 2);
    for (let x = -pw; x < size + pw; x += pw) {
      const shade = 56 + Math.floor(Math.random() * 18);
      ctx.fillStyle = `rgb(${shade},${shade + 5},${shade + 14})`;
      ctx.fillRect(x + off + 2, y + 2, pw - 4, ph - 4);

      ctxN.fillStyle = 'rgb(128,154,238)';
      ctxN.fillRect(x + off, y, pw, 2);
      ctxN.fillStyle = 'rgb(102,128,238)';
      ctxN.fillRect(x + off, y, 2, ph);
    }
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(7, 5);
  map.anisotropy = anisotropy;

  const normal = new THREE.CanvasTexture(cn);
  normal.wrapS = normal.wrapT = THREE.RepeatWrapping;
  normal.repeat.set(7, 5);
  normal.anisotropy = anisotropy;

  return { map, normal };
}

function createGrassTextures(anisotropy: number) {
  const size = 512;
  const [c, ctx] = makeCanvas(size, size);
  const [cn, ctxN] = makeCanvas(size, size);

  ctx.fillStyle = '#1e542a';
  ctx.fillRect(0, 0, size, size);
  ctxN.fillStyle = 'rgb(128,128,255)';
  ctxN.fillRect(0, 0, size, size);

  const palette = ['#286c36', '#215c2d', '#317b3e', '#174420', '#3d7033'];
  for (let i = 0; i < 18000; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    ctx.fillStyle = palette[i % palette.length];
    ctx.fillRect(x, y, 2, 4);

    const nx = 108 + Math.floor(Math.random() * 40);
    const ny = 108 + Math.floor(Math.random() * 40);
    ctxN.fillStyle = `rgb(${nx},${ny},242)`;
    ctxN.fillRect(x, y, 2, 4);
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(10, 10);
  map.anisotropy = anisotropy;

  const normal = new THREE.CanvasTexture(cn);
  normal.wrapS = normal.wrapT = THREE.RepeatWrapping;
  normal.repeat.set(10, 10);
  normal.anisotropy = anisotropy;

  return { map, normal };
}

function createBarkTextures(anisotropy: number) {
  const w = 256;
  const h = 512;
  const [c, ctx] = makeCanvas(w, h);
  const [cn, ctxN] = makeCanvas(w, h);

  ctx.fillStyle = '#4a3123';
  ctx.fillRect(0, 0, w, h);
  ctxN.fillStyle = 'rgb(128,128,255)';
  ctxN.fillRect(0, 0, w, h);

  for (let i = 0; i < 900; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    const len = 18 + Math.random() * 48;
    const tone = 46 + Math.floor(Math.random() * 34);
    ctx.fillStyle = `rgb(${tone + 18},${tone},${Math.round(tone * 0.72)})`;
    ctx.fillRect(x, y, 3, len);

    const nx = 96 + Math.floor(Math.random() * 64);
    ctxN.fillStyle = `rgb(${nx},128,242)`;
    ctxN.fillRect(x, y, 3, len);
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = anisotropy;

  const normal = new THREE.CanvasTexture(cn);
  normal.wrapS = normal.wrapT = THREE.RepeatWrapping;
  normal.anisotropy = anisotropy;

  return { map, normal };
}

function createFoliageTextures(anisotropy: number) {
  const size = 512;
  const [c, ctx] = makeCanvas(size, size);
  const [cn, ctxN] = makeCanvas(size, size);

  ctx.fillStyle = '#1f6331';
  ctx.fillRect(0, 0, size, size);
  ctxN.fillStyle = 'rgb(128,128,255)';
  ctxN.fillRect(0, 0, size, size);

  const leafColors = ['#14532d', '#166534', '#15803d', '#22c55e', '#2c7a3f'];
  for (let i = 0; i < 2400; i++) {
    const lx = Math.random() * size;
    const ly = Math.random() * size;
    const rad = 5 + Math.random() * 9;
    ctx.fillStyle = leafColors[i % leafColors.length];
    ctx.beginPath();
    ctx.ellipse(lx, ly, rad, rad * 0.62, Math.random() * Math.PI, 0, Math.PI * 2);
    ctx.fill();

    const nx = 92 + Math.floor(Math.random() * 72);
    const ny = 92 + Math.floor(Math.random() * 72);
    ctxN.fillStyle = `rgb(${nx},${ny},235)`;
    ctxN.beginPath();
    ctxN.ellipse(lx, ly, rad, rad * 0.62, 0, 0, Math.PI * 2);
    ctxN.fill();
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 2);
  map.anisotropy = anisotropy;

  const normal = new THREE.CanvasTexture(cn);
  normal.wrapS = normal.wrapT = THREE.RepeatWrapping;
  normal.repeat.set(2, 2);
  normal.anisotropy = anisotropy;

  return { map, normal };
}

function createWaterTextures(anisotropy: number) {
  const size = 512;
  const [cMap, ctxMap] = makeCanvas(size, size);
  const [cNorm, ctxNorm] = makeCanvas(size, size);
  const imgMap = ctxMap.createImageData(size, size);
  const imgNorm = ctxNorm.createImageData(size, size);
  const dMap = imgMap.data;
  const dNorm = imgNorm.data;

  for (let y = 0; y < size; y++) {
    const v = (y / size) * Math.PI * 2;
    for (let x = 0; x < size; x++) {
      const u = (x / size) * Math.PI * 2;
      const dx =
        Math.cos(u * 4 + v * 2) * 0.45 +
        Math.cos(u * 9 - v * 5) * 0.3 +
        Math.cos(u * 15 + v * 11) * 0.15;
      const dy =
        Math.sin(v * 6 + u * 2) * 0.45 +
        Math.sin(v * 11 - u * 6) * 0.3 +
        Math.sin(v * 17 + u * 9) * 0.15;

      const idx = (y * size + x) * 4;
      const caustic = Math.max(0, (dx + dy) * 0.5);
      dMap[idx] = Math.round(12 + caustic * 36);
      dMap[idx + 1] = Math.round(74 + caustic * 56);
      dMap[idx + 2] = Math.round(112 + caustic * 48);
      dMap[idx + 3] = 255;

      dNorm[idx] = Math.max(0, Math.min(255, Math.round(128 + dx * 34)));
      dNorm[idx + 1] = Math.max(0, Math.min(255, Math.round(128 + dy * 34)));
      dNorm[idx + 2] = 248;
      dNorm[idx + 3] = 255;
    }
  }
  ctxMap.putImageData(imgMap, 0, 0);
  ctxNorm.putImageData(imgNorm, 0, 0);

  const map = new THREE.CanvasTexture(cMap);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(4, 18);
  map.anisotropy = anisotropy;

  const normal = new THREE.CanvasTexture(cNorm);
  normal.wrapS = normal.wrapT = THREE.RepeatWrapping;
  normal.repeat.set(5, 22);
  normal.anisotropy = anisotropy;

  return { map, normal };
}

function createSignboardTexture(
  bg: string,
  stripe: string,
  title: string,
  subtitle: string,
  anisotropy: number,
) {
  const [c, ctx] = makeCanvas(1024, 256);
  const bgGrad = ctx.createLinearGradient(0, 0, 0, 256);
  bgGrad.addColorStop(0, bg);
  bgGrad.addColorStop(1, '#0f172a');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, 1024, 256);

  ctx.fillStyle = stripe;
  ctx.fillRect(0, 0, 1024, 34);
  ctx.fillRect(0, 222, 1024, 34);

  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 6;
  ctx.strokeRect(12, 42, 1000, 172);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 88px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, 512, 134);

  ctx.fillStyle = '#fde68a';
  ctx.font = 'bold 38px sans-serif';
  ctx.fillText(subtitle, 512, 194);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

function createTotemPriceTexture(anisotropy: number) {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#09090b';
  ctx.fillRect(0, 0, 512, 512);

  ctx.fillStyle = '#b91c1c';
  ctx.fillRect(0, 0, 512, 92);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('BHARAT FUEL', 256, 62);

  const rows: [string, string, string][] = [
    ['PETROL', '104.21', '#4ade80'],
    ['DIESEL', '92.76', '#fbbf24'],
    ['XP-95', '111.50', '#f97316'],
  ];

  rows.forEach(([label, price, col], idx) => {
    const y = 132 + idx * 110;
    ctx.fillStyle = '#18181b';
    ctx.fillRect(28, y, 456, 86);
    ctx.strokeStyle = '#3f3f46';
    ctx.lineWidth = 3;
    ctx.strokeRect(28, y, 456, 86);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#e4e4e7';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText(label, 48, y + 55);

    ctx.textAlign = 'right';
    ctx.fillStyle = col;
    ctx.font = 'bold 44px monospace';
    ctx.fillText(`₹${price}`, 464, y + 58);
  });

  ctx.textAlign = 'center';
  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('OPEN 24 HOURS · DIGITAL METER', 256, 486);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

function createSpeedSignTexture(anisotropy: number) {
  const size = 256;
  const [c, ctx] = makeCanvas(size, size);
  ctx.fillStyle = '#fafafa';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 28;
  ctx.beginPath();
  ctx.arc(128, 128, 108, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#111827';
  ctx.font = 'bold 96px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('80', 128, 124);

  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('KM/H', 128, 184);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

function createRoadAsphaltTextures(anisotropy: number) {
  const size = 1024;
  const [c, ctx] = makeCanvas(size, size);
  const [cn, ctxN] = makeCanvas(size, size);
  const [cr, ctxR] = makeCanvas(size, size);

  ctx.fillStyle = '#252932';
  ctx.fillRect(0, 0, size, size);

  ctxN.fillStyle = 'rgb(128,128,255)';
  ctxN.fillRect(0, 0, size, size);

  ctxR.fillStyle = 'rgb(156,156,156)';
  ctxR.fillRect(0, 0, size, size);

  for (const laneY of [270, 754]) {
    const laneGrad = ctxR.createLinearGradient(0, laneY - 90, 0, laneY + 90);
    laneGrad.addColorStop(0, 'rgba(156,156,156,0)');
    laneGrad.addColorStop(0.5, 'rgba(66,66,66,0.72)');
    laneGrad.addColorStop(1, 'rgba(156,156,156,0)');
    ctxR.fillStyle = laneGrad;
    ctxR.fillRect(0, laneY - 90, size, 180);
  }

  for (let i = 0; i < 24000; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const v = 28 + Math.floor(Math.random() * 28);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
    ctx.fillRect(x, y, 2, 2);

    const nx = 110 + Math.floor(Math.random() * 36);
    const ny = 110 + Math.floor(Math.random() * 36);
    ctxN.fillStyle = `rgb(${nx},${ny},244)`;
    ctxN.fillRect(x, y, 2, 2);
  }

  // Crisp edge lines
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 22, size, 12);
  ctx.fillRect(0, size - 34, size, 12);

  // Double solid yellow center lines matching Indian highways & reference look
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, size / 2 - 16, size, 11);
  ctx.fillRect(0, size / 2 + 5, size, 11);

  // Dashed white lane dividers in each carriageway
  ctx.fillStyle = '#f4f4f5';
  for (let x = 28; x < size; x += 256) {
    ctx.fillRect(x, size * 0.25 - 5, 116, 10);
    ctx.fillRect(x, size * 0.75 - 5, 116, 10);
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = anisotropy;

  const normal = new THREE.CanvasTexture(cn);
  normal.wrapS = normal.wrapT = THREE.RepeatWrapping;
  normal.anisotropy = anisotropy;

  const roughness = new THREE.CanvasTexture(cr);
  roughness.wrapS = roughness.wrapT = THREE.RepeatWrapping;
  roughness.anisotropy = anisotropy;

  return { map, normal, roughness };
}

function createLightGlowSprite(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, 'rgba(255, 228, 168, 0.92)');
  grad.addColorStop(0.35, 'rgba(255, 198, 112, 0.42)');
  grad.addColorStop(1, 'rgba(255, 180, 90, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCountryGrassTexture(anisotropy: number) {
  const size = 512;
  const [c, ctx] = makeCanvas(size, size);
  ctx.fillStyle = '#2d5a27';
  ctx.fillRect(0, 0, size, size);

  const patches = ['#366b2d', '#407532', '#264d21', '#536b2c', '#3c5e28'];
  for (let i = 0; i < 650; i++) {
    ctx.fillStyle = patches[i % patches.length];
    ctx.beginPath();
    ctx.arc(Math.random() * size, Math.random() * size, 8 + Math.random() * 24, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 9000; i++) {
    ctx.fillStyle = patches[(i * 3) % patches.length];
    ctx.fillRect(Math.random() * size, Math.random() * size, 2, 4);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(22, 22);
  tex.anisotropy = anisotropy;
  return tex;
}

export function createCityTextures(anisotropy: number): CityTextureSet {
  const sky = createSkyscraperTextures(anisotropy);
  const apt = createApartmentTextures(anisotropy);
  const brick = createBrickWallTextures(anisotropy);
  const ground = createUrbanGroundTextures(anisotropy);
  const forecourt = createForecourtTextures(anisotropy);
  const grass = createGrassTextures(anisotropy);
  const countryGrassMap = createCountryGrassTexture(anisotropy);
  const bark = createBarkTextures(anisotropy);
  const foliage = createFoliageTextures(anisotropy);
  const water = createWaterTextures(anisotropy);
  const petrolSignMap = createSignboardTexture(
    '#b91c1c',
    '#f97316',
    'BHARAT FUEL',
    'PETROL · DIESEL · 24 HRS',
    anisotropy,
  );
  const totemPriceMap = createTotemPriceTexture(anisotropy);
  const speedSignMap = createSpeedSignTexture(anisotropy);
  const dhabaSignMap = createSignboardTexture(
    '#7c2d12',
    '#fbbf24',
    'HIGHWAY DHABA',
    'TANDOORI · CHAI · FAMILY',
    anisotropy,
  );
  const marketSignMap = createSignboardTexture(
    '#1e3a8a',
    '#ef4444',
    'CHAI & AUTO HUB',
    'SPARES · HELMETS · SNACKS',
    anisotropy,
  );
  const gantrySignMap = createSignboardTexture(
    '#065f46',
    '#ffffff',
    'DELHI - MUMBAI EXP',
    'FLYOVER AHEAD · SPEED LIMIT 80',
    anisotropy,
  );
  const mallSignMap = createSignboardTexture(
    '#312e81',
    '#f43f5e',
    'GRAND BHARAT MALL',
    'CINEMA · FASHION · FOOD COURT',
    anisotropy,
  );
  const hospitalSignMap = createSignboardTexture(
    '#0e7490',
    '#ef4444',
    '+ CITY CARE HOSPITAL',
    '24x7 EMERGENCY · TRAUMA CENTER',
    anisotropy,
  );
  const schoolSignMap = createSignboardTexture(
    '#78350f',
    '#f59e0b',
    'SUNRISE PUBLIC SCHOOL',
    'KNOWLEDGE · SPORTS · CAMPUS',
    anisotropy,
  );
  const hotelSignMap = createSignboardTexture(
    '#4c1d95',
    '#fbbf24',
    'ROYAL PALACE HOTEL',
    'CAFE · LOUNGE · LUXURY SUITES',
    anisotropy,
  );
  const busSignMap = createSignboardTexture(
    '#14532d',
    '#eab308',
    'ISBT BUS TERMINAL',
    'INTERSTATE · CITY EXPRESS · PARKING',
    anisotropy,
  );
  const tunnelSignMap = createSignboardTexture(
    '#1e293b',
    '#f97316',
    'SHIVALIK TUNNEL',
    'TURN ON HEADLIGHTS · KEEP LANE',
    anisotropy,
  );
  const showroomSignMap = createSignboardTexture(
    '#18181b',
    '#f97316',
    'BHARAT SUPERBIKES',
    '32 MODELS · CUSTOMS · FREE TEST RIDE',
    anisotropy,
  );
  const railwaySignMap = createSignboardTexture(
    '#ca8a04',
    '#1e293b',
    'BHARAT JUNCTION',
    'PLATFORM 1 · INDIAN EXPRESS RAILWAYS',
    anisotropy,
  );
  const teaStallSignMap = createSignboardTexture(
    '#9a3412',
    '#facc15',
    'SHARMA CHAI & SNACKS',
    'MASALA CHAI · SAMOSA · COLD DRINKS',
    anisotropy,
  );

  // Corrugated steel market shutter texture
  const [cShutter, ctxShutter] = makeCanvas(256, 256);
  ctxShutter.fillStyle = '#475569';
  ctxShutter.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 16) {
    ctxShutter.fillStyle = '#64748b';
    ctxShutter.fillRect(0, y, 256, 8);
    ctxShutter.fillStyle = '#334155';
    ctxShutter.fillRect(0, y + 8, 256, 4);
  }
  ctxShutter.fillStyle = '#1e293b';
  ctxShutter.fillRect(0, 232, 256, 24);
  const shutterMap = new THREE.CanvasTexture(cShutter);
  shutterMap.colorSpace = THREE.SRGBColorSpace;
  shutterMap.anisotropy = anisotropy;

  const makePlate = (bg: string, num: string) => {
    const [cp, ctxp] = makeCanvas(256, 64);
    ctxp.fillStyle = bg;
    ctxp.fillRect(0, 0, 256, 64);
    ctxp.strokeStyle = '#18181b';
    ctxp.lineWidth = 5;
    ctxp.strokeRect(3, 3, 250, 58);
    ctxp.fillStyle = '#1d4ed8';
    ctxp.fillRect(6, 6, 28, 52);
    ctxp.fillStyle = '#e0f2fe';
    ctxp.font = 'bold 10px sans-serif';
    ctxp.textAlign = 'center';
    ctxp.fillText('IND', 20, 44);
    ctxp.fillStyle = '#09090b';
    ctxp.font = 'bold 24px monospace';
    ctxp.fillText(num, 142, 41);
    const t = new THREE.CanvasTexture(cp);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = anisotropy;
    return t;
  };
  const plateWhiteMap = makePlate('#f8fafc', 'MH12 AB 4821');
  const plateYellowMap = makePlate('#facc15', 'DL1C Q 9042');

  const [cTruck, ctxTruck] = makeCanvas(512, 256);
  ctxTruck.fillStyle = '#7c2d12';
  ctxTruck.fillRect(0, 0, 512, 256);
  ctxTruck.fillStyle = '#f59e0b';
  ctxTruck.fillRect(10, 10, 492, 236);
  ctxTruck.fillStyle = '#065f46';
  ctxTruck.fillRect(20, 20, 472, 216);
  for (let x = 20; x < 492; x += 36) {
    ctxTruck.fillStyle = (x / 36) % 2 === 0 ? '#ef4444' : '#f8fafc';
    ctxTruck.fillRect(x, 204, 36, 26);
  }
  ctxTruck.fillStyle = '#fef3c7';
  ctxTruck.fillRect(46, 48, 420, 62);
  ctxTruck.strokeStyle = '#dc2626';
  ctxTruck.lineWidth = 4;
  ctxTruck.strokeRect(46, 48, 420, 62);
  ctxTruck.fillStyle = '#b91c1c';
  ctxTruck.font = 'bold 34px sans-serif';
  ctxTruck.textAlign = 'center';
  ctxTruck.fillText('HORN  OK  PLEASE', 256, 91);
  ctxTruck.fillStyle = '#38bdf8';
  ctxTruck.beginPath();
  ctxTruck.arc(256, 156, 24, 0, Math.PI * 2);
  ctxTruck.fill();
  ctxTruck.fillStyle = '#facc15';
  ctxTruck.beginPath();
  ctxTruck.arc(256, 156, 12, 0, Math.PI * 2);
  ctxTruck.fill();
  ctxTruck.fillStyle = '#fde68a';
  ctxTruck.font = 'bold 20px sans-serif';
  ctxTruck.fillText('BHARAT CARRIERS', 132, 162);
  ctxTruck.fillText('ALL INDIA PERMIT', 382, 162);
  const truckArtRearMap = new THREE.CanvasTexture(cTruck);
  truckArtRearMap.colorSpace = THREE.SRGBColorSpace;
  truckArtRearMap.anisotropy = anisotropy;

  const [cScr, ctxScr] = makeCanvas(256, 256);
  ctxScr.clearRect(0, 0, 256, 256);
  for (let i = 0; i < 12; i++) {
    const x = 24 + Math.random() * 208;
    const y = 32 + Math.random() * 192;
    const r = 18 + Math.random() * 34;
    const g = ctxScr.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, 'rgba(32, 32, 36, 0.58)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctxScr.fillStyle = g;
    ctxScr.beginPath();
    ctxScr.arc(x, y, r, 0, Math.PI * 2);
    ctxScr.fill();
  }
  for (let i = 0; i < 36; i++) {
    const x0 = Math.random() * 180;
    const y0 = 20 + Math.random() * 216;
    const len = 40 + Math.random() * 100;
    const dy = (Math.random() - 0.5) * 24;
    ctxScr.strokeStyle = `rgba(215, 220, 228, ${0.45 + Math.random() * 0.4})`;
    ctxScr.lineWidth = 1.4 + Math.random() * 2.0;
    ctxScr.beginPath();
    ctxScr.moveTo(x0, y0);
    ctxScr.lineTo(x0 + len, y0 + dy);
    ctxScr.stroke();
  }
  const scratchMap = new THREE.CanvasTexture(cScr);
  scratchMap.colorSpace = THREE.SRGBColorSpace;
  scratchMap.anisotropy = anisotropy;

  const [cCs, ctxCs] = makeCanvas(256, 256);
  const csGrad = ctxCs.createRadialGradient(128, 128, 22, 128, 128, 122);
  csGrad.addColorStop(0, 'rgba(0,0,0,0.88)');
  csGrad.addColorStop(0.6, 'rgba(0,0,0,0.48)');
  csGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctxCs.fillStyle = csGrad;
  ctxCs.fillRect(0, 0, 256, 256);
  const contactShadowMap = new THREE.CanvasTexture(cCs);

  const road = createRoadAsphaltTextures(anisotropy);
  const lightGlowSprite = createLightGlowSprite();

  // Red & White Indian Painted Road Curbstone Texture
  const [cCurb, ctxCurb] = makeCanvas(512, 64);
  for (let bx = 0; bx < 512; bx += 64) {
    ctxCurb.fillStyle = (bx / 64) % 2 === 0 ? '#dc2626' : '#f1f5f9';
    ctxCurb.fillRect(bx, 0, 64, 64);
    ctxCurb.fillStyle = 'rgba(0,0,0,0.12)';
    ctxCurb.fillRect(bx + 61, 0, 3, 64);
  }
  for (let i = 0; i < 700; i++) {
    ctxCurb.fillStyle = 'rgba(30,41,59,0.08)';
    ctxCurb.fillRect(Math.random() * 512, Math.random() * 64, 3, 2);
  }
  const redWhiteCurbMap = new THREE.CanvasTexture(cCurb);
  redWhiteCurbMap.colorSpace = THREE.SRGBColorSpace;
  redWhiteCurbMap.wrapS = redWhiteCurbMap.wrapT = THREE.RepeatWrapping;
  redWhiteCurbMap.repeat.set(16, 1);
  redWhiteCurbMap.anisotropy = anisotropy;

  // River Pebble & Silt Bed Texture
  const [cBed, ctxBed] = makeCanvas(512, 512);
  ctxBed.fillStyle = '#4a3d2e';
  ctxBed.fillRect(0, 0, 512, 512);
  const pebbleCols = ['#6b5a45', '#3d3326', '#8b775f', '#2f2920', '#5c5243'];
  for (let i = 0; i < 1600; i++) {
    ctxBed.fillStyle = pebbleCols[i % pebbleCols.length];
    ctxBed.beginPath();
    ctxBed.ellipse(
      Math.random() * 512,
      Math.random() * 512,
      3 + Math.random() * 10,
      2 + Math.random() * 7,
      Math.random() * Math.PI,
      0,
      Math.PI * 2,
    );
    ctxBed.fill();
  }
  const riverBedMap = new THREE.CanvasTexture(cBed);
  riverBedMap.colorSpace = THREE.SRGBColorSpace;
  riverBedMap.wrapS = riverBedMap.wrapT = THREE.RepeatWrapping;
  riverBedMap.repeat.set(2, 42);
  riverBedMap.anisotropy = anisotropy;

  // Lit 3D Recessed Indian Shop Interior Backdrop (shelves, glass chillers, bottles & warm shop glow)
  const [cShop, ctxShop] = makeCanvas(512, 256);
  const shopBg = ctxShop.createLinearGradient(0, 0, 0, 256);
  shopBg.addColorStop(0, '#451a03');
  shopBg.addColorStop(1, '#1e1b18');
  ctxShop.fillStyle = shopBg;
  ctxShop.fillRect(0, 0, 512, 256);
  // Warm ceiling tube-lights
  ctxShop.fillStyle = '#fef9c3';
  ctxShop.fillRect(34, 14, 180, 12);
  ctxShop.fillRect(298, 14, 180, 12);
  // Wall display shelves stocked with colorful jars, snack packets & helmets
  const packCols = ['#ef4444', '#f59e0b', '#22c55e', '#38bdf8', '#fde047', '#f97316'];
  for (let row = 0; row < 4; row++) {
    const sy = 52 + row * 44;
    ctxShop.fillStyle = '#78350f';
    ctxShop.fillRect(24, sy + 28, 310, 6);
    for (let px = 32; px < 320; px += 22) {
      ctxShop.fillStyle = packCols[(px + row * 3) % packCols.length];
      ctxShop.fillRect(px, sy + 4, 15, 22);
    }
  }
  // Glass beverage cooler cabinet on right side
  ctxShop.fillStyle = '#0c4a6e';
  ctxShop.fillRect(356, 36, 134, 198);
  ctxShop.strokeStyle = '#94a3b8';
  ctxShop.lineWidth = 5;
  ctxShop.strokeRect(356, 36, 134, 198);
  for (let row = 0; row < 4; row++) {
    const cy = 62 + row * 42;
    ctxShop.fillStyle = '#e0f2fe';
    ctxShop.fillRect(366, cy, 114, 4);
    for (let bx = 372; bx < 472; bx += 16) {
      ctxShop.fillStyle = bx % 32 === 0 ? '#22c55e' : '#ef4444';
      ctxShop.fillRect(bx, cy - 22, 10, 20);
    }
  }
  const shopInteriorMap = new THREE.CanvasTexture(cShop);
  shopInteriorMap.colorSpace = THREE.SRGBColorSpace;
  shopInteriorMap.anisotropy = anisotropy;

  // Authentic Indian Railways LHB Express Coach Side Texture
  const [cRail, ctxRail] = makeCanvas(1024, 256);
  ctxRail.fillStyle = '#b91c1c';
  ctxRail.fillRect(0, 0, 1024, 256);
  // Roof silver band & dark grey lower skirt
  ctxRail.fillStyle = '#e2e8f0';
  ctxRail.fillRect(0, 0, 1024, 24);
  ctxRail.fillStyle = '#94a3b8';
  ctxRail.fillRect(0, 24, 1024, 22);
  ctxRail.fillStyle = '#334155';
  ctxRail.fillRect(0, 212, 1024, 44);
  // Cream/silver window belt + yellow safety stripe
  ctxRail.fillStyle = '#cbd5e1';
  ctxRail.fillRect(0, 62, 1024, 104);
  ctxRail.fillStyle = '#facc15';
  ctxRail.fillRect(0, 174, 1024, 12);
  // Passenger entry doors at ends
  for (const dx of [18, 946]) {
    ctxRail.fillStyle = '#7f1d1d';
    ctxRail.fillRect(dx, 34, 60, 194);
    ctxRail.fillStyle = '#0f172a';
    ctxRail.fillRect(dx + 14, 58, 32, 54);
  }
  // Recessed passenger windows with aluminum frames & security bars
  for (let wx = 108; wx <= 872; wx += 84) {
    ctxRail.fillStyle = '#475569';
    ctxRail.fillRect(wx - 4, 70, 68, 86);
    const wGrad = ctxRail.createLinearGradient(wx, 74, wx, 152);
    wGrad.addColorStop(0, '#0f172a');
    wGrad.addColorStop(0.55, '#1e293b');
    wGrad.addColorStop(1, '#334155');
    ctxRail.fillStyle = wGrad;
    ctxRail.fillRect(wx, 74, 60, 78);
    // Warm interior cabin glow upper strip + horizontal grill bars
    ctxRail.fillStyle = 'rgba(253, 224, 71, 0.35)';
    ctxRail.fillRect(wx + 4, 78, 52, 22);
    ctxRail.fillStyle = '#94a3b8';
    ctxRail.fillRect(wx, 106, 60, 3);
    ctxRail.fillRect(wx, 124, 60, 3);
    ctxRail.fillRect(wx, 142, 60, 3);
  }
  ctxRail.fillStyle = '#fef9c3';
  ctxRail.font = 'bold 20px sans-serif';
  ctxRail.textAlign = 'center';
  ctxRail.fillText('INDIAN RAILWAYS  ·  BHARAT SUPERFAST EXPRESS', 512, 206);
  const trainCoachSideMap = new THREE.CanvasTexture(cRail);
  trainCoachSideMap.colorSpace = THREE.SRGBColorSpace;
  trainCoachSideMap.anisotropy = anisotropy;

  return {
    skyscraperMap: sky.map,
    skyscraperNormal: sky.normal,
    skyscraperRoughness: sky.roughness,
    skyscraperEmissive: sky.emissive,
    apartmentMap: apt.map,
    apartmentNormal: apt.normal,
    brickWallMap: brick.map,
    brickWallNormal: brick.normal,
    urbanGroundMap: ground.map,
    urbanGroundNormal: ground.normal,
    forecourtMap: forecourt.map,
    forecourtNormal: forecourt.normal,
    grassMap: grass.map,
    grassNormal: grass.normal,
    countryGrassMap,
    barkMap: bark.map,
    barkNormal: bark.normal,
    foliageMap: foliage.map,
    foliageNormal: foliage.normal,
    waterMap: water.map,
    waterNormal: water.normal,
    petrolSignMap,
    totemPriceMap,
    speedSignMap,
    dhabaSignMap,
    marketSignMap,
    gantrySignMap,
    mallSignMap,
    hospitalSignMap,
    schoolSignMap,
    hotelSignMap,
    busSignMap,
    tunnelSignMap,
    showroomSignMap,
    railwaySignMap,
    teaStallSignMap,
    shutterMap,
    plateWhiteMap,
    plateYellowMap,
    truckArtRearMap,
    scratchMap,
    contactShadowMap,
    roadAsphaltMap: road.map,
    roadAsphaltNormal: road.normal,
    roadAsphaltRoughness: road.roughness,
    redWhiteCurbMap,
    riverBedMap,
    shopInteriorMap,
    trainCoachSideMap,
    lightGlowSprite,
    dispose: () => {
      sky.map.dispose();
      sky.normal.dispose();
      sky.roughness.dispose();
      sky.emissive.dispose();
      apt.map.dispose();
      apt.normal.dispose();
      brick.map.dispose();
      brick.normal.dispose();
      ground.map.dispose();
      ground.normal.dispose();
      forecourt.map.dispose();
      forecourt.normal.dispose();
      grass.map.dispose();
      grass.normal.dispose();
      countryGrassMap.dispose();
      bark.map.dispose();
      bark.normal.dispose();
      foliage.map.dispose();
      foliage.normal.dispose();
      water.map.dispose();
      water.normal.dispose();
      petrolSignMap.dispose();
      totemPriceMap.dispose();
      speedSignMap.dispose();
      dhabaSignMap.dispose();
      marketSignMap.dispose();
      gantrySignMap.dispose();
      mallSignMap.dispose();
      hospitalSignMap.dispose();
      schoolSignMap.dispose();
      hotelSignMap.dispose();
      busSignMap.dispose();
      tunnelSignMap.dispose();
      showroomSignMap.dispose();
      railwaySignMap.dispose();
      teaStallSignMap.dispose();
      shutterMap.dispose();
      plateWhiteMap.dispose();
      plateYellowMap.dispose();
      truckArtRearMap.dispose();
      scratchMap.dispose();
      contactShadowMap.dispose();
      road.map.dispose();
      road.normal.dispose();
      road.roughness.dispose();
      redWhiteCurbMap.dispose();
      riverBedMap.dispose();
      shopInteriorMap.dispose();
      trainCoachSideMap.dispose();
      lightGlowSprite.dispose();
    },
  };
}

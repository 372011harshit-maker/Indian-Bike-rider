import * as THREE from 'three';
import type { CityCollider, TimeOfDay } from './IndianCityBuilder';
import type { CityTextureSet } from './CityTextures';

export interface PlayerLifeContext {
  x: number;
  y: number;
  z: number;
  speedKmh: number;
  hornActive: boolean;
}

export interface CityExpansionContext {
  group: THREE.Group;
  update: (
    dt: number,
    elapsed: number,
    timeOfDay: TimeOfDay,
    playerInfo?: PlayerLifeContext,
  ) => void;
  resolveTrainCollision: (px: number, py: number, pz: number, radius: number) => {
    x: number;
    z: number;
    collided: boolean;
  };
  getTrainDistance: (px: number, pz: number) => number;
  dispose: () => void;
}

export function buildCityExpansionAndLife(
  textures: CityTextureSet,
  colliders: CityCollider[],
  isSoftwareGl: boolean,
): CityExpansionContext {
  const group = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };
  const addBoxCol = (cx: number, cz: number, w: number, d: number, minY = 0, maxY = 40) => {
    colliders.push({
      minX: cx - w / 2,
      maxX: cx + w / 2,
      minZ: cz - d / 2,
      maxZ: cz + d / 2,
      minY,
      maxY,
    });
  };

  // Shared materials
  const glassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x1e3a5f,
      emissive: 0xfde68a,
      emissiveIntensity: 0.25,
      roughness: 0.1,
      metalness: 0.72,
      clearcoat: 0.9,
      envMapIntensity: 1.65,
    }),
  );
  const concreteMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.8 }),
  );
  const darkSteelMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.75, roughness: 0.35 }),
  );
  const crimsonMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4 }),
  );
  const warmAmberMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.45 }),
  );
  const skyBlueMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.4 }),
  );

  // =========================================================
  // 1. GRAND BHARAT SHOPPING MALL (-178, -76)
  // =========================================================
  const mall = new THREE.Group();
  mall.position.set(-178, 0, -76);

  const mallMain = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(34, 14, 20)),
    trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.apartmentMap,
        normalMap: textures.apartmentNormal,
        color: 0xcbd5e1,
        roughness: 0.55,
        metalness: 0.2,
      }),
    ),
  );
  mallMain.position.set(0, 7, 0);
  mallMain.castShadow = !isSoftwareGl;
  mallMain.receiveShadow = !isSoftwareGl;

  const mallAtrium = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(16, 11.5, 21)), glassMat);
  mallAtrium.position.set(0, 5.75, 0);

  // Atrium vertical steel mullions & cantilevered entrance canopy
  const mullionGeo = trackGeo(new THREE.BoxGeometry(0.28, 11.6, 21.25));
  for (const mx of [-5.2, -1.7, 1.7, 5.2]) {
    const mullion = new THREE.Mesh(mullionGeo, darkSteelMat);
    mullion.position.set(mx, 5.8, 0);
    mall.add(mullion);
  }
  const mallEntranceCanopy = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(14, 0.42, 4.2)), darkSteelMat);
  mallEntranceCanopy.position.set(0, 4.1, 11.8);
  mallEntranceCanopy.castShadow = !isSoftwareGl;

  const mallSignMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.mallSignMap,
      emissiveMap: textures.mallSignMap,
      emissive: 0xffffff,
      emissiveIntensity: 0.75,
    }),
  );
  const mallSign = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(18, 2.8)), mallSignMat);
  mallSign.position.set(0, 12.6, 10.6);
  const mallSignEast = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(15, 2.5)), mallSignMat);
  mallSignEast.position.set(17.1, 12.2, 0);
  mallSignEast.rotation.y = Math.PI / 2;
  mall.add(mallMain, mallAtrium, mallEntranceCanopy, mallSign, mallSignEast);
  group.add(mall);
  addBoxCol(-178, -76, 34.8, 21.4);

  // =========================================================
  // 2. CITY CARE HOSPITAL (-178, 64)
  // =========================================================
  const hosp = new THREE.Group();
  hosp.position.set(-178, 0, 64);

  const hospWhiteMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45, metalness: 0.08 }),
  );
  const hospBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(30, 13, 22)), hospWhiteMat);
  hospBody.position.set(0, 6.5, 0);
  hospBody.castShadow = !isSoftwareGl;
  hospBody.receiveShadow = !isSoftwareGl;

  const hospWinBand = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(30.4, 2.4, 22.4)), glassMat);
  hospWinBand.position.set(0, 8.6, 0);
  const hospWinBandLow = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(30.4, 2.1, 22.4)), glassMat);
  hospWinBandLow.position.set(0, 5.2, 0);
  const hospCanopy = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(11, 0.55, 6)), skyBlueMat);
  hospCanopy.position.set(0, 3.8, -13.5);
  const hospPilGeo = trackGeo(new THREE.CylinderGeometry(0.2, 0.22, 3.8, 8));
  for (const px of [-4.6, 4.6]) {
    const pil = new THREE.Mesh(hospPilGeo, concreteMat);
    pil.position.set(px, 1.9, -15.8);
    hosp.add(pil);
  }

  // Glowing Red Medical Cross on Rooftop
  const crossV = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.4, 4.2, 0.6)),
    trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0xef4444,
        emissiveIntensity: 0.85,
      }),
    ),
  );
  crossV.position.set(0, 15.2, -9.5);
  const crossH = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.2, 1.4, 0.6)), crossV.material);
  crossH.position.set(0, 15.2, -9.5);

  const hospSignMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.hospitalSignMap,
      emissiveMap: textures.hospitalSignMap,
      emissive: 0xffffff,
      emissiveIntensity: 0.7,
    }),
  );
  const hospSign = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(16, 2.4)), hospSignMat);
  hospSign.position.set(0, 11.4, -11.2);
  hospSign.rotation.y = Math.PI;
  hosp.add(hospBody, hospWinBand, hospWinBandLow, hospCanopy, crossV, crossH, hospSign);
  group.add(hosp);
  addBoxCol(-178, 64, 30.8, 23);

  // =========================================================
  // 3. SUNRISE PUBLIC SCHOOL & PLAYGROUNDS ((64, 175) & Central Park)
  // =========================================================
  const school = new THREE.Group();
  school.position.set(64, 0, 175);

  const schoolBrickMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.brickWallMap,
      normalMap: textures.brickWallNormal,
      roughness: 0.78,
    }),
  );
  const schoolMain = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(32, 9.5, 16)), schoolBrickMat);
  schoolMain.position.set(0, 4.75, 4);
  schoolMain.castShadow = !isSoftwareGl;
  const schoolTower = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6, 13.5, 6)), hospWhiteMat);
  schoolTower.position.set(0, 6.75, 2);
  const schoolSignMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.schoolSignMap,
      emissiveMap: textures.schoolSignMap,
      emissive: 0xffffff,
      emissiveIntensity: 0.45,
    }),
  );
  const schoolSign = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(16, 2.2)), schoolSignMat);
  schoolSign.position.set(0, 8.1, -4.1);
  schoolSign.rotation.y = Math.PI;

  // Basketball / Sports Court in front of School
  const courtMesh = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(24, 14)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x0369a1, roughness: 0.8 })),
  );
  courtMesh.rotation.x = -Math.PI / 2;
  courtMesh.position.set(0, 0.02, -12.5);
  school.add(schoolMain, schoolTower, schoolSign, courtMesh);
  group.add(school);
  addBoxCol(64, 179, 32.5, 16.5);

  // Colorful Playground Slides & Swing Sets (at Central Park (-82, 48) and School (84, 162))
  const buildPlaygroundSet = (px: number, pz: number) => {
    const pg = new THREE.Group();
    pg.position.set(px, 0, pz);
    const framePole = trackGeo(new THREE.CylinderGeometry(0.08, 0.08, 2.8, 8));
    for (const sx of [-1.6, 1.6]) {
      const p = new THREE.Mesh(framePole, crimsonMat);
      p.position.set(sx, 1.4, 0);
      pg.add(p);
    }
    const topBar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.08, 3.6, 8)), warmAmberMat);
    topBar.rotation.z = Math.PI / 2;
    topBar.position.set(0, 2.75, 0);
    const slideChute = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.9, 0.14, 3.2)), skyBlueMat);
    slideChute.position.set(3.2, 1.1, 0.8);
    slideChute.rotation.x = 0.55;
    pg.add(topBar, slideChute);
    group.add(pg);
    addBoxCol(px + 1, pz, 6.2, 3.8);
  };
  buildPlaygroundSet(-82, 46);
  buildPlaygroundSet(84, 162);

  // =========================================================
  // 4. ROYAL PALACE HOTEL & CAFE (64, -175)
  // =========================================================
  const hotel = new THREE.Group();
  hotel.position.set(64, 0, -175);

  const hotelTower = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(24, 24, 18)),
    trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.skyscraperMap,
        normalMap: textures.skyscraperNormal,
        emissiveMap: textures.skyscraperEmissive,
        emissive: 0xfef3c7,
        emissiveIntensity: 0.45,
        color: 0xfde68a,
        roughness: 0.35,
        metalness: 0.45,
      }),
    ),
  );
  hotelTower.position.set(0, 12, -2);
  hotelTower.castShadow = !isSoftwareGl;

  const hotelMarquee = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(12, 0.65, 5.5)), warmAmberMat);
  hotelMarquee.position.set(0, 4.2, 9.5);
  const hotelSignMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.hotelSignMap,
      emissiveMap: textures.hotelSignMap,
      emissive: 0xffffff,
      emissiveIntensity: 0.78,
    }),
  );
  const hotelSign = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(16, 2.4)), hotelSignMat);
  hotelSign.position.set(0, 6.6, 7.15);

  // Cafe Patio Parasols
  const parasolGeo = trackGeo(new THREE.ConeGeometry(1.4, 0.65, 10));
  const parasolPoleGeo = trackGeo(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 8));
  for (const cx of [-8, -4.5, 4.5, 8]) {
    const pole = new THREE.Mesh(parasolPoleGeo, darkSteelMat);
    pole.position.set(cx, 1.2, 10.5);
    const top = new THREE.Mesh(parasolGeo, cx < 0 ? crimsonMat : warmAmberMat);
    top.position.set(cx, 2.35, 10.5);
    hotel.add(pole, top);
  }
  hotel.add(hotelTower, hotelMarquee, hotelSign);
  group.add(hotel);
  addBoxCol(64, -177, 25, 19);

  // =========================================================
  // 5. ISBT BUS STATION & PARKING AREA (-64, -175)
  // =========================================================
  const busTerm = new THREE.Group();
  busTerm.position.set(-64, 0, -175);

  const busPad = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(36, 0.14, 24)),
    trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.forecourtMap,
        normalMap: textures.forecourtNormal,
        roughness: 0.65,
      }),
    ),
  );
  busPad.position.set(0, 0.07, 0);
  busPad.receiveShadow = !isSoftwareGl;

  const busShelterRoof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(28, 0.65, 10)), skyBlueMat);
  busShelterRoof.position.set(0, 4.8, -3);
  busShelterRoof.castShadow = !isSoftwareGl;

  const busSignMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.busSignMap,
      emissiveMap: textures.busSignMap,
      emissive: 0xffffff,
      emissiveIntensity: 0.7,
    }),
  );
  const busSign = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(16, 2.2)), busSignMat);
  busSign.position.set(0, 5.1, 2.1);

  // Realistic Multi-Part City Buses Parked at ISBT Bays (windows, seats, roof AC, wheels)
  const busTireMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85 }));
  const busRimMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xd1d5db, metalness: 0.8, roughness: 0.25 }));
  const busGlassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x0f172a,
      roughness: 0.08,
      metalness: 0.15,
      clearcoat: 0.85,
      transparent: true,
      opacity: 0.52,
    }),
  );
  const busRoofCreamMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.42, metalness: 0.12 }),
  );
  const busSeatMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e40af, roughness: 0.85 }));
  const busHeadMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xfef9c3 }));
  const busTailMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xef4444 }));

  const busLowerGeo = trackGeo(new THREE.BoxGeometry(8.8, 1.05, 2.42));
  const busRoofGeo = trackGeo(new THREE.BoxGeometry(8.55, 0.36, 2.34));
  const busGlassBandGeo = trackGeo(new THREE.BoxGeometry(8.5, 1.05, 2.36));
  const busStripeGeo = trackGeo(new THREE.BoxGeometry(8.84, 0.2, 2.45));
  const busAcGeo = trackGeo(new THREE.BoxGeometry(2.1, 0.24, 1.45));
  const busTireGeo = trackGeo(new THREE.CylinderGeometry(0.46, 0.46, 0.28, 16));
  busTireGeo.rotateX(Math.PI / 2);
  const busHubGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.24, 0.3, 12));
  busHubGeo.rotateX(Math.PI / 2);
  const busPillarGeo = trackGeo(new THREE.BoxGeometry(0.16, 1.1, 2.39));
  const busSeatGeo = trackGeo(new THREE.BoxGeometry(0.44, 0.65, 0.65));

  for (const bx of [-8.5, 0, 8.5]) {
    const parkedBus = new THREE.Group();
    const bodyMat = bx === 0 ? warmAmberMat : crimsonMat;

    const lower = new THREE.Mesh(busLowerGeo, bodyMat);
    lower.position.y = 0.98;
    lower.castShadow = !isSoftwareGl;

    const roof = new THREE.Mesh(busRoofGeo, busRoofCreamMat);
    roof.position.y = 2.66;
    roof.castShadow = !isSoftwareGl;

    const stripe = new THREE.Mesh(busStripeGeo, busRoofCreamMat);
    stripe.position.y = 1.42;

    const winBand = new THREE.Mesh(busGlassBandGeo, busGlassMat);
    winBand.position.y = 2.02;

    const rearBulk = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 1.2, 2.4)), bodyMat);
    rearBulk.position.set(-4.24, 2.02, 0);

    // Interior seat rows visible through tinted glass
    for (let sx = -3.1; sx <= 2.9; sx += 1.2) {
      for (const sz of [-0.62, 0.62]) {
        const seat = new THREE.Mesh(busSeatGeo, busSeatMat);
        seat.position.set(sx, 1.72, sz);
        parkedBus.add(seat);
      }
      const pillar = new THREE.Mesh(busPillarGeo, darkSteelMat);
      pillar.position.set(sx + 0.55, 2.02, 0);
      parkedBus.add(pillar);
    }

    // Twin Rooftop AC Pods + Destination Header
    for (const ax of [-1.7, 1.7]) {
      const ac = new THREE.Mesh(busAcGeo, concreteMat);
      ac.position.set(ax, 2.95, 0);
      parkedBus.add(ac);
    }
    const destBoard = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.08, 0.24, 1.5)),
      trackMat(new THREE.MeshBasicMaterial({ color: 0xf59e0b })),
    );
    destBoard.position.set(4.32, 2.52, 0);

    // Front Bumper, Grille, Headlights & Taillights
    const fBump = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.3, 2.46)), darkSteelMat);
    fBump.position.set(4.42, 0.52, 0);
    const rBump = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.3, 2.46)), darkSteelMat);
    rBump.position.set(-4.42, 0.52, 0);
    for (const lz of [-0.82, 0.82]) {
      const hl = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.1, 0.2, 0.32)), busHeadMat);
      hl.position.set(4.42, 0.92, lz);
      const tl = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.1, 0.28, 0.26)), busTailMat);
      tl.position.set(-4.42, 1.04, lz);
      parkedBus.add(hl, tl);
    }

    // 4 Bus Wheels + Hubs
    for (const wx of [-2.75, 2.75]) {
      for (const wz of [-1.14, 1.14]) {
        const tire = new THREE.Mesh(busTireGeo, busTireMat);
        tire.position.set(wx, 0.46, wz);
        const hub = new THREE.Mesh(busHubGeo, busRimMat);
        hub.position.set(wx, 0.46, wz);
        parkedBus.add(tire, hub);
      }
    }

    parkedBus.add(lower, roof, stripe, winBand, rearBulk, destBoard, fBump, rBump);
    parkedBus.position.set(bx, 0.14, -3);
    parkedBus.rotation.y = Math.PI / 2;
    busTerm.add(parkedBus);
    addBoxCol(-64 + bx, -178, 2.8, 9.0);
  }
  busTerm.add(busPad, busShelterRoof, busSign);
  group.add(busTerm);

  // =========================================================
  // 6. SHIVALIK DRIVE-THROUGH TUNNEL (x = 0, z = 272..318)
  // =========================================================
  const tunnelGroup = new THREE.Group();
  tunnelGroup.position.set(0, 0, 295);

  const tunnelHillMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.countryGrassMap,
      roughness: 0.94,
    }),
  );
  const tunnelWallMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.brickWallMap,
      normalMap: textures.brickWallNormal,
      color: 0x64748b,
      roughness: 0.85,
    }),
  );
  // Left & right tunnel walls leaving x in [-8.2, +8.2] wide open for driving through!
  const tunSideGeo = trackGeo(new THREE.BoxGeometry(24, 11, 46));
  const tunL = new THREE.Mesh(tunSideGeo, tunnelHillMat);
  tunL.position.set(-20.2, 5.5, 0);
  const tunR = new THREE.Mesh(tunSideGeo, tunnelHillMat);
  tunR.position.set(20.2, 5.5, 0);
  const tunRoof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(64, 5.5, 46)), tunnelHillMat);
  tunRoof.position.set(0, 9.2, 0);

  // Concrete inner liner walls + warm ceiling light strips
  const linerGeo = trackGeo(new THREE.BoxGeometry(0.6, 6.6, 46.2));
  const linerL = new THREE.Mesh(linerGeo, tunnelWallMat);
  linerL.position.set(-8.3, 3.3, 0);
  const linerR = new THREE.Mesh(linerGeo, tunnelWallMat);
  linerR.position.set(8.3, 3.3, 0);

  const tunnelSignMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.tunnelSignMap,
      emissiveMap: textures.tunnelSignMap,
      emissive: 0xffffff,
      emissiveIntensity: 0.85,
    }),
  );
  const tunSignN = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(12, 1.8)), tunnelSignMat);
  tunSignN.position.set(0, 7.3, -23.15);
  tunSignN.rotation.y = Math.PI;
  const tunSignS = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(12, 1.8)), tunnelSignMat);
  tunSignS.position.set(0, 7.3, 23.15);

  const tunLightMat = trackMat(
    new THREE.MeshBasicMaterial({ color: 0xfef08a }),
  );
  for (let lz = -18; lz <= 18; lz += 9) {
    const strip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.5, 0.14, 1.2)), tunLightMat);
    strip.position.set(0, 6.4, lz);
    tunnelGroup.add(strip);
  }
  tunnelGroup.add(tunL, tunR, tunRoof, linerL, linerR, tunSignN, tunSignS);
  group.add(tunnelGroup);
  addBoxCol(-20.2, 295, 24.4, 46.4);
  addBoxCol(20.2, 295, 24.4, 46.4);

  // =========================================================
  // 6B. ARAVALLI WEST DRIVE-THROUGH TUNNEL (x = -460, z = 0)
  // =========================================================
  const westTunnel = new THREE.Group();
  westTunnel.position.set(-460, 0, 0);

  // North & South hill walls leaving z in [-10.2, +10.2] wide open for Main Expressway!
  const wTunSideGeo = trackGeo(new THREE.BoxGeometry(46, 11, 20));
  const wTunN = new THREE.Mesh(wTunSideGeo, tunnelHillMat);
  wTunN.position.set(0, 5.5, -20.2);
  const wTunS = new THREE.Mesh(wTunSideGeo, tunnelHillMat);
  wTunS.position.set(0, 5.5, 20.2);
  const wTunRoof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(46, 5.5, 60.4)), tunnelHillMat);
  wTunRoof.position.set(0, 9.2, 0);

  const wLinerGeo = trackGeo(new THREE.BoxGeometry(46.2, 6.6, 0.6));
  const wLinerN = new THREE.Mesh(wLinerGeo, tunnelWallMat);
  wLinerN.position.set(0, 3.3, -10.3);
  const wLinerS = new THREE.Mesh(wLinerGeo, tunnelWallMat);
  wLinerS.position.set(0, 3.3, 10.3);

  const wTunSignW = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(14, 1.9)), tunnelSignMat);
  wTunSignW.position.set(-23.15, 7.3, 0);
  wTunSignW.rotation.y = -Math.PI / 2;
  const wTunSignE = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(14, 1.9)), tunnelSignMat);
  wTunSignE.position.set(23.15, 7.3, 0);
  wTunSignE.rotation.y = Math.PI / 2;

  for (let lx = -18; lx <= 18; lx += 9) {
    const strip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.2, 0.14, 4.2)), tunLightMat);
    strip.position.set(lx, 6.4, 0);
    westTunnel.add(strip);
  }
  westTunnel.add(wTunN, wTunS, wTunRoof, wLinerN, wLinerS, wTunSignW, wTunSignE);
  group.add(westTunnel);
  addBoxCol(-460, -20.2, 46.4, 20.2);
  addBoxCol(-460, 20.2, 46.4, 20.2);

  // =========================================================
  // 7. RAILWAY CROSSING + ANIMATED INDIAN EXPRESS TRAIN (x = -295)
  // =========================================================
  const RAIL_X = -295;
  const ballast = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(6.8, 0.08, 1500)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x44403c, roughness: 0.95 })),
  );
  ballast.position.set(RAIL_X, 0.03, 0);
  group.add(ballast);

  const railMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xd4d4d8, metalness: 0.88, roughness: 0.25 }),
  );
  const railGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.16, 1500));
  const railL = new THREE.Mesh(railGeo, railMat);
  railL.position.set(RAIL_X - 1.1, 0.14, 0);
  const railR = new THREE.Mesh(railGeo, railMat);
  railR.position.set(RAIL_X + 1.1, 0.14, 0);
  group.add(railL, railR);

  // Instanced Wooden Railway Sleepers
  const sleeperGeo = trackGeo(new THREE.BoxGeometry(3.2, 0.1, 0.34));
  const sleeperMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.9 }));
  const sleeperCount = 500;
  const sleeperInst = new THREE.InstancedMesh(sleeperGeo, sleeperMat, sleeperCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < sleeperCount; i++) {
    dummy.position.set(RAIL_X, 0.08, -748 + i * 3);
    dummy.updateMatrix();
    sleeperInst.setMatrixAt(i, dummy.matrix);
  }
  sleeperInst.instanceMatrix.needsUpdate = true;
  sleeperInst.computeBoundingSphere();
  group.add(sleeperInst);

  // Crossing Signal Posts, Flashing Warning Lamps & Motorized Yellow/Black Boom Gates
  const railFlashMat = trackMat(
    new THREE.MeshBasicMaterial({ color: 0xef4444 }),
  );
  const poleGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.14, 3.8, 10));
  const lampGeo = trackGeo(new THREE.SphereGeometry(0.24, 10, 10));
  const gateBaseGeo = trackGeo(new THREE.BoxGeometry(0.55, 1.3, 0.55));
  const gateYellowMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35 }));
  const gateBlackMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.45 }));

  const boomPivots: { pivot: THREE.Group; dirZ: number }[] = [];
  for (const [rx, rz, dirZ] of [
    [RAIL_X - 5.2, -11.4, 1],
    [RAIL_X + 5.2, 11.4, -1],
  ] as [number, number, number][]) {
    const p = new THREE.Mesh(poleGeo, darkSteelMat);
    p.position.set(rx, 1.9, rz);
    const l = new THREE.Mesh(lampGeo, railFlashMat);
    l.position.set(rx, 3.9, rz);

    // Motorized Barrier Pedestal + Segmented Yellow/Black Boom Arm
    const base = new THREE.Mesh(gateBaseGeo, gateYellowMat);
    base.position.set(rx, 0.65, rz + dirZ * 0.65);

    const boomPivot = new THREE.Group();
    boomPivot.position.set(rx, 1.12, rz + dirZ * 0.65);
    for (let s = 0; s < 9; s++) {
      const seg = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.055, 0.06, 1.05, 8)),
        s % 2 === 0 ? gateYellowMat : gateBlackMat,
      );
      seg.rotation.x = Math.PI / 2;
      seg.position.set(0, 0, dirZ * (0.65 + s * 1.08));
      boomPivot.add(seg);
    }
    const counterWeight = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.26, 0.28, 0.9)), crimsonMat);
    counterWeight.position.set(0, 0, -dirZ * 0.6);
    boomPivot.add(counterWeight);

    boomPivots.push({ pivot: boomPivot, dirZ });
    group.add(p, l, base, boomPivot);
    addBoxCol(rx, rz, 0.8, 0.8);
  }

  // Animated 4-Coach Indian Railways WAP-7 + LHB Superfast Express Train
  const trainGroup = new THREE.Group();
  const trainWheels: THREE.Mesh[] = [];
  const locoMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xdc2626,
      metalness: 0.42,
      roughness: 0.26,
      clearcoat: 0.72,
    }),
  );
  const locoCreamMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35, metalness: 0.2 }),
  );
  const locoGlassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x0f172a,
      roughness: 0.08,
      metalness: 0.35,
      clearcoat: 0.9,
    }),
  );
  const trainWheelGeo = trackGeo(new THREE.CylinderGeometry(0.44, 0.44, 0.16, 16));
  trainWheelGeo.rotateZ(Math.PI / 2);
  const bogieFrameGeo = trackGeo(new THREE.BoxGeometry(2.65, 0.38, 4.4));
  const trainWheelMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.82, roughness: 0.3 }),
  );
  const trainAxleMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.45 }),
  );

  const addRailBogie = (zCenter: number, axles: number) => {
    const bogie = new THREE.Mesh(bogieFrameGeo, trainAxleMat);
    bogie.position.set(0, 0.56, zCenter);
    trainGroup.add(bogie);
    const span = axles === 3 ? [-1.5, 0, 1.5] : [-1.25, 1.25];
    for (const az of span) {
      for (const ax of [-1.06, 1.06]) {
        const w = new THREE.Mesh(trainWheelGeo, trainWheelMat);
        w.position.set(ax, 0.44, zCenter + az);
        trainGroup.add(w);
        trainWheels.push(w);
      }
    }
  };

  // --- WAP-7 Electric Locomotive (z around 0) ---
  const locoBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.16, 2.7, 11.4)), locoCreamMat);
  locoBody.position.set(0, 2.28, 0);
  locoBody.castShadow = !isSoftwareGl;

  const locoRedBand = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.2, 0.95, 13.8)), locoMat);
  locoRedBand.position.set(0, 1.55, 0);

  const locoNoseGeo = trackGeo(new THREE.BoxGeometry(3.1, 2.2, 1.45));
  for (const endDir of [-1, 1]) {
    const cab = new THREE.Mesh(locoNoseGeo, locoCreamMat);
    cab.position.set(0, 2.1, endDir * 6.25);
    cab.rotation.x = endDir * 0.14;
    const win = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.55, 0.72, 0.12)), locoGlassMat);
    win.position.set(0, 2.58, endDir * 6.9);
    win.rotation.x = endDir * 0.14;
    const cowcatcher = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.05, 0.42, 0.7)), trainAxleMat);
    cowcatcher.position.set(0, 0.55, endDir * 7.05);
    const bufferBeam = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.18, 0.28, 0.25)), locoMat);
    bufferBeam.position.set(0, 0.92, endDir * 7.12);
    trainGroup.add(cab, win, cowcatcher, bufferBeam);
  }

  // Loco Twin Headlights + Roof Pantographs + Dynamic Brake Resistors
  const locoHeadMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xfef9c3 }));
  for (const hx of [-0.62, 0.62]) {
    const hl = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.16, 0.16, 0.12, 12)), locoHeadMat);
    hl.rotation.x = Math.PI / 2;
    hl.position.set(hx, 1.68, 7.02);
    trainGroup.add(hl);
  }
  const topHeadlight = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.55, 0.28, 0.14)), locoHeadMat);
  topHeadlight.position.set(0, 3.35, 6.72);
  const locoRoofPod = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.2, 0.32, 7.5)), trainAxleMat);
  locoRoofPod.position.set(0, 3.74, 0);
  // Diamond Pantographs
  for (const pz of [-4.2, 4.2]) {
    const panArmL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.1, 0.85, 0.1)), locoMat);
    panArmL.position.set(0, 4.18, pz - 0.22);
    panArmL.rotation.x = 0.52;
    const panArmR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.1, 0.85, 0.1)), locoMat);
    panArmR.position.set(0, 4.18, pz + 0.22);
    panArmR.rotation.x = -0.52;
    const collector = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.7, 0.08, 0.18)), darkSteelMat);
    collector.position.set(0, 4.54, pz);
    trainGroup.add(panArmL, panArmR, collector);
  }
  trainGroup.add(locoBody, locoRedBand, topHeadlight, locoRoofPod);
  addRailBogie(-4.3, 3);
  addRailBogie(4.3, 3);

  // --- 3 Detailed LHB Express Passenger Coaches (using trainCoachSideMap) ---
  const coachShellMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.38, metalness: 0.35 }),
  );
  const coachRoofMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.45, metalness: 0.4 }),
  );
  const coachSideMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.trainCoachSideMap,
      roughness: 0.35,
      metalness: 0.22,
    }),
  );
  const coachGeo = trackGeo(new THREE.BoxGeometry(3.12, 2.9, 14.4));
  const coachRoofGeo = trackGeo(new THREE.CylinderGeometry(1.56, 1.56, 14.36, 14, 1, false, -Math.PI / 2, Math.PI));
  coachRoofGeo.rotateZ(Math.PI / 2);
  coachRoofGeo.rotateY(Math.PI / 2);
  const coachLiveryPlaneGeo = trackGeo(new THREE.PlaneGeometry(14.35, 2.86));
  const vestibuleGeo = trackGeo(new THREE.BoxGeometry(1.55, 2.4, 1.35));
  const underBoxGeo = trackGeo(new THREE.BoxGeometry(2.3, 0.52, 4.8));
  const roofAcGeo = trackGeo(new THREE.BoxGeometry(1.85, 0.28, 2.4));

  for (let c = 1; c <= 3; c++) {
    const cz = -c * 15.8;
    const coach = new THREE.Mesh(coachGeo, coachShellMat);
    coach.position.set(0, 2.26, cz);
    coach.castShadow = !isSoftwareGl;

    const cRoof = new THREE.Mesh(coachRoofGeo, coachRoofMat);
    cRoof.scale.set(1, 0.34, 1);
    cRoof.position.set(0, 3.7, cz);

    const sideE = new THREE.Mesh(coachLiveryPlaneGeo, coachSideMat);
    sideE.position.set(1.575, 2.26, cz);
    sideE.rotation.y = Math.PI / 2;
    const sideW = new THREE.Mesh(coachLiveryPlaneGeo, coachSideMat);
    sideW.position.set(-1.575, 2.26, cz);
    sideW.rotation.y = -Math.PI / 2;

    const underBox = new THREE.Mesh(underBoxGeo, trainAxleMat);
    underBox.position.set(0, 0.7, cz);

    const vestibule = new THREE.Mesh(vestibuleGeo, trainAxleMat);
    vestibule.position.set(0, 2.15, cz + 7.9);

    for (const az of [-3.8, 3.8]) {
      const acPod = new THREE.Mesh(roofAcGeo, concreteMat);
      acPod.position.set(0, 4.08, cz + az);
      trainGroup.add(acPod);
    }

    trainGroup.add(coach, cRoof, sideE, sideW, underBox, vestibule);
    addRailBogie(cz - 4.7, 2);
    addRailBogie(cz + 4.7, 2);
  }
  trainGroup.position.set(RAIL_X, 0.2, -320);
  group.add(trainGroup);

  // =========================================================
  // 7B. BHARAT JUNCTION RAILWAY STATION (x = -307, z = -34)
  // =========================================================
  const stationGroup = new THREE.Group();
  stationGroup.position.set(-306, 0, -34);

  const platformMesh = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(9.2, 0.72, 36)),
    concreteMat,
  );
  platformMesh.position.set(4.6, 0.36, 0);
  platformMesh.receiveShadow = !isSoftwareGl;

  const ticketHall = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(6.8, 4.8, 18)),
    trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.brickWallMap,
        normalMap: textures.brickWallNormal,
        color: 0xe2e8f0,
        roughness: 0.72,
      }),
    ),
  );
  ticketHall.position.set(-2.8, 2.4, 0);
  ticketHall.castShadow = !isSoftwareGl;

  const platformRoof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10.5, 0.36, 30)), skyBlueMat);
  platformRoof.position.set(4.4, 4.4, 0);
  platformRoof.castShadow = !isSoftwareGl;

  const stationPillarGeo = trackGeo(new THREE.CylinderGeometry(0.14, 0.16, 3.8, 8));
  for (const pz of [-11, 0, 11]) {
    const pil = new THREE.Mesh(stationPillarGeo, darkSteelMat);
    pil.position.set(6.8, 2.5, pz);
    stationGroup.add(pil);
  }

  const railSignMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.railwaySignMap,
      emissiveMap: textures.railwaySignMap,
      emissive: 0xffffff,
      emissiveIntensity: 0.55,
    }),
  );
  const railBoardE = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(12, 1.9)), railSignMat);
  railBoardE.position.set(9.72, 4.4, 0);
  railBoardE.rotation.y = Math.PI / 2;
  const railBoardS = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(10, 1.8)), railSignMat);
  railBoardS.position.set(3.2, 4.4, 15.1);
  stationGroup.add(platformMesh, ticketHall, platformRoof, railBoardE, railBoardS);
  group.add(stationGroup);
  addBoxCol(-308.8, -34, 7.4, 18.6);
  addBoxCol(-301.4, -34, 9.6, 36.4, 0, 1.1);

  // =========================================================
  // 7C. BHARAT SUPERBIKE SHOWROOM (x = 24, z = -26)
  // =========================================================
  const showroomGroup = new THREE.Group();
  showroomGroup.position.set(24, 0, -26);

  const showPad = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(20, 0.14, 18)),
    trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.forecourtMap,
        normalMap: textures.forecourtNormal,
        color: 0xe2e8f0,
        roughness: 0.45,
      }),
    ),
  );
  showPad.position.set(0, 0.07, 1.5);
  showPad.receiveShadow = !isSoftwareGl;

  const showClearGlassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xbae6fd,
      roughness: 0.08,
      metalness: 0.2,
      clearcoat: 0.9,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
      envMapIntensity: 1.5,
    }),
  );
  const showGlassFront = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(16, 6.4, 10)),
    showClearGlassMat,
  );
  showGlassFront.position.set(0, 3.2, -1.6);

  // Showroom Interior Back Feature Wall, Lit Floor Tiles & Mullions
  const showBackWall = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(15.2, 6.1, 0.45)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45, metalness: 0.35 })),
  );
  showBackWall.position.set(0, 3.1, -6.2);
  const showFloorTile = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(15.6, 0.08, 9.6)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.2, metalness: 0.15 })),
  );
  showFloorTile.position.set(0, 0.16, -1.6);
  const showMullionGeo = trackGeo(new THREE.BoxGeometry(0.18, 6.4, 0.18));
  for (const sx of [-7.9, -2.8, 2.8, 7.9]) {
    const m = new THREE.Mesh(showMullionGeo, darkSteelMat);
    m.position.set(sx, 3.2, 3.38);
    showroomGroup.add(m);
  }

  const showCanopy = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(17.6, 0.55, 13.5)),
    darkSteelMat,
  );
  showCanopy.position.set(0, 6.65, -0.3);
  showCanopy.castShadow = !isSoftwareGl;

  const showTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xf97316,
      emissiveIntensity: 0.9,
      roughness: 0.25,
    }),
  );
  const showTrim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(17.8, 0.22, 13.7)), showTrimMat);
  showTrim.position.set(0, 6.98, -0.3);

  const showSignMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.showroomSignMap,
      emissiveMap: textures.showroomSignMap,
      emissive: 0xffffff,
      emissiveIntensity: 0.85,
    }),
  );
  const showSign = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(14.5, 2.2)), showSignMat);
  showSign.position.set(0, 5.2, 6.55);

  // Two outdoor display plinths flanking entrance
  const plinthGeo = trackGeo(new THREE.CylinderGeometry(1.5, 1.7, 0.35, 16));
  const plinthL = new THREE.Mesh(plinthGeo, darkSteelMat);
  plinthL.position.set(-5.8, 0.3, 6.2);
  const plinthR = new THREE.Mesh(plinthGeo, darkSteelMat);
  plinthR.position.set(5.8, 0.3, 6.2);

  // Procedural 3D Superbikes Displayed Inside Showroom & On Outdoor Plinths
  const dispTireGeo = trackGeo(new THREE.TorusGeometry(0.28, 0.085, 8, 16));
  const dispRimGeo = trackGeo(new THREE.CylinderGeometry(0.19, 0.19, 0.07, 10));
  dispRimGeo.rotateX(Math.PI / 2);
  const buildDisplayBike = (paintHex: number, px: number, py: number, pz: number, rotY: number) => {
    const bk = new THREE.Group();
    const paintMat = trackMat(
      new THREE.MeshPhysicalMaterial({ color: paintHex, metalness: 0.35, roughness: 0.2, clearcoat: 0.85 }),
    );
    for (const wx of [-0.72, 0.72]) {
      const tire = new THREE.Mesh(dispTireGeo, busTireMat);
      tire.position.set(wx, 0.36, 0);
      const rim = new THREE.Mesh(dispRimGeo, busRimMat);
      rim.position.set(wx, 0.36, 0);
      bk.add(tire, rim);
    }
    const engine = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.55, 0.42, 0.32)), darkSteelMat);
    engine.position.set(0, 0.48, 0);
    const tank = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.62, 0.28, 0.38)), paintMat);
    tank.position.set(0.14, 0.84, 0);
    tank.rotation.z = -0.15;
    const cowl = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.56, 0.42, 0.42)), paintMat);
    cowl.position.set(0.56, 0.76, 0);
    cowl.rotation.z = -0.35;
    const tail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.68, 0.18, 0.28)), paintMat);
    tail.position.set(-0.52, 0.82, 0);
    tail.rotation.z = 0.22;
    const fork = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.04, 0.04, 0.75, 8)), busRimMat);
    fork.position.set(0.56, 0.68, 0);
    fork.rotation.z = 0.36;
    const bar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.025, 0.025, 0.62, 8)), darkSteelMat);
    bar.rotation.x = Math.PI / 2;
    bar.position.set(0.4, 1.0, 0);
    const pipe = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.045, 0.055, 0.78, 8)), busRimMat);
    pipe.rotation.z = Math.PI / 2 - 0.14;
    pipe.position.set(-0.42, 0.42, 0.2);
    bk.add(engine, tank, cowl, tail, fork, bar, pipe);
    bk.position.set(px, py, pz);
    bk.rotation.y = rotY;
    showroomGroup.add(bk);
  };
  buildDisplayBike(0xef4444, -5.8, 0.48, 6.2, 0.45);
  buildDisplayBike(0x2563eb, 5.8, 0.48, 6.2, -0.45);
  buildDisplayBike(0xf97316, -3.5, 0.2, -1.5, 0.55);
  buildDisplayBike(0x10b981, 3.5, 0.2, -1.5, -0.55);

  showroomGroup.add(
    showPad,
    showGlassFront,
    showBackWall,
    showFloorTile,
    showCanopy,
    showTrim,
    showSign,
    plinthL,
    plinthR,
  );
  group.add(showroomGroup);
  addBoxCol(24, -27.6, 16.4, 10.6);

  // =========================================================
  // 8. VILLAGES & COUNTRYSIDE FIELDS OUTSIDE THE CITY
  // =========================================================
  const fieldMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.countryGrassMap,
      roughness: 0.94,
    }),
  );
  const fieldGeo = trackGeo(new THREE.PlaneGeometry(340, 620));
  fieldGeo.rotateX(-Math.PI / 2);
  for (const [fx, fz, rot] of [
    [-550, 0, 0],
    [550, 0, 0],
    [0, -550, Math.PI / 2],
    [0, 550, Math.PI / 2],
  ] as [number, number, number][]) {
    const field = new THREE.Mesh(fieldGeo, fieldMat);
    field.position.set(fx, -0.015, fz);
    field.rotation.y = rot;
    field.receiveShadow = !isSoftwareGl;
    group.add(field);
  }

  // Indian Rural Village Huts & Haystacks
  const mudWallMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xe7d3b4, roughness: 0.92 }),
  );
  const thatchRoofMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.9 }),
  );
  const hayMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xca8a04, roughness: 0.95 }),
  );

  const hutWallGeo = trackGeo(new THREE.BoxGeometry(6.8, 3.2, 5.4));
  const hutRoofGeo = trackGeo(new THREE.ConeGeometry(5.3, 2.6, 4));
  hutRoofGeo.rotateY(Math.PI / 4);
  const hayGeo = trackGeo(new THREE.CylinderGeometry(1.4, 1.8, 2.2, 10));

  const villageCenters: [number, number][] = [
    [-395, 65],
    [395, -65],
    [85, -395],
    [-85, 395],
    [-485, -210],
    [485, 210],
  ];
  for (const [vx, vz] of villageCenters) {
    for (const [ox, oz] of [
      [-10, -8],
      [8, -6],
      [-6, 10],
      [11, 9],
    ]) {
      const hx = vx + ox;
      const hz = vz + oz;
      const wall = new THREE.Mesh(hutWallGeo, mudWallMat);
      wall.position.set(hx, 1.6, hz);
      wall.castShadow = !isSoftwareGl;
      const roof = new THREE.Mesh(hutRoofGeo, thatchRoofMat);
      roof.position.set(hx, 4.4, hz);
      roof.castShadow = !isSoftwareGl;
      group.add(wall, roof);
      addBoxCol(hx, hz, 7.2, 5.8);
    }
    // Stone Village Well & Wooden Farm Cart for authentic Indian countryside
    const wellWall = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(1.15, 1.25, 1.1, 14, 1, true)),
      concreteMat,
    );
    wellWall.position.set(vx + 2.5, 0.55, vz + 4.5);
    const wellPostGeo = trackGeo(new THREE.CylinderGeometry(0.08, 0.08, 2.2, 6));
    const postL = new THREE.Mesh(wellPostGeo, thatchRoofMat);
    postL.position.set(vx + 1.5, 1.4, vz + 4.5);
    const postR = new THREE.Mesh(wellPostGeo, thatchRoofMat);
    postR.position.set(vx + 3.5, 1.4, vz + 4.5);
    const wellBeam = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(2.2, 0.12, 0.12)),
      thatchRoofMat,
    );
    wellBeam.position.set(vx + 2.5, 2.45, vz + 4.5);
    group.add(wellWall, postL, postR, wellBeam);
    addBoxCol(vx + 2.5, vz + 4.5, 2.6, 2.6);

    const hay = new THREE.Mesh(hayGeo, hayMat);
    hay.position.set(vx, 1.1, vz);
    group.add(hay);
    addBoxCol(vx, vz, 3.6, 3.6);
  }

  // =========================================================
  // 8B. PARK BENCHES, DHABA CHARPAIS & ROADSIDE SHOPKEEPER STALLS
  // =========================================================
  const woodBenchMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.78 }));
  const charpaiRopeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.9 }));
  const stallAwningRedMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.65 }));
  const stallAwningBlueMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.65 }));
  const stallCounterMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.shutterMap,
      roughness: 0.55,
      metalness: 0.35,
    }),
  );
  const kettleMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.88, roughness: 0.22 }),
  );

  // Park & Station Benches (seat surface at y = groundY + 0.44)
  const benchSeatGeo = trackGeo(new THREE.BoxGeometry(2.1, 0.08, 0.56));
  const benchBackGeo = trackGeo(new THREE.BoxGeometry(2.1, 0.44, 0.07));
  const benchLegGeo = trackGeo(new THREE.BoxGeometry(0.1, 0.44, 0.52));

  const spawnBench = (bx: number, by: number, bz: number, yaw: number) => {
    const bg = new THREE.Group();
    bg.position.set(bx, by, bz);
    bg.rotation.y = yaw;
    const seat = new THREE.Mesh(benchSeatGeo, woodBenchMat);
    seat.position.y = 0.42;
    seat.castShadow = !isSoftwareGl;
    const back = new THREE.Mesh(benchBackGeo, woodBenchMat);
    back.position.set(0, 0.68, -0.24);
    back.rotation.x = -0.14;
    const legL = new THREE.Mesh(benchLegGeo, darkSteelMat);
    legL.position.set(-0.85, 0.22, 0);
    const legR = new THREE.Mesh(benchLegGeo, darkSteelMat);
    legR.position.set(0.85, 0.22, 0);
    bg.add(seat, back, legL, legR);
    group.add(bg);
    addBoxCol(bx, bz, Math.abs(Math.cos(yaw)) > 0.5 ? 2.1 : 0.7, Math.abs(Math.cos(yaw)) > 0.5 ? 0.7 : 2.1);
  };

  // Central Park benches + Hospital bench + Station Platform 1 benches
  spawnBench(-70, 0.025, 57.5, 0);
  spawnBench(-58, 0.025, 57.5, 0);
  spawnBench(-170.5, 0.0, 50.8, Math.PI);
  spawnBench(-300.2, 0.72, -23.5, Math.PI / 2);
  spawnBench(-300.2, 0.72, -43.5, Math.PI / 2);

  // Highway Dhaba Outdoor Woven Charpais & Tea Table (46, 20.5)
  const charpaiFrameGeo = trackGeo(new THREE.BoxGeometry(1.9, 0.1, 0.92));
  const charpaiMatGeo = trackGeo(new THREE.BoxGeometry(1.74, 0.06, 0.8));
  const charpaiLegGeo = trackGeo(new THREE.CylinderGeometry(0.04, 0.035, 0.42, 6));
  const spawnCharpai = (cx: number, cz: number, yaw: number) => {
    const cg = new THREE.Group();
    cg.position.set(cx, 0, cz);
    cg.rotation.y = yaw;
    const frame = new THREE.Mesh(charpaiFrameGeo, woodBenchMat);
    frame.position.y = 0.42;
    const weave = new THREE.Mesh(charpaiMatGeo, charpaiRopeMat);
    weave.position.y = 0.45;
    for (const [lx, lz] of [
      [-0.86, -0.38],
      [0.86, -0.38],
      [-0.86, 0.38],
      [0.86, 0.38],
    ]) {
      const leg = new THREE.Mesh(charpaiLegGeo, woodBenchMat);
      leg.position.set(lx, 0.21, lz);
      cg.add(leg);
    }
    cg.add(frame, weave);
    group.add(cg);
    addBoxCol(cx, cz, 2.0, 1.0);
  };
  spawnCharpai(43.2, 18.8, 0);
  spawnCharpai(49.2, 18.8, 0);

  // Wooden Tea Table & Steel Kettles between Dhaba Charpais
  const teaTable = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.1, 0.56, 0.72)), woodBenchMat);
  teaTable.position.set(46.2, 0.28, 18.8);
  const kettle = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.14, 0.24, 10)), kettleMat);
  kettle.position.set(46.2, 0.68, 18.8);
  group.add(teaTable, kettle);

  // Roadside Shopkeeper Kiosks (Chai Stall, Market Fruit/Helmet Stall, Spare Parts Counter)
  const spawnRoadsideStall = (
    sx: number,
    sy: number,
    sz: number,
    yaw: number,
    awningMat: THREE.Material,
    hasTeaSign: boolean,
  ) => {
    const sg = new THREE.Group();
    sg.position.set(sx, sy, sz);
    sg.rotation.y = yaw;
    const counter = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.2, 1.02, 1.15)), stallCounterMat);
    counter.position.set(0, 0.51, 0.35);
    counter.castShadow = !isSoftwareGl;
    const backWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.3, 2.65, 0.28)), stallCounterMat);
    backWall.position.set(0, 1.32, -0.95);
    const roofAwning = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.5, 0.16, 2.15)), awningMat);
    roofAwning.position.set(0, 2.55, 0.05);
    roofAwning.rotation.x = 0.18;
    const postGeo = trackGeo(new THREE.CylinderGeometry(0.05, 0.05, 2.45, 6));
    const pL = new THREE.Mesh(postGeo, darkSteelMat);
    pL.position.set(-1.55, 1.22, 0.85);
    const pR = new THREE.Mesh(postGeo, darkSteelMat);
    pR.position.set(1.55, 1.22, 0.85);
    sg.add(counter, backWall, roofAwning, pL, pR);

    if (hasTeaSign) {
      const signBoard = new THREE.Mesh(
        trackGeo(new THREE.PlaneGeometry(2.9, 0.72)),
        trackMat(
          new THREE.MeshStandardMaterial({
            map: textures.teaStallSignMap,
            roughness: 0.35,
          }),
        ),
      );
      signBoard.position.set(0, 2.28, 1.14);
      const urn = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.16, 0.18, 0.42, 12)), kettleMat);
      urn.position.set(-0.9, 1.23, 0.35);
      sg.add(signBoard, urn);
    } else {
      // Display crates on market stall counter
      const crateMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.75 }));
      for (const cx of [-0.95, 0, 0.95]) {
        const crate = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.62, 0.26, 0.52)), crateMat);
        crate.position.set(cx, 1.15, 0.42);
        sg.add(crate);
      }
    }
    group.add(sg);
    addBoxCol(sx, sz, 3.4, 2.2, sy, sy + 4);
  };

  // Market West Helmet & Fruit Stall (-48, -19.2), East Market Parts Kiosk (50, -19.2), Dhaba Tea Stall (40.2, 17.5), Station Platform Kiosk (-303.6, -28.5)
  spawnRoadsideStall(-48, 0.09, -19.2, 0, stallAwningRedMat, false);
  spawnRoadsideStall(50, 0.09, -19.2, 0, stallAwningBlueMat, false);
  spawnRoadsideStall(40.2, 0, 17.5, Math.PI, stallAwningRedMat, true);
  spawnRoadsideStall(-303.8, 0.72, -28.5, Math.PI / 2, stallAwningBlueMat, true);

  // =========================================================
  // 9. CITY LIFE: ARTICULATED REALISTIC PEDESTRIANS, SITTING NPCs & SHOPKEEPERS
  // =========================================================
  interface ArticulatedPersonRig {
    root: THREE.Group;
    hips: THREE.Group;
    torso: THREE.Group;
    head: THREE.Group;
    leftShoulder: THREE.Group;
    leftElbow: THREE.Group;
    rightShoulder: THREE.Group;
    rightElbow: THREE.Group;
    leftHip: THREE.Group;
    leftKnee: THREE.Group;
    rightHip: THREE.Group;
    rightKnee: THREE.Group;
  }

  interface WalkerAgent {
    rig: ArticulatedPersonRig;
    ax: number;
    az: number;
    bx: number;
    bz: number;
    groundY: number;
    speed: number;
    t: number;
    dir: 1 | -1;
    phase: number;
    yaw: number;
    reactTimer: number;
    sideOffset: number;
    headYaw: number;
  }

  interface IdlePersonAgent {
    rig: ArticulatedPersonRig;
    mode: 'talk' | 'wait' | 'sit' | 'shopkeeper';
    baseX: number;
    baseY: number;
    baseZ: number;
    baseYaw: number;
    phase: number;
    headYaw: number;
    waveReact: number;
  }

  const pedWalkers: WalkerAgent[] = [];
  const idlePeople: IdlePersonAgent[] = [];

  const pedDarkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.75 }));
  const pedWhiteMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 }));
  const pedMouthMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.7 }));
  const pedChromeMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xd4d4d8, metalness: 0.85, roughness: 0.25 }),
  );
  const pedShoeSoleMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.7 }));

  // Shared pedestrian limb/head geometries
  const shadowDiscGeo = trackGeo(new THREE.CircleGeometry(0.27, 14));
  shadowDiscGeo.rotateX(-Math.PI / 2);
  const shadowDiscMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    }),
  );
  const pelvisGeo = trackGeo(new THREE.CapsuleGeometry(0.105, 0.08, 4, 10));
  const kurtaHemGeo = trackGeo(new THREE.CylinderGeometry(0.135, 0.165, 0.28, 12));
  const beltGeo = trackGeo(new THREE.CylinderGeometry(0.128, 0.128, 0.036, 12));
  const buckleGeo = trackGeo(new THREE.BoxGeometry(0.042, 0.04, 0.02));
  const chestGeo = trackGeo(new THREE.CylinderGeometry(0.156, 0.124, 0.45, 12));
  const apronGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.56, 0.04));
  const shoulderCapGeo = trackGeo(new THREE.CapsuleGeometry(0.068, 0.21, 4, 8));
  const collarGeo = trackGeo(new THREE.CylinderGeometry(0.056, 0.068, 0.05, 10));
  const neckGeo = trackGeo(new THREE.CylinderGeometry(0.042, 0.047, 0.085, 8));
  const craniumGeo = trackGeo(new THREE.SphereGeometry(0.1, 14, 12));
  const earGeo = trackGeo(new THREE.SphereGeometry(0.02, 6, 6));
  const noseGeo = trackGeo(new THREE.ConeGeometry(0.015, 0.034, 6));
  const eyeScleraGeo = trackGeo(new THREE.SphereGeometry(0.013, 6, 6));
  const eyePupilGeo = trackGeo(new THREE.SphereGeometry(0.008, 6, 6));
  const mouthGeo = trackGeo(new THREE.BoxGeometry(0.036, 0.008, 0.01));
  const browGeo = trackGeo(new THREE.BoxGeometry(0.026, 0.007, 0.011));
  const hairCapGeo = trackGeo(
    new THREE.SphereGeometry(0.105, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56),
  );
  const hairBunGeo = trackGeo(new THREE.SphereGeometry(0.054, 10, 8));
  const turbanGeo = trackGeo(new THREE.CylinderGeometry(0.122, 0.114, 0.11, 14));
  const capBrimGeo = trackGeo(
    new THREE.CylinderGeometry(0.095, 0.095, 0.016, 10, 1, false, -0.85, 1.7),
  );
  const upperArmGeo = trackGeo(new THREE.CapsuleGeometry(0.042, 0.19, 4, 8));
  const forearmGeo = trackGeo(new THREE.CapsuleGeometry(0.034, 0.18, 4, 8));
  const handGeo = trackGeo(new THREE.SphereGeometry(0.036, 8, 8));
  const thighGeo = trackGeo(new THREE.CapsuleGeometry(0.064, 0.28, 4, 8));
  const shinGeo = trackGeo(new THREE.CapsuleGeometry(0.05, 0.28, 4, 8));
  const shoeBodyGeo = trackGeo(new THREE.BoxGeometry(0.095, 0.062, 0.21));
  const shoeSoleGeo = trackGeo(new THREE.BoxGeometry(0.098, 0.018, 0.215));
  const watchGeo = trackGeo(new THREE.BoxGeometry(0.045, 0.028, 0.045));

  interface PersonLook {
    skin: number;
    shirt: number;
    collar: number;
    pants: number;
    shoe: number;
    hair: number;
    capColor?: number;
    turbanColor?: number;
    dupattaColor?: number;
    hasBeard?: boolean;
    hasBackpack?: boolean;
    hasKurta?: boolean;
    hasHairBun?: boolean;
    hasApron?: boolean;
    scale: number;
  }

  const spawnArticulatedHuman = (look: PersonLook): ArticulatedPersonRig => {
    const root = new THREE.Group();
    root.scale.setScalar(look.scale);

    const skinMat = trackMat(
      new THREE.MeshStandardMaterial({ color: look.skin, roughness: 0.56, metalness: 0.02 }),
    );
    const shirtMat = trackMat(
      new THREE.MeshStandardMaterial({ color: look.shirt, roughness: 0.78 }),
    );
    const collarMat = trackMat(
      new THREE.MeshStandardMaterial({ color: look.collar, roughness: 0.68 }),
    );
    const pantsMat = trackMat(
      new THREE.MeshStandardMaterial({ color: look.pants, roughness: 0.84 }),
    );
    const shoeMat = trackMat(
      new THREE.MeshStandardMaterial({ color: look.shoe, roughness: 0.65 }),
    );
    const hairMat = trackMat(
      new THREE.MeshStandardMaterial({ color: look.hair, roughness: 0.86 }),
    );

    const footShadow = new THREE.Mesh(shadowDiscGeo, shadowDiscMat);
    footShadow.position.y = 0.005;
    root.add(footShadow);

    const hips = new THREE.Group();
    hips.position.y = 0.88;
    root.add(hips);

    const pelvis = new THREE.Mesh(pelvisGeo, pantsMat);
    pelvis.rotation.z = Math.PI / 2;
    pelvis.scale.set(1, 0.82, 0.72);
    pelvis.castShadow = !isSoftwareGl;
    hips.add(pelvis);

    if (look.hasKurta) {
      const kurtaHem = new THREE.Mesh(kurtaHemGeo, shirtMat);
      kurtaHem.scale.set(1.02, 1, 0.74);
      kurtaHem.position.y = -0.05;
      hips.add(kurtaHem);
    } else {
      const belt = new THREE.Mesh(beltGeo, pedDarkMat);
      belt.scale.set(1, 1, 0.7);
      belt.position.y = 0.045;
      const buckle = new THREE.Mesh(buckleGeo, pedChromeMat);
      buckle.position.set(0, 0.045, 0.092);
      hips.add(belt, buckle);
    }

    const torso = new THREE.Group();
    torso.position.y = 0.04;
    hips.add(torso);

    const chest = new THREE.Mesh(chestGeo, shirtMat);
    chest.scale.set(1, 1, 0.68);
    chest.position.y = 0.235;
    chest.castShadow = !isSoftwareGl;
    torso.add(chest);

    if (look.hasApron) {
      const apron = new THREE.Mesh(apronGeo, pedWhiteMat);
      apron.position.set(0, 0.14, 0.105);
      torso.add(apron);
    }

    if (look.dupattaColor !== undefined) {
      const dupMat = trackMat(
        new THREE.MeshStandardMaterial({ color: look.dupattaColor, roughness: 0.72 }),
      );
      const sash = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.085, 0.48, 0.22)), dupMat);
      sash.position.set(0.02, 0.24, 0.01);
      sash.rotation.z = 0.42;
      torso.add(sash);
    }

    const shoulders = new THREE.Mesh(shoulderCapGeo, shirtMat);
    shoulders.rotation.z = Math.PI / 2;
    shoulders.position.y = 0.43;
    shoulders.scale.set(1, 1, 0.76);
    torso.add(shoulders);

    const collar = new THREE.Mesh(collarGeo, collarMat);
    collar.position.y = 0.475;
    torso.add(collar);

    if (look.hasBackpack) {
      const pack = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.24, 0.34, 0.13)),
        collarMat,
      );
      pack.position.set(0, 0.26, -0.14);
      pack.castShadow = !isSoftwareGl;
      torso.add(pack);
    }

    const neck = new THREE.Mesh(neckGeo, skinMat);
    neck.position.y = 0.515;
    torso.add(neck);

    const head = new THREE.Group();
    head.position.y = 0.625;
    torso.add(head);

    const cranium = new THREE.Mesh(craniumGeo, skinMat);
    cranium.scale.set(0.92, 1.08, 0.98);
    cranium.castShadow = !isSoftwareGl;
    head.add(cranium);

    const earL = new THREE.Mesh(earGeo, skinMat);
    earL.scale.set(0.5, 1.2, 0.8);
    earL.position.set(-0.092, -0.004, 0);
    const earR = earL.clone();
    earR.position.x = 0.092;
    head.add(earL, earR);

    const nose = new THREE.Mesh(noseGeo, skinMat);
    nose.rotation.x = Math.PI * 0.36;
    nose.position.set(0, -0.008, 0.098);
    head.add(nose);

    const scleraL = new THREE.Mesh(eyeScleraGeo, pedWhiteMat);
    scleraL.scale.set(1.25, 0.85, 0.6);
    scleraL.position.set(-0.031, 0.016, 0.088);
    const scleraR = scleraL.clone();
    scleraR.position.x = 0.031;

    const pupilL = new THREE.Mesh(eyePupilGeo, pedDarkMat);
    pupilL.position.set(-0.031, 0.016, 0.094);
    const pupilR = new THREE.Mesh(eyePupilGeo, pedDarkMat);
    pupilR.position.set(0.031, 0.016, 0.094);

    const mouth = new THREE.Mesh(mouthGeo, pedMouthMat);
    mouth.position.set(0, -0.044, 0.089);

    const browL = new THREE.Mesh(browGeo, hairMat);
    browL.position.set(-0.031, 0.032, 0.089);
    const browR = new THREE.Mesh(browGeo, hairMat);
    browR.position.set(0.031, 0.032, 0.089);
    head.add(scleraL, scleraR, pupilL, pupilR, mouth, browL, browR);

    if (look.hasBeard) {
      const beard = new THREE.Mesh(
        trackGeo(
          new THREE.SphereGeometry(0.09, 10, 8, 0, Math.PI * 2, Math.PI * 0.56, Math.PI * 0.44),
        ),
        hairMat,
      );
      beard.scale.set(0.92, 1.0, 0.96);
      beard.position.set(0, -0.018, 0.008);
      head.add(beard);
    }

    if (look.turbanColor !== undefined) {
      const turbMat = trackMat(
        new THREE.MeshStandardMaterial({ color: look.turbanColor, roughness: 0.78 }),
      );
      const turb = new THREE.Mesh(turbanGeo, turbMat);
      turb.position.set(0, 0.068, -0.004);
      turb.rotation.z = 0.06;
      const turbCrest = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.112, 12, 8)), turbMat);
      turbCrest.scale.set(0.95, 0.65, 1.05);
      turbCrest.position.set(0, 0.095, -0.004);
      head.add(turb, turbCrest);
    } else if (look.capColor !== undefined) {
      const capMat = trackMat(
        new THREE.MeshStandardMaterial({ color: look.capColor, roughness: 0.72 }),
      );
      const dome = new THREE.Mesh(hairCapGeo, capMat);
      dome.position.y = 0.016;
      const brim = new THREE.Mesh(capBrimGeo, capMat);
      brim.position.set(0, 0.03, 0.066);
      head.add(dome, brim);
    } else {
      const hair = new THREE.Mesh(hairCapGeo, hairMat);
      hair.position.set(0, 0.016, -0.006);
      hair.rotation.x = -0.14;
      head.add(hair);
      if (look.hasHairBun) {
        const bun = new THREE.Mesh(hairBunGeo, hairMat);
        bun.position.set(0, 0.012, -0.112);
        head.add(bun);
      }
    }

    // Articulated Arms
    const buildArm = (side: -1 | 1) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.195, 0.425, 0);
      torso.add(shoulder);

      const upper = new THREE.Mesh(upperArmGeo, shirtMat);
      upper.position.y = -0.115;
      upper.castShadow = !isSoftwareGl;
      shoulder.add(upper);

      const elbow = new THREE.Group();
      elbow.position.y = -0.235;
      shoulder.add(elbow);

      const forearm = new THREE.Mesh(forearmGeo, skinMat);
      forearm.position.y = -0.105;
      forearm.castShadow = !isSoftwareGl;
      const hand = new THREE.Mesh(handGeo, skinMat);
      hand.position.y = -0.22;
      elbow.add(forearm, hand);

      if (side === -1) {
        const watch = new THREE.Mesh(watchGeo, pedDarkMat);
        watch.position.y = -0.185;
        elbow.add(watch);
      }
      return { shoulder, elbow };
    };
    const armL = buildArm(-1);
    const armR = buildArm(1);

    // Articulated Legs + Two-part Shoes
    const buildLeg = (side: -1 | 1) => {
      const hip = new THREE.Group();
      hip.position.set(side * 0.088, -0.02, 0);
      hips.add(hip);

      const thigh = new THREE.Mesh(thighGeo, pantsMat);
      thigh.position.y = -0.195;
      thigh.castShadow = !isSoftwareGl;
      hip.add(thigh);

      const knee = new THREE.Group();
      knee.position.y = -0.4;
      hip.add(knee);

      const shin = new THREE.Mesh(shinGeo, pantsMat);
      shin.position.y = -0.195;
      shin.castShadow = !isSoftwareGl;
      knee.add(shin);

      const shoe = new THREE.Mesh(shoeBodyGeo, shoeMat);
      shoe.position.set(0, -0.41, 0.042);
      shoe.castShadow = !isSoftwareGl;
      const sole = new THREE.Mesh(shoeSoleGeo, pedShoeSoleMat);
      sole.position.set(0, -0.445, 0.042);
      knee.add(shoe, sole);

      return { hip, knee };
    };
    const legL = buildLeg(-1);
    const legR = buildLeg(1);

    group.add(root);
    return {
      root,
      hips,
      torso,
      head,
      leftShoulder: armL.shoulder,
      leftElbow: armL.elbow,
      rightShoulder: armR.shoulder,
      rightElbow: armR.elbow,
      leftHip: legL.hip,
      leftKnee: legL.knee,
      rightHip: legR.hip,
      rightKnee: legR.knee,
    };
  };

  const pedLooks: PersonLook[] = [
    { skin: 0xc58a5f, shirt: 0xf97316, collar: 0x18181b, pants: 0x1e293b, shoe: 0x0f172a, hair: 0x171717, scale: 1.0 },
    { skin: 0xb0724c, shirt: 0x0ea5e9, collar: 0xe0f2fe, pants: 0x334155, shoe: 0x78350f, hair: 0x18181b, hasBeard: true, turbanColor: 0xd97706, hasKurta: true, scale: 1.03 },
    { skin: 0xd9a079, shirt: 0xe11d48, collar: 0xffe4e6, pants: 0xfef3c7, shoe: 0x78350f, hair: 0x262626, hasHairBun: true, hasKurta: true, dupattaColor: 0xfbbf24, scale: 0.94 },
    { skin: 0x9f6440, shirt: 0xfef3c7, collar: 0xb45309, pants: 0x3f3f46, shoe: 0x18181b, hair: 0x09090b, capColor: 0x1d4ed8, scale: 1.01 },
    { skin: 0xcf946c, shirt: 0x10b981, collar: 0x064e3b, pants: 0x1e3a8a, shoe: 0x27272a, hair: 0x1c1917, hasBackpack: true, scale: 0.98 },
    { skin: 0xb97c54, shirt: 0x6366f1, collar: 0xe0e7ff, pants: 0x0f172a, shoe: 0x334155, hair: 0x18181b, hasBeard: true, scale: 1.04 },
    { skin: 0xd59a72, shirt: 0xf59e0b, collar: 0x78350f, pants: 0x27272a, shoe: 0x111827, hair: 0x27272a, hasHairBun: true, dupattaColor: 0xe11d48, hasBackpack: true, scale: 0.95 },
    { skin: 0xa66943, shirt: 0xf8fafc, collar: 0x0284c7, pants: 0x1e293b, shoe: 0x451a03, hair: 0x0f172a, capColor: 0xdc2626, scale: 1.02 },
  ];

  // 14 Sidewalk, Plaza & Village Walking Pedestrians
  const pedRoutes: [number, number, number, number, number, number][] = [
    [-92, -12.6, -24, -12.6, 0.09, 1.32],  // Market West raised sidewalk
    [24, -12.6, 98, -12.6, 0.09, 1.38],    // Market East raised sidewalk
    [62, 12.6, 104, 12.6, 0.09, 1.24],     // Highway East raised sidewalk
    [-106, 12.6, -68, 12.6, 0.09, 1.28],   // Highway West raised sidewalk
    [9.4, -42, 9.4, -18, 0.09, 1.22],      // Central Ave East sidewalk
    [-9.4, 22, -9.4, 96, 0.09, 1.3],       // Central Ave West sidewalk
    [-195, -62.5, -158, -62.5, 0.0, 1.3],  // Grand Bharat Mall South plaza
    [-82, -162, -46, -162, 0.0, 1.22],     // ISBT Bus Terminal walkway
    [-92, 61, -36, 61, 0.025, 1.15],       // Central Park main path
    [-66, 30, -66, 92, 0.025, 1.18],       // Central Park North-South path
    [-192, 50, -160, 50, 0.0, 1.2],        // City Care Hospital entrance walk
    [48, -163, 82, -163, 0.0, 1.16],       // Royal Palace Hotel front promenade
    [-392, 56, -372, 56, 0.0, 1.05],       // Village West path
    [378, -56, 398, -56, 0.0, 1.08],       // Village East path
  ];

  pedRoutes.forEach(([ax, az, bx, bz, groundY, speed], i) => {
    const look = pedLooks[i % pedLooks.length];
    const rig = spawnArticulatedHuman(look);
    const t = (i * 0.23) % 1;
    const x = ax + (bx - ax) * t;
    const z = az + (bz - az) * t;
    const dir: 1 | -1 = i % 2 === 0 ? 1 : -1;
    const yaw = Math.atan2((bx - ax) * dir, (bz - az) * dir);
    rig.root.position.set(x, groundY, z);
    rig.root.rotation.y = yaw;
    pedWalkers.push({
      rig,
      ax,
      az,
      bx,
      bz,
      groundY,
      speed,
      t,
      dir,
      phase: i * 1.15,
      yaw,
      reactTimer: 0,
      sideOffset: 0,
      headYaw: 0,
    });
  });

  // Conversational Pairs, Waiting Commuters, Seated Bench/Charpai Guests & Shopkeepers
  const idleSpots: {
    x: number;
    z: number;
    y: number;
    yaw: number;
    mode: 'talk' | 'wait' | 'sit' | 'shopkeeper';
    apron?: boolean;
  }[] = [
    // Talking pairs
    { x: -49.0, z: -17.2, y: 0.09, yaw: 0.55, mode: 'talk' },
    { x: -47.9, z: -17.0, y: 0.09, yaw: -2.45, mode: 'talk' },
    { x: 44.0, z: 16.5, y: 0.0, yaw: 0.65, mode: 'talk' },
    { x: 45.1, z: 16.6, y: 0.0, yaw: -2.35, mode: 'talk' },
    { x: -176.0, z: -63.6, y: 0.0, yaw: 0.72, mode: 'talk' },
    { x: -174.9, z: -63.7, y: 0.0, yaw: -2.35, mode: 'talk' },
    { x: 60.5, z: -164.8, y: 0.0, yaw: 0.45, mode: 'talk' },
    { x: 61.6, z: -164.9, y: 0.0, yaw: -2.55, mode: 'talk' },
    // Waiting commuters
    { x: -72.5, z: -167.2, y: 0.14, yaw: 0.12, mode: 'wait' },
    { x: -66.0, z: -167.2, y: 0.14, yaw: -0.18, mode: 'wait' },
    { x: -57.5, z: -167.2, y: 0.14, yaw: 0.25, mode: 'wait' },
    { x: -178.5, z: 50.8, y: 0.0, yaw: 3.1, mode: 'wait' },
    // Seated NPCs on Park Benches, Hospital Bench, Station Platform & Dhaba Charpais
    { x: -70.4, z: 57.55, y: 0.025, yaw: 0, mode: 'sit' },
    { x: -69.5, z: 57.55, y: 0.025, yaw: 0, mode: 'sit' },
    { x: -58.0, z: 57.55, y: 0.025, yaw: 0, mode: 'sit' },
    { x: -170.5, z: 50.75, y: 0.0, yaw: Math.PI, mode: 'sit' },
    { x: -300.15, z: -23.5, y: 0.72, yaw: Math.PI / 2, mode: 'sit' },
    { x: -300.15, z: -43.5, y: 0.72, yaw: Math.PI / 2, mode: 'sit' },
    { x: 43.2, z: 18.8, y: 0.0, yaw: 0, mode: 'sit' },
    { x: 49.2, z: 18.8, y: 0.0, yaw: Math.PI, mode: 'sit' },
    // Shopkeepers & Roadside Vendors behind stalls & Showroom host
    { x: -48.0, z: -19.55, y: 0.09, yaw: 0, mode: 'shopkeeper', apron: true },
    { x: 50.0, z: -19.55, y: 0.09, yaw: 0, mode: 'shopkeeper', apron: true },
    { x: 40.2, z: 17.85, y: 0.0, yaw: Math.PI, mode: 'shopkeeper', apron: true },
    { x: -304.1, z: -28.5, y: 0.72, yaw: Math.PI / 2, mode: 'shopkeeper', apron: true },
    { x: 24.0, z: -20.8, y: 0.14, yaw: 0, mode: 'shopkeeper', apron: false },
  ];

  idleSpots.forEach((spot, i) => {
    const baseLook = pedLooks[(i + 3) % pedLooks.length];
    const look: PersonLook = spot.apron
      ? { ...baseLook, hasApron: true, hasBackpack: false }
      : spot.mode === 'shopkeeper'
        ? { ...baseLook, shirt: 0x1e293b, collar: 0xf97316, hasBackpack: false }
        : baseLook;
    const rig = spawnArticulatedHuman(look);
    rig.root.position.set(spot.x, spot.y, spot.z);
    rig.root.rotation.y = spot.yaw;

    if (spot.mode === 'sit') {
      // Pose hips & bent knees cleanly on bench / charpai seat (0.44m above local groundY)
      rig.hips.position.y = 0.45;
      rig.leftHip.rotation.x = -1.48;
      rig.rightHip.rotation.x = -1.48;
      rig.leftKnee.rotation.x = 1.48;
      rig.rightKnee.rotation.x = 1.48;
      rig.leftHip.rotation.z = -0.06;
      rig.rightHip.rotation.z = 0.06;
    }

    idlePeople.push({
      rig,
      mode: spot.mode,
      baseX: spot.x,
      baseY: spot.y,
      baseZ: spot.z,
      baseYaw: spot.yaw,
      phase: i * 0.95,
      headYaw: 0,
      waveReact: 0,
    });
  });

  // =========================================================
  // 10. ANIMATION, VEHICLE REACTIONS & TRAIN COLLISION UPDATE
  // =========================================================
  let trainZ = -320;
  const TRAIN_SPEED = 24;

  const update = (
    dt: number,
    elapsed: number,
    timeOfDay: TimeOfDay,
    playerInfo?: PlayerLifeContext,
  ) => {
    const nightBoost = timeOfDay === 'night' ? 1.15 : timeOfDay === 'sunset' ? 0.85 : 0.35;
    mallSignMat.emissiveIntensity = nightBoost;
    hospSignMat.emissiveIntensity = nightBoost;
    hotelSignMat.emissiveIntensity = nightBoost;
    busSignMat.emissiveIntensity = nightBoost;
    railSignMat.emissiveIntensity = nightBoost;
    showSignMat.emissiveIntensity = nightBoost + 0.15;

    // Advance Express Train along x = -295 + spin steel bogie wheels
    trainZ += TRAIN_SPEED * dt;
    if (trainZ > 700) trainZ = -680;
    trainGroup.position.z = trainZ;
    const wheelDeltaRot = (TRAIN_SPEED / 0.44) * dt;
    for (let wi = 0; wi < trainWheels.length; wi++) {
      trainWheels[wi].rotation.x += wheelDeltaRot;
    }

    // Flashing red crossing light + Smooth Motorized Crossing Boom Gates
    const trainNearRoad = trainZ > -95 && trainZ < 140;
    const blinkOn = trainNearRoad ? Math.sin(elapsed * 10) > 0 : false;
    railFlashMat.color.setHex(blinkOn ? 0xff2222 : 0x450a0a);
    const gateLerp = Math.min(1, dt * 4.5);
    for (let bi = 0; bi < boomPivots.length; bi++) {
      const targetRotX = trainNearRoad ? 0 : boomPivots[bi].dirZ * -1.25;
      boomPivots[bi].pivot.rotation.x = THREE.MathUtils.lerp(
        boomPivots[bi].pivot.rotation.x,
        targetRotX,
        gateLerp,
      );
    }

    // Animate articulated sidewalk & park walkers with natural vehicle/horn awareness
    for (let i = 0; i < pedWalkers.length; i++) {
      const w = pedWalkers[i];
      const len = Math.max(0.5, Math.hypot(w.bx - w.ax, w.bz - w.az));

      const baseX = w.ax + (w.bx - w.ax) * w.t;
      const baseZ = w.az + (w.bz - w.az) * w.t;
      let targetHeadYaw = Math.sin(elapsed * 1.1 + w.phase) * 0.12;
      let targetSide = 0;

      if (playerInfo && Math.abs(playerInfo.y - w.groundY) < 2.2) {
        const dx = playerInfo.x - baseX;
        const dz = playerInfo.z - baseZ;
        const distSq = dx * dx + dz * dz;
        if (distSq < 120) {
          const dist = Math.sqrt(distSq);
          const worldAngle = Math.atan2(dx, dz);
          const relYaw = Math.atan2(Math.sin(worldAngle - w.yaw), Math.cos(worldAngle - w.yaw));
          targetHeadYaw = THREE.MathUtils.clamp(relYaw, -0.9, 0.9);

          const startledBySpeed = dist < 6.4 && playerInfo.speedKmh > 14;
          const startledByHorn = dist < 11.0 && playerInfo.hornActive;
          if (startledBySpeed || startledByHorn) {
            w.reactTimer = Math.max(w.reactTimer, 0.95);
            // Step gently away from player bike's lateral side
            const perpX = Math.cos(w.yaw);
            const perpZ = -Math.sin(w.yaw);
            const sideDot = dx * perpX + dz * perpZ;
            targetSide = sideDot >= 0 ? -0.55 : 0.55;
          }
        }
      }

      if (w.reactTimer > 0) {
        w.reactTimer = Math.max(0, w.reactTimer - dt);
      }
      w.headYaw = THREE.MathUtils.lerp(w.headYaw, targetHeadYaw, Math.min(1, dt * 7));
      w.sideOffset = THREE.MathUtils.lerp(w.sideOffset, targetSide, Math.min(1, dt * 6));

      const walkFactor = w.reactTimer > 0.25 ? 0.12 : 1.0;
      w.t += (w.dir * w.speed * walkFactor * dt) / len;
      if (w.t >= 1) {
        w.t = 1;
        w.dir = -1;
      } else if (w.t <= 0) {
        w.t = 0;
        w.dir = 1;
      }

      const x = w.ax + (w.bx - w.ax) * w.t + Math.cos(w.yaw) * w.sideOffset;
      const z = w.az + (w.bz - w.az) * w.t - Math.sin(w.yaw) * w.sideOffset;
      const targetYaw = Math.atan2((w.bx - w.ax) * w.dir, (w.bz - w.az) * w.dir);
      const yawDiff = Math.atan2(Math.sin(targetYaw - w.yaw), Math.cos(targetYaw - w.yaw));
      w.yaw += yawDiff * Math.min(1, dt * 8.0);

      const stride = elapsed * w.speed * 4.4 + w.phase;
      const swing = Math.sin(stride) * 0.56 * walkFactor;
      const bob = Math.abs(Math.sin(stride)) * 0.032 * walkFactor;

      w.rig.root.position.set(x, w.groundY, z);
      w.rig.root.rotation.y = w.yaw;
      w.rig.hips.position.y = 0.87 + bob;
      w.rig.torso.rotation.x = w.reactTimer > 0.25 ? -0.06 : 0.055;
      w.rig.torso.rotation.y = -swing * 0.14;
      w.rig.head.rotation.y = w.headYaw;

      w.rig.leftHip.rotation.x = swing;
      w.rig.rightHip.rotation.x = -swing;
      w.rig.leftKnee.rotation.x = Math.max(0, -Math.cos(stride) * 0.58 * walkFactor);
      w.rig.rightKnee.rotation.x = Math.max(0, Math.cos(stride) * 0.58 * walkFactor);

      w.rig.leftShoulder.rotation.x = -swing * 0.65;
      w.rig.leftElbow.rotation.x = -0.25 - Math.max(0, swing) * 0.35;
      if (w.reactTimer > 0.15) {
        // Raised cautionary hand gesture toward bike
        w.rig.rightShoulder.rotation.x = -1.35;
        w.rig.rightElbow.rotation.x = -0.55;
      } else {
        w.rig.rightShoulder.rotation.x = swing * 0.65;
        w.rig.rightElbow.rotation.x = -0.25 - Math.max(0, -swing) * 0.35;
      }
    }

    // Animate talking shoppers, waiting commuters, seated guests & shopkeepers
    for (let i = 0; i < idlePeople.length; i++) {
      const p = idlePeople[i];
      const wave = elapsed * 2.3 + p.phase;
      let lookTrackYaw = 0;
      let nearBike = false;
      let hornNear = false;

      if (playerInfo && Math.abs(playerInfo.y - p.baseY) < 2.2) {
        const dx = playerInfo.x - p.baseX;
        const dz = playerInfo.z - p.baseZ;
        const dSq = dx * dx + dz * dz;
        if (dSq < 110) {
          nearBike = dSq < 42;
          hornNear = playerInfo.hornActive && dSq < 110;
          const worldAngle = Math.atan2(dx, dz);
          const relYaw = Math.atan2(
            Math.sin(worldAngle - p.baseYaw),
            Math.cos(worldAngle - p.baseYaw),
          );
          lookTrackYaw = THREE.MathUtils.clamp(relYaw, -0.95, 0.95);
        }
      }

      if (hornNear || (p.mode === 'shopkeeper' && nearBike)) {
        p.waveReact = Math.min(1, p.waveReact + dt * 6);
      } else {
        p.waveReact = Math.max(0, p.waveReact - dt * 2.2);
      }
      p.headYaw = THREE.MathUtils.lerp(
        p.headYaw,
        nearBike || hornNear ? lookTrackYaw : Math.sin(wave * 0.65) * 0.24,
        Math.min(1, dt * 6),
      );

      if (p.mode === 'talk') {
        p.rig.root.rotation.y = p.baseYaw + Math.sin(wave * 0.35) * 0.05;
        p.rig.torso.rotation.x = Math.sin(wave * 0.8) * 0.035;
        p.rig.head.rotation.y = p.headYaw;
        p.rig.head.rotation.x = Math.sin(wave * 1.45) * 0.09;
        p.rig.rightShoulder.rotation.x = -0.35 + Math.sin(wave * 1.7) * 0.22 - p.waveReact * 0.8;
        p.rig.rightElbow.rotation.x = -0.85 + Math.cos(wave * 1.9) * 0.28;
        p.rig.leftShoulder.rotation.x = -0.1 + Math.sin(wave * 1.1) * 0.08;
        p.rig.leftElbow.rotation.x = -0.32;
      } else if (p.mode === 'sit') {
        // Seated pose: torso leans gently, hands rest on thighs or lift slightly to chat
        p.rig.torso.rotation.x = 0.08 + Math.sin(wave * 0.55) * 0.03;
        p.rig.head.rotation.y = p.headYaw;
        p.rig.head.rotation.x = Math.sin(wave * 0.9) * 0.06;
        p.rig.leftShoulder.rotation.x = -0.52;
        p.rig.leftElbow.rotation.x = -0.68;
        p.rig.rightShoulder.rotation.x = -0.48 + Math.sin(wave * 1.3) * 0.14 - p.waveReact * 0.7;
        p.rig.rightElbow.rotation.x = -0.78 + Math.cos(wave * 1.4) * 0.16;
      } else if (p.mode === 'shopkeeper') {
        // Shopkeepers tend stall & wave cheerfully at arriving riders
        p.rig.torso.rotation.x = 0.04 + Math.sin(wave * 0.7) * 0.03;
        p.rig.head.rotation.y = p.headYaw;
        p.rig.head.rotation.x = Math.sin(wave * 1.1) * 0.07;
        p.rig.leftShoulder.rotation.x = -0.38 + Math.sin(wave * 1.1) * 0.12;
        p.rig.leftElbow.rotation.x = -0.72;
        if (p.waveReact > 0.1) {
          p.rig.rightShoulder.rotation.x = -1.65 + Math.sin(elapsed * 8) * 0.18;
          p.rig.rightShoulder.rotation.z = 0.35;
          p.rig.rightElbow.rotation.x = -0.45 + Math.sin(elapsed * 8) * 0.22;
        } else {
          p.rig.rightShoulder.rotation.x = -0.42 + Math.sin(wave * 1.5) * 0.18;
          p.rig.rightShoulder.rotation.z = 0;
          p.rig.rightElbow.rotation.x = -0.78 + Math.cos(wave * 1.5) * 0.22;
        }
      } else {
        // Waiting commuters: glance toward road/bike + occasionally check wristwatch
        const checkWatch = Math.max(0, Math.sin(wave * 0.42));
        p.rig.head.rotation.y = p.headYaw;
        p.rig.head.rotation.x = checkWatch * 0.24;
        p.rig.leftShoulder.rotation.x = -0.25 - checkWatch * 0.52;
        p.rig.leftElbow.rotation.x = -0.45 - checkWatch * 0.85;
        p.rig.rightShoulder.rotation.x = -0.06 - p.waveReact * 1.05;
        p.rig.rightElbow.rotation.x = -0.18 - p.waveReact * 0.45;
      }
    }
  };

  const resolveTrainCollision = (px: number, py: number, pz: number, radius: number) => {
    if (py > 4.2) return { x: px, z: pz, collided: false };
    const minZ = trainZ - 54;
    const maxZ = trainZ + 7.2;
    const minX = RAIL_X - 1.7;
    const maxX = RAIL_X + 1.7;
    const cx = Math.max(minX, Math.min(px, maxX));
    const cz = Math.max(minZ, Math.min(pz, maxZ));
    const dx = px - cx;
    const dz = pz - cz;
    const dSq = dx * dx + dz * dz;
    if (dSq < radius * radius) {
      if (dSq > 0.0001) {
        const d = Math.sqrt(dSq);
        const push = radius - d;
        return { x: px + (dx / d) * push, z: pz + (dz / d) * push, collided: true };
      }
      return { x: px + radius + 1.8, z: pz, collided: true };
    }
    return { x: px, z: pz, collided: false };
  };

  const getTrainDistance = (px: number, pz: number) => {
    return Math.hypot(px - RAIL_X, pz - (trainZ - 22));
  };

  const dispose = () => {
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
  };

  return { group, update, resolveTrainCollision, getTrainDistance, dispose };
}

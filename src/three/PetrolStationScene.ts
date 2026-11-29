import * as THREE from 'three';
import type { CityCollider, TimeOfDay } from './IndianCityBuilder';
import type { CityTextureSet } from './CityTextures';

export interface FuelBayMatch {
  stationId: string;
  stationName: string;
  bayX: number;
  bayZ: number;
  distance: number;
}

export interface PetrolStationOptions {
  x?: number;
  z?: number;
  id?: string;
  name?: string;
}

export interface PetrolStationContext {
  id: string;
  name: string;
  group: THREE.Group;
  padBounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  findNearestFuelBay: (wx: number, wz: number) => FuelBayMatch;
  setPlayerRefuelState: (
    active: boolean,
    bikeWorldX: number,
    bikeWorldY: number,
    bikeWorldZ: number,
  ) => void;
  update: (dt: number, elapsed: number, timeOfDay: TimeOfDay) => void;
  dispose: () => void;
}

interface HumanRig {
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
  phaseOffset: number;
}

interface HumanStyle {
  skinColor: number;
  shirtColor: number;
  pantsColor: number;
  shoeColor: number;
  hairColor: number;
  headwear?: 'cap_uniform' | 'helmet' | 'none';
  hasBeard?: boolean;
  isUniform?: boolean;
  heightScale?: number;
  shirtAccentColor?: number;
}

interface WalkingAgent {
  rig: HumanRig;
  waypoints: [number, number][];
  segmentIdx: number;
  segmentT: number;
  speed: number;
  currentYaw: number;
}

const PAD_TOP_Y = 0.14;

export function buildIndianPetrolStation(
  textures: CityTextureSet,
  colliders: CityCollider[],
  isSoftwareGl: boolean,
  options: PetrolStationOptions = {},
): PetrolStationContext {
  const STATION_X = options.x ?? -46;
  const STATION_Z = options.z ?? 23;
  const stationId = options.id ?? 'main-fuel';
  const stationName = options.name ?? 'Bharat Fuel Pump';

  const group = new THREE.Group();
  group.position.set(STATION_X, 0, STATION_Z);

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

  const addLocalCollider = (lx: number, lz: number, w: number, d: number) => {
    colliders.push({
      minX: STATION_X + lx - w / 2,
      maxX: STATION_X + lx + w / 2,
      minZ: STATION_Z + lz - d / 2,
      maxZ: STATION_Z + lz + d / 2,
      minY: 0,
      maxY: 12,
    });
  };

  // =========================================================
  // 1. REALISTIC INDIAN PETROL STATION ENVIRONMENT
  // =========================================================
  // Interlocking Paver Forecourt Pad (top at y = 0.14)
  const forecourtMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.forecourtMap,
      normalMap: textures.forecourtNormal,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughness: 0.48,
      metalness: 0.14,
      envMapIntensity: 1.35,
    }),
  );
  const padMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(28, 0.14, 18.5)), forecourtMat);
  padMesh.position.set(0, 0.07, 0.25);
  padMesh.receiveShadow = !isSoftwareGl;
  group.add(padMesh);

  // Entry/Exit Driveway Apron connecting smoothly to Main Express Highway (z = 10)
  const apronGeo = trackGeo(new THREE.BoxGeometry(26, 0.07, 4.2));
  const apronMesh = new THREE.Mesh(
    apronGeo,
    trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.forecourtMap,
        normalMap: textures.forecourtNormal,
        color: 0xb8bec8,
        roughness: 0.72,
      }),
    ),
  );
  apronMesh.position.set(0, 0.035, -10.8);
  apronMesh.rotation.x = 0.033;
  apronMesh.receiveShadow = !isSoftwareGl;
  group.add(apronMesh);

  // Yellow-black kerb stripes + fuel bay lane markings
  const yellowPaintMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.58 }),
  );
  const darkPaintMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.75 }),
  );
  for (const sideX of [-13.7, 13.7]) {
    const kerb = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.45, 0.16, 18)), yellowPaintMat);
    kerb.position.set(sideX, 0.15, 0.25);
    group.add(kerb);
  }

  // Painted yellow bay stop stripes + glowing active Fuel Bay Pads at open dispensers
  const bayLineGeo = trackGeo(new THREE.PlaneGeometry(2.6, 0.14));
  bayLineGeo.rotateX(-Math.PI / 2);
  const bayPadGeo = trackGeo(new THREE.PlaneGeometry(2.8, 1.9));
  bayPadGeo.rotateX(-Math.PI / 2);
  const bayPadMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x22c55e,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    }),
  );
  const bayBorderGeo = trackGeo(new THREE.RingGeometry(1.15, 1.32, 24));
  bayBorderGeo.rotateX(-Math.PI / 2);
  const bayBorderMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x4ade80,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    }),
  );

  // Open player-accessible fuel bays in station local coords
  const openFuelBays: [number, number][] = [
    [-4.5, -2.55],
    [4.5, -2.55],
    [-4.5, 1.65],
    [0, 1.65],
    [4.5, 1.65],
  ];

  for (const bx of [-4.5, 0, 4.5]) {
    const lineF = new THREE.Mesh(bayLineGeo, yellowPaintMat);
    lineF.position.set(bx, PAD_TOP_Y + 0.005, -2.55);
    const lineB = new THREE.Mesh(bayLineGeo, yellowPaintMat);
    lineB.position.set(bx, PAD_TOP_Y + 0.005, 1.65);
    group.add(lineF, lineB);
  }
  for (const [bx, bz] of openFuelBays) {
    const padGlow = new THREE.Mesh(bayPadGeo, bayPadMat);
    padGlow.position.set(bx, PAD_TOP_Y + 0.007, bz);
    const ring = new THREE.Mesh(bayBorderGeo, bayBorderMat);
    ring.position.set(bx, PAD_TOP_Y + 0.009, bz);
    group.add(padGlow, ring);
  }

  // Canopy Roof with Indian Branded Fascia & Underside LED Lights
  const canopyWhiteMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xf1f5f9,
      roughness: 0.28,
      metalness: 0.28,
      clearcoat: 0.65,
      envMapIntensity: 1.4,
    }),
  );
  const canopyCrimsonMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xb91c1c,
      roughness: 0.26,
      metalness: 0.36,
      clearcoat: 0.75,
      envMapIntensity: 1.45,
    }),
  );
  const canopyOrangeMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xf97316,
      roughness: 0.26,
      metalness: 0.32,
      clearcoat: 0.7,
    }),
  );

  const canopyCore = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(20, 0.85, 11.4)), canopyWhiteMat);
  canopyCore.position.set(0, 5.1, -0.5);
  canopyCore.castShadow = !isSoftwareGl;
  group.add(canopyCore);

  const fasciaTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(20.2, 0.42, 11.6)), canopyCrimsonMat);
  fasciaTop.position.set(0, 5.55, -0.5);
  const fasciaStripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(20.25, 0.22, 11.65)), canopyOrangeMat);
  fasciaStripe.position.set(0, 4.78, -0.5);
  group.add(fasciaTop, fasciaStripe);

  // Illuminated BHARAT FUEL Signboards
  const signFaceMatPetrol = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.petrolSignMap,
      emissiveMap: textures.petrolSignMap,
      emissive: 0xffffff,
      emissiveIntensity: 0.72,
      roughness: 0.25,
    }),
  );
  const petrolBannerFront = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(14.5, 1.05)),
    signFaceMatPetrol,
  );
  petrolBannerFront.position.set(0, 5.18, -6.32);
  petrolBannerFront.rotation.y = Math.PI;
  const petrolBannerBack = petrolBannerFront.clone();
  petrolBannerBack.position.set(0, 5.18, 5.32);
  petrolBannerBack.rotation.y = 0;
  group.add(petrolBannerFront, petrolBannerBack);

  // Underside Canopy Recessed LED Panels + Ground Glow Decals
  const canopyLedMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xfffbeb,
      emissiveIntensity: 0.85,
      roughness: 0.2,
    }),
  );
  const canopyFloorGlowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: textures.lightGlowSprite,
      color: 0xfff3d6,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const ledGeo = trackGeo(new THREE.PlaneGeometry(1.5, 1.5));
  ledGeo.rotateX(Math.PI / 2);
  const floorGlowGeo = trackGeo(new THREE.PlaneGeometry(7.5, 7.5));
  floorGlowGeo.rotateX(-Math.PI / 2);

  for (const lx of [-6, -2, 2, 6]) {
    for (const lz of [-3.0, 2.0]) {
      const led = new THREE.Mesh(ledGeo, canopyLedMat);
      led.position.set(lx, 4.66, lz);
      group.add(led);
    }
  }
  for (const gx of [-4.5, 0, 4.5]) {
    const fg = new THREE.Mesh(floorGlowGeo, canopyFloorGlowMat);
    fg.position.set(gx, PAD_TOP_Y + 0.012, -0.5);
    group.add(fg);
  }

  // Structural Canopy Pillars + Yellow Safety Guard Collars
  const fuelPillarGeo = trackGeo(new THREE.BoxGeometry(0.54, 4.65, 0.54));
  const collarGeo = trackGeo(new THREE.BoxGeometry(0.68, 0.9, 0.68));
  for (const [px, pz] of [
    [-7.2, -3.9],
    [7.2, -3.9],
    [-7.2, 2.9],
    [7.2, 2.9],
  ]) {
    const p = new THREE.Mesh(fuelPillarGeo, canopyWhiteMat);
    p.position.set(px, PAD_TOP_Y + 2.325, pz);
    p.castShadow = !isSoftwareGl;
    const collar = new THREE.Mesh(collarGeo, yellowPaintMat);
    collar.position.set(px, PAD_TOP_Y + 0.45, pz);
    group.add(p, collar);
    addLocalCollider(px, pz, 1.0, 1.0);
  }

  // 3 Fuel Dispenser Islands + Digital Screens + Nozzles
  const islandGeo = trackGeo(new THREE.BoxGeometry(2.1, 0.16, 1.2));
  const pumpBodyGeo = trackGeo(new THREE.BoxGeometry(1.05, 1.75, 0.62));
  const pumpTopGeo = trackGeo(new THREE.BoxGeometry(1.12, 0.34, 0.68));
  const pumpScreenGeo = trackGeo(new THREE.PlaneGeometry(0.54, 0.28));
  const pumpBodyMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xf97316,
      roughness: 0.28,
      metalness: 0.35,
      clearcoat: 0.75,
      envMapIntensity: 1.4,
    }),
  );
  const pumpScreenMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x052e16,
      emissive: 0x4ade80,
      emissiveIntensity: 0.9,
      roughness: 0.12,
    }),
  );
  const hoseMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.68, metalness: 0.1 }),
  );
  const chromeMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xe4e4e7,
      metalness: 0.95,
      roughness: 0.12,
      clearcoat: 0.4,
      envMapIntensity: 1.75,
    }),
  );

  for (const dx of [-4.5, 0, 4.5]) {
    const island = new THREE.Mesh(islandGeo, yellowPaintMat);
    island.position.set(dx, PAD_TOP_Y + 0.08, -0.45);
    const pump = new THREE.Mesh(pumpBodyGeo, pumpBodyMat);
    pump.position.set(dx, PAD_TOP_Y + 0.16 + 0.875, -0.45);
    pump.castShadow = !isSoftwareGl;
    const pumpCap = new THREE.Mesh(pumpTopGeo, canopyCrimsonMat);
    pumpCap.position.set(dx, PAD_TOP_Y + 1.85, -0.45);
    const scrF = new THREE.Mesh(pumpScreenGeo, pumpScreenMat);
    scrF.position.set(dx, PAD_TOP_Y + 1.38, -0.77);
    scrF.rotation.y = Math.PI;
    const scrB = new THREE.Mesh(pumpScreenGeo, pumpScreenMat);
    scrB.position.set(dx, PAD_TOP_Y + 1.38, -0.13);
    group.add(island, pump, pumpCap, scrF, scrB);

    if (dx !== 0) {
      const hoseCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(dx + 0.52, PAD_TOP_Y + 1.35, -0.45),
        new THREE.Vector3(dx + 0.78, PAD_TOP_Y + 0.92, -0.58),
        new THREE.Vector3(dx + 0.56, PAD_TOP_Y + 0.98, -0.72),
      ]);
      const hoseMesh = new THREE.Mesh(
        trackGeo(new THREE.TubeGeometry(hoseCurve, 12, 0.025, 6, false)),
        hoseMat,
      );
      group.add(hoseMesh);
    }

    addLocalCollider(dx, -0.45, 2.2, 1.35);
  }

  // Station Office & Lubricants Kiosk (Textured Wall + Oil Drum Display)
  const officeWallMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.apartmentMap,
      normalMap: textures.apartmentNormal,
      normalScale: new THREE.Vector2(0.45, 0.45),
      color: 0xf1f5f9,
      roughness: 0.74,
    }),
  );
  const officeGlassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x1e293b,
      emissive: 0xfef3c7,
      emissiveIntensity: 0.25,
      roughness: 0.1,
      metalness: 0.65,
      clearcoat: 0.9,
      envMapIntensity: 1.6,
    }),
  );
  const officeBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(9.6, 3.2, 4.4)), officeWallMat);
  officeBody.position.set(-7.6, PAD_TOP_Y + 1.6, 6.7);
  officeBody.castShadow = !isSoftwareGl;
  officeBody.receiveShadow = !isSoftwareGl;
  const officeTrim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(9.8, 0.45, 4.6)), canopyCrimsonMat);
  officeTrim.position.set(-7.6, PAD_TOP_Y + 3.25, 6.7);
  const officeWindow = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(5.6, 1.5)), officeGlassMat);
  officeWindow.position.set(-8.6, PAD_TOP_Y + 1.75, 4.48);
  officeWindow.rotation.y = Math.PI;
  const officeDoor = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.3, 2.25)), officeGlassMat);
  officeDoor.position.set(-4.3, PAD_TOP_Y + 1.125, 4.48);
  officeDoor.rotation.y = Math.PI;
  group.add(officeBody, officeTrim, officeWindow, officeDoor);
  addLocalCollider(-7.6, 6.7, 9.8, 4.6);

  // Lubricant Oil Drums beside Office Kiosk
  const drumGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.24, 0.72, 12));
  const drumMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1d4ed8, metalness: 0.6, roughness: 0.35 }),
  );
  for (const [dx, dz] of [
    [-2.2, 5.2],
    [-1.65, 5.2],
  ]) {
    const drum = new THREE.Mesh(drumGeo, drumMat);
    drum.position.set(dx, PAD_TOP_Y + 0.36, dz);
    drum.castShadow = !isSoftwareGl;
    group.add(drum);
  }

  // Roadside LED Price Totem Sign (Right highway edge with realistic prices)
  const totemPole = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.7, 5.2, 0.48)), canopyCrimsonMat);
  totemPole.position.set(11.6, PAD_TOP_Y + 2.6, -7.2);
  const totemSignMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.totemPriceMap,
      emissiveMap: textures.totemPriceMap,
      emissive: 0xffffff,
      emissiveIntensity: 0.75,
      roughness: 0.22,
    }),
  );
  const totemLedF = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.42, 2.55)), totemSignMat);
  totemLedF.position.set(11.6, PAD_TOP_Y + 3.1, -7.45);
  totemLedF.rotation.y = Math.PI;
  const totemLedB = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.42, 2.55)), totemSignMat);
  totemLedB.position.set(11.6, PAD_TOP_Y + 3.1, -6.95);
  group.add(totemPole, totemLedF, totemLedB);
  addLocalCollider(11.6, -7.2, 1.8, 0.7);

  // Free Air & Water Kiosk (Right forecourt)
  const airUnit = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.75, 1.35, 0.55)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.38, metalness: 0.3 })),
  );
  airUnit.position.set(10.6, PAD_TOP_Y + 0.675, 1.6);
  group.add(airUnit);
  addLocalCollider(10.6, 1.6, 1.0, 0.8);

  // Fire Safety Stand & Sand Buckets (Left forecourt)
  const fireStand = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.8, 1.3, 0.4)), canopyCrimsonMat);
  fireStand.position.set(-10.8, PAD_TOP_Y + 0.65, 1.2);
  group.add(fireStand);
  const bucketGeo = trackGeo(new THREE.CylinderGeometry(0.16, 0.12, 0.34, 10));
  for (const bx of [-11.3, -10.8, -10.3]) {
    const b = new THREE.Mesh(bucketGeo, canopyCrimsonMat);
    b.position.set(bx, PAD_TOP_Y + 0.85, 0.92);
    group.add(b);
  }
  addLocalCollider(-10.8, 1.2, 2.0, 0.8);

  // Orange Traffic Cones with reflective white stripe
  const coneGeo = trackGeo(new THREE.ConeGeometry(0.18, 0.52, 10));
  const coneBandGeo = trackGeo(new THREE.CylinderGeometry(0.095, 0.125, 0.12, 10));
  const coneStripeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 }));
  for (const [cx, cz] of [
    [-9.2, -5.8],
    [9.2, -5.8],
    [2.5, 4.4],
  ]) {
    const cone = new THREE.Mesh(coneGeo, canopyOrangeMat);
    cone.position.set(cx, PAD_TOP_Y + 0.26, cz);
    const band = new THREE.Mesh(coneBandGeo, coneStripeMat);
    band.position.set(cx, PAD_TOP_Y + 0.28, cz);
    group.add(cone, band);
  }

  // Warm Overhead Canopy Light for Night & Sunset
  const canopyLight = new THREE.PointLight(0xfff1d6, 0, 24, 1.55);
  canopyLight.position.set(0, 4.35, -0.5);
  group.add(canopyLight);

  // =========================================================
  // 2. PARKED COMMUTER MOTORCYCLE BEING REFUELED (Center Pump)
  // =========================================================
  const parkedBike = new THREE.Group();
  parkedBike.position.set(-0.25, PAD_TOP_Y, -1.75);
  parkedBike.rotation.y = 0.08;
  parkedBike.rotation.x = 0.09;

  const bikeTireMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x161619, roughness: 0.86 }));
  const bikeTankMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xdc2626,
      roughness: 0.1,
      metalness: 0.74,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      envMapIntensity: 1.85,
    }),
  );
  const bikeSeatMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.82 }));
  const parkedTailMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      emissive: 0xef4444,
      emissiveIntensity: 0.35,
      roughness: 0.2,
    }),
  );

  const bikeWheelGeo = trackGeo(new THREE.TorusGeometry(0.24, 0.058, 12, 24));
  const bikeRimGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.18, 0.06, 14));
  bikeRimGeo.rotateX(Math.PI / 2);
  const bikeDiscGeo = trackGeo(new THREE.CylinderGeometry(0.13, 0.13, 0.014, 16));
  bikeDiscGeo.rotateX(Math.PI / 2);

  for (const wx of [-0.62, 0.62]) {
    const tire = new THREE.Mesh(bikeWheelGeo, bikeTireMat);
    tire.position.set(wx, 0.295, 0);
    const rim = new THREE.Mesh(bikeRimGeo, chromeMat);
    rim.position.set(wx, 0.295, 0);
    const disc = new THREE.Mesh(bikeDiscGeo, chromeMat);
    disc.position.set(wx, 0.295, 0.045);
    parkedBike.add(tire, rim, disc);
  }

  const bikeEngine = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.36, 0.34, 0.26)), chromeMat);
  bikeEngine.position.set(-0.02, 0.42, 0);
  const bikeTank = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.52, 0.24, 0.32)), bikeTankMat);
  bikeTank.position.set(0.14, 0.78, 0);
  const openCap = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.045, 0.045, 0.04, 10)), chromeMat);
  openCap.position.set(0.2, 0.91, -0.05);
  const bikeSeat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.64, 0.13, 0.26)), bikeSeatMat);
  bikeSeat.position.set(-0.34, 0.74, 0);
  const rearTail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.08, 0.14)), parkedTailMat);
  rearTail.position.set(-0.68, 0.73, 0);
  const bikeFork = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.03, 0.03, 0.68, 8)), chromeMat);
  bikeFork.position.set(0.51, 0.62, 0);
  bikeFork.rotation.z = 0.32;
  const bikeBar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.018, 0.018, 0.66, 8)), chromeMat);
  bikeBar.rotation.x = Math.PI / 2;
  bikeBar.position.set(0.38, 0.95, 0);
  const bikeHeadlight = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.09, 10, 10)), chromeMat);
  bikeHeadlight.position.set(0.56, 0.82, 0);
  const bikeExhaust = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.042, 0.035, 0.88, 10)), chromeMat);
  bikeExhaust.rotation.z = Math.PI / 2;
  bikeExhaust.position.set(-0.34, 0.33, 0.18);
  const sideStand = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.015, 0.015, 0.38, 6)), darkPaintMat);
  sideStand.position.set(-0.14, 0.16, 0.16);
  sideStand.rotation.x = 0.45;

  parkedBike.add(
    bikeEngine,
    bikeTank,
    openCap,
    bikeSeat,
    rearTail,
    bikeFork,
    bikeBar,
    bikeHeadlight,
    bikeExhaust,
    sideStand,
  );
  group.add(parkedBike);
  addLocalCollider(-0.25, -1.75, 1.9, 1.1);

  // =========================================================
  // 3. DETAILED ARTICULATED 3D HUMAN BUILDER
  // =========================================================
  const reflectiveStripeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      emissive: 0xfef08a,
      emissiveIntensity: 0.28,
      roughness: 0.25,
      metalness: 0.4,
    }),
  );
  const beltMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.55 }));

  const buildHuman = (style: HumanStyle, phaseOffset: number): HumanRig => {
    const root = new THREE.Group();
    const scale = style.heightScale ?? 1.0;
    root.scale.setScalar(scale);

    const skinMat = trackMat(
      new THREE.MeshStandardMaterial({ color: style.skinColor, roughness: 0.58, metalness: 0.02 }),
    );
    const shirtMat = trackMat(
      new THREE.MeshStandardMaterial({ color: style.shirtColor, roughness: 0.78 }),
    );
    const accentMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: style.shirtAccentColor ?? style.shirtColor,
        roughness: 0.7,
      }),
    );
    const pantsMat = trackMat(
      new THREE.MeshStandardMaterial({ color: style.pantsColor, roughness: 0.82 }),
    );
    const shoeMat = trackMat(
      new THREE.MeshStandardMaterial({ color: style.shoeColor, roughness: 0.65 }),
    );
    const hairMat = trackMat(
      new THREE.MeshStandardMaterial({ color: style.hairColor, roughness: 0.86 }),
    );

    // Soft Ground Contact Shadow beneath character feet
    const shadowDiscGeo = trackGeo(new THREE.CircleGeometry(0.28, 16));
    shadowDiscGeo.rotateX(-Math.PI / 2);
    const shadowDiscMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x000000,
        transparent: true,
        opacity: 0.38,
        depthWrite: false,
      }),
    );
    const footShadow = new THREE.Mesh(shadowDiscGeo, shadowDiscMat);
    footShadow.position.y = 0.004;
    root.add(footShadow);

    // Hips Root at ~0.88m above ground
    const hips = new THREE.Group();
    hips.position.y = 0.88;
    root.add(hips);

    const pelvisMesh = new THREE.Mesh(
      trackGeo(new THREE.CapsuleGeometry(0.108, 0.08, 6, 12)),
      pantsMat,
    );
    pelvisMesh.rotation.z = Math.PI / 2;
    pelvisMesh.scale.set(1, 0.82, 0.72);
    pelvisMesh.castShadow = !isSoftwareGl;
    hips.add(pelvisMesh);

    // Leather Belt + Metallic Buckle
    const beltMesh = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.132, 0.132, 0.038, 14)), beltMat);
    beltMesh.scale.set(1.0, 1, 0.7);
    beltMesh.position.y = 0.045;
    const buckle = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.045, 0.042, 0.02)), chromeMat);
    buckle.position.set(0, 0.045, 0.095);
    hips.add(beltMesh, buckle);

    // Torso & Chest
    const torso = new THREE.Group();
    torso.position.y = 0.04;
    hips.add(torso);

    const chestMesh = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.162, 0.128, 0.46, 14)),
      shirtMat,
    );
    chestMesh.scale.set(1, 1, 0.68);
    chestMesh.position.y = 0.24;
    chestMesh.castShadow = !isSoftwareGl;
    torso.add(chestMesh);

    // Uniform reflective high-vis chest & shoulder bands + badge
    if (style.isUniform) {
      const vestStripe = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.146, 0.138, 0.042, 14)),
        reflectiveStripeMat,
      );
      vestStripe.scale.set(1.02, 1, 0.72);
      vestStripe.position.y = 0.16;
      const chestStripe = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.158, 0.151, 0.036, 14)),
        reflectiveStripeMat,
      );
      chestStripe.scale.set(1.02, 1, 0.72);
      chestStripe.position.y = 0.3;
      const badge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.055, 0.032, 0.02)), accentMat);
      badge.position.set(-0.075, 0.36, 0.108);
      torso.add(vestStripe, chestStripe, badge);
    }

    // Shoulder Bar & Collar
    const shoulderCap = new THREE.Mesh(
      trackGeo(new THREE.CapsuleGeometry(0.072, 0.22, 6, 10)),
      accentMat,
    );
    shoulderCap.rotation.z = Math.PI / 2;
    shoulderCap.position.y = 0.44;
    shoulderCap.scale.set(1, 1, 0.78);
    torso.add(shoulderCap);

    const collar = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.058, 0.07, 0.052, 12)),
      accentMat,
    );
    collar.position.y = 0.48;
    torso.add(collar);

    // Neck & Head
    const neck = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.044, 0.049, 0.09, 10)),
      skinMat,
    );
    neck.position.y = 0.52;
    torso.add(neck);

    const head = new THREE.Group();
    head.position.y = 0.63;
    torso.add(head);

    const cranium = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.102, 16, 14)), skinMat);
    cranium.scale.set(0.92, 1.08, 0.98);
    cranium.castShadow = !isSoftwareGl;
    head.add(cranium);

    // Ears
    const earGeo = trackGeo(new THREE.SphereGeometry(0.022, 8, 8));
    const earL = new THREE.Mesh(earGeo, skinMat);
    earL.scale.set(0.5, 1.2, 0.8);
    earL.position.set(-0.094, -0.005, 0.0);
    const earR = earL.clone();
    earR.position.x = 0.094;
    head.add(earL, earR);

    // Nose, Eyes, Eyebrows & Mouth
    const nose = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.016, 0.036, 8)), skinMat);
    nose.rotation.x = Math.PI * 0.35;
    nose.position.set(0, -0.008, 0.1);
    head.add(nose);

    const eyeGeo = trackGeo(new THREE.SphereGeometry(0.011, 6, 6));
    const leftEye = new THREE.Mesh(eyeGeo, darkPaintMat);
    leftEye.position.set(-0.032, 0.016, 0.089);
    const rightEye = new THREE.Mesh(eyeGeo, darkPaintMat);
    rightEye.position.set(0.032, 0.016, 0.089);

    const browGeo = trackGeo(new THREE.BoxGeometry(0.026, 0.007, 0.012));
    const leftBrow = new THREE.Mesh(browGeo, hairMat);
    leftBrow.position.set(-0.032, 0.032, 0.09);
    const rightBrow = new THREE.Mesh(browGeo, hairMat);
    rightBrow.position.set(0.032, 0.032, 0.09);
    head.add(leftEye, rightEye, leftBrow, rightBrow);

    if (style.hasBeard) {
      const beard = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.092, 12, 10, 0, Math.PI * 2, Math.PI * 0.55, Math.PI * 0.45)),
        hairMat,
      );
      beard.scale.set(0.92, 1.0, 0.96);
      beard.position.set(0, -0.018, 0.01);
      head.add(beard);
    }

    if (style.headwear === 'cap_uniform') {
      const capDome = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.108, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55)),
        accentMat,
      );
      capDome.position.y = 0.015;
      const capBrim = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.095, 0.095, 0.016, 12, 1, false, -0.9, 1.8)),
        accentMat,
      );
      capBrim.position.set(0, 0.032, 0.068);
      head.add(capDome, capBrim);
    } else if (style.headwear === 'helmet') {
      const helmetShell = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.125, 16, 14)),
        trackMat(
          new THREE.MeshPhysicalMaterial({
            color: 0x0f172a,
            roughness: 0.14,
            metalness: 0.45,
            clearcoat: 0.95,
            envMapIntensity: 1.6,
          }),
        ),
      );
      helmetShell.position.set(0, 0.01, -0.006);
      const visor = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.16, 0.055, 0.04)),
        trackMat(
          new THREE.MeshPhysicalMaterial({
            color: 0x1e293b,
            roughness: 0.06,
            metalness: 0.85,
            clearcoat: 1.0,
          }),
        ),
      );
      visor.position.set(0, 0.025, 0.115);
      head.add(helmetShell, visor);
    } else {
      const hair = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.106, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.58)),
        hairMat,
      );
      hair.scale.set(0.95, 1.06, 1.02);
      hair.position.set(0, 0.014, -0.008);
      const hairFront = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.11, 0.025, 0.05)), hairMat);
      hairFront.position.set(0, 0.072, 0.055);
      hairFront.rotation.x = 0.25;
      head.add(hair, hairFront);
    }

    // Arms helper with smooth shoulder/elbow joint spheres
    const buildArm = (side: -1 | 1) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.195, 0.43, 0);
      torso.add(shoulder);

      const shoulderJoint = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.048, 8, 8)),
        shirtMat,
      );
      shoulder.add(shoulderJoint);

      const upperArm = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.044, 0.038, 0.27, 10)),
        shirtMat,
      );
      upperArm.position.y = -0.135;
      upperArm.castShadow = !isSoftwareGl;
      shoulder.add(upperArm);

      const elbow = new THREE.Group();
      elbow.position.y = -0.27;
      shoulder.add(elbow);

      const elbowJoint = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.037, 8, 8)), skinMat);
      elbow.add(elbowJoint);

      const forearm = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.036, 0.029, 0.25, 10)),
        skinMat,
      );
      forearm.position.y = -0.125;
      elbow.add(forearm);

      // Wristwatch on left wrist
      if (side === -1) {
        const watch = new THREE.Mesh(
          trackGeo(new THREE.CylinderGeometry(0.033, 0.033, 0.024, 10)),
          chromeMat,
        );
        watch.position.y = -0.21;
        elbow.add(watch);
      }

      const hand = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.034, 8, 8)), skinMat);
      hand.scale.set(0.85, 1.15, 0.72);
      hand.position.y = -0.26;
      elbow.add(hand);

      return { shoulder, elbow };
    };

    const leftArm = buildArm(-1);
    const rightArm = buildArm(1);

    // Legs helper with knee joint sphere & 2-part footwear
    const buildLeg = (side: -1 | 1) => {
      const hip = new THREE.Group();
      hip.position.set(side * 0.088, -0.02, 0);
      hips.add(hip);

      const thigh = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.072, 0.056, 0.42, 10)),
        pantsMat,
      );
      thigh.position.y = -0.21;
      thigh.castShadow = !isSoftwareGl;
      hip.add(thigh);

      const knee = new THREE.Group();
      knee.position.y = -0.42;
      hip.add(knee);

      const kneeJoint = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.055, 8, 8)), pantsMat);
      knee.add(kneeJoint);

      const calf = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.053, 0.041, 0.39, 10)),
        pantsMat,
      );
      calf.position.y = -0.195;
      calf.castShadow = !isSoftwareGl;
      knee.add(calf);

      const shoeUpper = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.094, 0.052, 0.2)), shoeMat);
      shoeUpper.position.set(0, -0.398, 0.038);
      const shoeSole = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.098, 0.02, 0.21)),
        coneStripeMat,
      );
      shoeSole.position.set(0, -0.43, 0.038);
      knee.add(shoeUpper, shoeSole);

      return { hip, knee };
    };

    const leftLeg = buildLeg(-1);
    const rightLeg = buildLeg(1);

    return {
      root,
      hips,
      torso,
      head,
      leftShoulder: leftArm.shoulder,
      leftElbow: leftArm.elbow,
      rightShoulder: rightArm.shoulder,
      rightElbow: rightArm.elbow,
      leftHip: leftLeg.hip,
      leftKnee: leftLeg.knee,
      rightHip: rightLeg.hip,
      rightKnee: rightLeg.knee,
      phaseOffset,
    };
  };

  // =========================================================
  // 4. PLACE & ANIMATE 8 REALISTIC HUMAN CHARACTERS
  // =========================================================
  // Character 1: Petrol Pump Worker in Uniform (Refueling the parked motorcycle!)
  const workerRefuel = buildHuman(
    {
      skinColor: 0xb97a57,
      shirtColor: 0xf97316,
      shirtAccentColor: 0x1e3a8a,
      pantsColor: 0x1e3a8a,
      shoeColor: 0x18181b,
      hairColor: 0x18181b,
      headwear: 'cap_uniform',
      hasBeard: true,
      isUniform: true,
      heightScale: 1.01,
    },
    0.2,
  );
  workerRefuel.root.position.set(0.28, PAD_TOP_Y, -1.08);
  workerRefuel.root.rotation.y = Math.atan2(-0.39, -0.67);
  group.add(workerRefuel.root);

  const nozzleGroup = new THREE.Group();
  nozzleGroup.position.set(0, -0.27, 0.03);
  const nozzleHandle = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.045, 0.14, 0.07)),
    canopyCrimsonMat,
  );
  const nozzleSpout = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.012, 0.014, 0.18, 8)),
    chromeMat,
  );
  nozzleSpout.rotation.x = Math.PI * 0.42;
  nozzleSpout.position.set(0, -0.04, 0.1);
  nozzleGroup.add(nozzleHandle, nozzleSpout);
  workerRefuel.rightElbow.add(nozzleGroup);

  const activeHoseCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.45, PAD_TOP_Y + 1.32, -0.52),
    new THREE.Vector3(0.55, PAD_TOP_Y + 0.72, -0.82),
    new THREE.Vector3(0.26, PAD_TOP_Y + 0.84, -1.16),
    new THREE.Vector3(0.02, PAD_TOP_Y + 1.04, -1.48),
  ]);
  const activeHoseMesh = new THREE.Mesh(
    trackGeo(new THREE.TubeGeometry(activeHoseCurve, 18, 0.025, 8, false)),
    hoseMat,
  );
  group.add(activeHoseMesh);

  // Character 2: Bike Owner / Rider standing next to parked bike & talking to worker
  const bikeOwner = buildHuman(
    {
      skinColor: 0xc6865c,
      shirtColor: 0x334155,
      shirtAccentColor: 0x475569,
      pantsColor: 0x1e293b,
      shoeColor: 0x27272a,
      hairColor: 0x18181b,
      headwear: 'helmet',
      heightScale: 1.03,
    },
    1.1,
  );
  bikeOwner.root.position.set(-0.92, PAD_TOP_Y, -1.62);
  bikeOwner.root.rotation.y = Math.atan2(0.81, -0.13);
  group.add(bikeOwner.root);
  addLocalCollider(-0.3, -1.2, 2.2, 1.5);

  // Characters 3 & 4: Two People Talking to Each Other near Left Dispenser
  const talkerA = buildHuman(
    {
      skinColor: 0xa46b48,
      shirtColor: 0xfef3c7,
      shirtAccentColor: 0xd97706,
      pantsColor: 0x27272a,
      shoeColor: 0x3f2e21,
      hairColor: 0x111827,
      hasBeard: true,
      heightScale: 1.0,
    },
    0.7,
  );
  talkerA.root.position.set(-4.95, PAD_TOP_Y, 2.45);
  talkerA.root.rotation.y = Math.PI * 0.42;
  group.add(talkerA.root);

  const talkerB = buildHuman(
    {
      skinColor: 0xd2996c,
      shirtColor: 0x0f766e,
      shirtAccentColor: 0x115e59,
      pantsColor: 0x57534e,
      shoeColor: 0x18181b,
      hairColor: 0x1c1917,
      heightScale: 0.98,
    },
    2.4,
  );
  talkerB.root.position.set(-3.88, PAD_TOP_Y, 2.68);
  talkerB.root.rotation.y = -Math.PI * 0.58;
  group.add(talkerB.root);
  addLocalCollider(-4.4, 2.55, 2.0, 1.3);

  // Character 5: Second Uniformed Petrol Pump Worker at Right Dispenser
  const workerRight = buildHuman(
    {
      skinColor: 0x9c6240,
      shirtColor: 0xf97316,
      shirtAccentColor: 0x1e3a8a,
      pantsColor: 0x1e3a8a,
      shoeColor: 0x18181b,
      hairColor: 0x18181b,
      headwear: 'cap_uniform',
      isUniform: true,
      heightScale: 0.99,
    },
    3.1,
  );
  workerRight.root.position.set(4.55, PAD_TOP_Y, -1.55);
  workerRight.root.rotation.y = Math.PI * 0.96;
  group.add(workerRight.root);
  addLocalCollider(4.55, -1.55, 0.9, 0.9);

  // Characters 6, 7 & 8: Three People Walking Naturally Around the Petrol Station
  const walker1Rig = buildHuman(
    {
      skinColor: 0xc88a60,
      shirtColor: 0xe2e8f0,
      shirtAccentColor: 0x94a3b8,
      pantsColor: 0x334155,
      shoeColor: 0x111827,
      hairColor: 0x18181b,
      heightScale: 1.02,
    },
    0.5,
  );
  group.add(walker1Rig.root);

  const walker2Rig = buildHuman(
    {
      skinColor: 0xab6f4a,
      shirtColor: 0xb45309,
      shirtAccentColor: 0x92400e,
      pantsColor: 0x1f2937,
      shoeColor: 0x27272a,
      hairColor: 0x18181b,
      hasBeard: true,
      heightScale: 0.97,
    },
    1.8,
  );
  group.add(walker2Rig.root);

  const walker3Rig = buildHuman(
    {
      skinColor: 0xc58c63,
      shirtColor: 0x2563eb,
      shirtAccentColor: 0x1d4ed8,
      pantsColor: 0x111827,
      shoeColor: 0x27272a,
      hairColor: 0x18181b,
      heightScale: 1.0,
    },
    3.4,
  );
  group.add(walker3Rig.root);

  const walkingAgents: WalkingAgent[] = [
    {
      rig: walker1Rig,
      waypoints: [
        [-4.2, 4.1],
        [2.2, 4.1],
        [8.4, 2.2],
        [8.4, -3.6],
        [2.2, -3.6],
        [1.8, 3.6],
      ],
      segmentIdx: 0,
      segmentT: 0,
      speed: 1.25,
      currentYaw: Math.PI / 2,
    },
    {
      rig: walker2Rig,
      waypoints: [
        [-8.8, -3.8],
        [-8.8, 3.4],
        [-2.2, 3.8],
        [-2.2, 1.4],
        [-6.6, 1.4],
        [-6.6, -3.8],
      ],
      segmentIdx: 0,
      segmentT: 0,
      speed: 1.15,
      currentYaw: 0,
    },
    {
      rig: walker3Rig,
      waypoints: [
        [9.8, 4.8],
        [9.8, -4.8],
        [2.6, -5.2],
        [-2.6, -5.2],
        [2.6, -4.4],
        [9.2, -1.2],
      ],
      segmentIdx: 0,
      segmentT: 0,
      speed: 1.1,
      currentYaw: Math.PI,
    },
  ];

  for (const w of walkingAgents) {
    const [sx, sz] = w.waypoints[0];
    w.rig.root.position.set(sx, PAD_TOP_Y, sz);
  }

  // =========================================================
  // 4B. INTERACTIVE PLAYER BIKE REFUELING NOZZLE & HOSE RIG
  // =========================================================
  const workerRightNozzle = new THREE.Group();
  workerRightNozzle.position.set(0, -0.27, 0.03);
  workerRightNozzle.visible = false;
  const wrHandle = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.045, 0.14, 0.07)),
    canopyCrimsonMat,
  );
  const wrSpout = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.012, 0.014, 0.19, 8)),
    chromeMat,
  );
  wrSpout.rotation.x = Math.PI * 0.42;
  wrSpout.position.set(0, -0.04, 0.11);
  workerRightNozzle.add(wrHandle, wrSpout);
  workerRight.rightElbow.add(workerRightNozzle);

  // Dynamic 8-segment hose connecting dispenser to nozzle tip when player refuels
  const HOSE_SEGS = 8;
  const hoseSegGeo = trackGeo(new THREE.CylinderGeometry(0.022, 0.022, 1, 6));
  const playerHoseSegs: THREE.Mesh[] = [];
  for (let i = 0; i < HOSE_SEGS; i++) {
    const seg = new THREE.Mesh(hoseSegGeo, hoseMat);
    seg.visible = false;
    group.add(seg);
    playerHoseSegs.push(seg);
  }

  let playerRefuelActive = false;
  const _bikeLocalPos = new THREE.Vector3();
  const _hoseStart = new THREE.Vector3();
  const _hoseEnd = new THREE.Vector3();
  const _hoseP1 = new THREE.Vector3();
  const _hoseP2 = new THREE.Vector3();
  const _hoseDir = new THREE.Vector3();
  const _hoseMid = new THREE.Vector3();
  const _upVec = new THREE.Vector3(0, 1, 0);

  const findNearestFuelBay = (wx: number, wz: number): FuelBayMatch => {
    let bestDist = Infinity;
    let bestX = STATION_X + 4.5;
    let bestZ = STATION_Z - 2.55;
    for (let i = 0; i < openFuelBays.length; i++) {
      const bx = STATION_X + openFuelBays[i][0];
      const bz = STATION_Z + openFuelBays[i][1];
      const d = Math.hypot(wx - bx, wz - bz);
      if (d < bestDist) {
        bestDist = d;
        bestX = bx;
        bestZ = bz;
      }
    }
    return {
      stationId,
      stationName,
      bayX: bestX,
      bayZ: bestZ,
      distance: bestDist,
    };
  };

  const setPlayerRefuelState = (
    active: boolean,
    bikeWorldX: number,
    bikeWorldY: number,
    bikeWorldZ: number,
  ) => {
    playerRefuelActive = active;
    _bikeLocalPos.set(
      bikeWorldX - STATION_X,
      Math.max(PAD_TOP_Y + 0.85, bikeWorldY + 0.94),
      bikeWorldZ - STATION_Z,
    );
  };

  // =========================================================
  // 5. NATURAL CHARACTER ANIMATION UPDATE LOOP
  // =========================================================
  const animateIdleTalker = (rig: HumanRig, elapsed: number, speakingBias: number) => {
    const t = elapsed + rig.phaseOffset;
    const breath = Math.sin(t * 2.1);
    const speakWave = Math.sin(t * 1.4 + speakingBias);
    const isSpeaking = speakWave > -0.1;

    rig.hips.position.y = 0.88 + breath * 0.008;
    rig.hips.rotation.z = Math.sin(t * 0.85) * 0.025;
    rig.torso.rotation.x = 0.03 + breath * 0.015;
    rig.torso.rotation.y = Math.sin(t * 1.1) * 0.06;

    rig.head.rotation.y = Math.sin(t * 1.5) * 0.14;
    rig.head.rotation.x = isSpeaking ? Math.sin(t * 4.2) * 0.07 : Math.sin(t * 2.4) * 0.09;

    if (isSpeaking) {
      rig.rightShoulder.rotation.x = -0.58 + Math.sin(t * 3.8) * 0.22;
      rig.rightShoulder.rotation.z = -0.14;
      rig.rightElbow.rotation.x = -0.95 + Math.cos(t * 4.4) * 0.25;

      rig.leftShoulder.rotation.x = -0.35 + Math.cos(t * 3.1) * 0.14;
      rig.leftShoulder.rotation.z = 0.12;
      rig.leftElbow.rotation.x = -0.82 + Math.sin(t * 3.5) * 0.18;
    } else {
      rig.rightShoulder.rotation.x = -0.12 + breath * 0.03;
      rig.rightShoulder.rotation.z = -0.08;
      rig.rightElbow.rotation.x = -0.35;

      rig.leftShoulder.rotation.x = -0.18 + breath * 0.03;
      rig.leftShoulder.rotation.z = 0.08;
      rig.leftElbow.rotation.x = -0.65;
    }

    rig.leftHip.rotation.x = 0.03;
    rig.rightHip.rotation.x = -0.03;
    rig.leftKnee.rotation.x = 0.04;
    rig.rightKnee.rotation.x = 0.04;
  };

  const animateWalker = (w: WalkingAgent, dt: number, elapsed: number) => {
    const pts = w.waypoints;
    const pA = pts[w.segmentIdx];
    const nextIdx = (w.segmentIdx + 1) % pts.length;
    const pB = pts[nextIdx];

    const dx = pB[0] - pA[0];
    const dz = pB[1] - pA[1];
    const segLen = Math.max(0.01, Math.hypot(dx, dz));

    w.segmentT += (w.speed * dt) / segLen;
    if (w.segmentT >= 1) {
      w.segmentT -= 1;
      w.segmentIdx = nextIdx;
    }

    const curA = pts[w.segmentIdx];
    const curB = pts[(w.segmentIdx + 1) % pts.length];
    const wx = curA[0] + (curB[0] - curA[0]) * w.segmentT;
    const wz = curA[1] + (curB[1] - curA[1]) * w.segmentT;
    const targetYaw = Math.atan2(curB[0] - curA[0], curB[1] - curA[1]);

    let yawDiff = targetYaw - w.currentYaw;
    while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
    while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
    w.currentYaw += yawDiff * Math.min(1, dt * 6.5);

    const rig = w.rig;
    const gait = elapsed * (w.speed * 4.3) + rig.phaseOffset;
    const stride = Math.sin(gait);
    const cosGait = Math.cos(gait);

    rig.root.position.set(wx, PAD_TOP_Y, wz);
    rig.root.rotation.y = w.currentYaw;

    rig.hips.position.y = 0.87 + Math.abs(cosGait) * 0.028;
    rig.hips.rotation.y = stride * 0.08;
    rig.torso.rotation.x = 0.05;
    rig.torso.rotation.y = -stride * 0.09;
    rig.head.rotation.y = Math.sin(elapsed * 0.7 + rig.phaseOffset) * 0.12;

    rig.leftHip.rotation.x = stride * 0.48;
    rig.rightHip.rotation.x = -stride * 0.48;
    rig.leftKnee.rotation.x = Math.max(0.04, -cosGait * 0.55);
    rig.rightKnee.rotation.x = Math.max(0.04, cosGait * 0.55);

    rig.leftShoulder.rotation.x = -stride * 0.42;
    rig.leftShoulder.rotation.z = 0.07;
    rig.leftElbow.rotation.x = -0.25 - Math.max(0, stride) * 0.25;

    rig.rightShoulder.rotation.x = stride * 0.42;
    rig.rightShoulder.rotation.z = -0.07;
    rig.rightElbow.rotation.x = -0.25 - Math.max(0, -stride) * 0.25;
  };

  const update = (dt: number, elapsed: number, timeOfDay: TimeOfDay) => {
    const isNight = timeOfDay === 'night';
    const isSunset = timeOfDay === 'sunset';
    canopyLedMat.emissiveIntensity = isNight ? 1.95 : isSunset ? 1.25 : 0.35;
    canopyFloorGlowMat.opacity = isNight ? 0.48 : isSunset ? 0.22 : 0.0;
    canopyLight.intensity = isNight ? 20 : isSunset ? 8.5 : 0;
    officeGlassMat.emissiveIntensity = isNight ? 1.05 : isSunset ? 0.55 : 0.1;
    signFaceMatPetrol.emissiveIntensity = isNight ? 1.15 : isSunset ? 0.82 : 0.35;
    totemSignMat.emissiveIntensity = isNight ? 1.1 : isSunset ? 0.85 : 0.4;
    reflectiveStripeMat.emissiveIntensity = isNight ? 0.65 : isSunset ? 0.3 : 0.05;
    bayBorderMat.opacity = 0.45 + 0.25 * Math.sin(elapsed * 3.2);

    const wt = elapsed + workerRefuel.phaseOffset;
    workerRefuel.hips.position.y = 0.88 + Math.sin(wt * 2.0) * 0.007;
    workerRefuel.torso.rotation.x = 0.12 + Math.sin(wt * 1.4) * 0.025;
    workerRefuel.torso.rotation.y = Math.sin(wt * 0.75) * 0.08;
    workerRefuel.head.rotation.y = Math.sin(wt * 0.8) * 0.38;
    workerRefuel.head.rotation.x = 0.12 + Math.sin(wt * 1.6) * 0.05;
    workerRefuel.rightShoulder.rotation.x = -0.78 + Math.sin(wt * 2.4) * 0.035;
    workerRefuel.rightShoulder.rotation.z = -0.14;
    workerRefuel.rightElbow.rotation.x = -0.58 + Math.sin(wt * 2.4) * 0.04;
    workerRefuel.leftShoulder.rotation.x = -0.24 + Math.sin(wt * 1.9) * 0.08;
    workerRefuel.leftShoulder.rotation.z = 0.12;
    workerRefuel.leftElbow.rotation.x = -0.75 + Math.cos(wt * 2.2) * 0.12;

    animateIdleTalker(bikeOwner, elapsed, 2.2);
    animateIdleTalker(talkerA, elapsed, 0);
    animateIdleTalker(talkerB, elapsed, Math.PI);

    const rt = elapsed + workerRight.phaseOffset;
    if (playerRefuelActive) {
      // Attendant steps slightly beside player's bay, faces bike tank, and holds active refuel nozzle!
      const dx = _bikeLocalPos.x - workerRight.root.position.x;
      const dz = _bikeLocalPos.z - workerRight.root.position.z;
      const targetYaw = Math.atan2(dx, dz);
      const yDiff = Math.atan2(
        Math.sin(targetYaw - workerRight.root.rotation.y),
        Math.cos(targetYaw - workerRight.root.rotation.y),
      );
      workerRight.root.rotation.y += yDiff * Math.min(1, dt * 8);
      workerRight.hips.position.y = 0.88 + Math.sin(rt * 2.4) * 0.006;
      workerRight.torso.rotation.x = 0.16;
      workerRight.head.rotation.y = Math.sin(rt * 1.1) * 0.12;
      workerRight.head.rotation.x = 0.18;
      workerRight.rightShoulder.rotation.x = -0.95 + Math.sin(rt * 3.0) * 0.03;
      workerRight.rightShoulder.rotation.z = -0.1;
      workerRight.rightElbow.rotation.x = -0.52 + Math.sin(rt * 3.0) * 0.03;
      workerRight.leftShoulder.rotation.x = -0.32;
      workerRight.leftElbow.rotation.x = -0.78;
      workerRightNozzle.visible = true;

      // Nearest dispenser x (-4.5, 0, or 4.5)
      const pumpDx = _bikeLocalPos.x < -2.2 ? -4.5 : _bikeLocalPos.x > 2.2 ? 4.5 : 0;
      _hoseStart.set(pumpDx, PAD_TOP_Y + 1.35, _bikeLocalPos.z > 0 ? -0.15 : -0.75);
      _hoseEnd.set(_bikeLocalPos.x, _bikeLocalPos.y, _bikeLocalPos.z);

      // Update drooping hose segments between dispenser & player tank
      for (let i = 0; i < HOSE_SEGS; i++) {
        const t0 = i / HOSE_SEGS;
        const t1 = (i + 1) / HOSE_SEGS;
        const sag0 = Math.sin(t0 * Math.PI) * 0.45;
        const sag1 = Math.sin(t1 * Math.PI) * 0.45;
        _hoseP1.lerpVectors(_hoseStart, _hoseEnd, t0);
        _hoseP1.y -= sag0;
        _hoseP2.lerpVectors(_hoseStart, _hoseEnd, t1);
        _hoseP2.y -= sag1;

        _hoseDir.subVectors(_hoseP2, _hoseP1);
        const segLen = Math.max(0.01, _hoseDir.length());
        _hoseDir.divideScalar(segLen);
        _hoseMid.addVectors(_hoseP1, _hoseP2).multiplyScalar(0.5);

        const seg = playerHoseSegs[i];
        seg.visible = true;
        seg.position.copy(_hoseMid);
        seg.scale.set(1, segLen, 1);
        seg.quaternion.setFromUnitVectors(_upVec, _hoseDir);
      }
    } else {
      workerRightNozzle.visible = false;
      for (let i = 0; i < HOSE_SEGS; i++) {
        playerHoseSegs[i].visible = false;
      }
      const idleYaw = Math.PI * 0.96;
      const yDiff = Math.atan2(
        Math.sin(idleYaw - workerRight.root.rotation.y),
        Math.cos(idleYaw - workerRight.root.rotation.y),
      );
      workerRight.root.rotation.y += yDiff * Math.min(1, dt * 6);
      workerRight.hips.position.y = 0.88 + Math.sin(rt * 1.9) * 0.006;
      workerRight.hips.rotation.z = Math.sin(rt * 0.65) * 0.02;
      workerRight.torso.rotation.x = 0.02;
      workerRight.head.rotation.y = Math.sin(rt * 0.55) * 0.32;
      workerRight.head.rotation.x = Math.sin(rt * 1.2) * 0.05;
      workerRight.leftShoulder.rotation.x = -0.15;
      workerRight.leftShoulder.rotation.z = 0.09;
      workerRight.leftElbow.rotation.x = -0.62;
      workerRight.rightShoulder.rotation.x = -0.12 + Math.sin(rt * 0.9) * 0.06;
      workerRight.rightShoulder.rotation.z = -0.09;
      workerRight.rightElbow.rotation.x = -0.32;
    }

    for (let i = 0; i < walkingAgents.length; i++) {
      animateWalker(walkingAgents[i], dt, elapsed);
    }
  };

  const dispose = () => {
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
  };

  return {
    id: stationId,
    name: stationName,
    group,
    padBounds: {
      minX: STATION_X - 14,
      maxX: STATION_X + 14,
      minZ: STATION_Z - 9.25,
      maxZ: STATION_Z + 9.75,
    },
    findNearestFuelBay,
    setPlayerRefuelState,
    update,
    dispose,
  };
}

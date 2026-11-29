import * as THREE from 'three';
import type { CityTextureSet } from './CityTextures';
import {
  buildIndianPetrolStation,
  type FuelBayMatch,
  type PetrolStationContext,
} from './PetrolStationScene';
import { buildCityExpansionAndLife, type PlayerLifeContext } from './CityPropsAndLife';

export type { FuelBayMatch };
export type TimeOfDay = 'sunrise' | 'day' | 'sunset' | 'night';
export type WeatherMode = 'clear' | 'rain' | 'fog';

export interface CityCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY?: number;
  maxY?: number;
}

export interface CityLandmark {
  id: string;
  label: string;
  shortLabel: string;
  x: number;
  z: number;
  color: string;
}

export type TrafficKind = 'car' | 'suv' | 'bus' | 'truck' | 'bike' | 'auto';

export interface TrafficBlip {
  x: number;
  z: number;
  kind: TrafficKind;
}

interface DentTarget {
  mesh: THREE.Object3D;
  basePos: THREE.Vector3;
  baseRot: THREE.Euler;
  tiltAxis: 'x' | 'z';
  tiltSign: number;
}

interface TrafficAgent {
  group: THREE.Group;
  chassisGroup: THREE.Group;
  kind: TrafficKind;
  axis: 'x' | 'z';
  dir: 1 | -1;
  laneCoord: number; // fixed z if axis==='x', fixed x if axis==='z'
  posAlong: number; // x if axis==='x', z if axis==='z'
  minBound: number;
  maxBound: number;
  cruiseSpeed: number;
  currentSpeed: number;
  halfLen: number;
  halfWid: number;
  wheels: THREE.Object3D[];
  headMat: THREE.MeshStandardMaterial;
  brakeMat: THREE.MeshStandardMaterial;
  leftIndMat: THREE.MeshStandardMaterial;
  rightIndMat: THREE.MeshStandardMaterial;
  scratchMat: THREE.MeshBasicMaterial;
  dentTargets: DentTarget[];
  damageLevel: number;
  hitShake: number;
  hazardTimer: number;
  suspHeave: number;
  suspPitch: number;
  suspPhase: number;
  turnSide: -1 | 0 | 1;
}

interface TrafficSignalNode {
  ix: number;
  iz: number;
  nsRed: THREE.MeshBasicMaterial;
  nsAmber: THREE.MeshBasicMaterial;
  nsGreen: THREE.MeshBasicMaterial;
  ewRed: THREE.MeshBasicMaterial;
  ewAmber: THREE.MeshBasicMaterial;
  ewGreen: THREE.MeshBasicMaterial;
  phaseOffset: number;
  isNsGreen: boolean;
  isEwGreen: boolean;
}

export interface InteractivePlaceMatch {
  id: 'showroom' | 'dhaba' | 'railway-station';
  title: string;
  subtitle: string;
  actionLabel: string;
  distance: number;
}

export interface IndianCityWorld {
  group: THREE.Group;
  landmarks: CityLandmark[];
  getGroundHeightAt: (x: number, z: number, currentY: number) => number;
  getZoneNameAt: (x: number, z: number, y: number) => string;
  findNearestFuelBay: (x: number, z: number) => FuelBayMatch;
  findNearestInteractivePlace: (x: number, z: number) => InteractivePlaceMatch | null;
  getEnvironmentDistances: (x: number, y: number, z: number) => {
    nearestTrafficDist: number;
    trainDist: number;
  };
  setPlayerRefuelState: (
    stationId: string | null,
    active: boolean,
    bikeX: number,
    bikeY: number,
    bikeZ: number,
  ) => void;
  resolveCollision: (
    x: number,
    y: number,
    z: number,
    radius: number,
    impactSpeedKmh?: number,
  ) => { x: number; z: number; collided: boolean; hitDynamic: boolean };
  getTrafficBlips: () => TrafficBlip[];
  update: (
    dt: number,
    elapsed: number,
    timeOfDay: TimeOfDay,
    weather: WeatherMode,
    playerPos?: { x: number; y: number; z: number; speedKmh?: number; hornActive?: boolean },
  ) => void;
  dispose: () => void;
}

const _dummy = new THREE.Object3D();
const WORLD_LIMIT = 760;

function addBoxCollider(
  colliders: CityCollider[],
  cx: number,
  cz: number,
  w: number,
  d: number,
  minY = 0,
  maxY = 80,
) {
  colliders.push({
    minX: cx - w / 2,
    maxX: cx + w / 2,
    minZ: cz - d / 2,
    maxZ: cz + d / 2,
    minY,
    maxY,
  });
}

function isOnRoadCorridor(x: number, z: number): boolean {
  if (Math.abs(x) > 265 || Math.abs(z) > 265) return true; // Countryside, villages, tunnel & railway outer zone
  if (Math.abs(z) < 16) return true; // Main Express Highway
  if (Math.abs(x) < 14) return true; // Central Avenue
  if (Math.abs(x + 120) < 13 || Math.abs(x - 120) < 13) return true; // West/East Ave
  if (Math.abs(z + 120) < 13 || Math.abs(z - 120) < 13) return true; // North/South Ring
  if (Math.abs(x + 240) < 12 || Math.abs(x - 240) < 12) return true;
  if (Math.abs(z + 240) < 12 || Math.abs(z - 240) < 12) return true;
  if (Math.abs(z + 56) < 13) return true; // Full Flyover + Ground Connectors corridor
  if (x > 146 && x < 204) return true; // River canal corridor
  if (x > -108 && x < -20 && z > 18 && z < 108) return true; // Central Park
  if (x > -68 && x < -24 && z > 12 && z < 38) return true; // Bharat Fuel
  if (x > 24 && x < 68 && z > 12 && z < 38) return true; // Highway Dhaba
  if (x > -72 && x < -24 && z > -38 && z < -12) return true; // Market Hub West
  if (x > 10 && x < 38 && z > -40 && z < -12) return true; // Bharat Superbike Showroom
  if (x > 38 && x < 74 && z > -38 && z < -12) return true; // Market Hub East
  if (x > -204 && x < -152 && z > -94 && z < -62) return true; // Grand Bharat Mall
  if (x > -204 && x < -152 && z > 40 && z < 88) return true; // City Care Hospital
  if (x > 38 && x < 96 && z > 150 && z < 198) return true; // Sunrise Public School
  if (x > 40 && x < 90 && z > -198 && z < -152) return true; // Royal Palace Hotel
  if (x > -90 && x < -38 && z > -196 && z < -154) return true; // ISBT Bus Terminal
  return false;
}

export function buildIndianCity(
  textures: CityTextureSet,
  isSoftwareGl: boolean,
): IndianCityWorld {
  const group = new THREE.Group();
  const colliders: CityCollider[] = [];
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

  // =========================================================
  // 1. BASE GROUND, PARK GRASS & ROAD NETWORK
  // =========================================================
  const baseGroundGeo = trackGeo(new THREE.PlaneGeometry(1680, 1680));
  baseGroundGeo.rotateX(-Math.PI / 2);
  const baseGroundMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.urbanGroundMap,
      normalMap: textures.urbanGroundNormal,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughness: 0.9,
      metalness: 0.05,
    }),
  );
  const baseGround = new THREE.Mesh(baseGroundGeo, baseGroundMat);
  baseGround.position.y = -0.04;
  baseGround.receiveShadow = !isSoftwareGl;
  group.add(baseGround);

  const roadMaterials: THREE.MeshStandardMaterial[] = [];

  // Asphalt road material with normal & tire-wear roughness maps
  const makeRoadMat = (repX: number, repY: number) => {
    const tex = textures.roadAsphaltMap.clone();
    tex.needsUpdate = true;
    tex.repeat.set(repX, repY);
    const nTex = textures.roadAsphaltNormal.clone();
    nTex.needsUpdate = true;
    nTex.repeat.set(repX, repY);
    const rTex = textures.roadAsphaltRoughness.clone();
    rTex.needsUpdate = true;
    rTex.repeat.set(repX, repY);
    const mat = trackMat(
      new THREE.MeshStandardMaterial({
        map: tex,
        normalMap: nTex,
        normalScale: new THREE.Vector2(0.42, 0.42),
        roughnessMap: rTex,
        roughness: 0.62,
        metalness: 0.16,
        envMapIntensity: 1.25,
      }),
    );
    roadMaterials.push(mat);
    return mat;
  };

  const addRoadStrip = (
    cx: number,
    cz: number,
    length: number,
    width: number,
    horizontal: boolean,
    y = 0,
  ) => {
    const geo = trackGeo(new THREE.PlaneGeometry(length, width));
    geo.rotateX(-Math.PI / 2);
    if (!horizontal) geo.rotateY(Math.PI / 2);
    const mat = makeRoadMat(Math.max(1, Math.round(length / 18)), 1);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(cx, y, cz);
    mesh.receiveShadow = !isSoftwareGl;
    group.add(mesh);
  };

  // Main East-West Express Highway (z = 0, width 20m, stretches into countryside & Aravalli West Tunnel)
  addRoadStrip(0, 0, 1520, 20, true, 0.0);
  // North-South Central Avenue (x = 0, width 16m, runs through Shivalik Tunnel into countryside)
  addRoadStrip(0, 0, 1520, 16, false, 0.004);
  // West & East Avenues (x = -120, +120)
  addRoadStrip(-120, 0, 1132, 14, false, 0.003);
  addRoadStrip(120, 0, 1132, 14, false, 0.003);
  // North & South Ring Roads (z = -120, +120)
  addRoadStrip(0, -120, 1132, 14, true, 0.003);
  addRoadStrip(0, 120, 1132, 14, true, 0.003);
  // Outer Metro Loop (x = ±240, z = ±240)
  addRoadStrip(0, -240, 1132, 12, true, 0.002);
  addRoadStrip(0, 240, 1132, 12, true, 0.002);
  addRoadStrip(-240, 0, 1132, 12, false, 0.002);
  addRoadStrip(240, 0, 1132, 12, false, 0.002);
  // Countryside Perimeter Highway (x = ±360, z = ±360)
  addRoadStrip(0, -360, 1132, 11, true, 0.001);
  addRoadStrip(0, 360, 1132, 11, true, 0.001);
  addRoadStrip(-360, 0, 1132, 11, false, 0.001);
  addRoadStrip(360, 0, 1132, 11, false, 0.001);
  // Outer Countryside Express Loop (x = ±560, z = ±560)
  addRoadStrip(0, -560, 1132, 11, true, 0.001);
  addRoadStrip(0, 560, 1132, 11, true, 0.001);
  addRoadStrip(-560, 0, 1132, 11, false, 0.001);
  addRoadStrip(560, 0, 1132, 11, false, 0.001);

  // Concrete Highway Medians with Red-White Painted Curbs (broken at intersections)
  const makeCurbMat = (repeatCount: number) => {
    const tex = textures.redWhiteCurbMap.clone();
    tex.needsUpdate = true;
    tex.repeat.set(Math.max(1, repeatCount), 1);
    return trackMat(
      new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.58,
        metalness: 0.08,
      }),
    );
  };
  const medianSegments: [number, number, number, number][] = [
    [-180, 0, 96, 0.9],
    [-60, 0, 96, 0.9],
    [60, 0, 96, 0.9],
    [175, 0, 82, 0.9],
  ];
  for (const [mx, mz, mw, md] of medianSegments) {
    const mGeo = trackGeo(new THREE.BoxGeometry(mw, 0.28, md));
    const mesh = new THREE.Mesh(mGeo, makeCurbMat(Math.round(mw / 2)));
    mesh.position.set(mx, 0.14, mz);
    group.add(mesh);
  }

  // Raised Sidewalks & Red-White Painted Curbs along Main Expressway & Central Avenue
  const sidewalkMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.forecourtMap,
      normalMap: textures.forecourtNormal,
      color: 0xdbe3ec,
      roughness: 0.72,
    }),
  );
  const curbGeoCache = new Map<string, THREE.MeshStandardMaterial>();
  const getCurbMatForLen = (len: number) => {
    const rep = Math.max(1, Math.round(len / 2));
    const key = String(rep);
    let m = curbGeoCache.get(key);
    if (!m) {
      m = makeCurbMat(rep);
      curbGeoCache.set(key, m);
    }
    return m;
  };
  const addSidewalkSpan = (x1: number, x2: number, zCenter: number, depth: number) => {
    const len = x2 - x1;
    const cx = (x1 + x2) / 2;
    const walk = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(len, 0.11, depth)), sidewalkMat);
    walk.position.set(cx, 0.045, zCenter);
    walk.receiveShadow = !isSoftwareGl;
    const curb = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(len, 0.14, 0.28)),
      getCurbMatForLen(len),
    );
    const curbOffset = zCenter < 0 ? depth / 2 - 0.14 : -(depth / 2 - 0.14);
    curb.position.set(cx, 0.06, zCenter + curbOffset);
    group.add(walk, curb);
  };
  const addSidewalkSpanNS = (z1: number, z2: number, xCenter: number, width: number) => {
    const len = z2 - z1;
    const cz = (z1 + z2) / 2;
    const walk = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(width, 0.11, len)), sidewalkMat);
    walk.position.set(xCenter, 0.045, cz);
    walk.receiveShadow = !isSoftwareGl;
    const curb = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.28, 0.14, len)),
      getCurbMatForLen(len),
    );
    const curbOffset = xCenter < 0 ? width / 2 - 0.14 : -(width / 2 - 0.14);
    curb.position.set(xCenter + curbOffset, 0.06, cz);
    group.add(walk, curb);
  };
  // North Highway Sidewalks (z = -12.4, clear of Bharat Superbike Showroom entrance 16..32)
  addSidewalkSpan(-228, -132, -12.4, 4.0);
  addSidewalkSpan(-108, -14, -12.4, 4.0);
  addSidewalkSpan(32, 108, -12.4, 4.0);
  addSidewalkSpan(132, 152, -12.4, 4.0);
  // South Highway Sidewalks (clear of Petrol Station -60..-32 and Dhaba 34..58)
  addSidewalkSpan(-228, -132, 12.4, 4.0);
  addSidewalkSpan(-108, -62, 12.4, 4.0);
  addSidewalkSpan(-30, -14, 12.4, 4.0);
  addSidewalkSpan(14, 34, 12.4, 4.0);
  addSidewalkSpan(58, 108, 12.4, 4.0);
  addSidewalkSpan(132, 152, 12.4, 4.0);
  // East Highway Sidewalks flanking Bharat Fuel East (286, 23)
  addSidewalkSpan(254, 326, -12.4, 4.0);
  addSidewalkSpan(254, 270, 12.4, 4.0);
  addSidewalkSpan(302, 326, 12.4, 4.0);
  // Central Avenue Sidewalks (clear of intersections & Flyover Underpass)
  for (const sx of [-9.6, 9.6]) {
    addSidewalkSpanNS(-108, -64, sx, 2.8);
    addSidewalkSpanNS(-48, -14, sx, 2.8);
    addSidewalkSpanNS(14, 108, sx, 2.8);
  }

  // Zebra Crosswalk Stripes at Major 4-Way Intersections (0,0), (±120,0), (0,±120)
  const crossMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.72,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  const crossGeoEW = trackGeo(new THREE.PlaneGeometry(3.1, 0.62));
  crossGeoEW.rotateX(-Math.PI / 2);
  const crossGeoNS = trackGeo(new THREE.PlaneGeometry(0.62, 3.1));
  crossGeoNS.rotateX(-Math.PI / 2);
  const crosswalkJunctions: [number, number, number, number][] = [
    [0, 0, 10.6, 12.0],
    [-120, 0, 9.4, 12.0],
    [120, 0, 9.4, 12.0],
    [0, -120, 10.6, 9.4],
    [0, 120, 10.6, 9.4],
  ];
  for (const [jx, jz, offX, offZ] of crosswalkJunctions) {
    for (let zOff = -(offZ - 3.6); zOff <= offZ - 3.6; zOff += 1.45) {
      const cW = new THREE.Mesh(crossGeoEW, crossMat);
      cW.position.set(jx - offX, 0.008, jz + zOff);
      const cE = new THREE.Mesh(crossGeoEW, crossMat);
      cE.position.set(jx + offX, 0.008, jz + zOff);
      group.add(cW, cE);
    }
    for (let xOff = -(offX - 4.2); xOff <= offX - 4.2; xOff += 1.45) {
      const cN = new THREE.Mesh(crossGeoNS, crossMat);
      cN.position.set(jx + xOff, 0.008, jz - offZ);
      const cS = new THREE.Mesh(crossGeoNS, crossMat);
      cS.position.set(jx + xOff, 0.008, jz + offZ);
      group.add(cN, cS);
    }
  }

  // =========================================================
  // 2. FIXED & EXTENDED ELEVATED FLYOVER + UNDERPASS (z = -56)
  // =========================================================
  const flyDeckMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.78, metalness: 0.14 }),
  );
  const barrierMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.58, metalness: 0.18 }),
  );
  const flyParapetStripMat = getCurbMatForLen(120);
  const flyRampParapetMat = getCurbMatForLen(30);
  const flyDeckRoadMat = makeRoadMat(22, 1);
  const flyRampRoadMat = makeRoadMat(4, 1);

  const FLY_Z = -56;
  const FLY_W = 11.2;
  const FLY_H = 6.2;
  const FLY_WEST_START = -202;
  const FLY_DECK_WEST = -142;
  const FLY_DECK_EAST = 254;
  const FLY_EAST_END = 314;
  const RAMP_RUN = 60;

  // Ground-level Expressway Connectors tying Flyover Ramps into Outer Loop (x=-240) & Countryside Hwy (x=360)
  addRoadStrip(-224, FLY_Z, 48, FLY_W, true, 0.004);
  addRoadStrip(339, FLY_Z, 54, FLY_W, true, 0.004);

  // Elevated Viaduct Deck (-142 to +254, cleanly spanning x=-120, x=0, x=+120, River x=175, x=+240)
  const deckLen = FLY_DECK_EAST - FLY_DECK_WEST;
  const deckCx = (FLY_DECK_WEST + FLY_DECK_EAST) / 2;
  const deckSlabGeo = trackGeo(new THREE.BoxGeometry(deckLen, 0.58, FLY_W));
  const deckSlab = new THREE.Mesh(deckSlabGeo, flyDeckMat);
  deckSlab.position.set(deckCx, FLY_H - 0.29, FLY_Z);
  deckSlab.castShadow = !isSoftwareGl;
  deckSlab.receiveShadow = !isSoftwareGl;
  // Architectural tapered box-girder spine under deck (keeps >4.85m clear headroom above cross streets)
  const deckGirderGeo = trackGeo(new THREE.BoxGeometry(deckLen, 0.68, FLY_W * 0.58));
  const deckGirder = new THREE.Mesh(deckGirderGeo, barrierMat);
  deckGirder.position.set(deckCx, FLY_H - 0.92, FLY_Z);
  group.add(deckSlab, deckGirder);

  const deckRoadGeo = trackGeo(new THREE.PlaneGeometry(deckLen, FLY_W - 0.85));
  deckRoadGeo.rotateX(-Math.PI / 2);
  const deckRoad = new THREE.Mesh(deckRoadGeo, flyDeckRoadMat);
  deckRoad.position.set(deckCx, FLY_H + 0.015, FLY_Z);
  deckRoad.receiveShadow = !isSoftwareGl;
  group.add(deckRoad);

  // Crash Guardrails + Red-White Reflective Safety Strips on Flat Deck
  const railSideGeo = trackGeo(new THREE.BoxGeometry(deckLen, 0.88, 0.44));
  const railN = new THREE.Mesh(railSideGeo, barrierMat);
  railN.position.set(deckCx, FLY_H + 0.44, FLY_Z - FLY_W / 2 + 0.22);
  const railS = new THREE.Mesh(railSideGeo, barrierMat);
  railS.position.set(deckCx, FLY_H + 0.44, FLY_Z + FLY_W / 2 - 0.22);
  const railTopGeo = trackGeo(new THREE.BoxGeometry(deckLen, 0.16, 0.48));
  const railTopN = new THREE.Mesh(railTopGeo, flyParapetStripMat);
  railTopN.position.set(deckCx, FLY_H + 0.92, FLY_Z - FLY_W / 2 + 0.22);
  const railTopS = new THREE.Mesh(railTopGeo, flyParapetStripMat);
  railTopS.position.set(deckCx, FLY_H + 0.92, FLY_Z + FLY_W / 2 - 0.22);
  group.add(railN, railS, railTopN, railTopS);

  // West & East Smooth Approach Ramps (NO blocking colliders in the driving lane!)
  const rampLen = Math.hypot(RAMP_RUN, FLY_H);
  const rampAngle = Math.atan2(FLY_H, RAMP_RUN);
  const yellowHazardMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.42 }));

  const buildRamp = (side: -1 | 1) => {
    const rampPivot = new THREE.Group();
    const cx = side === -1 ? (FLY_WEST_START + FLY_DECK_WEST) / 2 : (FLY_DECK_EAST + FLY_EAST_END) / 2;
    rampPivot.position.set(cx, FLY_H / 2, FLY_Z);
    rampPivot.rotation.z = side === -1 ? rampAngle : -rampAngle;

    const rSlabGeo = trackGeo(new THREE.BoxGeometry(rampLen, 0.56, FLY_W));
    const rSlab = new THREE.Mesh(rSlabGeo, flyDeckMat);
    rSlab.position.y = -0.28;
    rSlab.receiveShadow = !isSoftwareGl;
    rSlab.castShadow = !isSoftwareGl;
    const rGirder = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(rampLen, 0.52, FLY_W * 0.58)),
      barrierMat,
    );
    rGirder.position.y = -0.78;
    rampPivot.add(rSlab, rGirder);

    const rSurfaceGeo = trackGeo(new THREE.PlaneGeometry(rampLen, FLY_W - 0.85));
    rSurfaceGeo.rotateX(-Math.PI / 2);
    const rSurface = new THREE.Mesh(rSurfaceGeo, flyRampRoadMat);
    rSurface.position.y = 0.015;
    rSurface.receiveShadow = !isSoftwareGl;
    rampPivot.add(rSurface);

    const rRailGeo = trackGeo(new THREE.BoxGeometry(rampLen, 0.84, 0.42));
    const rRailN = new THREE.Mesh(rRailGeo, barrierMat);
    rRailN.position.set(0, 0.42, -FLY_W / 2 + 0.21);
    const rRailS = new THREE.Mesh(rRailGeo, barrierMat);
    rRailS.position.set(0, 0.42, FLY_W / 2 - 0.21);
    const rTopGeo = trackGeo(new THREE.BoxGeometry(rampLen, 0.16, 0.46));
    const rTopN = new THREE.Mesh(rTopGeo, flyRampParapetMat);
    rTopN.position.set(0, 0.88, -FLY_W / 2 + 0.21);
    const rTopS = new THREE.Mesh(rTopGeo, flyRampParapetMat);
    rTopS.position.set(0, 0.88, FLY_W / 2 - 0.21);
    rampPivot.add(rRailN, rRailS, rTopN, rTopS);

    group.add(rampPivot);

    // Ramp Entry Safety Bollards outside driving lanes (never blocking center lane)
    const entryX = side === -1 ? FLY_WEST_START + 0.4 : FLY_EAST_END - 0.4;
    for (const sZ of [-1, 1]) {
      const bollard = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.24, 0.28, 1.05, 10)),
        yellowHazardMat,
      );
      bollard.position.set(entryX, 0.52, FLY_Z + sZ * (FLY_W / 2 - 0.25));
      group.add(bollard);
    }

    // Thin outer retaining wall colliders ONLY outside the driving width so bikes never hit invisible walls on the ramp!
    addBoxCollider(colliders, cx, FLY_Z - FLY_W / 2 + 0.16, RAMP_RUN, 0.42, 0, FLY_H + 1.2);
    addBoxCollider(colliders, cx, FLY_Z + FLY_W / 2 - 0.16, RAMP_RUN, 0.42, 0, FLY_H + 1.2);

    // Concrete abutment pier under the top of each ramp
    const pierX = side === -1 ? FLY_DECK_WEST + 2 : FLY_DECK_EAST - 2;
    const pierGeo = trackGeo(new THREE.BoxGeometry(2.4, FLY_H - 0.6, FLY_W - 1.2));
    const pier = new THREE.Mesh(pierGeo, barrierMat);
    pier.position.set(pierX, (FLY_H - 0.6) / 2, FLY_Z);
    group.add(pier);
  };
  buildRamp(-1);
  buildRamp(1);

  // Flyover Concrete Support Pillars (placed cleanly between all avenues & river!)
  const pillarGeo = trackGeo(new THREE.CylinderGeometry(0.95, 1.15, FLY_H - 0.6, 12));
  const pillarCapGeo = trackGeo(new THREE.BoxGeometry(2.8, 0.9, FLY_W - 1.2));
  const pillarXs = [-102, -72, -44, -22, 22, 44, 72, 102, 146, 204, 224];
  for (const px of pillarXs) {
    const pMesh = new THREE.Mesh(pillarGeo, barrierMat);
    pMesh.position.set(px, (FLY_H - 0.6) / 2, FLY_Z);
    pMesh.castShadow = !isSoftwareGl;
    const cMesh = new THREE.Mesh(pillarCapGeo, flyDeckMat);
    cMesh.position.set(px, FLY_H - 0.9, FLY_Z);
    group.add(pMesh, cMesh);
    addBoxCollider(colliders, px, FLY_Z, 2.2, 2.2, 0, FLY_H - 0.5);
  }

  // Overhead Flyover Streetlights along the elevated deck
  const flyPoleGeo = trackGeo(new THREE.CylinderGeometry(0.08, 0.11, 5.4, 8));
  const flyArmGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.14, 1.6));
  const flyLampMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfef9c3,
      emissive: 0xffd27d,
      emissiveIntensity: 0.4,
      roughness: 0.25,
    }),
  );
  const flyLampGeo = trackGeo(new THREE.BoxGeometry(0.75, 0.12, 0.36));
  for (let lx = -132; lx <= 244; lx += 36) {
    for (const sideZ of [-1, 1] as (-1 | 1)[]) {
      const pz = FLY_Z + sideZ * (FLY_W / 2 - 0.28);
      const pole = new THREE.Mesh(flyPoleGeo, barrierMat);
      pole.position.set(lx, FLY_H + 3.1, pz);
      const arm = new THREE.Mesh(flyArmGeo, barrierMat);
      arm.position.set(lx, FLY_H + 5.7, pz - sideZ * 0.72);
      const bulb = new THREE.Mesh(flyLampGeo, flyLampMat);
      bulb.position.set(lx, FLY_H + 5.62, pz - sideZ * 1.35);
      group.add(pole, arm, bulb);
    }
  }

  // Underpass Clearance Lights at x = -120, 0, +120, +240
  const underpassLightMat = trackMat(
    new THREE.MeshBasicMaterial({ color: 0xfef08a }),
  );
  const underpassStripGeo = trackGeo(new THREE.BoxGeometry(10, 0.12, 0.4));
  for (const ux of [-120, 0, 120, 240]) {
    const strip1 = new THREE.Mesh(underpassStripGeo, underpassLightMat);
    strip1.position.set(ux, FLY_H - 0.84, FLY_Z - 3.6);
    const strip2 = new THREE.Mesh(underpassStripGeo, underpassLightMat);
    strip2.position.set(ux, FLY_H - 0.84, FLY_Z + 3.6);
    group.add(strip1, strip2);
  }

  // =========================================================
  // 3. REALISTIC TRANSLUCENT RIVER, RIVERBED, GHATS, PIERS & BOATS (x = 175)
  // =========================================================
  // Submerged Pebble & Silt Riverbed visible beneath translucent water
  const riverBedGeo = trackGeo(new THREE.PlaneGeometry(40, 1540));
  riverBedGeo.rotateX(-Math.PI / 2);
  const riverBedMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.riverBedMap,
      roughness: 0.94,
    }),
  );
  const riverBed = new THREE.Mesh(riverBedGeo, riverBedMat);
  riverBed.position.set(175, -1.92, 0);
  riverBed.receiveShadow = !isSoftwareGl;
  group.add(riverBed);

  // Submerged river boulders along the channel
  const bedBoulderGeo = trackGeo(new THREE.DodecahedronGeometry(0.75, 0));
  const bedBoulderMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.92 }));
  const bedBoulders = new THREE.InstancedMesh(bedBoulderGeo, bedBoulderMat, 40);
  for (let i = 0; i < 40; i++) {
    const bx = 158 + ((i * 11) % 34);
    const bz = -320 + i * 16;
    _dummy.position.set(bx, -1.72, bz);
    _dummy.rotation.set(i * 0.4, i * 0.8, i * 0.3);
    _dummy.scale.set(1.2, 0.48, 1.0);
    _dummy.updateMatrix();
    bedBoulders.setMatrixAt(i, _dummy.matrix);
  }
  bedBoulders.instanceMatrix.needsUpdate = true;
  bedBoulders.computeBoundingSphere();
  group.add(bedBoulders);

  // Translucent Flowing Water Surface with animated GLSL waves, current streaks & shoreline foam
  const riverUniforms = { uTime: { value: 0 } };
  const riverGeo = trackGeo(new THREE.PlaneGeometry(38.4, 1540, 28, 200));
  riverGeo.rotateX(-Math.PI / 2);
  const riverMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x0e7490,
      map: textures.waterMap,
      normalMap: textures.waterNormal,
      normalScale: new THREE.Vector2(1.15, 1.15),
      roughness: 0.05,
      metalness: 0.32,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      envMapIntensity: 2.2,
      transparent: true,
      opacity: 0.82,
    }),
  );
  riverMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = riverUniforms.uTime;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        varying float vRiverEdge;
        varying float vWaveCrest;
        varying float vStreamZ;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float edgeNorm = clamp(abs(position.x) / 19.2, 0.0, 1.0);
        float centerMask = 1.0 - smoothstep(0.68, 1.0, edgeNorm);
        float w1 = sin(position.z * 0.14 - uTime * 2.45 + position.x * 0.2) * 0.06;
        float w2 = cos(position.x * 0.46 + position.z * 0.28 - uTime * 3.25) * 0.035;
        float w3 = sin(position.z * 0.62 - uTime * 4.5 + position.x * 0.12) * 0.015;
        float disp = (w1 + w2 + w3) * centerMask;
        transformed.y += disp;
        vRiverEdge = smoothstep(0.74, 0.99, edgeNorm);
        vWaveCrest = clamp((w1 + w2) * 8.0 + 0.38, 0.0, 1.0);
        vStreamZ = position.z - uTime * 6.5;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying float vRiverEdge;
        varying float vWaveCrest;
        varying float vStreamZ;`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec3 deepWater = vec3(0.03, 0.24, 0.36);
        vec3 shallowTeal = vec3(0.09, 0.56, 0.62);
        vec3 shallowFoam = vec3(0.84, 0.95, 0.99);
        float streak = smoothstep(0.78, 0.98, sin(vStreamZ * 0.42) * 0.5 + 0.5) * 0.22;
        vec3 waterCol = mix(deepWater, shallowTeal, vRiverEdge * 0.72 + 0.28 * vWaveCrest);
        diffuseColor.rgb = mix(waterCol, diffuseColor.rgb, 0.45);
        diffuseColor.rgb = mix(diffuseColor.rgb, shallowFoam, vRiverEdge * 0.46 + pow(vWaveCrest, 3.2) * 0.14 + streak * 0.35);
        diffuseColor.a = mix(0.87, 0.62, vRiverEdge);`,
      );
  };
  const river = new THREE.Mesh(riverGeo, riverMat);
  river.position.set(175, -0.56, 0);
  river.renderOrder = 2;
  group.add(river);

  // Stone River Embankments + Stepped Indian Ghats flanking Main Bridge
  const wallMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.brickWallMap,
      normalMap: textures.brickWallNormal,
      normalScale: new THREE.Vector2(0.55, 0.55),
      color: 0x94a3b8,
      roughness: 0.85,
    }),
  );
  const ghatStepMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.82 }),
  );
  const bankSegments: [number, number][] = [
    [-750, -568],
    [-552, -368],
    [-352, -248],
    [-232, -128],
    [-112, -12],
    [12, 112],
    [128, 232],
    [248, 352],
    [368, 552],
    [568, 750],
  ];
  for (const [zA, zB] of bankSegments) {
    const len = zB - zA;
    const cz = (zA + zB) / 2;
    const wallGeo = trackGeo(new THREE.BoxGeometry(1.3, 1.9, len));
    const wLeft = new THREE.Mesh(wallGeo, wallMat);
    wLeft.position.set(155.4, -0.15, cz);
    const wRight = new THREE.Mesh(wallGeo, wallMat);
    wRight.position.set(194.6, -0.15, cz);
    group.add(wLeft, wRight);
    addBoxCollider(colliders, 155.5, cz, 1.5, len);
    addBoxCollider(colliders, 194.5, cz, 1.5, len);
  }

  // Stepped Stone River Ghats near Main Bridge (-112..-14 and 14..112)
  for (const [gZ1, gZ2] of [
    [-108, -16],
    [16, 108],
  ]) {
    const gLen = gZ2 - gZ1;
    const gCz = (gZ1 + gZ2) / 2;
    for (let step = 0; step < 3; step++) {
      const sH = 0.28;
      const sGeo = trackGeo(new THREE.BoxGeometry(0.85, sH, gLen));
      const sL = new THREE.Mesh(sGeo, ghatStepMat);
      sL.position.set(156.45 + step * 0.8, -0.25 - step * 0.25, gCz);
      const sR = new THREE.Mesh(sGeo, ghatStepMat);
      sR.position.set(193.55 - step * 0.8, -0.25 - step * 0.25, gCz);
      group.add(sL, sR);
    }
  }

  // Riverside boulders & lush tall reeds along water edge
  const rockGeo = trackGeo(new THREE.DodecahedronGeometry(0.68, 0));
  const rockMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.9 }));
  const reedGeo = trackGeo(new THREE.CylinderGeometry(0.04, 0.1, 1.15, 5));
  const reedMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.85 }));
  const bankRocks = new THREE.InstancedMesh(rockGeo, rockMat, 44);
  const bankReeds = new THREE.InstancedMesh(reedGeo, reedMat, 44);
  for (let i = 0; i < 44; i++) {
    const side = i % 2 === 0 ? 158.6 : 191.4;
    const rz = -240 + i * 11.2;
    _dummy.position.set(side + ((i % 3) - 1) * 0.25, -0.58, rz);
    _dummy.rotation.set(i * 0.5, i * 0.9, 0);
    _dummy.scale.set(1.15, 0.65, 1.35);
    _dummy.updateMatrix();
    bankRocks.setMatrixAt(i, _dummy.matrix);

    _dummy.position.set(side + (i % 2 === 0 ? 0.45 : -0.45), -0.25, rz + 2.2);
    _dummy.rotation.set(0.08 * ((i % 3) - 1), i * 0.4, 0.08);
    _dummy.scale.set(1, 0.95 + (i % 3) * 0.22, 1);
    _dummy.updateMatrix();
    bankReeds.setMatrixAt(i, _dummy.matrix);
  }
  bankRocks.instanceMatrix.needsUpdate = true;
  bankRocks.computeBoundingSphere();
  bankReeds.instanceMatrix.needsUpdate = true;
  bankReeds.computeBoundingSphere();
  group.add(bankRocks, bankReeds);

  // Concrete Bridge Water Piers + Animated Foam Wake Collars + Steel Arch Bridges
  const bridgeRedMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35, metalness: 0.6 }),
  );
  const wakeMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    }),
  );
  const waterPierGeo = trackGeo(new THREE.BoxGeometry(2.6, 2.2, 2.2));
  const wakeGeo = trackGeo(new THREE.RingGeometry(1.35, 1.95, 16));
  wakeGeo.rotateX(-Math.PI / 2);
  const riverWakeRings: THREE.Mesh[] = [];

  const bridgeZones = [
    { z: 0, w: 20.5, isMain: true },
    { z: -120, w: 14.5, isMain: false },
    { z: 120, w: 14.5, isMain: false },
    { z: -240, w: 12.5, isMain: false },
    { z: 240, w: 12.5, isMain: false },
    { z: -360, w: 11.5, isMain: false },
    { z: 360, w: 11.5, isMain: false },
    { z: -560, w: 11.5, isMain: false },
    { z: 560, w: 11.5, isMain: false },
  ];
  for (const bz of bridgeZones) {
    const bDeckGeo = trackGeo(new THREE.BoxGeometry(42, 0.6, bz.w));
    const bDeck = new THREE.Mesh(bDeckGeo, flyDeckMat);
    bDeck.position.set(175, -0.25, bz.z);
    group.add(bDeck);

    for (const px of [165, 185]) {
      const wPier = new THREE.Mesh(waterPierGeo, barrierMat);
      wPier.position.set(px, -1.1, bz.z);
      const wake = new THREE.Mesh(wakeGeo, wakeMat);
      wake.position.set(px, -0.52, bz.z);
      wake.renderOrder = 3;
      riverWakeRings.push(wake);
      group.add(wPier, wake);
    }

    // Bridge side safety guardrails
    const bRailGeo = trackGeo(new THREE.BoxGeometry(42, 1.0, 0.45));
    const bRailN = new THREE.Mesh(bRailGeo, bridgeRedMat);
    bRailN.position.set(175, 0.5, bz.z - bz.w / 2 + 0.25);
    const bRailS = new THREE.Mesh(bRailGeo, bridgeRedMat);
    bRailS.position.set(175, 0.5, bz.z + bz.w / 2 - 0.25);
    group.add(bRailN, bRailS);
    addBoxCollider(colliders, 175, bz.z - bz.w / 2 + 0.25, 42, 0.6);
    addBoxCollider(colliders, 175, bz.z + bz.w / 2 - 0.25, 42, 0.6);

    if (bz.isMain) {
      // Iconic twin red steel arch ribs + vertical suspender cables on Main Express Bridge
      const archGeo = trackGeo(new THREE.TorusGeometry(20, 0.55, 10, 32, Math.PI));
      const archN = new THREE.Mesh(archGeo, bridgeRedMat);
      archN.position.set(175, 0.2, bz.z - bz.w / 2 + 0.5);
      const archS = new THREE.Mesh(archGeo, bridgeRedMat);
      archS.position.set(175, 0.2, bz.z + bz.w / 2 - 0.5);
      group.add(archN, archS);
      for (const cableOff of [-12, -6, 0, 6, 12]) {
        const cabH = Math.sqrt(Math.max(1, 400 - cableOff * cableOff));
        const cabGeo = trackGeo(new THREE.CylinderGeometry(0.06, 0.06, cabH, 6));
        for (const sZ of [-1, 1]) {
          const cab = new THREE.Mesh(cabGeo, barrierMat);
          cab.position.set(175 + cableOff, cabH * 0.5 + 0.2, bz.z + sZ * (bz.w / 2 - 0.5));
          group.add(cab);
        }
      }
    }
  }

  // Painted Wooden Indian River Boats gently floating & bobbing on river currents
  const boatHullMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.72 }));
  const boatTrimMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.55 }));
  const boatCanopyMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.68 }));
  const boatLanternMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.8,
    }),
  );
  const riverBoats: { mesh: THREE.Group; baseX: number; baseZ: number; phase: number }[] = [];
  for (const [bx, bz, bYaw, phase] of [
    [172, -32, 0.08, 0.2],
    [179, 44, -0.1, 1.9],
    [169, 92, 0.06, 3.4],
  ] as [number, number, number, number][]) {
    const bg = new THREE.Group();
    const hull = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.1, 0.62, 6.2)), boatHullMat);
    hull.position.y = 0.08;
    const bow = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(1.05, 1.6, 4)), boatHullMat);
    bow.rotation.x = Math.PI / 2;
    bow.rotation.z = Math.PI / 4;
    bow.scale.set(1, 1, 0.45);
    bow.position.set(0, 0.14, 3.85);
    const gunwale = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.22, 0.14, 6.3)), boatTrimMat);
    gunwale.position.y = 0.4;
    const canopy = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.85, 0.12, 2.8)), boatCanopyMat);
    canopy.position.set(0, 1.48, -0.4);
    const postGeo = trackGeo(new THREE.CylinderGeometry(0.04, 0.04, 1.1, 6));
    for (const [px, pz] of [
      [-0.82, -1.65],
      [0.82, -1.65],
      [-0.82, 0.85],
      [0.82, 0.85],
    ]) {
      const post = new THREE.Mesh(postGeo, boatTrimMat);
      post.position.set(px, 0.95, pz);
      bg.add(post);
    }
    const lantern = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.14, 8, 8)), boatLanternMat);
    lantern.position.set(0, 1.32, 0.92);
    bg.add(hull, bow, gunwale, canopy, lantern);
    bg.position.set(bx, -0.58, bz);
    bg.rotation.y = bYaw;
    group.add(bg);
    riverBoats.push({ mesh: bg, baseX: bx, baseZ: bz, phase });
  }

  // =========================================================
  // 4. CENTRAL PARK (x: -104..-24, z: 22..104)
  // =========================================================
  const parkGeo = trackGeo(new THREE.PlaneGeometry(82, 82));
  parkGeo.rotateX(-Math.PI / 2);
  const parkMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.grassMap,
      normalMap: textures.grassNormal,
      normalScale: new THREE.Vector2(0.65, 0.65),
      roughness: 0.92,
    }),
  );
  const parkMesh = new THREE.Mesh(parkGeo, parkMat);
  parkMesh.position.set(-64, 0.015, 63);
  parkMesh.receiveShadow = !isSoftwareGl;
  group.add(parkMesh);

  // Park paved paths & central fountain
  const pathMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xa8a29e, roughness: 0.9 }));
  const path1Geo = trackGeo(new THREE.PlaneGeometry(80, 4.5));
  path1Geo.rotateX(-Math.PI / 2);
  const path1 = new THREE.Mesh(path1Geo, pathMat);
  path1.position.set(-64, 0.025, 63);
  const path2Geo = trackGeo(new THREE.PlaneGeometry(4.5, 80));
  path2Geo.rotateX(-Math.PI / 2);
  const path2 = new THREE.Mesh(path2Geo, pathMat);
  path2.position.set(-64, 0.026, 63);
  group.add(path1, path2);

  const fountainRing = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(4.8, 5.2, 0.65, 24)),
    barrierMat,
  );
  fountainRing.position.set(-64, 0.32, 63);
  const fountainWater = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(4.2, 4.2, 0.5, 24)),
    riverMat,
  );
  fountainWater.position.set(-64, 0.42, 63);
  const fountainSpire = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.45, 0.9, 2.2, 12)),
    barrierMat,
  );
  fountainSpire.position.set(-64, 1.1, 63);
  group.add(fountainRing, fountainWater, fountainSpire);
  addBoxCollider(colliders, -64, 63, 10, 10);

  // =========================================================
  // 5. INDIAN LANDMARKS (PETROL PUMP, DHABA, SHOPS, GANTRY)
  // =========================================================
  // A. Bharat Fuel City (-46, 23) & Bharat Fuel East (286, 23) Interactive Petrol Stations
  const petrolStation = buildIndianPetrolStation(textures, colliders, isSoftwareGl, {
    x: -46,
    z: 23,
    id: 'main-fuel',
    name: 'Bharat Fuel City',
  });
  const petrolStationEast = buildIndianPetrolStation(textures, colliders, isSoftwareGl, {
    x: 286,
    z: 23,
    id: 'east-fuel',
    name: 'Bharat Fuel East',
  });
  const petrolStations: PetrolStationContext[] = [petrolStation, petrolStationEast];
  group.add(petrolStation.group, petrolStationEast.group);

  // B. Realistic Open-Front Highway Dhaba Restaurant (46, 24)
  const dhabaGroup = new THREE.Group();
  dhabaGroup.position.set(46, 0, 24);
  const shopIntMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.shopInteriorMap,
      emissiveMap: textures.shopInteriorMap,
      emissive: 0xffe4b5,
      emissiveIntensity: 0.55,
      roughness: 0.45,
    }),
  );
  const dhabaBrickMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.brickWallMap,
      normalMap: textures.brickWallNormal,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughness: 0.78,
    }),
  );
  const dhabaBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(20, 4.6, 9.2)), dhabaBrickMat);
  dhabaBody.position.set(0, 2.3, 2.9);
  dhabaBody.castShadow = !isSoftwareGl;
  dhabaBody.receiveShadow = !isSoftwareGl;

  // Recessed glowing open tandoor/snack kitchen bay + serving counter
  const dhabaKitchenBack = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(14.5, 3.2)), shopIntMat);
  dhabaKitchenBack.position.set(0, 1.75, -1.72);
  dhabaKitchenBack.rotation.y = Math.PI;
  const dhabaCounter = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(11.5, 1.05, 0.95)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.65 })),
  );
  dhabaCounter.position.set(0, 0.52, -2.55);

  // Brick porch columns + corrugated tin overhang + hanging warm string bulbs
  const dhabaRoofAwning = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(20.6, 0.22, 5.4)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.62, metalness: 0.18 })),
  );
  dhabaRoofAwning.position.set(0, 3.65, -4.4);
  dhabaRoofAwning.rotation.x = -0.16;
  const dhabaColGeo = trackGeo(new THREE.BoxGeometry(0.45, 3.4, 0.45));
  for (const cx of [-9.4, -3.2, 3.2, 9.4]) {
    const col = new THREE.Mesh(dhabaColGeo, dhabaBrickMat);
    col.position.set(cx, 1.7, -6.5);
    dhabaGroup.add(col);
  }
  const dhabaBulbMat = trackMat(
    new THREE.MeshBasicMaterial({ color: 0xfef08a }),
  );
  const bulbSmallGeo = trackGeo(new THREE.SphereGeometry(0.11, 8, 8));
  for (let bx = -8; bx <= 8; bx += 2.66) {
    const b = new THREE.Mesh(bulbSmallGeo, dhabaBulbMat);
    b.position.set(bx, 3.18, -6.65);
    dhabaGroup.add(b);
  }

  const dhabaSignMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.dhabaSignMap,
      emissiveMap: textures.dhabaSignMap,
      emissive: 0xffffff,
      emissiveIntensity: 0.72,
    }),
  );
  const dhabaSign = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(14.5, 1.85)), dhabaSignMat);
  dhabaSign.position.set(0, 4.9, -1.74);
  dhabaSign.rotation.y = Math.PI;
  dhabaGroup.add(dhabaBody, dhabaKitchenBack, dhabaCounter, dhabaRoofAwning, dhabaSign);
  group.add(dhabaGroup);
  addBoxCollider(colliders, 46, 26, 20.6, 11.4);

  // C. Realistic 3D Recessed Indian Market Shop Rows (-48, -24) and (52, -24)
  const marketSignMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.marketSignMap,
      emissiveMap: textures.marketSignMap,
      emissive: 0xffffff,
      emissiveIntensity: 0.68,
    }),
  );
  const shutterMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.shutterMap,
      roughness: 0.48,
      metalness: 0.45,
    }),
  );
  const concretePlinthMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.8 }));
  const steelPoleMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.8, roughness: 0.3 }));
  const acBoxMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.5 }));
  const waterTankMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.55 }));
  const marketAwningColors = [0xdc2626, 0x0284c7, 0xd97706];

  for (const mx of [-48, 52]) {
    // Raised shop verandah step + upper story + core back building
    const shopVerandah = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(26.6, 0.24, 3.2)),
      concretePlinthMat,
    );
    shopVerandah.position.set(mx, 0.12, -18.2);
    const shopBack = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(26, 3.4, 7.6)),
      trackMat(new THREE.MeshStandardMaterial({ map: textures.apartmentMap, roughness: 0.85 })),
    );
    shopBack.position.set(mx, 1.7, -25.2);
    shopBack.castShadow = !isSoftwareGl;
    const upperFloor = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(26, 2.3, 10)),
      trackMat(new THREE.MeshStandardMaterial({ map: textures.apartmentMap, roughness: 0.82 })),
    );
    upperFloor.position.set(mx, 4.55, -24);
    upperFloor.castShadow = !isSoftwareGl;
    group.add(shopVerandah, shopBack, upperFloor);
    addBoxCollider(colliders, mx, -24, 26.4, 10.4);

    // Rooftop Indian Black Water Tanks + Outdoor AC Units
    const rTankGeo = trackGeo(new THREE.CylinderGeometry(0.7, 0.7, 1.15, 10));
    const rTankL = new THREE.Mesh(rTankGeo, waterTankMat);
    rTankL.position.set(mx - 8.5, 6.28, -24.5);
    const rTankR = new THREE.Mesh(rTankGeo, waterTankMat);
    rTankR.position.set(mx + 8.5, 6.28, -24.5);
    const acGeo = trackGeo(new THREE.BoxGeometry(0.95, 0.62, 0.42));
    const ac1 = new THREE.Mesh(acGeo, acBoxMat);
    ac1.position.set(mx - 6, 4.1, -18.8);
    const ac2 = new THREE.Mesh(acGeo, acBoxMat);
    ac2.position.set(mx + 6, 4.1, -18.8);
    group.add(rTankL, rTankR, ac1, ac2);

    // Pillar Dividers separating the 3 Recessed Open Shop Bays
    const divWallGeo = trackGeo(new THREE.BoxGeometry(0.65, 3.4, 2.6));
    for (let d = 0; d <= 3; d++) {
      const dx = mx - 12.65 + d * 8.43;
      const pillar = new THREE.Mesh(divWallGeo, concretePlinthMat);
      pillar.position.set(dx, 1.7, -20.1);
      group.add(pillar);
    }

    // 3 Detailed Open Ground-Floor Shops with lit shelves, counters, rolled shutters, strut awnings & hanging bulbs
    for (let s = 0; s < 3; s++) {
      const sx = mx - 8.4 + s * 8.4;
      const litBackdrop = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(7.2, 2.95)), shopIntMat);
      litBackdrop.position.set(sx, 1.65, -21.35);
      // Half-rolled corrugated steel shutter tucked under the lintel
      const halfShutter = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.3, 0.75, 0.14)), shutterMat);
      halfShutter.position.set(sx, 2.95, -19.05);
      // Display counter & colorful snack rack on verandah
      const counter = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(4.4, 0.96, 0.75)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.65 })),
      );
      counter.position.set(sx - 0.6, 0.72, -19.3);
      const awning = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(7.6, 0.14, 2.2)),
        trackMat(
          new THREE.MeshStandardMaterial({
            color: marketAwningColors[(s + (mx > 0 ? 1 : 0)) % marketAwningColors.length],
            roughness: 0.68,
          }),
        ),
      );
      awning.position.set(sx, 3.22, -17.95);
      awning.rotation.x = 0.22;
      const strutGeo = trackGeo(new THREE.CylinderGeometry(0.035, 0.035, 2.95, 6));
      const strutL = new THREE.Mesh(strutGeo, steelPoleMat);
      strutL.position.set(sx - 3.6, 1.5, -17.15);
      const strutR = new THREE.Mesh(strutGeo, steelPoleMat);
      strutR.position.set(sx + 3.6, 1.5, -17.15);
      const bulb1 = new THREE.Mesh(bulbSmallGeo, dhabaBulbMat);
      bulb1.position.set(sx - 1.6, 2.86, -17.5);
      const bulb2 = new THREE.Mesh(bulbSmallGeo, dhabaBulbMat);
      bulb2.position.set(sx + 1.6, 2.86, -17.5);
      group.add(litBackdrop, halfShutter, counter, awning, strutL, strutR, bulb1, bulb2);
    }

    const shopSign = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(16, 1.8)), marketSignMat);
    shopSign.position.set(mx, 4.75, -18.92);
    group.add(shopSign);
  }

  // D. Expressway Highway Gantry Signboard (x = 32, z = 0)
  const gantryMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.7, roughness: 0.35 }),
  );
  const gPoleGeo = trackGeo(new THREE.CylinderGeometry(0.28, 0.32, 7.6, 10));
  const gPoleN = new THREE.Mesh(gPoleGeo, gantryMat);
  gPoleN.position.set(32, 3.8, -10.8);
  const gPoleS = new THREE.Mesh(gPoleGeo, gantryMat);
  gPoleS.position.set(32, 3.8, 10.8);
  const gBeam = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.6, 0.65, 22.4)), gantryMat);
  gBeam.position.set(32, 7.3, 0);
  const gantrySignMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.gantrySignMap,
      emissiveMap: textures.gantrySignMap,
      emissive: 0xffffff,
      emissiveIntensity: 0.55,
    }),
  );
  const gBoard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.25, 2.6, 13.5)), gantrySignMat);
  gBoard.position.set(32, 6.9, 0);
  group.add(gPoleN, gPoleS, gBeam, gBoard);
  addBoxCollider(colliders, 32, -10.8, 0.9, 0.9);
  addBoxCollider(colliders, 32, 10.8, 0.9, 0.9);

  // E. Mega City Expansion: Mall, Hospital, School, Hotel, Bus Station, Tunnel, Railway, Villages & Life
  const expansion = buildCityExpansionAndLife(textures, colliders, isSoftwareGl);
  group.add(expansion.group);

  // =========================================================
  // 6. INSTANCED SKYSCRAPERS & INDIAN RESIDENTIAL HOUSES
  // =========================================================
  const skyscraperMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.skyscraperMap,
      normalMap: textures.skyscraperNormal,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughnessMap: textures.skyscraperRoughness,
      emissiveMap: textures.skyscraperEmissive,
      emissive: 0xffffff,
      emissiveIntensity: 0.15,
      roughness: 0.32,
      metalness: 0.72,
      envMapIntensity: 1.55,
    }),
  );
  const apartmentMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.apartmentMap,
      normalMap: textures.apartmentNormal,
      normalScale: new THREE.Vector2(0.5, 0.5),
      roughness: 0.84,
      metalness: 0.05,
    }),
  );

  interface BldgSpec {
    x: number;
    z: number;
    w: number;
    h: number;
    d: number;
    sky: boolean;
  }
  const buildings: BldgSpec[] = [];

  // Deterministic pseudo-random helper
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let gx = -210; gx <= 230; gx += 30) {
    for (let gz = -210; gz <= 210; gz += 30) {
      if (isOnRoadCorridor(gx, gz)) continue;
      // Avoid crowding fuel/dhaba/park edges
      const isBusinessDistrict =
        (gx > 20 && gx < 110 && (gz > 32 || gz < -32)) ||
        (gx > 205 && Math.abs(gz) < 110);
      const w = 13 + rand() * 8;
      const d = 13 + rand() * 8;
      const h = isBusinessDistrict ? 26 + rand() * 40 : 8 + rand() * 14;
      buildings.push({
        x: gx + (rand() - 0.5) * 4,
        z: gz + (rand() - 0.5) * 4,
        w,
        h,
        d,
        sky: isBusinessDistrict,
      });
    }
  }

  const skyList = buildings.filter((b) => b.sky);
  const aptList = buildings.filter((b) => !b.sky);

  const unitBoxGeo = trackGeo(new THREE.BoxGeometry(1, 1, 1));
  const skyInst = new THREE.InstancedMesh(unitBoxGeo, skyscraperMat, Math.max(1, skyList.length));
  skyInst.castShadow = !isSoftwareGl;
  skyInst.receiveShadow = !isSoftwareGl;
  const crownCapMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.75, roughness: 0.35 }),
  );
  const skyCrownInst = new THREE.InstancedMesh(unitBoxGeo, crownCapMat, Math.max(1, skyList.length));
  const beaconGeo = trackGeo(new THREE.SphereGeometry(0.42, 8, 8));
  const beaconMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xef4444,
      emissiveIntensity: 0.4,
      roughness: 0.2,
    }),
  );
  const beaconInst = new THREE.InstancedMesh(beaconGeo, beaconMat, Math.max(1, skyList.length));
  const skyTints = [
    new THREE.Color(0xe2e8f0),
    new THREE.Color(0xbae6fd),
    new THREE.Color(0xcbd5e1),
    new THREE.Color(0x99f6e4),
  ];

  skyList.forEach((b, i) => {
    _dummy.position.set(b.x, b.h / 2, b.z);
    _dummy.rotation.set(0, 0, 0);
    _dummy.scale.set(b.w, b.h, b.d);
    _dummy.updateMatrix();
    skyInst.setMatrixAt(i, _dummy.matrix);
    skyInst.setColorAt(i, skyTints[i % skyTints.length]);

    _dummy.position.set(b.x, b.h + 1.1, b.z);
    _dummy.scale.set(b.w * 0.58, 2.2, b.d * 0.58);
    _dummy.updateMatrix();
    skyCrownInst.setMatrixAt(i, _dummy.matrix);

    _dummy.position.set(b.x, b.h + 2.45, b.z);
    _dummy.scale.set(1, 1, 1);
    _dummy.updateMatrix();
    beaconInst.setMatrixAt(i, _dummy.matrix);

    addBoxCollider(colliders, b.x, b.z, b.w + 0.6, b.d + 0.6);
  });
  skyInst.instanceMatrix.needsUpdate = true;
  if (skyInst.instanceColor) skyInst.instanceColor.needsUpdate = true;
  skyInst.computeBoundingSphere();
  skyCrownInst.instanceMatrix.needsUpdate = true;
  skyCrownInst.computeBoundingSphere();
  beaconInst.instanceMatrix.needsUpdate = true;
  beaconInst.computeBoundingSphere();
  group.add(skyInst, skyCrownInst, beaconInst);

  const aptInst = new THREE.InstancedMesh(unitBoxGeo, apartmentMat, Math.max(1, aptList.length));
  aptInst.castShadow = !isSoftwareGl;
  aptInst.receiveShadow = !isSoftwareGl;
  const aptTints = [
    new THREE.Color(0xfef3c7),
    new THREE.Color(0xfde68a),
    new THREE.Color(0xfed7aa),
    new THREE.Color(0xe2e8f0),
    new THREE.Color(0xd9f99d),
  ];
  // Rooftop black/blue Indian water tanks on each residential building
  const tankGeo = trackGeo(new THREE.CylinderGeometry(0.85, 0.85, 1.35, 10));
  const tankMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.55 }));
  const tankInst = new THREE.InstancedMesh(tankGeo, tankMat, Math.max(1, aptList.length));

  aptList.forEach((b, i) => {
    _dummy.position.set(b.x, b.h / 2, b.z);
    _dummy.rotation.set(0, 0, 0);
    _dummy.scale.set(b.w, b.h, b.d);
    _dummy.updateMatrix();
    aptInst.setMatrixAt(i, _dummy.matrix);
    aptInst.setColorAt(i, aptTints[i % aptTints.length]);

    _dummy.position.set(b.x + b.w * 0.22, b.h + 0.68, b.z - b.d * 0.22);
    _dummy.scale.set(1, 1, 1);
    _dummy.updateMatrix();
    tankInst.setMatrixAt(i, _dummy.matrix);

    addBoxCollider(colliders, b.x, b.z, b.w + 0.6, b.d + 0.6);
  });
  aptInst.instanceMatrix.needsUpdate = true;
  if (aptInst.instanceColor) aptInst.instanceColor.needsUpdate = true;
  aptInst.computeBoundingSphere();
  tankInst.instanceMatrix.needsUpdate = true;
  tankInst.computeBoundingSphere();
  group.add(aptInst, tankInst);

  // =========================================================
  // 7. TREES (INSTANCED) & STREETLIGHTS (INSTANCED)
  // =========================================================
  const treeCoords: [number, number][] = [];
  // Park trees
  for (let i = 0; i < 42; i++) {
    const tx = -98 + rand() * 68;
    const tz = 26 + rand() * 72;
    if (Math.hypot(tx + 64, tz - 63) < 9 || Math.abs(tx + 64) < 4 || Math.abs(tz - 63) < 4) {
      continue;
    }
    treeCoords.push([tx, tz]);
  }
  // Avenue trees along outer edge of main highway footpaths
  for (let x = -220; x <= 220; x += 26) {
    if (Math.abs(x) < 20 || Math.abs(x + 120) < 16 || Math.abs(x - 120) < 16) continue;
    if (x > 145 && x < 205) continue;
    treeCoords.push([x, -14.8]);
    if (!((x > -64 && x < -28) || (x > 30 && x < 62))) {
      treeCoords.push([x, 14.8]);
    }
  }

  const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.22, 0.36, 3.0, 8));
  const trunkMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.barkMap,
      normalMap: textures.barkNormal,
      normalScale: new THREE.Vector2(0.7, 0.7),
      roughness: 0.92,
    }),
  );
  const crownGeo = trackGeo(new THREE.IcosahedronGeometry(1.58, 1));
  const crownMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.foliageMap,
      normalMap: textures.foliageNormal,
      normalScale: new THREE.Vector2(0.65, 0.65),
      color: 0xffffff,
      roughness: 0.8,
      metalness: 0.02,
    }),
  );

  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCoords.length);
  trunkInst.castShadow = !isSoftwareGl;
  const crownInst = new THREE.InstancedMesh(crownGeo, crownMat, treeCoords.length * 4);
  crownInst.castShadow = !isSoftwareGl;
  crownInst.receiveShadow = !isSoftwareGl;

  const foliageColors = [
    new THREE.Color(0xa7f3d0),
    new THREE.Color(0x86efac),
    new THREE.Color(0xbef264),
    new THREE.Color(0xd9f99d),
  ];

  treeCoords.forEach(([tx, tz], i) => {
    const s = 0.85 + (i % 4) * 0.14;
    _dummy.position.set(tx, 1.5 * s, tz);
    _dummy.rotation.set(0, i * 0.7, 0);
    _dummy.scale.set(s, s, s);
    _dummy.updateMatrix();
    trunkInst.setMatrixAt(i, _dummy.matrix);

    // 4 overlapping organic foliage canopy clusters per tree
    const offsets: [number, number, number, number][] = [
      [0, 3.95, 0, 1.16],
      [0.88, 3.3, 0.56, 0.88],
      [-0.82, 3.4, -0.54, 0.92],
      [0.12, 3.25, -0.82, 0.82],
    ];
    offsets.forEach(([ox, oy, oz, cs], k) => {
      const idx = i * 4 + k;
      _dummy.position.set(tx + ox * s, oy * s, tz + oz * s);
      _dummy.rotation.set(k * 0.45, i * 0.9 + k, 0);
      _dummy.scale.set(s * cs, s * cs * 0.9, s * cs);
      _dummy.updateMatrix();
      crownInst.setMatrixAt(idx, _dummy.matrix);
      crownInst.setColorAt(idx, foliageColors[(i + k) % foliageColors.length]);
    });

    addBoxCollider(colliders, tx, tz, 0.9, 0.9);
  });
  trunkInst.instanceMatrix.needsUpdate = true;
  trunkInst.computeBoundingSphere();
  crownInst.instanceMatrix.needsUpdate = true;
  if (crownInst.instanceColor) crownInst.instanceColor.needsUpdate = true;
  crownInst.computeBoundingSphere();
  group.add(trunkInst, crownInst);

  // Tall Tropical Royal Palm Trees along Main Highway, Central Park & River Promenade (matching reference skyline)
  const palmCoords: [number, number][] = [];
  for (const [px, pz] of [
    [-16, -15],
    [16, -15],
    [-16, 15],
    [16, 15],
    [-25, 22],
    [-25, 98],
    [-102, 22],
    [-102, 98],
    [151, -24],
    [151, 24],
    [151, -84],
    [151, 84],
    [199, -24],
    [199, 24],
    [82, -15],
    [104, -15],
    [82, 15],
    [104, 15],
    [-148, -15],
    [-148, 15],
  ] as [number, number][]) {
    palmCoords.push([px, pz]);
  }
  const palmTrunkGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.34, 8.6, 8));
  const palmTrunkMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.barkMap,
      normalMap: textures.barkNormal,
      color: 0xb49574,
      roughness: 0.88,
    }),
  );
  const frondShape = new THREE.Shape();
  frondShape.moveTo(0, 0);
  frondShape.quadraticCurveTo(0.45, 1.35, 0.08, 3.35);
  frondShape.quadraticCurveTo(-0.38, 1.35, 0, 0);
  const palmFrondGeo = trackGeo(new THREE.ShapeGeometry(frondShape, 6));
  palmFrondGeo.rotateX(Math.PI * 0.36);
  const palmFrondMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.foliageMap,
      color: 0x4ade80,
      roughness: 0.72,
      side: THREE.DoubleSide,
    }),
  );
  const palmTrunkInst = new THREE.InstancedMesh(palmTrunkGeo, palmTrunkMat, palmCoords.length);
  palmTrunkInst.castShadow = !isSoftwareGl;
  const palmFrondInst = new THREE.InstancedMesh(palmFrondGeo, palmFrondMat, palmCoords.length * 7);
  palmFrondInst.castShadow = !isSoftwareGl;

  palmCoords.forEach(([px, pz], i) => {
    const hScale = 0.88 + (i % 4) * 0.14;
    const tiltX = ((i % 3) - 1) * 0.055;
    const tiltZ = (((i + 1) % 3) - 1) * 0.05;
    _dummy.position.set(px, 4.3 * hScale, pz);
    _dummy.rotation.set(tiltX, i * 0.8, tiltZ);
    _dummy.scale.set(1, hScale, 1);
    _dummy.updateMatrix();
    palmTrunkInst.setMatrixAt(i, _dummy.matrix);

    const topX = px + Math.sin(tiltZ) * 4.2 * hScale;
    const topY = 8.45 * hScale;
    const topZ = pz - Math.sin(tiltX) * 4.2 * hScale;
    for (let f = 0; f < 7; f++) {
      const fIdx = i * 7 + f;
      const yaw = (f / 7) * Math.PI * 2 + i * 0.4;
      _dummy.position.set(topX, topY, topZ);
      _dummy.rotation.set(0.18 + (f % 2) * 0.12, yaw, 0);
      _dummy.scale.set(0.95 + (f % 2) * 0.15, 0.9 + (hScale - 0.88) * 0.6, 1);
      _dummy.updateMatrix();
      palmFrondInst.setMatrixAt(fIdx, _dummy.matrix);
      palmFrondInst.setColorAt(fIdx, foliageColors[(i + f) % foliageColors.length]);
    }
    addBoxCollider(colliders, px, pz, 0.85, 0.85);
  });
  palmTrunkInst.instanceMatrix.needsUpdate = true;
  palmTrunkInst.computeBoundingSphere();
  palmFrondInst.instanceMatrix.needsUpdate = true;
  if (palmFrondInst.instanceColor) palmFrondInst.instanceColor.needsUpdate = true;
  palmFrondInst.computeBoundingSphere();
  group.add(palmTrunkInst, palmFrondInst);

  // Streetlights along main highway and central avenue
  const lightPositions: { x: number; z: number; rotY: number }[] = [];
  for (let x = -220; x <= 220; x += 28) {
    if (Math.abs(x) < 18 || (x > 152 && x < 198)) continue;
    lightPositions.push({ x, z: -10.8, rotY: Math.PI / 2 });
    lightPositions.push({ x, z: 10.8, rotY: -Math.PI / 2 });
  }
  for (let z = -220; z <= 220; z += 32) {
    if (Math.abs(z) < 18 || Math.abs(z + 56) < 14 || Math.abs(z + 120) < 14 || Math.abs(z - 120) < 14) continue;
    lightPositions.push({ x: -8.6, z, rotY: 0 });
    lightPositions.push({ x: 8.6, z, rotY: Math.PI });
  }

  const poleGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.16, 7.2, 8));
  const poleMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3f3f46, metalness: 0.75, roughness: 0.35 }));
  const lampHeadGeo = trackGeo(new THREE.BoxGeometry(1.3, 0.18, 0.45));
  const lampHeadMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe4e4e7,
      emissive: 0xffd27d,
      emissiveIntensity: 0.1,
      roughness: 0.25,
    }),
  );
  const lightPoolGeo = trackGeo(new THREE.PlaneGeometry(8.5, 8.5));
  lightPoolGeo.rotateX(-Math.PI / 2);
  const lightPoolMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: textures.lightGlowSprite,
      color: 0xffd27d,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );

  const poleInst = new THREE.InstancedMesh(poleGeo, poleMat, lightPositions.length);
  const lampInst = new THREE.InstancedMesh(lampHeadGeo, lampHeadMat, lightPositions.length);
  const lightPoolInst = new THREE.InstancedMesh(lightPoolGeo, lightPoolMat, lightPositions.length);

  lightPositions.forEach((lp, i) => {
    _dummy.position.set(lp.x, 3.6, lp.z);
    _dummy.rotation.set(0, lp.rotY, 0);
    _dummy.scale.set(1, 1, 1);
    _dummy.updateMatrix();
    poleInst.setMatrixAt(i, _dummy.matrix);

    const armOffsetX = Math.cos(lp.rotY) * 0.65;
    const armOffsetZ = -Math.sin(lp.rotY) * 0.65;
    _dummy.position.set(lp.x + armOffsetX, 7.15, lp.z + armOffsetZ);
    _dummy.updateMatrix();
    lampInst.setMatrixAt(i, _dummy.matrix);

    _dummy.position.set(lp.x + armOffsetX * 2.2, 0.016, lp.z + armOffsetZ * 2.2);
    _dummy.rotation.set(0, 0, 0);
    _dummy.updateMatrix();
    lightPoolInst.setMatrixAt(i, _dummy.matrix);
  });
  poleInst.instanceMatrix.needsUpdate = true;
  poleInst.computeBoundingSphere();
  lampInst.instanceMatrix.needsUpdate = true;
  lampInst.computeBoundingSphere();
  lightPoolInst.instanceMatrix.needsUpdate = true;
  lightPoolInst.computeBoundingSphere();
  group.add(poleInst, lampInst, lightPoolInst);

  // =========================================================
  // 8. TRAFFIC LIGHTS & ROAD SIGNS
  // =========================================================
  const signalNodes: TrafficSignalNode[] = [];
  const intersectionCoords: [number, number, number][] = [
    [0, 0, 0],
    [-120, 0, 3],
    [120, 0, 6],
    [0, 120, 9],
    [0, -120, 4],
  ];

  const sigPoleGeo = trackGeo(new THREE.CylinderGeometry(0.12, 0.16, 4.6, 8));
  const sigBoxGeo = trackGeo(new THREE.BoxGeometry(0.45, 1.35, 0.45));
  const sigBoxMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.5 }));
  const bulbGeo = trackGeo(new THREE.SphereGeometry(0.14, 8, 8));

  for (const [ix, iz, phaseOffset] of intersectionCoords) {
    const nsRed = trackMat(new THREE.MeshBasicMaterial({ color: 0xef4444 }));
    const nsAmber = trackMat(new THREE.MeshBasicMaterial({ color: 0x27272a }));
    const nsGreen = trackMat(new THREE.MeshBasicMaterial({ color: 0x27272a }));
    const ewRed = trackMat(new THREE.MeshBasicMaterial({ color: 0x27272a }));
    const ewAmber = trackMat(new THREE.MeshBasicMaterial({ color: 0x27272a }));
    const ewGreen = trackMat(new THREE.MeshBasicMaterial({ color: 0x22c55e }));

    const buildSignalCorner = (
      sx: number,
      sz: number,
      rMat: THREE.MeshBasicMaterial,
      aMat: THREE.MeshBasicMaterial,
      gMat: THREE.MeshBasicMaterial,
    ) => {
      const sg = new THREE.Group();
      sg.position.set(sx, 0, sz);
      const pole = new THREE.Mesh(sigPoleGeo, poleMat);
      pole.position.y = 2.3;
      const box = new THREE.Mesh(sigBoxGeo, sigBoxMat);
      box.position.y = 4.6;
      const rBulb = new THREE.Mesh(bulbGeo, rMat);
      rBulb.position.set(0, 5.0, 0);
      const aBulb = new THREE.Mesh(bulbGeo, aMat);
      aBulb.position.set(0, 4.6, 0);
      const gBulb = new THREE.Mesh(bulbGeo, gMat);
      gBulb.position.set(0, 4.2, 0);
      sg.add(pole, box, rBulb, aBulb, gBulb);
      group.add(sg);
    };

    buildSignalCorner(ix - 10, iz - 11.5, nsRed, nsAmber, nsGreen);
    buildSignalCorner(ix + 10, iz + 11.5, ewRed, ewAmber, ewGreen);
    signalNodes.push({
      ix,
      iz,
      nsRed,
      nsAmber,
      nsGreen,
      ewRed,
      ewAmber,
      ewGreen,
      phaseOffset,
      isNsGreen: false,
      isEwGreen: true,
    });
  }

  // Indian Speed Limit / Road Signs
  const signPostGeo = trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 2.8, 8));
  const speedBoardGeo = trackGeo(new THREE.CylinderGeometry(0.45, 0.45, 0.08, 16));
  speedBoardGeo.rotateZ(Math.PI / 2);
  const speedBoardMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.speedSignMap,
      roughness: 0.35,
    }),
  );
  const speedRingMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4 }),
  );
  const speedFaceGeo = trackGeo(new THREE.CircleGeometry(0.42, 20));
  for (const [sx, sz] of [
    [-60, 10.6],
    [15, -10.6],
    [-204, -50.2],
    [316, -61.8],
  ]) {
    const post = new THREE.Mesh(signPostGeo, poleMat);
    post.position.set(sx, 1.4, sz);
    const board = new THREE.Mesh(speedBoardGeo, speedRingMat);
    board.position.set(sx, 2.6, sz);
    const faceA = new THREE.Mesh(speedFaceGeo, speedBoardMat);
    faceA.rotation.y = Math.PI / 2;
    faceA.position.set(sx + 0.045, 2.6, sz);
    const faceB = new THREE.Mesh(speedFaceGeo, speedBoardMat);
    faceB.rotation.y = -Math.PI / 2;
    faceB.position.set(sx - 0.045, 2.6, sz);
    group.add(post, board, faceA, faceB);
  }

  // =========================================================
  // 9. REALISTIC MULTI-PART TRAFFIC + SUSPENSION & NON-GRAPHIC DAMAGE
  // =========================================================
  const wheelGeo = trackGeo(new THREE.CylinderGeometry(0.36, 0.36, 0.24, 16));
  wheelGeo.rotateX(Math.PI / 2);
  const rimGeo = trackGeo(new THREE.CylinderGeometry(0.21, 0.21, 0.255, 12));
  rimGeo.rotateX(Math.PI / 2);
  const spokeGeo = trackGeo(new THREE.BoxGeometry(0.34, 0.04, 0.265));
  const hubCapGeo = trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 0.275, 10));
  hubCapGeo.rotateX(Math.PI / 2);
  const contactShadowGeo = trackGeo(new THREE.PlaneGeometry(1, 1));
  contactShadowGeo.rotateX(-Math.PI / 2);
  const contactShadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: textures.contactShadowMap,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
  );
  const wheelMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.84 }));
  const rimMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xd4d4d8, metalness: 0.88, roughness: 0.2 }),
  );
  const chromeTrimMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xe4e4e7, metalness: 0.92, roughness: 0.16 }),
  );
  const bumperMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.52, metalness: 0.22 }),
  );
  const glassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x0f172a,
      roughness: 0.06,
      metalness: 0.72,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
    }),
  );
  const plateWhiteMat = trackMat(
    new THREE.MeshStandardMaterial({ map: textures.plateWhiteMap, roughness: 0.35 }),
  );
  const plateYellowMat = trackMat(
    new THREE.MeshStandardMaterial({ map: textures.plateYellowMap, roughness: 0.38 }),
  );
  const truckRearArtMat = trackMat(
    new THREE.MeshStandardMaterial({ map: textures.truckArtRearMap, roughness: 0.48 }),
  );

  const carColors = [0xf8fafc, 0x94a3b8, 0xdc2626, 0x2563eb, 0xf59e0b, 0x18181b, 0x059669];

  const makeWheelAssembly = (scaleX = 1, scaleZ = 1) => {
    const wg = new THREE.Group();
    const tire = new THREE.Mesh(wheelGeo, wheelMat);
    const rim = new THREE.Mesh(rimGeo, rimMat);
    const sp1 = new THREE.Mesh(spokeGeo, bumperMat);
    const sp2 = new THREE.Mesh(spokeGeo, bumperMat);
    sp2.rotation.z = Math.PI / 3;
    const sp3 = new THREE.Mesh(spokeGeo, bumperMat);
    sp3.rotation.z = -Math.PI / 3;
    const cap = new THREE.Mesh(hubCapGeo, chromeTrimMat);
    wg.add(tire, rim, sp1, sp2, sp3, cap);
    wg.scale.set(scaleX, scaleX, scaleZ);
    return wg;
  };

  const createVehicleMesh = (kind: TrafficKind, idx: number) => {
    const vg = new THREE.Group();
    const chassisGroup = new THREE.Group();
    vg.add(chassisGroup);
    const wheels: THREE.Object3D[] = [];
    const dentTargets: DentTarget[] = [];
    let halfLen = 2.1;
    let halfWid = 0.95;

    const addDentTarget = (mesh: THREE.Object3D, tiltAxis: 'x' | 'z', tiltSign: number) => {
      dentTargets.push({
        mesh,
        basePos: mesh.position.clone(),
        baseRot: mesh.rotation.clone(),
        tiltAxis,
        tiltSign,
      });
    };

    const headMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfef9c3,
        emissive: 0xfef08a,
        emissiveIntensity: 0.45,
        roughness: 0.18,
      }),
    );
    const brakeMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xdc2626,
        emissive: 0xef4444,
        emissiveIntensity: 0.5,
        roughness: 0.25,
      }),
    );
    const leftIndMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x92400e,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.05,
      }),
    );
    const rightIndMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x92400e,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.05,
      }),
    );
    const scratchMat = trackMat(
      new THREE.MeshBasicMaterial({
        map: textures.scratchMap,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      }),
    );

    const addScratchPanels = (len: number, wid: number, yCenter: number, h: number) => {
      const sideGeo = trackGeo(new THREE.PlaneGeometry(len * 0.72, h));
      const leftPanel = new THREE.Mesh(sideGeo, scratchMat);
      leftPanel.position.set(0, yCenter, -(wid / 2 + 0.014));
      leftPanel.rotation.y = Math.PI;
      const rightPanel = new THREE.Mesh(sideGeo, scratchMat);
      rightPanel.position.set(0, yCenter, wid / 2 + 0.014);
      const frontGeo = trackGeo(new THREE.PlaneGeometry(wid * 0.72, h * 0.85));
      const frontPanel = new THREE.Mesh(frontGeo, scratchMat);
      frontPanel.position.set(len / 2 + 0.016, yCenter, 0);
      frontPanel.rotation.y = Math.PI / 2;
      chassisGroup.add(leftPanel, rightPanel, frontPanel);
    };

    const addShadowPlane = (len: number, wid: number) => {
      const sh = new THREE.Mesh(contactShadowGeo, contactShadowMat);
      sh.scale.set(len * 1.18, 1, wid * 1.24);
      sh.position.y = 0.025;
      vg.add(sh);
    };

    const addNumberPlate = (x: number, y: number, z: number, rotY: number, commercial: boolean) => {
      const plate = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.03, 0.14, 0.44)),
        commercial ? plateYellowMat : plateWhiteMat,
      );
      plate.position.set(x, y, z);
      plate.rotation.y = rotY;
      chassisGroup.add(plate);
    };

    if (kind === 'car' || kind === 'suv') {
      const isSuv = kind === 'suv';
      const isSupercar = !isSuv && idx % 2 === 0;
      const paintColor = isSupercar
        ? [0xdc2626, 0x2563eb, 0xf8fafc, 0xf59e0b][Math.floor(idx / 2) % 4]
        : carColors[idx % carColors.length];
      const bodyMat = trackMat(
        new THREE.MeshPhysicalMaterial({
          color: paintColor,
          roughness: isSupercar ? 0.12 : 0.18,
          metalness: isSupercar ? 0.68 : 0.56,
          clearcoat: 1.0,
          clearcoatRoughness: 0.06,
          envMapIntensity: isSupercar ? 1.85 : 1.5,
        }),
      );

      const len = isSuv ? 4.48 : isSupercar ? 4.38 : 4.26;
      const wid = isSuv ? 1.94 : isSupercar ? 1.92 : 1.82;
      const baseY = isSuv ? 0.76 : isSupercar ? 0.52 : 0.6;

      if (isSupercar) {
        // Aerodynamic Wedge Supercar Silhouette (matching glossy red sports car in reference screenshot)
        const superShape = new THREE.Shape();
        superShape.moveTo(-2.15, 0.24);
        superShape.lineTo(2.15, 0.22);
        superShape.lineTo(2.2, 0.44);
        superShape.quadraticCurveTo(1.75, 0.66, 0.92, 0.74);
        superShape.lineTo(0.28, 1.12);
        superShape.lineTo(-0.62, 1.14);
        superShape.quadraticCurveTo(-1.45, 0.92, -2.14, 0.8);
        superShape.closePath();

        const superGeo = trackGeo(
          new THREE.ExtrudeGeometry(superShape, {
            depth: wid - 0.14,
            bevelEnabled: true,
            bevelThickness: 0.06,
            bevelSize: 0.05,
            bevelSegments: 2,
          }),
        );
        superGeo.translate(0, 0, -(wid - 0.14) / 2);
        const bodyMesh = new THREE.Mesh(superGeo, bodyMat);
        bodyMesh.castShadow = !isSoftwareGl;

        // Sloped tear-drop panoramic glass cockpit
        const canopyShape = new THREE.Shape();
        canopyShape.moveTo(-0.98, 0.78);
        canopyShape.lineTo(0.86, 0.76);
        canopyShape.lineTo(0.24, 1.13);
        canopyShape.lineTo(-0.58, 1.14);
        canopyShape.closePath();
        const canopyGeo = trackGeo(
          new THREE.ExtrudeGeometry(canopyShape, {
            depth: wid - 0.42,
            bevelEnabled: true,
            bevelThickness: 0.04,
            bevelSize: 0.03,
            bevelSegments: 2,
          }),
        );
        canopyGeo.translate(0, 0, -(wid - 0.42) / 2);
        const canopyMesh = new THREE.Mesh(canopyGeo, glassMat);

        // Front carbon splitter, rear diffuser, GT rear spoiler & side air scoops
        const splitter = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.42, 0.06, wid + 0.02)),
          bumperMat,
        );
        splitter.position.set(2.06, 0.21, 0);
        const diffuser = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.32, 0.18, wid - 0.1)),
          bumperMat,
        );
        diffuser.position.set(-2.06, 0.28, 0);

        const wingDeck = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.34, 0.05, wid - 0.08)),
          bumperMat,
        );
        wingDeck.position.set(-1.98, 1.05, 0);
        wingDeck.rotation.z = 0.08;
        const wingPylonGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.24, 0.06));
        const pylonL = new THREE.Mesh(wingPylonGeo, bumperMat);
        pylonL.position.set(-1.95, 0.92, -0.52);
        const pylonR = new THREE.Mesh(wingPylonGeo, bumperMat);
        pylonR.position.set(-1.95, 0.92, 0.52);

        const scoopGeo = trackGeo(new THREE.BoxGeometry(0.75, 0.24, 0.08));
        const scoopL = new THREE.Mesh(scoopGeo, bumperMat);
        scoopL.position.set(-0.48, 0.52, -(wid / 2 + 0.01));
        const scoopR = new THREE.Mesh(scoopGeo, bumperMat);
        scoopR.position.set(-0.48, 0.52, wid / 2 + 0.01);

        const mirGeo = trackGeo(new THREE.BoxGeometry(0.16, 0.09, 0.2));
        const mirL = new THREE.Mesh(mirGeo, bodyMat);
        mirL.position.set(0.55, 0.78, -(wid / 2 + 0.06));
        const mirR = new THREE.Mesh(mirGeo, bodyMat);
        mirR.position.set(0.55, 0.78, wid / 2 + 0.06);

        chassisGroup.add(
          bodyMesh,
          canopyMesh,
          splitter,
          diffuser,
          wingDeck,
          pylonL,
          pylonR,
          scoopL,
          scoopR,
          mirL,
          mirR,
        );
        addDentTarget(splitter, 'z', 1);
        addDentTarget(wingDeck, 'z', -1);
        addDentTarget(mirL, 'x', -1);
        addDentTarget(mirR, 'x', 1);
        addNumberPlate(2.23, 0.34, 0, 0, false);
        addNumberPlate(-2.22, 0.44, 0, Math.PI, false);
      } else {
        // Sculpted ExtrudeGeometry Modern Indian Sedan or Rugged SUV
        const profile = new THREE.Shape();
        if (isSuv) {
          profile.moveTo(-2.18, 0.36);
          profile.lineTo(2.18, 0.36);
          profile.lineTo(2.22, 0.94);
          profile.lineTo(1.25, 1.06);
          profile.lineTo(0.72, 1.68);
          profile.lineTo(-1.82, 1.7);
          profile.lineTo(-2.16, 1.05);
          profile.closePath();
        } else {
          profile.moveTo(-2.1, 0.28);
          profile.lineTo(2.1, 0.28);
          profile.lineTo(2.14, 0.76);
          profile.lineTo(1.06, 0.88);
          profile.lineTo(0.45, 1.44);
          profile.lineTo(-1.12, 1.45);
          profile.lineTo(-1.68, 0.96);
          profile.lineTo(-2.12, 0.9);
          profile.closePath();
        }
        const bodyGeo = trackGeo(
          new THREE.ExtrudeGeometry(profile, {
            depth: wid - 0.14,
            bevelEnabled: true,
            bevelThickness: 0.06,
            bevelSize: 0.05,
            bevelSegments: 2,
          }),
        );
        bodyGeo.translate(0, 0, -(wid - 0.14) / 2);
        const sculptedBody = new THREE.Mesh(bodyGeo, bodyMat);
        sculptedBody.castShadow = !isSoftwareGl;

        const winShape = new THREE.Shape();
        if (isSuv) {
          winShape.moveTo(-1.72, 1.06);
          winShape.lineTo(1.1, 1.06);
          winShape.lineTo(0.68, 1.62);
          winShape.lineTo(-1.65, 1.62);
          winShape.closePath();
        } else {
          winShape.moveTo(-1.46, 0.94);
          winShape.lineTo(0.96, 0.92);
          winShape.lineTo(0.43, 1.38);
          winShape.lineTo(-1.05, 1.38);
          winShape.closePath();
        }
        const winGeo = trackGeo(
          new THREE.ExtrudeGeometry(winShape, {
            depth: wid - 0.1,
            bevelEnabled: false,
          }),
        );
        winGeo.translate(0, 0, -(wid - 0.1) / 2);
        const winBand = new THREE.Mesh(winGeo, glassMat);

        const bumperGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.24, wid + 0.04));
        const fBump = new THREE.Mesh(bumperGeo, bumperMat);
        fBump.position.set(len / 2 + 0.02, 0.36, 0);
        const rBump = new THREE.Mesh(bumperGeo, bumperMat);
        rBump.position.set(-len / 2 - 0.02, 0.36, 0);
        const grille = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.28, 0.92)), bumperMat);
        grille.position.set(len / 2 + 0.01, baseY + 0.04, 0);
        const grilleBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.09, 0.05, 0.78)), chromeTrimMat);
        grilleBar.position.set(len / 2 + 0.02, baseY + 0.04, 0);

        const mirrorGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.1, 0.18));
        const mirL = new THREE.Mesh(mirrorGeo, bodyMat);
        mirL.position.set(0.65, baseY + 0.42, -(wid / 2 + 0.07));
        const mirR = new THREE.Mesh(mirrorGeo, bodyMat);
        mirR.position.set(0.65, baseY + 0.42, wid / 2 + 0.07);

        chassisGroup.add(sculptedBody, winBand, fBump, rBump, grille, grilleBar, mirL, mirR);
        addDentTarget(fBump, 'z', 1);
        addDentTarget(rBump, 'z', -1);
        addDentTarget(mirL, 'x', -1);
        addDentTarget(mirR, 'x', 1);
        addNumberPlate(len / 2 + 0.12, 0.38, 0, 0, idx % 4 === 0);
        addNumberPlate(-len / 2 - 0.12, 0.42, 0, Math.PI, idx % 4 === 0);

        if (isSuv) {
          const railGeo = trackGeo(new THREE.BoxGeometry(2.0, 0.07, 0.07));
          const rL = new THREE.Mesh(railGeo, chromeTrimMat);
          rL.position.set(-0.4, 1.76, -0.64);
          const rR = new THREE.Mesh(railGeo, chromeTrimMat);
          rR.position.set(-0.4, 1.76, 0.64);
          const spare = makeWheelAssembly(0.9, 0.85);
          spare.rotation.y = Math.PI / 2;
          spare.position.set(-len / 2 - 0.12, 0.92, 0);
          chassisGroup.add(rL, rR, spare);
        }
      }

      addScratchPanels(len, wid, baseY, isSuv ? 0.62 : 0.48);
      addShadowPlane(len, wid);

      const wScale = isSuv ? 1.14 : 1.0;
      const wy = 0.36 * wScale;
      const wz = wid / 2 - 0.02;
      const wx = len * 0.31;
      for (const [px, pz] of [
        [wx, wz],
        [wx, -wz],
        [-wx, wz],
        [-wx, -wz],
      ]) {
        const w = makeWheelAssembly(wScale, 1);
        w.position.set(px, wy, pz);
        wheels.push(w);
        vg.add(w);
      }

      const lampGeo = trackGeo(new THREE.BoxGeometry(0.08, 0.14, 0.32));
      const indGeo = trackGeo(new THREE.BoxGeometry(0.09, 0.12, 0.14));
      for (const side of [-1, 1] as (-1 | 1)[]) {
        const hl = new THREE.Mesh(lampGeo, headMat);
        hl.position.set(len / 2 + 0.01, baseY + 0.04, side * (wid * 0.33));
        const tl = new THREE.Mesh(lampGeo, brakeMat);
        tl.position.set(-len / 2 - 0.01, baseY + 0.1, side * (wid * 0.33));
        const indMat = side === -1 ? leftIndMat : rightIndMat;
        const indF = new THREE.Mesh(indGeo, indMat);
        indF.position.set(len / 2 + 0.01, baseY + 0.04, side * (wid * 0.45));
        const indR = new THREE.Mesh(indGeo, indMat);
        indR.position.set(-len / 2 - 0.01, baseY + 0.1, side * (wid * 0.45));
        chassisGroup.add(hl, tl, indF, indR);
      }

      halfLen = len / 2 + 0.12;
      halfWid = wid / 2 + 0.06;
    } else if (kind === 'bus') {
      const busMat = trackMat(
        new THREE.MeshPhysicalMaterial({
          color: idx % 2 === 0 ? 0xdc2626 : 0xea580c,
          roughness: 0.26,
          metalness: 0.32,
          clearcoat: 0.72,
        }),
      );
      const busCreamMat = trackMat(
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.42 }),
      );
      const busSeatMat = trackMat(
        new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.72 }),
      );
      const busTintedGlassMat = trackMat(
        new THREE.MeshPhysicalMaterial({
          color: 0x0f172a,
          roughness: 0.06,
          metalness: 0.45,
          clearcoat: 1.0,
          transparent: true,
          opacity: 0.54,
        }),
      );

      // Sculpted Aerodynamic Bus Shell (sloped windshield front + rounded crown)
      const busShape = new THREE.Shape();
      busShape.moveTo(-4.45, 0.44);
      busShape.lineTo(4.45, 0.44);
      busShape.lineTo(4.56, 1.55);
      busShape.lineTo(4.28, 2.84);
      busShape.lineTo(-4.35, 2.86);
      busShape.closePath();
      const busShellGeo = trackGeo(
        new THREE.ExtrudeGeometry(busShape, {
          depth: 2.24,
          bevelEnabled: true,
          bevelThickness: 0.07,
          bevelSize: 0.06,
          bevelSegments: 2,
        }),
      );
      busShellGeo.translate(0, 0, -1.12);
      const busBody = new THREE.Mesh(busShellGeo, busMat);
      busBody.castShadow = !isSoftwareGl;

      // White waist accent stripe + roof cap + Twin Rooftop AC Pods
      const creamBand = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8.92, 0.24, 2.41)), busCreamMat);
      creamBand.position.set(0, 1.38, 0);
      const busRoof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8.5, 0.16, 2.15)), busCreamMat);
      busRoof.position.set(-0.04, 2.95, 0);
      const acPodGeo = trackGeo(new THREE.BoxGeometry(2.1, 0.26, 1.52));
      const acPod1 = new THREE.Mesh(acPodGeo, busCreamMat);
      acPod1.position.set(1.4, 3.12, 0);
      const acPod2 = new THREE.Mesh(acPodGeo, busCreamMat);
      acPod2.position.set(-1.8, 3.12, 0);

      // Visible interior floor & rows of blue passenger seats visible behind translucent glass!
      const cabinFloor = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8.2, 0.1, 2.05)), bumperMat);
      cabinFloor.position.set(0, 1.52, 0);
      const seatGeo = trackGeo(new THREE.BoxGeometry(0.42, 0.62, 0.66));
      for (let sx = -3.2; sx <= 2.6; sx += 1.15) {
        const sL = new THREE.Mesh(seatGeo, busSeatMat);
        sL.position.set(sx, 1.88, -0.58);
        const sR = new THREE.Mesh(seatGeo, busSeatMat);
        sR.position.set(sx, 1.88, 0.58);
        chassisGroup.add(sL, sR);
      }

      const winBand = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8.25, 0.92, 2.42)), busTintedGlassMat);
      winBand.position.set(-0.08, 2.1, 0);
      const mullionGeo = trackGeo(new THREE.BoxGeometry(0.09, 0.94, 2.45));
      for (let mx = -3.4; mx <= 3.4; mx += 1.36) {
        const m = new THREE.Mesh(mullionGeo, busMat);
        m.position.set(mx, 2.1, 0);
        chassisGroup.add(m);
      }
      const fGlass = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 1.05, 2.12)), busTintedGlassMat);
      fGlass.position.set(4.42, 2.05, 0);
      fGlass.rotation.z = 0.2;

      const fBump = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 0.32, 2.42)), bumperMat);
      fBump.position.set(4.52, 0.52, 0);
      const rBump = fBump.clone();
      rBump.position.x = -4.52;
      const mirArmGeo = trackGeo(new THREE.BoxGeometry(0.32, 0.24, 0.1));
      const busMirL = new THREE.Mesh(mirArmGeo, bumperMat);
      busMirL.position.set(4.56, 2.05, -1.24);
      const busMirR = new THREE.Mesh(mirArmGeo, bumperMat);
      busMirR.position.set(4.56, 2.05, 1.24);
      const ledBoard = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.08, 0.22, 1.48)),
        trackMat(
          new THREE.MeshStandardMaterial({
            color: 0xf59e0b,
            emissive: 0xf59e0b,
            emissiveIntensity: 0.95,
          }),
        ),
      );
      ledBoard.position.set(4.36, 2.7, 0);

      chassisGroup.add(
        busBody,
        creamBand,
        busRoof,
        acPod1,
        acPod2,
        cabinFloor,
        winBand,
        fGlass,
        fBump,
        rBump,
        busMirL,
        busMirR,
        ledBoard,
      );
      addDentTarget(fBump, 'z', 1);
      addDentTarget(rBump, 'z', -1);
      addNumberPlate(4.64, 0.52, 0, 0, true);
      addNumberPlate(-4.64, 0.52, 0, Math.PI, true);
      addScratchPanels(9.0, 2.38, 1.35, 1.1);
      addShadowPlane(9.0, 2.45);

      for (const [wx, wz] of [
        [2.95, 1.12],
        [2.95, -1.12],
        [-2.85, 1.12],
        [-2.85, -1.12],
      ]) {
        const w = makeWheelAssembly(1.25, 1.2);
        w.position.set(wx, 0.45, wz);
        wheels.push(w);
        vg.add(w);
      }

      const hlGeo = trackGeo(new THREE.BoxGeometry(0.1, 0.24, 0.4));
      const indGeo = trackGeo(new THREE.BoxGeometry(0.1, 0.2, 0.16));
      for (const side of [-1, 1] as (-1 | 1)[]) {
        const hl = new THREE.Mesh(hlGeo, headMat);
        hl.position.set(4.54, 0.88, side * 0.82);
        const tl = new THREE.Mesh(hlGeo, brakeMat);
        tl.position.set(-4.52, 0.92, side * 0.82);
        const indMat = side === -1 ? leftIndMat : rightIndMat;
        const indF = new THREE.Mesh(indGeo, indMat);
        indF.position.set(4.54, 0.88, side * 1.08);
        const indR = new THREE.Mesh(indGeo, indMat);
        indR.position.set(-4.52, 0.92, side * 1.08);
        chassisGroup.add(hl, tl, indF, indR);
      }
      halfLen = 4.65;
      halfWid = 1.24;
    } else if (kind === 'truck') {
      const cabMat = trackMat(
        new THREE.MeshPhysicalMaterial({
          color: 0xf59e0b,
          roughness: 0.3,
          metalness: 0.38,
          clearcoat: 0.62,
        }),
      );
      const cargoMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: idx % 2 === 0 ? 0x065f46 : 0x1e3a8a,
          roughness: 0.58,
          metalness: 0.2,
        }),
      );
      const chassisBeam = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(7.8, 0.26, 1.65)),
        bumperMat,
      );
      chassisBeam.position.set(-0.2, 0.56, 0);

      // Sculpted Tata-style Chamfered Indian Highway Cab + Crown Luggage Carrier
      const cabShape = new THREE.Shape();
      cabShape.moveTo(1.18, 0.55);
      cabShape.lineTo(3.52, 0.55);
      cabShape.lineTo(3.52, 1.48);
      cabShape.lineTo(3.26, 2.58);
      cabShape.lineTo(1.22, 2.58);
      cabShape.closePath();
      const cabGeo = trackGeo(
        new THREE.ExtrudeGeometry(cabShape, {
          depth: 2.08,
          bevelEnabled: true,
          bevelThickness: 0.05,
          bevelSize: 0.05,
          bevelSegments: 2,
        }),
      );
      cabGeo.translate(0, 0, -1.04);
      const cab = new THREE.Mesh(cabGeo, cabMat);
      cab.castShadow = !isSoftwareGl;

      const cabCrown = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.75, 0.42, 1.96)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.45 })),
      );
      cabCrown.position.set(2.2, 2.82, 0);
      const wind = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 0.82, 1.88)), glassMat);
      wind.position.set(3.38, 1.96, 0);
      wind.rotation.z = 0.21;
      const grille = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.1, 0.55, 1.42)),
        chromeTrimMat,
      );
      grille.position.set(3.54, 1.1, 0);
      const fBump = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 0.28, 2.26)), bumperMat);
      fBump.position.set(3.56, 0.55, 0);

      // Side diesel tank + vertical chrome exhaust stack
      const dieselTank = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.26, 0.26, 1.35, 10)),
        chromeTrimMat,
      );
      dieselTank.rotation.z = Math.PI / 2;
      dieselTank.position.set(0.25, 0.56, 0.96);

      const cargo = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.3, 2.55, 2.28)), cargoMat);
      cargo.position.set(-1.55, 1.84, 0);
      cargo.castShadow = !isSoftwareGl;

      // Iconic Indian Truck Rear Carrier Art ("HORN OK PLEASE") + mudflaps
      const rearArt = new THREE.Mesh(
        trackGeo(new THREE.PlaneGeometry(2.14, 1.9)),
        truckRearArtMat,
      );
      rearArt.rotation.y = -Math.PI / 2;
      rearArt.position.set(-4.215, 1.92, 0);
      const mudFlapGeo = trackGeo(new THREE.BoxGeometry(0.06, 0.34, 0.42));
      const flapL = new THREE.Mesh(mudFlapGeo, bumperMat);
      flapL.position.set(-3.35, 0.36, -0.98);
      const flapR = new THREE.Mesh(mudFlapGeo, bumperMat);
      flapR.position.set(-3.35, 0.36, 0.98);

      chassisGroup.add(
        chassisBeam,
        cab,
        cabCrown,
        wind,
        grille,
        fBump,
        dieselTank,
        cargo,
        rearArt,
        flapL,
        flapR,
      );
      addDentTarget(fBump, 'z', 1);
      addDentTarget(grille, 'z', 1);
      addNumberPlate(3.67, 0.55, 0, 0, true);
      addNumberPlate(-4.22, 0.62, 0, Math.PI, true);
      addScratchPanels(7.7, 2.28, 1.55, 1.2);
      addShadowPlane(7.9, 2.35);

      for (const [wx, wz] of [
        [2.5, 1.06],
        [2.5, -1.06],
        [-2.7, 1.06],
        [-2.7, -1.06],
        [-1.3, 1.06],
        [-1.3, -1.06],
      ]) {
        const w = makeWheelAssembly(1.22, 1.25);
        w.position.set(wx, 0.44, wz);
        wheels.push(w);
        vg.add(w);
      }

      const hlGeo = trackGeo(new THREE.BoxGeometry(0.08, 0.22, 0.36));
      const indGeo = trackGeo(new THREE.BoxGeometry(0.09, 0.18, 0.15));
      for (const side of [-1, 1] as (-1 | 1)[]) {
        const hl = new THREE.Mesh(hlGeo, headMat);
        hl.position.set(3.56, 0.84, side * 0.78);
        const tl = new THREE.Mesh(hlGeo, brakeMat);
        tl.position.set(-4.22, 0.84, side * 0.78);
        const indMat = side === -1 ? leftIndMat : rightIndMat;
        const indF = new THREE.Mesh(indGeo, indMat);
        indF.position.set(3.56, 0.84, side * 1.02);
        const indR = new THREE.Mesh(indGeo, indMat);
        indR.position.set(-4.22, 0.84, side * 1.02);
        chassisGroup.add(hl, tl, indF, indR);
      }
      halfLen = 4.22;
      halfWid = 1.2;
    } else if (kind === 'auto') {
      // Iconic Indian Green & Yellow 3-Wheeler Auto-Rickshaw
      const autoGreenMat = trackMat(
        new THREE.MeshPhysicalMaterial({
          color: 0x047857,
          roughness: 0.24,
          metalness: 0.38,
          clearcoat: 0.82,
        }),
      );
      const autoYellowMat = trackMat(
        new THREE.MeshPhysicalMaterial({
          color: 0xfacc15,
          roughness: 0.28,
          metalness: 0.22,
          clearcoat: 0.65,
        }),
      );
      const canopyMat = trackMat(
        new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.86 }),
      );

      const chassisBase = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(2.55, 0.52, 1.32)),
        autoGreenMat,
      );
      chassisBase.position.set(-0.08, 0.48, 0);
      chassisBase.castShadow = !isSoftwareGl;

      const yellowStripe = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.75, 0.24, 1.35)),
        autoYellowMat,
      );
      yellowStripe.position.set(-0.46, 0.82, 0);

      const frontCowl = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.68, 0.88, 0.92)),
        autoGreenMat,
      );
      frontCowl.position.set(0.95, 0.72, 0);
      frontCowl.rotation.z = 0.14;
      const frontBand = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.14, 0.34, 0.94)),
        autoYellowMat,
      );
      frontBand.position.set(1.24, 0.7, 0);

      // Front mudguard + handlebar + yellow/black fare meter
      const frontMudguard = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.46, 0.12, 0.24)),
        autoYellowMat,
      );
      frontMudguard.position.set(0.96, 0.46, 0);
      const autoBar = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.022, 0.022, 0.68, 8)),
        chromeTrimMat,
      );
      autoBar.rotation.x = Math.PI / 2;
      autoBar.position.set(0.68, 1.02, 0);

      const windFrame = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.08, 0.58, 1.12)),
        bumperMat,
      );
      windFrame.position.set(0.74, 1.36, 0);
      windFrame.rotation.z = 0.22;
      const windGlass = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.09, 0.48, 0.98)),
        glassMat,
      );
      windGlass.position.set(0.75, 1.36, 0);
      windGlass.rotation.z = 0.22;

      const roof = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(2.1, 0.16, 1.34)),
        canopyMat,
      );
      roof.position.set(-0.22, 1.66, 0);
      const backCanopy = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.18, 0.78, 1.28)),
        canopyMat,
      );
      backCanopy.position.set(-1.26, 1.28, 0);
      const driverSeat = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.45, 0.22, 0.6)),
        bumperMat,
      );
      driverSeat.position.set(0.32, 0.78, 0);
      const passSeat = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.55, 0.26, 1.15)),
        bumperMat,
      );
      passSeat.position.set(-0.76, 0.82, 0);

      const fw = makeWheelAssembly(0.68, 0.62);
      fw.position.set(0.95, 0.25, 0);
      wheels.push(fw);
      vg.add(fw);
      for (const side of [-1, 1] as (-1 | 1)[]) {
        const rw = makeWheelAssembly(0.68, 0.65);
        rw.position.set(-0.88, 0.25, side * 0.62);
        wheels.push(rw);
        vg.add(rw);
      }

      const hl = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.12, 0.12, 0.08, 12)),
        headMat,
      );
      hl.rotation.z = Math.PI / 2;
      hl.position.set(1.32, 0.72, 0);

      const tlGeo = trackGeo(new THREE.BoxGeometry(0.08, 0.14, 0.2));
      const indGeo = trackGeo(new THREE.BoxGeometry(0.08, 0.12, 0.12));
      for (const side of [-1, 1] as (-1 | 1)[]) {
        const tl = new THREE.Mesh(tlGeo, brakeMat);
        tl.position.set(-1.38, 0.64, side * 0.44);
        const indMat = side === -1 ? leftIndMat : rightIndMat;
        const indF = new THREE.Mesh(indGeo, indMat);
        indF.position.set(1.24, 0.92, side * 0.42);
        const indR = new THREE.Mesh(indGeo, indMat);
        indR.position.set(-1.38, 0.64, side * 0.58);
        chassisGroup.add(tl, indF, indR);
      }

      chassisGroup.add(
        chassisBase,
        yellowStripe,
        frontCowl,
        frontBand,
        frontMudguard,
        autoBar,
        windFrame,
        windGlass,
        roof,
        backCanopy,
        driverSeat,
        passSeat,
        hl,
      );
      addDentTarget(frontCowl, 'z', 1);
      addDentTarget(roof, 'x', 1);
      addNumberPlate(1.31, 0.46, 0, 0, true);
      addNumberPlate(-1.38, 0.46, 0, Math.PI, true);
      addScratchPanels(2.45, 1.32, 0.62, 0.42);
      addShadowPlane(2.7, 1.45);
      halfLen = 1.48;
      halfWid = 0.74;
    } else {
      // Detailed Commuter Motorcycle + Articulated Rider
      const tankColor = idx % 2 === 0 ? 0xef4444 : 0x0284c7;
      const frameMat = trackMat(
        new THREE.MeshPhysicalMaterial({
          color: tankColor,
          roughness: 0.2,
          metalness: 0.5,
          clearcoat: 0.85,
        }),
      );
      const riderJacketMat = trackMat(
        new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.72 }),
      );
      const tank = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.62, 0.34, 0.34)), frameMat);
      tank.position.set(0.18, 0.82, 0);
      const seat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.68, 0.14, 0.28)), bumperMat);
      seat.position.set(-0.28, 0.76, 0);
      const engineBlock = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.42, 0.32, 0.3)),
        chromeTrimMat,
      );
      engineBlock.position.set(0.05, 0.48, 0);
      const fork = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.035, 0.035, 0.72, 8)),
        chromeTrimMat,
      );
      fork.position.set(0.55, 0.66, 0);
      fork.rotation.z = 0.34;
      const bar = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.02, 0.02, 0.64, 8)),
        bumperMat,
      );
      bar.rotation.x = Math.PI / 2;
      bar.position.set(0.42, 1.0, 0);
      const exhaust = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.045, 0.035, 0.82, 8)),
        chromeTrimMat,
      );
      exhaust.rotation.z = Math.PI / 2;
      exhaust.position.set(-0.32, 0.34, 0.2);

      const riderTorso = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.32, 0.54, 0.4)),
        riderJacketMat,
      );
      riderTorso.position.set(-0.14, 1.15, 0);
      riderTorso.rotation.z = -0.22;
      const helmet = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.16, 12, 10)),
        trackMat(
          new THREE.MeshPhysicalMaterial({ color: 0xf8fafc, roughness: 0.16, clearcoat: 0.85 }),
        ),
      );
      helmet.position.set(-0.04, 1.54, 0);
      const visor = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.08, 0.24)), glassMat);
      visor.position.set(0.07, 1.54, 0);

      for (const wx of [0.66, -0.62]) {
        const w = makeWheelAssembly(0.84, 0.55);
        w.position.set(wx, 0.31, 0);
        wheels.push(w);
        vg.add(w);
      }

      const hl = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.1, 0.14, 0.16)), headMat);
      hl.position.set(0.68, 0.9, 0);
      const tl = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.12, 0.16)), brakeMat);
      tl.position.set(-0.78, 0.82, 0);
      const indGeo = trackGeo(new THREE.BoxGeometry(0.06, 0.08, 0.08));
      for (const side of [-1, 1] as (-1 | 1)[]) {
        const indMat = side === -1 ? leftIndMat : rightIndMat;
        const ind = new THREE.Mesh(indGeo, indMat);
        ind.position.set(-0.74, 0.82, side * 0.16);
        chassisGroup.add(ind);
      }
      chassisGroup.add(tank, seat, engineBlock, fork, bar, exhaust, riderTorso, helmet, visor, hl, tl);
      addDentTarget(tank, 'x', 1);
      addScratchPanels(0.7, 0.35, 0.82, 0.28);
      addShadowPlane(1.75, 0.65);
      halfLen = 1.0;
      halfWid = 0.42;
    }

    return {
      vg,
      chassisGroup,
      halfLen,
      halfWid,
      wheels,
      headMat,
      brakeMat,
      leftIndMat,
      rightIndMat,
      scratchMat,
      dentTargets,
    };
  };

  const trafficAgents: TrafficAgent[] = [];
  const laneTemplates: {
    kind: TrafficKind;
    axis: 'x' | 'z';
    dir: 1 | -1;
    laneCoord: number;
    posAlong: number;
    minBound: number;
    maxBound: number;
    speed: number;
    turnSide?: -1 | 0 | 1;
  }[] = [
    // INDIAN LEFT-HAND TRAFFIC (KEEP LEFT):
    // Facing +X (Eastbound, dir:1) keeps left in -Z | Facing -X (Westbound, dir:-1) keeps left in +Z
    // Facing +Z (Southbound, dir:1) keeps left in +X | Facing -Z (Northbound, dir:-1) keeps left in -X

    // Main Highway Eastbound (-Z lanes) & Westbound (+Z lanes) — runs through Aravalli West Tunnel x=-460
    { kind: 'car', axis: 'x', dir: 1, laneCoord: -5.5, posAlong: -580, minBound: -680, maxBound: 680, speed: 15 },
    { kind: 'auto', axis: 'x', dir: 1, laneCoord: -3.5, posAlong: -150, minBound: -680, maxBound: 680, speed: 11.5 },
    { kind: 'suv', axis: 'x', dir: 1, laneCoord: -5.5, posAlong: -210, minBound: -680, maxBound: 680, speed: 14.5 },
    { kind: 'bus', axis: 'x', dir: 1, laneCoord: -6.2, posAlong: -90, minBound: -680, maxBound: 680, speed: 11.5 },
    { kind: 'bike', axis: 'x', dir: 1, laneCoord: -3.1, posAlong: 25, minBound: -680, maxBound: 680, speed: 17.5 },
    { kind: 'auto', axis: 'x', dir: 1, laneCoord: -3.5, posAlong: 115, minBound: -680, maxBound: 680, speed: 12 },
    { kind: 'truck', axis: 'x', dir: 1, laneCoord: -6.4, posAlong: 320, minBound: -680, maxBound: 680, speed: 10.5 },

    { kind: 'car', axis: 'x', dir: -1, laneCoord: 5.5, posAlong: 540, minBound: -680, maxBound: 680, speed: 15.5 },
    { kind: 'auto', axis: 'x', dir: -1, laneCoord: 3.5, posAlong: 265, minBound: -680, maxBound: 680, speed: 12 },
    { kind: 'suv', axis: 'x', dir: -1, laneCoord: 5.5, posAlong: 185, minBound: -680, maxBound: 680, speed: 15 },
    { kind: 'truck', axis: 'x', dir: -1, laneCoord: 6.4, posAlong: 70, minBound: -680, maxBound: 680, speed: 11 },
    { kind: 'auto', axis: 'x', dir: -1, laneCoord: 3.5, posAlong: -15, minBound: -680, maxBound: 680, speed: 11.5 },
    { kind: 'bike', axis: 'x', dir: -1, laneCoord: 3.1, posAlong: -55, minBound: -680, maxBound: 680, speed: 17 },
    { kind: 'bus', axis: 'x', dir: -1, laneCoord: 6.0, posAlong: -380, minBound: -680, maxBound: 680, speed: 12 },

    // Central Avenue Southbound (+X) & Northbound (-X) — runs through Shivalik Tunnel at z = 295
    { kind: 'car', axis: 'z', dir: 1, laneCoord: 4.2, posAlong: -520, minBound: -680, maxBound: 680, speed: 14 },
    { kind: 'auto', axis: 'z', dir: 1, laneCoord: 2.8, posAlong: -82, minBound: -680, maxBound: 680, speed: 11.5 },
    { kind: 'suv', axis: 'z', dir: 1, laneCoord: 4.2, posAlong: -155, minBound: -680, maxBound: 680, speed: 14.5 },
    { kind: 'bike', axis: 'z', dir: 1, laneCoord: 2.4, posAlong: 48, minBound: -680, maxBound: 680, speed: 16 },
    { kind: 'bus', axis: 'z', dir: -1, laneCoord: -4.2, posAlong: 240, minBound: -680, maxBound: 680, speed: 11 },
    { kind: 'auto', axis: 'z', dir: -1, laneCoord: -2.8, posAlong: 75, minBound: -680, maxBound: 680, speed: 12 },
    { kind: 'car', axis: 'z', dir: -1, laneCoord: -4.2, posAlong: 480, minBound: -680, maxBound: 680, speed: 15 },

    // North & South Ring Roads (z = -120, +120)
    { kind: 'truck', axis: 'x', dir: 1, laneCoord: -123.5, posAlong: -180, minBound: -555, maxBound: 555, speed: 11 },
    { kind: 'car', axis: 'x', dir: -1, laneCoord: -116.5, posAlong: 110, minBound: -555, maxBound: 555, speed: 15 },
    { kind: 'auto', axis: 'x', dir: 1, laneCoord: 116.5, posAlong: -65, minBound: -555, maxBound: 555, speed: 12 },
    { kind: 'bus', axis: 'x', dir: 1, laneCoord: 116.5, posAlong: -140, minBound: -555, maxBound: 555, speed: 12 },
    { kind: 'suv', axis: 'x', dir: -1, laneCoord: 123.5, posAlong: 140, minBound: -555, maxBound: 555, speed: 14.5 },

    // West & East Avenues (x = -120, +120)
    { kind: 'car', axis: 'z', dir: 1, laneCoord: -116.5, posAlong: -150, minBound: -555, maxBound: 555, speed: 14 },
    { kind: 'bike', axis: 'z', dir: -1, laneCoord: -123.5, posAlong: 90, minBound: -555, maxBound: 555, speed: 16.5 },
    { kind: 'auto', axis: 'z', dir: 1, laneCoord: 123.5, posAlong: -45, minBound: -555, maxBound: 555, speed: 11.8 },
    { kind: 'truck', axis: 'z', dir: 1, laneCoord: 123.5, posAlong: -120, minBound: -555, maxBound: 555, speed: 11 },
    { kind: 'car', axis: 'z', dir: -1, laneCoord: 116.5, posAlong: 150, minBound: -555, maxBound: 555, speed: 15 },

    // Countryside Perimeter & Outer Express Loop (x = ±360, ±560, z = ±360, ±560)
    { kind: 'car', axis: 'x', dir: 1, laneCoord: -363, posAlong: -180, minBound: -555, maxBound: 555, speed: 16 },
    { kind: 'truck', axis: 'x', dir: -1, laneCoord: 363, posAlong: 160, minBound: -555, maxBound: 555, speed: 12 },
    { kind: 'bus', axis: 'z', dir: 1, laneCoord: 363, posAlong: -120, minBound: -555, maxBound: 555, speed: 13 },
    { kind: 'suv', axis: 'x', dir: 1, laneCoord: -563, posAlong: -240, minBound: -555, maxBound: 555, speed: 17 },
    { kind: 'car', axis: 'z', dir: -1, laneCoord: -563, posAlong: 220, minBound: -555, maxBound: 555, speed: 16 },

    // Flyover Expressway Traffic (Keep Left: Eastbound -Z, Westbound +Z)
    { kind: 'car', axis: 'x', dir: 1, laneCoord: FLY_Z - 2.8, posAlong: -220, minBound: -238, maxBound: 355, speed: 15.5 },
    { kind: 'suv', axis: 'x', dir: 1, laneCoord: FLY_Z - 2.8, posAlong: 40, minBound: -238, maxBound: 355, speed: 15.0 },
    { kind: 'bike', axis: 'x', dir: -1, laneCoord: FLY_Z + 2.8, posAlong: 295, minBound: -238, maxBound: 355, speed: 17.0 },
    { kind: 'car', axis: 'x', dir: -1, laneCoord: FLY_Z + 2.8, posAlong: -40, minBound: -238, maxBound: 355, speed: 15.0 },
  ];

  laneTemplates.forEach((tpl, idx) => {
    const built = createVehicleMesh(tpl.kind, idx);
    if (tpl.axis === 'x') {
      built.vg.position.set(tpl.posAlong, 0, tpl.laneCoord);
      built.vg.rotation.y = tpl.dir === 1 ? 0 : Math.PI;
    } else {
      built.vg.position.set(tpl.laneCoord, 0, tpl.posAlong);
      built.vg.rotation.y = tpl.dir === 1 ? -Math.PI / 2 : Math.PI / 2;
    }
    group.add(built.vg);
    trafficAgents.push({
      kind: tpl.kind,
      axis: tpl.axis,
      dir: tpl.dir,
      laneCoord: tpl.laneCoord,
      posAlong: tpl.posAlong,
      minBound: tpl.minBound,
      maxBound: tpl.maxBound,
      cruiseSpeed: tpl.speed,
      currentSpeed: tpl.speed,
      group: built.vg,
      chassisGroup: built.chassisGroup,
      halfLen: built.halfLen,
      halfWid: built.halfWid,
      wheels: built.wheels,
      headMat: built.headMat,
      brakeMat: built.brakeMat,
      leftIndMat: built.leftIndMat,
      rightIndMat: built.rightIndMat,
      scratchMat: built.scratchMat,
      dentTargets: built.dentTargets,
      damageLevel: 0,
      hitShake: 0,
      hazardTimer: 0,
      suspHeave: 0,
      suspPitch: 0,
      suspPhase: idx * 0.83,
      turnSide: idx % 5 === 0 ? 1 : idx % 7 === 0 ? -1 : 0,
    });
  });

  // =========================================================
  // 10. HELPERS: GROUND ELEVATION, ZONE NAMES, COLLISION, UPDATE
  // =========================================================
  const computeFlyoverHeight = (x: number): number => {
    if (x <= FLY_WEST_START || x >= FLY_EAST_END) return 0;
    if (x < FLY_DECK_WEST) return ((x - FLY_WEST_START) / RAMP_RUN) * FLY_H;
    if (x > FLY_DECK_EAST) return ((FLY_EAST_END - x) / RAMP_RUN) * FLY_H;
    return FLY_H;
  };

  const getGroundHeightAt = (x: number, z: number, currentY: number): number => {
    // Elevated Flyover at z = -56 (x in [-202, +314], width 11.2m)
    if (
      x > FLY_WEST_START &&
      x < FLY_EAST_END &&
      z > FLY_Z - FLY_W / 2 &&
      z < FLY_Z + FLY_W / 2
    ) {
      const flyY = computeFlyoverHeight(x);
      // Unconditionally ride up/down ramps (no cross-street under ramps) & stay on elevated deck when >= 1.8m
      if (x <= FLY_DECK_WEST || x >= FLY_DECK_EAST || currentY > 1.8) {
        return flyY;
      }
    }
    // Slight crown arch on Main River Bridge (x in [155, 195], z in [-10, 10])
    if (x > 155 && x < 195 && Math.abs(z) < 10) {
      const norm = (x - 175) / 20;
      return Math.max(0, (1 - norm * norm) * 0.45);
    }
    // Petrol Forecourt Concrete Pads (City & East Highway Stations)
    for (let sIdx = 0; sIdx < petrolStations.length; sIdx++) {
      const b = petrolStations[sIdx].padBounds;
      if (x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ) {
        return 0.14;
      }
    }
    return 0;
  };

  const findNearestFuelBay = (x: number, z: number): FuelBayMatch => {
    let best = petrolStations[0].findNearestFuelBay(x, z);
    for (let i = 1; i < petrolStations.length; i++) {
      const cand = petrolStations[i].findNearestFuelBay(x, z);
      if (cand.distance < best.distance) {
        best = cand;
      }
    }
    return best;
  };

  const setPlayerRefuelState = (
    stationId: string | null,
    active: boolean,
    bikeX: number,
    bikeY: number,
    bikeZ: number,
  ) => {
    for (let i = 0; i < petrolStations.length; i++) {
      const st = petrolStations[i];
      st.setPlayerRefuelState(active && st.id === stationId, bikeX, bikeY, bikeZ);
    }
  };

  const getZoneNameAt = (x: number, z: number, y: number): string => {
    if (y > 1.8 && Math.abs(z - FLY_Z) < 8) return 'Express Flyover';
    if (Math.abs(x) < 12 && Math.abs(z - FLY_Z) < 10 && y <= 1.8) return 'Flyover Underpass';
    if (Math.abs(x) < 12 && z >= 268 && z <= 322) return 'Shivalik Tunnel';
    if (Math.abs(z) < 12 && x >= -486 && x <= -434) return 'Aravalli Tunnel';
    if (x > -324 && x < -286 && z > -56 && z < -12) return 'Bharat Junction Station';
    if (Math.abs(x + 295) < 16) return 'Railway Crossing';
    if (x > 12 && x < 36 && z > -36 && z < -12) return 'Bharat Superbike Showroom';
    if (x > -202 && x < -154 && z > -92 && z < -62) return 'Grand Bharat Mall';
    if (x > -202 && x < -154 && z > 42 && z < 86) return 'City Care Hospital';
    if (x > 40 && x < 94 && z > 152 && z < 196) return 'Sunrise Public School';
    if (x > 42 && x < 88 && z > -196 && z < -154) return 'Royal Palace Hotel';
    if (x > -88 && x < -40 && z > -194 && z < -156) return 'ISBT Bus Terminal';
    if (x > 154 && x < 196) return 'River Bridge';
    if (x > -106 && x < -22 && z > 20 && z < 106) return 'Central City Park';
    if (x > -62 && x < -30 && z > 12 && z < 34) return 'Bharat Fuel City';
    if (x > 270 && x < 302 && z > 12 && z < 34) return 'Bharat Fuel East';
    if (x > 30 && x < 62 && z > 12 && z < 36) return 'Highway Dhaba';
    if (Math.abs(Math.abs(x) - 560) < 13 || Math.abs(Math.abs(z) - 560) < 13) {
      return 'Outer Express Loop';
    }
    if (Math.abs(x) > 375 || Math.abs(z) > 375) return 'Village Countryside';
    if (Math.abs(z) < 13) return 'Main Expressway';
    if (Math.abs(x) < 12) return 'Central Avenue';
    if (Math.abs(z + 120) < 12 || Math.abs(z - 120) < 12) return 'Ring Road';
    if (Math.abs(z + 240) < 12 || Math.abs(z - 240) < 12 || Math.abs(x + 240) < 12 || Math.abs(x - 240) < 12) {
      return 'Metro Outer Loop';
    }
    return 'Metro City';
  };

  const findNearestInteractivePlace = (x: number, z: number): InteractivePlaceMatch | null => {
    const showroomDist = Math.hypot(x - 24, z - -16.5);
    const dhabaDist = Math.hypot(x - 46, z - 16.5);
    const stationDist = Math.hypot(x - -313, z - -22);

    const candidates: InteractivePlaceMatch[] = [
      {
        id: 'showroom',
        title: 'Bharat Superbike Showroom',
        subtitle: 'Browse 32 bikes, free test rides & custom studio',
        actionLabel: 'Enter Showroom',
        distance: showroomDist,
      },
      {
        id: 'dhaba',
        title: 'Highway Dhaba Pit-Stop',
        subtitle: 'Grab masala chai & snack bonus (+₹500)',
        actionLabel: 'Chai Break (+₹500)',
        distance: dhabaDist,
      },
      {
        id: 'railway-station',
        title: 'Bharat Junction Station',
        subtitle: 'Platform 1 Express Railways · Sound train horn',
        actionLabel: 'Collect Ticket Bonus (+₹400)',
        distance: stationDist,
      },
    ];

    candidates.sort((a, b) => a.distance - b.distance);
    return candidates[0].distance <= 11.5 ? candidates[0] : null;
  };

  const getEnvironmentDistances = (x: number, y: number, z: number) => {
    let minSq = 999999;
    for (let i = 0; i < trafficAgents.length; i++) {
      const p = trafficAgents[i].group.position;
      if (Math.abs(p.y - y) > 4.5) continue;
      const dSq = (p.x - x) * (p.x - x) + (p.z - z) * (p.z - z);
      if (dSq < minSq) minSq = dSq;
    }
    return {
      nearestTrafficDist: Math.sqrt(minSq),
      trainDist: expansion.getTrainDistance(x, z),
    };
  };

  const resolveCollision = (
    px: number,
    py: number,
    pz: number,
    radius: number,
    impactSpeedKmh = 0,
  ): { x: number; z: number; collided: boolean; hitDynamic: boolean } => {
    let x = THREE.MathUtils.clamp(px, -WORLD_LIMIT, WORLD_LIMIT);
    let z = THREE.MathUtils.clamp(pz, -WORLD_LIMIT, WORLD_LIMIT);
    let collided = x !== px || z !== pz;
    let hitDynamic = false;

    // Flyover side crash barriers when on elevated deck or climbing ramps
    if (py > 0.45 && Math.abs(z - FLY_Z) < 10 && x > FLY_WEST_START + 1 && x < FLY_EAST_END - 1) {
      const minFlyZ = FLY_Z - FLY_W / 2 + 0.52 + radius;
      const maxFlyZ = FLY_Z + FLY_W / 2 - 0.52 - radius;
      if (z < minFlyZ) {
        z = minFlyZ;
        collided = true;
      } else if (z > maxFlyZ) {
        z = maxFlyZ;
        collided = true;
      }
    }

    // Static AABB colliders (buildings, trees, pillars, river banks)
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if (c.maxY !== undefined && py > c.maxY) continue;
      if (c.minY !== undefined && py < c.minY - 0.5) continue;

      const closestX = Math.max(c.minX, Math.min(x, c.maxX));
      const closestZ = Math.max(c.minZ, Math.min(z, c.maxZ));
      const dx = x - closestX;
      const dz = z - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < radius * radius) {
        collided = true;
        if (distSq > 0.00001) {
          const dist = Math.sqrt(distSq);
          const push = radius - dist;
          x += (dx / dist) * push;
          z += (dz / dist) * push;
        } else {
          x += radius;
        }
      }
    }

    // Dynamic traffic vehicle AABB collision + non-graphic scratches/dents
    for (let i = 0; i < trafficAgents.length; i++) {
      const t = trafficAgents[i];
      const vy = t.group.position.y;
      if (Math.abs(py - vy) > 2.0) continue;

      const tx = t.group.position.x;
      const tz = t.group.position.z;
      const hw = t.axis === 'x' ? t.halfLen : t.halfWid;
      const hd = t.axis === 'x' ? t.halfWid : t.halfLen;

      const closestX = Math.max(tx - hw, Math.min(x, tx + hw));
      const closestZ = Math.max(tz - hd, Math.min(z, tz + hd));
      const dx = x - closestX;
      const dz = z - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < radius * radius) {
        collided = true;
        hitDynamic = true;
        if (impactSpeedKmh > 12) {
          const severity = THREE.MathUtils.clamp((impactSpeedKmh - 10) / 85, 0.14, 0.55);
          t.damageLevel = Math.min(1, t.damageLevel + severity * 0.48);
          t.hitShake = Math.max(t.hitShake, severity * 0.9);
          t.hazardTimer = 4.2;
          t.scratchMat.opacity = Math.min(0.88, 0.24 + t.damageLevel * 0.65);
          for (let d = 0; d < t.dentTargets.length; d++) {
            const dtItem = t.dentTargets[d];
            const dentAmt = t.damageLevel * 0.095;
            if (dtItem.tiltAxis === 'z') {
              dtItem.mesh.rotation.z = dtItem.baseRot.z + dtItem.tiltSign * dentAmt * 1.4;
              dtItem.mesh.position.x = dtItem.basePos.x - dtItem.tiltSign * dentAmt * 0.25;
            } else {
              dtItem.mesh.rotation.x = dtItem.baseRot.x + dtItem.tiltSign * dentAmt * 1.5;
              dtItem.mesh.position.y = dtItem.basePos.y - dentAmt * 0.18;
            }
          }
        }
        if (distSq > 0.0001) {
          const dist = Math.sqrt(distSq);
          const push = radius - dist;
          x += (dx / dist) * push;
          z += (dz / dist) * push;
        } else {
          z += radius;
        }
      }
    }

    // Animated Indian Express Train collision check
    const trainHit = expansion.resolveTrainCollision(x, py, z, radius);
    if (trainHit.collided) {
      x = trainHit.x;
      z = trainHit.z;
      collided = true;
    }

    return { x, z, collided, hitDynamic };
  };

  const blips: TrafficBlip[] = trafficAgents.map((t) => ({
    x: t.group.position.x,
    z: t.group.position.z,
    kind: t.kind,
  }));

  const getTrafficBlips = () => {
    for (let i = 0; i < trafficAgents.length; i++) {
      blips[i].x = trafficAgents[i].group.position.x;
      blips[i].z = trafficAgents[i].group.position.z;
    }
    return blips;
  };

  const lifeCtx: PlayerLifeContext = { x: 0, y: 0, z: 0, speedKmh: 0, hornActive: false };

  const update = (
    dt: number,
    elapsed: number,
    timeOfDay: TimeOfDay,
    weather: WeatherMode,
    playerPos?: { x: number; y: number; z: number; speedKmh?: number; hornActive?: boolean },
  ) => {
    // Animate flowing PBR river shader + textures, bobbing boats, wake ripples & NPC city life/train
    riverUniforms.uTime.value = elapsed;
    textures.waterNormal.offset.y += dt * 0.095;
    textures.waterNormal.offset.x += dt * 0.022;
    textures.waterMap.offset.y += dt * 0.042;
    for (let b = 0; b < riverBoats.length; b++) {
      const boat = riverBoats[b];
      boat.mesh.position.y = -0.55 + Math.sin(elapsed * 1.9 + boat.phase) * 0.045;
      boat.mesh.rotation.z = Math.sin(elapsed * 1.45 + boat.phase) * 0.042;
      boat.mesh.rotation.x = Math.cos(elapsed * 1.15 + boat.phase) * 0.028;
    }
    const wakePulse = 0.92 + Math.sin(elapsed * 3.1) * 0.1;
    for (let w = 0; w < riverWakeRings.length; w++) {
      riverWakeRings[w].scale.setScalar(wakePulse + (w % 2) * 0.06);
    }
    petrolStation.update(dt, elapsed, timeOfDay);
    petrolStationEast.update(dt, elapsed, timeOfDay);
    if (playerPos) {
      lifeCtx.x = playerPos.x;
      lifeCtx.y = playerPos.y;
      lifeCtx.z = playerPos.z;
      lifeCtx.speedKmh = playerPos.speedKmh ?? 0;
      lifeCtx.hornActive = Boolean(playerPos.hornActive);
    }
    expansion.update(dt, elapsed, timeOfDay, playerPos ? lifeCtx : undefined);

    // Wet reflective road sheen during Rainy weather
    const isRain = weather === 'rain';
    const targetRoadRough = isRain ? 0.16 : 0.62;
    const targetRoadMetal = isRain ? 0.48 : 0.16;
    const targetRoadEnv = isRain ? 2.15 : 1.25;
    const wetBlend = Math.min(1, dt * 2.5);
    for (let i = 0; i < roadMaterials.length; i++) {
      const rm = roadMaterials[i];
      if (Math.abs(rm.roughness - targetRoadRough) > 0.005) {
        rm.roughness = THREE.MathUtils.lerp(rm.roughness, targetRoadRough, wetBlend);
        rm.metalness = THREE.MathUtils.lerp(rm.metalness, targetRoadMetal, wetBlend);
        rm.envMapIntensity = THREE.MathUtils.lerp(rm.envMapIntensity, targetRoadEnv, wetBlend);
      }
    }

    // Sunrise / Day / Sunset / Night city lighting intensities
    const nightAmt =
      timeOfDay === 'night' ? 1 : timeOfDay === 'sunset' ? 0.55 : timeOfDay === 'sunrise' ? 0.42 : 0.05;
    const isDay = timeOfDay === 'day';
    skyscraperMat.emissiveIntensity = 0.08 + nightAmt * 1.25;
    lampHeadMat.emissiveIntensity = isDay ? 0.05 : timeOfDay === 'night' ? 2.8 : 1.4;
    flyLampMat.emissiveIntensity = isDay ? 0.08 : timeOfDay === 'night' ? 2.9 : 1.45;
    lightPoolMat.opacity = isDay ? 0.0 : timeOfDay === 'night' ? 0.36 : 0.16;
    beaconMat.emissiveIntensity =
      isDay ? 0.15 : 0.6 + Math.max(0, Math.sin(elapsed * 3.2)) * 2.2;

    // Cycle Traffic Signals (12s period: 0-5 NS Green, 5-6 NS Amber, 6-11 EW Green, 11-12 EW Amber)
    for (let i = 0; i < signalNodes.length; i++) {
      const s = signalNodes[i];
      const t = (elapsed + s.phaseOffset) % 12;
      const nsGreenOn = t < 5;
      const nsAmberOn = t >= 5 && t < 6;
      const ewGreenOn = t >= 6 && t < 11;
      const ewAmberOn = t >= 11;

      s.nsGreen.color.setHex(nsGreenOn ? 0x22c55e : 0x1f2937);
      s.nsAmber.color.setHex(nsAmberOn ? 0xf59e0b : 0x1f2937);
      s.nsRed.color.setHex(!nsGreenOn && !nsAmberOn ? 0xef4444 : 0x1f2937);

      s.ewGreen.color.setHex(ewGreenOn ? 0x22c55e : 0x1f2937);
      s.ewAmber.color.setHex(ewAmberOn ? 0xf59e0b : 0x1f2937);
      s.ewRed.color.setHex(!ewGreenOn && !ewAmberOn ? 0xef4444 : 0x1f2937);

      s.isNsGreen = nsGreenOn;
      s.isEwGreen = ewGreenOn;
    }

    const headIntensity = isDay && !isRain ? 0.35 : 2.6;
    const indBlink = Math.sin(elapsed * 9.5) > 0 ? 2.8 : 0.06;

    // Advance Moving Traffic Vehicles with Signal Stopping, Collision Avoidance & Suspension/Wheel Animations
    for (let i = 0; i < trafficAgents.length; i++) {
      const a = trafficAgents[i];
      let targetSpeed = a.cruiseSpeed;
      const isFlyoverLane = Math.abs(a.laneCoord - FLY_Z) < 6;

      // 1. Traffic Signal Stop Check (stop smoothly before crosswalks when red/amber)
      if (!isFlyoverLane) {
        for (let sIdx = 0; sIdx < signalNodes.length; sIdx++) {
          const sig = signalNodes[sIdx];
          const crossAxisDist =
            a.axis === 'x' ? Math.abs(a.laneCoord - sig.iz) : Math.abs(a.laneCoord - sig.ix);
          if (crossAxisDist > 12) continue;

          const sigPos = a.axis === 'x' ? sig.ix : sig.iz;
          const distToCenter = (sigPos - a.posAlong) * a.dir;
          const distToStopLine = distToCenter - 13.5 - a.halfLen;
          const hasGreen = a.axis === 'x' ? sig.isEwGreen : sig.isNsGreen;

          if (!hasGreen && distToStopLine > -0.5 && distToStopLine < 24) {
            targetSpeed = Math.min(targetSpeed, Math.max(0, (distToStopLine / 24) * a.cruiseSpeed * 0.6));
            if (distToStopLine < 2.2) targetSpeed = 0;
          }
        }
      }

      // 2. Ahead Vehicle Collision Avoidance
      const span = a.maxBound - a.minBound;
      for (let j = 0; j < trafficAgents.length; j++) {
        if (i === j) continue;
        const b = trafficAgents[j];
        if (a.axis !== b.axis || a.dir !== b.dir) continue;
        if (Math.abs(a.laneCoord - b.laneCoord) > a.halfWid + b.halfWid + 0.5) continue;

        let rawDiff = (b.posAlong - a.posAlong) * a.dir;
        if (rawDiff < -span * 0.5) rawDiff += span;
        const gap = rawDiff - (a.halfLen + b.halfLen);
        if (gap > -1.0 && gap < 20) {
          if (gap < 4.0) {
            targetSpeed = 0;
          } else {
            const safeRatio = (gap - 4.0) / 16.0;
            targetSpeed = Math.min(targetSpeed, b.currentSpeed + safeRatio * (a.cruiseSpeed - b.currentSpeed));
          }
        }
      }

      // 3. Player Motorcycle Collision Avoidance
      if (playerPos) {
        const vehY = a.group.position.y;
        if (Math.abs(playerPos.y - vehY) < 2.0) {
          const latDist =
            a.axis === 'x'
              ? Math.abs(playerPos.z - a.laneCoord)
              : Math.abs(playerPos.x - a.laneCoord);
          if (latDist < a.halfWid + 1.05) {
            const playerAlong = a.axis === 'x' ? playerPos.x : playerPos.z;
            const gapToPlayer = (playerAlong - a.posAlong) * a.dir - (a.halfLen + 1.2);
            if (gapToPlayer > -0.5 && gapToPlayer < 17) {
              targetSpeed =
                gapToPlayer < 3.6
                  ? 0
                  : Math.min(targetSpeed, ((gapToPlayer - 3.6) / 13.4) * a.cruiseSpeed);
            }
          }
        }
      }

      // 4. Smooth Acceleration / Braking & Brake Lights + Hazard Flashers
      const accelRate = targetSpeed > a.currentSpeed ? 7.5 : 15.5;
      const prevSpeed = a.currentSpeed;
      a.currentSpeed = THREE.MathUtils.lerp(
        a.currentSpeed,
        targetSpeed,
        Math.min(1, dt * accelRate),
      );
      if (a.currentSpeed < 0.08 && targetSpeed === 0) a.currentSpeed = 0;

      const isBrakingNow = targetSpeed < a.currentSpeed - 0.45 || a.currentSpeed < 0.5;
      const longAccel = (a.currentSpeed - prevSpeed) / Math.max(dt, 0.008);
      a.headMat.emissiveIntensity = headIntensity;
      a.brakeMat.emissiveIntensity = isBrakingNow ? 3.4 : isDay && !isRain ? 0.5 : 1.85;

      // Hazard blinkers activate briefly after collision, else turn indicator near intersections
      let nearIntersection = false;
      if (!isFlyoverLane && a.turnSide !== 0) {
        for (let sIdx = 0; sIdx < signalNodes.length; sIdx++) {
          const sig = signalNodes[sIdx];
          const dCenter = ((a.axis === 'x' ? sig.ix : sig.iz) - a.posAlong) * a.dir;
          if (dCenter > -4 && dCenter < 26) {
            nearIntersection = true;
            break;
          }
        }
      }
      if (a.hazardTimer > 0) {
        a.hazardTimer = Math.max(0, a.hazardTimer - dt);
        a.leftIndMat.emissiveIntensity = indBlink;
        a.rightIndMat.emissiveIntensity = indBlink;
      } else {
        a.leftIndMat.emissiveIntensity = nearIntersection && a.turnSide === -1 ? indBlink : 0.04;
        a.rightIndMat.emissiveIntensity = nearIntersection && a.turnSide === 1 ? indBlink : 0.04;
      }

      // Advance along lane & spin wheels proportionally
      a.posAlong += a.dir * a.currentSpeed * dt;
      if (a.posAlong > a.maxBound) a.posAlong = a.minBound;
      else if (a.posAlong < a.minBound) a.posAlong = a.maxBound;

      const wheelStep = (a.currentSpeed / 0.36) * dt;
      for (let w = 0; w < a.wheels.length; w++) {
        a.wheels[w].rotation.z -= wheelStep;
      }

      // Sprung chassis suspension bounce, longitudinal brake dive & impact roll jolt
      a.suspPhase += dt * (4.2 + a.currentSpeed * 0.42);
      const speedRatio = Math.min(1, a.currentSpeed / Math.max(1, a.cruiseSpeed));
      const roadBump =
        (Math.sin(a.suspPhase) * 0.011 + Math.sin(a.suspPhase * 2.1) * 0.005) * speedRatio;
      const targetPitch = THREE.MathUtils.clamp(-longAccel * 0.0018, -0.028, 0.024);
      a.suspHeave = THREE.MathUtils.lerp(a.suspHeave, roadBump, Math.min(1, dt * 12));
      a.suspPitch = THREE.MathUtils.lerp(a.suspPitch, targetPitch, Math.min(1, dt * 10));

      let hitRoll = 0;
      if (a.hitShake > 0.001) {
        hitRoll = Math.sin(elapsed * 28 + a.suspPhase) * a.hitShake * 0.085;
        a.hitShake = Math.max(0, a.hitShake - dt * 2.1);
      }
      a.chassisGroup.position.y = a.suspHeave;
      a.chassisGroup.rotation.z = a.suspPitch;
      a.chassisGroup.rotation.x = hitRoll;

      if (a.axis === 'x') {
        const y = getGroundHeightAt(a.posAlong, a.laneCoord, 3.0);
        a.group.position.set(a.posAlong, y, a.laneCoord);
        if (
          isFlyoverLane &&
          a.posAlong > FLY_WEST_START &&
          a.posAlong < FLY_EAST_END
        ) {
          const slope =
            a.posAlong < FLY_DECK_WEST
              ? Math.atan2(FLY_H, RAMP_RUN)
              : a.posAlong > FLY_DECK_EAST
                ? -Math.atan2(FLY_H, RAMP_RUN)
                : 0;
          a.group.rotation.z = a.dir === 1 ? slope : -slope;
        } else {
          a.group.rotation.z = 0;
        }
      } else {
        a.group.position.set(a.laneCoord, 0, a.posAlong);
        a.group.rotation.z = 0;
      }
    }
  };

  const landmarks: CityLandmark[] = [
    { id: 'showroom', label: 'Bharat Superbike Showroom', shortLabel: 'SHW', x: 24, z: -26, color: '#f97316' },
    { id: 'fuel', label: 'Bharat Fuel City', shortLabel: 'FUEL', x: -46, z: 23, color: '#ef4444' },
    { id: 'fuel2', label: 'Bharat Fuel East', shortLabel: 'FUEL2', x: 286, z: 23, color: '#ef4444' },
    { id: 'dhaba', label: 'Highway Dhaba', shortLabel: 'DHABA', x: 46, z: 24, color: '#f59e0b' },
    { id: 'park', label: 'Central Park', shortLabel: 'PARK', x: -64, z: 63, color: '#22c55e' },
    { id: 'flyover', label: 'Flyover', shortLabel: 'FLY', x: 0, z: FLY_Z, color: '#38bdf8' },
    { id: 'bridge', label: 'River Bridge', shortLabel: 'BRG', x: 175, z: 0, color: '#f97316' },
    { id: 'mall', label: 'Grand Bharat Mall', shortLabel: 'MALL', x: -178, z: -76, color: '#a855f7' },
    { id: 'hospital', label: 'City Care Hospital', shortLabel: 'HOSP', x: -178, z: 64, color: '#f43f5e' },
    { id: 'school', label: 'Sunrise School', shortLabel: 'SCH', x: 64, z: 175, color: '#eab308' },
    { id: 'hotel', label: 'Royal Palace Hotel', shortLabel: 'HTL', x: 64, z: -175, color: '#fbbf24' },
    { id: 'bus', label: 'ISBT Bus Hub', shortLabel: 'BUS', x: -64, z: -175, color: '#0ea5e9' },
    { id: 'tunnel', label: 'Shivalik Tunnel', shortLabel: 'TUN', x: 0, z: 295, color: '#2dd4bf' },
    { id: 'tunnel2', label: 'Aravalli Tunnel', shortLabel: 'TUN2', x: -460, z: 0, color: '#2dd4bf' },
    { id: 'rail', label: 'Bharat Junction Station', shortLabel: 'RAIL', x: -306, z: -34, color: '#cbd5e1' },
  ];

  const dispose = () => {
    petrolStation.dispose();
    petrolStationEast.dispose();
    expansion.dispose();
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
  };

  return {
    group,
    landmarks,
    getGroundHeightAt,
    getZoneNameAt,
    findNearestFuelBay,
    findNearestInteractivePlace,
    getEnvironmentDistances,
    setPlayerRefuelState,
    resolveCollision,
    getTrafficBlips,
    update,
    dispose,
  };
}

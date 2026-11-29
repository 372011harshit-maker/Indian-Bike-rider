import * as THREE from 'three';
import type { BikeBodyStyle, BikeModelSpec } from '../data/bikes';

export interface RiderAnimationInput {
  dt: number;
  elapsed: number;
  speedKmh: number;
  topSpeedKmh: number;
  steerInput: number; // +1 left, -1 right
  leanAngle: number;
  isThrottle: boolean;
  isBraking: boolean;
  ridingMode: 'normal' | 'sport';
  steerAngle: number; // actual front fork steer angle (rad)
}

export interface BikeRiderRig {
  group: THREE.Group;
  setPassengerVisible: (visible: boolean) => void;
  setFirstPersonMode: (active: boolean) => void;
  update: (input: RiderAnimationInput) => void;
  dispose: () => void;
}

const DOWN = new THREE.Vector3(0, -1, 0);

// Pre-allocated scratch math objects (zero allocations per frame)
const _vDir = new THREE.Vector3();
const _vPole = new THREE.Vector3();
const _vBend = new THREE.Vector3();
const _vShoulder = new THREE.Vector3();
const _vTarget = new THREE.Vector3();
const _vElbow = new THREE.Vector3();
const _vSeg = new THREE.Vector3();
const _vHip = new THREE.Vector3();
const _vGripLocal = new THREE.Vector3();
const _vTmp = new THREE.Vector3();
const _qFork = new THREE.Quaternion();

interface TwoBoneLimb {
  upper: THREE.Group;
  lower: THREE.Group;
  L1: number;
  L2: number;
}

function solveTwoBoneIK(
  limb: TwoBoneLimb,
  origin: THREE.Vector3,
  target: THREE.Vector3,
  poleHint: THREE.Vector3,
) {
  _vDir.subVectors(target, origin);
  const rawDist = _vDir.length();
  if (rawDist < 1e-4) return;
  _vDir.divideScalar(rawDist);

  const minReach = Math.abs(limb.L1 - limb.L2) + 0.015;
  const maxReach = limb.L1 + limb.L2 - 0.008;
  const d = THREE.MathUtils.clamp(rawDist, minReach, maxReach);

  const cosA = THREE.MathUtils.clamp(
    (limb.L1 * limb.L1 + d * d - limb.L2 * limb.L2) / (2 * limb.L1 * d),
    -1,
    1,
  );
  const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));

  // Orthogonalize pole hint against target ray
  const dotP = poleHint.dot(_vDir);
  _vBend.copy(poleHint).addScaledVector(_vDir, -dotP);
  if (_vBend.lengthSq() < 1e-5) {
    _vBend.set(0, 1, 0).addScaledVector(_vDir, -_vDir.y);
  }
  _vBend.normalize();

  _vElbow
    .copy(origin)
    .addScaledVector(_vDir, cosA * limb.L1)
    .addScaledVector(_vBend, sinA * limb.L1);

  // Orient upper bone from origin -> elbow
  _vSeg.subVectors(_vElbow, origin).normalize();
  limb.upper.position.copy(origin);
  limb.upper.quaternion.setFromUnitVectors(DOWN, _vSeg);

  // Orient lower bone from elbow -> target
  _vSeg.subVectors(target, _vElbow);
  const lowerLen = _vSeg.length();
  if (lowerLen > 1e-4) {
    _vSeg.divideScalar(lowerLen);
  } else {
    _vSeg.copy(DOWN);
  }
  limb.lower.position.copy(_vElbow);
  limb.lower.quaternion.setFromUnitVectors(DOWN, _vSeg);
}

interface RiderPoseSpec {
  riderSeat: [number, number, number];
  pillionSeat: [number, number, number];
  riderPeg: [number, number, number];
  pillionPeg: [number, number, number];
  baseTuck: number; // positive = forward lean around -Z
  maxTuck: number;
  pillionTuck: number;
}

function getPoseSpec(style: BikeBodyStyle): RiderPoseSpec {
  if (style === 'classic') {
    return {
      riderSeat: [-0.34, 0.77, 0],
      pillionSeat: [-0.55, 0.72, 0],
      riderPeg: [-0.28, 0.37, 0.215],
      pillionPeg: [-0.63, 0.43, 0.22],
      baseTuck: 0.11,
      maxTuck: 0.26,
      pillionTuck: 0.14,
    };
  }
  if (style === 'naked') {
    return {
      riderSeat: [-0.31, 0.79, 0],
      pillionSeat: [-0.57, 0.85, 0],
      riderPeg: [-0.28, 0.37, 0.215],
      pillionPeg: [-0.62, 0.45, 0.22],
      baseTuck: 0.28,
      maxTuck: 0.52,
      pillionTuck: 0.26,
    };
  }
  // sport / track / superbike
  return {
    riderSeat: [-0.31, 0.79, 0],
    pillionSeat: [-0.59, 0.865, 0],
    riderPeg: [-0.28, 0.37, 0.215],
    pillionPeg: [-0.62, 0.45, 0.22],
    baseTuck: 0.46,
    maxTuck: 0.74,
    pillionTuck: 0.36,
  };
}

export function buildBikeRiderAndPassenger(
  spec: BikeModelSpec,
  isSoftwareGl: boolean,
  chassisBody: THREE.Object3D,
  forkAssembly: THREE.Object3D | null,
  leftGripLocalInFork: THREE.Vector3,
  rightGripLocalInFork: THREE.Vector3,
): BikeRiderRig {
  const group = new THREE.Group();
  group.name = 'rider_and_pillion_rig';
  chassisBody.add(group);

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

  const pose = getPoseSpec(spec.bodyStyle);
  const accentHex = new THREE.Color(spec.accentColor).getHex();
  const primaryHex = new THREE.Color(spec.primaryColor).getHex();

  // Shared materials for realistic riding gear
  const jacketMainMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: spec.bodyStyle === 'classic' ? 0x3b2314 : 0x18181b,
      roughness: spec.bodyStyle === 'classic' ? 0.58 : 0.62,
      metalness: 0.08,
      sheen: 0.25,
      sheenRoughness: 0.65,
    }),
  );
  const jacketAccentMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: spec.bodyStyle === 'classic' ? 0x78350f : accentHex,
      roughness: 0.42,
      metalness: 0.22,
    }),
  );
  const denimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: spec.bodyStyle === 'classic' ? 0x1e293b : 0x111827,
      roughness: 0.84,
      metalness: 0.05,
    }),
  );
  const gloveMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.55, metalness: 0.15 }),
  );
  const bootMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x141418, roughness: 0.48, metalness: 0.2 }),
  );
  const bootSliderMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xd4d4d8, roughness: 0.25, metalness: 0.8 }),
  );
  const helmetShellMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: spec.bodyStyle === 'classic' ? 0xf8fafc : primaryHex,
      roughness: 0.09,
      metalness: 0.55,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      envMapIntensity: 1.85,
    }),
  );
  const helmetStripeMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: accentHex,
      roughness: 0.12,
      metalness: 0.4,
      clearcoat: 0.9,
    }),
  );
  const visorMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x090d16,
      roughness: 0.04,
      metalness: 0.92,
      clearcoat: 1.0,
      envMapIntensity: 2.1,
    }),
  );

  // Passenger distinct stylish streetwear gear
  const passJacketMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x1e3a8a,
      roughness: 0.68,
      metalness: 0.06,
      sheen: 0.2,
    }),
  );
  const passHoodMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.78 }),
  );
  const passPantsMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.82 }),
  );
  const passHelmetMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xe2e8f0,
      roughness: 0.1,
      metalness: 0.35,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      envMapIntensity: 1.75,
    }),
  );

  // Helper to build a proportional 2-bone IK limb (oriented along -Y from pivot)
  const createArmLimb = (
    parent: THREE.Object3D,
    upperMat: THREE.Material,
    lowerMat: THREE.Material,
    L1: number,
    L2: number,
  ): TwoBoneLimb => {
    const upper = new THREE.Group();
    const upperMesh = new THREE.Mesh(
      trackGeo(new THREE.CapsuleGeometry(0.044, Math.max(0.05, L1 - 0.08), 5, 10)),
      upperMat,
    );
    upperMesh.position.y = -L1 * 0.5;
    upperMesh.castShadow = !isSoftwareGl;
    const shoulderPad = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.056, 10, 8)), upperMat);
    const elbowPad = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.042, 8, 8)), lowerMat);
    elbowPad.position.y = -L1;
    upper.add(upperMesh, shoulderPad, elbowPad);

    const lower = new THREE.Group();
    const forearmMesh = new THREE.Mesh(
      trackGeo(new THREE.CapsuleGeometry(0.036, Math.max(0.05, L2 - 0.07), 5, 10)),
      lowerMat,
    );
    forearmMesh.position.y = -L2 * 0.48;
    forearmMesh.castShadow = !isSoftwareGl;
    const glove = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.068, 0.062, 0.056)), gloveMat);
    glove.position.y = -L2;
    lower.add(forearmMesh, glove);

    parent.add(upper, lower);
    return { upper, lower, L1, L2 };
  };

  const createLegLimb = (
    parent: THREE.Object3D,
    pantsMaterial: THREE.Material,
    L1: number,
    L2: number,
  ): TwoBoneLimb => {
    const upper = new THREE.Group();
    const thighMesh = new THREE.Mesh(
      trackGeo(new THREE.CapsuleGeometry(0.068, Math.max(0.08, L1 - 0.12), 5, 10)),
      pantsMaterial,
    );
    thighMesh.position.y = -L1 * 0.5;
    thighMesh.castShadow = !isSoftwareGl;
    const kneeArmor = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.056, 8, 8)), gloveMat);
    kneeArmor.position.y = -L1;
    upper.add(thighMesh, kneeArmor);

    const lower = new THREE.Group();
    const shinMesh = new THREE.Mesh(
      trackGeo(new THREE.CapsuleGeometry(0.052, Math.max(0.08, L2 - 0.1), 5, 10)),
      pantsMaterial,
    );
    shinMesh.position.y = -L2 * 0.46;
    shinMesh.castShadow = !isSoftwareGl;

    // Detailed Motorcycle Boot pointing forward (+X in chassis space when leg hangs down)
    const bootUpper = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.19, 0.078, 0.092)), bootMat);
    bootUpper.position.set(0.045, -L2 + 0.01, 0);
    bootUpper.castShadow = !isSoftwareGl;
    const bootCuff = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.054, 0.058, 0.12, 10)), bootMat);
    bootCuff.position.set(-0.01, -L2 + 0.06, 0);
    const toeSlider = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.055, 0.032, 0.096)), bootSliderMat);
    toeSlider.position.set(0.125, -L2 - 0.005, 0);
    lower.add(shinMesh, bootUpper, bootCuff, toeSlider);

    parent.add(upper, lower);
    return { upper, lower, L1, L2 };
  };

  const buildHelmet = (
    shellMat: THREE.Material,
    stripeMat: THREE.Material,
  ): THREE.Group => {
    const hGroup = new THREE.Group();
    const shell = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.124, 18, 14)), shellMat);
    shell.scale.set(1.12, 1.0, 0.96);
    shell.castShadow = !isSoftwareGl;

    const chinBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.11, 0.075, 0.16)), shellMat);
    chinBar.position.set(0.075, -0.055, 0);

    // Front Chin Vent Grille + Side Aero Winglet Trim
    const chinVent = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.02, 0.036, 0.088)), gloveMat);
    chinVent.position.set(0.125, -0.055, 0);
    const browGasket = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.127, 0.127, 0.014, 16, 1, false, -0.98, 1.96)),
      gloveMat,
    );
    browGasket.rotation.y = Math.PI / 2;
    browGasket.position.set(0.02, 0.044, 0);

    const aeroSpoiler = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.09, 0.032, 0.11)), stripeMat);
    aeroSpoiler.position.set(-0.12, 0.05, 0);
    aeroSpoiler.rotation.z = 0.25;

    const stripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 0.02, 0.035)), stripeMat);
    stripe.position.set(-0.01, 0.116, 0);

    for (const sz of [-0.095, 0.095]) {
      const sideTrim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.17, 0.022, 0.016)), stripeMat);
      sideTrim.position.set(-0.015, 0.028, sz);
      sideTrim.rotation.z = 0.12;
      hGroup.add(sideTrim);
    }

    // Curved Tinted Racing Visor facing +X
    const visor = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.126, 0.126, 0.064, 16, 1, false, -0.95, 1.9)),
      visorMat,
    );
    visor.rotation.y = Math.PI / 2;
    visor.position.set(0.02, 0.008, 0);

    hGroup.add(shell, chinBar, chinVent, browGasket, aeroSpoiler, stripe, visor);
    return hGroup;
  };

  // =========================================================
  // 1. PRIMARY RIDER
  // =========================================================
  const riderRoot = new THREE.Group();
  group.add(riderRoot);

  const riderPelvis = new THREE.Group();
  riderPelvis.position.set(...pose.riderSeat);
  riderRoot.add(riderPelvis);

  const pelvisMesh = new THREE.Mesh(
    trackGeo(new THREE.CapsuleGeometry(0.095, 0.12, 5, 10)),
    denimMat,
  );
  pelvisMesh.rotation.x = Math.PI / 2;
  pelvisMesh.scale.set(0.85, 1.0, 0.85);
  riderPelvis.add(pelvisMesh);

  const riderTorso = new THREE.Group();
  riderTorso.position.set(0, 0.05, 0);
  riderPelvis.add(riderTorso);

  const chestMesh = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.155, 0.122, 0.44, 14)),
    jacketMainMat,
  );
  chestMesh.scale.set(0.74, 1, 1.06);
  chestMesh.position.y = 0.22;
  chestMesh.castShadow = !isSoftwareGl;
  riderTorso.add(chestMesh);

  // Aero back speed-hump on sport riding jacket
  if (spec.bodyStyle !== 'classic') {
    const hump = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.1, 0.24, 0.14)), jacketAccentMat);
    hump.position.set(-0.105, 0.29, 0);
    hump.rotation.z = 0.18;
    riderTorso.add(hump);
  } else {
    const stripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.045, 0.28)), jacketAccentMat);
    stripe.position.set(0, 0.3, 0);
    riderTorso.add(stripe);
  }

  const shoulderBar = new THREE.Mesh(
    trackGeo(new THREE.CapsuleGeometry(0.07, 0.25, 5, 10)),
    jacketAccentMat,
  );
  shoulderBar.rotation.x = Math.PI / 2;
  shoulderBar.position.y = 0.42;
  riderTorso.add(shoulderBar);

  const neckMesh = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.045, 0.052, 0.08, 10)),
    gloveMat,
  );
  neckMesh.position.y = 0.48;
  riderTorso.add(neckMesh);

  const riderHead = buildHelmet(helmetShellMat, helmetStripeMat);
  riderHead.position.set(0.02, 0.59, 0);
  riderTorso.add(riderHead);

  // Rider Arms & Legs attached in chassisBody space via 2-bone IK
  const riderArmL = createArmLimb(riderRoot, jacketMainMat, jacketAccentMat, 0.29, 0.27);
  const riderArmR = createArmLimb(riderRoot, jacketMainMat, jacketAccentMat, 0.29, 0.27);
  const riderLegL = createLegLimb(riderRoot, denimMat, 0.41, 0.39);
  const riderLegR = createLegLimb(riderRoot, denimMat, 0.41, 0.39);

  // =========================================================
  // 2. PILLION PASSENGER
  // =========================================================
  const pillionRoot = new THREE.Group();
  group.add(pillionRoot);

  const passPelvis = new THREE.Group();
  passPelvis.position.set(...pose.pillionSeat);
  pillionRoot.add(passPelvis);

  const passPelvisMesh = new THREE.Mesh(
    trackGeo(new THREE.CapsuleGeometry(0.088, 0.11, 5, 10)),
    passPantsMat,
  );
  passPelvisMesh.rotation.x = Math.PI / 2;
  passPelvisMesh.scale.set(0.84, 1, 0.84);
  passPelvis.add(passPelvisMesh);

  const passTorso = new THREE.Group();
  passTorso.position.set(0, 0.045, 0);
  passPelvis.add(passTorso);

  const passChest = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.145, 0.115, 0.42, 14)),
    passJacketMat,
  );
  passChest.scale.set(0.72, 1, 1.02);
  passChest.position.y = 0.21;
  passChest.castShadow = !isSoftwareGl;
  passTorso.add(passChest);

  const passShoulder = new THREE.Mesh(
    trackGeo(new THREE.CapsuleGeometry(0.065, 0.22, 5, 10)),
    passHoodMat,
  );
  passShoulder.rotation.x = Math.PI / 2;
  passShoulder.position.y = 0.4;
  passTorso.add(passShoulder);

  const passHead = buildHelmet(passHelmetMat, jacketAccentMat);
  passHead.scale.setScalar(0.96);
  passHead.position.set(0.01, 0.56, 0);
  passTorso.add(passHead);

  const passArmL = createArmLimb(pillionRoot, passJacketMat, passHoodMat, 0.28, 0.26);
  const passArmR = createArmLimb(pillionRoot, passJacketMat, passHoodMat, 0.28, 0.26);
  const passLegL = createLegLimb(pillionRoot, passPantsMat, 0.4, 0.38);
  const passLegR = createLegLimb(pillionRoot, passPantsMat, 0.4, 0.38);

  // Track smoothed animation values
  let currentTuck = pose.baseTuck;
  let leftFootDownBlend = 1.0; // Starts stationary with left foot planted on ground
  let smoothedForkSteer = 0;

  const forkOrigin = forkAssembly ? forkAssembly.position.clone() : new THREE.Vector3(0.42, 0.89, 0);
  const forkBaseRotZ = forkAssembly ? forkAssembly.rotation.z : spec.bodyStyle === 'classic' ? 0.44 : 0.4;
  const _forkBaseQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, forkBaseRotZ));
  const _forkSteerQuat = new THREE.Quaternion();
  const _torsoQuat = new THREE.Quaternion();
  const _torsoEuler = new THREE.Euler(0, 0, 0, 'XYZ');

  const computeGripInChassis = (localGrip: THREE.Vector3, steerY: number, out: THREE.Vector3) => {
    _forkSteerQuat.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, steerY);
    _qFork.multiplyQuaternions(_forkBaseQuat, _forkSteerQuat);
    out.copy(localGrip).applyQuaternion(_qFork).add(forkOrigin);
  };

  const setPassengerVisible = (visible: boolean) => {
    pillionRoot.visible = visible;
  };

  const setFirstPersonMode = (active: boolean) => {
    riderHead.visible = !active;
    neckMesh.visible = !active;
  };

  const update = (input: RiderAnimationInput) => {
    const {
      dt,
      elapsed,
      speedKmh,
      topSpeedKmh,
      steerInput,
      leanAngle,
      isThrottle,
      isBraking,
      ridingMode,
      steerAngle,
    } = input;

    const speedRatio = THREE.MathUtils.clamp(speedKmh / Math.max(40, topSpeedKmh), 0, 1);
    const breath = Math.sin(elapsed * 2.2) * 0.008;
    const roadRipple = speedKmh > 6 ? Math.sin(elapsed * (12 + speedRatio * 18)) * 0.006 * speedRatio : 0;

    // 1. Dynamic Rider Tuck, Cornering Body Hang & Brake Brace
    const sportBonus = ridingMode === 'sport' ? 0.14 : 0;
    const throttleTuck = isThrottle ? 0.08 + speedRatio * (pose.maxTuck - pose.baseTuck) : speedRatio * 0.12;
    const brakeStraighten = isBraking && speedKmh > 8 ? -0.14 : 0;
    const targetTuck = THREE.MathUtils.clamp(
      pose.baseTuck + throttleTuck + sportBonus + brakeStraighten,
      0.06,
      0.84,
    );
    currentTuck = THREE.MathUtils.damp(currentTuck, targetTuck, 7.5, dt);
    smoothedForkSteer = THREE.MathUtils.damp(smoothedForkSteer, steerAngle, 12, dt);

    // Body shifts slightly inward into corners for authentic MotoGP/street riding posture
    const innerLeanX = -steerInput * 0.055 * Math.min(1, speedKmh / 45) + leanAngle * 0.25;
    riderPelvis.position.set(
      pose.riderSeat[0],
      pose.riderSeat[1] + roadRipple,
      pose.riderSeat[2] + steerInput * -0.025 * Math.min(1, speedKmh / 40),
    );
    riderTorso.rotation.set(innerLeanX, steerInput * 0.08, -(currentTuck + breath));

    // Rider looks into the turn & tilts head upright against tuck so visor stays forward!
    riderHead.rotation.set(
      -innerLeanX * 0.55,
      steerInput * 0.22,
      currentTuck * 0.72 + (isBraking ? -0.06 : 0),
    );

    // Compute exact Shoulder coordinates in chassisBody space
    _torsoEuler.set(riderTorso.rotation.x, riderTorso.rotation.y, riderTorso.rotation.z, 'XYZ');
    _torsoQuat.setFromEuler(_torsoEuler);

    for (const side of [-1, 1] as const) {
      const limb = side === -1 ? riderArmL : riderArmR;
      const gripLocal = side === -1 ? leftGripLocalInFork : rightGripLocalInFork;

      _vShoulder.set(0, 0.42, side * 0.185).applyQuaternion(_torsoQuat).add(riderPelvis.position);
      _vShoulder.y += 0.05;

      computeGripInChassis(gripLocal, smoothedForkSteer, _vGripLocal);

      // Elbow points slightly downward, outward and back
      _vPole.set(-0.32, -0.52, side * 0.72);
      solveTwoBoneIK(limb, _vShoulder, _vGripLocal, _vPole);
    }

    // Rider Legs: Left boot smoothly plants on ground when stopped, lifts onto footpeg when moving!
    const targetFootDown = speedKmh < 2.8 ? 1.0 : 0.0;
    leftFootDownBlend = THREE.MathUtils.damp(leftFootDownBlend, targetFootDown, 8.0, dt);

    for (const side of [-1, 1] as const) {
      const leg = side === -1 ? riderLegL : riderLegR;
      _vHip.set(
        riderPelvis.position.x + 0.02,
        riderPelvis.position.y - 0.02,
        riderPelvis.position.z + side * 0.105,
      );

      // Peg position vs ground foot-plant position (for Left side = -1)
      _vTarget.set(pose.riderPeg[0], pose.riderPeg[1] + 0.03, side * pose.riderPeg[2]);
      if (side === -1 && leftFootDownBlend > 0.005) {
        // Planted on asphalt just left of bike (compensated slightly for lean)
        _vTmp.set(-0.18, 0.045, -0.35);
        _vTarget.lerp(_vTmp, leftFootDownBlend);
      }

      // Knees point forward & slightly outward gripping tank
      _vPole.set(0.88, 0.24, side * 0.36);
      solveTwoBoneIK(leg, _vHip, _vTarget, _vPole);
    }

    // 2. Pillion Passenger Update (only if visible)
    if (pillionRoot.visible) {
      const passLean = -(pose.pillionTuck + currentTuck * 0.28 + breath * 0.8);
      passPelvis.position.set(
        pose.pillionSeat[0],
        pose.pillionSeat[1] + roadRipple * 1.15,
        pose.pillionSeat[2],
      );
      passTorso.rotation.set(innerLeanX * 0.65, steerInput * 0.05, passLean);
      passHead.rotation.set(
        -innerLeanX * 0.45,
        Math.sin(elapsed * 0.55) * 0.12 + steerInput * 0.14,
        -passLean * 0.68,
      );

      _torsoEuler.set(passTorso.rotation.x, passTorso.rotation.y, passTorso.rotation.z, 'XYZ');
      _torsoQuat.setFromEuler(_torsoEuler);

      // Passenger hands hold cleanly onto rider's waist/hips
      for (const side of [-1, 1] as const) {
        const pArm = side === -1 ? passArmL : passArmR;
        _vShoulder.set(0, 0.4, side * 0.175).applyQuaternion(_torsoQuat).add(passPelvis.position);
        _vShoulder.y += 0.045;

        // Waist hold target on rider's lower torso sides
        _vTarget.set(
          riderPelvis.position.x + 0.06,
          riderPelvis.position.y + 0.14,
          riderPelvis.position.z + side * 0.175,
        );
        _vPole.set(-0.28, -0.58, side * 0.72);
        solveTwoBoneIK(pArm, _vShoulder, _vTarget, _vPole);
      }

      // Passenger boots planted on rear pillion pegs
      for (const side of [-1, 1] as const) {
        const pLeg = side === -1 ? passLegL : passLegR;
        _vHip.set(
          passPelvis.position.x + 0.02,
          passPelvis.position.y - 0.02,
          passPelvis.position.z + side * 0.1,
        );
        _vTarget.set(pose.pillionPeg[0], pose.pillionPeg[1] + 0.03, side * pose.pillionPeg[2]);
        _vPole.set(0.86, 0.22, side * 0.42);
        solveTwoBoneIK(pLeg, _vHip, _vTarget, _vPole);
      }
    }
  };

  const dispose = () => {
    chassisBody.remove(group);
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
  };

  return { group, setPassengerVisible, setFirstPersonMode, update, dispose };
}

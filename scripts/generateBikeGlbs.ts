import fs from 'fs';
import path from 'path';
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BIKES, type BikeModelSpec } from '../src/data/bikes.ts';

// Polyfill FileReader for Node.js so GLTFExporter binary:true outputs valid GLB ArrayBuffer
if (typeof globalThis.FileReader === 'undefined') {
  class NodeFileReader {
    public result: ArrayBuffer | string | null = null;
    public onloadend: ((ev?: unknown) => void) | null = null;
    public onload: ((ev?: unknown) => void) | null = null;
    public onerror: ((ev?: unknown) => void) | null = null;

    readAsArrayBuffer(blob: Blob) {
      blob
        .arrayBuffer()
        .then((buf) => {
          this.result = buf;
          this.onload?.({ target: this });
          this.onloadend?.({ target: this });
        })
        .catch((err) => {
          this.onerror?.(err);
        });
    }
  }
  (globalThis as unknown as { FileReader: unknown }).FileReader = NodeFileReader;
}

interface LoftStation {
  x: number;
  yCenter: number;
  halfH: number;
  halfW: number;
  power?: number;
  topPinch?: number;
  bottomFlat?: number;
}

/**
 * Generates a smooth, automotive-grade sculpted 3D lofted surface from longitudinal stations.
 */
function createLoftedGeometry(stations: LoftStation[], radialSegs = 28): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const nStations = stations.length;

  for (let s = 0; s < nStations; s++) {
    const st = stations[s];
    const p = st.power ?? 1.0;
    const u = s / (nStations - 1);

    for (let r = 0; r <= radialSegs; r++) {
      const v = r / radialSegs;
      const theta = v * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      // Super-ellipse shaping for crisp character lines
      let z = Math.sign(cosT) * Math.pow(Math.abs(cosT), p) * st.halfW;
      let yRel = Math.sign(sinT) * Math.pow(Math.abs(sinT), p) * st.halfH;

      if (sinT > 0 && st.topPinch) {
        z *= 1 - st.topPinch * sinT;
      }
      if (sinT < 0 && st.bottomFlat) {
        yRel *= 1 - st.bottomFlat * Math.abs(sinT) * 0.35;
      }

      positions.push(st.x, st.yCenter + yRel, z);
      uvs.push(u, v);
    }
  }

  const ringStride = radialSegs + 1;
  for (let s = 0; s < nStations - 1; s++) {
    for (let r = 0; r < radialSegs; r++) {
      const a = s * ringStride + r;
      const b = (s + 1) * ringStride + r;
      const c = (s + 1) * ringStride + (r + 1);
      const d = s * ringStride + (r + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  // Cap front & back poles cleanly
  const frontCenterIdx = positions.length / 3;
  const st0 = stations[0];
  positions.push(st0.x, st0.yCenter, 0);
  uvs.push(0, 0.5);
  for (let r = 0; r < radialSegs; r++) {
    indices.push(frontCenterIdx, r + 1, r);
  }

  const backCenterIdx = positions.length / 3;
  const stN = stations[nStations - 1];
  positions.push(stN.x, stN.yCenter, 0);
  uvs.push(1, 0.5);
  const lastRingStart = (nStations - 1) * ringStride;
  for (let r = 0; r < radialSegs; r++) {
    indices.push(backCenterIdx, lastRingStart + r, lastRingStart + r + 1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates a realistic curved sport/classic tire cross-section via LatheGeometry.
 */
function createTireGeometry(outerRadius: number, width: number): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [];
  const halfW = width * 0.5;
  const innerR = outerRadius - width * 0.52;
  const steps = 20;

  // Inner bead to tread crown to inner bead
  for (let i = 0; i <= steps; i++) {
    const t = i / steps; // 0..1
    const angle = (t - 0.5) * Math.PI * 1.18;
    const z = Math.sin(angle) * halfW;
    const crown = Math.cos(angle);
    const r = innerR + Math.pow(Math.max(0, crown), 0.72) * (outerRadius - innerR);
    pts.push(new THREE.Vector2(r, z));
  }

  const geo = new THREE.LatheGeometry(pts, 56);
  // Lathe revolves around Y; rotate X by PI/2 so wheel axle is along Z
  geo.rotateX(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates a toothed sprocket geometry (ExtrudeGeometry)
 */
function createSprocketGeometry(radius: number, teeth: number, thickness: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const toothDepth = radius * 0.1;
  const steps = teeth * 2;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const r = i % 2 === 0 ? radius : radius - toothDepth;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  const hole = new THREE.Path();
  hole.absarc(0, 0, radius * 0.48, 0, Math.PI * 2, true);
  shape.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelSize: 0.002,
    bevelThickness: 0.002,
    bevelSegments: 1,
  });
  geo.center();
  return geo;
}

/**
 * Generates a 3D helical spring coil geometry using TubeGeometry.
 */
function createHelicalSpringGeometry(
  coilRadius: number,
  wireRadius: number,
  length: number,
  turns: number,
): THREE.BufferGeometry {
  const pts: THREE.Vector3[] = [];
  const samples = turns * 16;
  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const angle = t * turns * Math.PI * 2;
    pts.push(
      new THREE.Vector3(
        Math.cos(angle) * coilRadius,
        (t - 0.5) * length,
        Math.sin(angle) * coilRadius,
      ),
    );
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  return new THREE.TubeGeometry(curve, samples, wireRadius, 8, false);
}

/**
 * Generates a realistic roller drive chain connecting front & rear sprockets.
 */
function createDriveChainGeometry(
  frontPos: [number, number],
  frontR: number,
  rearPos: [number, number],
  rearR: number,
  zOffset: number,
): THREE.BufferGeometry {
  const [fx, fy] = frontPos;
  const [rx, ry] = rearPos;

  const dx = fx - rx;
  const dy = fy - ry;
  const dist = Math.hypot(dx, dy);
  const baseAngle = Math.atan2(dy, dx);

  const pathPts: THREE.Vector3[] = [];

  // Rear sprocket wrap (back half)
  for (let i = 0; i <= 10; i++) {
    const a = baseAngle + Math.PI * 0.5 + (i / 10) * Math.PI;
    pathPts.push(new THREE.Vector3(rx + Math.cos(a) * rearR, ry + Math.sin(a) * rearR, zOffset));
  }
  // Front sprocket wrap (front half)
  for (let i = 0; i <= 8; i++) {
    const a = baseAngle - Math.PI * 0.5 + (i / 8) * Math.PI;
    pathPts.push(new THREE.Vector3(fx + Math.cos(a) * frontR, fy + Math.sin(a) * frontR, zOffset));
  }

  const curve = new THREE.CatmullRomCurve3(pathPts, true);
  const totalLen = dist * 2 + Math.PI * (frontR + rearR);
  const linkCount = Math.max(24, Math.round(totalLen / 0.022));

  const linkParts: THREE.BufferGeometry[] = [];
  const plateGeoBase = new THREE.BoxGeometry(0.019, 0.011, 0.004);
  const pinGeoBase = new THREE.CylinderGeometry(0.004, 0.004, 0.016, 8);
  pinGeoBase.rotateX(Math.PI / 2);

  const mat = new THREE.Matrix4();
  const quat = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 0, 1);

  for (let i = 0; i < linkCount; i++) {
    const u = i / linkCount;
    const pt = curve.getPointAt(u);
    const tan = curve.getTangentAt(u);
    const angle = Math.atan2(tan.y, tan.x);
    quat.setFromAxisAngle(up, angle);

    const sideSpread = i % 2 === 0 ? 0.0065 : 0.0045;

    for (const side of [-1, 1]) {
      const plate = plateGeoBase.clone();
      mat.compose(
        new THREE.Vector3(pt.x, pt.y, pt.z + side * sideSpread),
        quat,
        new THREE.Vector3(1, 1, 1),
      );
      plate.applyMatrix4(mat);
      linkParts.push(plate);
    }

    const pin = pinGeoBase.clone();
    pin.translate(pt.x, pt.y, pt.z);
    linkParts.push(pin);
  }

  const merged = mergeGeometries(linkParts, false);
  for (const g of linkParts) g.dispose();
  plateGeoBase.dispose();
  pinGeoBase.dispose();
  return merged;
}

/**
 * Generates a realistic wheel assembly (tire + stepped rim + curved Y-spokes or wire spokes + floating rotor)
 */
function buildWheelGroup(
  name: string,
  spinName: string,
  radius: number,
  tireWidth: number,
  spec: BikeModelSpec,
  isRear: boolean,
  mats: Record<string, THREE.Material>,
): THREE.Group {
  const wheelRoot = new THREE.Group();
  wheelRoot.name = name;

  const spinGroup = new THREE.Group();
  spinGroup.name = spinName;
  wheelRoot.add(spinGroup);

  const isClassic = spec.bodyStyle === 'classic';

  // 1. Sculpted Lathe tire
  const tire = new THREE.Mesh(createTireGeometry(radius, tireWidth), mats.tire_rubber);
  spinGroup.add(tire);

  // 2. Stepped Alloy Rim Barrel (Lathe)
  const rimR = radius - tireWidth * 0.56;
  const rimHalfW = tireWidth * 0.36;
  const rimProfile = [
    new THREE.Vector2(rimR, -rimHalfW),
    new THREE.Vector2(rimR + 0.012, -rimHalfW),
    new THREE.Vector2(rimR + 0.012, -rimHalfW * 0.72),
    new THREE.Vector2(rimR - 0.014, -rimHalfW * 0.45),
    new THREE.Vector2(rimR - 0.014, rimHalfW * 0.45),
    new THREE.Vector2(rimR + 0.012, rimHalfW * 0.72),
    new THREE.Vector2(rimR + 0.012, rimHalfW),
    new THREE.Vector2(rimR, rimHalfW),
  ];
  const rimGeo = new THREE.LatheGeometry(rimProfile, 48);
  rimGeo.rotateX(Math.PI / 2);
  spinGroup.add(new THREE.Mesh(rimGeo, mats.wheel_rim));

  // Rim accent pinstripe
  for (const side of [-1, 1]) {
    const stripe = new THREE.Mesh(
      new THREE.TorusGeometry(rimR + 0.008, 0.0045, 8, 48),
      mats.accent,
    );
    stripe.position.z = side * rimHalfW * 0.94;
    spinGroup.add(stripe);
  }

  // Hub
  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(0.052, 0.052, tireWidth * 0.85, 24),
    mats.brushed_metal,
  );
  hub.rotation.x = Math.PI / 2;
  spinGroup.add(hub);

  // Axle bolt
  const axle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.02, 0.02, tireWidth * 1.05, 16),
    mats.chrome,
  );
  axle.rotation.x = Math.PI / 2;
  spinGroup.add(axle);

  // 3. Spokes
  if (isClassic) {
    // 24 Cross-laced stainless steel wire spokes
    for (let i = 0; i < 24; i++) {
      const a1 = (i / 24) * Math.PI * 2;
      const a2 = a1 + (i % 2 === 0 ? 0.32 : -0.32);
      const zHub = i % 2 === 0 ? 0.032 : -0.032;
      const p1 = new THREE.Vector3(Math.cos(a1) * 0.048, Math.sin(a1) * 0.048, zHub);
      const p2 = new THREE.Vector3(Math.cos(a2) * rimR, Math.sin(a2) * rimR, 0);
      const line = new THREE.LineCurve3(p1, p2);
      spinGroup.add(new THREE.Mesh(new THREE.TubeGeometry(line, 2, 0.0032, 6, false), mats.chrome));
    }
  } else {
    // Curved Y-Spoke Forged Racing Wheel
    const numY = 5;
    for (let i = 0; i < numY; i++) {
      const baseA = (i / numY) * Math.PI * 2;
      for (const forkSign of [-1, 1]) {
        const p0 = new THREE.Vector3(Math.cos(baseA) * 0.046, Math.sin(baseA) * 0.046, 0);
        const pMid = new THREE.Vector3(
          Math.cos(baseA + forkSign * 0.1) * (rimR * 0.52),
          Math.sin(baseA + forkSign * 0.1) * (rimR * 0.52),
          forkSign * 0.012,
        );
        const pEnd = new THREE.Vector3(
          Math.cos(baseA + forkSign * 0.28) * (rimR - 0.008),
          Math.sin(baseA + forkSign * 0.28) * (rimR - 0.008),
          0,
        );
        const spokeCurve = new THREE.CatmullRomCurve3([p0, pMid, pEnd]);
        const spoke = new THREE.Mesh(
          new THREE.TubeGeometry(spokeCurve, 10, 0.01, 6, false),
          mats.wheel_rim,
        );
        spinGroup.add(spoke);
      }
    }
  }

  // 4. Floating Drilled Brake Disc(s) + Bobbins
  const discSides = !isRear && !isClassic ? [1, -1] : [1];
  const discOuter = isRear ? 0.125 : 0.165;
  const discInner = discOuter * 0.62;

  for (const side of discSides) {
    const discZ = side * (tireWidth * 0.44);
    const rotor = new THREE.Mesh(new THREE.RingGeometry(discInner, discOuter, 40), mats.brake_disc);
    rotor.position.z = discZ;
    spinGroup.add(rotor);

    // Anodized inner carrier ring
    const carrier = new THREE.Mesh(
      new THREE.RingGeometry(0.056, discInner + 0.006, 24),
      mats.caliper,
    );
    carrier.position.z = discZ - side * 0.002;
    spinGroup.add(carrier);

    // Floating stainless bobbins
    for (let b = 0; b < 8; b++) {
      const ba = (b / 8) * Math.PI * 2;
      const bobbin = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0065, 0.0065, 0.008, 8),
        mats.chrome,
      );
      bobbin.rotation.x = Math.PI / 2;
      bobbin.position.set(Math.cos(ba) * discInner, Math.sin(ba) * discInner, discZ);
      spinGroup.add(bobbin);
    }

    // Brake heat glow ring (controlled dynamically during braking)
    const glowRing = new THREE.Mesh(
      new THREE.RingGeometry(discInner + 0.005, discOuter - 0.005, 36),
      isRear ? mats.brake_glow_rear : mats.brake_glow_front,
    );
    glowRing.name = isRear ? 'brake_glow_rear' : 'brake_glow_front';
    glowRing.position.z = discZ + side * 0.002;
    spinGroup.add(glowRing);

    // Sculpted Radial Brake Caliper (stationary on wheelRoot)
    const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.095, 0.044), mats.caliper);
    caliper.position.set(-discOuter * 0.72, discOuter * 0.56, discZ);
    caliper.rotation.z = 0.68;
    wheelRoot.add(caliper);
  }

  // Rear Sprocket on left side (-Z)
  if (isRear) {
    const sprocket = new THREE.Mesh(createSprocketGeometry(0.115, 42, 0.01), mats.brushed_metal);
    sprocket.name = 'rear_sprocket_spin';
    sprocket.position.z = -tireWidth * 0.49;
    spinGroup.add(sprocket);
  }

  return wheelRoot;
}

function buildMotorcycleGLBScene(spec: BikeModelSpec): THREE.Group {
  const root = new THREE.Group();
  root.name = `bike_${spec.id}`;

  const isClassic = spec.bodyStyle === 'classic';
  const isTrack = spec.bodyStyle === 'track';
  const isNaked = spec.bodyStyle === 'naked';
  const isSuperbike = spec.bodyStyle === 'superbike';
  const isSport = spec.bodyStyle === 'sport' || isTrack || isSuperbike;

  // Named PBR Materials (upgraded with canvas/normal maps in runtime loader)
  const makeMat = (name: string, params: THREE.MeshStandardMaterialParameters) => {
    const m = new THREE.MeshStandardMaterial(params);
    m.name = name;
    return m;
  };

  const mats: Record<string, THREE.Material> = {
    body_paint: makeMat('body_paint', {
      color: spec.primaryColor,
      metalness: isClassic ? 0.35 : 0.6,
      roughness: isTrack ? 0.25 : 0.14,
    }),
    secondary_paint: makeMat('secondary_paint', {
      color: spec.secondaryColor,
      metalness: 0.4,
      roughness: 0.45,
    }),
    carbon: makeMat('carbon', {
      color: 0x18181c,
      metalness: 0.25,
      roughness: 0.32,
    }),
    chrome: makeMat('chrome', {
      color: 0xe8e8ee,
      metalness: 0.96,
      roughness: 0.08,
    }),
    brushed_metal: makeMat('brushed_metal', {
      color: 0xa1a1aa,
      metalness: 0.85,
      roughness: 0.26,
    }),
    tire_rubber: makeMat('tire_rubber', {
      color: 0x151518,
      metalness: 0.04,
      roughness: 0.86,
    }),
    wheel_rim: makeMat('wheel_rim', {
      color: spec.wheelColor,
      metalness: isClassic ? 0.92 : 0.72,
      roughness: isClassic ? 0.16 : 0.32,
    }),
    frame_metal: makeMat('frame_metal', {
      color: spec.frameColor,
      metalness: 0.72,
      roughness: 0.28,
    }),
    fork_outer: makeMat('fork_outer', {
      color: spec.forkColor,
      metalness: 0.9,
      roughness: 0.18,
    }),
    accent: makeMat('accent', {
      color: spec.accentColor,
      metalness: 0.65,
      roughness: 0.24,
    }),
    brake_disc: makeMat('brake_disc', {
      color: 0xc4c7ce,
      metalness: 0.92,
      roughness: 0.22,
      side: THREE.DoubleSide,
    }),
    caliper: makeMat('caliper', {
      color: spec.accentColor,
      metalness: 0.75,
      roughness: 0.24,
    }),
    brake_glow_front: makeMat('brake_glow_front', {
      color: 0xff4500,
      emissive: 0xff3300,
      emissiveIntensity: 0,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
    brake_glow_rear: makeMat('brake_glow_rear', {
      color: 0xff4500,
      emissive: 0xff3300,
      emissiveIntensity: 0,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
    exhaust_header: makeMat('exhaust_header', {
      color: 0xc29b6e,
      metalness: 0.88,
      roughness: 0.2,
    }),
    muffler: makeMat('muffler', {
      color: spec.exhaustChrome ? 0xe4e4e7 : 0x222228,
      metalness: spec.exhaustChrome ? 0.96 : 0.55,
      roughness: spec.exhaustChrome ? 0.1 : 0.34,
    }),
    chain: makeMat('chain', {
      color: 0xd4a348,
      metalness: 0.86,
      roughness: 0.28,
    }),
    seat_leather: makeMat('seat_leather', {
      color: isClassic ? 0x5c2c16 : 0x16161a,
      metalness: 0.05,
      roughness: 0.84,
    }),
    windscreen: makeMat('windscreen', {
      color: 0x111827,
      metalness: 0.1,
      roughness: 0.06,
      transparent: true,
      opacity: 0.68,
    }),
    headlight_lens: makeMat('headlight_lens', {
      color: 0xffffff,
      emissive: 0xffe4b5,
      emissiveIntensity: 0.25,
      roughness: 0.08,
      metalness: 0.1,
    }),
    taillight_lens: makeMat('taillight_lens', {
      color: 0xff1f1f,
      emissive: 0xff0000,
      emissiveIntensity: 0.7,
      roughness: 0.15,
    }),
    tft_screen: makeMat('tft_screen', {
      color: 0xffffff,
      emissive: 0x3b82f6,
      emissiveIntensity: 0.45,
      roughness: 0.12,
    }),
  };

  const frontR = isClassic ? 0.325 : 0.305;
  const rearR = isClassic ? 0.315 : 0.31;
  const wheelXFront = isClassic ? 0.73 : 0.72;
  const wheelXRear = isClassic ? -0.73 : -0.71;

  // 1. Wheels (grounded at y = 0)
  const frontWheel = buildWheelGroup(
    'front_wheel',
    'front_wheel_spin',
    frontR,
    isClassic ? 0.1 : 0.125,
    spec,
    false,
    mats,
  );
  frontWheel.position.set(wheelXFront, frontR, 0);
  root.add(frontWheel);

  const rearWheel = buildWheelGroup(
    'rear_wheel',
    'rear_wheel_spin',
    rearR,
    isClassic ? 0.125 : 0.185,
    spec,
    true,
    mats,
  );
  rearWheel.position.set(wheelXRear, rearR, 0);
  root.add(rearWheel);

  // 2. Chassis Group (pivots for engine vibration, acceleration squat, brake dive)
  const chassis = new THREE.Group();
  chassis.name = 'chassis_body';
  root.add(chassis);

  // 3. Rear Swingarm + Helical Monoshock + Drive Chain
  const swingarmPivot = new THREE.Group();
  swingarmPivot.name = 'rear_swingarm_pivot';
  swingarmPivot.position.set(-0.16, 0.36, 0);
  chassis.add(swingarmPivot);

  const swingLen = Math.abs(wheelXRear - -0.16);
  for (const side of [-1, 1]) {
    const armShape = new THREE.Shape();
    armShape.moveTo(0, 0.045);
    armShape.lineTo(-swingLen, 0.028);
    armShape.lineTo(-swingLen, -0.025);
    armShape.lineTo(0, -0.045);
    armShape.closePath();

    const armGeo = new THREE.ExtrudeGeometry(armShape, {
      depth: 0.032,
      bevelEnabled: true,
      bevelSize: 0.005,
      bevelThickness: 0.005,
      bevelSegments: 2,
    });
    armGeo.translate(0, 0, -0.016);
    const armMesh = new THREE.Mesh(armGeo, isClassic ? mats.frame_metal : mats.brushed_metal);
    armMesh.position.set(0, -0.03, side * 0.125);
    armMesh.rotation.z = 0.06;
    swingarmPivot.add(armMesh);
  }

  // Rear Hugger Carbon Mudguard
  if (!isClassic) {
    const hugger = new THREE.Mesh(
      new THREE.TorusGeometry(rearR + 0.02, 0.078, 10, 20, Math.PI * 0.42),
      mats.carbon,
    );
    hugger.position.set(-swingLen, -0.05, 0);
    hugger.rotation.z = Math.PI * 0.35;
    swingarmPivot.add(hugger);
  }

  // Rear Suspension (Helical Coil Spring)
  const shockGroup = new THREE.Group();
  shockGroup.name = 'rear_shock_spring';
  chassis.add(shockGroup);

  if (isClassic) {
    for (const side of [-1, 1]) {
      const damper = new THREE.Mesh(
        new THREE.CylinderGeometry(0.016, 0.016, 0.31, 14),
        mats.chrome,
      );
      damper.position.set(-0.6, 0.48, side * 0.12);
      damper.rotation.z = -0.34;
      const coil = new THREE.Mesh(
        createHelicalSpringGeometry(0.028, 0.0055, 0.22, 8),
        mats.chrome,
      );
      coil.position.set(-0.6, 0.48, side * 0.12);
      coil.rotation.z = -0.34;
      shockGroup.add(damper, coil);
    }
  } else {
    const damper = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.022, 0.26, 14),
      mats.brushed_metal,
    );
    damper.position.set(-0.22, 0.47, 0);
    damper.rotation.z = -0.68;
    const coil = new THREE.Mesh(
      createHelicalSpringGeometry(0.036, 0.007, 0.18, 7),
      mats.accent,
    );
    coil.position.set(-0.22, 0.47, 0);
    coil.rotation.z = -0.68;
    shockGroup.add(damper, coil);
  }

  // Front Sprocket + Full Roller Drive Chain on Left Side (-Z)
  const chainZ = -(isClassic ? 0.125 : 0.185) * 0.49;
  const frontSprocket = new THREE.Mesh(createSprocketGeometry(0.048, 16, 0.01), mats.brushed_metal);
  frontSprocket.name = 'front_sprocket_spin';
  frontSprocket.position.set(-0.14, 0.36, chainZ);
  chassis.add(frontSprocket);

  const chainGeo = createDriveChainGeometry([-0.14, 0.36], 0.048, [wheelXRear, rearR], 0.115, chainZ);
  const chainMesh = new THREE.Mesh(chainGeo, mats.chain);
  chainMesh.name = 'chain_assembly';
  chassis.add(chainMesh);

  // 4. Detailed Engine Block, Cooling Fins / Radiator, Clutch & Stator Covers
  const crankcase = new THREE.Mesh(
    createLoftedGeometry(
      [
        { x: -0.22, yCenter: 0.33, halfH: 0.12, halfW: 0.13, power: 0.7 },
        { x: -0.04, yCenter: 0.35, halfH: 0.15, halfW: isClassic ? 0.13 : 0.17, power: 0.65 },
        { x: 0.18, yCenter: 0.37, halfH: 0.14, halfW: isClassic ? 0.12 : 0.16, power: 0.7 },
        { x: 0.26, yCenter: 0.38, halfH: 0.09, halfW: 0.1, power: 0.85 },
      ],
      20,
    ),
    mats.secondary_paint,
  );
  chassis.add(crankcase);

  // Clutch & Alternator covers with perimeter hex bolts
  for (const side of [-1, 1]) {
    const coverR = side > 0 ? 0.1 : 0.088;
    const coverZ = side * (isClassic ? 0.135 : 0.175);
    const cover = new THREE.Mesh(
      new THREE.CylinderGeometry(coverR, coverR * 1.05, 0.036, 24),
      isClassic ? mats.chrome : mats.brushed_metal,
    );
    cover.rotation.x = Math.PI / 2;
    cover.position.set(-0.02, 0.31, coverZ);
    chassis.add(cover);

    for (let b = 0; b < 8; b++) {
      const ba = (b / 8) * Math.PI * 2;
      const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.04, 6), mats.chrome);
      bolt.rotation.x = Math.PI / 2;
      bolt.position.set(-0.02 + Math.cos(ba) * (coverR * 0.82), 0.31 + Math.sin(ba) * (coverR * 0.82), coverZ);
      chassis.add(bolt);
    }
  }

  if (isClassic) {
    // Classic Bullet air-cooled cylinder + 10 horizontal fins + chrome pushrod tubes
    const cylCore = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.24, 18), mats.secondary_paint);
    cylCore.position.set(0.05, 0.52, 0);
    chassis.add(cylCore);

    for (let f = 0; f < 10; f++) {
      const fin = new THREE.Mesh(
        new THREE.BoxGeometry(0.18 + (f > 6 ? 0.03 : 0), 0.007, 0.18 + (f > 6 ? 0.02 : 0)),
        mats.brushed_metal,
      );
      fin.position.set(0.05, 0.42 + f * 0.02, 0);
      chassis.add(fin);
    }
    for (const pz of [-0.045, 0.045]) {
      const pushrod = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.22, 10), mats.chrome);
      pushrod.position.set(0.01, 0.52, pz);
      chassis.add(pushrod);
    }
  } else {
    // Tilted 4-cyl / DOHC cylinder head + Curved Radiator
    const cylBank = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.2, 0.31), mats.brushed_metal);
    cylBank.position.set(0.11, 0.52, 0);
    cylBank.rotation.z = -0.38;
    chassis.add(cylBank);

    const radiator = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.26, 0.32), mats.carbon);
    radiator.position.set(0.35, 0.45, 0);
    radiator.rotation.z = 0.28;
    chassis.add(radiator);
  }

  // 5. Frame (Exposed Trellis or Twin-Spar Aluminum Beam)
  if (isNaked || isTrack) {
    const trellisPairs: [THREE.Vector3, THREE.Vector3][] = [
      [new THREE.Vector3(0.36, 0.78, 0.11), new THREE.Vector3(-0.04, 0.62, 0.15)],
      [new THREE.Vector3(0.36, 0.78, 0.11), new THREE.Vector3(0.14, 0.48, 0.14)],
      [new THREE.Vector3(-0.04, 0.62, 0.15), new THREE.Vector3(-0.22, 0.72, 0.12)],
      [new THREE.Vector3(-0.04, 0.62, 0.15), new THREE.Vector3(-0.16, 0.37, 0.13)],
      [new THREE.Vector3(0.14, 0.48, 0.14), new THREE.Vector3(-0.04, 0.62, 0.15)],
    ];
    for (const side of [-1, 1]) {
      for (const [a, b] of trellisPairs) {
        const line = new THREE.LineCurve3(
          new THREE.Vector3(a.x, a.y, a.z * side),
          new THREE.Vector3(b.x, b.y, b.z * side),
        );
        chassis.add(new THREE.Mesh(new THREE.TubeGeometry(line, 4, 0.015, 8, false), mats.frame_metal));
      }
    }
  } else {
    for (const side of [-1, 1]) {
      const sparPts: LoftStation[] = [
        { x: -0.22, yCenter: 0.64, halfH: 0.045, halfW: 0.018, power: 0.8 },
        { x: 0.06, yCenter: 0.68, halfH: 0.055, halfW: 0.02, power: 0.8 },
        { x: 0.36, yCenter: 0.76, halfH: 0.045, halfW: 0.018, power: 0.8 },
      ];
      const spar = new THREE.Mesh(createLoftedGeometry(sparPts, 12), mats.frame_metal);
      spar.position.z = side * 0.145;
      chassis.add(spar);
    }
  }

  // Footpegs & Rearsets
  for (const side of [-1, 1]) {
    const pegBracket = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.015), mats.brushed_metal);
    pegBracket.position.set(-0.26, 0.39, side * 0.165);
    const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.08, 10), mats.chrome);
    peg.rotation.x = Math.PI / 2;
    peg.position.set(-0.28, 0.37, side * 0.21);
    chassis.add(pegBracket, peg);
  }

  // 6. Sculpted Lofted Fuel Tank + Filler Cap
  const tankStations: LoftStation[] = isClassic
    ? [
        { x: -0.22, yCenter: 0.74, halfH: 0.04, halfW: 0.08, power: 1.0 },
        { x: -0.1, yCenter: 0.78, halfH: 0.095, halfW: 0.135, power: 0.95 },
        { x: 0.08, yCenter: 0.81, halfH: 0.115, halfW: 0.145, power: 0.9 },
        { x: 0.24, yCenter: 0.8, halfH: 0.09, halfW: 0.12, power: 0.95 },
        { x: 0.32, yCenter: 0.77, halfH: 0.045, halfW: 0.07, power: 1.0 },
      ]
    : [
        { x: -0.24, yCenter: 0.75, halfH: 0.045, halfW: 0.09, power: 0.85 },
        { x: -0.08, yCenter: 0.81, halfH: 0.105, halfW: 0.165, power: 0.85, topPinch: 0.18 },
        { x: 0.1, yCenter: 0.85, halfH: 0.13, halfW: 0.185, power: 0.82, topPinch: 0.22 },
        { x: 0.26, yCenter: 0.83, halfH: 0.11, halfW: 0.155, power: 0.85, topPinch: 0.15 },
        { x: 0.37, yCenter: 0.79, halfH: 0.055, halfW: 0.095, power: 0.9 },
      ];

  const fuelTank = new THREE.Mesh(createLoftedGeometry(tankStations, 28), mats.body_paint);
  chassis.add(fuelTank);

  // Billet Aluminum Fuel Cap
  const capRing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.042, 0.045, 0.016, 20),
    mats.chrome,
  );
  capRing.position.set(0.11, isClassic ? 0.92 : 0.97, 0);
  chassis.add(capRing);

  // 7. Sculpted Seat & Tail Section
  const seatStations: LoftStation[] = isClassic
    ? [
        { x: -0.5, yCenter: 0.68, halfH: 0.035, halfW: 0.095, power: 0.85 },
        { x: -0.34, yCenter: 0.71, halfH: 0.055, halfW: 0.135, power: 0.85 },
        { x: -0.2, yCenter: 0.72, halfH: 0.04, halfW: 0.105, power: 0.9 },
      ]
    : [
        { x: -0.58, yCenter: 0.81, halfH: 0.032, halfW: 0.08, power: 0.8 },
        { x: -0.44, yCenter: 0.77, halfH: 0.042, halfW: 0.11, power: 0.85 },
        { x: -0.31, yCenter: 0.74, halfH: 0.045, halfW: 0.13, power: 0.85 },
        { x: -0.19, yCenter: 0.74, halfH: 0.038, halfW: 0.105, power: 0.9 },
      ];
  chassis.add(new THREE.Mesh(createLoftedGeometry(seatStations, 20), mats.seat_leather));

  if (isClassic) {
    // Classic Valanced Chrome Fenders
    const rearFender = new THREE.Mesh(
      new THREE.TorusGeometry(rearR + 0.042, 0.068, 12, 28, Math.PI * 0.68),
      mats.chrome,
    );
    rearFender.position.set(wheelXRear, rearR, 0);
    rearFender.rotation.z = Math.PI * 0.45;
    chassis.add(rearFender);
  } else {
    // Sculpted Aero Tail Cowl
    const tailStations: LoftStation[] = [
      { x: -0.84, yCenter: 0.91, halfH: 0.025, halfW: 0.045, power: 0.75 },
      { x: -0.68, yCenter: 0.86, halfH: 0.055, halfW: 0.095, power: 0.75 },
      { x: -0.48, yCenter: 0.79, halfH: 0.065, halfW: 0.125, power: 0.8 },
      { x: -0.32, yCenter: 0.73, halfH: 0.045, halfW: 0.12, power: 0.85 },
    ];
    chassis.add(new THREE.Mesh(createLoftedGeometry(tailStations, 22), mats.body_paint));

    // License tail tidy
    const tailTidy = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.012, 0.04), mats.carbon);
    tailTidy.position.set(-0.88, 0.82, 0);
    tailTidy.rotation.z = 0.72;
    chassis.add(tailTidy);
  }

  // Taillight
  const taillight = new THREE.Mesh(
    new THREE.BoxGeometry(0.04, 0.04, isClassic ? 0.065 : 0.12),
    mats.taillight_lens,
  );
  taillight.name = 'taillight_lens';
  taillight.position.set(isClassic ? -0.98 : -0.85, isClassic ? 0.61 : 0.89, 0);
  chassis.add(taillight);

  // 8. Front USD Suspension Forks, Triple Clamps, Fender, Handlebars & TFT Cockpit
  const forkAssembly = new THREE.Group();
  forkAssembly.name = 'front_fork_assembly';
  forkAssembly.position.set(0.42, 0.89, 0);
  forkAssembly.rotation.z = isClassic ? 0.44 : 0.4;
  chassis.add(forkAssembly);

  // Triple clamps
  for (const cy of [0.02, -0.16]) {
    const clamp = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.024, 0.24), mats.brushed_metal);
    clamp.position.set(0, cy, 0);
    forkAssembly.add(clamp);
  }

  // Outer USD tubes
  for (const side of [-1, 1]) {
    const outerTube = new THREE.Mesh(
      new THREE.CylinderGeometry(0.027, 0.025, 0.4, 18),
      mats.fork_outer,
    );
    outerTube.position.set(0, -0.16, side * 0.105);
    forkAssembly.add(outerTube);
  }

  // Inner chrome fork sliders (animate compression along local Y during braking)
  const forkSliders = new THREE.Group();
  forkSliders.name = 'front_fork_sliders';
  forkAssembly.add(forkSliders);

  for (const side of [-1, 1]) {
    const slider = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.02, 0.38, 18),
      mats.chrome,
    );
    slider.position.set(0, -0.45, side * 0.105);
    forkSliders.add(slider);
  }

  // Sculpted Front Fender
  const frontFender = new THREE.Mesh(
    new THREE.TorusGeometry(frontR + 0.03, 0.052, 10, 24, Math.PI * 0.56),
    isClassic ? mats.chrome : mats.carbon,
  );
  frontFender.position.set(0, -0.62, 0);
  frontFender.rotation.z = Math.PI * 0.06;
  forkSliders.add(frontFender);

  // Handlebars, Grips, Levers, Fluid Reservoir, Mirrors & TFT Dash
  const barWidth = isClassic ? 0.66 : isNaked ? 0.62 : 0.54;
  for (const side of [-1, 1]) {
    const clipOn = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.012, barWidth * 0.45, 12),
      mats.brushed_metal,
    );
    clipOn.rotation.x = Math.PI / 2;
    clipOn.rotation.z = isSport ? side * -0.14 : 0;
    clipOn.position.set(-0.02, 0.055, side * (barWidth * 0.25));
    forkAssembly.add(clipOn);

    const grip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.017, 0.017, 0.115, 14),
      mats.tire_rubber,
    );
    grip.rotation.x = Math.PI / 2;
    grip.position.set(-0.025, 0.055, side * (barWidth * 0.42));
    forkAssembly.add(grip);

    const barEnd = new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.014, 0.026, 12),
      mats.accent,
    );
    barEnd.rotation.x = Math.PI / 2;
    barEnd.position.set(-0.025, 0.055, side * (barWidth * 0.52));
    forkAssembly.add(barEnd);

    // Brake / Clutch Lever
    const lever = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.01, 0.13), mats.brushed_metal);
    lever.position.set(0.03, 0.048, side * (barWidth * 0.36));
    lever.rotation.y = side * -0.18;
    forkAssembly.add(lever);

    // Mirrors
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.14, 8), mats.carbon);
    stalk.position.set(0.06, 0.13, side * (isSport ? 0.2 : 0.26));
    stalk.rotation.x = side * 0.35;
    stalk.rotation.z = -0.35;
    const mirrorHead = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.055, 0.11), mats.carbon);
    mirrorHead.position.set(0.09, 0.19, side * (isSport ? 0.25 : 0.3));
    forkAssembly.add(stalk, mirrorHead);
  }

  // Translucent brake fluid reservoir
  const reservoir = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.028, 12), mats.windscreen);
  reservoir.position.set(0.01, 0.095, 0.16);
  forkAssembly.add(reservoir);

  // Illuminated TFT Cockpit Instrument Cluster
  const dashCase = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.09, 0.15), mats.carbon);
  dashCase.position.set(0.09, 0.07, 0);
  dashCase.rotation.z = -0.58;
  const dashScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.072), mats.tft_screen);
  dashScreen.name = 'dash_screen';
  dashScreen.rotation.y = -Math.PI / 2;
  dashScreen.rotation.x = 0;
  dashScreen.position.set(0.068, 0.072, 0);
  // Tilt screen toward rider
  const dashGroup = new THREE.Group();
  dashGroup.position.set(0.08, 0.075, 0);
  dashGroup.rotation.z = -0.62;
  dashCase.position.set(0, 0, 0);
  dashCase.rotation.z = 0;
  dashScreen.position.set(-0.021, 0, 0);
  dashGroup.add(dashCase, dashScreen);
  forkAssembly.add(dashGroup);

  // 9. Front Fairing / Mask / Headlamp Assembly (Bike-Specific Silhouettes!)
  if (isSport) {
    // Aerodynamic Nose & Side Fairings
    const fairingStations: LoftStation[] = [
      { x: 0.04, yCenter: 0.56, halfH: 0.19, halfW: 0.185, power: 0.78 },
      { x: 0.28, yCenter: 0.62, halfH: 0.22, halfW: 0.205, power: 0.78 },
      { x: 0.48, yCenter: 0.69, halfH: 0.19, halfW: 0.185, power: 0.82, topPinch: 0.15 },
      { x: 0.66, yCenter: 0.74, halfH: 0.125, halfW: 0.135, power: 0.85 },
      { x: 0.78, yCenter: 0.76, halfH: 0.055, halfW: 0.075, power: 0.9 },
    ];
    chassis.add(new THREE.Mesh(createLoftedGeometry(fairingStations, 26), mats.body_paint));

    // Lower Belly Pan Cowling
    const bellyStations: LoftStation[] = [
      { x: -0.15, yCenter: 0.24, halfH: 0.07, halfW: 0.13, power: 0.7 },
      { x: 0.12, yCenter: 0.25, halfH: 0.09, halfW: 0.165, power: 0.7 },
      { x: 0.36, yCenter: 0.31, halfH: 0.08, halfW: 0.14, power: 0.75 },
    ];
    chassis.add(new THREE.Mesh(createLoftedGeometry(bellyStations, 20), mats.carbon));

    // Aerodynamic Windscreen Bubble
    const screenStations: LoftStation[] = [
      { x: 0.44, yCenter: 0.98, halfH: 0.025, halfW: 0.11, power: 0.9 },
      { x: 0.58, yCenter: 0.91, halfH: 0.035, halfW: 0.125, power: 0.9 },
      { x: 0.71, yCenter: 0.82, halfH: 0.025, halfW: 0.095, power: 0.95 },
    ];
    chassis.add(new THREE.Mesh(createLoftedGeometry(screenStations, 18), mats.windscreen));

    // Bike-specific aero details
    if (isTrack || isSuperbike) {
      // Carbon Bi-Plane Winglets
      for (const side of [-1, 1]) {
        const wing = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.014, 0.14), mats.carbon);
        wing.position.set(0.54, 0.75, side * 0.21);
        wing.rotation.x = side * 0.16;
        wing.rotation.y = side * -0.22;
        chassis.add(wing);
      }
    }

    // Twin Projector LED Headlights
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.04, 16), mats.headlight_lens);
      eye.rotation.z = Math.PI / 2;
      eye.position.set(0.75, 0.75, side * 0.058);
      chassis.add(eye);
    }
  } else if (isClassic) {
    // Classic Royal Enfield Chrome Headlamp Nacelle + Visor
    const bucket = new THREE.Mesh(new THREE.SphereGeometry(0.105, 24, 20), mats.chrome);
    bucket.position.set(0.55, 0.85, 0);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.088, 0.028, 24), mats.headlight_lens);
    lens.rotation.z = Math.PI / 2;
    lens.position.set(0.64, 0.85, 0);
    lens.name = 'headlight_lens';
    chassis.add(bucket, lens);

    // Classic crash guard bar
    const guardCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.24, 0.62, 0),
      new THREE.Vector3(0.26, 0.44, 0.22),
      new THREE.Vector3(0.22, 0.34, 0),
      new THREE.Vector3(0.26, 0.44, -0.22),
      new THREE.Vector3(0.24, 0.62, 0),
    ]);
    chassis.add(new THREE.Mesh(new THREE.TubeGeometry(guardCurve, 28, 0.014, 10, true), mats.chrome));
  } else {
    // KTM Duke 390 Aggressive Split LED Mask & Tank Shrouds
    const mask = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.22, 0.18), mats.body_paint);
    mask.position.set(0.54, 0.81, 0);
    mask.rotation.z = -0.32;
    const drl = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.17, 0.14), mats.headlight_lens);
    drl.position.set(0.61, 0.81, 0);
    drl.rotation.z = -0.32;
    drl.name = 'headlight_lens';
    chassis.add(mask, drl);

    for (const side of [-1, 1]) {
      const shroud = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.025), mats.body_paint);
      shroud.position.set(0.26, 0.72, side * 0.185);
      shroud.rotation.y = side * 0.22;
      shroud.rotation.z = -0.18;
      chassis.add(shroud);
    }
  }

  // 10. Sweeping Exhaust Headers & Muffler Canisters + Exact Tip Locators
  const exhaustSides = spec.dualExhaust ? [-1, 1] : [1];
  exhaustSides.forEach((side, idx) => {
    const headerCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.22, 0.48, side * 0.09),
      new THREE.Vector3(0.31, 0.26, side * 0.13),
      new THREE.Vector3(0.02, 0.18, side * 0.155),
      new THREE.Vector3(-0.34, 0.23, side * 0.18),
    ]);
    const headerPipe = new THREE.Mesh(
      new THREE.TubeGeometry(headerCurve, 28, 0.023, 12, false),
      mats.exhaust_header,
    );
    chassis.add(headerPipe);

    // Tapered Muffler Canister (LatheGeometry)
    const mufflerLen = isClassic ? 0.56 : 0.42;
    const mufflerPts = isClassic
      ? [
          new THREE.Vector2(0.024, -mufflerLen * 0.5),
          new THREE.Vector2(0.044, -mufflerLen * 0.2),
          new THREE.Vector2(0.044, mufflerLen * 0.38),
          new THREE.Vector2(0.032, mufflerLen * 0.5),
        ]
      : [
          new THREE.Vector2(0.024, -mufflerLen * 0.5),
          new THREE.Vector2(0.046, -mufflerLen * 0.18),
          new THREE.Vector2(0.056, mufflerLen * 0.35),
          new THREE.Vector2(0.048, mufflerLen * 0.5),
        ];
    const mufflerGeo = new THREE.LatheGeometry(mufflerPts, 24);
    mufflerGeo.rotateZ(Math.PI / 2); // +X is backward/forward; tip at -mufflerLen/2 -> rotate so tip is at -X
    mufflerGeo.rotateZ(Math.PI);

    const muffler = new THREE.Mesh(mufflerGeo, mats.muffler);
    const mX = isClassic ? -0.62 : -0.54;
    const mY = isClassic ? 0.23 : 0.35;
    const mZ = side * 0.2;
    const mTilt = isClassic ? -0.03 : -0.34;
    muffler.position.set(mX, mY, mZ);
    muffler.rotation.z = mTilt;
    chassis.add(muffler);

    // Carbon end-cap + dark bore
    const tipGroup = new THREE.Group();
    tipGroup.name = `exhaust_tip_${idx}`;
    const tipOffset = new THREE.Vector3(-mufflerLen * 0.5, 0, 0).applyAxisAngle(
      new THREE.Vector3(0, 0, 1),
      mTilt,
    );
    tipGroup.position.set(mX + tipOffset.x, mY + tipOffset.y, mZ);
    tipGroup.rotation.z = mTilt;

    const endCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.044, 0.048, 0.04, 20),
      mats.carbon,
    );
    endCap.rotation.z = Math.PI / 2;
    const bore = new THREE.Mesh(
      new THREE.CylinderGeometry(0.028, 0.028, 0.045, 16),
      mats.tire_rubber,
    );
    bore.rotation.z = Math.PI / 2;
    tipGroup.add(endCap, bore);
    chassis.add(tipGroup);
  });

  return root;
}

async function run() {
  const outDir = path.resolve(process.cwd(), 'public/models');
  fs.mkdirSync(outDir, { recursive: true });

  const exporter = new GLTFExporter();

  for (const bike of BIKES) {
    const scene = new THREE.Scene();
    const model = buildMotorcycleGLBScene(bike);
    scene.add(model);

    const glbBuffer = await exporter.parseAsync(scene, {
      binary: true,
      onlyVisible: true,
    });

    const filename = path.basename(bike.modelUrl);
    const outPath = path.join(outDir, filename);
    fs.writeFileSync(outPath, Buffer.from(glbBuffer as ArrayBuffer));
    const kb = (fs.statSync(outPath).size / 1024).toFixed(1);
    console.log(`Generated ${outPath} (${kb} KB)`);
  }
}

run().catch((err) => {
  console.error('Failed to generate GLB models:', err);
  process.exit(1);
});

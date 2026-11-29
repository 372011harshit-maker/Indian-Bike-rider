import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import {
  DEFAULT_BIKE_CUSTOMIZATION,
  type BikeCustomization,
  type BikeModelSpec,
  type HeadlightTint,
} from '../data/bikes';
import type { PbrTextureSet } from './PbrTextures';
import { buildBikeRiderAndPassenger, type BikeRiderRig } from './BikeRiderBuilder';

const HEADLIGHT_TINT_HEX: Record<HeadlightTint, number> = {
  warm: 0xfff1d6,
  xenon: 0xeff6ff,
  ice: 0x7dd3fc,
  amber: 0xfbbf24,
};

export interface LoadedBikeRig {
  root: THREE.Group;
  chassisBody: THREE.Object3D;
  forkAssembly: THREE.Object3D | null;
  frontWheelGroup: THREE.Object3D | null;
  frontWheelSpin: THREE.Object3D | null;
  rearWheelSpin: THREE.Object3D | null;
  frontSprocket: THREE.Object3D | null;
  rearSprocket: THREE.Object3D | null;
  forkSliders: THREE.Object3D | null;
  swingarmPivot: THREE.Object3D | null;
  rearShock: THREE.Object3D | null;
  tankCapAnchor: THREE.Object3D;
  riderRig: BikeRiderRig;
  exhaustFlames: THREE.Group[];
  exhaustTipWorldAnchors: THREE.Object3D[];
  exhaustLight: THREE.PointLight;
  headlightMaterials: THREE.MeshStandardMaterial[];
  headlightBeam: THREE.SpotLight;
  headlightRoadPool: THREE.Mesh;
  taillightMaterials: THREE.MeshStandardMaterial[];
  leftIndicatorMaterials: THREE.MeshStandardMaterial[];
  rightIndicatorMaterials: THREE.MeshStandardMaterial[];
  brakeGlowFrontMaterials: THREE.MeshStandardMaterial[];
  brakeGlowRearMaterials: THREE.MeshStandardMaterial[];
  setDamageState: (damage01: number) => void;
  dispose: () => void;
}

function createExhaustFlame(): THREE.Group {
  const flameGroup = new THREE.Group();

  const outerGeo = new THREE.ConeGeometry(0.056, 0.42, 16, 1, true);
  outerGeo.rotateZ(Math.PI / 2);
  outerGeo.translate(-0.21, 0, 0);
  const outerMat = new THREE.MeshBasicMaterial({
    color: 0xf97316,
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const innerGeo = new THREE.ConeGeometry(0.028, 0.25, 14, 1, true);
  innerGeo.rotateZ(Math.PI / 2);
  innerGeo.translate(-0.125, 0, 0);
  const innerMat = new THREE.MeshBasicMaterial({
    color: 0x93c5fd,
    transparent: true,
    opacity: 0.96,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const coreGeo = new THREE.SphereGeometry(0.028, 10, 8);
  coreGeo.scale(1.8, 0.85, 0.85);
  coreGeo.translate(-0.04, 0, 0);
  const coreMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  flameGroup.add(
    new THREE.Mesh(outerGeo, outerMat),
    new THREE.Mesh(innerGeo, innerMat),
    new THREE.Mesh(coreGeo, coreMat),
  );
  flameGroup.visible = false;
  return flameGroup;
}

export class BikeGlbCache {
  private loader: GLTFLoader;
  private sceneCache = new Map<string, THREE.Group>();
  private pending = new Map<string, Promise<THREE.Group>>();

  constructor() {
    THREE.Cache.enabled = true;
    this.loader = new GLTFLoader();
  }

  public preloadAll(bikes: BikeModelSpec[]): void {
    const uniqueUrls = new Set(bikes.map((b) => b.modelUrl));
    for (const url of uniqueUrls) {
      void this.loadRawScene(url).catch(() => {
        // Preload silently; active load reports errors if any
      });
    }
  }

  private loadRawScene(url: string): Promise<THREE.Group> {
    const cached = this.sceneCache.get(url);
    if (cached) {
      return Promise.resolve(cached);
    }

    const inflight = this.pending.get(url);
    if (inflight) {
      return inflight;
    }

    const promise = new Promise<THREE.Group>((resolve, reject) => {
      this.loader.load(
        url,
        (gltf) => {
          this.sceneCache.set(url, gltf.scene);
          this.pending.delete(url);
          resolve(gltf.scene);
        },
        undefined,
        (err) => {
          this.pending.delete(url);
          reject(err);
        },
      );
    });

    this.pending.set(url, promise);
    return promise;
  }

  public async instantiateBikeRig(
    spec: BikeModelSpec,
    textures: PbrTextureSet,
    isSoftwareGl: boolean,
    customization: BikeCustomization = DEFAULT_BIKE_CUSTOMIZATION,
  ): Promise<LoadedBikeRig> {
    const raw = await this.loadRawScene(spec.modelUrl);
    const root = raw.clone(true);

    const headlightMaterials: THREE.MeshStandardMaterial[] = [];
    const taillightMaterials: THREE.MeshStandardMaterial[] = [];
    const leftIndicatorMaterials: THREE.MeshStandardMaterial[] = [];
    const rightIndicatorMaterials: THREE.MeshStandardMaterial[] = [];
    const brakeGlowFrontMaterials: THREE.MeshStandardMaterial[] = [];
    const brakeGlowRearMaterials: THREE.MeshStandardMaterial[] = [];
    const paintMaterials: {
      mat: THREE.MeshPhysicalMaterial;
      baseRough: number;
      baseClearcoat: number;
    }[] = [];
    const mirrorGroups: { group: THREE.Group; side: number }[] = [];

    const primaryPaintHex = customization.paintColor ?? spec.primaryColor;
    const secondaryPaintHex = spec.secondaryColor;
    const rimHex = customization.rimColor ?? spec.wheelColor;
    const headTintHex = HEADLIGHT_TINT_HEX[customization.headlightTint] ?? 0xeff6ff;

    const finishMetalness =
      customization.paintFinish === 'matte'
        ? 0.28
        : customization.paintFinish === 'gloss'
          ? 0.22
          : spec.bodyStyle === 'classic'
            ? 0.62
            : 0.82;
    const finishRoughness =
      customization.paintFinish === 'matte'
        ? 0.48
        : customization.paintFinish === 'gloss'
          ? 0.08
          : 0.12;
    const finishClearcoat =
      customization.paintFinish === 'matte' ? 0.14 : 1.0;

    const upgradedMatCache = new Map<THREE.Material, THREE.Material>();

    root.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      obj.castShadow = !isSoftwareGl;
      obj.receiveShadow = !isSoftwareGl;

      const origMat = obj.material as THREE.MeshStandardMaterial;
      if (!origMat) return;

      let mat = upgradedMatCache.get(origMat);
      if (!mat) {
        const name = origMat.name || '';
        const lower = name.toLowerCase();

        if (name === 'body_paint') {
          const pMat = new THREE.MeshPhysicalMaterial({
            color: new THREE.Color(primaryPaintHex),
            normalMap: textures.paintFlakeNormal,
            normalScale: new THREE.Vector2(
              customization.paintFinish === 'metallic' ? 0.07 : 0.02,
              customization.paintFinish === 'metallic' ? 0.07 : 0.02,
            ),
            metalness: finishMetalness,
            roughness: finishRoughness,
            clearcoat: finishClearcoat,
            clearcoatRoughness: customization.paintFinish === 'matte' ? 0.35 : 0.025,
            envMapIntensity: customization.paintFinish === 'matte' ? 1.15 : 2.1,
          });
          paintMaterials.push({
            mat: pMat,
            baseRough: finishRoughness,
            baseClearcoat: finishClearcoat,
          });
          mat = pMat;
        } else if (name === 'secondary_paint') {
          const secRough = Math.min(0.55, finishRoughness + 0.04);
          const secCoat = finishClearcoat * 0.9;
          const pMat = new THREE.MeshPhysicalMaterial({
            color: new THREE.Color(secondaryPaintHex),
            normalMap: textures.paintFlakeNormal,
            normalScale: new THREE.Vector2(0.04, 0.04),
            metalness: finishMetalness * 0.85,
            roughness: secRough,
            clearcoat: secCoat,
            clearcoatRoughness: 0.04,
            envMapIntensity: 1.85,
          });
          paintMaterials.push({
            mat: pMat,
            baseRough: secRough,
            baseClearcoat: secCoat,
          });
          mat = pMat;
        } else if (name === 'carbon') {
          mat = new THREE.MeshPhysicalMaterial({
            map: textures.carbonMap,
            normalMap: textures.carbonNormal,
            normalScale: new THREE.Vector2(0.68, 0.68),
            metalness: 0.3,
            roughness: 0.25,
            clearcoat: 0.92,
            clearcoatRoughness: 0.06,
            envMapIntensity: 1.55,
          });
        } else if (name === 'tire_rubber') {
          mat = new THREE.MeshStandardMaterial({
            color: 0x151518,
            normalMap: textures.tireNormal,
            normalScale: new THREE.Vector2(0.95, 0.95),
            roughnessMap: textures.tireRoughness,
            roughness: 0.86,
            metalness: 0.06,
          });
        } else if (name === 'muffler' || name === 'exhaust_header') {
          if (customization.exhaustStyle === 'carbon') {
            mat = new THREE.MeshPhysicalMaterial({
              map: textures.carbonMap,
              normalMap: textures.carbonNormal,
              normalScale: new THREE.Vector2(0.75, 0.75),
              color: 0x27272a,
              metalness: 0.35,
              roughness: 0.24,
              clearcoat: 0.95,
              envMapIntensity: 1.6,
            });
          } else if (customization.exhaustStyle === 'titanium') {
            mat = new THREE.MeshPhysicalMaterial({
              color: name === 'muffler' ? 0xa5b4fc : 0xd6b88d,
              normalMap: textures.brushedNormal,
              normalScale: new THREE.Vector2(0.32, 0.32),
              metalness: 0.98,
              roughness: 0.14,
              iridescence: 0.85,
              iridescenceIOR: 1.4,
              clearcoat: 0.65,
              envMapIntensity: 2.1,
            });
          } else if (customization.exhaustStyle === 'chrome' || spec.exhaustChrome) {
            mat = new THREE.MeshPhysicalMaterial({
              color: 0xf4f4f5,
              normalMap: textures.brushedNormal,
              normalScale: new THREE.Vector2(0.18, 0.18),
              metalness: 1.0,
              roughness: 0.06,
              clearcoat: 0.85,
              envMapIntensity: 2.25,
            });
          } else {
            mat = new THREE.MeshPhysicalMaterial({
              color: origMat.color.clone(),
              normalMap: textures.brushedNormal,
              normalScale: new THREE.Vector2(0.28, 0.28),
              metalness: 0.94,
              roughness: 0.2,
              anisotropy: 0.85,
              clearcoat: 0.45,
              envMapIntensity: 1.85,
            });
          }
        } else if (name === 'brushed_metal' || lower.includes('chrome')) {
          mat = new THREE.MeshPhysicalMaterial({
            color: origMat.color.clone(),
            normalMap: textures.brushedNormal,
            normalScale: new THREE.Vector2(0.28, 0.28),
            metalness: 0.97,
            roughness: lower.includes('chrome') ? 0.08 : 0.14,
            anisotropy: 0.88,
            clearcoat: 0.55,
            clearcoatRoughness: 0.07,
            envMapIntensity: 1.95,
          });
        } else if (name === 'wheel_rim') {
          mat = new THREE.MeshPhysicalMaterial({
            color: new THREE.Color(rimHex),
            metalness: 0.88,
            roughness: 0.15,
            clearcoat: 0.85,
            clearcoatRoughness: 0.07,
            envMapIntensity: 1.9,
          });
        } else if (name === 'caliper') {
          mat = new THREE.MeshPhysicalMaterial({
            color: new THREE.Color(spec.accentColor),
            metalness: 0.84,
            roughness: 0.2,
            clearcoat: 0.75,
            envMapIntensity: 1.75,
          });
        } else if (name === 'fork_outer') {
          mat = new THREE.MeshPhysicalMaterial({
            color: new THREE.Color(spec.forkColor),
            metalness: 0.9,
            roughness: 0.14,
            clearcoat: 0.82,
            envMapIntensity: 1.95,
          });
        } else if (name === 'brake_disc') {
          mat = new THREE.MeshStandardMaterial({
            map: textures.rotorMap,
            normalMap: textures.rotorNormal,
            normalScale: new THREE.Vector2(0.85, 0.85),
            metalness: 0.95,
            roughness: 0.16,
            envMapIntensity: 1.6,
            side: THREE.DoubleSide,
          });
        } else if (name === 'windscreen') {
          mat = new THREE.MeshPhysicalMaterial({
            color: 0x0f172a,
            metalness: 0.14,
            roughness: 0.03,
            clearcoat: 1.0,
            clearcoatRoughness: 0.02,
            transparent: true,
            opacity: 0.62,
            ior: 1.52,
            envMapIntensity: 1.8,
          });
        } else if (name === 'tft_screen') {
          mat = new THREE.MeshStandardMaterial({
            map: textures.tftDashMap,
            emissiveMap: textures.tftDashMap,
            emissive: new THREE.Color(0xffffff),
            emissiveIntensity: 1.15,
            roughness: 0.08,
          });
        } else if (lower.includes('seat') || lower.includes('saddle') || lower.includes('leather')) {
          mat = new THREE.MeshPhysicalMaterial({
            color: origMat.color.clone(),
            normalMap: textures.seatLeatherNormal,
            normalScale: new THREE.Vector2(0.55, 0.55),
            roughness: 0.82,
            metalness: 0.04,
            sheen: 0.25,
            sheenRoughness: 0.7,
          });
        } else if (name === 'headlight_lens') {
          mat = origMat.clone();
          if (mat instanceof THREE.MeshStandardMaterial) {
            mat.color.setHex(headTintHex);
            mat.emissive.setHex(headTintHex);
            mat.envMapIntensity = 1.6;
          }
        } else if (origMat.metalness > 0.4) {
          mat = new THREE.MeshPhysicalMaterial({
            color: origMat.color.clone(),
            metalness: origMat.metalness,
            roughness: Math.max(0.14, origMat.roughness * 0.85),
            clearcoat: 0.35,
            clearcoatRoughness: 0.15,
            envMapIntensity: 1.65,
          });
        } else {
          mat = origMat.clone();
          if (mat instanceof THREE.MeshStandardMaterial) {
            mat.envMapIntensity = 1.25;
          }
        }
        mat.name = name;
        upgradedMatCache.set(origMat, mat);
      }

      obj.material = mat;

      if (mat instanceof THREE.MeshStandardMaterial) {
        if (mat.name === 'headlight_lens') headlightMaterials.push(mat);
        else if (mat.name === 'taillight_lens') taillightMaterials.push(mat);
        else if (mat.name === 'brake_glow_front') brakeGlowFrontMaterials.push(mat);
        else if (mat.name === 'brake_glow_rear') brakeGlowRearMaterials.push(mat);
      }
    });

    const chassisBody = root.getObjectByName('chassis_body') ?? root;
    const forkAssembly = root.getObjectByName('front_fork_assembly') ?? null;
    const frontWheelGroup = root.getObjectByName('front_wheel') ?? null;
    const frontWheelSpin = root.getObjectByName('front_wheel_spin') ?? null;
    const rearWheelSpin = root.getObjectByName('rear_wheel_spin') ?? null;
    const frontSprocket = root.getObjectByName('front_sprocket_spin') ?? null;
    const rearSprocket = root.getObjectByName('rear_sprocket_spin') ?? null;
    const forkSliders = root.getObjectByName('front_fork_sliders') ?? null;
    const swingarmPivot = root.getObjectByName('rear_swingarm_pivot') ?? null;
    const rearShock = root.getObjectByName('rear_shock_spring') ?? null;

    // Fuel filler cap world anchor for petrol pump nozzle animation
    const tankCapAnchor = new THREE.Object3D();
    tankCapAnchor.position.set(0.11, spec.bodyStyle === 'classic' ? 0.94 : 0.99, 0);
    chassisBody.add(tankCapAnchor);

    // Rear passenger aluminum footpegs so pillion boots plant cleanly
    const pegArmMat = new THREE.MeshStandardMaterial({
      color: spec.bodyStyle === 'classic' ? 0xd4d4d8 : 0x52525b,
      metalness: 0.85,
      roughness: 0.28,
    });
    const rearPegGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.085, 8);
    rearPegGeo.rotateX(Math.PI / 2);
    const rearPegY = spec.bodyStyle === 'classic' ? 0.43 : 0.45;
    for (const side of [-1, 1] as const) {
      const rPeg = new THREE.Mesh(rearPegGeo, pegArmMat);
      rPeg.position.set(-0.62, rearPegY, side * 0.21);
      chassisBody.add(rPeg);
    }

    // Handlebar grip coordinates inside front_fork_assembly
    const barWidth =
      spec.bodyStyle === 'classic' ? 0.66 : spec.bodyStyle === 'naked' ? 0.62 : 0.54;
    const leftGripLocal = new THREE.Vector3(-0.025, 0.055, -(barWidth * 0.42));
    const rightGripLocal = new THREE.Vector3(-0.025, 0.055, barWidth * 0.42);
    const riderRig = buildBikeRiderAndPassenger(
      spec,
      isSoftwareGl,
      chassisBody,
      forkAssembly,
      leftGripLocal,
      rightGripLocal,
    );

    // ---------------------------------------------------------
    // Procedural 3D Rearview Mirrors (Left & Right)
    // ---------------------------------------------------------
    const isUpright = spec.bodyStyle === 'classic' || spec.bodyStyle === 'naked';
    const mirrorStemMat = new THREE.MeshStandardMaterial({
      color: spec.bodyStyle === 'classic' ? 0xd4d4d8 : 0x18181b,
      metalness: spec.bodyStyle === 'classic' ? 0.94 : 0.45,
      roughness: spec.bodyStyle === 'classic' ? 0.12 : 0.38,
      envMapIntensity: 1.6,
    });
    const mirrorShellMat = new THREE.MeshPhysicalMaterial({
      color: spec.bodyStyle === 'classic' ? 0xd4d4d8 : 0x111827,
      metalness: spec.bodyStyle === 'classic' ? 0.92 : 0.55,
      roughness: 0.14,
      clearcoat: 0.9,
      envMapIntensity: 1.85,
    });
    const mirrorGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0xe2e8f0,
      metalness: 1.0,
      roughness: 0.03,
      clearcoat: 1.0,
      envMapIntensity: 2.2,
    });

    const stemGeo = new THREE.CylinderGeometry(0.01, 0.012, 0.17, 8);
    const housingGeo =
      spec.bodyStyle === 'classic'
        ? new THREE.CylinderGeometry(0.056, 0.056, 0.022, 16)
        : new THREE.BoxGeometry(0.032, 0.072, 0.135);
    if (spec.bodyStyle === 'classic') {
      housingGeo.rotateZ(Math.PI / 2);
    }
    const glassGeo =
      spec.bodyStyle === 'classic'
        ? new THREE.CircleGeometry(0.049, 16)
        : new THREE.PlaneGeometry(0.118, 0.056);

    const mirrorBaseX = isUpright ? 0.36 : 0.47;
    const mirrorBaseY = isUpright ? 1.03 : 0.99;
    const mirrorBaseZ = isUpright ? 0.25 : 0.22;

    for (const side of [-1, 1] as const) {
      const mGroup = new THREE.Group();
      mGroup.position.set(mirrorBaseX, mirrorBaseY, side * mirrorBaseZ);

      const stem = new THREE.Mesh(stemGeo, mirrorStemMat);
      stem.position.set(0.02, 0.07, side * 0.055);
      stem.rotation.x = side * 0.52;
      stem.rotation.z = -0.22;

      const shell = new THREE.Mesh(housingGeo, mirrorShellMat);
      shell.position.set(0.04, 0.145, side * 0.125);
      shell.rotation.y = side * -0.24;

      const glass = new THREE.Mesh(glassGeo, mirrorGlassMat);
      glass.rotation.y = -Math.PI / 2 + side * -0.24;
      glass.position.set(0.022, 0.145, side * 0.125);

      mGroup.add(stem, shell, glass);
      chassisBody.add(mGroup);
      mirrorGroups.push({ group: mGroup, side });
    }

    // Non-graphic scratch decal overlays on fuel tank / side fairings
    const scratchOverlayMat = new THREE.MeshBasicMaterial({
      map: textures.scratchMap,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
    });
    const tankScratchGeo = new THREE.PlaneGeometry(0.42, 0.16);
    for (const side of [-1, 1] as const) {
      const tankScratch = new THREE.Mesh(tankScratchGeo, scratchOverlayMat);
      tankScratch.position.set(
        0.16,
        isUpright ? 0.81 : 0.83,
        side * (isUpright ? 0.17 : 0.195),
      );
      tankScratch.rotation.y = side === 1 ? 0 : Math.PI;
      chassisBody.add(tankScratch);
    }

    let lastAppliedDamage = -1;
    const setDamageState = (damage01: number) => {
      const d = THREE.MathUtils.clamp(damage01, 0, 1);
      if (Math.abs(d - lastAppliedDamage) < 0.01) return;
      lastAppliedDamage = d;
      scratchOverlayMat.opacity = d > 0.02 ? 0.14 + d * 0.72 : 0;
      for (let i = 0; i < paintMaterials.length; i++) {
        const pm = paintMaterials[i];
        pm.mat.clearcoat = pm.baseClearcoat * (1 - d * 0.65);
        pm.mat.roughness = Math.min(0.75, pm.baseRough + d * 0.22);
      }
      for (let i = 0; i < mirrorGroups.length; i++) {
        const mg = mirrorGroups[i];
        if (mg.side === 1) {
          mg.group.rotation.z = d > 0.35 ? -(d - 0.35) * 0.55 : 0;
        }
      }
    };

    // ---------------------------------------------------------
    // Procedural Left & Right Amber Turn Indicator Pods (Front + Rear)
    // ---------------------------------------------------------
    const stalkMat = new THREE.MeshStandardMaterial({
      color: 0x18181b,
      roughness: 0.55,
      metalness: 0.3,
    });
    const stalkGeo = new THREE.BoxGeometry(0.026, 0.022, 0.055);
    const lensGeo = new THREE.BoxGeometry(0.036, 0.024, 0.044);

    for (const side of [-1, 1] as const) {
      const indMat = new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.08,
        roughness: 0.2,
      });
      if (side === -1) leftIndicatorMaterials.push(indMat);
      else rightIndicatorMaterials.push(indMat);

      const frontPod = new THREE.Group();
      frontPod.position.set(isUpright ? 0.54 : 0.62, isUpright ? 0.8 : 0.72, side * 0.18);
      const fStalk = new THREE.Mesh(stalkGeo, stalkMat);
      fStalk.position.z = side * 0.022;
      const fLens = new THREE.Mesh(lensGeo, indMat);
      fLens.position.z = side * 0.052;
      frontPod.add(fStalk, fLens);

      const rearPod = new THREE.Group();
      rearPod.position.set(-0.82, 0.78, side * 0.14);
      const rStalk = new THREE.Mesh(stalkGeo, stalkMat);
      rStalk.position.z = side * 0.02;
      const rLens = new THREE.Mesh(lensGeo, indMat);
      rLens.position.z = side * 0.048;
      rearPod.add(rStalk, rLens);

      chassisBody.add(frontPod, rearPod);
    }

    const exhaustFlames: THREE.Group[] = [];
    const exhaustTipWorldAnchors: THREE.Object3D[] = [];

    for (let i = 0; i < 2; i++) {
      const tip = root.getObjectByName(`exhaust_tip_${i}`);
      if (tip) {
        const flame = createExhaustFlame();
        flame.position.set(-0.02, 0, 0);
        tip.add(flame);
        exhaustFlames.push(flame);
        exhaustTipWorldAnchors.push(tip);
      }
    }

    const exhaustLight = new THREE.PointLight(0xff5500, 0, 4.2, 2);
    exhaustLight.position.set(-0.96, 0.36, 0);
    chassisBody.add(exhaustLight);

    const headlightBeam = new THREE.SpotLight(headTintHex, 0, 22, Math.PI / 4.5, 0.55, 1.35);
    headlightBeam.position.set(0.75, 0.78, 0);
    headlightBeam.target.position.set(6.5, 0, 0);
    chassisBody.add(headlightBeam, headlightBeam.target);

    // Soft projected headlight road cone ahead of front wheel for Sunset & Night riding
    const coneGeo = new THREE.PlaneGeometry(11.5, 5.4);
    coneGeo.rotateX(-Math.PI / 2);
    const coneMat = new THREE.MeshBasicMaterial({
      color: headTintHex,
      map: textures.headlightConeTex,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const headlightRoadPool = new THREE.Mesh(coneGeo, coneMat);
    headlightRoadPool.position.set(6.6, 0.028, 0);
    root.add(headlightRoadPool);

    const dispose = () => {
      riderRig.dispose();
      const disposedGeos = new Set<THREE.BufferGeometry>();
      const disposedMats = new Set<THREE.Material>();
      root.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          if (!disposedGeos.has(child.geometry)) {
            child.geometry.dispose();
            disposedGeos.add(child.geometry);
          }
          const m = child.material;
          if (Array.isArray(m)) {
            m.forEach((item) => {
              if (!disposedMats.has(item)) {
                item.dispose();
                disposedMats.add(item);
              }
            });
          } else if (m && !disposedMats.has(m)) {
            m.dispose();
            disposedMats.add(m);
          }
        }
      });
    };

    return {
      root,
      chassisBody,
      forkAssembly,
      frontWheelGroup,
      frontWheelSpin,
      rearWheelSpin,
      frontSprocket,
      rearSprocket,
      forkSliders,
      swingarmPivot,
      rearShock,
      tankCapAnchor,
      riderRig,
      exhaustFlames,
      exhaustTipWorldAnchors,
      exhaustLight,
      headlightMaterials,
      headlightBeam,
      headlightRoadPool,
      taillightMaterials,
      leftIndicatorMaterials,
      rightIndicatorMaterials,
      brakeGlowFrontMaterials,
      brakeGlowRearMaterials,
      setDamageState,
      dispose,
    };
  }
}

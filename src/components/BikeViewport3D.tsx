import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { BIKES, type BikeCustomization, type BikeModelSpec } from '../data/bikes';
import { BikeGlbCache, type LoadedBikeRig } from '../three/BikeGlbLoader';
import { createCityTextures } from '../three/CityTextures';
import {
  buildIndianCity,
  type FuelBayMatch,
  type InteractivePlaceMatch,
  type TimeOfDay,
  type WeatherMode,
} from '../three/IndianCityBuilder';
import { createPbrTextureSet, type PbrTextureSet } from '../three/PbrTextures';
import type { MiniMapSnapshot } from './CityMiniMap';

export type CameraPreset = 'chase' | 'hero' | 'exhaust' | 'side' | 'front' | 'cockpit';
export type GraphicsQuality = 'ultra' | 'high' | 'medium' | 'low';

export interface TelemetrySnapshot {
  engineState: 'off' | 'cranking' | 'running';
  rpm: number;
  speedKmh: number;
  odometerKm: number;
  ridingMode: 'normal' | 'sport';
  fuelPct: number;
  isRefueling: boolean;
  nearestFuelBay: FuelBayMatch | null;
  nearestInteractivePlace: InteractivePlaceMatch | null;
  nearestTrafficDist: number;
  trainDist: number;
  currentAltitudeY: number;
  isThrottle: boolean;
  isBraking: boolean;
  isSteerLeft: boolean;
  isSteerRight: boolean;
  backfireFlash: number;
  bikeDamage: number;
  lastHornMs: number;
}

interface BikeViewport3DProps {
  bike: BikeModelSpec;
  bikeCustomization: BikeCustomization;
  cameraPreset: CameraPreset;
  cameraTrigger: number;
  zoomCommandRef: React.MutableRefObject<number>;
  timeOfDay: TimeOfDay;
  autoDayNight: boolean;
  onAutoTimePhaseChange?: (phase: TimeOfDay) => void;
  weather: WeatherMode;
  graphicsQuality: GraphicsQuality;
  autoFollowCamera: boolean;
  cameraDistance: number;
  cameraHeight: number;
  headlightsOn: boolean;
  showPassenger: boolean;
  isPaused: boolean;
  initialWorldPos?: { x: number; z: number; heading: number };
  teleportTarget?: { x: number; z: number; heading: number; seq: number } | null;
  onWorldPosSave?: (pos: { x: number; z: number; heading: number }) => void;
  telemetryRef: React.MutableRefObject<TelemetrySnapshot>;
  miniMapRef: React.MutableRefObject<MiniMapSnapshot>;
}

const CAMERA_PRESETS: Record<
  CameraPreset,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  chase: { pos: [-4.8, 1.85, 0.0], target: [1.5, 0.86, 0.0] },
  hero: { pos: [2.25, 1.24, 2.38], target: [0.02, 0.62, 0.0] },
  exhaust: { pos: [-2.15, 0.78, 1.32], target: [-0.28, 0.48, 0.0] },
  side: { pos: [0.04, 0.92, 2.9], target: [0.0, 0.6, 0.0] },
  front: { pos: [2.45, 0.98, 0.45], target: [0.15, 0.65, 0.0] },
  cockpit: { pos: [-0.08, 1.32, 0.0], target: [2.6, 0.98, 0.0] },
};

const TIME_PALETTES: Record<
  TimeOfDay,
  {
    skyTop: number;
    skyMid: number;
    skyHorizon: number;
    cloudColor: number;
    sunColor: number;
    sunDir: [number, number, number];
    starAmt: number;
    fogColor: number;
    fogDensity: number;
    hemiSky: number;
    hemiGround: number;
    hemiIntensity: number;
    keyColor: number;
    keyIntensity: number;
    rimColor: number;
    rimIntensity: number;
    envIntensity: number;
    exposure: number;
  }
> = {
  sunrise: {
    skyTop: 0x1e3a8a,
    skyMid: 0xe11d48,
    skyHorizon: 0xfdba74,
    cloudColor: 0xfef3c7,
    sunColor: 0xfff7ed,
    sunDir: [-0.82, 0.19, 0.34],
    starAmt: 0.08,
    fogColor: 0x7c2d12,
    fogDensity: 0.0028,
    hemiSky: 0xfed7aa,
    hemiGround: 0x292524,
    hemiIntensity: 1.05,
    keyColor: 0xffd7a8,
    keyIntensity: 2.35,
    rimColor: 0xfb923c,
    rimIntensity: 1.45,
    envIntensity: 0.94,
    exposure: 1.14,
  },
  day: {
    skyTop: 0x1d4ed8,
    skyMid: 0x60a5fa,
    skyHorizon: 0xdbeafe,
    cloudColor: 0xffffff,
    sunColor: 0xfff7d6,
    sunDir: [0.48, 0.72, 0.42],
    starAmt: 0.0,
    fogColor: 0xcbd5e1,
    fogDensity: 0.0019,
    hemiSky: 0xbae6fd,
    hemiGround: 0x44403c,
    hemiIntensity: 1.25,
    keyColor: 0xfffbeb,
    keyIntensity: 2.85,
    rimColor: 0xfde68a,
    rimIntensity: 0.85,
    envIntensity: 1.08,
    exposure: 1.08,
  },
  sunset: {
    skyTop: 0x1e1b4b,
    skyMid: 0x9a3412,
    skyHorizon: 0xf97316,
    cloudColor: 0xfdba74,
    sunColor: 0xffedd5,
    sunDir: [0.82, 0.2, 0.36],
    starAmt: 0.12,
    fogColor: 0x431407,
    fogDensity: 0.0031,
    hemiSky: 0xfdba74,
    hemiGround: 0x271915,
    hemiIntensity: 0.96,
    keyColor: 0xffb778,
    keyIntensity: 2.55,
    rimColor: 0xf97316,
    rimIntensity: 1.75,
    envIntensity: 0.88,
    exposure: 1.16,
  },
  night: {
    skyTop: 0x020617,
    skyMid: 0x0f172a,
    skyHorizon: 0x1e1b4b,
    cloudColor: 0x1e293b,
    sunColor: 0xe2e8f0,
    sunDir: [-0.45, 0.62, -0.4],
    starAmt: 1.0,
    fogColor: 0x060913,
    fogDensity: 0.0038,
    hemiSky: 0x475569,
    hemiGround: 0x09090b,
    hemiIntensity: 0.68,
    keyColor: 0x93c5fd,
    keyIntensity: 1.35,
    rimColor: 0xf97316,
    rimIntensity: 1.55,
    envIntensity: 0.45,
    exposure: 1.24,
  },
};

const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();
const _rotatedOffset = new THREE.Vector3();
const _tmpVec = new THREE.Vector3();

const SMOKE_COUNT = 44;
const MAX_RAIN_DROPS = 900;
const SPLASH_COUNT = 36;
const TIME_CYCLE_ORDER: TimeOfDay[] = ['sunrise', 'day', 'sunset', 'night'];

function createSkyDome(): THREE.Mesh {
  const skyGeo = new THREE.SphereGeometry(900, 32, 22);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(TIME_PALETTES.sunset.skyTop) },
      midColor: { value: new THREE.Color(TIME_PALETTES.sunset.skyMid) },
      horizonColor: { value: new THREE.Color(TIME_PALETTES.sunset.skyHorizon) },
      cloudColor: { value: new THREE.Color(TIME_PALETTES.sunset.cloudColor) },
      sunColor: { value: new THREE.Color(TIME_PALETTES.sunset.sunColor) },
      sunDir: { value: new THREE.Vector3(...TIME_PALETTES.sunset.sunDir).normalize() },
      starAmt: { value: TIME_PALETTES.sunset.starAmt },
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec3 vLocalDir;
      void main() {
        vLocalDir = normalize(position);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      varying vec3 vLocalDir;
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 horizonColor;
      uniform vec3 cloudColor;
      uniform vec3 sunColor;
      uniform vec3 sunDir;
      uniform float starAmt;
      uniform float uTime;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p = p * 2.04 + vec2(17.3, 9.2);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 dir = normalize(vLocalDir);
        float h = clamp(dir.y, 0.0, 1.0);

        // Multi-band atmospheric gradient
        vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.24, h));
        col = mix(col, topColor, smoothstep(0.24, 0.85, h));

        // Sun / Moon scattering glow + crisp disc
        float sunDot = max(dot(dir, normalize(sunDir)), 0.0);
        float mieGlow = pow(sunDot, 12.0) * 0.42 + pow(sunDot, 120.0) * 0.55;
        float sunDisc = smoothstep(0.9986, 0.9994, sunDot);
        col += sunColor * (mieGlow + sunDisc * 1.45);

        // Twinkling starfield at night
        if (starAmt > 0.01 && h > 0.08) {
          vec2 starUv = floor(dir.xz / (dir.y + 0.35) * 140.0);
          float s = hash(starUv);
          if (s > 0.992) {
            float twinkle = 0.55 + 0.45 * sin(uTime * 2.5 + s * 90.0);
            col += vec3(0.9, 0.95, 1.0) * starAmt * twinkle * smoothstep(0.08, 0.35, h);
          }
        }

        // Drifting FBM cumulus clouds above horizon
        if (dir.y > 0.025) {
          vec2 cloudUv = dir.xz / (dir.y + 0.16) * 1.35 + vec2(uTime * 0.014, uTime * 0.006);
          float c = fbm(cloudUv);
          float cloudMask = smoothstep(0.46, 0.78, c) * smoothstep(0.025, 0.22, dir.y);
          vec3 litCloud = mix(cloudColor, sunColor, pow(sunDot, 4.0) * 0.48);
          col = mix(col, litCloud, cloudMask * 0.72);
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return new THREE.Mesh(skyGeo, skyMat);
}

export const BikeViewport3D: React.FC<BikeViewport3DProps> = ({
  bike,
  bikeCustomization,
  cameraPreset,
  cameraTrigger,
  zoomCommandRef,
  timeOfDay,
  autoDayNight,
  onAutoTimePhaseChange,
  weather,
  graphicsQuality,
  autoFollowCamera,
  cameraDistance,
  cameraHeight,
  headlightsOn,
  showPassenger,
  isPaused,
  initialWorldPos,
  teleportTarget,
  onWorldPosSave,
  telemetryRef,
  miniMapRef,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [isLoadingModel, setIsLoadingModel] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const sceneRef = useRef<THREE.Scene | null>(null);
  const pbrRef = useRef<PbrTextureSet | null>(null);
  const glbCacheRef = useRef<BikeGlbCache | null>(null);
  const isSoftwareGlRef = useRef(false);
  const bikeRigRef = useRef<LoadedBikeRig | null>(null);
  const cameraObjRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsObjRef = useRef<OrbitControls | null>(null);

  const activePresetRef = useRef<CameraPreset>(cameraPreset);
  const transitionActiveRef = useRef(true);
  const timeOfDayRef = useRef<TimeOfDay>(timeOfDay);
  const autoDayNightRef = useRef(autoDayNight);
  const autoCyclePhaseRef = useRef(Math.max(0, TIME_CYCLE_ORDER.indexOf(timeOfDay)));
  const onAutoPhaseChangeRef = useRef(onAutoTimePhaseChange);
  const weatherRef = useRef<WeatherMode>(weather);
  const graphicsQualityRef = useRef<GraphicsQuality>(graphicsQuality);
  const autoFollowRef = useRef(autoFollowCamera);
  const cameraDistanceRef = useRef(cameraDistance);
  const cameraHeightRef = useRef(cameraHeight);
  const headlightsOnRef = useRef(headlightsOn);
  const showPassengerRef = useRef(showPassenger);
  const isPausedRef = useRef(isPaused);
  const onWorldPosSaveRef = useRef(onWorldPosSave);
  const chaseZoomOffsetRef = useRef(0);
  const currentBikeRef = useRef<BikeModelSpec>(bike);
  const currentCustomRef = useRef<BikeCustomization>(bikeCustomization);
  const prevBikeIdRef = useRef<string>(bike.id);
  const enterAnimRef = useRef(0);
  const lastUserOrbitRef = useRef(0);
  const isDraggingOrbitRef = useRef(false);

  // Bike world state persists across bike swaps & saved sessions (default left-hand Eastbound lane z = -5.2)
  const worldStateRef = useRef({
    x: initialWorldPos?.x ?? -24,
    y: 0,
    z: initialWorldPos?.z ?? -5.2,
    heading: initialWorldPos?.heading ?? 0,
    lean: 0,
  });

  useEffect(() => {
    activePresetRef.current = cameraPreset;
    transitionActiveRef.current = true;
    chaseZoomOffsetRef.current = 0;
    bikeRigRef.current?.riderRig.setFirstPersonMode(cameraPreset === 'cockpit');
  }, [cameraPreset, cameraTrigger]);

  useEffect(() => {
    if (!teleportTarget) return;
    const ws = worldStateRef.current;
    ws.x = teleportTarget.x;
    ws.y = 0;
    ws.z = teleportTarget.z;
    ws.heading = teleportTarget.heading;
    ws.lean = 0;
    telemetryRef.current.speedKmh = 0;

    const cam = cameraObjRef.current;
    const ctrl = controlsObjRef.current;
    if (cam && ctrl) {
      const preset = CAMERA_PRESETS[activePresetRef.current];
      const basePosX =
        activePresetRef.current === 'chase' ? -cameraDistanceRef.current : preset.pos[0];
      const basePosY =
        activePresetRef.current === 'chase' ? cameraHeightRef.current : preset.pos[1];
      _rotatedOffset
        .set(basePosX, basePosY, preset.pos[2])
        .applyAxisAngle(THREE.Object3D.DEFAULT_UP, ws.heading);
      cam.position.set(ws.x + _rotatedOffset.x, ws.y + _rotatedOffset.y, ws.z + _rotatedOffset.z);

      _rotatedOffset
        .set(...preset.target)
        .applyAxisAngle(THREE.Object3D.DEFAULT_UP, ws.heading);
      ctrl.target.set(ws.x + _rotatedOffset.x, ws.y + _rotatedOffset.y, ws.z + _rotatedOffset.z);
      ctrl.update();
    }
    transitionActiveRef.current = true;
  }, [teleportTarget, telemetryRef]);

  useEffect(() => {
    timeOfDayRef.current = timeOfDay;
    if (!autoDayNightRef.current) {
      const idx = TIME_CYCLE_ORDER.indexOf(timeOfDay);
      if (idx >= 0) autoCyclePhaseRef.current = idx;
    }
  }, [timeOfDay]);

  useEffect(() => {
    autoDayNightRef.current = autoDayNight;
    if (autoDayNight) {
      const idx = TIME_CYCLE_ORDER.indexOf(timeOfDayRef.current);
      if (idx >= 0) autoCyclePhaseRef.current = idx;
    }
  }, [autoDayNight]);

  useEffect(() => {
    onAutoPhaseChangeRef.current = onAutoTimePhaseChange;
  }, [onAutoTimePhaseChange]);

  useEffect(() => {
    weatherRef.current = weather;
  }, [weather]);

  useEffect(() => {
    graphicsQualityRef.current = graphicsQuality;
  }, [graphicsQuality]);

  useEffect(() => {
    autoFollowRef.current = autoFollowCamera;
  }, [autoFollowCamera]);

  useEffect(() => {
    cameraDistanceRef.current = cameraDistance;
    cameraHeightRef.current = cameraHeight;
    chaseZoomOffsetRef.current = 0;
  }, [cameraDistance, cameraHeight]);

  useEffect(() => {
    headlightsOnRef.current = headlightsOn;
  }, [headlightsOn]);

  useEffect(() => {
    showPassengerRef.current = showPassenger;
    bikeRigRef.current?.riderRig.setPassengerVisible(showPassenger);
  }, [showPassenger]);

  useEffect(() => {
    isPausedRef.current = isPaused;
  }, [isPaused]);

  useEffect(() => {
    onWorldPosSaveRef.current = onWorldPosSave;
  }, [onWorldPosSave]);

  // Swap GLB model or reapply custom paint/exhaust/rims whenever selected bike or customization changes
  useEffect(() => {
    const bikeSwitched = prevBikeIdRef.current !== bike.id;
    prevBikeIdRef.current = bike.id;
    currentBikeRef.current = bike;
    currentCustomRef.current = bikeCustomization;
    const scene = sceneRef.current;
    const textures = pbrRef.current;
    const cache = glbCacheRef.current;
    if (!scene || !textures || !cache) return;

    let cancelled = false;
    if (bikeSwitched) {
      setIsLoadingModel(true);
    }
    setLoadError(null);

    void cache
      .instantiateBikeRig(bike, textures, isSoftwareGlRef.current, bikeCustomization)
      .then((nextRig) => {
        if (cancelled) {
          nextRig.dispose();
          return;
        }
        if (bikeRigRef.current) {
          scene.remove(bikeRigRef.current.root);
          bikeRigRef.current.dispose();
        }
        const ws = worldStateRef.current;
        enterAnimRef.current = bikeSwitched ? 1.0 : 0;
        nextRig.root.position.set(ws.x, ws.y, ws.z);
        nextRig.root.rotation.y = ws.heading;
        nextRig.riderRig.setPassengerVisible(showPassengerRef.current);
        nextRig.riderRig.setFirstPersonMode(activePresetRef.current === 'cockpit');
        nextRig.setDamageState(telemetryRef.current.bikeDamage);
        scene.add(nextRig.root);
        bikeRigRef.current = nextRig;
        setIsLoadingModel(false);
      })
      .catch((err) => {
        if (!cancelled) {
          setIsLoadingModel(false);
          setLoadError(err instanceof Error ? err.message : 'Unable to load 3D model');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [bike, bikeCustomization]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();
    isSoftwareGlRef.current = isSoftwareGl;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = TIME_PALETTES[timeOfDayRef.current].exposure;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    renderer.setSize(width, height);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleContextRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const scene = new THREE.Scene();
    const initPalette = TIME_PALETTES[timeOfDayRef.current];
    scene.background = new THREE.Color(initPalette.fogColor);
    const sceneFog = new THREE.FogExp2(initPalette.fogColor, initPalette.fogDensity);
    scene.fog = sceneFog;
    sceneRef.current = scene;

    // Large Open-World Sky Dome
    const skyDome = createSkyDome();
    scene.add(skyDome);

    // Metallic & Paint Reflections
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    scene.environmentIntensity = initPalette.envIntensity;
    pmremGenerator.dispose();

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const pbrTextures = createPbrTextureSet(maxAniso);
    pbrRef.current = pbrTextures;

    const cityTextures = createCityTextures(maxAniso);
    const cityWorld = buildIndianCity(cityTextures, isSoftwareGl);
    scene.add(cityWorld.group);

    const glbCache = new BikeGlbCache();
    glbCacheRef.current = glbCache;
    glbCache.preloadAll(BIKES);

    const wsInit = worldStateRef.current;
    const camera = new THREE.PerspectiveCamera(48, width / height, 0.15, 760);
    cameraObjRef.current = camera;
    const initialPreset = CAMERA_PRESETS[activePresetRef.current];
    const initPosX =
      activePresetRef.current === 'chase' ? -cameraDistanceRef.current : initialPreset.pos[0];
    const initPosY =
      activePresetRef.current === 'chase' ? cameraHeightRef.current : initialPreset.pos[1];
    camera.position.set(wsInit.x + initPosX, wsInit.y + initPosY, wsInit.z + initialPreset.pos[2]);

    const controls = new OrbitControls(camera, renderer.domElement);
    controlsObjRef.current = controls;
    controls.target.set(
      wsInit.x + initialPreset.target[0],
      wsInit.y + initialPreset.target[1],
      wsInit.z + initialPreset.target[2],
    );
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.065;
    controls.enableRotate = true;
    controls.rotateSpeed = 0.9;
    controls.enableZoom = true;
    controls.zoomSpeed = 0.95;
    controls.enablePan = false;
    controls.touches = {
      ONE: THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_ROTATE,
    };
    controls.minDistance = 1.35;
    controls.maxDistance = 12.5;
    controls.minPolarAngle = 0.14;
    controls.maxPolarAngle = Math.PI * 0.485;
    controls.addEventListener('start', () => {
      isDraggingOrbitRef.current = true;
      transitionActiveRef.current = false;
      lastUserOrbitRef.current = performance.now();
    });
    controls.addEventListener('change', () => {
      if (isDraggingOrbitRef.current) {
        lastUserOrbitRef.current = performance.now();
      }
    });
    controls.addEventListener('end', () => {
      isDraggingOrbitRef.current = false;
      lastUserOrbitRef.current = performance.now();
    });

    // Dynamic Day / Sunset / Night Lighting
    const hemiLight = new THREE.HemisphereLight(
      initPalette.hemiSky,
      initPalette.hemiGround,
      initPalette.hemiIntensity,
    );
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(initPalette.keyColor, initPalette.keyIntensity);
    keyLight.position.set(wsInit.x + 28, 42, wsInit.z + 24);
    keyLight.target.position.set(wsInit.x, wsInit.y, wsInit.z);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(isSoftwareGl ? 1024 : 2048, isSoftwareGl ? 1024 : 2048);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 130;
    keyLight.shadow.camera.left = -28;
    keyLight.shadow.camera.right = 28;
    keyLight.shadow.camera.top = 28;
    keyLight.shadow.camera.bottom = -28;
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.normalBias = 0.025;
    scene.add(keyLight, keyLight.target);

    const rimLight = new THREE.DirectionalLight(initPalette.rimColor, initPalette.rimIntensity);
    rimLight.position.set(-18, 12, -16);
    scene.add(rimLight);

    // Ground Contact Shadow beneath Bike
    const contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(2.35, 1.05),
      new THREE.MeshBasicMaterial({
        map: pbrTextures.contactShadow,
        transparent: true,
        depthWrite: false,
        opacity: 0.85,
      }),
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.set(wsInit.x, wsInit.y + 0.015, wsInit.z);
    scene.add(contactShadow);

    // Soft Volumetric Exhaust Smoke Pool (Per-Particle Growth & Smooth Fade)
    const smokePositions = new Float32Array(SMOKE_COUNT * 3);
    const smokeVel = new Float32Array(SMOKE_COUNT * 3);
    const smokeLife = new Float32Array(SMOKE_COUNT);
    const smokeMaxLife = new Float32Array(SMOKE_COUNT);
    const smokeAlpha = new Float32Array(SMOKE_COUNT);
    const smokeSize = new Float32Array(SMOKE_COUNT);
    for (let i = 0; i < SMOKE_COUNT; i++) {
      smokeLife[i] = 0;
      smokeMaxLife[i] = 0.75;
      smokeAlpha[i] = 0;
      smokeSize[i] = 0.1;
      smokePositions[i * 3 + 1] = -20;
    }
    const smokeGeo = new THREE.BufferGeometry();
    smokeGeo.setAttribute('position', new THREE.BufferAttribute(smokePositions, 3));
    smokeGeo.setAttribute('aAlpha', new THREE.BufferAttribute(smokeAlpha, 1));
    smokeGeo.setAttribute('aSize', new THREE.BufferAttribute(smokeSize, 1));
    const smokeMat = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: pbrTextures.smokeSprite },
        uPixelRatio: { value: renderer.getPixelRatio() },
      },
      vertexShader: `
        attribute float aAlpha;
        attribute float aSize;
        varying float vAlpha;
        uniform float uPixelRatio;
        void main() {
          vAlpha = aAlpha;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = aSize * uPixelRatio * (310.0 / max(1.0, -mvPos.z));
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        varying float vAlpha;
        uniform sampler2D uMap;
        void main() {
          vec4 tex = texture2D(uMap, gl_PointCoord);
          float alpha = tex.a * vAlpha;
          if (alpha < 0.01) discard;
          gl_FragColor = vec4(tex.rgb * vec3(0.84, 0.85, 0.88), alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
    });
    const smokePoints = new THREE.Points(smokeGeo, smokeMat);
    smokePoints.frustumCulled = false;
    scene.add(smokePoints);

    // 3D Rain Streaks Particle System (pre-allocated LineSegments, zero GC in loop)
    const rainOffsets = new Float32Array(MAX_RAIN_DROPS * 3);
    const rainVerts = new Float32Array(MAX_RAIN_DROPS * 6);
    for (let i = 0; i < MAX_RAIN_DROPS; i++) {
      rainOffsets[i * 3] = (Math.random() - 0.5) * 44;
      rainOffsets[i * 3 + 1] = Math.random() * 19;
      rainOffsets[i * 3 + 2] = (Math.random() - 0.5) * 44;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainVerts, 3));
    rainGeo.setDrawRange(0, 0);
    const rainMat = new THREE.LineBasicMaterial({
      color: 0xcbd5e1,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    const rainLines = new THREE.LineSegments(rainGeo, rainMat);
    rainLines.frustumCulled = false;
    rainLines.visible = false;
    scene.add(rainLines);

    // Pre-allocated Ground Raindrop Splash Rings around Bike
    const splashGeo = new THREE.RingGeometry(0.055, 0.092, 12);
    splashGeo.rotateX(-Math.PI / 2);
    const splashMat = new THREE.MeshBasicMaterial({
      color: 0xe2e8f0,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    const splashInst = new THREE.InstancedMesh(splashGeo, splashMat, SPLASH_COUNT);
    splashInst.frustumCulled = false;
    splashInst.visible = false;
    const splashX = new Float32Array(SPLASH_COUNT);
    const splashY = new Float32Array(SPLASH_COUNT);
    const splashZ = new Float32Array(SPLASH_COUNT);
    const splashAge = new Float32Array(SPLASH_COUNT);
    const _splashDummy = new THREE.Object3D();
    for (let i = 0; i < SPLASH_COUNT; i++) {
      splashX[i] = wsInit.x + (Math.random() - 0.5) * 24;
      splashZ[i] = wsInit.z + (Math.random() - 0.5) * 24;
      splashY[i] = 0.025;
      splashAge[i] = Math.random();
      _splashDummy.position.set(splashX[i], splashY[i], splashZ[i]);
      _splashDummy.scale.setScalar(0.5);
      _splashDummy.updateMatrix();
      splashInst.setMatrixAt(i, _splashDummy.matrix);
    }
    splashInst.instanceMatrix.needsUpdate = true;
    splashInst.computeBoundingSphere();
    scene.add(splashInst);

    // Load Initial GLB Motorcycle
    setIsLoadingModel(true);
    void glbCache
      .instantiateBikeRig(
        currentBikeRef.current,
        pbrTextures,
        isSoftwareGl,
        currentCustomRef.current,
      )
      .then((rig) => {
        if (disposed) {
          rig.dispose();
          return;
        }
        rig.root.position.set(wsInit.x, wsInit.y, wsInit.z);
        rig.root.rotation.y = wsInit.heading;
        rig.riderRig.setPassengerVisible(showPassengerRef.current);
        rig.riderRig.setFirstPersonMode(activePresetRef.current === 'cockpit');
        scene.add(rig.root);
        bikeRigRef.current = rig;
        setIsLoadingModel(false);
        if (!isSoftwareGl) {
          renderer.compile(scene, camera);
        }
      })
      .catch((err) => {
        if (!disposed) {
          setIsLoadingModel(false);
          setLoadError(err instanceof Error ? err.message : 'Unable to load 3D model');
        }
      });

    let frameId = 0;
    let disposed = false;
    let pitchCurrent = 0;
    let forkCompCurrent = 0;
    let rearSquatCurrent = 0;
    let steerAngleCurrent = 0;
    let smokeCursor = 0;
    let smokeAccum = 0;
    let simElapsed = 0;
    let lastPosSaveMs = 0;
    let currentTimeApplied: TimeOfDay | null = null;
    let lastReportedPhase: TimeOfDay = timeOfDayRef.current;
    const clock = new THREE.Clock();
    const cityPlayerInfo = { x: 0, y: 0, z: 0, speedKmh: 0, hornActive: false };

    // Pre-allocated color & direction objects to avoid GC in syncLighting
    const _cTop = new THREE.Color();
    const _cMid = new THREE.Color();
    const _cHor = new THREE.Color();
    const _cCloud = new THREE.Color();
    const _cSun = new THREE.Color();
    const _cFog = new THREE.Color();
    const _cHemiSky = new THREE.Color();
    const _cHemiGnd = new THREE.Color();
    const _cKey = new THREE.Color();
    const _cRim = new THREE.Color();
    const _cTmp = new THREE.Color();
    const _sunTargetDir = new THREE.Vector3();
    const _sunTargetDirB = new THREE.Vector3();

    let appliedQuality: GraphicsQuality | null = null;
    function syncGraphicsQuality(q: GraphicsQuality) {
      if (appliedQuality === q) return;
      appliedQuality = q;

      const targetPr = isSoftwareGl
        ? 1
        : q === 'ultra'
          ? Math.min(window.devicePixelRatio, 2)
          : q === 'high'
            ? Math.min(window.devicePixelRatio, 1.5)
            : q === 'medium'
              ? Math.min(window.devicePixelRatio, 1.15)
              : 0.9;
      renderer.setPixelRatio(targetPr);
      const cw = container?.clientWidth || window.innerWidth;
      const ch = container?.clientHeight || window.innerHeight;
      renderer.setSize(cw, ch, false);
      smokeMat.uniforms.uPixelRatio.value = renderer.getPixelRatio();

      const shadowsOn = !isSoftwareGl && q !== 'low';
      renderer.shadowMap.enabled = shadowsOn;
      keyLight.castShadow = shadowsOn;
      const nextShadowSize = q === 'ultra' ? 2048 : q === 'high' ? 1024 : 512;
      if (keyLight.shadow.mapSize.x !== nextShadowSize) {
        keyLight.shadow.mapSize.set(nextShadowSize, nextShadowSize);
        if (keyLight.shadow.map) {
          keyLight.shadow.map.dispose();
          keyLight.shadow.map = null;
        }
      }

      const nextFar = q === 'low' ? 420 : q === 'medium' ? 580 : q === 'high' ? 760 : 980;
      if (camera.far !== nextFar) {
        camera.far = nextFar;
        camera.updateProjectionMatrix();
      }
      skyDome.scale.setScalar((nextFar * 0.88) / 900);
    }

    function syncLighting(
      mode: TimeOfDay,
      wx: WeatherMode,
      dt: number,
      elapsed: number,
      cycleVal: number | null,
    ) {
      let modeA = mode;
      let modeB = mode;
      let frac = 0;

      if (cycleVal !== null) {
        const idxA = Math.floor(cycleVal) % 4;
        const idxB = (idxA + 1) % 4;
        modeA = TIME_CYCLE_ORDER[idxA];
        modeB = TIME_CYCLE_ORDER[idxB];
        frac = cycleVal - Math.floor(cycleVal);
      }

      const p = TIME_PALETTES[modeA];
      const pB = TIME_PALETTES[modeB];
      const skyUniforms = (skyDome.material as THREE.ShaderMaterial).uniforms;
      const alpha = currentTimeApplied === null ? 1 : Math.min(1, dt * 3.5);
      currentTimeApplied = mode;

      _cTop.setHex(p.skyTop).lerp(_cTmp.setHex(pB.skyTop), frac);
      _cMid.setHex(p.skyMid).lerp(_cTmp.setHex(pB.skyMid), frac);
      _cHor.setHex(p.skyHorizon).lerp(_cTmp.setHex(pB.skyHorizon), frac);
      _cCloud.setHex(p.cloudColor).lerp(_cTmp.setHex(pB.cloudColor), frac);
      _cSun.setHex(p.sunColor).lerp(_cTmp.setHex(pB.sunColor), frac);
      _cFog.setHex(p.fogColor).lerp(_cTmp.setHex(pB.fogColor), frac);
      _cHemiSky.setHex(p.hemiSky).lerp(_cTmp.setHex(pB.hemiSky), frac);
      _cHemiGnd.setHex(p.hemiGround).lerp(_cTmp.setHex(pB.hemiGround), frac);
      _cKey.setHex(p.keyColor).lerp(_cTmp.setHex(pB.keyColor), frac);
      _cRim.setHex(p.rimColor).lerp(_cTmp.setHex(pB.rimColor), frac);
      _sunTargetDir.set(p.sunDir[0], p.sunDir[1], p.sunDir[2]).normalize();
      _sunTargetDirB.set(pB.sunDir[0], pB.sunDir[1], pB.sunDir[2]).normalize();
      _sunTargetDir.lerp(_sunTargetDirB, frac).normalize();

      let targetFogDensity = THREE.MathUtils.lerp(p.fogDensity, pB.fogDensity, frac);
      let targetKeyIntensity = THREE.MathUtils.lerp(p.keyIntensity, pB.keyIntensity, frac);
      let targetHemiIntensity = THREE.MathUtils.lerp(p.hemiIntensity, pB.hemiIntensity, frac);
      let targetEnvIntensity = THREE.MathUtils.lerp(p.envIntensity, pB.envIntensity, frac);
      let targetStarAmt = THREE.MathUtils.lerp(p.starAmt, pB.starAmt, frac);
      const targetRimIntensity = THREE.MathUtils.lerp(p.rimIntensity, pB.rimIntensity, frac);
      const targetExposure = THREE.MathUtils.lerp(p.exposure, pB.exposure, frac);

      if (wx === 'rain') {
        _cTop.multiplyScalar(0.55);
        _cMid.multiplyScalar(0.58);
        _cHor.lerp(_cTmp.setHex(mode === 'night' ? 0x090d16 : 0x475569), 0.55);
        _cCloud.setHex(mode === 'night' ? 0x1e293b : 0x64748b);
        _cFog.setHex(mode === 'night' ? 0x090d16 : 0x475569);
        targetFogDensity = targetFogDensity * 2.1 + 0.0024;
        targetKeyIntensity *= 0.62;
        targetHemiIntensity *= 0.85;
        targetEnvIntensity *= 1.12;
        targetStarAmt = 0;
      } else if (wx === 'fog') {
        const mistHex =
          mode === 'night' ? 0x1e293b : mode === 'sunset' || mode === 'sunrise' ? 0x9a7b6e : 0xcbd5e1;
        _cFog.setHex(mistHex);
        _cTop.lerp(_cFog, 0.72);
        _cMid.lerp(_cFog, 0.78);
        _cHor.lerp(_cFog, 0.88);
        _cCloud.copy(_cFog);
        targetFogDensity = 0.0115;
        targetKeyIntensity *= 0.52;
        targetStarAmt = 0;
      }

      (skyUniforms.topColor.value as THREE.Color).lerp(_cTop, alpha);
      (skyUniforms.midColor.value as THREE.Color).lerp(_cMid, alpha);
      (skyUniforms.horizonColor.value as THREE.Color).lerp(_cHor, alpha);
      (skyUniforms.cloudColor.value as THREE.Color).lerp(_cCloud, alpha);
      (skyUniforms.sunColor.value as THREE.Color).lerp(_cSun, alpha);
      (skyUniforms.sunDir.value as THREE.Vector3).lerp(_sunTargetDir, alpha).normalize();
      skyUniforms.starAmt.value = THREE.MathUtils.lerp(skyUniforms.starAmt.value as number, targetStarAmt, alpha);
      skyUniforms.uTime.value = elapsed;

      sceneFog.color.lerp(_cFog, alpha);
      sceneFog.density = THREE.MathUtils.lerp(sceneFog.density, targetFogDensity, alpha);
      (scene.background as THREE.Color).copy(sceneFog.color);

      hemiLight.color.lerp(_cHemiSky, alpha);
      hemiLight.groundColor.lerp(_cHemiGnd, alpha);
      hemiLight.intensity = THREE.MathUtils.lerp(hemiLight.intensity, targetHemiIntensity, alpha);

      keyLight.color.lerp(_cKey, alpha);
      keyLight.intensity = THREE.MathUtils.lerp(keyLight.intensity, targetKeyIntensity, alpha);
      rimLight.color.lerp(_cRim, alpha);
      rimLight.intensity = THREE.MathUtils.lerp(rimLight.intensity, targetRimIntensity, alpha);
      renderer.toneMappingExposure = THREE.MathUtils.lerp(
        renderer.toneMappingExposure,
        targetExposure,
        alpha,
      );
      scene.environmentIntensity = THREE.MathUtils.lerp(
        scene.environmentIntensity,
        targetEnvIntensity,
        alpha,
      );
    }

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      const rawDt = Math.min(clock.getDelta(), 0.05);
      const paused = isPausedRef.current;
      const dt = paused ? 0 : rawDt;
      if (!paused) {
        simElapsed += dt;
      }
      const elapsed = simElapsed;
      const snap = telemetryRef.current;
      const activeBike = currentBikeRef.current;
      const rig = bikeRigRef.current;
      const ws = worldStateRef.current;
      const mode = timeOfDayRef.current;
      const wx = weatherRef.current;
      const quality = graphicsQualityRef.current;

      // 1. Apply graphics quality & update continuous Day/Night cycle, sky, clouds, weather & city
      let activeMode = mode;
      let cycleVal: number | null = null;
      if (autoDayNightRef.current) {
        if (!paused) {
          autoCyclePhaseRef.current = (autoCyclePhaseRef.current + dt / 28) % 4;
        }
        cycleVal = autoCyclePhaseRef.current;
        const nearestBucket = TIME_CYCLE_ORDER[Math.round(cycleVal) % 4];
        activeMode = nearestBucket;
        if (nearestBucket !== lastReportedPhase) {
          lastReportedPhase = nearestBucket;
          onAutoPhaseChangeRef.current?.(nearestBucket);
        }
      } else {
        lastReportedPhase = mode;
      }

      syncGraphicsQuality(quality);
      syncLighting(activeMode, wx, paused ? 0.016 : dt, elapsed, cycleVal);
      if (!paused) {
        cityPlayerInfo.x = ws.x;
        cityPlayerInfo.y = ws.y;
        cityPlayerInfo.z = ws.z;
        cityPlayerInfo.speedKmh = snap.speedKmh;
        cityPlayerInfo.hornActive = performance.now() - snap.lastHornMs < 650;
        cityWorld.update(dt, elapsed, activeMode, wx, cityPlayerInfo);
      }

      // 2. Open-World Bike Movement Physics (Forward speed, Steering, Elevation, Collision)
      const prevX = ws.x;
      const prevY = ws.y;
      const prevZ = ws.z;

      const speedMps = snap.speedKmh / 3.6;
      const steerInput = (snap.isSteerLeft ? 1 : 0) - (snap.isSteerRight ? 1 : 0);
      const suspGripBonus = 1 + currentCustomRef.current.suspensionStage * 0.07;
      const wetGrip = (wx === 'rain' ? 0.88 : 1.0) * suspGripBonus;

      if (!paused && speedMps > 0.25) {
        // Steering rate scales cleanly with riding mode & wet-road grip
        const modeTurnBoost = snap.ridingMode === 'sport' ? 1.12 : 0.94;
        const turnSensitivity =
          THREE.MathUtils.clamp(0.45 + speedMps / 16, 0.45, 1.55) * modeTurnBoost * wetGrip;
        ws.heading += steerInput * turnSensitivity * dt;

        const fwdX = Math.cos(ws.heading);
        const fwdZ = -Math.sin(ws.heading);
        const nextX = ws.x + fwdX * speedMps * dt;
        const nextZ = ws.z + fwdZ * speedMps * dt;

        const resolved = cityWorld.resolveCollision(nextX, ws.y, nextZ, 0.92, snap.speedKmh);
        ws.x = resolved.x;
        ws.z = resolved.z;

        const movedDist = Math.hypot(ws.x - prevX, ws.z - prevZ);
        snap.odometerKm += movedDist / 1000;

        if (resolved.collided && snap.speedKmh > 18) {
          if (snap.speedKmh > 20) {
            snap.bikeDamage = Math.min(
              1,
              snap.bikeDamage + (snap.speedKmh - 16) / (resolved.hitDynamic ? 175 : 265),
            );
          }
          snap.speedKmh = Math.max(8, snap.speedKmh * Math.pow(0.25, dt * 6));
        }
      }

      // Periodically persist world position
      const nowMs = performance.now();
      if (nowMs - lastPosSaveMs > 2000) {
        lastPosSaveMs = nowMs;
        onWorldPosSaveRef.current?.({ x: ws.x, z: ws.z, heading: ws.heading });
      }

      // Ground elevation (flyover ramps / river bridge arch / petrol station pads / city roads)
      const targetGroundY = cityWorld.getGroundHeightAt(ws.x, ws.z, ws.y);
      if (targetGroundY > 0.35 && ws.y < targetGroundY && targetGroundY - ws.y < 1.35) {
        ws.y = Math.max(ws.y, targetGroundY - 0.08);
      }
      ws.y = THREE.MathUtils.damp(ws.y, targetGroundY, 22, dt);
      snap.currentAltitudeY = ws.y;

      // Authentic inward lean angle when turning
      const leanFactor = Math.min(1, snap.speedKmh / 55);
      const maxLean = snap.ridingMode === 'sport' ? 0.39 : 0.3;
      const targetLean = -steerInput * maxLean * leanFactor * Math.min(1.08, wetGrip);
      ws.lean = THREE.MathUtils.damp(ws.lean, targetLean, 9, dt);

      // Road slope pitch ahead of bike
      const aheadX = ws.x + Math.cos(ws.heading) * 1.4;
      const aheadZ = ws.z - Math.sin(ws.heading) * 1.4;
      const aheadY = cityWorld.getGroundHeightAt(aheadX, aheadZ, ws.y);
      const slopePitch = Math.atan2(aheadY - ws.y, 1.4);

      // Query nearest Petrol Station fuel bay, interactive building & ambient traffic/train distances
      const fuelMatch = cityWorld.findNearestFuelBay(ws.x, ws.z);
      snap.nearestFuelBay = fuelMatch;
      const nearestPlace = cityWorld.findNearestInteractivePlace(ws.x, ws.z);
      snap.nearestInteractivePlace = nearestPlace;
      if (nearestPlace?.id === 'showroom' && snap.bikeDamage > 0 && snap.speedKmh < 5) {
        snap.bikeDamage = 0;
      }
      const envDist = cityWorld.getEnvironmentDistances(ws.x, ws.y, ws.z);
      snap.nearestTrafficDist = envDist.nearestTrafficDist;
      snap.trainDist = envDist.trainDist;

      if (snap.isRefueling && rig?.tankCapAnchor) {
        rig.tankCapAnchor.getWorldPosition(_tmpVec);
        cityWorld.setPlayerRefuelState(
          fuelMatch.stationId,
          true,
          _tmpVec.x,
          _tmpVec.y,
          _tmpVec.z,
        );
      } else {
        cityWorld.setPlayerRefuelState(null, false, ws.x, ws.y, ws.z);
      }

      // Update mini-map snapshot (zero allocation)
      miniMapRef.current.x = ws.x;
      miniMapRef.current.z = ws.z;
      miniMapRef.current.heading = ws.heading;
      miniMapRef.current.zoneName = cityWorld.getZoneNameAt(ws.x, ws.z, ws.y);
      miniMapRef.current.traffic = cityWorld.getTrafficBlips();

      // 3. Move Camera & OrbitControls with Bike + Keep Shadows/Sky Centered & Aligned to Sun
      const dx = ws.x - prevX;
      const dy = ws.y - prevY;
      const dz = ws.z - prevZ;
      camera.position.x += dx;
      camera.position.y += dy;
      camera.position.z += dz;
      controls.target.x += dx;
      controls.target.y += dy;
      controls.target.z += dz;

      skyDome.position.set(ws.x, 0, ws.z);
      const skySunDir = (skyDome.material as THREE.ShaderMaterial).uniforms.sunDir.value as THREE.Vector3;
      keyLight.position.set(
        ws.x + skySunDir.x * 58,
        ws.y + Math.max(18, skySunDir.y * 58),
        ws.z + skySunDir.z * 58,
      );
      keyLight.target.position.set(ws.x, ws.y, ws.z);
      contactShadow.position.set(ws.x, ws.y + 0.015, ws.z);
      contactShadow.rotation.y = ws.heading;

      // Smooth UI Zoom In / Zoom Out damping
      if (Math.abs(zoomCommandRef.current) > 0.002) {
        const stepZoom = zoomCommandRef.current * Math.min(1, dt * 10);
        zoomCommandRef.current -= stepZoom;
        if (activePresetRef.current === 'chase' && autoFollowRef.current) {
          chaseZoomOffsetRef.current = THREE.MathUtils.clamp(
            chaseZoomOffsetRef.current + stepZoom,
            -2.0,
            4.5,
          );
        } else {
          _tmpVec.subVectors(camera.position, controls.target);
          const curDist = _tmpVec.length();
          const nextDist = THREE.MathUtils.clamp(curDist + stepZoom, 1.35, 12.5);
          if (curDist > 0.001) {
            _tmpVec.multiplyScalar(nextDist / curDist);
            camera.position.copy(controls.target).add(_tmpVec);
          }
        }
      }

      // Camera Preset Transitions or Automatic Rotating Follow Camera
      const preset = CAMERA_PRESETS[activePresetRef.current];
      const basePosX =
        activePresetRef.current === 'chase' ? -cameraDistanceRef.current : preset.pos[0];
      const basePosY =
        activePresetRef.current === 'chase' ? cameraHeightRef.current : preset.pos[1];

      if (transitionActiveRef.current) {
        _rotatedOffset
          .set(basePosX, basePosY, preset.pos[2])
          .applyAxisAngle(THREE.Object3D.DEFAULT_UP, ws.heading);
        _targetPos.set(ws.x + _rotatedOffset.x, ws.y + _rotatedOffset.y, ws.z + _rotatedOffset.z);

        _rotatedOffset
          .set(...preset.target)
          .applyAxisAngle(THREE.Object3D.DEFAULT_UP, ws.heading);
        _targetLook.set(ws.x + _rotatedOffset.x, ws.y + _rotatedOffset.y, ws.z + _rotatedOffset.z);

        camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetPos.x, 7.0, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetPos.y, 7.0, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetPos.z, 7.0, dt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, _targetLook.x, 8.0, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, _targetLook.y, 8.0, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, _targetLook.z, 8.0, dt);

        if (camera.position.distanceTo(_targetPos) < 0.05) {
          transitionActiveRef.current = false;
        }
      } else if (
        !isDraggingOrbitRef.current &&
        activePresetRef.current === 'chase' &&
        autoFollowRef.current &&
        performance.now() - lastUserOrbitRef.current > 1500
      ) {
        // Automatic Rotating 3rd-Person Follow Camera:
        // Orbits smoothly around the bike via shortest angular path so left/right turns rotate smoothly without shaking or spinning!
        const speedPull = Math.min(0.85, speedMps * 0.016);
        const desiredDist = THREE.MathUtils.clamp(
          cameraDistanceRef.current + chaseZoomOffsetRef.current + speedPull,
          2.6,
          11.0,
        );
        const desiredHeight = THREE.MathUtils.clamp(
          cameraHeightRef.current + speedPull * 0.14,
          1.1,
          4.0,
        );

        const lookFwdX = Math.cos(ws.heading);
        const lookFwdZ = -Math.sin(ws.heading);
        const lookSideX = Math.sin(ws.heading);
        const lookSideZ = Math.cos(ws.heading);
        const lookLead = 1.35 + speedPull * 0.65;
        const steerLookShift = steerInput * -0.22;

        _targetLook.set(
          ws.x + lookFwdX * lookLead + lookSideX * steerLookShift,
          ws.y + 0.86,
          ws.z + lookFwdZ * lookLead + lookSideZ * steerLookShift,
        );
        controls.target.x = THREE.MathUtils.damp(controls.target.x, _targetLook.x, 8.5, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, _targetLook.y, 8.5, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, _targetLook.z, 8.5, dt);

        // Shortest-angle azimuth interpolation behind the bike
        const curOffX = camera.position.x - ws.x;
        const curOffZ = camera.position.z - ws.z;
        const curRadius = Math.max(1.5, Math.hypot(curOffX, curOffZ));
        const curYaw = Math.atan2(curOffZ, curOffX);
        const targetBehindYaw = Math.atan2(Math.sin(ws.heading), -Math.cos(ws.heading));
        const yawDiff = Math.atan2(
          Math.sin(targetBehindYaw - curYaw),
          Math.cos(targetBehindYaw - curYaw),
        );
        const followRate = steerInput !== 0 ? 5.6 : 4.2;
        const nextYaw = curYaw + yawDiff * (1 - Math.exp(-followRate * dt));
        const nextRadius = THREE.MathUtils.damp(curRadius, desiredDist, 6.2, dt);
        const nextY = THREE.MathUtils.damp(camera.position.y, ws.y + desiredHeight, 6.2, dt);

        camera.position.set(
          ws.x + Math.cos(nextYaw) * nextRadius,
          nextY,
          ws.z + Math.sin(nextYaw) * nextRadius,
        );
      } else if (
        !isDraggingOrbitRef.current &&
        activePresetRef.current === 'cockpit' &&
        autoFollowRef.current &&
        performance.now() - lastUserOrbitRef.current > 900
      ) {
        _rotatedOffset
          .set(...preset.pos)
          .applyAxisAngle(THREE.Object3D.DEFAULT_UP, ws.heading);
        _targetPos.set(ws.x + _rotatedOffset.x, ws.y + _rotatedOffset.y, ws.z + _rotatedOffset.z);
        _rotatedOffset
          .set(...preset.target)
          .applyAxisAngle(THREE.Object3D.DEFAULT_UP, ws.heading);
        _targetLook.set(ws.x + _rotatedOffset.x, ws.y + _rotatedOffset.y, ws.z + _rotatedOffset.z);
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetPos.x, 12, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetPos.y, 12, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetPos.z, 12, dt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, _targetLook.x, 12, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, _targetLook.y, 12, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, _targetLook.z, 12, dt);
      }

      // Dynamic FOV widening with speed
      const speedNorm = Math.min(1, snap.speedKmh / 280);
      const targetFov = 48 + speedNorm * 10;
      if (Math.abs(camera.fov - targetFov) > 0.05) {
        camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 4, dt);
        camera.updateProjectionMatrix();
      }

      controls.update();

      // 4. Articulated Motorcycle Animations
      if (rig) {
        if (enterAnimRef.current > 0.001) {
          enterAnimRef.current = THREE.MathUtils.damp(enterAnimRef.current, 0, 8.5, dt);
          rig.root.position.set(ws.x, ws.y + 0.14 * enterAnimRef.current, ws.z);
          rig.root.rotation.y = ws.heading - 0.3 * enterAnimRef.current;
          if (enterAnimRef.current < 0.005) {
            enterAnimRef.current = 0;
          }
        } else {
          rig.root.position.set(ws.x, ws.y, ws.z);
          rig.root.rotation.y = ws.heading;
        }
        rig.setDamageState(snap.bikeDamage);

        const rpmRatio = Math.max(0, Math.min(1, snap.rpm / activeBike.acoustics.maxRpm));

        // Spin Front & Rear Wheels + Front & Rear Drive Sprockets
        const wheelSpinSpeed = speedMps / 0.305;
        if (rig.rearWheelSpin) rig.rearWheelSpin.rotation.z -= wheelSpinSpeed * dt;
        if (rig.frontWheelSpin) rig.frontWheelSpin.rotation.z -= wheelSpinSpeed * dt;
        if (rig.frontSprocket) rig.frontSprocket.rotation.z -= wheelSpinSpeed * 2.6 * dt;
        if (rig.rearSprocket) rig.rearSprocket.rotation.z -= wheelSpinSpeed * dt;

        // Steering Angle + Suspension Compression & Road Micro-Ripple
        const targetSteerAngle = steerInput * (0.28 / (1 + speedMps * 0.14));
        steerAngleCurrent = THREE.MathUtils.damp(steerAngleCurrent, targetSteerAngle, 12, dt);
        if (rig.forkAssembly) {
          rig.forkAssembly.rotation.y = steerAngleCurrent;
        }
        if (rig.frontWheelGroup) {
          rig.frontWheelGroup.rotation.y = steerAngleCurrent;
        }

        let targetPitch = slopePitch * 0.85;
        let targetForkComp = 0;
        let targetRearSquat = 0;

        if (snap.isBraking && snap.speedKmh > 3) {
          targetPitch -= 0.058;
          targetForkComp = 0.048;
          targetRearSquat = -0.025;
        } else if (snap.isThrottle && snap.engineState === 'running') {
          const modePitchBoost = snap.ridingMode === 'sport' ? 1.2 : 0.88;
          targetPitch += (0.036 + rpmRatio * 0.028) * modePitchBoost;
          targetForkComp = -0.018 * modePitchBoost;
          targetRearSquat = 0.045 * modePitchBoost;
        }

        pitchCurrent = THREE.MathUtils.damp(pitchCurrent, targetPitch, 9, dt);
        forkCompCurrent = THREE.MathUtils.damp(forkCompCurrent, targetForkComp, 11, dt);
        rearSquatCurrent = THREE.MathUtils.damp(rearSquatCurrent, targetRearSquat, 10, dt);

        const roadBump =
          speedMps > 1.2
            ? Math.sin(elapsed * (12 + speedMps * 0.45)) * Math.min(0.012, speedMps * 0.00045)
            : 0;

        if (rig.forkSliders) {
          rig.forkSliders.position.y = forkCompCurrent + roadBump;
        }
        if (rig.swingarmPivot) {
          rig.swingarmPivot.rotation.z = -rearSquatCurrent;
        }
        if (rig.rearShock) {
          rig.rearShock.scale.y = 1 - rearSquatCurrent * 1.4;
        }

        // Engine Vibration
        const vibAmp =
          snap.engineState === 'running'
            ? 0.002 + rpmRatio * 0.004 + (activeBike.acoustics.cylinders === 1 ? 0.0018 : 0)
            : snap.engineState === 'cranking'
              ? 0.0055
              : 0;
        const vibY = vibAmp > 0 ? Math.sin(elapsed * 58) * vibAmp : 0;
        const vibZ = vibAmp > 0 ? Math.cos(elapsed * 49) * vibAmp * 0.7 : 0;

        rig.chassisBody.rotation.z = pitchCurrent;
        rig.chassisBody.rotation.x = ws.lean;
        rig.chassisBody.position.set(0, vibY + roadBump * 0.45, vibZ);

        // Articulated 3D Rider & Pillion Passenger Animation
        rig.riderRig.update({
          dt,
          elapsed,
          speedKmh: snap.speedKmh,
          topSpeedKmh: activeBike.topSpeedKmh,
          steerInput,
          leanAngle: ws.lean,
          isThrottle: snap.isThrottle,
          isBraking: snap.isBraking,
          ridingMode: snap.ridingMode,
          steerAngle: steerAngleCurrent,
        });

        // Headlights, Taillight & Working Left/Right Turn Indicators
        const engineLit = snap.engineState === 'running' || snap.engineState === 'cranking';
        const lightsEnabled = headlightsOnRef.current;
        const nightBoost =
          activeMode === 'night'
            ? 1.85
            : activeMode === 'sunset' || activeMode === 'sunrise'
              ? 1.25
              : 0.72;
        const headIntensity = lightsEnabled
          ? (engineLit ? 2.8 + rpmRatio * 0.65 : 1.65) * nightBoost
          : 0.12;
        for (const hm of rig.headlightMaterials) {
          hm.emissiveIntensity = headIntensity;
        }
        rig.headlightBeam.intensity = lightsEnabled
          ? activeMode === 'night'
            ? 15.0
            : activeMode === 'sunset' || activeMode === 'sunrise' || wx === 'rain' || wx === 'fog'
              ? 8.5
              : 2.8
          : 0;
        rig.headlightBeam.distance = activeMode === 'night' ? 44 : 24;
        const poolMat = rig.headlightRoadPool.material as THREE.MeshBasicMaterial;
        poolMat.opacity = lightsEnabled
          ? activeMode === 'night'
            ? 0.58
            : activeMode === 'sunset' || activeMode === 'sunrise' || wx === 'rain'
              ? 0.3
              : 0.08
          : 0;

        const tailIntensity = snap.isBraking ? 4.8 : engineLit || lightsEnabled ? 1.35 : 0.25;
        for (const tm of rig.taillightMaterials) {
          tm.emissiveIntensity = tailIntensity;
        }

        const indBlink = Math.sin(elapsed * 11) > 0 ? 3.2 : 0.08;
        for (const lm of rig.leftIndicatorMaterials) {
          lm.emissiveIntensity = snap.isSteerLeft ? indBlink : 0.08;
        }
        for (const rm of rig.rightIndicatorMaterials) {
          rm.emissiveIntensity = snap.isSteerRight ? indBlink : 0.08;
        }

        const discHeat =
          snap.isBraking && snap.speedKmh > 22 ? Math.min(0.85, snap.speedKmh / 170) : 0;
        for (const bm of rig.brakeGlowFrontMaterials) {
          bm.opacity = THREE.MathUtils.damp(bm.opacity, discHeat, 10, dt);
          bm.emissiveIntensity = bm.opacity * 2.5;
        }
        for (const bm of rig.brakeGlowRearMaterials) {
          bm.opacity = THREE.MathUtils.damp(bm.opacity, discHeat * 0.72, 10, dt);
          bm.emissiveIntensity = bm.opacity * 2.2;
        }

        // Exhaust Flames & World-Space Smoke Particles
        const showFlame =
          snap.engineState === 'running' &&
          ((snap.isThrottle && rpmRatio > 0.76) || snap.backfireFlash > 0.12);
        const flameScale =
          snap.backfireFlash > 0.12
            ? 0.95 + snap.backfireFlash * 0.75
            : 0.48 + Math.random() * 0.55;

        for (const f of rig.exhaustFlames) {
          f.visible = showFlame;
          if (showFlame) {
            f.scale.set(flameScale, 0.8 + Math.random() * 0.45, 0.8 + Math.random() * 0.45);
          }
        }
        rig.exhaustLight.intensity = showFlame ? 3.2 * flameScale : 0;

        if (snap.engineState === 'running' && rig.exhaustTipWorldAnchors.length > 0) {
          const spawnRate = snap.isThrottle ? 28 : 8;
          smokeAccum += dt * spawnRate;
          const backX = -Math.cos(ws.heading);
          const backZ = Math.sin(ws.heading);
          while (smokeAccum >= 1) {
            smokeAccum -= 1;
            const anchor =
              rig.exhaustTipWorldAnchors[smokeCursor % rig.exhaustTipWorldAnchors.length];
            anchor.getWorldPosition(_tmpVec);
            const idx = smokeCursor % SMOKE_COUNT;
            smokePositions[idx * 3] = _tmpVec.x;
            smokePositions[idx * 3 + 1] = _tmpVec.y;
            smokePositions[idx * 3 + 2] = _tmpVec.z;
            const ejectSpeed = 1.4 + (snap.isThrottle ? 2.2 : 0.4);
            smokeVel[idx * 3] = backX * ejectSpeed + (Math.random() - 0.5) * 0.25;
            smokeVel[idx * 3 + 1] = 0.28 + Math.random() * 0.32;
            smokeVel[idx * 3 + 2] = backZ * ejectSpeed + (Math.random() - 0.5) * 0.25;
            smokeMaxLife[idx] = snap.isThrottle ? 0.65 : 0.82;
            smokeLife[idx] = smokeMaxLife[idx];
            smokeAlpha[idx] = snap.isThrottle ? 0.42 : 0.26;
            smokeSize[idx] = 0.14;
            smokeCursor++;
          }
        }
      }

      // Advance Exhaust Smoke Particles
      let smokeNeedsUpdate = false;
      for (let i = 0; i < SMOKE_COUNT; i++) {
        if (smokeLife[i] > 0) {
          smokeLife[i] -= dt;
          smokePositions[i * 3] += smokeVel[i * 3] * dt;
          smokePositions[i * 3 + 1] += smokeVel[i * 3 + 1] * dt;
          smokePositions[i * 3 + 2] += smokeVel[i * 3 + 2] * dt;
          const age = 1 - Math.max(0, smokeLife[i]) / smokeMaxLife[i];
          smokeSize[i] = 0.14 + age * 0.48;
          smokeAlpha[i] = (1 - age) * (1 - age) * 0.45;
          if (smokeLife[i] <= 0) {
            smokePositions[i * 3 + 1] = -20;
            smokeAlpha[i] = 0;
          }
          smokeNeedsUpdate = true;
        }
      }
      if (smokeNeedsUpdate) {
        smokeGeo.attributes.position.needsUpdate = true;
        smokeGeo.attributes.aAlpha.needsUpdate = true;
        smokeGeo.attributes.aSize.needsUpdate = true;
      }

      // Advance 3D Rain Streaks & Ground Splash Ripples when Weather === 'rain'
      if (wx === 'rain') {
        const activeDrops =
          quality === 'ultra' ? 900 : quality === 'high' ? 560 : quality === 'medium' ? 280 : 120;
        rainLines.visible = true;
        rainGeo.setDrawRange(0, activeDrops * 2);
        const dropSpeed = 27;
        for (let i = 0; i < activeDrops; i++) {
          let ry = rainOffsets[i * 3 + 1] - dropSpeed * dt;
          if (ry < 0) {
            ry += 19;
            rainOffsets[i * 3] = (Math.random() - 0.5) * 44;
            rainOffsets[i * 3 + 2] = (Math.random() - 0.5) * 44;
          }
          rainOffsets[i * 3 + 1] = ry;

          const rx = ws.x + rainOffsets[i * 3];
          const rw = ws.y + ry;
          const rz = ws.z + rainOffsets[i * 3 + 2];
          const vi = i * 6;
          rainVerts[vi] = rx;
          rainVerts[vi + 1] = rw;
          rainVerts[vi + 2] = rz;
          rainVerts[vi + 3] = rx - 0.08;
          rainVerts[vi + 4] = rw + 0.55;
          rainVerts[vi + 5] = rz - 0.05;
        }
        rainGeo.attributes.position.needsUpdate = true;

        if (quality !== 'low') {
          splashInst.visible = true;
          for (let i = 0; i < SPLASH_COUNT; i++) {
            splashAge[i] += dt * 2.6;
            if (splashAge[i] >= 1) {
              splashAge[i] -= 1;
              splashX[i] = ws.x + (Math.random() - 0.5) * 26;
              splashZ[i] = ws.z + (Math.random() - 0.5) * 26;
              splashY[i] = cityWorld.getGroundHeightAt(splashX[i], splashZ[i], ws.y) + 0.025;
            }
            const ringScale = 0.35 + splashAge[i] * 2.1;
            _splashDummy.position.set(splashX[i], splashY[i], splashZ[i]);
            _splashDummy.scale.setScalar(ringScale);
            _splashDummy.updateMatrix();
            splashInst.setMatrixAt(i, _splashDummy.matrix);
          }
          splashInst.instanceMatrix.needsUpdate = true;
        } else {
          splashInst.visible = false;
        }
      } else {
        if (rainLines.visible) {
          rainLines.visible = false;
          rainGeo.setDrawRange(0, 0);
        }
        if (splashInst.visible) {
          splashInst.visible = false;
        }
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    if (isSoftwareGl) {
      frameId = window.setTimeout(tick, 16);
    } else {
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      controls.dispose();
      bikeRigRef.current?.dispose();
      cityWorld.dispose();
      cityTextures.dispose();
      skyDome.geometry.dispose();
      (skyDome.material as THREE.Material).dispose();
      smokeGeo.dispose();
      smokeMat.dispose();
      rainGeo.dispose();
      rainMat.dispose();
      splashGeo.dispose();
      splashMat.dispose();
      pbrTextures.dispose();
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [miniMapRef, telemetryRef, zoomCommandRef]);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#09090B]">
      <div ref={mountRef} className="h-full w-full" aria-label={`3D open-world view of ${bike.name}`} />

      {isLoadingModel && !contextLost && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
          <div className="rounded-xl border border-zinc-800 bg-zinc-950/90 px-4 py-2 text-xs font-semibold text-zinc-200 shadow-lg">
            Loading 3D Model...
          </div>
        </div>
      )}

      {loadError && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#09090B]/95 p-6 text-center">
          <img
            src={bike.imageUrl}
            alt={bike.name}
            referrerPolicy="no-referrer"
            className="mb-4 max-h-56 rounded-2xl object-cover shadow-2xl"
          />
          <p className="font-display text-lg font-bold text-white">{bike.name}</p>
          <p className="mt-1 text-xs text-red-400">{loadError}</p>
        </div>
      )}

      {contextLost && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#09090B]/95 p-6 text-center">
          <img
            src={bike.imageUrl}
            alt={bike.name}
            referrerPolicy="no-referrer"
            className="mb-4 max-h-64 rounded-2xl object-cover shadow-2xl"
          />
          <p className="font-display text-lg font-bold text-zinc-100">{bike.name}</p>
          <p className="mt-1 text-sm text-zinc-400">3D viewport paused while graphics context recovers.</p>
        </div>
      )}
    </div>
  );
};

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  CloudFog,
  CloudRain,
  Compass,
  Grid2x2,
  Lightbulb,
  Maximize2,
  Minimize2,
  Moon,
  Pause,
  Play,
  Settings,
  Store,
  Sun,
  Sunrise,
  Sunset,
  Timer,
  Trophy,
  Volume2,
  VolumeX,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { BikeSoundEngine } from './audio/BikeSoundEngine';
import {
  BikeViewport3D,
  type CameraPreset,
  type GraphicsQuality,
  type TelemetrySnapshot,
} from './components/BikeViewport3D';
import { CityMiniMap, type MiniMapSnapshot } from './components/CityMiniMap';
import { ControlDeck } from './components/ControlDeck';
import { GarageDrawer } from './components/GarageDrawer';
import { LocationsDrawer } from './components/LocationsDrawer';
import { MissionsDrawer } from './components/MissionsDrawer';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import { RefuelOverlay, TANK_CAPACITY_LITERS } from './components/RefuelOverlay';
import { SettingsDrawer } from './components/SettingsDrawer';
import { TachometerHUD } from './components/TachometerHUD';
import {
  BIKES,
  DEFAULT_BIKE_CUSTOMIZATION,
  formatInr,
  type BikeCustomization,
  type BikeModelSpec,
} from './data/bikes';
import {
  ACHIEVEMENTS,
  FAST_TRAVEL_LOCATIONS,
  MISSIONS,
  type FastTravelLocation,
} from './data/missions';
import type {
  FuelBayMatch,
  InteractivePlaceMatch,
  TimeOfDay,
  WeatherMode,
} from './three/IndianCityBuilder';

const CAMERA_ORDER: CameraPreset[] = ['chase', 'hero', 'exhaust', 'side', 'front', 'cockpit'];
const CAMERA_LABELS: Record<CameraPreset, string> = {
  chase: '3rd Person',
  hero: '3/4 View',
  exhaust: 'Exhaust',
  side: 'Side',
  front: 'Front',
  cockpit: 'Cockpit',
};

const TIME_ORDER: TimeOfDay[] = ['sunrise', 'day', 'sunset', 'night'];
const TIME_LABELS: Record<TimeOfDay, string> = {
  sunrise: 'Sunrise',
  day: 'Day',
  sunset: 'Sunset',
  night: 'Night',
};

const WEATHER_ORDER: WeatherMode[] = ['clear', 'rain', 'fog'];
const WEATHER_LABELS: Record<WeatherMode, string> = {
  clear: 'Clear',
  rain: 'Rain',
  fog: 'Fog',
};

const SHORT_TAB_NAMES: Record<string, string> = {
  'hayabusa-1300': 'Hayabusa',
  'ninja-h2r': 'Ninja H2R',
  'bullet-350': 'Bullet 350',
  'duke-390': 'Duke 390',
  'yamaha-r1': 'Yamaha R1',
  'splendor-plus': 'Splendor+',
};

const DISCOVERABLE_ZONES = new Set([
  'Bharat Superbike Showroom',
  'Bharat Fuel City',
  'Bharat Fuel East',
  'Express Flyover',
  'Bharat Junction Station',
  'Railway Crossing',
  'Shivalik Tunnel',
  'Aravalli West Tunnel',
  'Village Countryside',
  'Highway Dhaba & Market',
  'Grand Bharat Mall',
  'Central City Park',
  'Yamuna Link Bridge',
]);

const DEFAULT_OWNED_BIKE_IDS = BIKES.filter((b) => b.starterUnlocked).map((b) => b.id);
const DEFAULT_CREDITS_INR = 250000;

const SAVE_STORAGE_KEY_V2 = 'ibs_save_v2';
const LEGACY_SAVE_STORAGE_KEY_V1 = 'ibs_save_v1';

interface SavedProgress {
  bikeId?: string;
  graphicsQuality?: GraphicsQuality;
  weather?: WeatherMode;
  timeOfDay?: TimeOfDay;
  autoDayNight?: boolean;
  showPassenger?: boolean;
  ridingMode?: 'normal' | 'sport';
  autoFollowCamera?: boolean;
  cameraDistance?: number;
  cameraHeight?: number;
  headlightsOn?: boolean;
  isMuted?: boolean;
  fuelPct?: number;
  odometerKm?: number;
  worldPos?: { x: number; z: number; heading: number };
  creditsInr?: number;
  ownedBikeIds?: string[];
  bikeCustomizations?: Record<string, BikeCustomization>;
  completedMissionIds?: string[];
  unlockedAchievementIds?: string[];
  discoveredLandmarks?: string[];
  missionProgress?: Record<string, number>;
}

function loadSavedProgress(): SavedProgress {
  try {
    const rawV2 = localStorage.getItem(SAVE_STORAGE_KEY_V2);
    if (rawV2) {
      return JSON.parse(rawV2) as SavedProgress;
    }
    const rawV1 = localStorage.getItem(LEGACY_SAVE_STORAGE_KEY_V1);
    if (rawV1) {
      return JSON.parse(rawV1) as SavedProgress;
    }
    const legacyQuality = localStorage.getItem('ibs_graphics_quality');
    if (
      legacyQuality === 'ultra' ||
      legacyQuality === 'high' ||
      legacyQuality === 'medium' ||
      legacyQuality === 'low'
    ) {
      return { graphicsQuality: legacyQuality };
    }
  } catch {
    // Ignore storage parse error
  }
  return {};
}

function triggerHaptic(pattern: number | number[]) {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(pattern);
    } catch {
      // Ignore if vibration is blocked
    }
  }
}

async function lockLandscapeOrientation() {
  try {
    const orientation = screen.orientation as ScreenOrientation & {
      lock?: (orientation: 'landscape') => Promise<void>;
    };
    if (orientation && typeof orientation.lock === 'function') {
      await orientation.lock('landscape');
    }
  } catch {
    // Orientation lock is only allowed in fullscreen or installed PWA on supported devices
  }
}

interface ToastBanner {
  id: number;
  title: string;
  subtitle: string;
}

export default function App() {
  const initialSaveRef = useRef<SavedProgress | null>(null);
  if (initialSaveRef.current === null) {
    initialSaveRef.current = loadSavedProgress();
  }
  const initialSave = initialSaveRef.current;

  const [ownedBikeIds, setOwnedBikeIds] = useState<string[]>(() => {
    const saved = Array.isArray(initialSave.ownedBikeIds) ? initialSave.ownedBikeIds : [];
    const merged = new Set([...DEFAULT_OWNED_BIKE_IDS, ...saved]);
    return Array.from(merged);
  });

  const [creditsInr, setCreditsInr] = useState<number>(() =>
    typeof initialSave.creditsInr === 'number' && initialSave.creditsInr >= 0
      ? Math.round(initialSave.creditsInr)
      : DEFAULT_CREDITS_INR,
  );

  const [bikeCustomizations, setBikeCustomizations] = useState<Record<string, BikeCustomization>>(
    () =>
      initialSave.bikeCustomizations && typeof initialSave.bikeCustomizations === 'object'
        ? initialSave.bikeCustomizations
        : {},
  );

  const [completedMissionIds, setCompletedMissionIds] = useState<string[]>(() =>
    Array.isArray(initialSave.completedMissionIds) ? initialSave.completedMissionIds : [],
  );
  const [unlockedAchievementIds, setUnlockedAchievementIds] = useState<string[]>(() =>
    Array.isArray(initialSave.unlockedAchievementIds) ? initialSave.unlockedAchievementIds : [],
  );
  const [discoveredLandmarks, setDiscoveredLandmarks] = useState<string[]>(() =>
    Array.isArray(initialSave.discoveredLandmarks) ? initialSave.discoveredLandmarks : [],
  );
  const [missionProgress, setMissionProgress] = useState<Record<string, number>>(() =>
    initialSave.missionProgress && typeof initialSave.missionProgress === 'object'
      ? initialSave.missionProgress
      : {},
  );

  const [selectedBike, setSelectedBike] = useState<BikeModelSpec>(
    () => BIKES.find((b) => b.id === initialSave.bikeId) ?? BIKES[0],
  );
  const [testRideState, setTestRideState] = useState<{
    bike: BikeModelSpec;
    returnBikeId: string;
    secondsLeft: number;
  } | null>(null);

  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('chase');
  const [cameraTrigger, setCameraTrigger] = useState(0);
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>(
    () =>
      initialSave.timeOfDay && TIME_ORDER.includes(initialSave.timeOfDay)
        ? initialSave.timeOfDay
        : 'day',
  );
  const [weather, setWeather] = useState<WeatherMode>(
    () =>
      initialSave.weather && WEATHER_ORDER.includes(initialSave.weather)
        ? initialSave.weather
        : 'clear',
  );
  const [graphicsQuality, setGraphicsQuality] = useState<GraphicsQuality>(() => {
    const q = initialSave.graphicsQuality;
    return q === 'ultra' || q === 'high' || q === 'medium' || q === 'low' ? q : 'high';
  });
  const [autoDayNight, setAutoDayNight] = useState(() => Boolean(initialSave.autoDayNight));
  const [showPassenger, setShowPassenger] = useState(() =>
    initialSave.showPassenger !== undefined ? initialSave.showPassenger : true,
  );
  const [autoFollowCamera, setAutoFollowCamera] = useState(() =>
    initialSave.autoFollowCamera !== undefined ? initialSave.autoFollowCamera : true,
  );
  const [cameraDistance, setCameraDistance] = useState(() =>
    typeof initialSave.cameraDistance === 'number' ? initialSave.cameraDistance : 4.8,
  );
  const [cameraHeight, setCameraHeight] = useState(() =>
    typeof initialSave.cameraHeight === 'number' ? initialSave.cameraHeight : 1.85,
  );
  const [headlightsOn, setHeadlightsOn] = useState(() =>
    initialSave.headlightsOn !== undefined ? initialSave.headlightsOn : true,
  );

  const [isGarageOpen, setIsGarageOpen] = useState(false);
  const [garageInitialTab, setGarageInitialTab] = useState<'showroom' | 'custom'>('showroom');
  const [isMissionsOpen, setIsMissionsOpen] = useState(false);
  const [isLocationsOpen, setIsLocationsOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [isMuted, setIsMuted] = useState(() => Boolean(initialSave.isMuted));
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [rewardToast, setRewardToast] = useState<ToastBanner | null>(null);
  const [teleportTarget, setTeleportTarget] = useState<{
    x: number;
    z: number;
    heading: number;
    seq: number;
  } | null>(null);

  const initialFuel =
    typeof initialSave.fuelPct === 'number'
      ? Math.max(5, Math.min(100, initialSave.fuelPct))
      : 88;
  const initialOdo =
    typeof initialSave.odometerKm === 'number' && initialSave.odometerKm >= 0
      ? initialSave.odometerKm
      : 0;
  const initialMode: 'normal' | 'sport' =
    initialSave.ridingMode === 'sport' ? 'sport' : 'normal';
  const initialWorldPos =
    initialSave.worldPos &&
    typeof initialSave.worldPos.x === 'number' &&
    typeof initialSave.worldPos.z === 'number' &&
    typeof initialSave.worldPos.heading === 'number'
      ? initialSave.worldPos
      : { x: -24, z: -5.2, heading: 0 };

  const [hudState, setHudState] = useState<{
    engineState: 'off' | 'cranking' | 'running';
    rpm: number;
    speedKmh: number;
    odometerKm: number;
    gear: number;
    ridingMode: 'normal' | 'sport';
    fuelPct: number;
    isRefueling: boolean;
    refuelTargetPct: number;
    nearestFuelBay: FuelBayMatch | null;
    nearestInteractivePlace: InteractivePlaceMatch | null;
    isThrottle: boolean;
    isBraking: boolean;
    isSteerLeft: boolean;
    isSteerRight: boolean;
    bikeDamage: number;
  }>({
    engineState: 'off',
    rpm: 0,
    speedKmh: 0,
    odometerKm: initialOdo,
    gear: 0,
    ridingMode: initialMode,
    fuelPct: initialFuel,
    isRefueling: false,
    refuelTargetPct: initialFuel,
    nearestFuelBay: null,
    nearestInteractivePlace: null,
    isThrottle: false,
    isBraking: false,
    isSteerLeft: false,
    isSteerRight: false,
    bikeDamage: 0,
  });

  const [miniMapSnapshot, setMiniMapSnapshot] = useState<MiniMapSnapshot>({
    x: initialWorldPos.x,
    z: initialWorldPos.z,
    heading: initialWorldPos.heading,
    zoneName: 'Main Expressway',
    traffic: [],
  });

  const activeCustom: BikeCustomization = useMemo(
    () => bikeCustomizations[selectedBike.id] ?? DEFAULT_BIKE_CUSTOMIZATION,
    [bikeCustomizations, selectedBike.id],
  );

  const ownedBikes = useMemo(
    () => BIKES.filter((b) => ownedBikeIds.includes(b.id)),
    [ownedBikeIds],
  );

  const soundEngineRef = useRef<BikeSoundEngine | null>(null);
  if (!soundEngineRef.current) {
    soundEngineRef.current = new BikeSoundEngine();
  }

  const telemetryRef = useRef<TelemetrySnapshot>({
    engineState: 'off',
    rpm: 0,
    speedKmh: 0,
    odometerKm: initialOdo,
    ridingMode: initialMode,
    fuelPct: initialFuel,
    isRefueling: false,
    nearestFuelBay: null,
    nearestInteractivePlace: null,
    nearestTrafficDist: 999,
    trainDist: 999,
    currentAltitudeY: 0,
    isThrottle: false,
    isBraking: false,
    isSteerLeft: false,
    isSteerRight: false,
    backfireFlash: 0,
    bikeDamage: 0,
    lastHornMs: 0,
  });

  const miniMapRef = useRef<MiniMapSnapshot>({
    x: initialWorldPos.x,
    z: initialWorldPos.z,
    heading: initialWorldPos.heading,
    zoneName: 'Main Expressway',
    traffic: [],
  });

  const worldPosRef = useRef(initialWorldPos);
  const zoomCommandRef = useRef(0);
  const bikeRef = useRef<BikeModelSpec>(selectedBike);
  const activeCustomRef = useRef<BikeCustomization>(activeCustom);
  const crankTimeoutRef = useRef<number | null>(null);
  const prevThrottleRef = useRef(false);
  const gearRef = useRef(0);
  const refuelTargetPctRef = useRef(initialFuel);
  const lastRefuelTickRef = useRef(0);
  const isPausedRef = useRef(isPaused);
  const isPageHiddenRef = useRef(
    typeof document !== 'undefined' ? document.visibilityState === 'hidden' : false,
  );
  const weatherRef = useRef(weather);
  const timeOfDayRef = useRef(timeOfDay);
  const headlightsOnRef = useRef(headlightsOn);
  const testRideRef = useRef(testRideState);
  const toastTimerRef = useRef<number | null>(null);
  const placeCooldownsRef = useRef<Record<string, number>>({});

  // Progress refs for synchronous step updates without re-creating the RAF loop
  const creditsRef = useRef(creditsInr);
  const ownedBikeIdsRef = useRef(ownedBikeIds);
  const completedMissionsRef = useRef(new Set(completedMissionIds));
  const unlockedAchievementsRef = useRef(new Set(unlockedAchievementIds));
  const discoveredLandmarksRef = useRef(new Set(discoveredLandmarks));
  const missionProgressRef = useRef<Record<string, number>>({ ...missionProgress });
  const prevOdoProgressRef = useRef(initialOdo);

  useEffect(() => {
    weatherRef.current = weather;
  }, [weather]);
  useEffect(() => {
    timeOfDayRef.current = timeOfDay;
  }, [timeOfDay]);
  useEffect(() => {
    headlightsOnRef.current = headlightsOn;
  }, [headlightsOn]);
  useEffect(() => {
    testRideRef.current = testRideState;
  }, [testRideState]);
  useEffect(() => {
    creditsRef.current = creditsInr;
  }, [creditsInr]);
  useEffect(() => {
    ownedBikeIdsRef.current = ownedBikeIds;
  }, [ownedBikeIds]);
  useEffect(() => {
    activeCustomRef.current = activeCustom;
  }, [activeCustom]);

  const showToast = useCallback((title: string, subtitle: string) => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    setRewardToast({ id: Date.now(), title, subtitle });
    toastTimerRef.current = window.setTimeout(() => {
      setRewardToast(null);
      toastTimerRef.current = null;
    }, 3600);
  }, []);

  // Mirror settings in ref for synchronous persistence on unload/timer
  const settingsRef = useRef({
    bikeId: testRideState ? testRideState.returnBikeId : selectedBike.id,
    graphicsQuality,
    weather,
    timeOfDay,
    autoDayNight,
    showPassenger,
    autoFollowCamera,
    cameraDistance,
    cameraHeight,
    headlightsOn,
    isMuted,
    bikeCustomizations,
  });

  useEffect(() => {
    settingsRef.current = {
      bikeId: testRideState ? testRideState.returnBikeId : selectedBike.id,
      graphicsQuality,
      weather,
      timeOfDay,
      autoDayNight,
      showPassenger,
      autoFollowCamera,
      cameraDistance,
      cameraHeight,
      headlightsOn,
      isMuted,
      bikeCustomizations,
    };
  }, [
    autoDayNight,
    autoFollowCamera,
    bikeCustomizations,
    cameraDistance,
    cameraHeight,
    graphicsQuality,
    headlightsOn,
    isMuted,
    selectedBike.id,
    showPassenger,
    testRideState,
    timeOfDay,
    weather,
  ]);

  const persistProgress = useCallback(() => {
    try {
      const snap = telemetryRef.current;
      const payload: SavedProgress = {
        ...settingsRef.current,
        ridingMode: snap.ridingMode,
        fuelPct: Number(snap.fuelPct.toFixed(2)),
        odometerKm: Number(snap.odometerKm.toFixed(3)),
        worldPos: worldPosRef.current,
        creditsInr: creditsRef.current,
        ownedBikeIds: ownedBikeIdsRef.current,
        completedMissionIds: Array.from(completedMissionsRef.current),
        unlockedAchievementIds: Array.from(unlockedAchievementsRef.current),
        discoveredLandmarks: Array.from(discoveredLandmarksRef.current),
        missionProgress: missionProgressRef.current,
      };
      localStorage.setItem(SAVE_STORAGE_KEY_V2, JSON.stringify(payload));
      localStorage.setItem('ibs_graphics_quality', settingsRef.current.graphicsQuality);
    } catch {
      // Ignore storage quota or private mode errors
    }
  }, []);

  const awardCredits = useCallback(
    (amount: number) => {
      if (amount <= 0) return;
      creditsRef.current += amount;
      setCreditsInr(creditsRef.current);
      persistProgress();
    },
    [persistProgress],
  );

  const completeMission = useCallback(
    (missionId: string) => {
      if (completedMissionsRef.current.has(missionId)) return;
      const spec = MISSIONS.find((m) => m.id === missionId);
      if (!spec) return;
      completedMissionsRef.current.add(missionId);
      setCompletedMissionIds(Array.from(completedMissionsRef.current));
      awardCredits(spec.rewardInr);
      triggerHaptic([20, 40, 20]);
      showToast(`Mission Complete: ${spec.title}`, `+${formatInr(spec.rewardInr)} Reward`);
    },
    [awardCredits, showToast],
  );

  const unlockAchievement = useCallback(
    (achId: string) => {
      if (unlockedAchievementsRef.current.has(achId)) return;
      const spec = ACHIEVEMENTS.find((a) => a.id === achId);
      if (!spec) return;
      unlockedAchievementsRef.current.add(achId);
      setUnlockedAchievementIds(Array.from(unlockedAchievementsRef.current));
      awardCredits(spec.rewardInr);
      triggerHaptic([25, 40, 25]);
      showToast(`Trophy Unlocked: ${spec.title}`, `+${formatInr(spec.rewardInr)} Bonus`);
    },
    [awardCredits, showToast],
  );

  // Persist immediately whenever user changes any simulator setting
  useEffect(() => {
    persistProgress();
  }, [
    autoDayNight,
    autoFollowCamera,
    bikeCustomizations,
    cameraDistance,
    cameraHeight,
    creditsInr,
    graphicsQuality,
    headlightsOn,
    isMuted,
    ownedBikeIds,
    persistProgress,
    selectedBike,
    showPassenger,
    timeOfDay,
    weather,
  ]);

  useEffect(() => {
    bikeRef.current = selectedBike;
  }, [selectedBike]);

  useEffect(() => {
    soundEngineRef.current?.setMuted(isMuted);
  }, [isMuted]);

  // Synchronize Audio & Simulation Pause/Background/Close Lifecycle
  const syncAudioActiveState = useCallback(() => {
    const shouldBeActive = !isPausedRef.current && !isPageHiddenRef.current;
    const snap = telemetryRef.current;

    if (!shouldBeActive) {
      if (crankTimeoutRef.current) {
        clearTimeout(crankTimeoutRef.current);
        crankTimeoutRef.current = null;
        if (snap.engineState === 'cranking') {
          snap.engineState = 'off';
        }
      }
      snap.isThrottle = false;
      snap.isBraking = false;
      snap.isSteerLeft = false;
      snap.isSteerRight = false;
      soundEngineRef.current?.setAppActive(false);
      persistProgress();
    } else {
      soundEngineRef.current?.setAppActive(true);
    }
  }, [persistProgress]);

  useEffect(() => {
    isPausedRef.current = isPaused;
    syncAudioActiveState();
  }, [isPaused, syncAudioActiveState]);

  useEffect(() => {
    const handleVisibilityChange = () => {
      isPageHiddenRef.current = document.visibilityState === 'hidden';
      syncAudioActiveState();
    };

    const handleImmediateClose = () => {
      isPageHiddenRef.current = true;
      if (crankTimeoutRef.current) {
        clearTimeout(crankTimeoutRef.current);
        crankTimeoutRef.current = null;
      }
      telemetryRef.current.isThrottle = false;
      persistProgress();
      soundEngineRef.current?.stopAllImmediately();
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pagehide', handleImmediateClose);
    window.addEventListener('beforeunload', handleImmediateClose);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pagehide', handleImmediateClose);
      window.removeEventListener('beforeunload', handleImmediateClose);
    };
  }, [persistProgress, syncAudioActiveState]);

  useEffect(() => {
    const onFsChange = () => {
      const active = Boolean(document.fullscreenElement);
      setIsFullscreen(active);
      if (active) {
        void lockLandscapeOrientation();
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    void lockLandscapeOrientation();
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
    };
  }, []);

  const toggleLandscapeFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen?.();
        await lockLandscapeOrientation();
      } else {
        await document.exitFullscreen?.();
      }
    } catch {
      await lockLandscapeOrientation();
    }
  }, []);

  // Test Ride 90s Countdown Timer
  useEffect(() => {
    if (!testRideState || isPaused) return;
    const timer = window.setInterval(() => {
      setTestRideState((prev) => {
        if (!prev) return null;
        if (prev.secondsLeft <= 1) {
          const fallback = BIKES.find((b) => b.id === prev.returnBikeId) ?? BIKES[0];
          setSelectedBike(fallback);
          if (
            telemetryRef.current.engineState === 'running' &&
            !isPausedRef.current &&
            !isPageHiddenRef.current
          ) {
            soundEngineRef.current?.startEngineLoop(fallback, 'stock');
          }
          showToast('Test Ride Ended', `Returned to ${fallback.name}. Buy anytime in Showroom!`);
          return null;
        }
        return { ...prev, secondsLeft: prev.secondsLeft - 1 };
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [isPaused, showToast, testRideState]);

  // Physics + Audio Synchronization Loop
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let lastHudSync = 0;
    let lastMissionSync = 0;

    const step = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const bike = bikeRef.current;
      const custom = activeCustomRef.current;
      const { acoustics } = bike;
      const snap = telemetryRef.current;

      const simActive = !isPausedRef.current && !isPageHiddenRef.current;

      if (simActive) {
        if (snap.backfireFlash > 0) {
          snap.backfireFlash = Math.max(0, snap.backfireFlash - dt * 5.5);
        }

        // Active Petrol Pump Refuelling Progression
        if (snap.isRefueling) {
          if (
            snap.speedKmh > 6 ||
            !snap.nearestFuelBay ||
            snap.nearestFuelBay.distance > 6.0
          ) {
            snap.isRefueling = false;
            soundEngineRef.current?.stopRefuelSound(false);
          } else {
            const fillPctPerSec = (2.8 / TANK_CAPACITY_LITERS) * 100;
            snap.fuelPct = Math.min(refuelTargetPctRef.current, snap.fuelPct + fillPctPerSec * dt);
            if (now - lastRefuelTickRef.current > 260) {
              lastRefuelTickRef.current = now;
              soundEngineRef.current?.playRefuelTick();
            }
            if (snap.fuelPct >= refuelTargetPctRef.current - 0.05) {
              snap.fuelPct = Math.min(100, refuelTargetPctRef.current);
              snap.isRefueling = false;
              soundEngineRef.current?.stopRefuelSound(true);
              missionProgressRef.current.m_refuel_pitstop = 1;
              completeMission('m_refuel_pitstop');
              persistProgress();
              triggerHaptic(30);
            }
          }
        }

        const stageSpeedBonus = [1, 1.07, 1.14, 1.22][custom.engineStage];
        const exhaustBonus =
          custom.exhaustStyle === 'carbon' || custom.exhaustStyle === 'titanium' ? 1.03 : 1;
        const brakeMult = [1, 1.2, 1.4][custom.brakeStage];

        if (snap.engineState === 'cranking') {
          snap.rpm = 380 + Math.sin(now * 0.03) * 75;
          snap.speedKmh = Math.max(0, snap.speedKmh - 45 * dt);
          gearRef.current = 0;
        } else if (snap.engineState === 'running') {
          const isSport = snap.ridingMode === 'sport';
          const effectiveTopSpeed = Math.round(
            (isSport ? bike.topSpeedKmh : bike.topSpeedKmh * 0.72) * stageSpeedBonus * exhaustBonus,
          );
          const modeAccelMult = isSport ? 1.28 : 0.72;

          // Long-lasting realistic fuel consumption: ZERO burn while parked, gentle burn while riding
          const isActivelyRiding = snap.isThrottle || snap.speedKmh > 1.0;
          if (isActivelyRiding) {
            const burnPctPerSec = snap.isThrottle ? (isSport ? 0.068 : 0.036) : 0.012;
            snap.fuelPct = Math.max(0, snap.fuelPct - burnPctPerSec * dt);
          }

          if (snap.fuelPct <= 0) {
            snap.fuelPct = 0;
            snap.engineState = 'off';
            snap.isThrottle = false;
            soundEngineRef.current?.playFuelEmptySputter();
            soundEngineRef.current?.playEngineStop();
            persistProgress();
            triggerHaptic([35, 35, 35]);
          }

          if (snap.engineState === 'running') {
            const GEAR_CAPS = [0, 0.22, 0.4, 0.58, 0.75, 0.9, 1.0];
            const prevGear = gearRef.current;

            const resolveGearForSpeed = (kmh: number): number => {
              if (kmh < 4) return 0;
              const ratio = kmh / effectiveTopSpeed;
              for (let g = 1; g <= 6; g++) {
                if (ratio <= GEAR_CAPS[g] + 0.002) return g;
              }
              return 6;
            };

            if (snap.isThrottle && !snap.isBraking) {
              const speedRatio = Math.min(1, snap.speedKmh / effectiveTopSpeed);
              const launchAccel =
                (13.5 + Math.sqrt(bike.powerHp * stageSpeedBonus) * 2.15) * modeAccelMult;
              const dragScale = Math.max(0.14, 1 - Math.pow(speedRatio, 1.28) * 0.84);
              snap.speedKmh = Math.min(
                effectiveTopSpeed,
                snap.speedKmh + launchAccel * dragScale * dt,
              );

              const nextGear = Math.max(1, resolveGearForSpeed(snap.speedKmh));
              if (prevGear >= 1 && nextGear > prevGear) {
                soundEngineRef.current?.playGearShift(true);
                snap.rpm =
                  acoustics.idleRpm +
                  (acoustics.redlineRpm - acoustics.idleRpm) * (isSport ? 0.68 : 0.58);
                if (bike.bodyStyle !== 'classic' && isSport) {
                  snap.backfireFlash = Math.max(snap.backfireFlash, 0.48);
                }
              }
              gearRef.current = nextGear;

              const gearMin = GEAR_CAPS[nextGear - 1] * effectiveTopSpeed;
              const gearMax = GEAR_CAPS[nextGear] * effectiveTopSpeed;
              const gearSpan = Math.max(8, gearMax - gearMin);
              const inGearNorm = Math.max(0, Math.min(1, (snap.speedKmh - gearMin) / gearSpan));
              const clutchFloor = nextGear === 1 ? 0.34 : 0.48;
              const targetRpm =
                acoustics.idleRpm +
                (acoustics.redlineRpm - acoustics.idleRpm) *
                  (clutchFloor + (1 - clutchFloor) * inGearNorm);

              snap.rpm += (targetRpm - snap.rpm) * Math.min(1, dt * (isSport ? 9.5 : 7.0));
              if (speedRatio > 0.992) {
                snap.rpm = acoustics.redlineRpm + Math.sin(now * 0.075) * 280;
              }
            } else if (snap.isBraking) {
              const brakeDecel = (72 + bike.topSpeedKmh * 0.28) * brakeMult;
              snap.speedKmh = Math.max(0, snap.speedKmh - brakeDecel * dt);
              const nextGear = resolveGearForSpeed(snap.speedKmh);
              if (nextGear < prevGear && snap.speedKmh > 20) {
                soundEngineRef.current?.playGearShift(false);
              }
              gearRef.current = nextGear;
              const speedRpmFloor =
                acoustics.idleRpm +
                (snap.speedKmh / effectiveTopSpeed) *
                  (acoustics.redlineRpm - acoustics.idleRpm) *
                  0.42;
              snap.rpm = Math.max(
                speedRpmFloor,
                snap.rpm - acoustics.brakeDropRate * 0.72 * dt,
              );
              if (snap.speedKmh < 1) {
                snap.rpm += (acoustics.idleRpm - snap.rpm) * Math.min(1, dt * 10);
              }
            } else {
              const coastDecel = 5.5 + snap.speedKmh * 0.12;
              snap.speedKmh = Math.max(0, snap.speedKmh - coastDecel * dt);
              const nextGear = resolveGearForSpeed(snap.speedKmh);
              if (nextGear < prevGear && snap.speedKmh > 26) {
                soundEngineRef.current?.playGearShift(false);
              }
              gearRef.current = nextGear;

              const idleJitter = Math.sin(now * 0.015) * (acoustics.cylinders === 1 ? 38 : 18);
              const speedLinkedIdle =
                acoustics.idleRpm +
                idleJitter +
                (snap.speedKmh / effectiveTopSpeed) *
                  (acoustics.redlineRpm - acoustics.idleRpm) *
                  0.38;
              if (snap.rpm > speedLinkedIdle + 40) {
                snap.rpm = Math.max(
                  speedLinkedIdle,
                  snap.rpm - acoustics.revDownRate * 0.75 * dt,
                );
              } else {
                snap.rpm += (speedLinkedIdle - snap.rpm) * Math.min(1, dt * 6);
              }
            }

            if (prevThrottleRef.current && !snap.isThrottle) {
              const rpmRatio = snap.rpm / acoustics.redlineRpm;
              if (rpmRatio > 0.55) {
                snap.backfireFlash = 1.0;
                soundEngineRef.current?.triggerBackfire(Math.min(1, rpmRatio));
                triggerHaptic(18);
                if (acoustics.hasSupercharger) {
                  soundEngineRef.current?.playSuperchargerChirp();
                }
              }
            }
            prevThrottleRef.current = snap.isThrottle;

            soundEngineRef.current?.updateEngineState(
              bike,
              snap.rpm,
              snap.isThrottle,
              snap.isBraking,
              snap.speedKmh,
              snap.ridingMode,
            );
          }
        } else {
          snap.rpm = Math.max(0, snap.rpm - 4800 * dt);
          if (snap.isBraking) {
            snap.speedKmh = Math.max(0, snap.speedKmh - 105 * brakeMult * dt);
          } else {
            snap.speedKmh = Math.max(0, snap.speedKmh - 16 * dt);
          }
          gearRef.current = 0;
          prevThrottleRef.current = false;
        }

        // Update Ambient Wind, Rain, Nearby Traffic & Train Horn Audio
        soundEngineRef.current?.updateEnvironmentAudio(
          snap.speedKmh,
          weatherRef.current === 'rain',
          snap.nearestTrafficDist,
          snap.trainDist,
        );

        // Live Mission & Achievement Checks
        const deltaKm = Math.max(0, snap.odometerKm - prevOdoProgressRef.current);
        prevOdoProgressRef.current = snap.odometerKm;
        const mp = missionProgressRef.current;
        let progressDirty = false;

        if (snap.speedKmh > (mp.m_speed_180 ?? 0)) {
          mp.m_speed_180 = snap.speedKmh;
          progressDirty = true;
          if (snap.speedKmh >= 180) completeMission('m_speed_180');
        }
        if (snap.speedKmh > (mp.m_300_club ?? 0)) {
          mp.m_300_club = snap.speedKmh;
          progressDirty = true;
          if (snap.speedKmh >= 285) completeMission('m_300_club');
        }
        if (deltaKm > 0) {
          if (timeOfDayRef.current === 'night' && headlightsOnRef.current) {
            mp.m_night_rider = (mp.m_night_rider ?? 0) + deltaKm;
            progressDirty = true;
            if (mp.m_night_rider >= 1.5) completeMission('m_night_rider');
          }
          if (weatherRef.current === 'rain' && snap.fuelPct > 0.1) {
            mp.m_monsoon_master = (mp.m_monsoon_master ?? 0) + deltaKm;
            progressDirty = true;
            if (mp.m_monsoon_master >= 1.0) completeMission('m_monsoon_master');
          }
        }
        if (snap.odometerKm >= 10) {
          unlockAchievement('a_odo_10km');
        }

        const zone = miniMapRef.current.zoneName;
        if (DISCOVERABLE_ZONES.has(zone) && !discoveredLandmarksRef.current.has(zone)) {
          discoveredLandmarksRef.current.add(zone);
          setDiscoveredLandmarks(Array.from(discoveredLandmarksRef.current));
          if (discoveredLandmarksRef.current.size >= 5) {
            unlockAchievement('a_explorer_5');
          }
        }

        if (zone === 'Express Flyover' && snap.currentAltitudeY > 3.5) {
          mp.m_flyover_run = 1;
          completeMission('m_flyover_run');
        }
        if (zone === 'Bharat Junction Station' || zone === 'Railway Crossing') {
          mp.m_railway_junction = 1;
          completeMission('m_railway_junction');
        }
        if (zone === 'Shivalik Tunnel' || zone === 'Aravalli West Tunnel') {
          mp.m_tunnel_blast = 1;
          completeMission('m_tunnel_blast');
        }
        if (zone === 'Village Countryside') {
          mp.m_village_courier = 1;
          completeMission('m_village_courier');
        }
        if (zone === 'Bharat Superbike Showroom') {
          mp.m_showroom_vip = 1;
          completeMission('m_showroom_vip');
        }

        if (progressDirty && now - lastMissionSync > 450) {
          lastMissionSync = now;
          setMissionProgress({ ...mp });
        }
      }

      if (now - lastHudSync > 42) {
        lastHudSync = now;
        setHudState({
          engineState: snap.engineState,
          rpm: snap.rpm,
          speedKmh: snap.speedKmh,
          odometerKm: snap.odometerKm,
          gear: gearRef.current,
          ridingMode: snap.ridingMode,
          fuelPct: snap.fuelPct,
          isRefueling: snap.isRefueling,
          refuelTargetPct: refuelTargetPctRef.current,
          nearestFuelBay: snap.nearestFuelBay,
          nearestInteractivePlace: snap.nearestInteractivePlace,
          isThrottle: snap.isThrottle,
          isBraking: snap.isBraking,
          isSteerLeft: snap.isSteerLeft,
          isSteerRight: snap.isSteerRight,
          bikeDamage: snap.bikeDamage,
        });
        const mm = miniMapRef.current;
        setMiniMapSnapshot({
          x: mm.x,
          z: mm.z,
          heading: mm.heading,
          zoneName: mm.zoneName,
          traffic: mm.traffic.slice(),
        });
      }

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [completeMission, persistProgress, unlockAchievement]);

  useEffect(() => {
    return () => {
      if (crankTimeoutRef.current) {
        clearTimeout(crankTimeoutRef.current);
      }
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
      persistProgress();
      soundEngineRef.current?.dispose();
    };
  }, [persistProgress]);

  const handleWorldPosSave = useCallback(
    (pos: { x: number; z: number; heading: number }) => {
      worldPosRef.current = pos;
      persistProgress();
    },
    [persistProgress],
  );

  const handleStartEngine = useCallback(() => {
    if (isPausedRef.current || isPageHiddenRef.current) return;
    const snap = telemetryRef.current;
    if (snap.engineState !== 'off') return;
    if (snap.fuelPct <= 0.1) {
      soundEngineRef.current?.playFuelEmptySputter();
      triggerHaptic([30, 35, 30]);
      return;
    }

    void lockLandscapeOrientation();

    const bike = bikeRef.current;
    snap.engineState = 'cranking';
    triggerHaptic([25, 45, 25]);
    soundEngineRef.current?.setAppActive(true);
    soundEngineRef.current?.playStarterSequence(bike);

    setHudState((prev) => ({ ...prev, engineState: 'cranking' }));

    if (crankTimeoutRef.current) {
      clearTimeout(crankTimeoutRef.current);
    }

    crankTimeoutRef.current = window.setTimeout(() => {
      crankTimeoutRef.current = null;
      if (isPausedRef.current || isPageHiddenRef.current) {
        snap.engineState = 'off';
        return;
      }
      const currentBike = bikeRef.current;
      snap.engineState = 'running';
      snap.rpm = currentBike.acoustics.idleRpm + 1650;
      soundEngineRef.current?.startEngineLoop(currentBike, activeCustomRef.current.exhaustStyle);
      unlockAchievement('a_first_ignition');
      triggerHaptic(35);
    }, 680);
  }, [unlockAchievement]);

  const handleStopEngine = useCallback(() => {
    if (crankTimeoutRef.current) {
      clearTimeout(crankTimeoutRef.current);
      crankTimeoutRef.current = null;
    }
    const snap = telemetryRef.current;
    snap.engineState = 'off';
    snap.isThrottle = false;
    soundEngineRef.current?.playEngineStop();
    triggerHaptic(20);
    setHudState((prev) => ({
      ...prev,
      engineState: 'off',
      isThrottle: false,
    }));
  }, []);

  const handleThrottleChange = useCallback((active: boolean) => {
    if (isPausedRef.current) return;
    const snap = telemetryRef.current;
    snap.isThrottle = active;
    if (active && snap.engineState === 'running') {
      triggerHaptic(12);
    }
    setHudState((prev) => ({ ...prev, isThrottle: active }));
  }, []);

  const handleBrakeChange = useCallback((active: boolean) => {
    if (isPausedRef.current) return;
    const snap = telemetryRef.current;
    if (active && !snap.isBraking) {
      soundEngineRef.current?.playBrakeClamp();
      triggerHaptic(18);
    }
    snap.isBraking = active;
    setHudState((prev) => ({ ...prev, isBraking: active }));
  }, []);

  const handleSteerLeftChange = useCallback((active: boolean) => {
    if (isPausedRef.current) return;
    telemetryRef.current.isSteerLeft = active;
    setHudState((prev) => ({ ...prev, isSteerLeft: active }));
  }, []);

  const handleSteerRightChange = useCallback((active: boolean) => {
    if (isPausedRef.current) return;
    telemetryRef.current.isSteerRight = active;
    setHudState((prev) => ({ ...prev, isSteerRight: active }));
  }, []);

  const handleHorn = useCallback(() => {
    if (isPausedRef.current) return;
    telemetryRef.current.lastHornMs = performance.now();
    soundEngineRef.current?.playHorn(bikeRef.current.category === 'cruiser');
    triggerHaptic(25);
  }, []);

  const handleRepairBike = useCallback(() => {
    telemetryRef.current.bikeDamage = 0;
    setHudState((prev) => ({ ...prev, bikeDamage: 0 }));
    triggerHaptic([15, 25]);
    showToast('Bike Repaired', 'Scratches and dents cleared. Ready to ride!');
  }, [showToast]);

  const handleSelectBike = useCallback((nextBike: BikeModelSpec) => {
    setTestRideState(null);
    setSelectedBike(nextBike);
    const snap = telemetryRef.current;
    snap.isThrottle = false;
    snap.isBraking = false;
    snap.bikeDamage = 0;
    if (snap.engineState === 'running' && !isPausedRef.current && !isPageHiddenRef.current) {
      snap.rpm = nextBike.acoustics.idleRpm + 850;
      const custom = bikeCustomizations[nextBike.id] ?? DEFAULT_BIKE_CUSTOMIZATION;
      soundEngineRef.current?.startEngineLoop(nextBike, custom.exhaustStyle);
    }
  }, [bikeCustomizations]);

  const handleBuyBike = useCallback(
    (bike: BikeModelSpec): boolean => {
      if (ownedBikeIdsRef.current.includes(bike.id)) {
        handleSelectBike(bike);
        return true;
      }
      if (creditsRef.current < bike.priceInr) {
        return false;
      }
      creditsRef.current -= bike.priceInr;
      setCreditsInr(creditsRef.current);

      const nextOwned = [...ownedBikeIdsRef.current, bike.id];
      ownedBikeIdsRef.current = nextOwned;
      setOwnedBikeIds(nextOwned);

      setTestRideState(null);
      setSelectedBike(bike);
      if (
        telemetryRef.current.engineState === 'running' &&
        !isPausedRef.current &&
        !isPageHiddenRef.current
      ) {
        const custom = bikeCustomizations[bike.id] ?? DEFAULT_BIKE_CUSTOMIZATION;
        soundEngineRef.current?.startEngineLoop(bike, custom.exhaustStyle);
      }
      if (nextOwned.length >= 7) {
        unlockAchievement('a_collector_7');
      }
      showToast('New Bike Unlocked!', `${bike.name} added to your garage.`);
      persistProgress();
      return true;
    },
    [bikeCustomizations, handleSelectBike, persistProgress, showToast, unlockAchievement],
  );

  const handleStartTestRide = useCallback(
    (bike: BikeModelSpec) => {
      const returnId = testRideRef.current ? testRideRef.current.returnBikeId : selectedBike.id;
      setTestRideState({ bike, returnBikeId: returnId, secondsLeft: 90 });
      setSelectedBike(bike);
      telemetryRef.current.isThrottle = false;
      telemetryRef.current.isBraking = false;
      if (
        telemetryRef.current.engineState === 'running' &&
        !isPausedRef.current &&
        !isPageHiddenRef.current
      ) {
        soundEngineRef.current?.startEngineLoop(bike, 'stock');
      }
      showToast('90s Free Test Ride', `Testing ${bike.name} — enjoy the ride!`);
    },
    [selectedBike.id, showToast],
  );

  const handleEndTestRide = useCallback(() => {
    const tr = testRideRef.current;
    if (!tr) return;
    const fallback = BIKES.find((b) => b.id === tr.returnBikeId) ?? BIKES[0];
    setTestRideState(null);
    setSelectedBike(fallback);
    if (
      telemetryRef.current.engineState === 'running' &&
      !isPausedRef.current &&
      !isPageHiddenRef.current
    ) {
      const custom = bikeCustomizations[fallback.id] ?? DEFAULT_BIKE_CUSTOMIZATION;
      soundEngineRef.current?.startEngineLoop(fallback, custom.exhaustStyle);
    }
  }, [bikeCustomizations]);

  const handleUpdateCustomization = useCallback(
    (bikeId: string, patch: Partial<BikeCustomization>, costInr = 0): boolean => {
      if (costInr > 0 && creditsRef.current < costInr) {
        return false;
      }
      if (costInr > 0) {
        creditsRef.current -= costInr;
        setCreditsInr(creditsRef.current);
      }
      setBikeCustomizations((prev) => {
        const current = prev[bikeId] ?? DEFAULT_BIKE_CUSTOMIZATION;
        const updated: BikeCustomization = { ...current, ...patch };
        if (
          bikeId === bikeRef.current.id &&
          patch.exhaustStyle &&
          telemetryRef.current.engineState === 'running' &&
          !isPausedRef.current &&
          !isPageHiddenRef.current
        ) {
          soundEngineRef.current?.startEngineLoop(bikeRef.current, updated.exhaustStyle);
        }
        return { ...prev, [bikeId]: updated };
      });
      unlockAchievement('a_custom_tuner');
      return true;
    },
    [unlockAchievement],
  );

  const handleTravelToLocation = useCallback(
    (loc: FastTravelLocation) => {
      setTeleportTarget((prev) => ({
        x: loc.x,
        z: loc.z,
        heading: loc.heading,
        seq: (prev?.seq ?? 0) + 1,
      }));
      worldPosRef.current = { x: loc.x, z: loc.z, heading: loc.heading };
      telemetryRef.current.speedKmh = 0;
      telemetryRef.current.isThrottle = false;
      showToast('Arrived at Location', loc.name);
      persistProgress();
    },
    [persistProgress, showToast],
  );

  const handleInteractivePlaceAction = useCallback(
    (place: InteractivePlaceMatch) => {
      if (place.id === 'showroom') {
        setGarageInitialTab('showroom');
        setIsGarageOpen(true);
        return;
      }
      const now = Date.now();
      const lastUsed = placeCooldownsRef.current[place.id] ?? 0;
      if (now - lastUsed < 45000) {
        const waitSec = Math.ceil((45000 - (now - lastUsed)) / 1000);
        showToast(place.title, `Next interaction bonus ready in ${waitSec}s`);
        return;
      }
      placeCooldownsRef.current[place.id] = now;
      if (place.id === 'dhaba') {
        telemetryRef.current.fuelPct = Math.min(100, telemetryRef.current.fuelPct + 4);
        awardCredits(2500);
        triggerHaptic(25);
        showToast('Masala Chai & Paratha Break', '+₹2,500 Highway Delivery Tip!');
      } else if (place.id === 'railway-station') {
        soundEngineRef.current?.playTrainHorn();
        awardCredits(2000);
        triggerHaptic(25);
        showToast('Bharat Junction Express', '+₹2,000 Station Check-In Bonus!');
      }
    },
    [awardCredits, showToast],
  );

  const cycleCamera = useCallback(() => {
    setCameraPreset((prev) => {
      const idx = CAMERA_ORDER.indexOf(prev);
      return CAMERA_ORDER[(idx + 1) % CAMERA_ORDER.length];
    });
    setCameraTrigger((n) => n + 1);
  }, []);

  const handleZoomIn = useCallback(() => {
    zoomCommandRef.current = Math.max(-4.5, zoomCommandRef.current - 1.15);
  }, []);

  const handleZoomOut = useCallback(() => {
    zoomCommandRef.current = Math.min(4.5, zoomCommandRef.current + 1.15);
  }, []);

  const handleToggleRidingMode = useCallback(() => {
    const next: 'normal' | 'sport' =
      telemetryRef.current.ridingMode === 'normal' ? 'sport' : 'normal';
    telemetryRef.current.ridingMode = next;
    persistProgress();
    triggerHaptic(16);
    setHudState((prev) => ({ ...prev, ridingMode: next }));
  }, [persistProgress]);

  const handleStartRefuel = useCallback(
    (addLiters: number) => {
      if (isPausedRef.current) return;
      const snap = telemetryRef.current;
      if (!snap.nearestFuelBay || snap.nearestFuelBay.distance > 5.5 || snap.speedKmh >= 8) {
        return;
      }
      if (snap.engineState !== 'off') {
        handleStopEngine();
      }
      const addPct = (addLiters / TANK_CAPACITY_LITERS) * 100;
      const target = Math.min(100, Math.max(snap.fuelPct + 0.5, snap.fuelPct + addPct));
      refuelTargetPctRef.current = target;
      lastRefuelTickRef.current = performance.now();
      snap.isRefueling = true;
      soundEngineRef.current?.startRefuelSound();
      triggerHaptic(22);
      setHudState((prev) => ({
        ...prev,
        isRefueling: true,
        refuelTargetPct: target,
      }));
    },
    [handleStopEngine],
  );

  const handleStopRefuel = useCallback(() => {
    telemetryRef.current.isRefueling = false;
    soundEngineRef.current?.stopRefuelSound(false);
    setHudState((prev) => ({ ...prev, isRefueling: false }));
  }, []);

  const handleEmergencyRescue = useCallback(() => {
    const snap = telemetryRef.current;
    const addPct = (2.0 / TANK_CAPACITY_LITERS) * 100;
    snap.fuelPct = Math.min(100, snap.fuelPct + addPct);
    soundEngineRef.current?.stopRefuelSound(true);
    persistProgress();
    triggerHaptic(25);
    setHudState((prev) => ({ ...prev, fuelPct: snap.fuelPct }));
  }, [persistProgress]);

  const handleChangeTimeOfDay = useCallback((nextTime: TimeOfDay) => {
    setAutoDayNight(false);
    setTimeOfDay(nextTime);
  }, []);

  const cycleTimeOfDay = useCallback(() => {
    setAutoDayNight(false);
    setTimeOfDay((prev) => {
      const idx = TIME_ORDER.indexOf(prev);
      return TIME_ORDER[(idx + 1) % TIME_ORDER.length];
    });
  }, []);

  const cycleWeather = useCallback(() => {
    setWeather((prev) => {
      const idx = WEATHER_ORDER.indexOf(prev);
      return WEATHER_ORDER[(idx + 1) % WEATHER_ORDER.length];
    });
  }, []);

  const handleChangeGraphics = useCallback((q: GraphicsQuality) => {
    setGraphicsQuality(q);
  }, []);

  // Desktop keyboard shortcuts (WASD / Arrows + Space / B / S / H / L / C / M / P / +/-)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isGarageOpen || isSettingsOpen || isMissionsOpen || isLocationsOpen) return;
      if (e.code === 'KeyP' && !e.repeat) {
        setIsPaused((p) => !p);
        return;
      }
      if (isPausedRef.current) return;
      if (e.code === 'Space' || e.code === 'KeyW' || e.code === 'ArrowUp') {
        e.preventDefault();
        if (!e.repeat) handleThrottleChange(true);
      } else if (e.code === 'KeyB' || e.code === 'ArrowDown') {
        e.preventDefault();
        if (!e.repeat) handleBrakeChange(true);
      } else if (e.code === 'KeyA' || e.code === 'ArrowLeft') {
        e.preventDefault();
        if (!e.repeat) handleSteerLeftChange(true);
      } else if (e.code === 'KeyD' || e.code === 'ArrowRight') {
        e.preventDefault();
        if (!e.repeat) handleSteerRightChange(true);
      } else if (e.code === 'KeyS' || e.code === 'Enter') {
        if (telemetryRef.current.engineState === 'off') handleStartEngine();
        else handleStopEngine();
      } else if (e.code === 'KeyH') {
        handleHorn();
      } else if (e.code === 'KeyL' && !e.repeat) {
        setHeadlightsOn((on) => !on);
      } else if (e.code === 'KeyC' && !e.repeat) {
        cycleCamera();
      } else if (e.code === 'KeyM' && !e.repeat) {
        handleToggleRidingMode();
      } else if (e.code === 'Equal' || e.code === 'NumpadAdd') {
        handleZoomIn();
      } else if (e.code === 'Minus' || e.code === 'NumpadSubtract') {
        handleZoomOut();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'KeyW' || e.code === 'ArrowUp') {
        handleThrottleChange(false);
      } else if (e.code === 'KeyB' || e.code === 'ArrowDown') {
        handleBrakeChange(false);
      } else if (e.code === 'KeyA' || e.code === 'ArrowLeft') {
        handleSteerLeftChange(false);
      } else if (e.code === 'KeyD' || e.code === 'ArrowRight') {
        handleSteerRightChange(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [
    cycleCamera,
    handleBrakeChange,
    handleHorn,
    handleStartEngine,
    handleSteerLeftChange,
    handleSteerRightChange,
    handleStopEngine,
    handleThrottleChange,
    handleToggleRidingMode,
    handleZoomIn,
    handleZoomOut,
    isGarageOpen,
    isLocationsOpen,
    isMissionsOpen,
    isSettingsOpen,
  ]);

  const quickBikeTabs = (
    <div className="flex max-w-[38vw] items-center gap-1 overflow-x-auto rounded-2xl border border-zinc-800 bg-zinc-950/90 p-1 shadow-xl sm:max-w-[46vw]">
      {ownedBikes.map((b) => {
        const active = b.id === selectedBike.id;
        return (
          <button
            key={b.id}
            type="button"
            onClick={() => handleSelectBike(b)}
            className={`min-h-[38px] rounded-xl px-2.5 py-1 font-display text-[11px] font-bold tracking-wide transition-all whitespace-nowrap shrink-0 ${
              active
                ? 'bg-orange-600/25 text-orange-300 border border-orange-500/70'
                : 'border border-transparent text-zinc-400 hover:text-zinc-100'
            }`}
          >
            {SHORT_TAB_NAMES[b.id] ?? b.name}
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="relative h-dvh w-screen overflow-hidden bg-[#09090B] text-zinc-100 select-none">
      {/* 3D Open-World Indian City Viewport */}
      <div className="absolute inset-0 z-0">
        <BikeViewport3D
          bike={selectedBike}
          bikeCustomization={activeCustom}
          cameraPreset={cameraPreset}
          cameraTrigger={cameraTrigger}
          zoomCommandRef={zoomCommandRef}
          timeOfDay={timeOfDay}
          autoDayNight={autoDayNight}
          onAutoTimePhaseChange={setTimeOfDay}
          weather={weather}
          graphicsQuality={graphicsQuality}
          autoFollowCamera={autoFollowCamera}
          cameraDistance={cameraDistance}
          cameraHeight={cameraHeight}
          headlightsOn={headlightsOn}
          showPassenger={showPassenger}
          isPaused={isPaused}
          initialWorldPos={initialWorldPos}
          teleportTarget={teleportTarget}
          onWorldPosSave={handleWorldPosSave}
          telemetryRef={telemetryRef}
          miniMapRef={miniMapRef}
        />
      </div>

      {/* Landscape Gaming HUD Overlay (Center stays completely unobstructed) */}
      <div className="pointer-events-none relative z-10 flex h-full w-full flex-col justify-between">
        {/* Top Cluster */}
        <div className="flex flex-col gap-1.5 pt-safe">
          <header className="pointer-events-auto mx-auto flex w-full max-w-6xl items-center justify-between gap-2 px-safe pt-0.5">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="font-display truncate text-xs font-bold tracking-wider text-white sm:text-sm whitespace-nowrap">
                INDIAN BIKE SIMULATOR
              </span>
              <OfflineIndicator />
            </div>

            <div className="flex items-center gap-1 overflow-x-auto sm:gap-1.5 shrink-0">
              {/* Wallet + Missions Trophy Button */}
              <button
                type="button"
                onClick={() => setIsMissionsOpen(true)}
                aria-label="Open missions and rewards"
                className="flex min-h-[38px] items-center gap-1.5 rounded-xl border border-emerald-500/50 bg-zinc-950/90 px-2 py-1.5 text-xs font-bold text-emerald-300 transition-colors hover:border-emerald-400 hover:bg-zinc-900 whitespace-nowrap shrink-0 sm:min-h-[42px] sm:px-2.5"
              >
                <Trophy className="h-3.5 w-3.5 text-amber-400" />
                <span className="font-mono-tabular">{formatInr(creditsInr)}</span>
              </button>

              {/* Fast Travel Locations / City Map */}
              <button
                type="button"
                onClick={() => setIsLocationsOpen(true)}
                aria-label="Open city landmarks and fast travel"
                className="flex h-[38px] w-[38px] items-center justify-center rounded-xl border border-zinc-800 bg-zinc-950/90 text-zinc-200 transition-colors hover:border-orange-500/60 hover:bg-zinc-900 shrink-0 sm:h-[42px] sm:w-[42px]"
              >
                <Compass className="h-4 w-4 text-sky-400" />
              </button>

              {/* Sunrise / Day / Sunset / Night Toggle */}
              <button
                type="button"
                onClick={cycleTimeOfDay}
                aria-label={`Time of day: ${TIME_LABELS[timeOfDay]}`}
                className="flex min-h-[38px] items-center gap-1 rounded-xl border border-zinc-800 bg-zinc-950/90 px-2 py-1.5 text-xs font-semibold text-zinc-200 transition-colors hover:border-zinc-700 hover:bg-zinc-900 whitespace-nowrap shrink-0 sm:min-h-[42px] sm:px-2.5"
              >
                {timeOfDay === 'sunrise' ? (
                  <Sunrise className="h-4 w-4 text-amber-300" />
                ) : timeOfDay === 'day' ? (
                  <Sun className="h-4 w-4 text-amber-400" />
                ) : timeOfDay === 'sunset' ? (
                  <Sunset className="h-4 w-4 text-orange-500" />
                ) : (
                  <Moon className="h-4 w-4 text-sky-400" />
                )}
                <span className="hidden lg:inline">{TIME_LABELS[timeOfDay]}</span>
              </button>

              {/* Weather Toggle (Clear / Rain / Fog) */}
              <button
                type="button"
                onClick={cycleWeather}
                aria-label={`Weather: ${WEATHER_LABELS[weather]}`}
                className="flex min-h-[38px] items-center gap-1 rounded-xl border border-zinc-800 bg-zinc-950/90 px-2 py-1.5 text-xs font-semibold text-zinc-200 transition-colors hover:border-zinc-700 hover:bg-zinc-900 whitespace-nowrap shrink-0 sm:min-h-[42px] sm:px-2.5"
              >
                {weather === 'rain' ? (
                  <CloudRain className="h-4 w-4 text-sky-400" />
                ) : weather === 'fog' ? (
                  <CloudFog className="h-4 w-4 text-zinc-300" />
                ) : (
                  <Sun className="h-4 w-4 text-zinc-400" />
                )}
                <span className="hidden xl:inline">{WEATHER_LABELS[weather]}</span>
              </button>

              {/* Headlights Toggle */}
              <button
                type="button"
                onClick={() => setHeadlightsOn((on) => !on)}
                aria-pressed={headlightsOn}
                aria-label={headlightsOn ? 'Turn headlights off' : 'Turn headlights on'}
                className={`flex h-[38px] w-[38px] items-center justify-center rounded-xl border transition-colors shrink-0 sm:h-[42px] sm:w-[42px] ${
                  headlightsOn
                    ? 'border-sky-500/60 bg-sky-950/50 text-sky-300'
                    : 'border-zinc-800 bg-zinc-950/90 text-zinc-500 hover:text-zinc-300'
                }`}
              >
                <Lightbulb className="h-4 w-4" />
              </button>

              {/* Camera Mode */}
              <button
                type="button"
                onClick={cycleCamera}
                aria-label={`Camera view: ${CAMERA_LABELS[cameraPreset]}`}
                className="flex min-h-[38px] items-center gap-1 rounded-xl border border-zinc-800 bg-zinc-950/90 px-2 py-1.5 text-xs font-semibold text-zinc-200 transition-colors hover:border-zinc-700 hover:bg-zinc-900 whitespace-nowrap shrink-0 sm:min-h-[42px] sm:px-2.5"
              >
                <Camera className="h-4 w-4 text-orange-500" />
                <span className="hidden md:inline">{CAMERA_LABELS[cameraPreset]}</span>
              </button>

              {/* Smooth Zoom Out / In */}
              <button
                type="button"
                onClick={handleZoomOut}
                aria-label="Zoom out camera"
                className="hidden h-[38px] w-[38px] items-center justify-center rounded-xl border border-zinc-800 bg-zinc-950/90 text-zinc-200 transition-colors hover:border-zinc-700 hover:bg-zinc-900 shrink-0 sm:flex sm:h-[42px] sm:w-[42px]"
              >
                <ZoomOut className="h-4 w-4 text-zinc-300" />
              </button>

              <button
                type="button"
                onClick={handleZoomIn}
                aria-label="Zoom in camera"
                className="hidden h-[38px] w-[38px] items-center justify-center rounded-xl border border-zinc-800 bg-zinc-950/90 text-zinc-200 transition-colors hover:border-zinc-700 hover:bg-zinc-900 shrink-0 sm:flex sm:h-[42px] sm:w-[42px]"
              >
                <ZoomIn className="h-4 w-4 text-zinc-300" />
              </button>

              {/* Pause / Resume Simulation & Audio */}
              <button
                type="button"
                onClick={() => setIsPaused((p) => !p)}
                aria-pressed={isPaused}
                aria-label={isPaused ? 'Resume game' : 'Pause game'}
                className={`flex h-[38px] w-[38px] items-center justify-center rounded-xl border transition-colors shrink-0 sm:h-[42px] sm:w-[42px] ${
                  isPaused
                    ? 'border-amber-500/70 bg-amber-950/60 text-amber-300'
                    : 'border-zinc-800 bg-zinc-950/90 text-zinc-200 hover:border-zinc-700 hover:bg-zinc-900'
                }`}
              >
                {isPaused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
              </button>

              {/* Mute */}
              <button
                type="button"
                onClick={() => setIsMuted((m) => !m)}
                aria-label={isMuted ? 'Unmute sound' : 'Mute sound'}
                className="flex h-[38px] w-[38px] items-center justify-center rounded-xl border border-zinc-800 bg-zinc-950/90 text-zinc-200 transition-colors hover:border-zinc-700 hover:bg-zinc-900 shrink-0 sm:h-[42px] sm:w-[42px]"
              >
                {isMuted ? (
                  <VolumeX className="h-4 w-4 text-red-500" />
                ) : (
                  <Volume2 className="h-4 w-4 text-orange-400" />
                )}
              </button>

              {/* Settings */}
              <button
                type="button"
                onClick={() => setIsSettingsOpen(true)}
                aria-label="Open simulator settings"
                className="flex h-[38px] w-[38px] items-center justify-center rounded-xl border border-zinc-800 bg-zinc-950/90 text-zinc-200 transition-colors hover:border-orange-500/60 hover:bg-zinc-900 shrink-0 sm:h-[42px] sm:w-[42px]"
              >
                <Settings className="h-4 w-4 text-orange-400" />
              </button>

              {/* Fullscreen */}
              <button
                type="button"
                onClick={() => void toggleLandscapeFullscreen()}
                aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen landscape mode'}
                className="flex h-[38px] w-[38px] items-center justify-center rounded-xl border border-zinc-800 bg-zinc-950/90 text-zinc-200 transition-colors hover:border-zinc-700 hover:bg-zinc-900 shrink-0 sm:h-[42px] sm:w-[42px]"
              >
                {isFullscreen ? (
                  <Minimize2 className="h-4 w-4 text-orange-400" />
                ) : (
                  <Maximize2 className="h-4 w-4 text-zinc-300" />
                )}
              </button>

              {/* Showroom & Custom Garage */}
              <button
                type="button"
                onClick={() => {
                  setGarageInitialTab('showroom');
                  setIsGarageOpen(true);
                }}
                className="flex min-h-[38px] items-center gap-1 rounded-xl border border-orange-500/60 bg-zinc-950/90 px-2.5 py-1.5 text-xs font-semibold text-white transition-colors hover:border-orange-400 hover:bg-zinc-900 whitespace-nowrap shrink-0 sm:min-h-[42px] sm:px-3"
              >
                <Grid2x2 className="h-4 w-4 text-orange-500" />
                <span>Showroom</span>
              </button>

              <PWAInstallButton />
            </div>
          </header>

          <div className="mx-auto flex w-full max-w-6xl items-start justify-between gap-2 px-safe">
            <TachometerHUD
              bike={selectedBike}
              engineState={hudState.engineState}
              rpm={hudState.rpm}
              speedKmh={hudState.speedKmh}
              odometerKm={hudState.odometerKm}
              gear={hudState.gear}
              fuelPct={hudState.fuelPct}
              ridingMode={hudState.ridingMode}
              isThrottle={hudState.isThrottle}
              isBraking={hudState.isBraking}
              isSteerLeft={hudState.isSteerLeft}
              isSteerRight={hudState.isSteerRight}
              headlightsOn={headlightsOn}
              bikeDamage={hudState.bikeDamage}
              onRepairBike={handleRepairBike}
            />

            <div className="flex flex-col items-end gap-1.5">
              <CityMiniMap
                snapshot={miniMapSnapshot}
                lowFuel={hudState.fuelPct <= 20}
                onOpenLocations={() => setIsLocationsOpen(true)}
              />

              {/* Test Ride Active Slim Pill */}
              {testRideState && (
                <div className="pointer-events-auto flex items-center gap-2 rounded-xl border border-sky-500/60 bg-zinc-950/92 px-2.5 py-1.5 text-[11px] font-semibold shadow-lg">
                  <Timer className="h-3.5 w-3.5 text-sky-400" />
                  <span className="text-sky-200">
                    Test: {Math.floor(testRideState.secondsLeft / 60)}:
                    {String(testRideState.secondsLeft % 60).padStart(2, '0')}
                  </span>
                  {creditsInr >= testRideState.bike.priceInr && (
                    <button
                      type="button"
                      onClick={() => handleBuyBike(testRideState.bike)}
                      className="rounded-lg bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white hover:bg-emerald-500"
                    >
                      Buy
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleEndTestRide}
                    className="rounded-lg border border-zinc-700 px-2 py-0.5 text-[10px] font-bold text-zinc-300 hover:text-white"
                  >
                    End
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Non-blocking Portrait Helper Bar */}
          <div className="pointer-events-auto mx-auto hidden portrait:flex">
            <button
              type="button"
              onClick={() => void toggleLandscapeFullscreen()}
              className="flex items-center gap-1.5 rounded-xl border border-orange-500/50 bg-zinc-950/92 px-3 py-1.5 text-[11px] font-semibold text-orange-300 shadow-lg"
            >
              <Maximize2 className="h-3.5 w-3.5 text-orange-400" />
              <span>Rotate or Tap for Landscape Mode</span>
            </button>
          </div>
        </div>

        {/* Auto-dismissing Mission / Achievement / Fast Travel Toast */}
        {rewardToast && (
          <div className="pointer-events-none fixed top-16 left-1/2 z-30 -translate-x-1/2">
            <div className="flex items-center gap-2.5 rounded-2xl border border-emerald-500/70 bg-zinc-950/95 px-4 py-2 shadow-2xl">
              <Trophy className="h-4 w-4 shrink-0 text-amber-400" />
              <div>
                <p className="font-display text-xs font-bold text-white">{rewardToast.title}</p>
                <p className="text-[11px] font-semibold text-emerald-300">{rewardToast.subtitle}</p>
              </div>
            </div>
          </div>
        )}

        {/* Interactive Petrol Station Refuel Overlay */}
        <RefuelOverlay
          fuelPct={hudState.fuelPct}
          speedKmh={hudState.speedKmh}
          nearestBay={hudState.nearestFuelBay}
          isRefueling={hudState.isRefueling}
          refuelTargetPct={hudState.refuelTargetPct}
          onStartRefuel={handleStartRefuel}
          onStopRefuel={handleStopRefuel}
          onEmergencyRescue={handleEmergencyRescue}
        />

        {/* Interactive Open-World Building Prompt (Showroom, Dhaba, Railway Station) */}
        {hudState.nearestInteractivePlace &&
          hudState.speedKmh < 12 &&
          !hudState.isRefueling &&
          !(hudState.nearestFuelBay && hudState.nearestFuelBay.distance <= 5.4) && (
            <div className="pointer-events-auto mx-auto mb-1 flex w-full max-w-sm items-center justify-between gap-3 rounded-2xl border border-orange-500/60 bg-zinc-950/94 px-3.5 py-2.5 shadow-2xl">
              <div className="flex min-w-0 items-center gap-2.5">
                <Store className="h-5 w-5 shrink-0 text-orange-400" />
                <div className="min-w-0">
                  <p className="font-display truncate text-xs font-bold text-white">
                    {hudState.nearestInteractivePlace.title}
                  </p>
                  <p className="truncate text-[11px] text-zinc-400">
                    {hudState.nearestInteractivePlace.subtitle}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  hudState.nearestInteractivePlace &&
                  handleInteractivePlaceAction(hudState.nearestInteractivePlace)
                }
                className="min-h-[40px] shrink-0 rounded-xl bg-orange-600 px-3 text-xs font-bold text-white transition-colors hover:bg-orange-500"
              >
                {hudState.nearestInteractivePlace.actionLabel}
              </button>
            </div>
          )}

        {/* Bottom Cluster: Split Left Bike Controls & Right Brake/Accelerator */}
        <ControlDeck
          engineState={hudState.engineState}
          ridingMode={hudState.ridingMode}
          isThrottle={hudState.isThrottle}
          isBraking={hudState.isBraking}
          isSteerLeft={hudState.isSteerLeft}
          isSteerRight={hudState.isSteerRight}
          centerSlot={quickBikeTabs}
          onStartEngine={handleStartEngine}
          onStopEngine={handleStopEngine}
          onToggleRidingMode={handleToggleRidingMode}
          onThrottleChange={handleThrottleChange}
          onBrakeChange={handleBrakeChange}
          onSteerLeftChange={handleSteerLeftChange}
          onSteerRightChange={handleSteerRightChange}
          onHorn={handleHorn}
        />
      </div>

      {/* Pause Overlay Modal */}
      {isPaused && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-xs rounded-2xl border border-zinc-800 bg-zinc-950 p-5 text-center shadow-2xl">
            <p className="font-display text-lg font-bold tracking-wide text-white">GAME PAUSED</p>
            <p className="mt-1 text-xs text-zinc-400">
              Engine sound, traffic & fuel consumption paused. Progress saved.
            </p>
            <button
              type="button"
              onClick={() => setIsPaused(false)}
              className="mt-4 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-orange-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-orange-500"
            >
              <Play className="h-4 w-4" />
              <span>Resume Ride</span>
            </button>
          </div>
        </div>
      )}

      {/* Bharat Superbike Showroom & Custom Garage Drawer */}
      <GarageDrawer
        isOpen={isGarageOpen}
        bikes={BIKES}
        selectedBikeId={selectedBike.id}
        ownedBikeIds={ownedBikeIds}
        creditsInr={creditsInr}
        customizations={bikeCustomizations}
        testRideBikeId={testRideState?.bike.id ?? null}
        initialTab={garageInitialTab}
        onSelectBike={handleSelectBike}
        onBuyBike={handleBuyBike}
        onStartTestRide={handleStartTestRide}
        onUpdateCustomization={handleUpdateCustomization}
        onClose={() => setIsGarageOpen(false)}
      />

      {/* Missions & Achievements Drawer */}
      <MissionsDrawer
        isOpen={isMissionsOpen}
        missions={MISSIONS}
        achievements={ACHIEVEMENTS}
        progressMap={missionProgress}
        completedMissionIds={completedMissionIds}
        unlockedAchievementIds={unlockedAchievementIds}
        creditsInr={creditsInr}
        onClose={() => setIsMissionsOpen(false)}
      />

      {/* Open-World Locations & Fast Travel Drawer */}
      <LocationsDrawer
        isOpen={isLocationsOpen}
        locations={FAST_TRAVEL_LOCATIONS}
        playerPos={{ x: miniMapSnapshot.x, z: miniMapSnapshot.z }}
        onTravel={handleTravelToLocation}
        onOpenShowroom={() => {
          setGarageInitialTab('showroom');
          setIsGarageOpen(true);
        }}
        onClose={() => setIsLocationsOpen(false)}
      />

      {/* Graphics, Weather & Camera Settings Drawer */}
      <SettingsDrawer
        isOpen={isSettingsOpen}
        graphicsQuality={graphicsQuality}
        weather={weather}
        timeOfDay={timeOfDay}
        autoDayNight={autoDayNight}
        showPassenger={showPassenger}
        autoFollowCamera={autoFollowCamera}
        cameraDistance={cameraDistance}
        cameraHeight={cameraHeight}
        onChangeGraphics={handleChangeGraphics}
        onChangeWeather={setWeather}
        onChangeTimeOfDay={handleChangeTimeOfDay}
        onToggleAutoDayNight={() => setAutoDayNight((v) => !v)}
        onToggleShowPassenger={() => setShowPassenger((v) => !v)}
        onToggleAutoFollow={() => setAutoFollowCamera((v) => !v)}
        onChangeCameraDistance={setCameraDistance}
        onChangeCameraHeight={setCameraHeight}
        onClose={() => setIsSettingsOpen(false)}
      />
    </div>
  );
}

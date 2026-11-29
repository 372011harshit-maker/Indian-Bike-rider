export interface MissionSpec {
  id: string;
  title: string;
  description: string;
  rewardInr: number;
  targetValue: number;
  unit: string;
  category: 'speed' | 'explore' | 'fuel' | 'weather' | 'night';
}

export interface AchievementSpec {
  id: string;
  title: string;
  description: string;
  rewardInr: number;
}

export interface FastTravelLocation {
  id: string;
  name: string;
  subtitle: string;
  x: number;
  z: number;
  heading: number;
  category: 'showroom' | 'fuel' | 'landmark' | 'countryside';
  actionLabel?: string;
}

export const MISSIONS: MissionSpec[] = [
  {
    id: 'm_speed_180',
    title: 'Expressway Speed Demon',
    description: 'Reach 180 km/h on the open Indian highway.',
    rewardInr: 15000,
    targetValue: 180,
    unit: 'km/h',
    category: 'speed',
  },
  {
    id: 'm_flyover_run',
    title: 'Flyover Skyline Run',
    description: 'Ride up the ramp and cruise across the Express Flyover.',
    rewardInr: 12000,
    targetValue: 1,
    unit: 'visit',
    category: 'explore',
  },
  {
    id: 'm_refuel_pitstop',
    title: 'Bharat Fuel Pit-Stop',
    description: 'Visit a Bharat Fuel station and refuel your tank.',
    rewardInr: 10000,
    targetValue: 1,
    unit: 'refuel',
    category: 'fuel',
  },
  {
    id: 'm_railway_junction',
    title: 'Bharat Junction Express',
    description: 'Ride to Bharat Junction Railway Station & crossing.',
    rewardInr: 12000,
    targetValue: 1,
    unit: 'visit',
    category: 'explore',
  },
  {
    id: 'm_tunnel_blast',
    title: 'Tunnel Echo Blaster',
    description: 'Pass through Shivalik Tunnel or Aravalli West Tunnel.',
    rewardInr: 14000,
    targetValue: 1,
    unit: 'visit',
    category: 'explore',
  },
  {
    id: 'm_village_courier',
    title: 'Desi Village Courier',
    description: 'Ride out past the city loop into the Village Countryside.',
    rewardInr: 16000,
    targetValue: 1,
    unit: 'visit',
    category: 'explore',
  },
  {
    id: 'm_night_rider',
    title: 'Mumbai-Delhi Night Rider',
    description: 'Ride 1.5 km with headlights on during Night.',
    rewardInr: 20000,
    targetValue: 1.5,
    unit: 'km',
    category: 'night',
  },
  {
    id: 'm_monsoon_master',
    title: 'Monsoon Grip Master',
    description: 'Ride 1.0 km in Rain weather without running dry.',
    rewardInr: 18000,
    targetValue: 1.0,
    unit: 'km',
    category: 'weather',
  },
  {
    id: 'm_showroom_vip',
    title: 'Showroom VIP Visit',
    description: 'Ride to Bharat Superbike Showroom on Main Expressway.',
    rewardInr: 10000,
    targetValue: 1,
    unit: 'visit',
    category: 'explore',
  },
  {
    id: 'm_300_club',
    title: '300 km/h Hyperbike Club',
    description: 'Break 285 km/h on a tuned superbike.',
    rewardInr: 45000,
    targetValue: 285,
    unit: 'km/h',
    category: 'speed',
  },
];

export const ACHIEVEMENTS: AchievementSpec[] = [
  {
    id: 'a_first_ignition',
    title: 'Ignition Lit',
    description: 'Start your motorcycle engine for the first time.',
    rewardInr: 5000,
  },
  {
    id: 'a_custom_tuner',
    title: 'Garage Customizer',
    description: 'Customize paint, rims, exhaust, or tuning in the Garage.',
    rewardInr: 8000,
  },
  {
    id: 'a_collector_7',
    title: 'Showroom Collector',
    description: 'Own 7 or more Indian & superbikes in your garage.',
    rewardInr: 25000,
  },
  {
    id: 'a_explorer_5',
    title: 'City Navigator',
    description: 'Discover 5 distinct Indian landmarks across the map.',
    rewardInr: 20000,
  },
  {
    id: 'a_odo_10km',
    title: 'Highway Tourer',
    description: 'Ride a total of 10 km across city & villages.',
    rewardInr: 30000,
  },
];

export const FAST_TRAVEL_LOCATIONS: FastTravelLocation[] = [
  {
    id: 'showroom',
    name: 'Bharat Superbike Showroom',
    subtitle: 'Test Ride & Custom Garage · Main Expressway',
    x: 18,
    z: -14,
    heading: 0,
    category: 'showroom',
    actionLabel: 'Open Showroom',
  },
  {
    id: 'fuel-city',
    name: 'Bharat Fuel City',
    subtitle: 'Full 8-NPC Petrol Station · Refuel Bay',
    x: -46,
    z: 18,
    heading: -Math.PI / 2,
    category: 'fuel',
  },
  {
    id: 'fuel-east',
    name: 'Bharat Fuel East',
    subtitle: 'Highway East Petrol Pump · Refuel Bay',
    x: 286,
    z: 18,
    heading: -Math.PI / 2,
    category: 'fuel',
  },
  {
    id: 'railway-station',
    name: 'Bharat Junction Railway Station',
    subtitle: 'Live Express Train & Crossing · West Sector',
    x: -315,
    z: -8,
    heading: Math.PI,
    category: 'landmark',
  },
  {
    id: 'flyover',
    name: 'Express Flyover West Ramp',
    subtitle: '6.2m Elevated Viaduct · City Skyline',
    x: -214,
    z: -58.5,
    heading: 0,
    category: 'landmark',
  },
  {
    id: 'dhaba',
    name: 'Highway Dhaba & Market',
    subtitle: 'Chai Point & Street Bazaar',
    x: 46,
    z: 13,
    heading: 0,
    category: 'landmark',
  },
  {
    id: 'mall',
    name: 'Grand Bharat Mall',
    subtitle: 'West Shopping Plaza & Hangout',
    x: -178,
    z: -54,
    heading: Math.PI / 2,
    category: 'landmark',
  },
  {
    id: 'shivalik-tunnel',
    name: 'Shivalik Drive-Through Tunnel',
    subtitle: 'South Central Expressway Tunnel',
    x: 3.5,
    z: 256,
    heading: -Math.PI / 2,
    category: 'countryside',
  },
  {
    id: 'village',
    name: 'Green Fields Village',
    subtitle: 'Rural Huts & Countryside Roads',
    x: 363,
    z: -56,
    heading: 0,
    category: 'countryside',
  },
];

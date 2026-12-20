// Sortie definitions and the Frostfjord layout: rescue rings, storm drones,
// ice towers, supply beacons, fishing villages and the snow landing strip.
// Everything is placed by hand-tuned tables so each sortie flies differently.

export const SORTIES = [
  {
    name: 'Sortie 1 · First Light Watch',
    brief: 'Five rescue rings over the calm fjord. Learn the Shepherd, then land on the far snow strip.',
    weather: 'calm', wind: 2, fog: 0.05, snow: 0.25, turbulence: 0,
    rings: [[0, 95, 900], [-150, 125, 1750], [130, 80, 2600], [-60, 150, 3450], [40, 105, 4300]],
    drones: [[90, 120, 2150], [-120, 95, 3050]],
    towers: [[-260, 1500], [300, 2900], [-320, 3900]],
    beacons: [[-70, 110, 1300], [80, 95, 2200], [0, 130, 3050], [-110, 90, 3900]],
    stripZ: 5200, stripX: 0,
  },
  {
    name: 'Sortie 2 · Crosswind over Kvalvik',
    brief: 'A west crosswind pushes you off the line and snow cuts the view. Seven rings, more drones.',
    weather: 'crosswind', wind: -11, fog: 0.16, snow: 0.75, turbulence: 0.35,
    rings: [[-90, 110, 850], [170, 75, 1650], [-190, 140, 2450], [60, 95, 3250],
            [-140, 165, 4050], [190, 85, 4850], [-30, 120, 5650]],
    drones: [[60, 130, 1250], [-80, 90, 2050], [150, 150, 2850], [-170, 110, 3650], [90, 100, 4450], [-60, 140, 5250]],
    towers: [[240, 1200], [-300, 2100], [320, 3000], [-260, 3800], [280, 4600], [-340, 5400]],
    beacons: [[40, 90, 1200], [-120, 120, 2050], [110, 105, 2850], [-60, 140, 3650], [130, 95, 4450], [-90, 110, 5250]],
    stripZ: 6550, stripX: -40,
  },
  {
    name: 'Sortie 3 · Storm Shepherd',
    brief: 'Full storm: fog, gusts and a drone screen over the ice. Nine rings, then a landing you will feel.',
    weather: 'storm', wind: 14, fog: 0.34, snow: 1, turbulence: 1,
    rings: [[120, 85, 800], [-200, 150, 1550], [40, 70, 2300], [-160, 130, 3050], [210, 95, 3800],
            [-70, 170, 4550], [150, 80, 5300], [-210, 120, 6050], [20, 105, 6800]],
    drones: [[-60, 110, 1150], [140, 90, 1900], [-120, 140, 2650], [90, 80, 3400], [-190, 120, 4150],
             [60, 160, 4900], [-140, 95, 5650], [180, 130, 6400], [-40, 100, 7150]],
    towers: [[-300, 1000], [330, 1750], [-350, 2500], [290, 3250], [-320, 4000],
             [360, 4750], [-290, 5500], [320, 6250], [-340, 7000]],
    beacons: [[-40, 100, 1150], [90, 120, 1900], [-110, 90, 2650], [130, 110, 3400],
              [-80, 140, 4150], [70, 95, 4900], [-150, 105, 5650], [110, 90, 6400]],
    stripZ: 7700, stripX: 50,
  },
];

export const VILLAGES = [
  { x: -430, z: 1400, name: 'Kvalvik' }, { x: 460, z: 2800, name: 'Nordlys' },
  { x: -480, z: 4300, name: 'Isvik' }, { x: 430, z: 5900, name: 'Fjellhamn' },
  { x: -450, z: 7300, name: 'Tussvik' },
];

export const LIGHTHOUSE = { x: 255, z: 2050 };

export function buildSortieWorld(index) {
  const def = SORTIES[index];
  return {
    def,
    rings: def.rings.map(([x, y, z], i) => ({ x, y, z, r: 34, index: i, passed: false, missed: false })),
    drones: def.drones.map(([x, y, z], i) => ({
      x, y, z, baseX: x, baseY: y, phase: i * 1.7, hit: false, nearMissed: false,
    })),
    towers: def.towers.map(([x, z]) => ({ x, z, height: 95 + ((Math.abs(x) + z) % 55) })),
    beacons: def.beacons.map(([x, y, z]) => ({ x, y, z, taken: false })),
    strip: { x: def.stripX, z: def.stripZ, length: 640, halfWidth: 26 },
    nextRing: 0,
  };
}

export function seededUnit(seed) {
  let n = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return n - Math.floor(n);
}

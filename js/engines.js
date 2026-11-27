// Engine presets. Dimensions in millimetres, timing in crank degrees.
// cyl[].bank  = cylinder axis angle from vertical (deg, clockwise positive)
// cyl[].fireAt = crank angle (deg) at which this cylinder reaches firing TDC
// timing (4-stroke): ivo = intake opens BTDC, ivc = intake closes ABDC,
//                    evo = exhaust opens BBDC, evc = exhaust closes ATDC
// ports (2-stroke):  angles ATDC at which ports open (they close symmetrically)

export const ENGINES = {
  single4t: {
    id: 'single4t',
    name: 'Single 4-Stroke',
    vehicle: 'Motorcycle',
    example: 'Typical 150 cc commuter motorcycle / scooter',
    cycle: 4,
    fuel: 'petrol',
    bore: 57.3, stroke: 57.8, rod: 103, cr: 9.5,
    cyl: [{ bank: 0, fireAt: 0 }],
    firingOrder: '1',
    valvetrain: 'SOHC', valvesPerCyl: 2,
    cooling: 'air', induction: 'carb',
    idle: 1400, redline: 9500, torquePeakRpm: 6000, vePeak: 0.92,
    inertia: 0.010,
    timing: { ivo: 10, ivc: 40, evo: 40, evc: 10 },
    advance: 28,
    blurb: 'The simplest four-stroke: one piston, one combustion event every two crank revolutions. Air-cooled with fins, fed by a carburettor and using a single overhead camshaft that works both valves through rocker arms.'
  },
  single2t: {
    id: 'single2t',
    name: 'Single 2-Stroke',
    vehicle: 'Motorcycle',
    example: 'Classic 125 cc motocross / dirt bike',
    cycle: 2,
    fuel: 'petrol',
    bore: 54, stroke: 54.5, rod: 110, cr: 8.0,
    cyl: [{ bank: 0, fireAt: 0 }],
    firingOrder: '1',
    valvetrain: 'Ports (no valves)', valvesPerCyl: 0,
    cooling: 'liquid', induction: 'carb',
    idle: 1700, redline: 12000, torquePeakRpm: 9500, vePeak: 0.80,
    inertia: 0.006,
    ports: { exhaustOpen: 84, transferOpen: 116, reedOpen: 235, reedClose: 70 },
    advance: 18,
    blurb: 'Fires on every revolution. There are no valves — the piston itself uncovers ports in the cylinder wall. The crankcase acts as a pump: fresh mixture is drawn in through a reed valve and pushed up the transfer ports. Light, simple and punchy, but burns oil (premix) and is less efficient.'
  },
  twin270: {
    id: 'twin270',
    name: 'Parallel Twin (270°)',
    vehicle: 'Motorcycle',
    example: '700 cc middleweight road bike',
    cycle: 4,
    fuel: 'petrol',
    bore: 80, stroke: 68.6, rod: 129, cr: 11.5,
    cyl: [{ bank: 0, fireAt: 0 }, { bank: 0, fireAt: 270 }],
    firingOrder: '1-2 (270° / 450° intervals)',
    valvetrain: 'DOHC', valvesPerCyl: 4,
    cooling: 'liquid', induction: 'efi',
    idle: 1300, redline: 10000, torquePeakRpm: 6500, vePeak: 0.98,
    inertia: 0.022,
    timing: { ivo: 20, ivc: 50, evo: 50, evc: 20 },
    advance: 30,
    blurb: 'Two cylinders side-by-side with crankpins 270° apart. The uneven firing interval (270° then 450°) mimics the feel and sound of a 90° V-twin while staying compact and cheap to build.'
  },
  vtwin90: {
    id: 'vtwin90',
    name: '90° V-Twin',
    vehicle: 'Motorcycle',
    example: '1000 cc sport / naked bike (L-twin)',
    cycle: 4,
    fuel: 'petrol',
    bore: 100, stroke: 61.2, rod: 124, cr: 12.5,
    cyl: [{ bank: -45, fireAt: 675 }, { bank: 45, fireAt: 405 }],
    firingOrder: 'Front-Rear (270° / 450°)',
    valvetrain: 'DOHC', valvesPerCyl: 4,
    cooling: 'liquid', induction: 'efi',
    idle: 1250, redline: 10500, torquePeakRpm: 7500, vePeak: 1.0,
    inertia: 0.030,
    timing: { ivo: 22, ivc: 55, evo: 55, evc: 22 },
    advance: 32,
    blurb: 'Two cylinders sharing a single crankpin, set 90° apart. This layout has perfect primary balance and a characteristic “thumping” uneven firing rhythm. Very oversquare (big bore, short stroke) to rev high.'
  },
  i4petrol: {
    id: 'i4petrol',
    name: 'Inline-4 Petrol',
    vehicle: 'Car',
    example: '2.0 litre DOHC 16-valve family car engine',
    cycle: 4,
    fuel: 'petrol',
    bore: 86, stroke: 86, rod: 143.75, cr: 10.5,
    cyl: [{ bank: 0, fireAt: 0 }, { bank: 0, fireAt: 540 }, { bank: 0, fireAt: 180 }, { bank: 0, fireAt: 360 }],
    firingOrder: '1-3-4-2',
    valvetrain: 'DOHC', valvesPerCyl: 4,
    cooling: 'liquid', induction: 'efi',
    idle: 750, redline: 6800, torquePeakRpm: 4200, vePeak: 0.95,
    inertia: 0.16,
    timing: { ivo: 8, ivc: 42, evo: 42, evc: 8 },
    advance: 30,
    blurb: 'The most common car engine in the world. Four cylinders in a row, a flat-plane crank with pins at 0°-180°-180°-0°, and an even firing every 180° in the order 1-3-4-2. Square bore/stroke for a balance of torque and revs.'
  },
  i4diesel: {
    id: 'i4diesel',
    name: 'Inline-4 Diesel',
    vehicle: 'Car',
    example: '1.6 litre common-rail direct-injection diesel',
    cycle: 4,
    fuel: 'diesel',
    bore: 79.5, stroke: 80.5, rod: 136, cr: 17.5,
    cyl: [{ bank: 0, fireAt: 0 }, { bank: 0, fireAt: 540 }, { bank: 0, fireAt: 180 }, { bank: 0, fireAt: 360 }],
    firingOrder: '1-3-4-2',
    valvetrain: 'DOHC', valvesPerCyl: 4,
    cooling: 'liquid', induction: 'di',
    idle: 800, redline: 4800, torquePeakRpm: 2200, vePeak: 0.95,
    inertia: 0.24,
    timing: { ivo: 10, ivc: 30, evo: 40, evc: 10 },
    advance: 6,
    blurb: 'Compression-ignition: there is no spark plug. Air alone is squeezed to ~17:1 so it gets hot enough (over 500 °C) to ignite diesel the instant it is injected at very high pressure. No throttle plate — the accelerator controls how much fuel is injected.'
  }
};

export const ENGINE_ORDER = ['single4t', 'single2t', 'twin270', 'vtwin90', 'i4petrol', 'i4diesel'];

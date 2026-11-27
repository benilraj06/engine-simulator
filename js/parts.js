// Component encyclopedia. `drawn: false` = explained but not shown in the cut-away.
export const SYSTEMS = [
  ['bottom', 'Bottom end'],
  ['top', 'Top end & head'],
  ['valvetrain', 'Valvetrain'],
  ['intake', 'Air & fuel'],
  ['ignition', 'Ignition & control'],
  ['exhaust', 'Exhaust'],
  ['twostroke', 'Two-stroke specific'],
  ['lube', 'Lubrication'],
  ['cooling', 'Cooling'],
  ['ancillary', 'Ancillaries & drivetrain'],
];

export const PARTS = {
  // ---------- bottom end ----------
  crankshaft: {
    name: 'Crankshaft', system: 'bottom',
    what: 'Converts the up-and-down (reciprocating) motion of the pistons into rotation.',
    how: 'Each connecting rod attaches to an offset crankpin. Half the stroke is the crank throw radius: as the piston is pushed down, the rod pushes the crankpin around in a circle, turning the shaft. Main journals spin in plain bearings fed with pressurised oil.',
    material: 'Forged or cast steel / nodular iron; journals induction-hardened and ground.',
    failure: 'Oil starvation spins bearings and scores journals; a knocking noise that rises with rpm (“rod knock”/“main knock”).',
    fact: 'The angle between crankpins sets the firing intervals — the inline-4 here uses a flat-plane crank with pins at 0°, 180°, 180°, 0°.'
  },
  counterweight: {
    name: 'Counterweights', system: 'bottom',
    what: 'Heavy lobes opposite each crankpin that balance the rotating mass.',
    how: 'They offset the weight of the crankpin, big end and part of the piston/rod so the crankshaft spins smoothly and loads on the main bearings are reduced.',
    material: 'Part of the crank forging; sometimes drilled or with heavy-metal plugs to fine-tune balance.',
    failure: 'Incorrect balance causes vibration, fatigue cracks and numb hands on a motorcycle.',
    fact: 'Single-cylinder engines can never be perfectly balanced with counterweights alone — many use a balance shaft.'
  },
  conrod: {
    name: 'Connecting rod', system: 'bottom',
    what: 'Links the piston to the crankshaft.',
    how: 'The small end holds the wrist (gudgeon) pin; the big end clamps around the crankpin with a split bearing cap. It is in compression during the power stroke and in tension at the top of the exhaust stroke as it stops the piston.',
    material: 'Forged steel, powder-metal (“cracked” caps), titanium in racing engines, aluminium in some 2-strokes.',
    failure: 'Over-revving can stretch the rod bolts — a broken rod often exits through the block (“throwing a rod”).',
    fact: 'Rod-length-to-stroke ratio (rod ratio) affects piston side-load and how long the piston dwells at TDC. Try changing it in Controls.'
  },
  rodBearing: {
    name: 'Big-end bearing', system: 'bottom',
    what: 'Thin replaceable shells between the conrod big end and crankpin.',
    how: 'A hydrodynamic film of oil — just a few microns thick — keeps metal from touching metal. 2-strokes typically use needle-roller bearings instead because they have no pressurised oil supply.',
    material: 'Steel backing with aluminium-tin or copper-lead lining.',
    failure: 'Low oil pressure → bearing wear → deep knocking at the big end.',
    fact: 'At 6000 rpm the big end travels around the crank about 100 times a second.'
  },
  piston: {
    name: 'Piston', system: 'bottom',
    what: 'The moving floor of the combustion chamber.',
    how: 'Gas pressure (up to ~100 bar in petrol, ~180 bar in diesel) pushes the crown down. The skirt guides the piston in the bore. In a diesel the crown contains a combustion bowl that shapes the fuel spray and swirl.',
    material: 'Cast or forged aluminium alloy (high silicon). Some heavy diesels use steel.',
    failure: 'Detonation or pre-ignition can melt holes in the crown; overheating causes scuffing/seizure.',
    fact: 'Peak piston acceleration in a superbike can exceed 7000 g.'
  },
  rings: {
    name: 'Piston rings', system: 'bottom',
    what: 'Springy split rings in grooves near the top of the piston.',
    how: 'Top compression ring seals combustion pressure; second ring scrapes oil and helps seal; oil-control ring wipes excess oil back down the bore. 2-strokes have one or two rings pinned so their ends do not catch in the ports.',
    material: 'Cast iron or steel, often chrome or nitride coated.',
    failure: 'Worn rings → low compression, blue smoke, blow-by into the crankcase.',
    fact: 'Most of the heat leaving the piston passes through the rings into the cylinder wall.'
  },
  wristPin: {
    name: 'Wrist (gudgeon) pin', system: 'bottom',
    what: 'Hollow pin joining the piston to the connecting rod small end.',
    how: 'Allows the rod to swing as the crank turns. Usually “fully floating” — retained by circlips.',
    material: 'Case-hardened steel tube.',
    failure: 'Worn pin bores make a light ticking knock.',
    fact: 'Pins are often offset slightly from the piston centreline to reduce piston slap noise.'
  },
  block: {
    name: 'Cylinder block', system: 'bottom',
    what: 'The main structure of the engine that holds the cylinders and crankshaft.',
    how: 'Contains the cylinder bores, coolant passages (water jacket) or cooling fins, oil galleries and the main-bearing supports.',
    material: 'Cast iron (strong, cheap) or aluminium alloy (light, conducts heat).',
    failure: 'Freezing coolant or overheating can crack the block.',
    fact: 'Motorcycle engines often integrate the gearbox into the same castings (“unit construction”).'
  },
  cylinder: {
    name: 'Cylinder bore / liner', system: 'bottom',
    what: 'The precision tube the piston slides in.',
    how: 'Honed with a cross-hatch pattern that holds an oil film. Aluminium blocks use pressed-in iron liners or a hard coating (Nikasil, plasma-sprayed iron).',
    material: 'Cast iron liner or Nikasil-plated aluminium.',
    failure: 'Scoring from seizure or debris, ovality from wear.',
    fact: 'Bore × bore × stroke × 0.785 × number of cylinders = displacement. Bore and stroke are adjustable in Controls.'
  },
  crankcase: {
    name: 'Crankcase', system: 'bottom',
    what: 'The housing around the crankshaft.',
    how: 'In a 4-stroke it holds the crank and collects oil. In a 2-stroke it is sealed and acts as a pump: the rising piston creates a vacuum that draws in fresh mixture, the descending piston pressurises it and pushes it up the transfer ports.',
    material: 'Aluminium die-casting, often split vertically on bikes.',
    failure: 'A leaking crankcase seal on a 2-stroke causes erratic idle and lean seizure.',
    fact: 'A PCV (positive crankcase ventilation) valve recycles blow-by gases into the intake instead of venting them.'
  },
  combustionChamber: {
    name: 'Combustion chamber', system: 'top',
    what: 'The space above the piston where the mixture is compressed and burned.',
    how: 'Its volume at TDC (clearance volume) sets the compression ratio. Pent-roof chambers allow four large valves and a central plug for fast, even burning. The colour shows what is happening: blue = fresh charge, yellow/orange = combustion, grey = exhaust gas.',
    material: '—',
    failure: 'Carbon deposits raise the compression ratio and cause knocking.',
    fact: 'Flame speed is only ~20–40 m/s, but turbulence makes combustion finish in a few milliseconds.'
  },
  // ---------- head ----------
  head: {
    name: 'Cylinder head', system: 'top',
    what: 'Closes the top of the cylinders and carries the valves, ports, camshafts and spark plugs/injectors.',
    how: 'Bolted to the block with a gasket. Contains the combustion chamber roof, intake and exhaust ports and coolant passages.',
    material: 'Aluminium alloy (good heat transfer).',
    failure: 'Overheating warps the head and blows the head gasket.',
    fact: 'Head design (ports, chamber shape, valve size) has the biggest single effect on how much power an engine makes.'
  },
  headGasket: {
    name: 'Head gasket', system: 'top',
    what: 'Seal between the block and the head.',
    how: 'Seals combustion pressure, coolant and oil passages from each other.',
    material: 'Multi-layer steel (MLS) or composite.',
    failure: '“Blown head gasket”: white exhaust smoke (coolant burning), oil–coolant mixing, overheating.',
    fact: 'Its thickness slightly changes compression ratio.'
  },
  camCover: {
    name: 'Cam / valve cover', system: 'top',
    what: 'Cover over the camshafts and valvetrain.',
    how: 'Keeps oil sprayed over the cams inside and dirt outside. Contains the oil filler cap and breather.',
    material: 'Aluminium, magnesium or plastic.',
    failure: 'Leaking gasket causes oil seepage and burning smell.',
    fact: 'Removing it is the first step in checking valve clearances.'
  },
  intakePort: {
    name: 'Intake port', system: 'top',
    what: 'Passage in the head that guides air (or mixture) to the intake valve.',
    how: 'Shaped to create tumble or swirl in the cylinder, which speeds up combustion. Watch the blue particles flow when the intake valve opens.',
    material: 'Cast into the head.',
    failure: 'Carbon build-up on direct-injection engines restricts flow.',
    fact: 'Port tuning is an art: bigger is not always better — air velocity matters.'
  },
  exhaustPort: {
    name: 'Exhaust port', system: 'top',
    what: 'Passage in the head that leads burnt gas from the exhaust valve to the header.',
    how: 'Exhaust leaves in a high-pressure “blowdown” as soon as the valve opens near the end of the power stroke, then the piston pushes the rest out.',
    material: 'Cast into the head.',
    failure: 'Hottest part of the head — a source of cracking.',
    fact: 'Exhaust gas leaves at 600–900 °C.'
  },
  // ---------- valvetrain ----------
  intakeValve: {
    name: 'Intake valve', system: 'valvetrain',
    what: 'Poppet valve that lets fresh charge into the cylinder.',
    how: 'Opened by the cam, closed by the spring. It is larger than the exhaust valve because the intake is driven only by atmospheric pressure. It opens slightly before TDC and closes well after BDC to use the inertia of the moving air.',
    material: 'Heat-resistant steel alloy.',
    failure: 'Bent valves if a timing belt breaks on an “interference” engine.',
    fact: 'In a 4-valve head, two intakes give much more flow area than one big valve.'
  },
  exhaustValve: {
    name: 'Exhaust valve', system: 'valvetrain',
    what: 'Poppet valve that releases the burnt gas.',
    how: 'Opens before BDC on the power stroke (exhaust valve opening, EVO) so pressure is blown down before the piston rises, and closes just after TDC — the overlap with the intake opening helps scavenge the cylinder.',
    material: 'Austenitic steel, sometimes hollow and sodium-filled for cooling.',
    failure: 'Burnt valve from lean mixture or poor seating → loss of compression.',
    fact: 'An exhaust valve head can run red-hot at over 700 °C.'
  },
  valveSpring: {
    name: 'Valve spring & retainer', system: 'valvetrain',
    what: 'Closes the valve and keeps the follower on the cam.',
    how: 'Compressed as the valve opens. Retainer and split collets lock the spring to the valve stem.',
    material: 'Chrome-silicon spring steel; titanium retainers on performance engines.',
    failure: '“Valve float” at very high rpm: the spring cannot close the valve fast enough.',
    fact: 'MotoGP and F1 engines replace springs with pneumatic (air) springs to rev past 18,000 rpm.'
  },
  valveGuide: {
    name: 'Valve guide & seal', system: 'valvetrain',
    what: 'A sleeve the valve stem slides in.',
    how: 'Keeps the valve centred on its seat and conducts heat away from it; a rubber seal on top stops oil running down the stem.',
    material: 'Bronze or cast iron.',
    failure: 'Worn guides/seals → blue smoke on start-up.',
    fact: 'Valve seats are hardened inserts so unleaded fuel does not erode them.'
  },
  bucket: {
    name: 'Bucket tappet', system: 'valvetrain',
    what: 'Cup-shaped follower between cam and valve (direct-acting DOHC).',
    how: 'The cam lobe presses directly on the bucket. A shim sets the valve clearance (or a hydraulic lifter self-adjusts).',
    material: 'Hardened steel.',
    failure: 'Too little clearance prevents the valve closing fully → burnt valve.',
    fact: 'Direct-acting buckets are very stiff and light — ideal for high rpm.'
  },
  rocker: {
    name: 'Rocker arm', system: 'valvetrain',
    what: 'Lever that transfers cam lift to the valve (here: SOHC).',
    how: 'Pivots on a shaft; the cam pushes one end up and the other end pushes the valve down. An adjusting screw sets the valve clearance.',
    material: 'Forged steel or aluminium with hardened pads / rollers.',
    failure: 'Loud tapping if clearances are too large.',
    fact: 'Rocker ratio can multiply cam lift, so a small cam can open the valve further.'
  },
  camshaft: {
    name: 'Camshaft', system: 'valvetrain',
    what: 'Shaft with egg-shaped lobes that open the valves at precisely timed moments.',
    how: 'On a 4-stroke it turns at exactly half crankshaft speed, so each valve opens once per two crank revolutions. Lobe shape sets lift, duration and timing.',
    material: 'Chilled cast iron or hardened steel.',
    failure: 'Worn lobes reduce lift and power.',
    fact: 'Variable valve timing (VVT) rotates the cam relative to the crank to optimise breathing across the rev range.'
  },
  camSprocket: {
    name: 'Cam sprocket', system: 'valvetrain',
    what: 'Drives the camshaft from the timing chain/belt.',
    how: 'It has twice as many teeth as the crank sprocket — giving the 2:1 reduction. Watch the red timing marks: the crank mark goes round twice for every once of the cam mark.',
    material: 'Steel or sintered metal.',
    failure: 'A worn sprocket lets the chain skip a tooth and upsets valve timing.',
    fact: 'VVT phasers are built into the cam sprocket.'
  },
  timingChain: {
    name: 'Timing chain / belt', system: 'valvetrain',
    what: 'Keeps the camshafts synchronised with the crankshaft.',
    how: 'A roller chain (or toothed rubber belt) runs over the crank sprocket and the cam sprocket(s), with a tensioner and guides.',
    material: 'Steel roller chain or reinforced rubber belt.',
    failure: 'A stretched chain rattles; a snapped belt can destroy an interference engine.',
    fact: 'Some engines (e.g. many Hondas) use gears instead of chains for ultimate precision.'
  },
  crankSprocket: {
    name: 'Crank sprocket', system: 'valvetrain',
    what: 'Small sprocket on the crank nose that drives the timing chain.',
    how: 'Half as many teeth as the cam sprocket.',
    material: 'Steel.',
    failure: 'Rarely fails; key/keyway damage changes timing.',
    fact: 'The crank position sensor often reads a toothed wheel next to it.'
  },
  // ---------- intake / fuel ----------
  airFilter: {
    name: 'Air filter', system: 'intake',
    what: 'Removes dust before air enters the engine.',
    how: 'A pleated paper, foam or cotton element inside an airbox, which also acts as an intake silencer and resonator.',
    material: 'Paper, oiled foam (dirt bikes), oiled cotton.',
    failure: 'Clogged filter = less power and higher fuel consumption.',
    fact: 'Burning 1 litre of petrol needs about 9,000 litres of air.'
  },
  throttle: {
    name: 'Throttle', system: 'intake',
    what: 'Controls engine output by restricting the air flow (petrol engines).',
    how: 'A butterfly plate (or slide in a 2-stroke carb) opens with the twistgrip/pedal. Partly closed, it creates manifold vacuum — so the engine breathes less air and makes less power. This also costs “pumping losses”. Diesels have no throttle: power is controlled by the amount of fuel.',
    material: 'Brass or aluminium plate in an aluminium body.',
    failure: 'Sticking or dirty throttle body → poor idle.',
    fact: 'Modern cars are “drive-by-wire”: the pedal sends a signal and a motor moves the throttle.'
  },
  carburetor: {
    name: 'Carburettor', system: 'intake',
    what: 'Mixes fuel into the air using the venturi effect.',
    how: 'Air speeds up through a narrow venturi, its pressure drops, and fuel is drawn from the float bowl through calibrated jets. The float keeps the fuel level constant.',
    material: 'Die-cast zinc/aluminium body, brass jets.',
    failure: 'Blocked jets (old fuel) → hard starting, poor idle.',
    fact: 'Most bikes switched to fuel injection around 2010–2017 to meet emission rules.'
  },
  injector: {
    name: 'Port fuel injector', system: 'intake',
    what: 'Electrically operated nozzle that sprays fuel into the intake port.',
    how: 'The ECU opens it for a few milliseconds per cycle; pulse width sets the amount of fuel. Fuel is sprayed onto the back of the closed intake valve where it vaporises (yellow spray here).',
    material: 'Stainless steel with a solenoid coil.',
    failure: 'Clogged injector → misfire on one cylinder.',
    fact: 'Fuel pressure is about 3–4 bar for port injection vs 200+ bar for petrol direct injection.'
  },
  intakeManifold: {
    name: 'Intake runner / manifold', system: 'intake',
    what: 'Pipe(s) that distribute air to each cylinder.',
    how: 'Runner length is tuned so pressure waves arrive at the valve just as it closes, packing in extra air (“ram effect”).',
    material: 'Aluminium or glass-filled nylon.',
    failure: 'Vacuum leaks cause lean running and high idle.',
    fact: 'Some engines switch between long and short runners for low- and high-rpm power.'
  },
  // ---------- ignition / control ----------
  sparkPlug: {
    name: 'Spark plug', system: 'ignition',
    what: 'Ignites the compressed air-fuel mixture in petrol engines.',
    how: 'A coil produces 20,000–40,000 volts that jumps the gap between the electrodes slightly before TDC (ignition advance), so peak pressure occurs ~10–15° after TDC. On the SOHC single it really enters from the side of the head; here it is drawn over the camshaft.',
    material: 'Ceramic insulator, nickel/iridium/platinum electrodes.',
    failure: 'Fouled or worn plugs → misfire and hard starting.',
    fact: 'Ignition timing is adjustable in Controls — find the “MBT” timing that gives maximum torque.'
  },
  diInjector: {
    name: 'Direct (diesel) injector', system: 'ignition',
    what: 'Sprays diesel straight into the combustion chamber at extreme pressure.',
    how: 'A common-rail pump keeps fuel at up to ~2,000 bar. The injector fires several times per cycle (pilot, main, post). The fuel ignites by itself in the hot compressed air — no spark needed.',
    material: 'Hardened steel with piezo or solenoid actuator.',
    failure: 'Leaking or sticking injectors → smoke, knocking, rough idle.',
    fact: 'Nozzle holes are smaller than a human hair (~0.1 mm).'
  },
  glowPlug: {
    name: 'Glow plug', system: 'ignition',
    what: 'Electric heater that helps a cold diesel start.',
    how: 'Glows red-hot for a few seconds before and during cranking; once the engine is warm, compression alone is enough.',
    material: 'Ceramic or metal sheathed heating element.',
    failure: 'Failed glow plugs → hard cold starts and white smoke.',
    fact: 'The coil symbol on a diesel dashboard is the glow-plug light.'
  },
  ecu: {
    name: 'ECU (engine control unit)', system: 'ignition', drawn: false,
    what: 'The engine’s computer.',
    how: 'Reads sensors (crank position, throttle, air flow/MAP, oxygen, temperature, knock) and controls injectors, ignition timing, idle air and more, thousands of times per second. The idle controller in this sim is a simple version of an ECU function.',
    material: 'Electronics.',
    failure: 'Faulty sensors trigger the check-engine light.',
    fact: 'A modern ECU makes tens of thousands of decisions every second.'
  },
  ignitionCoil: {
    name: 'Ignition coil', system: 'ignition', drawn: false,
    what: 'Transformer that turns 12 V into the high voltage for the spark.',
    how: 'Current builds a magnetic field in the primary winding; when the ECU switches it off, the collapsing field induces tens of kilovolts in the secondary winding.',
    material: 'Copper windings around an iron core.',
    failure: 'Cracked coil → misfire under load.',
    fact: 'Many engines use a “coil-on-plug”: one coil sitting directly on each spark plug.'
  },
  // ---------- exhaust ----------
  exhaustHeader: {
    name: 'Exhaust header', system: 'exhaust',
    what: 'Pipe(s) carrying exhaust gas away from each port.',
    how: 'Length and diameter are tuned so a negative pressure wave returns during valve overlap, helping suck exhaust out and fresh charge in.',
    material: 'Stainless steel or titanium.',
    failure: 'Cracks and leaks (ticking sound).',
    fact: '4-into-2-into-1 header designs are tuned for a broad torque curve.'
  },
  catalyst: {
    name: 'Catalytic converter', system: 'exhaust', drawn: false,
    what: 'Cleans exhaust gases.',
    how: 'Platinum, palladium and rhodium on a ceramic honeycomb convert CO, HC and NOx into CO₂, H₂O and N₂. Diesels add a particulate filter (DPF) and often SCR with AdBlue.',
    material: 'Ceramic/metal substrate with precious-metal coating.',
    failure: 'Contaminated by oil or misfires → rattling, blockage.',
    fact: 'It only works properly above ~250–300 °C.'
  },
  muffler: {
    name: 'Silencer / muffler', system: 'exhaust', drawn: false,
    what: 'Reduces exhaust noise.',
    how: 'Chambers, perforated tubes and packing absorb and cancel pressure pulses.',
    material: 'Steel, stainless, titanium, carbon-fibre.',
    failure: 'Blown packing → louder, raspier exhaust.',
    fact: 'The firing interval is what you hear — try the 90° V-twin vs inline-4 with sound on.'
  },
  // ---------- two-stroke ----------
  transferPort: {
    name: 'Transfer port & duct', system: 'twostroke',
    what: 'Channel from the crankcase to a window in the cylinder wall.',
    how: 'When the descending piston uncovers the transfer port, pressurised fresh mixture rushes from the crankcase into the cylinder, pushing out the remaining exhaust gas (“scavenging”).',
    material: 'Cast into the cylinder.',
    failure: 'Poorly shaped ports let fresh charge escape straight out of the exhaust (“short-circuiting”).',
    fact: 'Modern 2-strokes use 5–7 transfer ports aimed to loop the charge around the cylinder.'
  },
  exhaustPort2T: {
    name: '2-stroke exhaust port', system: 'twostroke',
    what: 'Window in the cylinder wall that the piston uncovers near the end of the power stroke.',
    how: 'It opens before the transfer ports so cylinder pressure falls below crankcase pressure first. Its height determines the engine’s character: a high port = peaky high-rpm power.',
    material: 'Cast into the cylinder.',
    failure: 'Carbon build-up restricts flow.',
    fact: 'Power valves vary the effective port height with rpm.'
  },
  reedValve: {
    name: 'Reed valve', system: 'twostroke',
    what: 'One-way flap valve between the carburettor and crankcase.',
    how: 'When the rising piston creates vacuum in the crankcase, the thin reed petals bend open and mixture flows in. When the piston descends, pressure closes them so mixture cannot escape back out.',
    material: 'Spring steel, glass fibre or carbon fibre petals on a rubber-coated block.',
    failure: 'Chipped/fatigued reeds → poor low-rpm running.',
    fact: 'Before reeds, 2-strokes used the piston skirt (piston-port) or a rotary disc valve to time the intake.'
  },
  expansionChamber: {
    name: 'Expansion chamber', system: 'twostroke',
    what: 'The fat, tuned exhaust pipe of a 2-stroke.',
    how: 'The diverging cone sends a suction wave back that helps empty the cylinder; then the converging cone reflects a pressure wave that arrives just before the exhaust port closes, pushing escaped fresh mixture back into the cylinder — a kind of free supercharging.',
    material: 'Thin welded steel.',
    failure: 'Dents shift the tuning and reduce power.',
    fact: 'Engine power can drop by a third with a straight pipe instead of a tuned chamber.'
  },
  // ---------- lubrication ----------
  oilSump: {
    name: 'Oil sump (pan)', system: 'lube',
    what: 'Reservoir at the bottom of the engine that holds the oil.',
    how: 'Oil drains back here after lubricating the engine and is picked up again by the pump. Dry-sump engines store oil in a separate tank.',
    material: 'Pressed steel or cast aluminium.',
    failure: 'A punctured sump loses oil fast — catastrophic engine damage.',
    fact: '2-strokes have no sump: oil is premixed with fuel (or injected) and burned.'
  },
  oil: {
    name: 'Engine oil', system: 'lube',
    what: 'Lubricates, cools, cleans and seals.',
    how: 'Forms a film in bearings, carries heat away from the pistons and holds dirt in suspension until it is filtered out.',
    material: 'Mineral or synthetic base oil + additive package.',
    failure: 'Old, thin or low oil → wear and bearing failure.',
    fact: 'Motorcycle oils (JASO MA) avoid friction modifiers because the clutch runs in the same oil.'
  },
  oilPump: {
    name: 'Oil pump & pickup', system: 'lube',
    what: 'Pressurises oil and sends it around the engine.',
    how: 'A gear or rotor pump draws oil through a strainer and pushes it through the filter to the main gallery, crank bearings, cams and more at 2–5 bar.',
    material: 'Aluminium / steel gears.',
    failure: 'Low pressure warning light: stop immediately!',
    fact: 'Some modern pumps vary their output to save fuel.'
  },
  // ---------- cooling ----------
  waterJacket: {
    name: 'Water jacket (coolant)', system: 'cooling',
    what: 'Passages around the cylinders and in the head filled with coolant.',
    how: 'A water pump circulates coolant (water + glycol) to carry heat to the radiator. The thermostat keeps the engine at ~90 °C.',
    material: 'Cast-in passages.',
    failure: 'Leaks, pump failure or a stuck thermostat cause overheating.',
    fact: 'Roughly a third of fuel energy ends up in the cooling system.'
  },
  fins: {
    name: 'Cooling fins', system: 'cooling',
    what: 'Thin metal ribs that increase surface area for air cooling.',
    how: 'Air flowing past the moving motorcycle carries heat away. Simple, light and cheap, but temperature control is less precise than liquid cooling.',
    material: 'Part of the aluminium cylinder and head castings.',
    failure: 'Overheating in slow traffic.',
    fact: 'Many air-cooled engines also use the oil as a coolant (“oil-cooled”).'
  },
  radiator: {
    name: 'Radiator, pump & thermostat', system: 'cooling', drawn: false,
    what: 'Rejects engine heat to the air.',
    how: 'Hot coolant passes through thin tubes with fins; a fan helps at low speed. The thermostat stays closed until the engine is warm.',
    material: 'Aluminium core, plastic tanks.',
    failure: 'Blocked or leaking radiator → overheating.',
    fact: 'Pressurising the system raises the coolant boiling point to ~125 °C.'
  },
  // ---------- ancillaries ----------
  flywheel: {
    name: 'Flywheel', system: 'ancillary', drawn: false,
    what: 'Heavy disc on the crankshaft that stores rotational energy.',
    how: 'Carries the engine through the non-power strokes and smooths out the pulses. Engines with few cylinders need more flywheel. The “inertia” value of each preset includes it.',
    material: 'Steel/cast iron; dual-mass flywheels in modern cars.',
    failure: 'Dual-mass flywheel wear causes rattles at idle.',
    fact: 'A lighter flywheel makes an engine rev faster but idle less smoothly.'
  },
  starter: {
    name: 'Starter motor', system: 'ancillary', drawn: false,
    what: 'Electric motor that cranks the engine to start it.',
    how: 'Engages a ring gear on the flywheel and spins the engine at ~200–300 rpm until combustion takes over. Press “Start” in the controls to see it.',
    material: 'DC motor with solenoid.',
    failure: 'Clicking but no cranking → flat battery or bad solenoid.',
    fact: 'Kick-starters do the same job with your leg.'
  },
  alternator: {
    name: 'Alternator / stator', system: 'ancillary', drawn: false,
    what: 'Generates electricity and charges the battery.',
    how: 'Belt- or crank-driven. On motorcycles a stator sits inside a rotor on the end of the crank.',
    material: 'Copper windings, magnets.',
    failure: 'Battery warning light, dim lights.',
    fact: 'It can absorb several horsepower at full load.'
  },
  balanceShaft: {
    name: 'Balance shaft', system: 'ancillary', drawn: false,
    what: 'Counter-rotating weighted shaft to cancel vibration.',
    how: 'Inline-4s have secondary vibration at twice crank speed; singles and parallel twins have primary vibration. A balance shaft spins with an offset weight to cancel it.',
    material: 'Steel.',
    failure: 'Wrong timing makes vibration worse.',
    fact: 'The 90° V-twin is in perfect primary balance — no balance shaft needed.'
  },
  turbo: {
    name: 'Turbocharger', system: 'ancillary', drawn: false,
    what: 'Exhaust-driven compressor that forces more air in.',
    how: 'Exhaust spins a turbine which drives a compressor on the same shaft. More air means more fuel can be burned — more power from a small engine. Almost all car diesels are turbocharged.',
    material: 'Nickel super-alloy turbine, aluminium compressor.',
    failure: 'Oil starvation destroys turbo bearings.',
    fact: 'Turbo shafts spin at over 200,000 rpm.'
  },
  clutch: {
    name: 'Clutch & gearbox', system: 'ancillary', drawn: false,
    what: 'Connects the engine to the wheels and changes ratios.',
    how: 'The clutch lets you disconnect drive; the gearbox multiplies torque so the engine can stay in its useful rpm range. The “Load” slider acts like a dyno brake instead of a vehicle.',
    material: 'Steel gears, friction plates.',
    failure: 'Slipping clutch, crunching gears.',
    fact: 'Motorcycles use sequential gearboxes: 1-N-2-3-4-5-6.'
  },
};

export function partIdsForEngine(def) {
  const four = def.cycle === 4;
  const common = ['crankshaft', 'counterweight', 'conrod', 'rodBearing', 'piston', 'rings', 'wristPin', 'block', 'cylinder', 'crankcase', 'combustionChamber', 'head', 'headGasket', 'airFilter', 'throttle', 'intakeManifold', 'sparkPlug'];
  const ids = new Set(common);
  if (four) ['camCover', 'intakePort', 'exhaustPort', 'intakeValve', 'exhaustValve', 'valveSpring', 'valveGuide', 'camshaft', 'camSprocket', 'timingChain', 'crankSprocket', 'exhaustHeader', 'oilSump', 'oil', 'oilPump'].forEach(i => ids.add(i));
  if (four && def.valvetrain === 'SOHC') ids.add('rocker'); else if (four) ids.add('bucket');
  if (!four) ['transferPort', 'exhaustPort2T', 'reedValve', 'expansionChamber'].forEach(i => ids.add(i));
  if (def.induction === 'carb') ids.add('carburetor');
  if (def.induction === 'efi') ids.add('injector');
  if (def.fuel === 'diesel') { ids.delete('sparkPlug'); ids.delete('throttle'); ids.add('diInjector'); ids.add('glowPlug'); }
  if (def.cooling === 'liquid') ids.add('waterJacket'); else ids.add('fins');
  return ids;
}

// Guided lessons and quiz. Each lesson step can drive the simulator via `act`.
// act: { engine, speed, theta, part, play, throttle, autoAdvance, advance, cr, focus, tab, load, labels }
export const LESSONS = [
  {
    id: 'basics', title: '1 · What is an engine?', level: 'Beginner',
    steps: [
      { h: 'Chemical energy → motion', p: 'An internal-combustion engine burns fuel mixed with air <em>inside</em> a sealed cylinder. The burning gas gets very hot, its pressure shoots up, and it pushes a <b>piston</b> down. A <b>connecting rod</b> turns that push into rotation of the <b>crankshaft</b> — which ultimately turns the wheels.', act: { engine: 'single4t', speed: 0.02, play: true, part: 'piston', throttle: 0 } },
      { h: 'The slider-crank', p: 'Watch how the piston speeds up and slows down: it stops completely at the top (<b>TDC</b> – top dead centre) and bottom (<b>BDC</b>). The distance between them is the <b>stroke</b>; the cylinder diameter is the <b>bore</b>.', act: { part: 'conrod' } },
      { h: 'Displacement', p: 'Displacement (capacity) = π/4 × bore² × stroke × number of cylinders. This single is 57.3 mm × 57.8 mm ≈ 149 cc. Change bore and stroke in <b>Controls</b> to see the number update.', act: { part: 'cylinder' } },
      { h: 'Try it', p: 'Press the <b>Data</b> tab to see the live torque and power, then open the throttle. Click any part in the drawing to read about it.', act: { speed: 1, part: null } },
    ]
  },
  {
    id: 'fourstroke', title: '2 · The four-stroke cycle', level: 'Beginner',
    steps: [
      { h: 'Suck, squeeze, bang, blow', p: 'A four-stroke engine needs <b>two full crank revolutions (720°)</b> to complete one cycle. Each up or down movement of the piston is a “stroke”. Let’s go slowly.', act: { engine: 'single4t', speed: 0.01, theta: 0, play: false, part: 'combustionChamber', throttle: 0.3 } },
      { h: '① Intake (0–180°)', p: 'The piston moves down with the <b>intake valve</b> open. Air–fuel mixture (blue) is drawn in from the carburettor through the intake port.', act: { theta: 0, part: 'intakeValve', play: true } },
      { h: '② Compression (180–360°)', p: 'Both valves close and the piston rises, squeezing the mixture to about 1/10th of its volume. Pressure and temperature rise.', act: { theta: 200, part: 'combustionChamber', play: true } },
      { h: '③ Power (360–540°)', p: 'Just before TDC the <b>spark plug</b> fires. The flame spreads (yellow/orange), pressure peaks at 40–80 bar and drives the piston down. This is the only stroke that produces work.', act: { theta: 330, part: 'sparkPlug', play: true } },
      { h: '④ Exhaust (540–720°)', p: 'The <b>exhaust valve</b> opens and the rising piston pushes burnt gas (grey) out. Then the cycle starts again.', act: { theta: 520, part: 'exhaustValve', play: true } },
      { h: 'Half-speed camshaft', p: 'Because each valve opens once every two revolutions, the <b>camshaft</b> turns at half crank speed. Compare the red marks on the crank and cam sprockets.', act: { part: 'camSprocket', speed: 0.02 } },
    ]
  },
  {
    id: 'valvetiming', title: '3 · Valve timing & overlap', level: 'Intermediate',
    steps: [
      { h: 'Valves don’t open at TDC/BDC', p: 'Gas has inertia. The intake valve opens <b>before</b> TDC and closes well <b>after</b> BDC so the moving air keeps packing in. The exhaust opens <b>before</b> BDC to blow down pressure early.', act: { engine: 'i4petrol', tab: 'data', focus: 0, speed: 0.01, play: true, part: 'camshaft' } },
      { h: 'Overlap', p: 'Near TDC between exhaust and intake strokes, <b>both valves are open</b> at once. The outgoing exhaust helps pull in the fresh charge. Look at the valve-timing circle in the <b>Data</b> tab — the blue (intake) and grey (exhaust) arcs overlap at the top.', act: { theta: 690 } },
      { h: 'Experiment', p: 'In <b>Controls → Valve timing</b>, increase intake closing (IVC). Watch the peak-power rpm rise while low-rpm torque falls — this is why race cams idle roughly. Variable valve timing (VVT) gives the best of both.', act: { tab: 'controls', speed: 1 } },
    ]
  },
  {
    id: 'ignition', title: '4 · Ignition timing & knock', level: 'Intermediate',
    steps: [
      { h: 'Why fire before TDC?', p: 'Combustion takes time (~2 ms). To get peak pressure about 10–15° after TDC, the spark must fire early — this is <b>ignition advance</b>. The faster the engine spins, the more advance is needed.', act: { engine: 'i4petrol', throttle: 1, load: 0.8, tab: 'data', speed: 1, autoAdvance: true } },
      { h: 'Find MBT', p: 'Turn <b>Auto advance off</b> (Controls) and sweep the advance slider. Torque rises then falls: the peak is “MBT” — minimum advance for best torque. Too little advance wastes energy out the exhaust; too much fights the rising piston.', act: { autoAdvance: false, advance: 10, tab: 'controls' } },
      { h: 'Knock', p: 'With lots of advance and high compression, the unburnt mixture can explode spontaneously — <b>knock</b> (pinging). The sim shows a KNOCK warning. Real ECUs use a knock sensor to retard timing instantly.', act: { advance: 45, cr: 13 } },
    ]
  },
  {
    id: 'cr', title: '5 · Compression ratio & efficiency', level: 'Intermediate',
    steps: [
      { h: 'Squeeze more, get more', p: 'Compression ratio (CR) = (swept volume + clearance volume) / clearance volume. Ideal Otto-cycle efficiency is <b>η = 1 − 1/CR<sup>γ−1</sup></b>. At CR 10 that is ~60% ideal (real engines reach 30–40%).', act: { engine: 'single4t', tab: 'controls', speed: 1, throttle: 1 } },
      { h: 'Try it', p: 'Move the <b>Compression ratio</b> slider and watch the theoretical efficiency and the P–V loop (Data tab). Higher CR → taller, fatter loop → more work. Petrol engines are limited by knock to ~10–13:1; diesels need 15–22:1 to self-ignite.', act: { cr: 12 } },
    ]
  },
  {
    id: 'twostroke', title: '6 · Two-stroke engines', level: 'Intermediate',
    steps: [
      { h: 'Power every revolution', p: 'A two-stroke completes its cycle in <b>360°</b>. It has no valves or camshaft — the <b>piston</b> opens and closes ports in the cylinder wall.', act: { engine: 'single2t', speed: 0.01, theta: 300, play: true, throttle: 0.4, part: null } },
      { h: 'Upstroke: compression + intake', p: 'As the piston rises it compresses the charge above it, and at the same time creates vacuum in the sealed <b>crankcase</b>, sucking fresh mixture through the <b>reed valve</b>.', act: { theta: 270, part: 'reedValve' } },
      { h: 'Downstroke: power + transfer', p: 'After the spark, the piston is driven down. First it uncovers the <b>exhaust port</b> (blowdown), then the <b>transfer port</b>: pressurised mixture from the crankcase rushes in and pushes out the remaining exhaust.', act: { theta: 60, part: 'transferPort' } },
      { h: 'The tuned pipe', p: 'The <b>expansion chamber</b> sends pressure waves back to the port: first a suction wave to help scavenging, then a plugging wave to stop fresh charge escaping. Watch the glowing pulse.', act: { part: 'expansionChamber' } },
    ]
  },
  {
    id: 'diesel', title: '7 · Diesel vs petrol', level: 'Intermediate',
    steps: [
      { h: 'Compression ignition', p: 'A diesel compresses <b>air only</b> to ~17:1 — so hot (500–700 °C) that fuel ignites by itself the moment it is injected. There is no spark plug.', act: { engine: 'i4diesel', focus: 0, speed: 0.01, theta: 300, play: true, part: 'diInjector', throttle: 0.4 } },
      { h: 'No throttle', p: 'Diesels breathe freely at all times. The accelerator only changes how much fuel is injected (a leaner or richer mixture). No throttle means no pumping losses — one reason diesels are efficient.', act: { part: 'intakeManifold' } },
      { h: 'Torque, not revs', p: 'Look at the curve in the Data tab: peak torque arrives low (~2000 rpm) and the engine is limited to under 5000 rpm by slower combustion and heavier parts.', act: { tab: 'data', speed: 1 } },
    ]
  },
  {
    id: 'multi', title: '8 · Multi-cylinder engines & firing order', level: 'Intermediate',
    steps: [
      { h: 'Why more cylinders?', p: 'Smaller cylinders can rev higher and multiple power strokes overlap, so torque is delivered more smoothly. Compare the <b>gas-torque trace</b> in the Data tab for a single and an inline-4.', act: { engine: 'single4t', tab: 'data', speed: 1, throttle: 0.5 } },
      { h: 'Inline-4: 1-3-4-2', p: 'An inline-4 fires every 180° in the order 1-3-4-2. Watch the stroke labels above each cylinder: at any time one cylinder is on each stroke.', act: { engine: 'i4petrol', speed: 0.01, play: true, focus: -1 } },
      { h: 'Twins & character', p: 'The 90° V-twin and 270° parallel twin fire at uneven intervals (270° then 450°). Turn the sound on and compare them with the inline-4’s even hum.', act: { engine: 'vtwin90', speed: 1, throttle: 0.2 } },
    ]
  },
  {
    id: 'torque', title: '9 · Torque vs power', level: 'Beginner',
    steps: [
      { h: 'Torque is twist, power is rate', p: 'Torque is the turning force on the crank (Nm). Power is how fast work is done: <b>P (kW) = torque (Nm) × rpm ÷ 9549</b>. An engine can make big torque at low rpm but more power at high rpm.', act: { engine: 'twin270', tab: 'data', speed: 1 } },
      { h: 'Use the dyno', p: 'Set throttle to 100% and use the <b>Load</b> slider (a dyno brake) to hold the engine at different speeds. Watch the yellow dot move along the torque and power curves.', act: { throttle: 1, load: 0.6, tab: 'controls' } },
    ]
  },
  {
    id: 'bore', title: '10 · Bore, stroke & rod ratio', level: 'Advanced',
    steps: [
      { h: 'Oversquare vs undersquare', p: '<b>Oversquare</b> (bore > stroke) engines like the 90° V-twin have room for big valves and low piston speed, so they rev high. <b>Undersquare</b> (long-stroke) engines make strong low-rpm torque.', act: { engine: 'vtwin90', tab: 'controls', speed: 1 } },
      { h: 'Piston speed limit', p: 'Mean piston speed = 2 × stroke × rpm / 60. Most engines are limited to about 20–25 m/s by friction and stress. See the live value in the Data tab.', act: { tab: 'data', throttle: 1 } },
      { h: 'Rod ratio', p: 'A shorter connecting rod (relative to stroke) makes the piston accelerate harder near TDC and increases side-thrust on the cylinder wall. Try changing it in Controls and watch the rod angle.', act: { tab: 'controls', speed: 0.02 } },
    ]
  },
  {
    id: 'support', title: '11 · Lubrication, cooling & valvetrain', level: 'Beginner',
    steps: [
      { h: 'Oil system', p: 'The <b>oil pump</b> picks up oil from the <b>sump</b> and forces it through the filter to the crank bearings, cams and pistons. Oil also cools the pistons from below.', act: { engine: 'i4petrol', focus: 0, part: 'oilPump', speed: 0.05, play: true } },
      { h: 'Liquid cooling', p: 'Coolant flows through the <b>water jacket</b> around the cylinders and head, then to the radiator. Compare the air-cooled single: its <b>fins</b> shed heat directly into the air.', act: { part: 'waterJacket' } },
      { h: 'Valve springs', p: 'The cam only <em>opens</em> a valve; a stiff <b>spring</b> closes it. At very high rpm the spring can’t keep up and the valve “floats”.', act: { engine: 'single4t', part: 'valveSpring', speed: 0.02 } },
    ]
  },
];

export const QUIZ = [
  { q: 'How many crankshaft revolutions does a four-stroke engine need for one complete cycle?', a: ['One', 'Two', 'Four', 'Half'], c: 1, why: 'Four strokes × 180° = 720° = two revolutions.' },
  { q: 'At what speed does the camshaft of a four-stroke turn?', a: ['Same as the crank', 'Twice crank speed', 'Half crank speed', 'It depends on rpm'], c: 2, why: 'Each valve opens once per cycle (two revolutions), so the cam turns once every two crank revolutions.' },
  { q: 'Which stroke produces work?', a: ['Intake', 'Compression', 'Power', 'Exhaust'], c: 2, why: 'Only the power (expansion) stroke pushes the piston down with high pressure.' },
  { q: 'What ignites the fuel in a diesel engine?', a: ['Spark plug', 'Glow plug, always', 'Heat of compressed air', 'Hot exhaust valve'], c: 2, why: 'Compression to ~17:1 heats the air above the fuel’s auto-ignition temperature. Glow plugs only help cold starts.' },
  { q: 'Why does the spark fire before TDC?', a: ['To reduce emissions', 'Combustion takes time to build pressure', 'To help the starter motor', 'To open the valves'], c: 1, why: 'The flame needs a few milliseconds, so it starts early to peak just after TDC.' },
  { q: 'What does a two-stroke engine use instead of valves?', a: ['Ports in the cylinder wall', 'A rotary camshaft', 'Hydraulic lifters', 'Nothing — it is sealed'], c: 0, why: 'The piston uncovers exhaust and transfer ports; a reed valve controls crankcase intake.' },
  { q: 'Valve overlap means…', a: ['Both valves closed at BDC', 'Intake and exhaust valves both open near TDC', 'The valves touch each other', 'Two cams on one valve'], c: 1, why: 'Around the exhaust/intake TDC both valves are briefly open to help scavenging.' },
  { q: 'What is the firing order of a typical inline-4?', a: ['1-2-3-4', '1-3-4-2', '1-4-2-3', '4-3-2-1'], c: 1, why: '1-3-4-2 (or 1-2-4-3) gives even 180° spacing with a flat-plane crank.' },
  { q: 'Power (kW) is equal to…', a: ['Torque × rpm / 9549', 'Torque / rpm', 'Displacement × rpm', 'Torque × bore'], c: 0, why: 'P = T·ω, and with rpm that becomes T × rpm / 9549.' },
  { q: 'Raising compression ratio generally…', a: ['Lowers efficiency', 'Increases efficiency but risks knock', 'Has no effect', 'Only matters for diesels'], c: 1, why: 'η_Otto = 1 − 1/CR^(γ−1). Higher CR = higher efficiency until knock limits it.' },
  { q: 'What does the throttle in a petrol engine control?', a: ['Fuel pressure', 'Amount of air entering', 'Spark voltage', 'Oil flow'], c: 1, why: 'The butterfly restricts air flow; fuel is then metered to match the air.' },
  { q: 'The main job of piston rings is to…', a: ['Cool the spark plug', 'Seal compression and control oil', 'Balance the crankshaft', 'Drive the camshaft'], c: 1, why: 'Compression rings seal gas pressure; the oil ring scrapes oil back down.' },
  { q: 'What do counterweights on a crankshaft do?', a: ['Store fuel', 'Balance rotating mass to reduce vibration', 'Pump oil', 'Make the engine heavier for traction'], c: 1, why: 'They offset the crankpin, rod big-end and part of the piston mass.' },
  { q: 'An engine with bore larger than stroke is called…', a: ['Undersquare', 'Square', 'Oversquare', 'Long-stroke'], c: 2, why: 'Oversquare engines (e.g. the 90° V-twin: 100 × 61.2 mm) favour high rpm.' },
  { q: 'In a two-stroke, fresh charge is pre-compressed in the…', a: ['Exhaust pipe', 'Crankcase', 'Cylinder head', 'Fuel tank'], c: 1, why: 'The sealed crankcase works as a pump driven by the underside of the piston.' },
  { q: 'Why do 90° V-twins and 270° parallel twins sound “lumpy”?', a: ['Uneven firing intervals', 'They have fewer valves', 'They run on diesel', 'Loose timing chains'], c: 0, why: 'They fire at 270° then 450° intervals instead of evenly.' },
];

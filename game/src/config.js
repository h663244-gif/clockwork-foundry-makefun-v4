// Clockwork Foundry: level definitions, palette and tuning.
// One clear job: every number that shapes difficulty or look lives here.
export const FOUNDRY_LEVELS = [
  { name: 'Boiler Room', size: 9, cogs: 3, vents: 3, gates: 1, seed: 4101 },
  { name: 'Gear Hall', size: 11, cogs: 4, vents: 4, gates: 2, seed: 4102 },
  { name: 'Steam Gallery', size: 13, cogs: 4, vents: 5, gates: 2, seed: 4103 },
  { name: 'Piston Yard', size: 15, cogs: 5, vents: 6, gates: 3, seed: 4104 },
  { name: 'Furnace Deep', size: 17, cogs: 6, vents: 7, gates: 3, seed: 4105 },
  { name: 'The Great Forge', size: 19, cogs: 7, vents: 8, gates: 4, seed: 4106 },
];

export const FOUNDRY_PALETTE = {
  page: '#14100a',
  panel: '#241c10',
  panelEdge: '#8a6a2f',
  brass: '#d9a441',
  brassBright: '#ffd97a',
  copper: '#b56a35',
  iron: '#2b241a',
  wall: '#171208',
  wallTop: '#4a3a1c',
  floor: '#332918',
  floorAlt: '#3b2f1c',
  floorEdge: '#57451f',
  ink: '#f3e6c2',
  dim: '#bfa87a',
  steam: '#e8e4d8',
  exit: '#7dffb0',
  exitDoor: '#1f7a4d',
  danger: '#ff6a4d',
  cog: '#ffcf5e',
  gateOpen: '#7dffb0',
  gateShut: '#ff8a5e',
};

export const FOUNDRY_TUNING = {
  startPressure: 100,
  bumpCost: 4,
  gateBumpCost: 8,
  cogPressure: 14,
  hintPenaltySeconds: 5,
  hintShowMs: 5000,
  gearPeriodMs: 4200,
  gearOpenMs: 2100,
  ventPeriodMs: 3200,
  ventBurstMs: 1300,
  revealRadius: 2,
  walkMsPerCell: 130,
  slideMs: 140,
};

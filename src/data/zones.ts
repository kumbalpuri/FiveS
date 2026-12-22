import {
  CapaTicket,
  CustomChecklistPrompts,
  FiveSChecklistItem,
  PlantUser,
  ShiftCode,
  SubLineConfig,
  TatMetrics,
  ZoneConfig,
  ZoneId,
} from '../types/audit';

export const GENERATED_ASSETS = {
  goldenMf1: '/src/assets/images/golden_mf1_pumps_1797352880260.jpg',
  goldenMf2: '/src/assets/images/golden_mf2_egr_actuators_1797352881723.jpg',
  goldenMf3: '/src/assets/images/golden_mf3_etb_esd_1797352882201.jpg',
  goldenMach: '/src/assets/images/golden_machining_cnc_1797352883330.jpg',
  beforeCnc: '/src/assets/images/before_cnc_coolant_clutter_1797352886086.jpg',
  afterCnc: '/src/assets/images/after_cnc_coolant_clean_1797352884771.jpg',
} as const;

export const SHIFT_INFO: Record<ShiftCode, { label: string; window: string; endHour: number; endMinute: number }> = {
  A: { label: 'Shift A', window: '06:00 – 14:30', endHour: 14, endMinute: 30 },
  B: { label: 'Shift B', window: '14:30 – 22:30', endHour: 22, endMinute: 30 },
  C: { label: 'Shift C', window: '22:30 – 06:00', endHour: 6, endMinute: 0 },
};

export const COORDINATOR_5S_OWNER = 'Anand Kulkarni (5S Coordinator · App Owner)';

export const SHIFT_SUPERVISORS: Record<ShiftCode, string> = {
  A: 'Prakash Shinde (Shift A Supervisor · Verifier)',
  B: 'Manoj Kale (Shift B Supervisor · Verifier)',
  C: 'Kiran Jadhav (Shift C Supervisor · Verifier)',
};

export const MF_MANAGERS: Record<ZoneId, string> = {
  MF1: 'Vikram Patil (MF1 Manager)',
  MF2: 'Deepak Joshi (MF2 Manager)',
  MF3: 'Harish Rao (MF3 Manager)',
  MACH: 'Suresh Deshmukh (Machining Manager)',
};

export const PLANT_USERS: PlantUser[] = [
  { name: COORDINATOR_5S_OWNER, role: 'COORDINATOR_5S', roleLabel: '5S Coordinator (App Owner)' },
  { name: 'Plant Head (Command)', role: 'PLANT_HEAD', roleLabel: 'Plant Head' },

  // Minifactory Managers
  { name: MF_MANAGERS.MF1, role: 'MF_MANAGER', roleLabel: 'MF1 Manager', zoneId: 'MF1' },
  { name: MF_MANAGERS.MF2, role: 'MF_MANAGER', roleLabel: 'MF2 Manager', zoneId: 'MF2' },
  { name: MF_MANAGERS.MF3, role: 'MF_MANAGER', roleLabel: 'MF3 Manager', zoneId: 'MF3' },
  { name: MF_MANAGERS.MACH, role: 'MF_MANAGER', roleLabel: 'Machining Manager', zoneId: 'MACH' },

  // Shift Supervisors (Verifiers per shift)
  { name: SHIFT_SUPERVISORS.A, role: 'SHIFT_SUPERVISOR', roleLabel: 'Shift A Verifier', shift: 'A' },
  { name: SHIFT_SUPERVISORS.B, role: 'SHIFT_SUPERVISOR', roleLabel: 'Shift B Verifier', shift: 'B' },
  { name: SHIFT_SUPERVISORS.C, role: 'SHIFT_SUPERVISOR', roleLabel: 'Shift C Verifier', shift: 'C' },

  // Minifactory Shift Team Leaders (Responsible for closure in their MF & Shift)
  { name: 'Rajesh Deshmukh (TL · MF1 Sh A)', role: 'TEAM_LEADER', roleLabel: 'MF1 Shift A TL', zoneId: 'MF1', shift: 'A' },
  { name: 'Sandeep Kulkarni (TL · MF1 Sh B)', role: 'TEAM_LEADER', roleLabel: 'MF1 Shift B TL', zoneId: 'MF1', shift: 'B' },
  { name: 'Vivek More (TL · MF1 Sh C)', role: 'TEAM_LEADER', roleLabel: 'MF1 Shift C TL', zoneId: 'MF1', shift: 'C' },

  { name: 'Anil Sharma (TL · MF2 Sh A)', role: 'TEAM_LEADER', roleLabel: 'MF2 Shift A TL', zoneId: 'MF2', shift: 'A' },
  { name: 'Pradeep Nair (TL · MF2 Sh B)', role: 'TEAM_LEADER', roleLabel: 'MF2 Shift B TL', zoneId: 'MF2', shift: 'B' },
  { name: 'Rohan Sawant (TL · MF2 Sh C)', role: 'TEAM_LEADER', roleLabel: 'MF2 Shift C TL', zoneId: 'MF2', shift: 'C' },

  { name: 'Meena Krishnan (TL · MF3 Sh A)', role: 'TEAM_LEADER', roleLabel: 'MF3 Shift A TL', zoneId: 'MF3', shift: 'A' },
  { name: 'Kavita Nair (TL · MF3 Sh B)', role: 'TEAM_LEADER', roleLabel: 'MF3 Shift B TL', zoneId: 'MF3', shift: 'B' },
  { name: 'Sanjay Gokhale (TL · MF3 Sh C)', role: 'TEAM_LEADER', roleLabel: 'MF3 Shift C TL', zoneId: 'MF3', shift: 'C' },

  { name: 'Mahesh Pawar (TL · CNC Sh A)', role: 'TEAM_LEADER', roleLabel: 'CNC Shift A TL', zoneId: 'MACH', shift: 'A' },
  { name: 'Nitin Jadhav (TL · CNC Sh B)', role: 'TEAM_LEADER', roleLabel: 'CNC Shift B TL', zoneId: 'MACH', shift: 'B' },
  { name: 'Amit Bhosale (TL · CNC Sh C)', role: 'TEAM_LEADER', roleLabel: 'CNC Shift C TL', zoneId: 'MACH', shift: 'C' },

  // Auditors / Random Audit Initiators
  { name: 'Sunil Verma (Quality Auditor)', role: 'AUDITOR_INITIATOR', roleLabel: 'Auditor / Initiator' },
  { name: 'Pooja Deshpande (Safety Auditor)', role: 'AUDITOR_INITIATOR', roleLabel: 'Auditor / Initiator' },
  { name: 'Ramesh Iyer (Maintenance Lead)', role: 'AUDITOR_INITIATOR', roleLabel: 'Auditor / Initiator' },
];

export const PLANT_PERSONNEL: string[] = PLANT_USERS.map((u) => u.name);

export function getUserRoleMeta(name: string): PlantUser {
  return (
    PLANT_USERS.find((u) => u.name === name) || {
      name,
      role: 'AUDITOR_INITIATOR',
      roleLabel: 'Plant Initiator',
    }
  );
}

/**
 * 28 authentic plant floor zones/cells mapped onto a 760 x 630 architectural factory layout
 */
export const PRODUCTION_ZONES: ZoneConfig[] = [
  {
    id: 'MF1',
    shortName: 'MF1',
    name: 'MF1 - Pumps',
    lines: 'Lines 1 to 4, Block Stock, Test & Yard',
    mfManager: MF_MANAGERS.MF1,
    shiftTeamLeaders: {
      A: 'Rajesh Deshmukh (TL · MF1 Sh A)',
      B: 'Sandeep Kulkarni (TL · MF1 Sh B)',
      C: 'Vivek More (TL · MF1 Sh C)',
    },
    subLines: [
      { id: 'mf1-canopy', code: 'MF1 Canopy', name: 'MF1 Receiving Canopy', zoneId: 'MF1', defaultOwner: 'Rajesh Deshmukh (TL · MF1 Sh A)', mapRect: { x: 14, y: 14, w: 72, h: 326 } },
      { id: 'mf1-scrap', code: 'Scrap Yard', name: 'MF1 Red Scrap & Waste Bay', zoneId: 'MF1', defaultOwner: 'Rajesh Deshmukh (TL · MF1 Sh A)', mapRect: { x: 14, y: 344, w: 72, h: 52 } },
      { id: 'mf1-rm', code: 'Raw Mat Store', name: 'MF1 Raw Material Store', zoneId: 'MF1', defaultOwner: 'Rajesh Deshmukh (TL · MF1 Sh A)', mapRect: { x: 130, y: 18, w: 245, h: 156 } },
      { id: 'mf1-l1', code: 'MF1-L1', name: 'MF1 Pump Line 1', zoneId: 'MF1', defaultOwner: 'Rajesh Deshmukh (TL · MF1 Sh A)', mapRect: { x: 152, y: 246, w: 54, h: 56 } },
      { id: 'mf1-l2', code: 'MF1-L2', name: 'MF1 Pump Line 2', zoneId: 'MF1', defaultOwner: 'Rajesh Deshmukh (TL · MF1 Sh A)', mapRect: { x: 210, y: 246, w: 54, h: 56 } },
      { id: 'mf1-l3', code: 'MF1-L3', name: 'MF1 Pump Line 3', zoneId: 'MF1', defaultOwner: 'Sandeep Kulkarni (TL · MF1 Sh B)', mapRect: { x: 268, y: 246, w: 54, h: 56 } },
      { id: 'mf1-l4', code: 'MF1-L4', name: 'MF1 Pump Line 4', zoneId: 'MF1', defaultOwner: 'Sandeep Kulkarni (TL · MF1 Sh B)', mapRect: { x: 326, y: 246, w: 48, h: 56 } },
      { id: 'mf1-stock', code: 'Block Stock MF1', name: 'MF1 WIP Block Stock', zoneId: 'MF1', defaultOwner: 'Rajesh Deshmukh (TL · MF1 Sh A)', mapRect: { x: 356, y: 492, w: 54, h: 48 } },
      { id: 'mf1-locker', code: 'MF1 Lockers', name: 'MF1 Changeover & Lockers', zoneId: 'MF1', defaultOwner: 'Sandeep Kulkarni (TL · MF1 Sh B)', mapRect: { x: 100, y: 526, w: 248, h: 32 } },
    ],
    isEsdZone: false,
    goldenStandardPhoto: GENERATED_ASSETS.goldenMf1,
    goldenStandardCaption:
      'MF1 Golden Standard — Yellow demarcation lines, shadow board complete, blue WIP bins inside tape.',
    goldenStandardCues: [
      'Shadow board torque wrenches & gauges 100% hung',
      'Blue WIP bins strictly inside yellow floor lines',
      'Dry epoxy aisle, zero scrap or unlabelled cartons',
    ],
    criticalGateTitle: 'Critical Safety & Scrap Segregation Gate',
    criticalGateQuestion:
      'Walkways free of oil/coolant spills and all red rejection/scrap bins properly tagged and segregated?',
    criticalFailureBanner: 'CRITICAL SAFETY ALERT — OIL/SCRAP NON-COMPLIANCE (MF1)',
    mandatoryOverviewLabel: 'MF1 Yellow Lines & Shadow Board Overview',
    owners: [
      'Rajesh Deshmukh (TL · MF1 Sh A)',
      'Sandeep Kulkarni (TL · MF1 Sh B)',
      'Vivek More (TL · MF1 Sh C)',
      MF_MANAGERS.MF1,
    ],
  },
  {
    id: 'MF2',
    shortName: 'MF2',
    name: 'MF2 - EGR, Cooler & Actuators',
    lines: 'Actuator-1/2, EMEGR-1/2, Cooler & Dispatch',
    mfManager: MF_MANAGERS.MF2,
    shiftTeamLeaders: {
      A: 'Anil Sharma (TL · MF2 Sh A)',
      B: 'Pradeep Nair (TL · MF2 Sh B)',
      C: 'Rohan Sawant (TL · MF2 Sh C)',
    },
    subLines: [
      { id: 'mf2-act1', code: 'ACT-1', name: 'MF2 Actuator-1 Cell', zoneId: 'MF2', defaultOwner: 'Anil Sharma (TL · MF2 Sh A)', mapRect: { x: 222, y: 398, w: 66, h: 40 } },
      { id: 'mf2-act2', code: 'ACT-2', name: 'MF2 Actuator-2 Cell', zoneId: 'MF2', defaultOwner: 'Anil Sharma (TL · MF2 Sh A)', mapRect: { x: 294, y: 398, w: 66, h: 40 } },
      { id: 'mf2-emegr1', code: 'EMEGR-1', name: 'MF2 EMEGR-1 & Cooler', zoneId: 'MF2', defaultOwner: 'Anil Sharma (TL · MF2 Sh A)', mapRect: { x: 186, y: 444, w: 94, h: 38 } },
      { id: 'mf2-emegr2', code: 'EMEGR-2', name: 'MF2 EMEGR-2 & Cooler', zoneId: 'MF2', defaultOwner: 'Pradeep Nair (TL · MF2 Sh B)', mapRect: { x: 286, y: 444, w: 74, h: 38 } },
      { id: 'mf2-off', code: 'MF2 Office', name: 'MF2 Control Office', zoneId: 'MF2', defaultOwner: 'Anil Sharma (TL · MF2 Sh A)', mapRect: { x: 492, y: 154, w: 86, h: 36 } },
      { id: 'mf2-canteen', code: 'MF2+3 Break', name: 'MF2+3 Break & Briefing', zoneId: 'MF2', defaultOwner: 'Anil Sharma (TL · MF2 Sh A)', mapRect: { x: 390, y: 196, w: 188, h: 32 } },
      { id: 'mf2-dispatch', code: 'Dispatch WH', name: 'FG Dispatch Warehouse', zoneId: 'MF2', defaultOwner: 'Pradeep Nair (TL · MF2 Sh B)', mapRect: { x: 560, y: 244, w: 162, h: 112 } },
    ],
    isEsdZone: false,
    goldenStandardPhoto: GENERATED_ASSETS.goldenMf2,
    goldenStandardCaption:
      'MF2 Golden Standard — Changeover cart parked in yellow bay, hourly board & SOP updated, Poka-Yoke fixture spotless.',
    goldenStandardCues: [
      'Changeover cart aligned inside MF2 yellow floor bay',
      'Hourly production board & Control Plan current',
      'Poka-Yoke fixtures & sensors dust- and oil-free',
    ],
    criticalGateTitle: 'Critical Safety & Scrap Segregation Gate',
    criticalGateQuestion:
      'Walkways free of oil/coolant spills and all red rejection/scrap bins properly tagged and segregated?',
    criticalFailureBanner: 'CRITICAL SAFETY ALERT — WALKWAY/SCRAP NON-COMPLIANCE (MF2)',
    mandatoryOverviewLabel: 'MF2 Changeover Bay & Poka-Yoke Overview',
    owners: [
      'Anil Sharma (TL · MF2 Sh A)',
      'Pradeep Nair (TL · MF2 Sh B)',
      'Rohan Sawant (TL · MF2 Sh C)',
      MF_MANAGERS.MF2,
    ],
  },
  {
    id: 'MF3',
    shortName: 'MF3',
    name: 'MF3 - Electronic Throttle Bodies / ETB',
    lines: 'ESD Protected Area (ETB Cells 1–3, ESD Lab & Office)',
    mfManager: MF_MANAGERS.MF3,
    shiftTeamLeaders: {
      A: 'Meena Krishnan (TL · MF3 Sh A)',
      B: 'Kavita Nair (TL · MF3 Sh B)',
      C: 'Sanjay Gokhale (TL · MF3 Sh C)',
    },
    subLines: [
      { id: 'mf3-etb1', code: 'ETB-1', name: 'MF3 ETB ESD Cell 1', zoneId: 'MF3', defaultOwner: 'Meena Krishnan (TL · MF3 Sh A)', mapRect: { x: 390, y: 398, w: 54, h: 38 } },
      { id: 'mf3-etb2', code: 'ETB-2', name: 'MF3 ETB ESD Cell 2', zoneId: 'MF3', defaultOwner: 'Kavita Nair (TL · MF3 Sh B)', mapRect: { x: 448, y: 398, w: 54, h: 38 } },
      { id: 'mf3-etb3', code: 'ETB-3', name: 'MF3 ETB End-of-Line Test', zoneId: 'MF3', defaultOwner: 'Meena Krishnan (TL · MF3 Sh A)', mapRect: { x: 390, y: 442, w: 112, h: 42 } },
      { id: 'mf3-off', code: 'MF3 ESD Off', name: 'MF3 ESD Control Office', zoneId: 'MF3', defaultOwner: 'Meena Krishnan (TL · MF3 Sh A)', mapRect: { x: 390, y: 154, w: 96, h: 36 } },
      { id: 'mf3-proto', code: 'ETB Proto', name: 'ETB Prototype & NPI Cell', zoneId: 'MF3', defaultOwner: 'Kavita Nair (TL · MF3 Sh B)', mapRect: { x: 388, y: 320, w: 56, h: 36 } },
      { id: 'mf3-lab', code: 'Quality Lab', name: 'Metrology & ESD Lab', zoneId: 'MF3', defaultOwner: 'Meena Krishnan (TL · MF3 Sh A)', mapRect: { x: 416, y: 500, w: 66, h: 48 } },
    ],
    isEsdZone: true,
    goldenStandardPhoto: GENERATED_ASSETS.goldenMf3,
    goldenStandardCaption:
      'MF3 ETB Golden Standard — Fully buttoned ESD smocks with covered sleeves, blue ESD matting, signed wrist-strap/footwear log.',
    goldenStandardCues: [
      'All operators in buttoned ESD smocks & covered sleeves',
      'ESD footwear & wrist-strap tester log signed for shift',
      'Conductive black trays inside yellow/black ESD tape',
    ],
    criticalGateTitle: 'ZERO-TOLERANCE ESD COMPLIANCE GATE',
    criticalGateQuestion:
      'All operators inside ESD zone wearing fully buttoned ESD suits with covered sleeves + signed ESD footwear/wrist-strap tester log?',
    criticalFailureBanner: 'STOP STATION — ESD NON-COMPLIANCE',
    mandatoryOverviewLabel: 'MF3 ETB ESD Smocks & Ground Tester Log Check',
    owners: [
      'Meena Krishnan (TL · MF3 Sh A)',
      'Kavita Nair (TL · MF3 Sh B)',
      'Sanjay Gokhale (TL · MF3 Sh C)',
      MF_MANAGERS.MF3,
    ],
  },
  {
    id: 'MACH',
    shortName: 'Machining',
    name: 'Machining Shop',
    lines: 'CNC Bays A–D, Tool Room, Maintenance & Yard',
    mfManager: MF_MANAGERS.MACH,
    shiftTeamLeaders: {
      A: 'Mahesh Pawar (TL · CNC Sh A)',
      B: 'Nitin Jadhav (TL · CNC Sh B)',
      C: 'Amit Bhosale (TL · CNC Sh C)',
    },
    subLines: [
      { id: 'mach-cnca', code: 'CNC-A', name: 'Machining CNC Bay A (VF-6)', zoneId: 'MACH', defaultOwner: 'Mahesh Pawar (TL · CNC Sh A)', mapRect: { x: 168, y: 488, w: 180, h: 32 } },
      { id: 'mach-cncb', code: 'CNC-B', name: 'Machining CNC Bay B', zoneId: 'MACH', defaultOwner: 'Nitin Jadhav (TL · CNC Sh B)', mapRect: { x: 98, y: 344, w: 68, h: 52 } },
      { id: 'mach-cncc', code: 'CNC-C', name: 'Machining CNC Bay C', zoneId: 'MACH', defaultOwner: 'Mahesh Pawar (TL · CNC Sh A)', mapRect: { x: 98, y: 404, w: 68, h: 76 } },
      { id: 'mach-maint', code: 'Maint Shop', name: 'CNC Maintenance & Coolant', zoneId: 'MACH', defaultOwner: 'Mahesh Pawar (TL · CNC Sh A)', mapRect: { x: 244, y: 318, w: 80, h: 34 } },
      { id: 'mach-tool', code: 'Tool Room', name: 'CNC Preset & Gauge Crib', zoneId: 'MACH', defaultOwner: 'Mahesh Pawar (TL · CNC Sh A)', mapRect: { x: 452, y: 244, w: 96, h: 70 } },
      { id: 'mach-yard', code: 'Plant Yard', name: 'Outer Perimeter & Chip Yard', zoneId: 'MACH', defaultOwner: 'Nitin Jadhav (TL · CNC Sh B)', mapRect: { x: 590, y: 386, w: 146, h: 226 } },
    ],
    isEsdZone: false,
    goldenStandardPhoto: GENERATED_ASSETS.goldenMach,
    goldenStandardCaption:
      'CNC Machining Golden Standard — Dry oil-free epoxy aisle, closed chip tray, red rejection bin tagged in red floor bay.',
    goldenStandardCues: [
      'Zero coolant or oil leaks around CNC machine bases',
      'Red rejection/scrap bin tagged & parked in red bay',
      'Chip trays cleared and inspection gauges on shadow rack',
    ],
    criticalGateTitle: 'Critical Coolant Safety & Red Bin Gate',
    criticalGateQuestion:
      'Walkways free of oil/coolant spills and all red rejection/scrap bins properly tagged and segregated?',
    criticalFailureBanner: 'CRITICAL SAFETY ALERT — COOLANT SPILL / RED BIN FAILURE (MACHINING)',
    mandatoryOverviewLabel: 'CNC Aisle Coolant-Free & Red Scrap Bin Overview',
    owners: [
      'Mahesh Pawar (TL · CNC Sh A)',
      'Nitin Jadhav (TL · CNC Sh B)',
      'Amit Bhosale (TL · CNC Sh C)',
      MF_MANAGERS.MACH,
    ],
  },
];

export const ALL_SUBLINES: SubLineConfig[] = PRODUCTION_ZONES.flatMap((z) => z.subLines);

export const ZONE_MAP: Record<ZoneId, ZoneConfig> = PRODUCTION_ZONES.reduce((acc, z) => {
  acc[z.id] = z;
  return acc;
}, {} as Record<ZoneId, ZoneConfig>);

export function getShiftTeamLeader(zoneId: ZoneId, shift: ShiftCode): string {
  return ZONE_MAP[zoneId].shiftTeamLeaders[shift];
}

export function getShiftSupervisor(shift: ShiftCode): string {
  return SHIFT_SUPERVISORS[shift];
}

export function getMinifactoryManager(zoneId: ZoneId): string {
  return ZONE_MAP[zoneId].mfManager;
}

export const FIVE_S_CHECKLIST: FiveSChecklistItem[] = [
  {
    category: 'SORT',
    number: 1,
    title: 'Sort',
    japanese: 'Seiri',
    defaultPrompt:
      'Work area, corners, and behind machines free of unwanted fixtures, unlabelled parts, empty cartons, or clutter.',
  },
  {
    category: 'SET_IN_ORDER',
    number: 2,
    title: 'Set in Order',
    japanese: 'Seiton',
    defaultPrompt:
      'All bins, WIP trolleys, and changeover carts strictly inside yellow floor lines; all shadow-board tools and gauges in place.',
  },
  {
    category: 'SHINE',
    number: 3,
    title: 'Shine',
    japanese: 'Seiso',
    defaultPrompt:
      'Machine bases, CNC chip trays, assembly fixtures, and Poka-Yoke sensors clean and free of oil, dust, or coolant leaks.',
  },
  {
    category: 'STANDARDIZE',
    number: 4,
    title: 'Standardize',
    japanese: 'Seiketsu',
    defaultPrompt:
      'Control Plans, SOPs, hourly production boards, and valid gauge calibration stickers visible and updated at the station.',
  },
  {
    category: 'SUSTAIN',
    number: 5,
    title: 'Sustain',
    japanese: 'Shitsuke',
    defaultPrompt:
      "Previous shift's 5S action points closed and pre-shift checklist signed accurately.",
  },
];

export function createDefaultCustomPrompts(): CustomChecklistPrompts {
  const result = {} as CustomChecklistPrompts;
  for (const zone of PRODUCTION_ZONES) {
    result[zone.id] = {
      SORT: FIVE_S_CHECKLIST[0].defaultPrompt,
      SET_IN_ORDER: FIVE_S_CHECKLIST[1].defaultPrompt,
      SHINE: FIVE_S_CHECKLIST[2].defaultPrompt,
      STANDARDIZE: FIVE_S_CHECKLIST[3].defaultPrompt,
      SUSTAIN: FIVE_S_CHECKLIST[4].defaultPrompt,
    };
  }
  return result;
}

export function getCategoryLabel(category: string): string {
  if (category === 'CRITICAL_GATE') return 'Critical Zero-Tolerance Gate';
  const found = FIVE_S_CHECKLIST.find((i) => i.category === category);
  return found ? `${found.number}. ${found.title} (${found.japanese})` : category;
}

export function computeZoneStatus(effectiveScorePct: number, criticalGatePassed: boolean): 'GREEN' | 'AMBER' | 'RED' {
  if (!criticalGatePassed || effectiveScorePct < 75) return 'RED';
  if (effectiveScorePct >= 90) return 'GREEN';
  return 'AMBER';
}

export function getFloorMapFillColor(scorePct: number | null, criticalGatePassed = true): string {
  if (scorePct === null) return '#9ca3af';
  if (!criticalGatePassed || scorePct < 78) return '#dc3d24';
  if (scorePct < 84) return '#e67e17';
  if (scorePct < 90) return '#eb9f15';
  return '#2ea812';
}

function lerp(a: number, b: number, t: number): number {
  return Math.round(a + (b - a) * t);
}

function lerpRgb(c1: [number, number, number], c2: [number, number, number], t: number): string {
  const clamped = Math.max(0, Math.min(1, t));
  return `rgb(${lerp(c1[0], c2[0], clamped)}, ${lerp(c1[1], c2[1], clamped)}, ${lerp(c1[2], c2[2], clamped)})`;
}

export function getContinuousHeatStyle(
  scorePct: number | null,
  criticalGatePassed = true
): { bg: string; text: string; border: string; band: 'OPTIMAL' | 'WATCH' | 'WARNING' | 'CRITICAL' | 'PENDING' } {
  if (scorePct === null) {
    return { bg: '#cbd5e1', text: '#1e293b', border: '#94a3b8', band: 'PENDING' };
  }
  if (!criticalGatePassed) {
    return { bg: '#b91c1c', text: '#ffffff', border: '#7f1d1d', band: 'CRITICAL' };
  }

  const s = Math.max(68, Math.min(100, scorePct));
  const red: [number, number, number] = [220, 38, 38];       // #dc2626 @ 70%
  const orange: [number, number, number] = [234, 88, 12];    // #ea580c @ 80%
  const amber: [number, number, number] = [245, 158, 11];    // #f59e0b @ 86%
  const lime: [number, number, number] = [101, 163, 13];     // #65a30d @ 92%
  const emerald: [number, number, number] = [21, 128, 61];   // #15803d @ 100%

  let bg = '';
  let text = '#ffffff';
  if (s < 80) {
    bg = lerpRgb(red, orange, (s - 70) / 10);
    text = '#ffffff';
  } else if (s < 86) {
    bg = lerpRgb(orange, amber, (s - 80) / 6);
    text = s >= 83 ? '#0f172a' : '#ffffff';
  } else if (s < 92) {
    bg = lerpRgb(amber, lime, (s - 86) / 6);
    text = s < 89 ? '#0f172a' : '#ffffff';
  } else {
    bg = lerpRgb(lime, emerald, (s - 92) / 8);
    text = '#ffffff';
  }

  const band =
    scorePct < 78 ? 'CRITICAL' : scorePct < 85 ? 'WARNING' : scorePct < 90 ? 'WATCH' : 'OPTIMAL';

  return { bg, text, border: 'rgba(15, 23, 42, 0.22)', band };
}

export function formatDurationMinutes(totalMinutes: number): string {
  const absMins = Math.max(0, Math.round(totalMinutes));
  const hrs = Math.floor(absMins / 60);
  const mins = absMins % 60;
  if (hrs === 0) return `${mins}m`;
  return `${hrs}h ${String(mins).padStart(2, '0')}m`;
}

export function computeTicketTat(ticket: CapaTicket, nowMs = Date.now()): TatMetrics {
  const createdMs = new Date(ticket.createdAt).getTime();
  const targetMs = new Date(ticket.targetClosureTime).getTime();
  const endMs = ticket.afterSubmittedAt ? new Date(ticket.afterSubmittedAt).getTime() : nowMs;

  const actualMinutes = Math.max(1, Math.round((endMs - createdMs) / 60000));
  const fallbackTargetMins = (ticket.targetTatHours || 8) * 60;
  const computedTargetMins = Math.round((targetMs - createdMs) / 60000);
  const targetMinutes = computedTargetMins > 15 ? computedTargetMins : fallbackTargetMins;

  const ratio = actualMinutes / targetMinutes;
  const isSubmitted = Boolean(ticket.afterSubmittedAt);
  const isOverdue = !isSubmitted && nowMs > targetMs;

  let band: TatMetrics['band'] = 'IN_PROGRESS';
  let baseMark = 90;
  let markDelta = 0;

  if (ticket.status === 'ESCALATED_TO_MANAGER' && !isSubmitted) {
    band = 'ESCALATED';
    baseMark = 45;
    markDelta = -10;
  } else if (!isSubmitted && !isOverdue) {
    band = 'IN_PROGRESS';
    baseMark = 90;
    markDelta = 0;
  } else if (ratio <= 0.5) {
    band = 'EXPRESS';
    baseMark = 100;
    markDelta = 2;
  } else if (ratio <= 1.0) {
    band = 'ON_TIME';
    baseMark = 90;
    markDelta = 0;
  } else if (ratio <= 1.5) {
    band = 'DELAYED';
    baseMark = 65;
    markDelta = -5;
  } else {
    band = 'CRITICAL_BREACH';
    baseMark = 30;
    markDelta = -10;
  }

  const reworkPenalty = (ticket.reworkCount || 0) * 15;
  const escalationPenalty = ticket.escalatedAt ? 10 : 0;
  const tatMark = Math.max(0, Math.min(100, baseMark - reworkPenalty - escalationPenalty));

  return {
    actualMinutes,
    targetMinutes,
    formattedActual: formatDurationMinutes(actualMinutes),
    formattedTarget: formatDurationMinutes(targetMinutes),
    isOverdue: isOverdue || ticket.status === 'ESCALATED_TO_MANAGER',
    ratio,
    band,
    tatMark,
    markDelta,
  };
}

export function getTargetTatHoursForIssue(source: CapaTicket['source'], scoreGiven?: number): number {
  if (source === 'CRITICAL_GATE') return 2;
  if (source === 'GEMBA_OVERRIDE' || (scoreGiven !== undefined && scoreGiven <= 2)) return 4;
  return 8;
}

export function getShiftEndIso(dateStr: string, shift: ShiftCode): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  if (shift === 'A') {
    dt.setHours(14, 30, 0, 0);
  } else if (shift === 'B') {
    dt.setHours(22, 30, 0, 0);
  } else {
    dt.setDate(dt.getDate() + 1);
    dt.setHours(6, 0, 0, 0);
  }
  return dt.toISOString();
}

export function getTodayDateStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentShift(): ShiftCode {
  const h = new Date().getHours();
  const mins = h * 60 + new Date().getMinutes();
  if (mins >= 360 && mins < 870) return 'A';
  if (mins >= 870 && mins < 1350) return 'B';
  return 'C';
}

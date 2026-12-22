import {
  AuditRecord,
  CapaTicket,
  CapturedPhoto,
  CustomChecklistPrompts,
  GembaOverrideRecord,
  PlannedAuditSchedule,
  ZoneId,
} from '../types/audit';
import {
  ALL_SUBLINES,
  computeTicketTat,
  computeZoneStatus,
  COORDINATOR_5S_OWNER,
  createDefaultCustomPrompts,
  GENERATED_ASSETS,
  getMinifactoryManager,
  getShiftSupervisor,
  getShiftTeamLeader,
  getTodayDateStr,
  ZONE_MAP,
} from '../data/zones';
import { formatWatermarkTimestamp, watermarkExistingAsset } from './cameraWatermark';

const STORAGE_KEYS = {
  AUDITS: 'sf5s_audits_v5',
  CAPAS: 'sf5s_capas_v5',
  OVERRIDES: 'sf5s_overrides_v5',
  SCHEDULES: 'sf5s_schedules_v5',
  PROMPTS: 'sf5s_custom_prompts_v5',
  SEEDED: 'sf5s_seeded_v5',
  THEME: 'sf5s_theme_v5',
};

const IDB_NAME = 'shopfloor_5s_photo_vault_v5';
const IDB_STORE = 'photos';
const IDB_VERSION = 1;

function openPhotoDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function savePhotoToVault(photo: CapturedPhoto): Promise<void> {
  try {
    const db = await openPhotoDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(photo);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    try {
      localStorage.setItem(`sf5s_photo_${photo.id}`, JSON.stringify(photo));
    } catch {
      // ignore fallback quota
    }
  }
}

export async function loadAllPhotosFromVault(): Promise<Record<string, CapturedPhoto>> {
  const map: Record<string, CapturedPhoto> = {};
  try {
    const db = await openPhotoDb();
    const list = await new Promise<CapturedPhoto[]>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).getAll();
      req.onsuccess = () => resolve(req.result as CapturedPhoto[]);
      req.onerror = () => reject(req.error);
    });
    for (const item of list) {
      map[item.id] = item;
    }
  } catch {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith('sf5s_photo_')) {
        try {
          const parsed = JSON.parse(localStorage.getItem(key) || '{}') as CapturedPhoto;
          if (parsed.id) map[parsed.id] = parsed;
        } catch {
          // ignore
        }
      }
    }
  }
  return map;
}

export function loadStoredAudits(): AuditRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.AUDITS);
    return raw ? (JSON.parse(raw) as AuditRecord[]) : [];
  } catch {
    return [];
  }
}

export function saveStoredAudits(audits: AuditRecord[]): void {
  localStorage.setItem(STORAGE_KEYS.AUDITS, JSON.stringify(audits));
}

export function loadStoredCapas(): CapaTicket[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.CAPAS);
    return raw ? (JSON.parse(raw) as CapaTicket[]) : [];
  } catch {
    return [];
  }
}

export function saveStoredCapas(capas: CapaTicket[]): void {
  localStorage.setItem(STORAGE_KEYS.CAPAS, JSON.stringify(capas));
}

export function loadStoredOverrides(): GembaOverrideRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.OVERRIDES);
    return raw ? (JSON.parse(raw) as GembaOverrideRecord[]) : [];
  } catch {
    return [];
  }
}

export function saveStoredOverrides(overrides: GembaOverrideRecord[]): void {
  localStorage.setItem(STORAGE_KEYS.OVERRIDES, JSON.stringify(overrides));
}

export function loadStoredSchedules(): PlannedAuditSchedule[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.SCHEDULES);
    return raw ? (JSON.parse(raw) as PlannedAuditSchedule[]) : [];
  } catch {
    return [];
  }
}

export function saveStoredSchedules(schedules: PlannedAuditSchedule[]): void {
  localStorage.setItem(STORAGE_KEYS.SCHEDULES, JSON.stringify(schedules));
}

export function loadStoredPrompts(): CustomChecklistPrompts {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.PROMPTS);
    return raw ? (JSON.parse(raw) as CustomChecklistPrompts) : createDefaultCustomPrompts();
  } catch {
    return createDefaultCustomPrompts();
  }
}

export function saveStoredPrompts(prompts: CustomChecklistPrompts): void {
  localStorage.setItem(STORAGE_KEYS.PROMPTS, JSON.stringify(prompts));
}

export function loadThemePreference(): 'light' | 'dark' {
  const saved = localStorage.getItem(STORAGE_KEYS.THEME);
  return saved === 'dark' ? 'dark' : 'light';
}

export function saveThemePreference(theme: 'light' | 'dark'): void {
  localStorage.setItem(STORAGE_KEYS.THEME, theme);
}

export async function initializePlantData(): Promise<{
  audits: AuditRecord[];
  capas: CapaTicket[];
  overrides: GembaOverrideRecord[];
  schedules: PlannedAuditSchedule[];
  photos: Record<string, CapturedPhoto>;
  prompts: CustomChecklistPrompts;
}> {
  const prompts = loadStoredPrompts();
  const alreadySeeded = localStorage.getItem(STORAGE_KEYS.SEEDED);

  if (alreadySeeded) {
    const photos = await loadAllPhotosFromVault();
    return {
      audits: loadStoredAudits(),
      capas: loadStoredCapas(),
      overrides: loadStoredOverrides(),
      schedules: loadStoredSchedules(),
      photos,
      prompts,
    };
  }

  const today = getTodayDateStr();
  const [y, m, d] = today.split('-').map(Number);
  const makeTime = (hour: number, minute: number) => new Date(y, m - 1, d, hour, minute, 14);

  const photoSeeds: Array<{
    id: string;
    asset: string;
    zoneId: ZoneId;
    shift: 'A' | 'B' | 'C';
    auditorName: string;
    label: string;
    dateObj: Date;
    badgeType: 'LIVE' | 'BEFORE' | 'AFTER' | 'OVERRIDE';
  }> = [
    { id: 'photo_seed_mf1_ov', asset: GENERATED_ASSETS.goldenMf1, zoneId: 'MF1', shift: 'A', auditorName: 'Sunil Verma (Quality Auditor)', label: 'MF1 Shadow Board & Yellow Lines', dateObj: makeTime(6, 22), badgeType: 'LIVE' },
    { id: 'photo_seed_mf2_ov', asset: GENERATED_ASSETS.goldenMf2, zoneId: 'MF2', shift: 'A', auditorName: 'Pooja Deshpande (Safety Auditor)', label: 'MF2 Actuator & EMEGR Bay Check', dateObj: makeTime(6, 35), badgeType: 'LIVE' },
    { id: 'photo_seed_mf3_ov', asset: GENERATED_ASSETS.goldenMf3, zoneId: 'MF3', shift: 'A', auditorName: 'Sunil Verma (Quality Auditor)', label: 'MF3 ETB ESD Smock & Tester Log', dateObj: makeTime(6, 18), badgeType: 'LIVE' },
    { id: 'photo_seed_mach_ov', asset: GENERATED_ASSETS.goldenMach, zoneId: 'MACH', shift: 'A', auditorName: 'Ramesh Iyer (Maintenance Lead)', label: 'CNC Bay A Dry Aisle Overview', dateObj: makeTime(6, 40), badgeType: 'LIVE' },
    { id: 'photo_seed_cnc_before', asset: GENERATED_ASSETS.beforeCnc, zoneId: 'MACH', shift: 'A', auditorName: 'Sunil Verma (Quality Auditor)', label: 'CNC-A VF-6 Coolant & Carton Deviation', dateObj: makeTime(6, 42), badgeType: 'BEFORE' },
    { id: 'photo_seed_cnc_after', asset: GENERATED_ASSETS.afterCnc, zoneId: 'MACH', shift: 'A', auditorName: 'Mahesh Pawar (TL · CNC Sh A)', label: 'CNC-A Floor Dry & Cart Aligned', dateObj: makeTime(8, 12), badgeType: 'AFTER' },
    { id: 'photo_seed_mf2_before', asset: GENERATED_ASSETS.beforeCnc, zoneId: 'MF2', shift: 'A', auditorName: 'Pooja Deshpande (Safety Auditor)', label: 'EMEGR-2 Unlabelled Carton Outside Yellow Line', dateObj: makeTime(7, 10), badgeType: 'BEFORE' },
    { id: 'photo_seed_mf1_after', asset: GENERATED_ASSETS.goldenMf1, zoneId: 'MF1', shift: 'A', auditorName: 'Rajesh Deshmukh (TL · MF1 Sh A)', label: 'MF1-L3 Torque Wrench Returned to Shadow Board', dateObj: makeTime(7, 50), badgeType: 'AFTER' },
    { id: 'photo_seed_mach_overdue_before', asset: GENERATED_ASSETS.beforeCnc, zoneId: 'MACH', shift: 'C', auditorName: 'Ramesh Iyer (Maintenance Lead)', label: 'CNC-B Tools Left Off Shadow Board', dateObj: makeTime(3, 45), badgeType: 'BEFORE' },
  ];

  const photosMap: Record<string, CapturedPhoto> = {};
  for (const seed of photoSeeds) {
    try {
      const stamped = await watermarkExistingAsset(seed.asset, {
        zoneId: seed.zoneId,
        shift: seed.shift,
        auditorName: seed.auditorName,
        label: seed.label,
        timestamp: seed.dateObj,
        badgeType: seed.badgeType,
      });
      const photoObj: CapturedPhoto = {
        id: seed.id,
        dataUrl: stamped.dataUrl,
        zoneId: seed.zoneId,
        shift: seed.shift,
        auditorName: seed.auditorName,
        capturedAt: stamped.isoTimestamp,
        displayTimestamp: stamped.displayTimestamp,
        label: seed.label,
        captureMethod: 'WEBRTC_LIVE',
      };
      photosMap[photoObj.id] = photoObj;
      await savePhotoToVault(photoObj);
    } catch {
      const fallbackPhoto: CapturedPhoto = {
        id: seed.id,
        dataUrl: seed.asset,
        zoneId: seed.zoneId,
        shift: seed.shift,
        auditorName: seed.auditorName,
        capturedAt: seed.dateObj.toISOString(),
        displayTimestamp: formatWatermarkTimestamp(seed.dateObj),
        label: seed.label,
        captureMethod: 'WEBRTC_LIVE',
      };
      photosMap[fallbackPhoto.id] = fallbackPhoto;
      await savePhotoToVault(fallbackPhoto);
    }
  }

  const seedScoreMap: Record<string, { score: number | null; type: 'PLANNED' | 'RANDOM'; auditor?: string }> = {
    'ETB-1': { score: 98.57, type: 'PLANNED', auditor: 'Sunil Verma (Quality Auditor)' },
    'MF1-L1': { score: 98.4, type: 'PLANNED', auditor: 'Sunil Verma (Quality Auditor)' },
    'ETB-2': { score: 97.86, type: 'PLANNED', auditor: 'Pooja Deshpande (Safety Auditor)' },
    'Raw Mat Store': { score: 97.27, type: 'PLANNED', auditor: 'Ramesh Iyer (Maintenance Lead)' },
    'Dispatch WH': { score: 96.8, type: 'PLANNED', auditor: 'Sunil Verma (Quality Auditor)' },
    'MF1-L4': { score: 96.4, type: 'PLANNED', auditor: 'Pooja Deshpande (Safety Auditor)' },
    'MF1 Canopy': { score: 96.1, type: 'PLANNED', auditor: 'Ramesh Iyer (Maintenance Lead)' },
    'ACT-1': { score: 95.83, type: 'PLANNED', auditor: 'Sunil Verma (Quality Auditor)' },
    'Plant Yard': { score: 95.71, type: 'PLANNED', auditor: 'Pooja Deshpande (Safety Auditor)' },
    'MF2+3 Break': { score: 95.4, type: 'PLANNED', auditor: 'Pooja Deshpande (Safety Auditor)' },
    'Quality Lab': { score: 94.8, type: 'PLANNED', auditor: 'Sunil Verma (Quality Auditor)' },
    'MF1-L2': { score: 94.2, type: 'PLANNED', auditor: 'Sunil Verma (Quality Auditor)' },
    'ACT-2': { score: 93.6, type: 'PLANNED', auditor: 'Ramesh Iyer (Maintenance Lead)' },
    'EMEGR-1': { score: 93.2, type: 'PLANNED', auditor: 'Sunil Verma (Quality Auditor)' },
    'ETB-3': { score: 92.8, type: 'PLANNED', auditor: 'Sunil Verma (Quality Auditor)' },
    'Scrap Yard': { score: 92.4, type: 'PLANNED', auditor: 'Pooja Deshpande (Safety Auditor)' },
    'Block Stock MF1': { score: 92.14, type: 'PLANNED', auditor: 'Ramesh Iyer (Maintenance Lead)' },
    'MF2 Office': { score: 91.67, type: 'PLANNED', auditor: 'Pooja Deshpande (Safety Auditor)' },
    'CNC-C': { score: 91.43, type: 'PLANNED', auditor: 'Ramesh Iyer (Maintenance Lead)' },
    'Maint Shop': { score: 90.8, type: 'PLANNED', auditor: 'Ramesh Iyer (Maintenance Lead)' },
    'MF1-L3': { score: 88.2, type: 'RANDOM', auditor: 'Sunil Verma (Quality Auditor)' },
    'MF3 ESD Off': { score: 86.4, type: 'RANDOM', auditor: 'Pooja Deshpande (Safety Auditor)' },
    'MF1 Lockers': { score: 84.6, type: 'RANDOM', auditor: 'Pooja Deshpande (Safety Auditor)' },
    'ETB Proto': { score: 83.2, type: 'RANDOM', auditor: 'Sunil Verma (Quality Auditor)' },
    'EMEGR-2': { score: 81.5, type: 'RANDOM', auditor: 'Pooja Deshpande (Safety Auditor)' },
    'CNC-B': { score: 78.4, type: 'PLANNED', auditor: 'Ramesh Iyer (Maintenance Lead)' },
    'CNC-A': { score: 73.2, type: 'RANDOM', auditor: 'Sunil Verma (Quality Auditor)' },
    'Tool Room': { score: null, type: 'PLANNED' },
  };

  const overviewByZone: Record<ZoneId, string> = {
    MF1: 'photo_seed_mf1_ov',
    MF2: 'photo_seed_mf2_ov',
    MF3: 'photo_seed_mf3_ov',
    MACH: 'photo_seed_mach_ov',
  };

  const audits: AuditRecord[] = [];
  let idx = 1;
  for (const sl of ALL_SUBLINES) {
    const cfg = seedScoreMap[sl.code];
    if (!cfg || cfg.score === null) continue;
    const score = cfg.score;
    const baseItem = score >= 95 ? 5 : score >= 88 ? 4 : 3;
    const shift: 'A' | 'B' | 'C' = 'A';
    audits.push({
      id: `AUD-${String(idx).padStart(2, '0')}-${sl.code.replace(/[^A-Z0-9]/gi, '').slice(0, 5).toUpperCase()}`,
      date: today,
      zoneId: sl.zoneId,
      subLineCode: sl.code,
      auditType: cfg.type,
      shift,
      timing: cfg.type === 'PLANNED' ? 'Shift-Start' : 'Mid-Shift Spot',
      auditorName: cfg.auditor || 'Sunil Verma (Quality Auditor)',
      responsiblePerson: getShiftTeamLeader(sl.zoneId, shift),
      verifierName: getShiftSupervisor(shift),
      mfManagerName: getMinifactoryManager(sl.zoneId),
      submittedAt: makeTime(6 + Math.floor(idx / 12), 10 + ((idx * 2) % 45)).toISOString(),
      overviewPhotoId: overviewByZone[sl.zoneId],
      criticalGatePassed: true,
      items: [
        { category: 'SORT', score: baseItem },
        { category: 'SET_IN_ORDER', score: baseItem },
        { category: 'SHINE', score: score < 76 ? 2 : baseItem },
        { category: 'STANDARDIZE', score: Math.min(5, baseItem + 1) },
        { category: 'SUSTAIN', score: baseItem },
      ],
      rawScorePct: score,
      effectiveScorePct: score,
      gembaOverrideIds: [],
      status: computeZoneStatus(score, true),
    });
    idx++;
  }

  // Add realistic monthly shift history across Shifts A, B, C within the current month (YYYY-MM)
  // so the Leaderboard computes authentic monthly averages for all 4 Minifactories & 12 Shift Teams
  const dayDate = (dayOffset: number) => {
    const targetDay = Math.max(1, d - dayOffset);
    return `${y}-${String(m).padStart(2, '0')}-${String(targetDay).padStart(2, '0')}`;
  };
  const makeDayTime = (dayOffset: number, hour: number, minute: number) =>
    new Date(y, m - 1, Math.max(1, d - dayOffset), hour, minute, 0);

  const monthlyShiftConfigs: Array<{
    zoneId: ZoneId;
    subLineCode: string;
    shift: 'A' | 'B' | 'C';
    score: number;
    dayOffset: number;
    type: 'PLANNED' | 'RANDOM';
  }> = [
    // MF1 Shift B & C
    { zoneId: 'MF1', subLineCode: 'MF1-L1', shift: 'B', score: 94.0, dayOffset: 1, type: 'PLANNED' },
    { zoneId: 'MF1', subLineCode: 'MF1-L2', shift: 'B', score: 92.5, dayOffset: 2, type: 'PLANNED' },
    { zoneId: 'MF1', subLineCode: 'MF1-L3', shift: 'C', score: 89.0, dayOffset: 1, type: 'PLANNED' },
    { zoneId: 'MF1', subLineCode: 'MF1-L4', shift: 'C', score: 91.0, dayOffset: 2, type: 'RANDOM' },
    // MF2 Shift B & C
    { zoneId: 'MF2', subLineCode: 'ACT-1', shift: 'B', score: 93.0, dayOffset: 1, type: 'PLANNED' },
    { zoneId: 'MF2', subLineCode: 'EMEGR-1', shift: 'B', score: 90.5, dayOffset: 2, type: 'PLANNED' },
    { zoneId: 'MF2', subLineCode: 'ACT-2', shift: 'C', score: 86.5, dayOffset: 1, type: 'PLANNED' },
    { zoneId: 'MF2', subLineCode: 'EMEGR-2', shift: 'C', score: 84.0, dayOffset: 2, type: 'RANDOM' },
    // MF3 Shift B & C (High ESD discipline)
    { zoneId: 'MF3', subLineCode: 'ETB-1', shift: 'B', score: 96.5, dayOffset: 1, type: 'PLANNED' },
    { zoneId: 'MF3', subLineCode: 'ETB-2', shift: 'B', score: 95.8, dayOffset: 2, type: 'PLANNED' },
    { zoneId: 'MF3', subLineCode: 'ETB-3', shift: 'C', score: 93.5, dayOffset: 1, type: 'PLANNED' },
    { zoneId: 'MF3', subLineCode: 'Quality Lab', shift: 'C', score: 94.2, dayOffset: 2, type: 'PLANNED' },
    // Machining Shift B & C
    { zoneId: 'MACH', subLineCode: 'CNC-B', shift: 'B', score: 82.0, dayOffset: 1, type: 'PLANNED' },
    { zoneId: 'MACH', subLineCode: 'CNC-C', shift: 'B', score: 85.0, dayOffset: 2, type: 'RANDOM' },
    { zoneId: 'MACH', subLineCode: 'CNC-A', shift: 'C', score: 77.5, dayOffset: 1, type: 'PLANNED' },
    { zoneId: 'MACH', subLineCode: 'Maint Shop', shift: 'C', score: 80.0, dayOffset: 2, type: 'PLANNED' },
  ];

  monthlyShiftConfigs.forEach((mc, i) => {
    const baseItem = mc.score >= 94 ? 5 : mc.score >= 86 ? 4 : 3;
    const hr = mc.shift === 'A' ? 7 : mc.shift === 'B' ? 15 : 23;
    audits.push({
      id: `AUD-MTD-${String(i + 1).padStart(2, '0')}`,
      date: dayDate(mc.dayOffset),
      zoneId: mc.zoneId,
      subLineCode: mc.subLineCode,
      auditType: mc.type,
      shift: mc.shift,
      timing: mc.type === 'PLANNED' ? 'Shift-Start' : 'Mid-Shift Spot',
      auditorName: mc.type === 'PLANNED' ? 'Sunil Verma (Quality Auditor)' : 'Pooja Deshpande (Safety Auditor)',
      responsiblePerson: getShiftTeamLeader(mc.zoneId, mc.shift),
      verifierName: getShiftSupervisor(mc.shift),
      mfManagerName: getMinifactoryManager(mc.zoneId),
      submittedAt: makeDayTime(mc.dayOffset, hr, 15 + i).toISOString(),
      overviewPhotoId: overviewByZone[mc.zoneId],
      criticalGatePassed: true,
      items: [
        { category: 'SORT', score: baseItem },
        { category: 'SET_IN_ORDER', score: baseItem },
        { category: 'SHINE', score: mc.score < 80 ? 2 : baseItem },
        { category: 'STANDARDIZE', score: Math.min(5, baseItem + 1) },
        { category: 'SUSTAIN', score: baseItem },
      ],
      rawScorePct: mc.score,
      effectiveScorePct: mc.score,
      gembaOverrideIds: [],
      status: computeZoneStatus(mc.score, true),
    });
  });

  const schedules: PlannedAuditSchedule[] = [
    { id: 'PLN-001', zoneId: 'MF1', subLineCode: 'MF1-L1', responsibleAuditor: 'Sunil Verma (Quality Auditor)', frequency: 'Daily', shift: 'A', dueDate: today, dueTime: '07:00', completedCountThisMonth: 15, plannedCountThisMonth: 15, lastCompletedAt: makeTime(6, 25).toISOString(), status: 'COMPLETED' },
    { id: 'PLN-002', zoneId: 'MF1', subLineCode: 'MF1-L3', responsibleAuditor: 'Pooja Deshpande (Safety Auditor)', frequency: 'Shift-Wise', shift: 'B', dueDate: today, dueTime: '15:00', completedCountThisMonth: 26, plannedCountThisMonth: 28, status: 'OVERDUE' },
    { id: 'PLN-003', zoneId: 'MF2', subLineCode: 'ACT-1', responsibleAuditor: 'Sunil Verma (Quality Auditor)', frequency: 'Daily', shift: 'A', dueDate: today, dueTime: '07:00', completedCountThisMonth: 15, plannedCountThisMonth: 15, lastCompletedAt: makeTime(6, 35).toISOString(), status: 'COMPLETED' },
    { id: 'PLN-004', zoneId: 'MF2', subLineCode: 'EMEGR-2', responsibleAuditor: 'Pooja Deshpande (Safety Auditor)', frequency: 'Daily', shift: 'A', dueDate: today, dueTime: '14:00', completedCountThisMonth: 13, plannedCountThisMonth: 15, status: 'DUE_TODAY' },
    { id: 'PLN-005', zoneId: 'MF3', subLineCode: 'ETB-1', responsibleAuditor: 'Sunil Verma (Quality Auditor)', frequency: 'Shift-Wise', shift: 'A', dueDate: today, dueTime: '06:30', completedCountThisMonth: 30, plannedCountThisMonth: 30, lastCompletedAt: makeTime(6, 20).toISOString(), status: 'COMPLETED' },
    { id: 'PLN-006', zoneId: 'MF3', subLineCode: 'ETB-2', responsibleAuditor: 'Pooja Deshpande (Safety Auditor)', frequency: 'Shift-Wise', shift: 'B', dueDate: today, dueTime: '15:00', completedCountThisMonth: 29, plannedCountThisMonth: 30, status: 'DUE_TODAY' },
    { id: 'PLN-007', zoneId: 'MACH', subLineCode: 'CNC-A', responsibleAuditor: 'Ramesh Iyer (Maintenance Lead)', frequency: 'Daily', shift: 'A', dueDate: today, dueTime: '07:30', completedCountThisMonth: 12, plannedCountThisMonth: 15, status: 'OVERDUE' },
    { id: 'PLN-008', zoneId: 'MACH', subLineCode: 'Tool Room', responsibleAuditor: 'Ramesh Iyer (Maintenance Lead)', frequency: 'Weekly', shift: 'A', dueDate: today, dueTime: '11:00', completedCountThisMonth: 2, plannedCountThisMonth: 3, status: 'DUE_TODAY' },
  ];

  const capas: CapaTicket[] = [
    {
      id: 'CAPA-101',
      date: today,
      zoneId: 'MACH',
      subLineCode: 'CNC-A',
      auditType: 'RANDOM',
      shift: 'A',
      source: 'AUDIT_DEVIATION',
      category: 'SHINE',
      categoryLabel: '3. Shine (Seiso)',
      scoreGiven: 2,
      description: 'Coolant seepage beside CNC VF-6 base + unlabelled brown carton outside yellow line and two wrenches left on WIP cart.',
      initiatorName: 'Sunil Verma (Quality Auditor)',
      assignedOwner: getShiftTeamLeader('MACH', 'A'),
      verifierName: getShiftSupervisor('A'),
      mfManagerName: getMinifactoryManager('MACH'),
      coordinatorName: COORDINATOR_5S_OWNER,
      targetTatHours: 4,
      targetClosureTime: makeTime(10, 44).toISOString(),
      createdAt: makeTime(6, 44).toISOString(),
      beforePhotoId: 'photo_seed_cnc_before',
      status: 'PENDING_VERIFICATION',
      afterPhotoId: 'photo_seed_cnc_after',
      afterSubmittedAt: makeTime(8, 12).toISOString(),
      closedBy: getShiftTeamLeader('MACH', 'A'),
      closureNotes: 'Replaced worn coolant drain gasket, mopped & dried epoxy floor, removed carton, returned wrenches to shadow board.',
      reworkCount: 0,
    },
    {
      id: 'CAPA-102',
      date: today,
      zoneId: 'MF1',
      subLineCode: 'MF1-L3',
      auditType: 'RANDOM',
      shift: 'A',
      source: 'AUDIT_DEVIATION',
      category: 'SET_IN_ORDER',
      categoryLabel: '2. Set in Order (Seiton)',
      scoreGiven: 3,
      description: 'Torque wrench #4 missing from MF1 Line 3 shadow board during mid-shift random check.',
      initiatorName: 'Sunil Verma (Quality Auditor)',
      assignedOwner: getShiftTeamLeader('MF1', 'A'),
      verifierName: getShiftSupervisor('A'),
      mfManagerName: getMinifactoryManager('MF1'),
      coordinatorName: COORDINATOR_5S_OWNER,
      targetTatHours: 8,
      targetClosureTime: makeTime(14, 30).toISOString(),
      createdAt: makeTime(7, 15).toISOString(),
      beforePhotoId: 'photo_seed_mf2_before',
      status: 'VERIFIED_CLOSED',
      afterPhotoId: 'photo_seed_mf1_after',
      afterSubmittedAt: makeTime(7, 50).toISOString(),
      closedBy: getShiftTeamLeader('MF1', 'A'),
      closureNotes: 'Located wrench at calibration bench, verified sticker, returned to slot #4.',
      verifiedAt: makeTime(8, 5).toISOString(),
      verifiedBy: getShiftSupervisor('A'),
      verificationNotes: 'Verified on MF1 Line 3 floor before Shift A handover.',
      reworkCount: 0,
    },
    {
      id: 'CAPA-103',
      date: today,
      zoneId: 'MF2',
      subLineCode: 'EMEGR-2',
      auditType: 'RANDOM',
      shift: 'A',
      source: 'AUDIT_DEVIATION',
      category: 'SORT',
      categoryLabel: '1. Sort (Seiri)',
      scoreGiven: 3,
      description: 'Unlabelled empty vendor carton left behind EMEGR-2 changeover cart outside yellow boundary.',
      initiatorName: 'Pooja Deshpande (Safety Auditor)',
      assignedOwner: getShiftTeamLeader('MF2', 'A'),
      verifierName: getShiftSupervisor('A'),
      mfManagerName: getMinifactoryManager('MF2'),
      coordinatorName: COORDINATOR_5S_OWNER,
      targetTatHours: 4,
      targetClosureTime: makeTime(11, 12).toISOString(),
      createdAt: makeTime(7, 12).toISOString(),
      beforePhotoId: 'photo_seed_mf2_before',
      status: 'OPEN_PENDING_CLOSURE',
      reworkCount: 0,
    },
    {
      id: 'CAPA-098',
      date: today,
      zoneId: 'MACH',
      subLineCode: 'CNC-B',
      auditType: 'PLANNED',
      shift: 'C',
      source: 'AUDIT_DEVIATION',
      category: 'SET_IN_ORDER',
      categoryLabel: '2. Set in Order (Seiton)',
      scoreGiven: 3,
      description: 'Spanner set and dial gauge left on CNC Bay B setup cart instead of returning to shadow board at Shift C handover.',
      initiatorName: 'Ramesh Iyer (Maintenance Lead)',
      assignedOwner: getShiftTeamLeader('MACH', 'C'),
      verifierName: getShiftSupervisor('C'),
      mfManagerName: getMinifactoryManager('MACH'),
      coordinatorName: COORDINATOR_5S_OWNER,
      targetTatHours: 2,
      targetClosureTime: makeTime(5, 45).toISOString(),
      createdAt: makeTime(3, 45).toISOString(),
      beforePhotoId: 'photo_seed_mach_overdue_before',
      status: 'ESCALATED_TO_MANAGER',
      escalatedAt: makeTime(6, 5).toISOString(),
      escalatedBy: getShiftSupervisor('C'),
      escalationReason: 'Not closed within Shift C window by Team Leader — escalated to Machining Manager & 5S Coordinator.',
      reworkCount: 0,
    },
    // Monthly closed CAPAs across Minifactories & Shifts B/C for Leaderboard CAPA speed rankings
    {
      id: 'CAPA-091',
      date: dayDate(1),
      zoneId: 'MF3',
      subLineCode: 'ETB-1',
      auditType: 'PLANNED',
      shift: 'A',
      source: 'AUDIT_DEVIATION',
      category: 'STANDARDIZE',
      categoryLabel: '4. Standardize (Seiketsu)',
      scoreGiven: 3,
      description: 'ESD wrist-strap log sheet clip detached from station board.',
      initiatorName: 'Sunil Verma (Quality Auditor)',
      assignedOwner: getShiftTeamLeader('MF3', 'A'),
      verifierName: getShiftSupervisor('A'),
      mfManagerName: getMinifactoryManager('MF3'),
      coordinatorName: COORDINATOR_5S_OWNER,
      targetTatHours: 4,
      targetClosureTime: makeDayTime(1, 10, 30).toISOString(),
      createdAt: makeDayTime(1, 6, 30).toISOString(),
      beforePhotoId: 'photo_seed_mf2_before',
      status: 'VERIFIED_CLOSED',
      afterPhotoId: 'photo_seed_mf1_after',
      afterSubmittedAt: makeDayTime(1, 6, 58).toISOString(), // 28m Express closure
      closedBy: getShiftTeamLeader('MF3', 'A'),
      closureNotes: 'Replaced clip & verified Shift A ESD signatures.',
      verifiedAt: makeDayTime(1, 7, 10).toISOString(),
      verifiedBy: getShiftSupervisor('A'),
      reworkCount: 0,
    },
    {
      id: 'CAPA-092',
      date: dayDate(1),
      zoneId: 'MF3',
      subLineCode: 'ETB-2',
      auditType: 'RANDOM',
      shift: 'B',
      source: 'AUDIT_DEVIATION',
      category: 'SET_IN_ORDER',
      categoryLabel: '2. Set in Order (Seiton)',
      scoreGiven: 3,
      description: 'Conductive tray stack 4cm over yellow boundary line.',
      initiatorName: 'Pooja Deshpande (Safety Auditor)',
      assignedOwner: getShiftTeamLeader('MF3', 'B'),
      verifierName: getShiftSupervisor('B'),
      mfManagerName: getMinifactoryManager('MF3'),
      coordinatorName: COORDINATOR_5S_OWNER,
      targetTatHours: 4,
      targetClosureTime: makeDayTime(1, 19, 10).toISOString(),
      createdAt: makeDayTime(1, 15, 10).toISOString(),
      beforePhotoId: 'photo_seed_mf2_before',
      status: 'VERIFIED_CLOSED',
      afterPhotoId: 'photo_seed_mf1_after',
      afterSubmittedAt: makeDayTime(1, 15, 52).toISOString(), // 42m Express closure
      closedBy: getShiftTeamLeader('MF3', 'B'),
      closureNotes: 'Realigned ESD trays inside yellow boundary.',
      verifiedAt: makeDayTime(1, 16, 10).toISOString(),
      verifiedBy: getShiftSupervisor('B'),
      reworkCount: 0,
    },
    {
      id: 'CAPA-093',
      date: dayDate(1),
      zoneId: 'MF1',
      subLineCode: 'MF1-L2',
      auditType: 'PLANNED',
      shift: 'B',
      source: 'AUDIT_DEVIATION',
      category: 'SHINE',
      categoryLabel: '3. Shine (Seiso)',
      scoreGiven: 3,
      description: 'Oil mist residue on pump test fixture glass shield.',
      initiatorName: 'Sunil Verma (Quality Auditor)',
      assignedOwner: getShiftTeamLeader('MF1', 'B'),
      verifierName: getShiftSupervisor('B'),
      mfManagerName: getMinifactoryManager('MF1'),
      coordinatorName: COORDINATOR_5S_OWNER,
      targetTatHours: 4,
      targetClosureTime: makeDayTime(1, 19, 30).toISOString(),
      createdAt: makeDayTime(1, 15, 30).toISOString(),
      beforePhotoId: 'photo_seed_cnc_before',
      status: 'VERIFIED_CLOSED',
      afterPhotoId: 'photo_seed_cnc_after',
      afterSubmittedAt: makeDayTime(1, 16, 45).toISOString(), // 1h 15m
      closedBy: getShiftTeamLeader('MF1', 'B'),
      closureNotes: 'Cleaned fixture shield & replaced wiper seal.',
      verifiedAt: makeDayTime(1, 17, 5).toISOString(),
      verifiedBy: getShiftSupervisor('B'),
      reworkCount: 0,
    },
    {
      id: 'CAPA-094',
      date: dayDate(2),
      zoneId: 'MF2',
      subLineCode: 'ACT-1',
      auditType: 'PLANNED',
      shift: 'B',
      source: 'AUDIT_DEVIATION',
      category: 'SORT',
      categoryLabel: '1. Sort (Seiri)',
      scoreGiven: 3,
      description: 'Obsolete changeover fixture bracket stored behind Actuator-1 bench.',
      initiatorName: 'Pooja Deshpande (Safety Auditor)',
      assignedOwner: getShiftTeamLeader('MF2', 'B'),
      verifierName: getShiftSupervisor('B'),
      mfManagerName: getMinifactoryManager('MF2'),
      coordinatorName: COORDINATOR_5S_OWNER,
      targetTatHours: 4,
      targetClosureTime: makeDayTime(2, 19, 0).toISOString(),
      createdAt: makeDayTime(2, 15, 0).toISOString(),
      beforePhotoId: 'photo_seed_mf2_before',
      status: 'VERIFIED_CLOSED',
      afterPhotoId: 'photo_seed_mf1_after',
      afterSubmittedAt: makeDayTime(2, 17, 20).toISOString(), // 2h 20m
      closedBy: getShiftTeamLeader('MF2', 'B'),
      closureNotes: 'Red-tagged bracket and moved to changeover store.',
      verifiedAt: makeDayTime(2, 17, 45).toISOString(),
      verifiedBy: getShiftSupervisor('B'),
      reworkCount: 0,
    },
    {
      id: 'CAPA-095',
      date: dayDate(2),
      zoneId: 'MF1',
      subLineCode: 'MF1-L4',
      auditType: 'RANDOM',
      shift: 'C',
      source: 'AUDIT_DEVIATION',
      category: 'SET_IN_ORDER',
      categoryLabel: '2. Set in Order (Seiton)',
      scoreGiven: 3,
      description: 'Empty blue WIP totes stacked above 4-tier safety height.',
      initiatorName: 'Ramesh Iyer (Maintenance Lead)',
      assignedOwner: getShiftTeamLeader('MF1', 'C'),
      verifierName: getShiftSupervisor('C'),
      mfManagerName: getMinifactoryManager('MF1'),
      coordinatorName: COORDINATOR_5S_OWNER,
      targetTatHours: 4,
      targetClosureTime: makeDayTime(2, 27, 0).toISOString(),
      createdAt: makeDayTime(2, 23, 0).toISOString(),
      beforePhotoId: 'photo_seed_mf2_before',
      status: 'VERIFIED_CLOSED',
      afterPhotoId: 'photo_seed_mf1_after',
      afterSubmittedAt: makeDayTime(2, 24, 5).toISOString(), // 1h 05m
      closedBy: getShiftTeamLeader('MF1', 'C'),
      closureNotes: 'Restacked to 3-tier limit inside yellow floor grid.',
      verifiedAt: makeDayTime(2, 24, 25).toISOString(),
      verifiedBy: getShiftSupervisor('C'),
      reworkCount: 0,
    },
    {
      id: 'CAPA-096',
      date: dayDate(2),
      zoneId: 'MACH',
      subLineCode: 'CNC-C',
      auditType: 'PLANNED',
      shift: 'B',
      source: 'AUDIT_DEVIATION',
      category: 'SHINE',
      categoryLabel: '3. Shine (Seiso)',
      scoreGiven: 2,
      description: 'Aluminum chips accumulated around CNC Bay C coolant return tray.',
      initiatorName: 'Ramesh Iyer (Maintenance Lead)',
      assignedOwner: getShiftTeamLeader('MACH', 'B'),
      verifierName: getShiftSupervisor('B'),
      mfManagerName: getMinifactoryManager('MACH'),
      coordinatorName: COORDINATOR_5S_OWNER,
      targetTatHours: 4,
      targetClosureTime: makeDayTime(2, 19, 15).toISOString(),
      createdAt: makeDayTime(2, 15, 15).toISOString(),
      beforePhotoId: 'photo_seed_cnc_before',
      status: 'VERIFIED_CLOSED',
      afterPhotoId: 'photo_seed_cnc_after',
      afterSubmittedAt: makeDayTime(2, 18, 25).toISOString(), // 3h 10m
      closedBy: getShiftTeamLeader('MACH', 'B'),
      closureNotes: 'Cleared chip tray & flushed coolant strainer.',
      verifiedAt: makeDayTime(2, 18, 45).toISOString(),
      verifiedBy: getShiftSupervisor('B'),
      reworkCount: 0,
    },
  ];

  const overrides: GembaOverrideRecord[] = [];

  saveStoredAudits(audits);
  saveStoredCapas(capas);
  saveStoredOverrides(overrides);
  saveStoredSchedules(schedules);
  localStorage.setItem(STORAGE_KEYS.SEEDED, 'true');

  return {
    audits,
    capas,
    overrides,
    schedules,
    photos: photosMap,
    prompts,
  };
}

export function exportDailyCsvReport(
  date: string,
  audits: AuditRecord[],
  capas: CapaTicket[],
  overrides: GembaOverrideRecord[],
  schedules: PlannedAuditSchedule[]
): void {
  const esc = (val: unknown) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows: string[] = [];
  rows.push(
    'SECTION,RECORD ID,DATE,ZONE,SUB-LINE,AUDIT TYPE,SHIFT,AUDITOR / INITIATOR,SHIFT TEAM LEADER,SHIFT SUP VERIFIER,MF MANAGER,SCORE / TAT MARK,ACTUAL TAT,TARGET TAT,WORKFLOW STATUS,REMARKS'
  );

  for (const a of audits) {
    const z = ZONE_MAP[a.zoneId];
    rows.push(
      [
        '5S AUDIT',
        a.id,
        a.date,
        z.name,
        a.subLineCode,
        a.auditType,
        `Shift ${a.shift}`,
        a.auditorName,
        a.responsiblePerson,
        a.verifierName || getShiftSupervisor(a.shift),
        a.mfManagerName || getMinifactoryManager(a.zoneId),
        `${a.effectiveScorePct.toFixed(2)}%`,
        '-',
        '-',
        a.criticalGatePassed ? a.status : 'CRITICAL GATE FAIL',
        a.items.map((i) => `${i.category}:${i.score}/5`).join(' | '),
      ]
        .map(esc)
        .join(',')
    );
  }

  for (const c of capas) {
    const z = ZONE_MAP[c.zoneId];
    const tat = computeTicketTat(c);
    rows.push(
      [
        'CAPA & TAT',
        c.id,
        c.date,
        z.name,
        c.subLineCode,
        c.auditType,
        `Shift ${c.shift}`,
        c.initiatorName,
        c.assignedOwner,
        c.verifierName,
        c.mfManagerName,
        `${tat.tatMark} Marks (${tat.band})`,
        tat.formattedActual,
        tat.formattedTarget,
        c.status,
        c.escalationReason
          ? `${c.description} | Escalation: ${c.escalationReason}`
          : c.closureNotes
            ? `${c.description} | Closure: ${c.closureNotes}`
            : c.description,
      ]
        .map(esc)
        .join(',')
    );
  }

  for (const s of schedules) {
    const z = ZONE_MAP[s.zoneId];
    const pct = s.plannedCountThisMonth > 0 ? Math.round((s.completedCountThisMonth / s.plannedCountThisMonth) * 100) : 100;
    rows.push(
      [
        'PLANNED SCHEDULE',
        s.id,
        s.dueDate,
        z.name,
        s.subLineCode,
        `PLANNED (${s.frequency})`,
        `Shift ${s.shift}`,
        s.responsibleAuditor,
        getShiftTeamLeader(s.zoneId, s.shift),
        getShiftSupervisor(s.shift),
        getMinifactoryManager(s.zoneId),
        `${pct}% Adherence (${s.completedCountThisMonth}/${s.plannedCountThisMonth})`,
        '-',
        s.dueTime,
        s.status,
        `Frequency: ${s.frequency}`,
      ]
        .map(esc)
        .join(',')
    );
  }

  for (const o of overrides) {
    const z = ZONE_MAP[o.zoneId];
    rows.push(
      [
        'GEMBA OVERRIDE',
        o.id,
        o.date,
        z.name,
        o.subLineCode || '-',
        'RANDOM GEMBA',
        `Shift ${o.shift}`,
        o.plantHeadName,
        o.supervisorName,
        getShiftSupervisor(o.shift),
        getMinifactoryManager(o.zoneId),
        o.pointsDeducted > 0 ? `-${o.pointsDeducted} pts` : '0 pts',
        '-',
        '-',
        o.outcome,
        o.remarks,
      ]
        .map(esc)
        .join(',')
    );
  }

  const csvContent = '\uFEFF' + rows.join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `ShopFloor_5S_TAT_CAPA_Report_${date}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

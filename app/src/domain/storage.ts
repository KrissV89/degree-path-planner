import type {
  CourseStatus,
  LanguageStatus,
  PlannerState,
  ProfessionalPolicy,
  ProgramPlan,
} from './types';

export const TERMS_VERSION = '2026-12-11';
const TERMS_KEY = 'malla-terms-acceptance';
const CUSTOM_PLANS_KEY = 'malla-custom-plans-v1';

const VALID_STATUSES = new Set<CourseStatus>([
  'pending',
  'passed',
  'assumed',
  'failed',
  'unknown',
]);

const validInt = (x: unknown, min: number, max: number): x is number =>
  typeof x === 'number' && Number.isSafeInteger(x) && x >= min && x <= max;

export function storageKey(planId: string): string {
  return `malla-public-v4:${planId}`;
}

export function createDefaultState(planId: string, plan: ProgramPlan): PlannerState {
  const maxExtra = planId === 'doble_programa' ? 6 : 4;
  return {
    version: 3,
    plan: planId,
    status: Object.fromEntries(plan.courses.map((c) => [c.id, 'pending' as const])),
    assume: false,
    advance: 1,
    lag: 2,
    span: 3,
    repeat: true,
    priority: true,
    professional: 'prefer',
    project: planId === 'datos',
    terms: Array.from({ length: plan.n }, (_, i) => ({
      t: i + 1,
      cover: plan.cover,
      max: plan.cover + maxExtra,
      price: plan.price,
    })),
    pins: {},
    pairs: [],
    notes: {},
    language: 'unknown',
    enforceWindow: false,
    repeatFirstTermHard: false,
    minLoad: 0,
  };
}

export function validateState(raw: unknown, planId: string, plan: ProgramPlan): PlannerState {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Formato de historial inválido.');
  }
  const s = { ...(raw as Record<string, unknown>) };
  if (s.priority === undefined) s.priority = true;
  if (s.pairs === undefined) s.pairs = [];
  if (s.enforceWindow === undefined) s.enforceWindow = false;
  if (s.repeatFirstTermHard === undefined) s.repeatFirstTermHard = false;
  if (s.minLoad === undefined) s.minLoad = 0;

  if (
    s.version !== 3 ||
    s.plan !== planId ||
    !Array.isArray(s.terms) ||
    s.terms.length === 0 ||
    s.terms.length > 16 ||
    !s.status ||
    typeof s.status !== 'object' ||
    !s.pins ||
    typeof s.pins !== 'object' ||
    !s.notes ||
    typeof s.notes !== 'object'
  ) {
    throw new Error('Formato de historial inválido.');
  }

  if (
    !validInt(s.advance, 0, 7) ||
    !validInt(s.lag, 0, 7) ||
    !validInt(s.span, 1, 14) ||
    !validInt(s.minLoad, 0, 30) ||
    !['prefer', 'forbid', 'any'].includes(String(s.professional)) ||
    !['unknown', 'done', 'pending'].includes(String(s.language)) ||
    ['repeat', 'project', 'assume', 'priority'].some((k) => typeof s[k] !== 'boolean')
  ) {
    throw new Error('Reglas inválidas.');
  }

  const terms = s.terms as Array<Record<string, unknown>>;
  if (
    terms.some(
      (t, i) =>
        !t ||
        !validInt(t.t, 1, 16) ||
        (i > 0 && t.t !== (terms[i - 1].t as number) + 1) ||
        !validInt(t.cover, 0, 100) ||
        !validInt(t.max, 0, 100) ||
        !validInt(t.price, 0, 100_000_000),
    )
  ) {
    throw new Error('Periodos o costos inválidos.');
  }

  const statusObj = s.status as Record<string, unknown>;
  if (plan.courses.some((c) => !VALID_STATUSES.has(statusObj[c.id] as CourseStatus))) {
    throw new Error('Faltan estados de materias.');
  }

  const pinsObj = s.pins as Record<string, unknown>;
  if (
    Object.entries(pinsObj).some(
      ([id, t]) =>
        !plan.courses.some((c) => c.id === id) ||
        !terms.some((q) => q.t === t),
    )
  ) {
    throw new Error('Asignación fija inválida.');
  }

  const pairsArr = s.pairs as Array<Record<string, unknown>>;
  if (!Array.isArray(pairsArr) || pairsArr.length > 820) {
    throw new Error('Preferencias inválidas.');
  }
  const seen = new Set<string>();
  for (const p of pairsArr) {
    if (
      !p ||
      p.a === p.b ||
      !plan.courses.some((c) => c.id === p.a) ||
      !plan.courses.some((c) => c.id === p.b) ||
      !validInt(p.weight, 1, 5)
    ) {
      throw new Error('Preferencia de materias inválida.');
    }
    const key = [String(p.a), String(p.b)].sort().join('/');
    if (seen.has(key)) throw new Error('Preferencia duplicada.');
    seen.add(key);
  }

  return {
    version: 3,
    plan: planId,
    status: statusObj as Record<string, CourseStatus>,
    assume: Boolean(s.assume),
    advance: s.advance as number,
    lag: s.lag as number,
    span: s.span as number,
    repeat: Boolean(s.repeat),
    priority: Boolean(s.priority),
    professional: s.professional as ProfessionalPolicy,
    project: Boolean(s.project),
    terms: terms.map((t) => ({
      t: t.t as number,
      cover: t.cover as number,
      max: t.max as number,
      price: t.price as number,
    })),
    pins: pinsObj as Record<string, number>,
    pairs: pairsArr.map((p) => ({
      a: String(p.a),
      b: String(p.b),
      weight: p.weight as number,
    })),
    notes: s.notes as Record<string, string>,
    language: s.language as LanguageStatus,
    enforceWindow: Boolean(s.enforceWindow),
    repeatFirstTermHard: Boolean(s.repeatFirstTermHard),
    minLoad: s.minLoad as number,
  };
}

export function planTemplate(plan: ProgramPlan) {
  return {
    name: 'Nombre del programa',
    version: 'Cohorte / versión',
    n: plan.n,
    cover: plan.cover,
    price: plan.price,
    source: plan.source || '',
    blocked: plan.blocked || '',
    courses: plan.courses.map((c) => ({ ...c, core: c.core ?? [], allReq: c.allReq ?? false })),
  };
}

export function validateCustomPlan(raw: unknown): ProgramPlan {
  const v = raw as Record<string, unknown>;
  if (
    !v ||
    typeof v !== 'object' ||
    typeof v.name !== 'string' ||
    !v.name.trim() ||
    v.name.length > 150 ||
    typeof v.version !== 'string' ||
    v.version.length > 150 ||
    !validInt(v.n, 1, 14) ||
    !validInt(v.cover, 0, 100) ||
    !validInt(v.price, 0, 100_000_000) ||
    !Array.isArray(v.courses) ||
    v.courses.length === 0 ||
    v.courses.length > 180
  ) {
    throw new Error('El formato del plan no es válido.');
  }

  const validId = (x: unknown): x is string =>
    typeof x === 'string' && /^[A-Z][A-Z0-9_-]{1,29}$/.test(x);
  const ids = new Set<string>();

  const courses = v.courses.map((rawCourse) => {
    const c = rawCourse as Record<string, unknown>;
    if (
      !c ||
      !validId(c.id) ||
      ids.has(c.id) ||
      typeof c.name !== 'string' ||
      !c.name.trim() ||
      c.name.length > 180 ||
      !validInt(c.level, 1, v.n as number) ||
      !validInt(c.cr, 0, 100) ||
      !Array.isArray(c.req) ||
      !Array.isArray(c.core) ||
      ![...c.req, ...c.core].every(validId) ||
      typeof c.allReq !== 'boolean' ||
      typeof c.professional !== 'boolean'
    ) {
      throw new Error('Materia inválida o código repetido.');
    }
    ids.add(c.id);
    return {
      id: c.id,
      name: c.name,
      level: c.level as number,
      cr: c.cr as number,
      req: c.req as string[],
      core: c.core as string[],
      allReq: c.allReq,
      professional: c.professional,
      fixedLevel: c.fixedLevel === true,
    };
  });

  if (courses.some((c) => [...c.req, ...c.core].some((r) => !ids.has(r) || r === c.id))) {
    throw new Error('Hay requisitos que no existen en la malla o apuntan a la propia materia.');
  }

  const done = new Set<string>();
  let changed = true;
  while (changed) {
    changed = false;
    for (const c of courses) {
      if (!done.has(c.id) && c.req.every((r) => done.has(r))) {
        done.add(c.id);
        changed = true;
      }
    }
  }
  if (done.size !== courses.length) {
    throw new Error('Hay una dependencia circular de prerrequisitos.');
  }
  if (!courses.some((c) => c.cr > 0)) {
    throw new Error('El plan no contiene créditos.');
  }

  let source = '';
  if (typeof v.source === 'string' && v.source) {
    try {
      const u = new URL(v.source);
      if (u.protocol === 'https:') source = u.href;
    } catch {
      source = '';
    }
  }

  return {
    name: v.name,
    version: v.version,
    n: v.n as number,
    cover: v.cover as number,
    price: v.price as number,
    source,
    courses,
    review: 'Importado localmente; no verificado por el proyecto',
    blocked: typeof v.blocked === 'string' ? v.blocked.slice(0, 1000) : '',
  };
}

export function hashCustomPlanKey(plan: ProgramPlan): string {
  const text = JSON.stringify(plan);
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `local_${(h >>> 0).toString(16)}`;
}

export function loadSavedState(
  planId: string,
  plan: ProgramPlan,
): { state: PlannerState; error: string } {
  try {
    const raw = localStorage.getItem(storageKey(planId));
    if (!raw) return { state: createDefaultState(planId, plan), error: '' };
    return { state: validateState(JSON.parse(raw), planId, plan), error: '' };
  } catch {
    return {
      state: createDefaultState(planId, plan),
      error: 'No se pudo recuperar el historial local. Se cargó la configuración inicial.',
    };
  }
}

export function saveState(planId: string, state: PlannerState): string {
  try {
    localStorage.setItem(storageKey(planId), JSON.stringify(state));
    return '';
  } catch {
    return 'No se pudo guardar automáticamente en este navegador.';
  }
}

export function loadCustomPlans(): Record<string, ProgramPlan> {
  const out: Record<string, ProgramPlan> = {};
  try {
    const raw = JSON.parse(localStorage.getItem(CUSTOM_PLANS_KEY) || '[]');
    if (Array.isArray(raw)) {
      for (const item of raw.slice(0, 30)) {
        try {
          const valid = validateCustomPlan(item);
          out[hashCustomPlanKey(valid)] = valid;
        } catch {
        }
      }
    }
  } catch {
  }
  return out;
}

export function saveCustomPlans(plans: Record<string, ProgramPlan>): boolean {
  try {
    const customOnly = Object.entries(plans)
      .filter(([k]) => k.startsWith('local_'))
      .map(([, v]) => v);
    localStorage.setItem(CUSTOM_PLANS_KEY, JSON.stringify(customOnly));
    return true;
  } catch {
    return false;
  }
}

export function saveTermsAcceptance(): void {
  try {
    localStorage.setItem(
      TERMS_KEY,
      JSON.stringify({ version: TERMS_VERSION, acceptedAt: new Date().toISOString() }),
    );
  } catch {
  }
}

export function getTermsAcceptance(): { version: string; acceptedAt: string } | null {
  try {
    const raw = localStorage.getItem(TERMS_KEY);
    return raw ? (JSON.parse(raw) as { version: string; acceptedAt: string }) : null;
  } catch {
    return null;
  }
}

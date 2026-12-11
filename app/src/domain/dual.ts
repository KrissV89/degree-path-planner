import { solve } from './solver';
import type {
  Course,
  PlannerState,
  ProgramPlan,
  SolveResult,
  Tarifas2027,
} from './types';

export interface DualMatch {
  id: string;
  origin: string;
  target: string;
  cr: number;
  kind: 'exact' | 'label-diff' | 'slot';
}

export interface DualSummary {
  originCredits: number;
  targetCredits: number;
  matches: DualMatch[];
  regular: DualMatch[];
  slots: DualMatch[];
  sharedCredits: number;
  estimatedCredits: number;
  separateCredits: number;
  included: number;
  maximum: number | null;
  rate: number;
  rateYear: number;
  officialJoint: boolean;
  blocked: boolean;
}

export type EquivalenceStatus = 'confirmed' | 'candidate' | 'rejected';

export interface DirectedEquivalence {
  originPlanId: string;
  originCourseId: string;
  targetPlanId: string;
  targetCourseId: string;
  status: EquivalenceStatus;
  evidence: string;
}

export interface DualScheduleResult {
  originDoneTerm: number | null;
  switchedToTargetRate: boolean;
  termRates: number[];
  solveResult: SolveResult;
}

const SPECIAL_DESTINATIONS = new Set([
  'matematicas',
  'economia',
  'ciencia_politica',
  'filosofia',
  'educacion',
  'musica',
]);

export function family(id: string): string {
  if (id.startsWith('mat_')) return 'matematicas';
  if (id.startsWith('admin_')) return 'administracion';
  if (id.startsWith('contaduria_')) return 'contaduria';
  if (id.startsWith('educacion_')) return 'educacion';
  return id;
}

export function eligible(id: string, p?: ProgramPlan | null): boolean {
  return id !== 'doble_programa' && !id.startsWith('local_') && Boolean(p) && Array.isArray(p?.courses);
}

const normalizeTitle = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, ' ')
    .trim();

// Generic slots are not actual course identities even if the slot code is equal.
const isGenericSlot = (c: Course): boolean =>
  /^(ELG|ELP|ELECT|OPT|ENFASIS)/.test(c.id) ||
  /\b(ELECTIVA|ELECTIVE|ENFASIS|COMPLEMENTARIA LIBRE)\b/.test(normalizeTitle(c.name));

export function pairs(origin: ProgramPlan, target: ProgramPlan): DualMatch[] {
  const byId = new Map(target.courses.map((c) => [c.id, c]));
  return origin.courses.flatMap((a) => {
    const b = byId.get(a.id);
    if (!b || a.cr <= 0 || a.cr !== b.cr) return [];
    const kind: DualMatch['kind'] =
      isGenericSlot(a) || isGenericSlot(b)
        ? 'slot'
        : normalizeTitle(a.name) === normalizeTitle(b.name)
          ? 'exact'
          : 'label-diff';
    return [{ id: a.id, origin: a.name, target: b.name, cr: a.cr, kind }];
  });
}

export function summarize(
  aid: string,
  bid: string,
  plans: Record<string, ProgramPlan>,
  tarifas?: Tarifas2027,
): DualSummary {
  const a = plans[aid];
  const b = plans[bid];
  if (!eligible(aid, a) || !eligible(bid, b) || family(aid) === family(bid)) {
    throw new Error('Selecciona dos carreras distintas.');
  }
  const matches = pairs(a, b);
  const regular = matches.filter((x) => x.kind !== 'slot');
  const slots = matches.filter((x) => x.kind === 'slot');
  const sumCr = (xs: { cr: number }[]) => xs.reduce((acc, x) => acc + x.cr, 0);
  const originCredits = sumCr(a.courses);
  const targetCredits = sumCr(b.courses);
  const sharedCredits = sumCr(regular);
  const included = a.cover;
  const maximum = included === 17 || included === 19 ? included + 6 : null;
  const specialRate = tarifas?.adicional.doble_destino_especial ?? 453800;
  const rate = SPECIAL_DESTINATIONS.has(family(bid)) ? specialRate : a.price;

  return {
    originCredits,
    targetCredits,
    matches,
    regular,
    slots,
    sharedCredits,
    estimatedCredits: originCredits + targetCredits - sharedCredits,
    separateCredits: originCredits + targetCredits,
    included,
    maximum,
    rate,
    rateYear: 2027,
    officialJoint:
      ['electrica', 'electronica'].includes(aid) &&
      ['electrica', 'electronica'].includes(bid),
    blocked: Boolean(a.blocked || b.blocked),
  };
}

/**
 * General directed dual-program solver for fixtures with explicitly confirmed equivalences.
 * Never merges `candidate` or `rejected` equivalences, scopes IDs by `planId:courseId`,
 * and models the marginal tariff switch once all origin courses are completed.
 */
export function solveConfirmedDualFixture(
  originId: string,
  originPlan: ProgramPlan,
  targetId: string,
  targetPlan: ProgramPlan,
  equivalences: DirectedEquivalence[],
  baseState: Omit<PlannerState, 'plan' | 'status'>,
  passedScopedIds: Set<string> = new Set(),
): DualScheduleResult {
  const confirmedMap = new Map<string, string>();
  for (const eq of equivalences) {
    if (eq.status !== 'confirmed') continue;
    if (eq.originPlanId === originId && eq.targetPlanId === targetId) {
      confirmedMap.set(`${targetId}:${eq.targetCourseId}`, `${originId}:${eq.originCourseId}`);
    }
  }

  const remapId = (planId: string, courseId: string): string => {
    const scoped = `${planId}:${courseId}`;
    return confirmedMap.get(scoped) ?? scoped;
  };

  const combinedCourses: Course[] = [];
  const seen = new Set<string>();
  const originCourseIds = new Set<string>();

  for (const c of originPlan.courses) {
    const id = `${originId}:${c.id}`;
    originCourseIds.add(id);
    seen.add(id);
    combinedCourses.push({
      ...c,
      id,
      req: c.req.map((r) => `${originId}:${r}`),
      core: (c.core || []).map((r) => `${originId}:${r}`),
    });
  }

  for (const c of targetPlan.courses) {
    const mappedId = remapId(targetId, c.id);
    if (seen.has(mappedId)) continue;
    seen.add(mappedId);
    combinedCourses.push({
      ...c,
      id: mappedId,
      req: c.req.map((r) => remapId(targetId, r)),
      core: (c.core || []).map((r) => remapId(targetId, r)),
    });
  }

  const dualPlan: ProgramPlan = {
    name: `${originPlan.name} + ${targetPlan.name}`,
    version: `${originPlan.version} / ${targetPlan.version}`,
    n: Math.max(originPlan.n, targetPlan.n),
    cover: originPlan.cover,
    price: originPlan.price,
    courses: combinedCourses,
  };

  const status: PlannerState['status'] = Object.fromEntries(
    combinedCourses.map((c) => [c.id, passedScopedIds.has(c.id) ? 'passed' : 'pending']),
  );

  const state: PlannerState = {
    ...baseState,
    plan: `${originId}+${targetId}`,
    status,
  };

  const solveResult = solve(dualPlan, state, { mode: 'v17_corrected' });
  const best = solveResult.profiles[0];
  let originDoneTerm: number | null = null;
  let switchedToTargetRate = false;
  const termRates = state.terms.map((t) => t.price);

  if (best) {
    const pendingOriginTerms = [...originCourseIds]
      .filter((id) => status[id] !== 'passed')
      .map((id) => best.assign[id])
      .filter((t): t is number => t !== undefined);
    originDoneTerm = pendingOriginTerms.length > 0 ? Math.max(...pendingOriginTerms) : 0;
    const targetRate = SPECIAL_DESTINATIONS.has(family(targetId)) ? 453800 : targetPlan.price;
    for (let i = 0; i < state.terms.length; i++) {
      if (state.terms[i].t > originDoneTerm) {
        termRates[i] = targetRate;
        switchedToTargetRate = true;
      }
    }
  }

  return {
    originDoneTerm,
    switchedToTargetRate,
    termRates,
    solveResult,
  };
}

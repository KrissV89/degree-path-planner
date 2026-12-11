export type CourseStatus = 'pending' | 'passed' | 'assumed' | 'failed' | 'unknown';

export type ReqExpr =
  | { kind: 'course'; id: string }
  | { kind: 'and'; items: ReqExpr[] }
  | { kind: 'or'; items: ReqExpr[] };

export interface Course {
  id: string;
  name: string;
  level: number;
  cr: number;
  req: string[];
  core?: string[];
  allReq?: boolean;
  reqAst?: ReqExpr;
  professional?: boolean;
  fixedLevel?: boolean;
}

export interface ProgramPlan {
  name: string;
  version: string;
  n: number;
  cover: number;
  price: number;
  source?: string;
  review?: string;
  blocked?: string;
  courses: Course[];
}

export interface CatalogPendingItem {
  name: string;
  url: string;
  status: string;
  document?: string;
}

export interface Tarifas2027 {
  moneda: string;
  fuente: string;
  adicional: {
    ingenieria: number;
    medicina_odontologia: number;
    otros: number;
    doble_destino_especial: number;
  };
  destinos_especiales: string[];
  intersemestral: {
    medicina: number;
    otros: number;
  };
  estado: string;
}

export interface TermConfig {
  t: number;
  cover: number;
  max: number;
  price: number;
}

export interface PairPreference {
  a: string;
  b: string;
  weight: number;
}

export type ProfessionalPolicy = 'prefer' | 'forbid' | 'any';
export type LanguageStatus = 'unknown' | 'done' | 'pending';
export type PolicyMode = 'v17_corrected' | 'v16_legacy';

export interface PlannerState {
  version: number;
  plan: string;
  status: Record<string, CourseStatus>;
  assume: boolean;
  advance: number;
  lag: number;
  span: number;
  repeat: boolean;
  priority: boolean;
  professional: ProfessionalPolicy;
  project: boolean;
  terms: TermConfig[];
  pins: Record<string, number>;
  pairs: PairPreference[];
  notes: Record<string, string>;
  language: LanguageStatus;
  /** V17: optional simulation window filter (off by default per V9 audit fix #1). */
  enforceWindow?: boolean;
  /** V17: optional hard first-term repeat filter (off by default per V9 audit fix #2). */
  repeatFirstTermHard?: boolean;
}

export interface PairStats {
  active: number;
  met: number;
  weight: number;
  total: number;
  penalty: number;
}

export interface ScheduleProfile {
  loads: number[];
  extras: number[];
  cost: number;
  extra: number;
  score: [number, number, number, number];
  pair: PairStats;
  assign: Record<string, number>;
  count: number;
  authorizationRequired: boolean;
  singleLevelTerms: boolean[];
}

export type SolveStatus =
  | 'optimal'
  | 'feasible_unproven'
  | 'infeasible_under_model'
  | 'incomplete_unproven'
  | 'input_invalid'
  | 'cancelled'
  | 'source_pending';

export interface SolveResult {
  required: number;
  lower: number;
  approved: number;
  unknown: number;
  count: number;
  profiles: ScheduleProfile[];
  errors: string[];
  nodes: number;
  complete: boolean;
  status: SolveStatus;
  mode: PolicyMode;
}

export interface ScenarioRow {
  approved: string[];
  ids: string[];
  required: number;
  lower: number;
  best: ScheduleProfile | null;
  reason: string;
}

export interface ManualValidationResult {
  errors: string[];
  profile: ScheduleProfile;
}

export interface SolveOptions {
  mode?: PolicyMode;
  maxNodes?: number;
  onProgress?: (nodes: number) => void;
}

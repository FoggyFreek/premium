import type { Result } from "../engine/campaign";

export function submission(r: Result, nickname: string) {
  return {
    id: r.id,
    nickname,
    company: r.name,
    years: r.years,
    seed: r.seed,
    version: r.version,
    mode: r.mode,
    day: r.day,
    eligible: r.eligible,
    policies: r.policies,
    premium: r.premium,
    claims: r.claims,
    costs: r.costs,
    investments: r.investments,
  };
}

export type Submission = ReturnType<typeof submission>;
export type Score = Pick<Submission, "id" | "nickname" | "company"> & {
  cents: number;
};
export type Board = { scores: Score[]; versions: string[] };

import type { Result } from "../engine/campaign";

export function submission(r: Result, nickname: string, run: string) {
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
    cumulativeCOR: r.cumulativeCOR,
    premium: r.premium,
    claims: r.claims,
    costs: r.costs,
    investments: r.investments,
    ethics: Math.round(r.ethics),
    reputation: Math.round(r.rep),
    run,
  };
}

export type Submission = ReturnType<typeof submission>;
export type Score = Pick<Submission, "id" | "nickname" | "company"> & {
  cents: number;
  ethics: number | null;
  reputation: number | null;
  // 1 once a replay of the decisions has produced this score.
  checked: number;
};
// A shared run waiting for its replay.
export type Pending = Pick<Score, "id" | "nickname" | "cents"> &
  Pick<Submission, "years" | "run"> & { entry: number };
export type Board = { scores: Score[]; versions: string[] };

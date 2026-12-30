import balance from "../../balance.json";
import {
  challenges,
  marketShare,
  rankedBusinessReason,
} from "../../src/config/challenges";
import type { Pending, Submission, Score } from "../../src/lib/scores";

// Only the D1 operations needed here. Local development uses the same SQL.
type Database = {
  prepare(sql: string): {
    bind(...args: (string | number | null)[]): {
      all<T>(): Promise<{ results: T[] }>;
    };
  };
};

function json(body: unknown, status = 200) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

function label(value: unknown, max: number) {
  return (
    typeof value === "string" &&
    value.length <= max &&
    !/[\p{Cc}\p{Bidi_Control}]/u.test(value) &&
    value.trim()
  );
}

function amount(n: unknown): n is number {
  return typeof n === "number" && Math.abs(n) <= 1e12;
}

function rating(n: unknown): n is number {
  return typeof n === "number" && Number.isInteger(n) && n >= 0 && n <= 100;
}

// Room for the decisions of a 15-year company, well below D1's 2 MB row limit.
const largestBody = 500_000;
// Runs wait here until someone replays them. Refuse new ones rather than fill
// the database when nobody does.
const longestQueue = 500;
const waiting = "version = ? AND checked = 0 AND run IS NOT NULL";
// Keep a bounded sample for manual review. Hidden IDs always stay reserved.
const retainedFailures = 50;

function validate(data: unknown) {
  if (!data || typeof data !== "object") return;
  const s = data as Partial<Submission>;
  const challenge = challenges.find((c) => c.years === s.years);
  const nickname = label(s.nickname, 24),
    company = label(s.company, 40);
  if (
    !nickname ||
    !company ||
    typeof s.id !== "string" ||
    !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(
      s.id,
    ) ||
    !challenge ||
    s.seed !== challenge.seed ||
    s.day !== challenge.years * 365 ||
    s.version !== balance.version ||
    s.mode !== "ranked" ||
    s.eligible !== true ||
    !s.policies ||
    !Number.isSafeInteger(s.policies) ||
    !rating(s.ethics) ||
    !rating(s.reputation) ||
    typeof s.run !== "string" ||
    !/^[A-Za-z0-9+/]+={0,2}$/.test(s.run)
  )
    return;

  // Quick checks only. scripts/verifyScores.ts replays the decisions later.
  const { premium, claims, costs, investments } = s;
  if (
    !amount(premium) ||
    premium <= 0 ||
    !amount(claims) ||
    claims < 0 ||
    !amount(costs) ||
    !amount(investments) ||
    !amount(s.cumulativeCOR) ||
    s.cumulativeCOR < 0
  )
    return;
  const underwriting = premium - claims - costs;
  if (
    rankedBusinessReason({
      years: challenge.years,
      marketShare: marketShare(s.policies, balance.values.population.start),
      cumulativeCOR: s.cumulativeCOR,
    })
  )
    return;
  const cents = Math.round((underwriting + investments) * 100);
  return [
    s.id,
    s.version,
    challenge.years,
    nickname,
    company,
    cents,
    s.ethics,
    s.reputation,
    s.run,
  ];
}

async function body(request: Request, limit: number) {
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json")
    return 415;
  if (!request.body) return 400;
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let length = 0,
    text = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.length;
    if (length > limit) {
      void reader.cancel();
      return 413;
    }
    text += decoder.decode(value, { stream: true });
  }
  try {
    return { data: JSON.parse(text + decoder.decode()) as unknown };
  } catch {
    return 400;
  }
}

async function submit(request: Request, db: Database) {
  const sent = await body(request, largestBody);
  if (typeof sent === "number") return json(null, sent);
  const values = validate(sent.data);
  if (!values) return json(null, 400);
  // Check capacity and reserve the slot in one statement, even for concurrent posts.
  const { results } = await db
    .prepare(
      `INSERT INTO scores(id, version, years, nickname, company, cents, ethics, reputation, run)
       SELECT ?,?,?,?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM scores WHERE ${waiting}) < ?
       ON CONFLICT(id) DO NOTHING RETURNING id`,
    )
    .bind(...values, balance.version, longestQueue)
    .all();
  if (results.length) return json(null, 201);
  // A retry is still a duplicate when the queue is full.
  const existing = await db
    .prepare("SELECT id FROM scores WHERE id = ?")
    .bind(values[0])
    .all();
  return json(null, existing.results.length ? 409 : 503);
}

// The checker proves itself with a secret. Comparing digests takes the same
// time whatever was sent.
async function trusted(request: Request, token?: string) {
  if (!token) return false;
  const digest = async (value: string) =>
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)),
    );
  const [sent, expected] = await Promise.all([
    digest(request.headers.get("authorization") ?? ""),
    digest("Bearer " + token),
  ]);
  return sent.reduce((n, byte, i) => n | (byte ^ expected[i]), 0) === 0;
}

async function queue(db: Database, query: URLSearchParams) {
  if (query.has("versions")) {
    const { results } = await db
      .prepare(
        "SELECT DISTINCT version FROM scores WHERE checked = ? AND run IS NOT NULL ORDER BY version DESC",
      )
      .bind(0)
      .all<{ version: string }>();
    return json({ versions: results.map((r) => r.version) });
  }
  const version = query.get("version") ?? balance.version;
  const after = Number(query.get("after") ?? 0);
  if (!Number.isSafeInteger(after) || after < 0) return json(null, 400);
  const { results } = await db
    .prepare(
      `SELECT entry, id, years, nickname, cents, run FROM scores
       WHERE ${waiting} AND entry > ? ORDER BY entry LIMIT 5`,
    )
    .bind(version, after)
    .all<Pending>();
  return json({ version, runs: results });
}

// A replayed run publishes the score its decisions earned and drops the log.
// Failed runs leave the board. Keep only the most recent rejected submissions.
async function decide(request: Request, db: Database) {
  const sent = await body(request, 2048);
  if (typeof sent === "number") return json(null, sent);
  const {
    id,
    cents,
    ethics,
    reputation,
    version = balance.version,
  } = (sent.data ?? {}) as Record<string, unknown>;
  // Old replay engines only return profit. Never retain client-reported ratings
  // on a checked score unless the replay supplied them.
  const legacy =
    version !== balance.version &&
    ethics === undefined &&
    reputation === undefined;
  if (
    typeof version !== "string" ||
    typeof id !== "string" ||
    (cents !== null &&
      (!Number.isSafeInteger(cents) ||
        (!legacy && (!rating(ethics) || !rating(reputation)))))
  )
    return json(null, 400);
  const { results } = await (
    cents === null
      ? db
          .prepare(
            `UPDATE scores SET checked = 2 WHERE id = ? AND ${waiting} RETURNING id`,
          )
          .bind(id, version)
      : db
          .prepare(
            `UPDATE scores SET checked = 1, cents = ?, ethics = ?, reputation = ?, run = NULL WHERE id = ? AND ${waiting} RETURNING id`,
          )
          .bind(
            cents as number,
            legacy ? null : (ethics as number),
            legacy ? null : (reputation as number),
            id,
            version,
          )
  ).all();
  if (!results.length) return json(null, 404);
  if (cents === null)
    await db
      .prepare(
        `UPDATE scores SET run = NULL WHERE entry IN (
         SELECT entry FROM scores WHERE checked = 2 AND run IS NOT NULL
         ORDER BY entry DESC LIMIT -1 OFFSET ?
       )`,
      )
      .bind(retainedFailures)
      .all();
  return json(null);
}

export async function onRequest({
  request,
  env,
}: {
  request: Request;
  env: { SCORES?: Database; VERIFY_TOKEN?: string };
}) {
  const query = new URL(request.url).searchParams;
  if (request.method === "GET" && query.has("release") && !query.has("queue"))
    return json({ version: balance.version });
  const db = env.SCORES;
  if (!db) return json(null, 503);
  try {
    if (request.method === "POST") return await submit(request, db);
    const checking = request.method === "GET" && query.has("queue");
    if (request.method === "PUT" || checking) {
      if (!(await trusted(request, env.VERIFY_TOKEN))) return json(null, 403);
      return await (checking ? queue(db, query) : decide(request, db));
    }
    if (request.method !== "GET") return json(null, 405);
    const years = Number(query.get("years"));
    const version = query.get("version") ?? balance.version;
    if (
      !challenges.some((c) => c.years === years) ||
      !/^\d{1,6}\.\d{1,6}\.\d{1,6}$/.test(version)
    )
      return json(null, 400);
    // Pending submissions have no rank. Within the verified board match
    // campaign.leaderboard before selecting the top 100. Old totals are NULL.
    const { results: scores } = await db
      .prepare(
        `SELECT id, nickname, company, cents, ethics, reputation, checked
         FROM scores WHERE version = ? AND years = ? AND checked <> 2
         ORDER BY checked DESC, (ethics + reputation) DESC, cents DESC, entry
         LIMIT 100`,
      )
      .bind(version, years)
      .all<Score>();
    const { results } = await db
      .prepare("SELECT DISTINCT version FROM scores WHERE version <> ?")
      .bind(balance.version)
      .all<{ version: string }>();
    return json({ scores, versions: results.map((r) => r.version) });
  } catch {
    return json(null, 503);
  }
}

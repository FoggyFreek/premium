import balance from "../../balance.json";
import { challenges } from "../../src/config/challenges";
import type { Submission, Score } from "../../src/lib/scores";

// Only the D1 operations needed here. Local development uses the same SQL.
type Database = {
  prepare(sql: string): {
    bind(...args: (string | number)[]): {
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
    s.policies < 1
  )
    return;

  // Aggregate checks only. Annual eligibility is attested by the game.
  const { premium, claims, costs, investments } = s;
  if (
    !amount(premium) ||
    premium <= 0 ||
    !amount(claims) ||
    claims < 0 ||
    !amount(costs) ||
    !amount(investments)
  )
    return;
  const underwriting = premium - claims - costs;
  if (Math.round(underwriting * 100) <= 0) return;
  const cents = Math.round((underwriting + investments) * 100);
  return [s.id, s.version, challenge.years, nickname, company, cents];
}

async function submit(request: Request, db: Database) {
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json")
    return json(null, 415);
  if (!request.body) return json(null, 400);
  const reader = request.body.getReader();
  const buffer = new Uint8Array(2048);
  let length = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (length + value.length > buffer.length) {
      void reader.cancel();
      return json(null, 413);
    }
    buffer.set(value, length);
    length += value.length;
  }
  let data;
  try {
    data = JSON.parse(new TextDecoder().decode(buffer.subarray(0, length)));
  } catch {
    return json(null, 400);
  }
  const values = validate(data);
  if (!values) return json(null, 400);
  const { results } = await db
    .prepare(
      "INSERT INTO scores(id, version, years, nickname, company, cents) VALUES(?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING RETURNING id",
    )
    .bind(...values)
    .all();
  return json(null, results.length ? 201 : 409);
}

export async function onRequest({
  request,
  env,
}: {
  request: Request;
  env: { SCORES?: Database };
}) {
  const db = env.SCORES;
  if (!db) return json(null, 503);
  try {
    if (request.method === "POST") return await submit(request, db);
    if (request.method !== "GET") return json(null, 405);
    const query = new URL(request.url).searchParams;
    const years = Number(query.get("years"));
    const version = query.get("version") ?? balance.version;
    if (
      !challenges.some((c) => c.years === years) ||
      !/^\d{1,6}\.\d{1,6}\.\d{1,6}$/.test(version)
    )
      return json(null, 400);
    const { results: scores } = await db
      .prepare(
        "SELECT id, nickname, company, cents FROM scores WHERE version = ? AND years = ? ORDER BY cents DESC, entry LIMIT 100",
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

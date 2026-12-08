// Shared storage for both participants, backed by Upstash Redis (REST API, no SDK needed).
// Vercel's Upstash integration sets KV_REST_API_URL / KV_REST_API_TOKEN; an Upstash
// database connected directly sets UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN.
//
//   GET /api/data                  -> { people: [person0 | null, person1 | null] }
//   PUT /api/data?user=<username>  -> saves that user's own participant data
//
// Each participant is stored under its own key, so the two people never overwrite each other.

const USERS = { sasidhar: 0, dyuthi: 1 };
const keyFor = (person) => `glowup:person:${person}`;
const MAX_BYTES = 500_000;

async function redis(command) {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) throw Object.assign(new Error("Storage is not configured"), { status: 503 });
  const res = await fetch(url, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(command),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body.error) throw new Error(body.error || `Redis request failed (${res.status})`);
  return body.result;
}

const isObject = (v) => v && typeof v === "object" && !Array.isArray(v);

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  try {
    if (req.method === "GET") {
      const values = await redis(["MGET", keyFor(0), keyFor(1)]);
      const people = values.map((v) => { try { return v ? JSON.parse(v) : null; } catch { return null; } });
      return res.status(200).json({ people });
    }

    if (req.method === "PUT") {
      const user = String(req.query.user || "").toLowerCase();
      if (!(user in USERS)) return res.status(403).json({ error: "Unknown user" });
      const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body;
      if (!isObject(body) || !isObject(body.records) || !isObject(body.weights) || typeof body.name !== "string") {
        return res.status(400).json({ error: "Expected { name, records, weights }" });
      }
      const value = JSON.stringify({
        name: body.name.slice(0, 80),
        records: body.records,
        weights: body.weights,
        updatedAt: new Date().toISOString(),
      });
      if (value.length > MAX_BYTES) return res.status(413).json({ error: "Data too large" });
      await redis(["SET", keyFor(USERS[user]), value]);
      return res.status(200).json({ ok: true });
    }

    res.setHeader("Allow", "GET, PUT");
    return res.status(405).json({ error: "Method not allowed" });
  } catch (err) {
    return res.status(err.status || 500).json({ error: err.message });
  }
}

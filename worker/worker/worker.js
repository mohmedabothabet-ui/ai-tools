// ردود الأبلكيشن — Cloudflare Worker + KV (مفيش أي سر في كود الأبلكيشن)
const O = "https://mohmedabothabet-ui.github.io";
const W = 7 * 86400;
const H = (e) => ({ "Access-Control-Allow-Origin": O, "Access-Control-Allow-Methods": "GET,POST,OPTIONS", "Access-Control-Allow-Headers": "Content-Type,X-Key", "Vary": "Origin", ...(e || {}) });
const J = (o, s) => new Response(JSON.stringify(o), { status: s || 200, headers: H({ "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }) });
const pad = (n) => String(n).padStart(13, "0");

async function pick(env, since, device) {
  const { keys } = await env.KV.list({ prefix: "m:", limit: 1000 });
  const out = [];
  for (const k of keys) {
    if (+k.name.slice(2, 15) <= since) continue;
    const m = await env.KV.get(k.name, "json");
    if (m && (!device || m.device === device)) out.push(m);
  }
  return out.sort((a, b) => a.ts - b.ts).slice(-50);
}

export default {
  async fetch(req, env) {
    const u = new URL(req.url), p = u.pathname.replace(/\/+$/, "") || "/";
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: H() });
    const key = req.headers.get("X-Key") || u.searchParams.get("key") || "";
    const owner = !!env.REPLY_KEY && key === env.REPLY_KEY;

    // الأبلكيشن: يبعت طلب
    if (p === "/msg" && req.method === "POST") {
      const b = await req.json().catch(() => null);
      const text = String((b && b.text) || "").trim().slice(0, 4000);
      const device = String((b && b.device) || "").slice(0, 64);
      if (!text || !device) return J({ error: "missing" }, 400);
      const now = Date.now();
      const hk = "r:" + (req.headers.get("CF-Connecting-IP") || "-") + ":" + Math.floor(now / 3600000);
      const hits = +(await env.KV.get(hk)) || 0;
      if (hits >= 20) return J({ error: "rate_limited" }, 429);
      await env.KV.put(hk, String(hits + 1), { expirationTtl: 3660 });
      const id = crypto.randomUUID();
      const rec = { id, device, text, ts: now, status: "pending", reply: "" };
      await env.KV.put("m:" + pad(now) + "-" + id, JSON.stringify(rec), { expirationTtl: W });
      await env.KV.put("last", device, { expirationTtl: W });
      return J({ id, ts: now });
    }

    // الأبلكيشن: يسأل عن الردود بتاعة الجهاز ده بس
    if (p === "/msgs") {
      const d = u.searchParams.get("device") || "";
      if (!d) return J({ error: "no_device" }, 400);
      return J({ now: Date.now(), msgs: await pick(env, +(u.searchParams.get("since") || 0), d) });
    }

    // محمد: صندوق الوارد (بالمفتاح) أو محادثة جهاز واحد (بمعرّف الجهاز)
    if (p === "/inbox") {
      const d = u.searchParams.get("device") || "";
      if (d && !owner) return J({ msgs: await pick(env, 0, d) });
      if (!owner) return J({ error: "unauthorized" }, 401);
      const all = await pick(env, 0, "");
      const msgs = u.searchParams.get("status") === "all" ? all : all.filter((m) => m.status === "pending");
      return J({ count: msgs.length, msgs });
    }

    // محمد: الرد (بالمفتاح)
    if (p === "/reply" && req.method === "POST") {
      if (!owner) return J({ error: "unauthorized" }, 401);
      const b = await req.json().catch(() => null);
      const id = String((b && b.id) || "");
      if (!id) return J({ error: "missing_id" }, 400);
      const { keys } = await env.KV.list({ prefix: "m:", limit: 1000 });
      for (const k of keys) {
        const m = await env.KV.get(k.name, "json");
        if (!m || m.id !== id) continue;
        m.reply = String((b && b.text) || "").trim().slice(0, 4000);
        m.status = String((b && b.status) || "done").slice(0, 20);
        m.reply_ts = Date.now();
        await env.KV.put(k.name, JSON.stringify(m), { expirationTtl: W });
        return J({ ok: true, id, status: m.status });
      }
      return J({ error: "not_found" }, 404);
    }

    return J({ ok: true, service: "app-replies" });
  }
};

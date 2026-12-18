/* ==========================================================
   四象日记 · 后端接口（Vercel Serverless Function）
   路由：/api/diary
   ----------------------------------------------------------
   环境变量（在 Vercel 项目 Settings → Environment Variables 里配）：
     SUPABASE_URL        https://你的项目ID.supabase.co
     SUPABASE_ANON_KEY   sb_publishable_xxxxxxxx
     SUPABASE_TABLE      可选，默认 diary_entries
   密钥只放在服务端，不会出现在浏览器代码和 GitHub 仓库里。
   ========================================================== */

module.exports = async function handler(req, res) {
  const base = String(process.env.SUPABASE_URL || "").replace(/\/+$/, "");
  const key = String(process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_PUBLISHABLE_KEY || "");
  const table = String(process.env.SUPABASE_TABLE || "diary_entries");

  if (!base || !key) {
    res.status(500).json({
      error: "SUPABASE_NOT_CONFIGURED",
      message: "请在 Vercel 环境变量里配置 SUPABASE_URL 和 SUPABASE_ANON_KEY"
    });
    return;
  }

  const authHeaders = {
    "apikey": key,
    "Authorization": "Bearer " + key,
    "Content-Type": "application/json"
  };

  try {
    if (req.method === "GET") {
      const r = await fetch(base + "/rest/v1/" + table + "?select=*&order=entry_date.asc", {
        headers: authHeaders
      });
      const text = await r.text();
      res.status(r.status);
      res.setHeader("Content-Type", "application/json");
      res.setHeader("Cache-Control", "no-store");
      res.end(text || "[]");
      return;
    }

    if (req.method === "POST") {
      const body = typeof req.body === "string" ? req.body : JSON.stringify(req.body || {});
      const r = await fetch(base + "/rest/v1/" + table + "?on_conflict=entry_date", {
        method: "POST",
        headers: Object.assign({}, authHeaders, {
          "Prefer": "resolution=merge-duplicates,return=minimal"
        }),
        body: body
      });
      const text = await r.text();
      res.status(r.status);
      res.setHeader("Content-Type", "application/json");
      res.end(text || "{}");
      return;
    }

    if (req.method === "DELETE") {
      const date = String((req.query && req.query.entry_date) || "");
      if (!date) {
        res.status(400).json({ error: "MISSING_ENTRY_DATE" });
        return;
      }
      const r = await fetch(base + "/rest/v1/" + table + "?entry_date=eq." + encodeURIComponent(date), {
        method: "DELETE",
        headers: authHeaders
      });
      res.status(r.status);
      res.end(await r.text());
      return;
    }

    res.status(405).json({ error: "METHOD_NOT_ALLOWED" });
  } catch (e) {
    res.status(502).json({
      error: "PROXY_ERROR",
      message: String((e && e.message) || e)
    });
  }
}

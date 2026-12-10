var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// src/lib/auth.js
var enc = new TextEncoder();
function b64url(bytes) {
  const arr = new Uint8Array(bytes);
  let s = "";
  for (let i = 0; i < arr.length; i++) s += String.fromCharCode(arr[i]);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
__name(b64url, "b64url");
function fromB64url(str3) {
  const s = atob(str3.replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}
__name(fromB64url, "fromB64url");
async function hmac(secret, data) {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(data)));
}
__name(hmac, "hmac");
var TOKEN_TTL = 12 * 60 * 60;
async function issueToken(password, ttl = TOKEN_TTL) {
  const payload = b64url(enc.encode(JSON.stringify({ exp: Math.floor(Date.now() / 1e3) + ttl })));
  return payload + "." + b64url(await hmac(password, payload));
}
__name(issueToken, "issueToken");
async function verifyToken(token, password) {
  if (!token || !password) return false;
  const [payload, sig] = String(token).split(".");
  if (!payload || !sig) return false;
  const expected = b64url(await hmac(password, payload));
  if (expected.length !== sig.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ sig.charCodeAt(i);
  if (diff !== 0) return false;
  try {
    const { exp } = JSON.parse(new TextDecoder().decode(fromB64url(payload)));
    return typeof exp === "number" && exp > Math.floor(Date.now() / 1e3);
  } catch {
    return false;
  }
}
__name(verifyToken, "verifyToken");
function bearer(request) {
  const h = request.headers.get("Authorization") || "";
  return h.startsWith("Bearer ") ? h.slice(7).trim() : "";
}
__name(bearer, "bearer");
async function requireAuth(request, env) {
  return verifyToken(bearer(request), env.ADMIN_PASSWORD);
}
__name(requireAuth, "requireAuth");
function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...extra }
  });
}
__name(json, "json");
var CATEGORIES = ["\u6E38\u620F", "3D \u4E16\u754C", "\u7F51\u9875\u5DE5\u5177", "\u52A8\u753B", "\u4EC5\u89C6\u9891"];

// src/api/works.js
var SORTS = {
  likes: "likes DESC, id ASC",
  name: "name ASC",
  new: "created_at DESC, id DESC",
  hot: "(clicks_play + clicks_repo + clicks_post) DESC, likes DESC, id ASC"
};
var WRITABLE = [
  "source_id",
  "name",
  "name_en",
  "desc",
  "desc_en",
  "play_url",
  "repo_url",
  "post_url",
  "author",
  "category",
  "video_only",
  "likes",
  "preview_gif",
  "thumb_url",
  "video_url",
  "video_duration_s",
  "published",
  "manual_override"
];
function str(v, max = 2e3) {
  return String(v ?? "").trim().slice(0, max);
}
__name(str, "str");
function int(v, dflt = 0) {
  const n = Number.parseInt(v, 10);
  return Number.isFinite(n) ? n : dflt;
}
__name(int, "int");
function num(v, dflt = 0) {
  const n = Number(v);
  return Number.isFinite(n) ? n : dflt;
}
__name(num, "num");
function normalizeField(field, value) {
  switch (field) {
    case "video_only":
    case "published":
    case "manual_override":
      return value ? 1 : 0;
    case "likes": {
      const n = Number.parseInt(value, 10);
      return Number.isFinite(n) ? Math.max(0, n) : 0;
    }
    case "source_id": {
      if (value === "" || value === null || value === void 0) return null;
      const n = Number.parseInt(value, 10);
      return Number.isFinite(n) ? n : null;
    }
    case "video_duration_s":
      return Math.max(0, num(value, 0));
    case "category":
      return CATEGORIES.includes(String(value)) ? String(value) : "\u6E38\u620F";
    case "desc":
    case "desc_en":
      return str(value, 1e3);
    case "name":
      return str(value, 200);
    default:
      return str(value, 800);
  }
}
__name(normalizeField, "normalizeField");
function validate(row) {
  if (!row.name) return "\u540D\u79F0\u5FC5\u586B";
  if (!row.video_only && !row.play_url) return "\u975E\u89C6\u9891\u7C7B\u4F5C\u54C1\u5FC5\u987B\u586B\u8BD5\u73A9\u94FE\u63A5";
  for (const f of ["play_url", "repo_url", "post_url", "preview_gif", "thumb_url", "video_url"]) {
    if (row[f] && !/^(https?:\/\/|\/)/i.test(row[f])) return `${f} \u5FC5\u987B\u662F http(s) \u94FE\u63A5\u6216\u7AD9\u5185\u8DEF\u5F84`;
  }
  return "";
}
__name(validate, "validate");
async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const isAdmin = url.searchParams.get("all") === "1" && await requireAuth(request, env);
  const q = str(url.searchParams.get("q"), 100);
  const cat = str(url.searchParams.get("cat"), 20);
  const sortKey = str(url.searchParams.get("sort"), 10);
  const sort = SORTS[sortKey] ? sortKey : "likes";
  const page = Math.max(1, int(url.searchParams.get("page"), 1));
  const pageSize = Math.min(100, Math.max(1, int(url.searchParams.get("pageSize"), 48)));
  const video = url.searchParams.get("video") === "1";
  const repo = url.searchParams.get("repo") === "1";
  const where = [];
  const args = [];
  if (!isAdmin) where.push("published = 1");
  if (!video) where.push("video_only = 0");
  if (repo) where.push("repo_url <> ''");
  if (cat && cat !== "\u5168\u90E8" && CATEGORIES.includes(cat)) {
    where.push("category = ?");
    args.push(cat);
  }
  if (q) {
    where.push("(name LIKE ? OR name_en LIKE ? OR desc LIKE ? OR author LIKE ?)");
    const like = `%${q}%`;
    args.push(like, like, like, like);
  }
  const whereSql = where.length ? "WHERE " + where.join(" AND ") : "";
  try {
    const [rows, total] = await Promise.all([
      env.DB.prepare(`SELECT * FROM works ${whereSql} ORDER BY ${SORTS[sort]} LIMIT ? OFFSET ?`).bind(...args, pageSize, (page - 1) * pageSize).all(),
      env.DB.prepare(`SELECT COUNT(*) AS n FROM works ${whereSql}`).bind(...args).first()
    ]);
    const totalCount = total?.n ?? 0;
    return json({
      items: rows.results ?? [],
      total: totalCount,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(totalCount / pageSize))
    });
  } catch (e) {
    return json({ error: "\u67E5\u8BE2\u5931\u8D25\uFF1A" + e.message }, 500);
  }
}
__name(onRequestGet, "onRequestGet");
async function onRequestPost({ request, env }) {
  if (!await requireAuth(request, env)) return json({ error: "\u9700\u8981\u767B\u5F55" }, 401);
  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "\u8BF7\u6C42\u4F53\u4E0D\u662F\u5408\u6CD5 JSON" }, 400);
  }
  const row = {};
  for (const f of WRITABLE) if (Object.prototype.hasOwnProperty.call(body, f)) row[f] = normalizeField(f, body[f]);
  row.name = row.name || "";
  row.video_only = row.video_only ?? 0;
  row.published = row.published ?? 1;
  row.likes = row.likes ?? 0;
  row.category = row.category || "\u6E38\u620F";
  row.manual_override = row.manual_override ?? 1;
  const err = validate(row);
  if (err) return json({ error: err }, 400);
  const cols = Object.keys(row);
  try {
    const res = await env.DB.prepare(
      `INSERT INTO works (${cols.join(", ")}, created_at, synced_at) VALUES (${cols.map(() => "?").join(", ")}, datetime('now'), datetime('now'))`
    ).bind(...cols.map((c) => row[c])).run();
    return json({ ok: true, id: res.meta?.last_row_id ?? null }, 201);
  } catch (e) {
    if (/UNIQUE/i.test(e.message)) return json({ error: "source_id \u5DF2\u5B58\u5728\uFF0C\u6362\u4E00\u4E2A" }, 409);
    return json({ error: "\u5199\u5165\u5931\u8D25\uFF1A" + e.message }, 500);
  }
}
__name(onRequestPost, "onRequestPost");

// src/api/work-id.js
async function onRequestPut({ request, env, params }) {
  if (!await requireAuth(request, env)) return json({ error: "\u9700\u8981\u767B\u5F55" }, 401);
  const id = Number.parseInt(params.id, 10);
  if (!Number.isFinite(id)) return json({ error: "id \u4E0D\u5408\u6CD5" }, 400);
  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "\u8BF7\u6C42\u4F53\u4E0D\u662F\u5408\u6CD5 JSON" }, 400);
  }
  const sets = [];
  const args = [];
  for (const f of WRITABLE) {
    if (Object.prototype.hasOwnProperty.call(body, f)) {
      sets.push(`${f} = ?`);
      args.push(normalizeField(f, body[f]));
    }
  }
  if (!sets.length) return json({ error: "\u6CA1\u6709\u8981\u66F4\u65B0\u7684\u5B57\u6BB5" }, 400);
  if (body.manual_override === void 0) sets.push("manual_override = 1");
  const err = validate({ name: "x", video_only: 0, play_url: "https://x.y", ...body });
  if (err) return json({ error: err }, 400);
  try {
    const res = await env.DB.prepare(`UPDATE works SET ${sets.join(", ")} WHERE id = ?`).bind(...args, id).run();
    if (!res.meta?.changes) return json({ error: "\u6CA1\u627E\u5230\u8FD9\u6761\u4F5C\u54C1" }, 404);
    return json({ ok: true, id });
  } catch (e) {
    return json({ error: "\u66F4\u65B0\u5931\u8D25\uFF1A" + e.message }, 500);
  }
}
__name(onRequestPut, "onRequestPut");
async function onRequestDelete({ request, env, params }) {
  if (!await requireAuth(request, env)) return json({ error: "\u9700\u8981\u767B\u5F55" }, 401);
  const id = Number.parseInt(params.id, 10);
  if (!Number.isFinite(id)) return json({ error: "id \u4E0D\u5408\u6CD5" }, 400);
  try {
    const res = await env.DB.prepare("DELETE FROM works WHERE id = ?").bind(id).run();
    if (!res.meta?.changes) return json({ error: "\u6CA1\u627E\u5230\u8FD9\u6761\u4F5C\u54C1" }, 404);
    return json({ ok: true, id });
  } catch (e) {
    return json({ error: "\u5220\u9664\u5931\u8D25\uFF1A" + e.message }, 500);
  }
}
__name(onRequestDelete, "onRequestDelete");

// src/api/login.js
async function onRequestPost2({ request, env }) {
  if (!env.ADMIN_PASSWORD) return json({ error: "\u670D\u52A1\u7AEF\u672A\u914D\u7F6E ADMIN_PASSWORD" }, 500);
  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "\u8BF7\u6C42\u4F53\u4E0D\u662F\u5408\u6CD5 JSON" }, 400);
  }
  const password = String(body?.password ?? "");
  if (!password) return json({ error: "\u8BF7\u8F93\u5165\u5BC6\u7801" }, 400);
  if (password !== env.ADMIN_PASSWORD) return json({ error: "\u5BC6\u7801\u4E0D\u5BF9" }, 401);
  return json({ token: await issueToken(env.ADMIN_PASSWORD), expiresIn: 43200 });
}
__name(onRequestPost2, "onRequestPost");

// src/api/stats.js
async function onRequestGet2({ env }) {
  try {
    const [cat, agg] = await Promise.all([
      env.DB.prepare("SELECT category, COUNT(*) AS n FROM works WHERE published = 1 GROUP BY category").all(),
      env.DB.prepare(
        `SELECT COUNT(*) AS total,
                SUM(CASE WHEN video_only = 0 THEN 1 ELSE 0 END) AS live,
                SUM(CASE WHEN video_only = 1 THEN 1 ELSE 0 END) AS video,
                SUM(CASE WHEN repo_url <> '' THEN 1 ELSE 0 END) AS with_repo,
                COUNT(DISTINCT LOWER(author)) AS authors,
                SUM(CASE WHEN published = 1 THEN 1 ELSE 0 END) AS published,
                SUM(clicks_play + clicks_repo + clicks_post) AS clicks
         FROM works`
      ).first()
    ]);
    return json({
      byCategory: Object.fromEntries((cat.results ?? []).map((r) => [r.category, r.n])),
      total: agg?.total ?? 0,
      live: agg?.live ?? 0,
      video: agg?.video ?? 0,
      withRepo: agg?.with_repo ?? 0,
      authors: agg?.authors ?? 0,
      published: agg?.published ?? 0,
      clicks: agg?.clicks ?? 0
    });
  } catch (e) {
    return json({ error: "\u7EDF\u8BA1\u5931\u8D25\uFF1A" + e.message }, 500);
  }
}
__name(onRequestGet2, "onRequestGet");

// src/lib/normalize.js
var SECTION_MAP = {
  \u6E38\u620F: "\u6E38\u620F",
  "3D \u573A\u666F": "3D \u4E16\u754C",
  "\u7F51\u9875\u4E0E\u5DE5\u5177": "\u7F51\u9875\u5DE5\u5177",
  "\u89C6\u9891\u4E0E\u52A8\u753B\uFF08\u9644\u6E90\u7801\uFF09": "\u52A8\u753B",
  "video-only": "\u4EC5\u89C6\u9891"
};
var URL_RE = /https?:\/\/[^\s，,）)]+/i;
function pickUrl(list) {
  for (const item of list || []) {
    const s = typeof item === "string" ? item : String(item?.url ?? "");
    const m = s.match(URL_RE);
    if (m) return m[0];
  }
  return "";
}
__name(pickUrl, "pickUrl");
function normalizeWork(raw, opts = {}) {
  const gifBase = opts.gifBase ?? "";
  const thumbBase = opts.thumbBase ?? "/thumbs/";
  const playUrl = String(raw.url ?? "").trim();
  const videoOnly = !playUrl;
  const video = Array.isArray(raw.videos) && raw.videos[0] ? raw.videos[0] : null;
  const githubInExtra = (raw.extra_links || []).find((l) => /github\.com/i.test(String(l)));
  const playIsRepo = /github\.com/i.test(playUrl);
  const repoUrl = playIsRepo ? playUrl : pickUrl(githubInExtra ? [githubInExtra] : []);
  const preview = String(raw.preview ?? "").trim();
  const file = preview.split("/").pop() || "";
  const thumb = file ? `${thumbBase}${file.replace(/\.gif$/i, ".webp")}` : "";
  return {
    source_id: Number.isFinite(Number(raw.id)) ? Number(raw.id) : null,
    name: String(raw.title_zh ?? raw.title ?? "").trim(),
    name_en: String(raw.title ?? "").trim(),
    desc: String(raw.description_zh ?? raw.description ?? "").trim(),
    desc_en: String(raw.description ?? "").trim(),
    author: String(raw.author ?? "").trim(),
    category: SECTION_MAP[raw.section] ?? "\u6E38\u620F",
    play_url: playUrl,
    repo_url: repoUrl,
    post_url: String(raw.post ?? "").trim(),
    likes: Number.isFinite(Number(raw.likes)) ? Math.max(0, Number(raw.likes)) : 0,
    video_only: videoOnly ? 1 : 0,
    preview_gif: preview ? preview.startsWith("http") ? preview : gifBase + preview : "",
    thumb_url: thumb,
    video_url: video ? String(video.url ?? "") : "",
    video_duration_s: video && Number.isFinite(Number(video.duration_s)) ? Number(video.duration_s) : 0,
    added_at: String(raw.added ?? "").trim()
  };
}
__name(normalizeWork, "normalizeWork");
var SYNC_FIELDS = [
  "name",
  "name_en",
  "desc",
  "desc_en",
  "author",
  "category",
  "play_url",
  "repo_url",
  "post_url",
  "preview_gif",
  "thumb_url",
  "video_url",
  "video_duration_s"
];
var METRIC_FIELDS = ["likes", "preview_gif", "thumb_url", "video_url", "video_duration_s"];

// src/lib/sync.js
var DEFAULT_SOURCES = [
  "https://raw.githubusercontent.com/fengyiqicoder/awesome-fable-5.2/main/data/works.json",
  "https://cdn.jsdelivr.net/gh/fengyiqicoder/awesome-fable-5.2@main/data/works.json"
];
async function fetchWorks(fetchImpl, sources = DEFAULT_SOURCES) {
  const errors = [];
  for (const url of sources) {
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const res = await fetchImpl(url, { headers: { accept: "application/json", "user-agent": "ai-games-nav-sync" } });
        if (!res.ok) throw new Error("HTTP " + res.status);
        const data = await res.json();
        if (!Array.isArray(data) || !data.length) throw new Error("\u8FD4\u56DE\u7684\u4E0D\u662F\u975E\u7A7A\u6570\u7EC4");
        return { works: data, source: url };
      } catch (e) {
        errors.push(`${url} #${attempt + 1}: ${e.message}`);
        await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
      }
    }
  }
  throw new Error("\u6240\u6709\u6570\u636E\u6E90\u90FD\u62C9\u53D6\u5931\u8D25\uFF1A\n" + errors.join("\n"));
}
__name(fetchWorks, "fetchWorks");
async function syncWorks(db, rawWorks, opts = {}) {
  const started = Date.now();
  const nowIso = (/* @__PURE__ */ new Date()).toISOString().replace("T", " ").slice(0, 19);
  const dryRun = !!opts.dryRun;
  const gifBase = opts.gifBase ?? "https://raw.githubusercontent.com/fengyiqicoder/awesome-fable-5.2/main/";
  const remote = rawWorks.map((w) => normalizeWork(w, { gifBase }));
  const remoteById = new Map(remote.filter((w) => w.source_id != null).map((w) => [w.source_id, w]));
  const existingRows = (await db.prepare("SELECT * FROM works WHERE source_id IS NOT NULL").all()).results ?? [];
  const existingById = new Map(existingRows.map((r) => [r.source_id, r]));
  const report = { remote: remote.length, inserted: 0, updated: 0, skipped: 0, manualProtected: 0, unpublished: 0, dryRun, at: nowIso };
  const stmts = [];
  const insertSql = `INSERT INTO works
    (source_id, name, name_en, desc, desc_en, author, category, play_url, repo_url, post_url, likes,
     video_only, preview_gif, thumb_url, video_url, video_duration_s, added_at, published, manual_override, synced_at, created_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,1,0,?,?)`;
  for (const w of remote) {
    const row = w.source_id != null ? existingById.get(w.source_id) : void 0;
    if (!row) {
      report.inserted++;
      if (!dryRun) {
        stmts.push(
          db.prepare(insertSql).bind(
            w.source_id,
            w.name,
            w.name_en,
            w.desc,
            w.desc_en,
            w.author,
            w.category,
            w.play_url,
            w.repo_url,
            w.post_url,
            w.likes,
            w.video_only,
            w.preview_gif,
            w.thumb_url,
            w.video_url,
            w.video_duration_s,
            w.added_at,
            nowIso,
            nowIso
          )
        );
      }
      continue;
    }
    const fields = row.manual_override ? METRIC_FIELDS : SYNC_FIELDS;
    const changed = [];
    for (const f of fields) {
      const a = w[f] === void 0 ? "" : w[f];
      const b = row[f] === void 0 || row[f] === null ? "" : row[f];
      if (String(a) !== String(b)) changed.push(f);
    }
    const needRepublish = row.published === 0;
    if (!changed.length && !needRepublish) {
      report.skipped++;
      if (row.manual_override) report.manualProtected++;
      continue;
    }
    if (row.manual_override) report.manualProtected++;
    report.updated++;
    if (!dryRun) {
      const sets = changed.map((f) => `${f} = ?`);
      const args = changed.map((f) => w[f]);
      if (needRepublish) sets.push("published = 1");
      sets.push("synced_at = ?");
      args.push(nowIso, row.id);
      stmts.push(db.prepare(`UPDATE works SET ${sets.join(", ")} WHERE id = ?`).bind(...args));
    }
  }
  const goneIds = existingRows.filter((r) => r.published === 1 && !remoteById.has(r.source_id));
  for (const r of goneIds) {
    report.unpublished++;
    if (!dryRun) {
      stmts.push(db.prepare("UPDATE works SET published = 0, synced_at = ? WHERE id = ?").bind(nowIso, r.id));
    }
  }
  if (!dryRun && stmts.length) {
    for (let i = 0; i < stmts.length; i += 100) {
      await db.batch(stmts.slice(i, i + 100));
    }
  }
  report.durationMs = Date.now() - started;
  report.total = report.inserted + report.updated + report.skipped;
  return report;
}
__name(syncWorks, "syncWorks");

// src/api/sync.js
async function onRequestPost3({ request, env }) {
  if (!await requireAuth(request, env)) return json({ error: "\u9700\u8981\u767B\u5F55" }, 401);
  const dryRun = new URL(request.url).searchParams.get("dry") === "1";
  const sources = env.WORKS_URL ? [env.WORKS_URL, ...DEFAULT_SOURCES] : DEFAULT_SOURCES;
  try {
    const { works, source } = await fetchWorks(fetch, sources);
    const report = await syncWorks(env.DB, works, { dryRun, gifBase: env.GIF_BASE });
    return json({ ok: true, source, ...report });
  } catch (e) {
    return json({ ok: false, error: e.message }, 502);
  }
}
__name(onRequestPost3, "onRequestPost");

// src/api/click.js
var KINDS = { play: "clicks_play", repo: "clicks_repo", post: "clicks_post" };
async function onRequestPost4({ request, env }) {
  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "\u8BF7\u6C42\u4F53\u4E0D\u662F\u5408\u6CD5 JSON" }, 400);
  }
  const col = KINDS[body?.kind];
  const id = Number.parseInt(body?.id, 10);
  if (!col || !Number.isFinite(id)) return json({ error: "\u53C2\u6570\u4E0D\u5408\u6CD5" }, 400);
  try {
    const res = await env.DB.prepare(
      `UPDATE works SET ${col} = ${col} + 1 WHERE id = ? AND published = 1`
    ).bind(id).run();
    if (!res.meta?.changes) return json({ error: "\u6CA1\u627E\u5230" }, 404);
    return json({ ok: true });
  } catch (e) {
    return json({ error: "\u8BA1\u6570\u5931\u8D25\uFF1A" + e.message }, 500);
  }
}
__name(onRequestPost4, "onRequestPost");

// src/api/model-sites.js
var SORTS2 = {
  new: "sort_order ASC, id DESC",
  clicks: "clicks DESC, id ASC",
  name: "name ASC"
};
var WRITABLE2 = [
  "name",
  "url",
  "home_url",
  "provider",
  "desc",
  "tags",
  "note",
  "sort_order",
  "published"
];
function str2(v, max = 500) {
  return String(v ?? "").trim().slice(0, max);
}
__name(str2, "str");
function int2(v, dflt = 0) {
  const n = Number.parseInt(v, 10);
  return Number.isFinite(n) ? n : dflt;
}
__name(int2, "int");
function normalizeField2(field, value) {
  switch (field) {
    case "published":
      return value ? 1 : 0;
    case "sort_order":
      return int2(value, 0);
    case "name":
      return str2(value, 120);
    case "desc":
      return str2(value, 1e3);
    case "note":
      return str2(value, 300);
    case "tags":
      return str2(value, 200);
    case "url":
    case "home_url":
      return str2(value, 800);
    default:
      return str2(value, 200);
  }
}
__name(normalizeField2, "normalizeField");
function validate2(row) {
  if (!row.name) return "\u540D\u79F0\u5FC5\u586B";
  if (!row.url) return "\u9080\u8BF7\u94FE\u63A5\u5FC5\u586B";
  for (const f of ["url", "home_url"]) {
    if (row[f] && !/^https?:\/\/[^\s]+$/i.test(row[f])) {
      return (f === "url" ? "\u9080\u8BF7\u94FE\u63A5" : "\u7AD9\u70B9\u4E3B\u9875") + "\u5FC5\u987B\u662F http(s) \u5730\u5740";
    }
  }
  return "";
}
__name(validate2, "validate");
async function onRequestGet3({ request, env }) {
  const url = new URL(request.url);
  const isAdmin = url.searchParams.get("all") === "1" && await requireAuth(request, env);
  const q = str2(url.searchParams.get("q"), 100);
  const sortKey = str2(url.searchParams.get("sort"), 10);
  const sort = SORTS2[sortKey] ? sortKey : "new";
  const page = Math.max(1, int2(url.searchParams.get("page"), 1));
  const pageSize = Math.min(500, Math.max(1, int2(url.searchParams.get("pageSize"), 100)));
  const where = [];
  const args = [];
  if (!isAdmin) where.push("published = 1");
  if (q) {
    where.push("(name LIKE ? OR desc LIKE ? OR provider LIKE ? OR tags LIKE ?)");
    const like = `%${q}%`;
    args.push(like, like, like, like);
  }
  const whereSql = where.length ? "WHERE " + where.join(" AND ") : "";
  try {
    const [rows, total] = await Promise.all([
      env.DB.prepare(`SELECT * FROM model_sites ${whereSql} ORDER BY ${SORTS2[sort]} LIMIT ? OFFSET ?`).bind(...args, pageSize, (page - 1) * pageSize).all(),
      env.DB.prepare(`SELECT COUNT(*) AS n FROM model_sites ${whereSql}`).bind(...args).first()
    ]);
    const totalCount = total?.n ?? 0;
    return json({
      items: rows.results ?? [],
      total: totalCount,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(totalCount / pageSize))
    });
  } catch (e) {
    return json({ error: "\u67E5\u8BE2\u5931\u8D25\uFF1A" + e.message }, 500);
  }
}
__name(onRequestGet3, "onRequestGet");
async function onRequestPost5({ request, env }) {
  if (!await requireAuth(request, env)) return json({ error: "\u9700\u8981\u767B\u5F55" }, 401);
  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "\u8BF7\u6C42\u4F53\u4E0D\u662F\u5408\u6CD5 JSON" }, 400);
  }
  const row = {};
  for (const f of WRITABLE2) if (Object.prototype.hasOwnProperty.call(body, f)) row[f] = normalizeField2(f, body[f]);
  row.name = row.name || "";
  row.url = row.url || "";
  row.published = row.published ?? 1;
  row.sort_order = row.sort_order ?? 0;
  const err = validate2(row);
  if (err) return json({ error: err }, 400);
  const cols = Object.keys(row);
  try {
    const res = await env.DB.prepare(
      `INSERT INTO model_sites (${cols.join(", ")}, created_at) VALUES (${cols.map(() => "?").join(", ")}, datetime('now'))`
    ).bind(...cols.map((c) => row[c])).run();
    return json({ ok: true, id: res.meta?.last_row_id ?? null }, 201);
  } catch (e) {
    return json({ error: "\u5199\u5165\u5931\u8D25\uFF1A" + e.message }, 500);
  }
}
__name(onRequestPost5, "onRequestPost");

// src/api/model-site-id.js
function parseId(params) {
  const id = Number.parseInt(params.id, 10);
  return Number.isFinite(id) ? id : null;
}
__name(parseId, "parseId");
async function onRequestPut2({ request, env, params }) {
  if (!await requireAuth(request, env)) return json({ error: "\u9700\u8981\u767B\u5F55" }, 401);
  const id = parseId(params);
  if (id === null) return json({ error: "id \u4E0D\u5408\u6CD5" }, 400);
  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "\u8BF7\u6C42\u4F53\u4E0D\u662F\u5408\u6CD5 JSON" }, 400);
  }
  const sets = [];
  const args = [];
  for (const f of WRITABLE2) {
    if (Object.prototype.hasOwnProperty.call(body, f)) {
      sets.push(`${f} = ?`);
      args.push(normalizeField2(f, body[f]));
    }
  }
  if (!sets.length) return json({ error: "\u6CA1\u6709\u8981\u66F4\u65B0\u7684\u5B57\u6BB5" }, 400);
  const err = validate2({ name: "x", url: "https://x.y", ...body });
  if (err) return json({ error: err }, 400);
  sets.push("updated_at = datetime('now')");
  try {
    const res = await env.DB.prepare(`UPDATE model_sites SET ${sets.join(", ")} WHERE id = ?`).bind(...args, id).run();
    if (!res.meta?.changes) return json({ error: "\u6CA1\u627E\u5230\u8FD9\u6761\u7AD9\u70B9" }, 404);
    return json({ ok: true, id });
  } catch (e) {
    return json({ error: "\u66F4\u65B0\u5931\u8D25\uFF1A" + e.message }, 500);
  }
}
__name(onRequestPut2, "onRequestPut");
async function onRequestDelete2({ request, env, params }) {
  if (!await requireAuth(request, env)) return json({ error: "\u9700\u8981\u767B\u5F55" }, 401);
  const id = parseId(params);
  if (id === null) return json({ error: "id \u4E0D\u5408\u6CD5" }, 400);
  try {
    const res = await env.DB.prepare("DELETE FROM model_sites WHERE id = ?").bind(id).run();
    if (!res.meta?.changes) return json({ error: "\u6CA1\u627E\u5230\u8FD9\u6761\u7AD9\u70B9" }, 404);
    return json({ ok: true, id });
  } catch (e) {
    return json({ error: "\u5220\u9664\u5931\u8D25\uFF1A" + e.message }, 500);
  }
}
__name(onRequestDelete2, "onRequestDelete");
async function onClickPost({ env, params }) {
  const id = parseId(params);
  if (id === null) return json({ error: "id \u4E0D\u5408\u6CD5" }, 400);
  try {
    const res = await env.DB.prepare(
      "UPDATE model_sites SET clicks = clicks + 1 WHERE id = ? AND published = 1"
    ).bind(id).run();
    if (!res.meta?.changes) return json({ error: "\u6CA1\u627E\u5230" }, 404);
    return json({ ok: true });
  } catch (e) {
    return json({ error: "\u8BA1\u6570\u5931\u8D25\uFF1A" + e.message }, 500);
  }
}
__name(onClickPost, "onClickPost");

// src/api/upload.js
var ALLOWED = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif"
};
var MAX_BYTES = 5 * 1024 * 1024;
function sniffType(bytes) {
  const b = bytes;
  if (b.length >= 8 && b[0] === 137 && b[1] === 80 && b[2] === 78 && b[3] === 71 && b[4] === 13 && b[5] === 10 && b[6] === 26 && b[7] === 10) return "image/png";
  if (b.length >= 3 && b[0] === 255 && b[1] === 216 && b[2] === 255) return "image/jpeg";
  if (b.length >= 6 && b[0] === 71 && b[1] === 73 && b[2] === 70 && b[3] === 56) return "image/gif";
  if (b.length >= 12 && b[0] === 82 && b[1] === 73 && b[2] === 70 && b[3] === 70 && b[8] === 87 && b[9] === 69 && b[10] === 66 && b[11] === 80) return "image/webp";
  return "";
}
__name(sniffType, "sniffType");
function publicUrl(env, key) {
  const base = String(env.MEDIA_BASE_URL || "").replace(/\/+$/, "");
  return base ? `${base}/${key}` : `/media/${key}`;
}
__name(publicUrl, "publicUrl");
async function onRequestPost6({ request, env }) {
  if (!await requireAuth(request, env)) return json({ error: "\u9700\u8981\u767B\u5F55" }, 401);
  if (!env.MEDIA) return json({ error: "\u672A\u914D\u7F6E\u56FE\u7247\u5B58\u50A8\uFF08R2 \u7ED1\u5B9A MEDIA\uFF09" }, 500);
  let file;
  try {
    const form = await request.formData();
    file = form.get("file");
  } catch {
    return json({ error: "\u8BF7\u6C42\u4F53\u5FC5\u987B\u662F multipart/form-data" }, 400);
  }
  if (!file || typeof file.arrayBuffer !== "function") return json({ error: "\u7F3A\u5C11\u6587\u4EF6\u5B57\u6BB5 file" }, 400);
  if (file.size > MAX_BYTES) return json({ error: `\u56FE\u7247\u4E0D\u80FD\u8D85\u8FC7 ${MAX_BYTES / 1024 / 1024}MB` }, 413);
  const buf = new Uint8Array(await file.arrayBuffer());
  const type = sniffType(buf);
  if (!ALLOWED[type]) return json({ error: "\u53EA\u652F\u6301 PNG / JPEG / WEBP / GIF \u56FE\u7247" }, 415);
  const ext = ALLOWED[type];
  const key = `works/${crypto.randomUUID()}.${ext}`;
  try {
    await env.MEDIA.put(key, buf, {
      httpMetadata: { contentType: type, cacheControl: "public, max-age=31536000, immutable" }
    });
  } catch (e) {
    return json({ error: "\u4E0A\u4F20\u5931\u8D25\uFF1A" + e.message }, 500);
  }
  return json({ ok: true, key, url: publicUrl(env, key), size: buf.length, type }, 201);
}
__name(onRequestPost6, "onRequestPost");
async function onRequestMediaGet({ request, env, params }) {
  if (!env.MEDIA) return new Response("not found", { status: 404 });
  const key = String(params?.key || "");
  if (!key || key.includes("..") || key.startsWith("/")) return new Response("bad key", { status: 400 });
  const obj = await env.MEDIA.get(key);
  if (!obj) return new Response("not found", { status: 404 });
  const etag = obj.httpEtag;
  if (etag && request.headers.get("if-none-match") === etag) {
    return new Response(null, { status: 304, headers: { etag } });
  }
  const headers = {
    "content-type": obj.httpMetadata?.contentType || "application/octet-stream",
    "cache-control": obj.httpMetadata?.cacheControl || "public, max-age=31536000, immutable",
    "access-control-allow-origin": "*"
  };
  if (etag) headers.etag = etag;
  return new Response(obj.body, { headers });
}
__name(onRequestMediaGet, "onRequestMediaGet");

// src/index.js
var CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET,POST,PUT,DELETE,OPTIONS",
  "access-control-allow-headers": "Authorization,Content-Type",
  "access-control-max-age": "86400"
};
function withCors(res) {
  if (!res || !res.headers) return res;
  const h = new Headers(res.headers);
  for (const [k, v] of Object.entries(CORS)) h.set(k, v);
  return new Response(res.body, { status: res.status, headers: h });
}
__name(withCors, "withCors");
async function route(request, env) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, "") || "/";
  const method = request.method;
  if (method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (path === "/api/works") {
    if (method === "GET") return onRequestGet({ request, env });
    if (method === "POST") return onRequestPost({ request, env });
    return json({ error: "\u65B9\u6CD5\u4E0D\u5141\u8BB8" }, 405);
  }
  const m = path.match(/^\/api\/works\/(\d+)$/);
  if (m) {
    const params = { id: m[1] };
    if (method === "PUT") return onRequestPut({ request, env, params });
    if (method === "DELETE") return onRequestDelete({ request, env, params });
    if (method === "GET") {
      const row = await env.DB.prepare("SELECT * FROM works WHERE id = ?").bind(Number(m[1])).first();
      return row ? json(row) : json({ error: "\u6CA1\u627E\u5230" }, 404);
    }
    return json({ error: "\u65B9\u6CD5\u4E0D\u5141\u8BB8" }, 405);
  }
  if (path === "/api/model-sites") {
    if (method === "GET") return onRequestGet3({ request, env });
    if (method === "POST") return onRequestPost5({ request, env });
    return json({ error: "\u65B9\u6CD5\u4E0D\u5141\u8BB8" }, 405);
  }
  const mc = path.match(/^\/api\/model-sites\/(\d+)\/click$/);
  if (mc && method === "POST") return onClickPost({ env, params: { id: mc[1] } });
  const ms = path.match(/^\/api\/model-sites\/(\d+)$/);
  if (ms) {
    const params = { id: ms[1] };
    if (method === "PUT") return onRequestPut2({ request, env, params });
    if (method === "DELETE") return onRequestDelete2({ request, env, params });
    return json({ error: "\u65B9\u6CD5\u4E0D\u5141\u8BB8" }, 405);
  }
  if (path === "/api/upload" && method === "POST") return onRequestPost6({ request, env });
  if (path === "/api/login" && method === "POST") return onRequestPost2({ request, env });
  if (path === "/api/stats" && method === "GET") return onRequestGet2({ request, env });
  if (path === "/api/sync" && method === "POST") return onRequestPost3({ request, env });
  if (path === "/api/click" && method === "POST") return onRequestPost4({ request, env });
  if (path === "/api/health") return json({ ok: true, at: (/* @__PURE__ */ new Date()).toISOString() });
  return json({ error: "\u63A5\u53E3\u4E0D\u5B58\u5728", path }, 404);
}
__name(route, "route");
var SUPPORTED_LANGS = ["zh", "en", "ja", "ko", "es"];
function detectLang(request) {
  const url = new URL(request.url);
  const norm = /* @__PURE__ */ __name((v) => {
    v = String(v || "").toLowerCase();
    if (v.indexOf("zh") === 0) return "zh";
    if (v.indexOf("ja") === 0) return "ja";
    if (v.indexOf("ko") === 0) return "ko";
    if (v.indexOf("es") === 0) return "es";
    if (v.indexOf("en") === 0) return "en";
    return "";
  }, "norm");
  const fromQuery = norm(url.searchParams.get("lang"));
  if (fromQuery) return fromQuery;
  const cookie = request.headers.get("cookie") || "";
  const m = cookie.match(/(?:^|;\s*)nav-lang=([^;]+)/);
  const fromCookie = m ? norm(decodeURIComponent(m[1])) : "";
  if (fromCookie) return fromCookie;
  const al = request.headers.get("accept-language") || "";
  const ranked = al.split(",").map((part) => {
    const [tag, ...params] = part.trim().split(";");
    const q = params.map((s) => s.trim()).find((s) => s.startsWith("q="));
    return { tag, q: q ? Number(q.slice(2)) || 0 : 1 };
  }).filter((x) => x.tag).sort((a, b) => b.q - a.q);
  for (const { tag } of ranked) {
    const lg = norm(tag);
    if (lg) return lg;
  }
  return "en";
}
__name(detectLang, "detectLang");
function htmlLang(lang) {
  return lang === "zh" ? "zh-CN" : lang;
}
__name(htmlLang, "htmlLang");
function setLangCookie(res, lang) {
  if (!SUPPORTED_LANGS.includes(lang)) return res;
  const h = new Headers(res.headers);
  h.append("set-cookie", `nav-lang=${encodeURIComponent(lang)}; Path=/; Max-Age=31536000; SameSite=Lax`);
  return new Response(res.body, { status: res.status, headers: h });
}
__name(setLangCookie, "setLangCookie");
var src_default = {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/")) {
      try {
        return withCors(await route(request, env));
      } catch (e) {
        return withCors(json({ error: "\u670D\u52A1\u7AEF\u5F02\u5E38\uFF1A" + e.message }, 500));
      }
    }
    if (url.pathname.startsWith("/media/") && request.method === "GET") {
      return onRequestMediaGet({ request, env, params: { key: url.pathname.slice("/media/".length) } });
    }
    const res = await env.ASSETS.fetch(request);
    const ctype = res.headers.get("content-type") || "";
    if (request.method === "GET" && ctype.includes("text/html")) {
      const lang = detectLang(request);
      const html = (await res.text()).replace(/<html ([^>]*)lang="[^"]*"/i, `<html $1lang="${htmlLang(lang)}" data-lang="${lang}"`);
      const out = new Response(html, { status: res.status, headers: res.headers });
      out.headers.set("content-type", "text/html; charset=utf-8");
      out.headers.set("vary", "Accept-Language, Cookie");
      out.headers.delete("etag");
      out.headers.delete("last-modified");
      return setLangCookie(out, lang);
    }
    return res;
  },
  // Cloudflare Cron Triggers 入口：每天跑一次同步
  async scheduled(event, env, ctx) {
    ctx.waitUntil(
      (async () => {
        const sources = env.WORKS_URL ? [env.WORKS_URL, ...DEFAULT_SOURCES] : DEFAULT_SOURCES;
        try {
          const { works: rawWorks, source } = await fetchWorks(fetch, sources);
          const report = await syncWorks(env.DB, rawWorks, { gifBase: env.GIF_BASE });
          console.log("[cron] sync ok", JSON.stringify({ source, ...report }));
        } catch (e) {
          console.error("[cron] sync failed", e.message);
          throw e;
        }
      })()
    );
  }
};

// node_modules/wrangler/templates/middleware/middleware-ensure-req-body-drained.ts
var drainBody = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } finally {
    try {
      if (request.body !== null && !request.bodyUsed) {
        const reader = request.body.getReader();
        while (!(await reader.read()).done) {
        }
      }
    } catch (e) {
      console.error("Failed to drain the unused request body.", e);
    }
  }
}, "drainBody");
var middleware_ensure_req_body_drained_default = drainBody;

// node_modules/wrangler/templates/middleware/middleware-miniflare3-json-error.ts
function reduceError(e) {
  return {
    name: e?.name,
    message: e?.message ?? String(e),
    stack: e?.stack,
    cause: e?.cause === void 0 ? void 0 : reduceError(e.cause)
  };
}
__name(reduceError, "reduceError");
var jsonError = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } catch (e) {
    const error = reduceError(e);
    const body = JSON.stringify(error);
    const headers = {
      "Content-Type": "application/json",
      "MF-Experimental-Error-Stack": "true"
    };
    const encoded = encodeURIComponent(body);
    if (encoded.length <= 8192) {
      headers["MF-Experimental-Error-Stack-Payload"] = encoded;
    }
    return new Response(body, { status: 500, headers });
  }
}, "jsonError");
var middleware_miniflare3_json_error_default = jsonError;

// .wrangler/tmp/bundle-vVVqK0/middleware-insertion-facade.js
var __INTERNAL_WRANGLER_MIDDLEWARE__ = [
  middleware_ensure_req_body_drained_default,
  middleware_miniflare3_json_error_default
];
var middleware_insertion_facade_default = src_default;

// node_modules/wrangler/templates/middleware/common.ts
var __facade_middleware__ = [];
function __facade_register__(...args) {
  __facade_middleware__.push(...args.flat());
}
__name(__facade_register__, "__facade_register__");
function __facade_invokeChain__(request, env, ctx, dispatch, middlewareChain) {
  const [head, ...tail] = middlewareChain;
  const middlewareCtx = {
    dispatch,
    next(newRequest, newEnv) {
      return __facade_invokeChain__(newRequest, newEnv, ctx, dispatch, tail);
    }
  };
  return head(request, env, ctx, middlewareCtx);
}
__name(__facade_invokeChain__, "__facade_invokeChain__");
function __facade_invoke__(request, env, ctx, dispatch, finalMiddleware) {
  return __facade_invokeChain__(request, env, ctx, dispatch, [
    ...__facade_middleware__,
    finalMiddleware
  ]);
}
__name(__facade_invoke__, "__facade_invoke__");

// .wrangler/tmp/bundle-vVVqK0/middleware-loader.entry.ts
var __Facade_ScheduledController__ = class ___Facade_ScheduledController__ {
  constructor(scheduledTime, cron, noRetry) {
    this.scheduledTime = scheduledTime;
    this.cron = cron;
    this.#noRetry = noRetry;
  }
  scheduledTime;
  cron;
  static {
    __name(this, "__Facade_ScheduledController__");
  }
  #noRetry;
  noRetry() {
    if (!(this instanceof ___Facade_ScheduledController__)) {
      throw new TypeError("Illegal invocation");
    }
    this.#noRetry();
  }
};
function wrapExportedHandler(worker) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return worker;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  const fetchDispatcher = /* @__PURE__ */ __name(function(request, env, ctx) {
    if (worker.fetch === void 0) {
      throw new Error("Handler does not export a fetch() function.");
    }
    return worker.fetch(request, env, ctx);
  }, "fetchDispatcher");
  return {
    ...worker,
    fetch(request, env, ctx) {
      const dispatcher = /* @__PURE__ */ __name(function(type, init) {
        if (type === "scheduled" && worker.scheduled !== void 0) {
          const controller = new __Facade_ScheduledController__(
            Date.now(),
            init.cron ?? "",
            () => {
            }
          );
          return worker.scheduled(controller, env, ctx);
        }
      }, "dispatcher");
      return __facade_invoke__(request, env, ctx, dispatcher, fetchDispatcher);
    }
  };
}
__name(wrapExportedHandler, "wrapExportedHandler");
function wrapWorkerEntrypoint(klass) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return klass;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  return class extends klass {
    #fetchDispatcher = /* @__PURE__ */ __name((request, env, ctx) => {
      this.env = env;
      this.ctx = ctx;
      if (super.fetch === void 0) {
        throw new Error("Entrypoint class does not define a fetch() function.");
      }
      return super.fetch(request);
    }, "#fetchDispatcher");
    #dispatcher = /* @__PURE__ */ __name((type, init) => {
      if (type === "scheduled" && super.scheduled !== void 0) {
        const controller = new __Facade_ScheduledController__(
          Date.now(),
          init.cron ?? "",
          () => {
          }
        );
        return super.scheduled(controller);
      }
    }, "#dispatcher");
    fetch(request) {
      return __facade_invoke__(
        request,
        this.env,
        this.ctx,
        this.#dispatcher,
        this.#fetchDispatcher
      );
    }
  };
}
__name(wrapWorkerEntrypoint, "wrapWorkerEntrypoint");
var WRAPPED_ENTRY;
if (typeof middleware_insertion_facade_default === "object") {
  WRAPPED_ENTRY = wrapExportedHandler(middleware_insertion_facade_default);
} else if (typeof middleware_insertion_facade_default === "function") {
  WRAPPED_ENTRY = wrapWorkerEntrypoint(middleware_insertion_facade_default);
}
var middleware_loader_entry_default = WRAPPED_ENTRY;
export {
  __INTERNAL_WRANGLER_MIDDLEWARE__,
  middleware_loader_entry_default as default,
  detectLang
};
//# sourceMappingURL=index.js.map

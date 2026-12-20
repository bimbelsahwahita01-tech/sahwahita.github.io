// Menyisipkan tag Open Graph (judul, deskripsi, foto sampul) untuk link /berita/ID dan /video/ID
// supaya WhatsApp, Facebook, Telegram, dll dapat menampilkan pratinjau berita.
const SUPABASE_URL = "https://mzrblchaoezhrawbmkdk.supabase.co";
const SUPABASE_KEY = "sb_publishable_do1eWtuMBu6t8WmYql4hkg_or2Tmuo1";

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));


// ---- pratinjau link /video/ID (jalur terpisah; bila gagal, halaman utama tetap tampil) ----
async function handleVideo(request, env, url, id) {
  const page = await env.ASSETS.fetch(new Request(new URL("/", url.origin)));
  let html = await page.text();
  const fallback = () =>
    new Response(html, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=300" } });
  const debug = url.searchParams.get("debug") === "1";
  const info = { id, versi: "video-v4" };
  const out = () =>
    debug
      ? new Response(JSON.stringify(info, null, 2), { headers: { "content-type": "text/plain; charset=utf-8" } })
      : fallback();
  try {
    const api = `${SUPABASE_URL}/rest/v1/items?kind=eq.videos&id=eq.${encodeURIComponent(id)}&select=data&limit=1`;
    const r = await fetch(api, { headers: { apikey: SUPABASE_KEY } });
    const rows = await r.json();
    const v = Array.isArray(rows) && rows[0] && rows[0].data;
    info.supabaseStatus = r.status;
    info.videoDitemukan = !!v;
    if (!v) return out();
    info.linkVideo = v.url;
    const title = esc(v.title || "Video SAHWAHITA");
    const plain = String(v.desc || "").replace(/\*\*/g, "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
    const desc = esc(plain.length > 160 ? plain.slice(0, 157) + "..." : plain || "Video SAHWAHITA - BIMBEL - CAT");
    const yt = String(v.url || "").match(/(?:youtube\.com\/(?:watch\?(?:[^#]*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})/i);
    let image = v.image && /^https?:\/\//.test(v.image) ? v.image : "";
    info.gambarSampulAdmin = image ? image.slice(0, 120) : "(kosong / bukan URL)";
    if (!image && yt) image = `https://i.ytimg.com/vi/${yt[1]}/hqdefault.jpg`;
    if (!image && /tiktok\.com/i.test(String(v.url || ""))) {
      try {
        const tu = /^https?:\/\//i.test(v.url) ? v.url : "https://" + v.url;
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 3000);
        const o = await fetch("https://www.tiktok.com/oembed?url=" + encodeURIComponent(tu), { signal: ctrl.signal });
        clearTimeout(timer);
        info.tiktokStatus = o.status;
        const oj = await o.json();
        info.tiktokThumb = oj && oj.thumbnail_url ? String(oj.thumbnail_url).slice(0, 120) : "(kosong)";
        if (oj && /^https?:\/\//.test(oj.thumbnail_url || "")) image = oj.thumbnail_url;
      } catch (e) {
        info.tiktokError = String(e && e.message);
      }
    }
    info.gambarDipakai = image || "(gambar cadangan situs)";
    if (!image) image = `${url.origin}/og-image.jpg?v=4`;
    const canonical = `${url.origin}/video/${encodeURIComponent(id)}`;
    html = html.replace(/<meta property="og:[^>]*>\s*/g, "");
    const tags = [
      `<meta property="og:type" content="video.other">`,
      `<meta property="og:site_name" content="SAHWAHITA - BIMBEL - CAT">`,
      `<meta property="og:title" content="${title}">`,
      `<meta property="og:description" content="${desc}">`,
      `<meta property="og:url" content="${esc(canonical)}">`,
      `<meta property="og:image" content="${esc(image)}">`,
      `<meta name="twitter:card" content="summary_large_image">`,
    ].join("\n");
    html = html.replace(/<title>[\s\S]*?<\/title>/, `<title>${title}</title>\n${tags}`);
    return out();
  } catch (e) {
    info.error = String(e && e.message);
    return out();
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const mv = url.pathname.match(/^\/video\/([^/]+)\/?$/);
    if (mv) return handleVideo(request, env, url, decodeURIComponent(mv[1]));
    const m = url.pathname.match(/^\/berita\/([^/]+)\/?$/);
    if (!m) return env.ASSETS.fetch(request);

    const id = decodeURIComponent(m[1]);
    const debug = url.searchParams.get("debug") === "1";
    const info = { id, step: "mulai" };

    // ambil halaman utama (index.html)
    const page = await env.ASSETS.fetch(new Request(new URL("/", url.origin)));
    let html = await page.text();
    info.htmlBytes = html.length;

    try {
      const api =
        `${SUPABASE_URL}/rest/v1/items?kind=eq.articles&id=eq.${encodeURIComponent(id)}&select=data&limit=1`;
      const r = await fetch(api, { headers: { apikey: SUPABASE_KEY } });
      info.supabaseStatus = r.status;
      const rows = await r.json();
      info.rows = Array.isArray(rows) ? rows.length : rows;
      const a = Array.isArray(rows) && rows[0] && rows[0].data;
      if (a) {
        const title = esc(a.title || "Berita");
        const plain = String(a.body || "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
        const desc = esc(plain.length > 160 ? plain.slice(0, 157) + "..." : plain || "Berita SAHWAHITA - BIMBEL - CAT");
        const image = a.image && /^https?:\/\//.test(a.image) ? a.image : "";
        const canonical = `${url.origin}/berita/${encodeURIComponent(id)}`;
        info.title = a.title;
        info.image = image ? image.slice(0, 120) : (a.image ? "(bukan URL: " + String(a.image).slice(0, 20) + "...)" : "(kosong)");

        // hapus tag og bawaan, lalu pasang yang khusus berita ini
        html = html.replace(/<meta property="og:[^>]*>\s*/g, "");
        const tags = [
          `<meta property="og:type" content="article">`,
          `<meta property="og:site_name" content="SAHWAHITA - BIMBEL - CAT">`,
          `<meta property="og:title" content="${title}">`,
          `<meta property="og:description" content="${desc}">`,
          `<meta property="og:url" content="${esc(canonical)}">`,
          image ? `<meta property="og:image" content="${esc(image)}">` : "",
          `<meta name="twitter:card" content="${image ? "summary_large_image" : "summary"}">`,
        ].join("\n");
        html = html.replace(/<title>[\s\S]*?<\/title>/, `<title>${title}</title>\n${tags}`);
        info.step = "tag disisipkan";
      } else {
        info.step = "berita tidak ditemukan / data kosong";
        info.detail = JSON.stringify(rows).slice(0, 200);
      }
    } catch (e) {
      info.step = "error: " + e.message;
    }

    if (debug) {
      return new Response(JSON.stringify(info, null, 2), {
        headers: { "content-type": "text/plain; charset=utf-8" },
      });
    }

    return new Response(html, {
      headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=300" },
    });
  },
};

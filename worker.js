// Menyisipkan tag Open Graph (judul, deskripsi, foto sampul) untuk link /berita/ID
// supaya WhatsApp, Facebook, Telegram, dll dapat menampilkan pratinjau berita.
const SUPABASE_URL = "https://mzrblchaoezhrawbmkdk.supabase.co";
const SUPABASE_KEY = "sb_publishable_do1eWtuMBu6t8WmYql4hkg_or2Tmuo1";

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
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

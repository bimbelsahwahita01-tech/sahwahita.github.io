// Menyisipkan tag Open Graph (judul, deskripsi, foto sampul) untuk link /berita/ID dan /video/ID
// supaya WhatsApp, Facebook, Telegram, dll dapat menampilkan pratinjau berita.
const SUPABASE_URL = "https://mzrblchaoezhrawbmkdk.supabase.co";
const SUPABASE_KEY = "sb_publishable_do1eWtuMBu6t8WmYql4hkg_or2Tmuo1";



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


// ---- fungsi format isi artikel: disalin dari index.html supaya tampilan di server = tampilan di browser ----
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>Math.random().toString(36).slice(2,8)+Date.now().toString(36).slice(-4);
const byId=(a,id)=>a.find(x=>x.id===id);
const para=t=>esc(t).replace(/\*\*(.+?)\*\*/g,'<b>$1</b>').split(/\n{2,}/).map(p=>'<p>'+p.replace(/\n/g,'<br>')+'</p>').join('');
/* isi berita: mendukung teks biasa + format sederhana (## judul, - daftar, 1. daftar, **tebal**, > catatan, | tabel |) */
const inl=s=>esc(s).replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>').replace(/\[([^\[\]]+)\]\((https?:\/\/[^\s()<]+)\)|(https?:\/\/[^\s<]*[^\s<.,;:!?)&])/g,(m,nama,url,polos)=>nama?`<a class="lbtn" href="${url}" target="_blank" rel="noopener nofollow">${nama}</a>`:`<a href="${polos}" target="_blank" rel="noopener nofollow">${polos}</a>`);
const artBody=t=>{
  const blocks=String(t??'').replace(/\r/g,'').split(/\n{2,}/).map(b=>b.trim()).filter(Boolean);let out='';
  blocks.forEach((b,i)=>{
    const L=b.split('\n').map(l=>l.trim()).filter(Boolean),m=L.length===1&&b.match(/^(#{2,3})\s+(.+)$/);
    if(m){out+=`<h${m[1].length}>${inl(m[2])}</h${m[1].length}>`;return}
    if(L.every(l=>/^[-*•]\s+/.test(l))){out+='<ul>'+L.map(l=>`<li>${inl(l.replace(/^[-*•]\s+/,''))}</li>`).join('')+'</ul>';return}
    if(L.every(l=>/^\d+[.)]\s+/.test(l))){out+='<ol>'+L.map(l=>`<li>${inl(l.replace(/^\d+[.)]\s+/,''))}</li>`).join('')+'</ol>';return}
    if(L.every(l=>/^>\s?/.test(l))){out+=`<blockquote>${L.map(l=>inl(l.replace(/^>\s?/,''))).join('<br>')}</blockquote>`;return}
    if(L.every(l=>/^\|.*\|$/.test(l))){
      const rows=L.filter(l=>!/^\|[\s:|-]+\|$/.test(l)).map(l=>l.replace(/^\||\|$/g,'').split('|').map(c=>inl(c.trim())));
      if(rows.length){out+='<div class="ptbl"><table><thead><tr>'+rows[0].map(c=>`<th>${c}</th>`).join('')+'</tr></thead><tbody>'+rows.slice(1).map(r=>'<tr>'+r.map(c=>`<td>${c}</td>`).join('')+'</tr>').join('')+'</tbody></table></div>';return}
    }
    /* baris tunggal pendek tanpa titik/titik dua dianggap subjudul */
    if(L.length===1&&i<blocks.length-1&&b.length<=80&&b.split(/\s+/).length<=12&&!/[.,;:]$/.test(b)&&!/:/.test(b)&&!/^\d+[.)]\s/.test(b)){out+=`<h2>${inl(b)}</h2>`;return}
    const cls=i===0?'lead':/^(Catatan|Penting|Perhatian|Info)\s*:/i.test(b)?'pnote':'';
    out+=`<p${cls?` class="${cls}"`:''}>${L.map(inl).join('<br>')}</p>`;
  });
  return out};
/* bagi isi satu berita menjadi 3-5 halaman; subjudul selalu ikut paragraf di bawahnya */

const readMin = (t) => Math.max(1, Math.round(String(t || "").split(/\s+/).filter(Boolean).length / 200));
const fdate = (d) => { try { return new Date(d).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Makassar" }); } catch (e) { return d || ""; } };
const plainText = (t) => String(t || "")
  .replace(/\[([^\[\]]+)\]\(https?:\/\/[^\s()]+\)/g, "$1").replace(/https?:\/\/\S+/g, "")
  .replace(/^\s*(#{1,3}|[-*\u2022>]|\d+[.)]|\|)\s*/gm, "").replace(/\*\*/g, "").replace(/\|/g, " ")
  .replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
const cut = (s, n) => { if (s.length <= n) return s; s = s.slice(0, n - 1); const p = s.lastIndexOf(" "); return (p > n * 0.6 ? s.slice(0, p) : s).replace(/[ ,.;:-]+$/, "") + "\u2026"; };

// ---- halaman /berita/ID: canonical, description, Open Graph, Twitter, JSON-LD + isi artikel langsung di HTML ----
async function handleBerita(request, env, url, id) {
  const page = await env.ASSETS.fetch(new Request(new URL("/", url.origin)));
  let html = await page.text();
  const debug = url.searchParams.get("debug") === "1";
  const info = { id, versi: "berita-seo-v1" };
  let status = 200;
  try {
    let a = null;
    if (/^[A-Za-z0-9_-]{1,64}$/.test(id)) {
      const api = `${SUPABASE_URL}/rest/v1/items?kind=eq.articles&id=eq.${encodeURIComponent(id)}&select=data&limit=1`;
      const r = await fetch(api, { headers: { apikey: SUPABASE_KEY } });
      info.supabaseStatus = r.status;
      const rows = r.ok ? await r.json() : null;
      a = Array.isArray(rows) && rows[0] && rows[0].data;
    }
    if (!a) {
      info.step = "berita tidak ditemukan";
      status = 404;
      html = html.replace("</head>", '<meta name="robots" content="noindex">\n</head>');
    } else {
      const titleRaw = String(a.title || "Berita").trim();
      const title = esc(titleRaw);
      const descRaw = cut(plainText(a.body) || titleRaw, 155);
      const desc = esc(descRaw);
      const image = a.image && /^https?:\/\//.test(a.image) ? a.image : "";
      const canonical = `${url.origin}/berita/${encodeURIComponent(id)}`;
      const t = a.date ? new Date(a.date) : null;
      const iso = t && !isNaN(t) ? t.toISOString() : "";
      info.title = titleRaw; info.image = image ? image.slice(0, 120) : "(kosong / bukan URL)";

      const ld = { "@context": "https://schema.org", "@type": "NewsArticle", headline: titleRaw.slice(0, 110), description: descRaw,
        mainEntityOfPage: canonical, inLanguage: "id", author: { "@type": "Person", name: "I Wayan Abriana Karya", jobTitle: "Admin SAHWAHITA", url: url.origin + "/tentang" },
        publisher: { "@type": "Organization", name: "SAHWAHITA", url: url.origin } };
      if (image) ld.image = [image];
      if (iso) { ld.datePublished = iso; ld.dateModified = iso; }

      const tags = [
        `<title>${title} | SAHWAHITA</title>`,
        `<meta name="description" content="${desc}">`,
        `<link rel="canonical" href="${esc(canonical)}">`,
        `<meta name="robots" content="index,follow,max-image-preview:large">`,
        `<meta property="og:type" content="article">`,
        `<meta property="og:site_name" content="SAHWAHITA - BIMBEL - CAT">`,
        `<meta property="og:locale" content="id_ID">`,
        `<meta property="og:title" content="${title}">`,
        `<meta property="og:description" content="${desc}">`,
        `<meta property="og:url" content="${esc(canonical)}">`,
        image ? `<meta property="og:image" content="${esc(image)}">` : "",
        iso ? `<meta property="article:published_time" content="${iso}">` : "",
        a.cat ? `<meta property="article:section" content="${esc(a.cat)}">` : "",
        `<meta name="twitter:card" content="${image ? "summary_large_image" : "summary"}">`,
        `<meta name="twitter:title" content="${title}">`,
        `<meta name="twitter:description" content="${desc}">`,
        image ? `<meta name="twitter:image" content="${esc(image)}">` : "",
        image ? `<meta name="twitter:image:alt" content="${title}">` : "",
        `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>`,
      ].filter(Boolean).join("\n");

      // isi artikel lengkap (semua halaman) langsung di HTML; aplikasi tetap mengambil alih di browser
      const body =
        `<div class="wrap page"><article class="prose post"><header class="ph"><span class="tag">${esc(a.cat || "Berita")}</span><h1>${title}</h1>` +
        `<div class="pmeta"><span>${esc(fdate(a.date))}</span><i class="dot"></i><span>${readMin(a.body)} menit baca</span></div>` +
        (/Ditulis oleh/i.test(a.body || "") ? "" : `<p class="penulis">Ditulis oleh <a href="/tentang">I Wayan Abriana Karya</a>, Admin SAHWAHITA</p>`) + `</header>` +
        (image ? `<div class="cover" style="background-image:url('${esc(image)}')"><img src="${esc(image)}" alt="${title}"></div>` : "") +
        artBody(a.body) + `</article></div>`;

      html = html
        .replace(/<title>[\s\S]*?<\/title>\s*/, "")
        .replace(/<meta\s+name="description"[^>]*>\s*/gi, "")
        .replace(/<meta\s+property="og:[^>]*>\s*/gi, "")
        .replace(/<meta\s+name="twitter:[^>]*>\s*/gi, "")
        .replace(/<link\s+rel="canonical"[^>]*>\s*/gi, "")
        .replace(/(<meta\s+name="viewport"[^>]*>\s*)/i, (_, v) => v + tags + "\n")
        .replace(/<main id="view">[\s\S]*?<\/main>/, () => `<main id="view">${body}</main>`);
      info.step = "tag & isi artikel disisipkan";
    }
  } catch (e) {
    info.step = "error: " + e.message; // bila gagal, halaman utama tetap tampil
  }
  if (debug) return new Response(JSON.stringify(info, null, 2), { headers: { "content-type": "text/plain; charset=utf-8" } });
  return new Response(html, { status, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=0, s-maxage=300" } });
}

// ---- /sitemap.xml otomatis: halaman tetap + semua berita dari database (selalu mutakhir) ----
async function handleSitemap(request, env, url) {
  const fallback = () => env.ASSETS.fetch(request); // bila gagal, pakai sitemap.xml statis di repo
  try {
    const api = `${SUPABASE_URL}/rest/v1/items?kind=eq.articles&select=id,data&limit=2000`;
    const r = await fetch(api, { headers: { apikey: SUPABASE_KEY } });
    if (!r.ok) return fallback();
    const rows = await r.json();
    if (!Array.isArray(rows)) return fallback();
    const ymd = (d) => { const t = d ? new Date(d) : null; return t && !isNaN(t) ? t.toISOString().slice(0, 10) : ""; };
    const u = (loc, last) => `<url><loc>${esc(loc)}</loc>${last ? `<lastmod>${last}</lastmod>` : ""}</url>`;
    const items = rows
      .filter((x) => x && x.id && x.data)
      .map((x) => ({ id: x.id, last: ymd(x.data.date) }))
      .sort((a, b) => (b.last || "").localeCompare(a.last || ""));
    const xml =
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
      [u(url.origin + "/"), u(url.origin + "/tentang"), u(url.origin + "/kontak"), u(url.origin + "/privasi")]
        .concat(["bimbel", "produk-digital", "pendidikan", "diklat", "berita", "video"].map((p) => u(`${url.origin}/${p}`)))
        .concat(items.map((x) => u(`${url.origin}/berita/${encodeURIComponent(x.id)}`, x.last))).join("\n") +
      `\n</urlset>\n`;
    return new Response(xml, { headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=0, s-maxage=600" } });
  } catch (e) {
    return fallback();
  }
}

// ---- halaman menu (/bimbel, /diklat, dst): tampilkan aplikasi dengan judul & canonical sendiri ----
const BAGIAN = {
  bimbel: ["Bimbel Online", "Bimbel online, tryout CAT, materi, dan latihan soal SAHWAHITA."],
  "produk-digital": ["Produk Digital", "E-book, modul, dan paket latihan SAHWAHITA."],
  pendidikan: ["Pendidikan", "Program dan layanan pendidikan SAHWAHITA."],
  diklat: ["Diklat Online", "Program pendidikan dan pelatihan online SAHWAHITA."],
  berita: ["Berita", "Berita seleksi ASN, pendidikan, dan kegiatan SAHWAHITA."],
  video: ["Video", "Video belajar dan informasi SAHWAHITA."],
  modul: ["Modul Bimbel", "Modul belajar bimbel SAHWAHITA."],
  harga: ["Paket Harga", "Paket dan harga layanan bimbel SAHWAHITA."],
  faq: ["FAQ", "Pertanyaan yang sering diajukan tentang SAHWAHITA."],
};
const RUTE_BAGIAN = /^\/(?:(bimbel|produk-digital|pendidikan|diklat|berita|video|modul|harga|faq)|(?:kategori|paket)\/[^\/]+|video\/(?:semua|bimbel|produk|pendidikan|diklat)\/[^\/]+)\/?$/;

async function handleBagian(env, url, nama) {
  const page = await env.ASSETS.fetch(new Request(new URL("/", url.origin)));
  let html = await page.text();
  const info = BAGIAN[nama];
  const canonical = esc(url.origin + url.pathname.replace(/\/+$/, ""));
  html = html
    .replace(/<link\s+rel="canonical"[^>]*>/i, () => `<link rel="canonical" href="${canonical}">`)
    .replace(/<meta\s+property="og:url"[^>]*>/i, () => `<meta property="og:url" content="${canonical}">`);
  if (info) {
    const title = esc(info[0] + " | SAHWAHITA"), desc = esc(info[1]);
    html = html
      .replace(/<title>[\s\S]*?<\/title>/, () => `<title>${title}</title>`)
      .replace(/<meta\s+name="description"[^>]*>/i, () => `<meta name="description" content="${desc}">`)
      .replace(/<meta\s+property="og:title"[^>]*>/i, () => `<meta property="og:title" content="${title}">`)
      .replace(/<meta\s+property="og:description"[^>]*>/i, () => `<meta property="og:description" content="${desc}">`);
  }
  return new Response(html, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=0, s-maxage=300" } });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/sitemap.xml") return handleSitemap(request, env, url);
    const mv = url.pathname.match(/^\/video\/([^/]+)\/?$/);
    if (mv) return handleVideo(request, env, url, decodeURIComponent(mv[1]));
    const m = url.pathname.match(/^\/berita\/([^\/]+)(?:\/\d+)?\/?$/);
    if (!m) {
      const s = url.pathname.match(RUTE_BAGIAN);
      if (s) return handleBagian(env, url, s[1]);
      return env.ASSETS.fetch(request);
    }

    return handleBerita(request, env, url, decodeURIComponent(m[1]));
  },
};

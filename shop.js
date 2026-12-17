"use strict";
/* Preloved shop: reads catalog.json (written by the Shelfiehaus app's "Publish shop"), shows the items like a small web shop,
   keeps a cart on this device, and turns the cart into a prefilled WhatsApp message. No server, no payment, no login.
   A link ending in #<catalog> (for example #buku) shows only that catalog. */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const ICON = {
  plus: '<svg class="i" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  check: '<svg class="i" viewBox="0 0 24 24"><path d="m5 12 5 5L20 7"/></svg>',
  x: '<svg class="i" viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></svg>',
  trash: '<svg class="i" viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
  camera: '<svg class="i" viewBox="0 0 24 24"><path d="M3 8a2 2 0 0 1 2-2h2l2-2h6l2 2h2a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><circle cx="12" cy="13" r="3.5"/></svg>',
  chat: '<svg class="i" viewBox="0 0 24 24"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/><path d="M8.5 12h.01M12 12h.01M15.5 12h.01"/></svg>',
  left: '<svg class="i" viewBox="0 0 24 24"><path d="M19 12H5M11 18l-6-6 6-6"/></svg>',
  right: '<svg class="i" viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
  box: '<svg class="i" viewBox="0 0 24 24"><path d="M3 7.5 12 3l9 4.5v9L12 21l-9-4.5z"/><path d="m3 7.5 9 4.5 9-4.5M12 12v9"/></svg>',
  tag: '<svg class="i" viewBox="0 0 24 24"><path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9z"/><circle cx="7.5" cy="7.5" r="1.5"/></svg>',
  wa: '<svg class="i" viewBox="0 0 24 24"><path d="M20.5 11.6a8.5 8.5 0 0 1-12.6 7.4L3.5 20.5 5 16.2a8.5 8.5 0 1 1 15.5-4.6z"/><path d="M9 8.5c0 3.5 3 6.5 6.5 6.5l1-1.6-2-1-1 1a4.5 4.5 0 0 1-2.4-2.4l1-1-1-2z"/></svg>'
};
const COND = { New: "Baru", Good: "Baik", Fair: "Cukup", Broken: "Rusak" };

let C = null;                                  /* the catalog */
const ui = { q: "", cat: "", sub: "", page: 1, locked: false, shown: null, photo: 0, more: false };
const PER_PAGE = 12;
let cart = [];                                 /* item ids */

const money = n => {
  const cur = (C && C.currency) || "IDR", digits = cur === "IDR" ? 0 : 2;
  try { return new Intl.NumberFormat(cur === "IDR" ? "id-ID" : "en-US", { style: "currency", currency: cur, minimumFractionDigits: digits, maximumFractionDigits: digits }).format(Number(n) || 0); }
  catch (_) { return cur + " " + n; }
};
const byId = id => C.items.find(i => i.id === id);
const catOf = slug => C.catalogs.find(c => c.slug === slug);
const inCatalog = (i, c) => !c || !c.categories.length || c.categories.includes(i.category);
const cartKey = () => "preloved-cart:" + location.pathname;
function saveCart() { try { localStorage.setItem(cartKey(), JSON.stringify(cart)); } catch (_) {} }
function loadCart() {
  try { cart = JSON.parse(localStorage.getItem(cartKey()) || "[]"); } catch (_) { cart = []; }
  /* sold or removed items leave the cart */
  cart = [...new Set(Array.isArray(cart) ? cart : [])].filter(id => { const i = byId(id); return i && !i.sold; });
  saveCart();
}
const inCart = id => cart.includes(id);
function toggleCart(id) {
  const i = byId(id); if (!i || i.sold) return;
  if (inCart(id)) { cart = cart.filter(x => x !== id); toast("Dihapus dari keranjang"); }
  else { cart.push(id); toast("Masuk keranjang"); }
  saveCart(); paint();
  if ($("#pd").open) paintDetail();
  if ($("#cart").open) paintCart();
}
let toastT = 0;
function toast(m) { const t = $("#toast"); t.textContent = m; t.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("on"), 1600); }

/* ---------- list ---------- */
const condText = i => COND[i.condition] || i.condition || "";
/* items in the chosen catalog, before the category and search filters */
const inCat = () => { const c = catOf(ui.cat); return C.items.filter(i => inCatalog(i, c)); };
function visible() {
  const words = ui.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return inCat().filter(i => (!ui.sub || i.category === ui.sub) && words.every(w => [i.name, i.category, i.notes, condText(i)].join(" ").toLowerCase().includes(w)))
    .sort((a, b) => (a.sold - b.sold) || a.name.localeCompare(b.name, "id"));
}
function card(i) {
  const on = inCart(i.id), n = i.photos.length;
  return `<article class="card ${i.sold ? "sold" : ""}">
    <button class="ph" data-open="${esc(i.id)}" aria-label="Lihat ${esc(i.name)}">${n ? `<img src="${esc(i.photos[0])}" alt="" loading="lazy">` : ""}
      ${i.sold ? `<span class="badge">Terjual</span>` : i.condition === "New" ? `<span class="badge new">Baru</span>` : ""}
      ${i.category ? `<span class="cat">${esc(i.category)}</span>` : ""}
      ${n > 1 ? `<span class="more">${ICON.camera}${n}</span>` : ""}</button>
    <button class="name" data-open="${esc(i.id)}">${esc(i.name)}</button>
    <div class="row"><span class="cond ${esc(i.condition)}">${esc(condText(i) ? "Kondisi " + condText(i).toLowerCase() : "")}</span><span class="price">${esc(money(i.price))}</span></div>
    <div class="btns">${i.sold ? `<button class="pill-btn outl" disabled>Sudah terjual</button>` :
      `<button class="pill-btn outl" data-cart="${esc(i.id)}" aria-pressed="${on}">${on ? ICON.check + "Di keranjang" : ICON.plus + "Keranjang"}</button>
       <button class="pill-btn solid" data-buy="${esc(i.id)}">Beli</button>`}</div>
  </article>`;
}
/* sidebar: catalogs, and under the chosen one its categories, like a small tree */
function paintSide() {
  const count = list => list.filter(i => !i.sold).length;
  const btn = (attr, val, label, n, on, icon = "") => `<button ${attr}="${esc(val)}" aria-pressed="${on}">${icon ? `<span class="ic">${icon}</span>` : ""}<span class="lbl">${esc(label)}</span><span class="n">${n}</span></button>`;
  const cats = [...new Set(inCat().map(i => i.category).filter(Boolean))].sort((a, b) => a.localeCompare(b, "id"));
  const tree = cats.length > 1 ? `<div class="tree">${cats.map(k => btn("data-sub", k, k, count(inCat().filter(i => i.category === k)), ui.sub === k)).join("")}</div>` : "";
  const tops = ui.locked ? [catOf(ui.cat)] : [{ slug: "", name: "Semua barang" }, ...C.catalogs];
  $("#side").innerHTML = `<h4>Kategori</h4><div class="grp">${tops.map(c => {
    const here = ui.cat === c.slug;
    return btn("data-cat", c.slug, c.name, count(C.items.filter(i => inCatalog(i, catOf(c.slug)))), here && !ui.sub, ICON.box) + (here ? tree : "");
  }).join("")}</div>`;
}
function paintPager(pages) {
  const nav = $("#pager"); nav.hidden = pages < 2; if (pages < 2) { nav.innerHTML = ""; return; }
  const p = ui.page, nums = [];
  for (let n = 1; n <= pages; n++) if (n <= 3 || n > pages - 3 || Math.abs(n - p) <= 1) nums.push(n);
  const parts = nums.map((n, k) => (k && n - nums[k - 1] > 1 ? `<span class="gap">…</span>` : "") + `<button data-page="${n}" ${n === p ? `aria-current="page"` : ""}>${n}</button>`);
  nav.innerHTML = `<button data-page="${p - 1}" ${p <= 1 ? "disabled" : ""}>${ICON.left}Sebelumnya</button><div class="nums">${parts.join("")}</div><button data-page="${p + 1}" ${p >= pages ? "disabled" : ""}>Berikutnya${ICON.right}</button>`;
}
function paint() {
  const c = catOf(ui.cat), rows = visible(), avail = rows.filter(i => !i.sold).length;
  const pages = Math.max(1, Math.ceil(rows.length / PER_PAGE)); ui.page = Math.min(Math.max(1, ui.page), pages);
  $("#heading").textContent = ui.sub || (c ? c.name : "Semua barang");
  paintSide();
  $("#count").textContent = `${avail} barang tersedia${rows.length > avail ? ` · ${rows.length - avail} terjual` : ""}${pages > 1 ? ` · halaman ${ui.page} dari ${pages}` : ""}`;
  $("#grid").innerHTML = rows.length ? rows.slice((ui.page - 1) * PER_PAGE, ui.page * PER_PAGE).map(card).join("") : `<div class="empty">${ui.q ? "Tidak ada barang yang cocok." : "Belum ada barang di katalog ini."}</div>`;
  paintPager(pages);
  const n = cart.length, total = cart.reduce((s, id) => s + (Number((byId(id) || {}).price) || 0), 0);
  $("#cartN").hidden = !n; $("#cartN").textContent = n;
  $("#bar").hidden = !n; $("#barTotal").textContent = money(total); $("#barN").textContent = `${n} barang di keranjang`;
}
/* the hero shows the shop name over a strip of photos of items still for sale */
function paintHero() {
  $("#heroWord").textContent = C.title; $("#heroWord").style.setProperty("--len", Math.max(4, [...C.title].length));
  const pics = C.items.filter(i => !i.sold && i.photos.length).map(i => i.photos[0]);
  const step = Math.max(1, Math.floor(pics.length / 8));
  $("#mosaic").innerHTML = pics.filter((_, n) => n % step === 0).slice(0, 8).map(src => `<img src="${esc(src)}" alt="">`).join("");
}

/* ---------- product detail ---------- */
function openDetail(id) { ui.shown = id; ui.photo = 0; ui.more = false; paintDetail(); if (!$("#pd").open) $("#pd").showModal(); }
/* what each condition means, shown in the "Kondisi barang" section */
const COND_INFO = { New: "Belum pernah dipakai, sebagian masih bersegel plastik.", Good: "Bekas pakai, masih bagus dan lengkap. Bekas pemakaian ringan.",
  Fair: "Bekas pakai dengan kekurangan yang terlihat. Detailnya ada di deskripsi dan foto.", Broken: "Rusak atau tidak berfungsi. Cocok untuk suku cadang atau diperbaiki." };
/* product page, after a classic shop layout: thumbnails beside a big photo, then name, price, description, condition, buttons and details */
function paintDetail() {
  const i = byId(ui.shown); if (!i) return;
  const on = inCart(i.id), p = i.photos[ui.photo] || i.photos[0], c = catOf(ui.cat);
  const long = i.notes.length > 140, conds = Object.keys(COND);
  $("#pd").innerHTML = `<button class="dlg-x" data-close aria-label="Tutup">${ICON.x}</button>
  <div class="pd">
    <div class="gal ${i.photos.length > 1 ? "has-thumbs" : ""}">
      ${i.photos.length > 1 ? `<div class="thumbs">${i.photos.map((src, n) => `<button data-photo="${n}" aria-pressed="${n === ui.photo}" aria-label="Foto ${n + 1}"><img src="${esc(src)}" alt="" loading="lazy"></button>`).join("")}</div>` : ""}
      <div class="big">${p ? `<img src="${esc(p)}" alt="${esc(i.name)}">` : ""}${i.sold ? `<span class="badge">Terjual</span>` : ""}</div>
    </div>
    <div class="info">
      <div class="crumb">${esc(c ? c.name : "Preloved")}${i.category ? ` <span>•</span> ${esc(i.category)}` : ""}</div>
      <h3>${esc(i.name)}</h3>
      <div class="price">${esc(money(i.price))}</div>
      ${i.notes ? `<div class="desc ${long && !ui.more ? "clamp" : ""}">${esc(i.notes)}</div>${long ? `<button class="more-btn" data-more>${ui.more ? "− Tutup" : "+ Baca selengkapnya"}</button>` : ""}` : ""}
      <div class="opt"><span class="lbl">Kondisi</span>
        <div class="pills">${conds.map(k => `<span class="pill" aria-current="${k === i.condition}">${esc(COND[k])}</span>`).join("")}</div></div>
      <div class="actions">${i.sold ? `<button class="btn cta" disabled>Sudah terjual</button>` :
        `<button class="btn cta" data-cart="${esc(i.id)}" aria-pressed="${on}">${on ? ICON.check + "Sudah di keranjang · hapus" : "Masukkan keranjang"}</button>
         <button class="btn outline" data-buy="${esc(i.id)}">${ICON.wa}Tanya via WhatsApp</button>`}</div>
      <div class="perks">
        <span>${ICON.camera}Foto asli barang${i.photos.length > 1 ? ` (${i.photos.length})` : ""}</span>
        <span>${ICON.wa}Pesan lewat WhatsApp</span>
        <span>${ICON.chat}Bayar &amp; kirim diatur via chat</span>      </div>
      <div class="acc">
        <details><summary>Kondisi barang</summary><p><b>${esc(COND[i.condition] || i.condition || "-")}.</b> ${esc(COND_INFO[i.condition] || "")}${i.photos.length > 1 ? " Lihat semua foto untuk detail kondisinya." : ""}</p></details>
        <details><summary>Cara pesan</summary><p>Masukkan barang ke keranjang, buka keranjang, lalu tekan <b>Pesan via WhatsApp</b>. Pesanan terkirim sebagai pesan ke penjual, yang akan membalas untuk memastikan barang masih tersedia.</p></details>
        <details><summary>Pembayaran &amp; pengiriman</summary><p>Diatur langsung lewat chat WhatsApp dengan penjual: transfer, ambil sendiri, atau kirim lewat kurir.</p></details>
      </div>
    </div>
  </div>`;
}

/* ---------- cart and WhatsApp ---------- */
function paintCart() {
  const lines = cart.map(byId).filter(Boolean), total = lines.reduce((s, i) => s + (Number(i.price) || 0), 0);
  const name = (localStorage.getItem("preloved-buyer") || "");
  $("#cart").innerHTML = `<button class="dlg-x" data-close aria-label="Tutup">${ICON.x}</button>
  <div class="in">
    <h3>Keranjang</h3>
    ${lines.length ? `<div class="lines">${lines.map(i => `<div class="line">${i.photos[0] ? `<img src="${esc(i.photos[0])}" alt="">` : `<span class="noimg"></span>`}
        <div><b>${esc(i.name)}</b><span>${esc(money(i.price))}</span></div>
        <button class="rm" data-cart="${esc(i.id)}" aria-label="Hapus ${esc(i.name)}">${ICON.trash}</button></div>`).join("")}</div>
      <div class="total"><span>Total (${lines.length} barang)</span><b>${esc(money(total))}</b></div>
      <label>Nama kamu <input id="buyer" value="${esc(name)}" autocomplete="name" placeholder="Opsional"></label>
      <label>Catatan <textarea id="note" rows="2" placeholder="Contoh: ambil sendiri, atau kirim ke Jakarta Selatan"></textarea></label>
      <button class="btn wa" id="checkout">${ICON.wa}Pesan via WhatsApp</button>
      <p class="hint">Pesananmu akan dikirim sebagai pesan WhatsApp ke penjual. Pembayaran dan pengiriman diatur lewat chat.</p>`
    : `<p class="hint">Keranjang masih kosong. Pilih barang dulu, ya.</p><button class="btn ghost" data-close>Lihat barang</button>`}
  </div>`;
}
function orderText(items, buyer, note) {
  const total = items.reduce((s, i) => s + (Number(i.price) || 0), 0);
  return [
    `Halo, saya mau pesan dari *${C.title}*:`, "",
    ...items.map((i, n) => `${n + 1}. ${i.name} - ${money(i.price)}`), "",
    `Total: *${money(total)}* (${items.length} barang)`,
    ...(buyer ? [`Nama: ${buyer}`] : []),
    ...(note ? [`Catatan: ${note}`] : []), "",
    items.length === 1 ? "Apakah barang ini masih tersedia? Terima kasih." : "Apakah barang-barang ini masih tersedia? Terima kasih."
  ].join("\n");
}
function openWhatsApp(text) {
  if (!C.whatsapp) return toast("Nomor WhatsApp penjual belum diatur.");
  const url = `https://wa.me/${encodeURIComponent(C.whatsapp)}?text=${encodeURIComponent(text)}`;
  const w = window.open(url, "_blank", "noopener"); if (!w) location.href = url;
}

/* ---------- events ---------- */
document.addEventListener("click", e => {
  const t = e.target.closest("button"); if (!t) return;
  if (t.dataset.open) return openDetail(t.dataset.open);
  if (t.dataset.cart) return toggleCart(t.dataset.cart);
  if (t.dataset.cat !== undefined) { ui.cat = t.dataset.cat; ui.sub = ""; ui.page = 1; paint(); return; }
  if (t.dataset.sub !== undefined) { ui.sub = ui.sub === t.dataset.sub ? "" : t.dataset.sub; ui.page = 1; paint(); return; }
  if (t.dataset.page) { ui.page = Number(t.dataset.page); paint(); $(".headbar").scrollIntoView({ behavior: "smooth", block: "start" }); return; }
  if (t.id === "go") { $("#grid").scrollIntoView({ behavior: "smooth", block: "start" }); return; }
  if (t.dataset.photo !== undefined) { ui.photo = Number(t.dataset.photo); paintDetail(); return; }
  if (t.hasAttribute("data-more")) { ui.more = !ui.more; paintDetail(); return; }
  if (t.dataset.buy) { const i = byId(t.dataset.buy); if (i) openWhatsApp(orderText([i], "", "")); return; }
  if (t.hasAttribute("data-close")) { t.closest("dialog").close(); return; }
  if (t.id === "cartBtn" || t.id === "barGo") { paintCart(); $("#cart").showModal(); return; }
  if (t.id === "checkout") {
    const buyer = $("#buyer").value.trim(), note = $("#note").value.trim(), items = cart.map(byId).filter(i => i && !i.sold);
    if (!items.length) return;
    try { localStorage.setItem("preloved-buyer", buyer); } catch (_) {}
    openWhatsApp(orderText(items, buyer, note));
  }
});
/* a click on the dark area around a dialog closes it */
for (const d of [$("#pd"), $("#cart")]) d.addEventListener("click", e => { if (e.target === d) d.close(); });
$("#q").addEventListener("input", e => { ui.q = e.target.value; ui.page = 1; paint(); });
window.addEventListener("hashchange", () => { applyHash(); paint(); });
function applyHash() {
  const slug = decodeURIComponent(location.hash.slice(1)).toLowerCase(), c = catOf(slug);
  ui.cat = c ? c.slug : ""; ui.locked = !!c; ui.sub = ""; ui.page = 1;
  $("#subtitle").textContent = c ? c.name : "";
}

/* ---------- start ---------- */
(async function start() {
  try {
    const r = await fetch("catalog.json?t=" + Date.now(), { cache: "no-store" });
    if (!r.ok) throw new Error(r.status);
    const raw = await r.json();
    const str = v => String(v ?? "");
    C = {
      title: str(raw.title) || "Preloved", whatsapp: str(raw.whatsapp).replace(/\D/g, ""), currency: /^[A-Z]{3}$/.test(raw.currency) ? raw.currency : "IDR",
      updated_at: str(raw.updated_at),
      catalogs: (Array.isArray(raw.catalogs) ? raw.catalogs : []).map(c => ({ slug: str(c.slug).toLowerCase(), name: str(c.name), categories: Array.isArray(c.categories) ? c.categories.map(str) : c.category ? [str(c.category)] : [] })).filter(c => c.slug && c.name),
      /* photo paths must stay inside this site */
      items: (Array.isArray(raw.items) ? raw.items : []).map(i => ({ id: str(i.id), name: str(i.name), category: str(i.category), condition: str(i.condition), notes: str(i.notes),
        price: Number(i.price) || 0, sold: !!i.sold, photos: (Array.isArray(i.photos) ? i.photos : []).map(str).filter(p => /^img\/[\w~.-]+\.jpg(\?v=\w+)?$/.test(p)) })).filter(i => i.id && i.name)
    };
  } catch (e) {
    $("#grid").innerHTML = `<div class="empty">Katalog belum bisa dimuat. Coba muat ulang halaman ini sebentar lagi.</div>`;
    return;
  }
  document.title = C.title;
  $("#title").firstChild.textContent = C.title;
  $("#logo").textContent = (C.title.trim()[0] || "P").toUpperCase();
  paintHero();
  $("#foot").textContent = C.updated_at ? "Diperbarui " + new Date(C.updated_at).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" }) : "";
  applyHash(); loadCart(); paint();
})();

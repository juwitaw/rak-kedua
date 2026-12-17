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
  wa: '<svg class="i" viewBox="0 0 24 24"><path d="M20.5 11.6a8.5 8.5 0 0 1-12.6 7.4L3.5 20.5 5 16.2a8.5 8.5 0 1 1 15.5-4.6z"/><path d="M9 8.5c0 3.5 3 6.5 6.5 6.5l1-1.6-2-1-1 1a4.5 4.5 0 0 1-2.4-2.4l1-1-1-2z"/></svg>'
};
const COND = { New: "Baru", Good: "Baik", Fair: "Cukup", Broken: "Rusak" };

let C = null;                                  /* the catalog */
const ui = { q: "", cat: "", locked: false, shown: null, photo: 0 };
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
function visible() {
  const c = catOf(ui.cat), words = ui.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return C.items.filter(i => inCatalog(i, c) && words.every(w => [i.name, i.category, i.notes, COND[i.condition] || i.condition].join(" ").toLowerCase().includes(w)))
    .sort((a, b) => (a.sold - b.sold) || a.name.localeCompare(b.name, "id"));
}
function card(i) {
  const on = inCart(i.id), n = i.photos.length;
  return `<article class="card ${i.sold ? "sold" : ""}">
    <button class="ph" data-open="${esc(i.id)}" aria-label="Lihat ${esc(i.name)}">${n ? `<img src="${esc(i.photos[0])}" alt="" loading="lazy">` : ""}
      ${i.sold ? `<span class="badge">Terjual</span>` : i.condition === "New" ? `<span class="badge new">Baru</span>` : ""}
      ${n > 1 ? `<span class="more">${n} foto</span>` : ""}</button>
    <div class="body">
      <button class="name" data-open="${esc(i.id)}">${esc(i.name)}</button>
      <div class="price">${esc(money(i.price))}</div>
      <div class="meta">${esc(COND[i.condition] || i.condition || "")}${i.category ? " · " + esc(i.category) : ""}</div>
    </div>
    ${i.sold ? `<button class="add" disabled>Terjual</button>` : `<button class="add" data-cart="${esc(i.id)}" aria-pressed="${on}">${on ? ICON.check + "Di keranjang" : ICON.plus + "Keranjang"}</button>`}
  </article>`;
}
function paint() {
  const c = catOf(ui.cat), rows = visible(), avail = rows.filter(i => !i.sold).length;
  $("#heading").textContent = c ? c.name : "Semua barang";
  $("#chips").innerHTML = ui.locked || C.catalogs.length < 1 ? "" :
    [["", "Semua"], ...C.catalogs.map(x => [x.slug, x.name])].map(([s, n]) => `<button class="chip" data-cat="${esc(s)}" aria-pressed="${ui.cat === s}">${esc(n)}</button>`).join("");
  $("#count").textContent = `${avail} barang tersedia${rows.length > avail ? ` · ${rows.length - avail} terjual` : ""}`;
  $("#grid").innerHTML = rows.length ? rows.map(card).join("") : `<div class="empty">${ui.q ? "Tidak ada barang yang cocok." : "Belum ada barang di katalog ini."}</div>`;
  const n = cart.length, total = cart.reduce((s, id) => s + (Number((byId(id) || {}).price) || 0), 0);
  $("#cartN").hidden = !n; $("#cartN").textContent = n;
  $("#bar").hidden = !n; $("#barTotal").textContent = money(total); $("#barN").textContent = `${n} barang di keranjang`;
}

/* ---------- product detail ---------- */
function openDetail(id) { ui.shown = id; ui.photo = 0; paintDetail(); if (!$("#pd").open) $("#pd").showModal(); }
function paintDetail() {
  const i = byId(ui.shown); if (!i) return;
  const on = inCart(i.id), p = i.photos[ui.photo] || i.photos[0];
  $("#pd").innerHTML = `<button class="dlg-x" data-close aria-label="Tutup">${ICON.x}</button>
  <div class="pd">
    <div class="gal"><div class="big">${p ? `<img src="${esc(p)}" alt="${esc(i.name)}">` : ""}</div>
      ${i.photos.length > 1 ? `<div class="thumbs">${i.photos.map((src, n) => `<button data-photo="${n}" aria-pressed="${n === ui.photo}" aria-label="Foto ${n + 1}"><img src="${esc(src)}" alt="" loading="lazy"></button>`).join("")}</div>` : ""}</div>
    <div class="info">
      <h3>${esc(i.name)}</h3>
      <div class="price">${esc(money(i.price))}</div>
      <div class="tags">${i.sold ? `<span class="tag">Terjual</span>` : ""}${i.condition ? `<span class="tag cond">Kondisi: ${esc(COND[i.condition] || i.condition)}</span>` : ""}${i.category ? `<span class="tag">${esc(i.category)}</span>` : ""}</div>
      ${i.notes ? `<div class="desc">${esc(i.notes)}</div>` : ""}
      <div class="actions">${i.sold ? `<button class="btn ghost" disabled>Sudah terjual</button>` :
        `<button class="btn primary" data-cart="${esc(i.id)}" aria-pressed="${on}">${on ? ICON.check + "Di keranjang (hapus)" : ICON.plus + "Masukkan keranjang"}</button>
         <button class="btn wa" data-buy="${esc(i.id)}">${ICON.wa}Tanya / pesan via WhatsApp</button>`}</div>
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
  if (t.dataset.cat !== undefined) { ui.cat = t.dataset.cat; paint(); return; }
  if (t.dataset.photo !== undefined) { ui.photo = Number(t.dataset.photo); paintDetail(); return; }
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
$("#q").addEventListener("input", e => { ui.q = e.target.value; paint(); });
window.addEventListener("hashchange", () => { applyHash(); paint(); });
function applyHash() {
  const slug = decodeURIComponent(location.hash.slice(1)).toLowerCase(), c = catOf(slug);
  ui.cat = c ? c.slug : ""; ui.locked = !!c;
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
  $("#foot").textContent = C.updated_at ? "Diperbarui " + new Date(C.updated_at).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" }) : "";
  applyHash(); loadCart(); paint();
})();

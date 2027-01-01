"use strict";
/* Public catalogs page: reads catalog.json (written by the Shelfiehaus app's "Publish catalogs"), shows the items like a small web shop,
   keeps a cart on this device, and turns the cart into a prefilled WhatsApp message. No server, no payment, no login.
   A link ending in #<catalog> (for example #buku) shows only that catalog. Each catalog picks its own language (Indonesian or English),
   which details show (price, condition, category, description), and whether buyers can order (a shop) or only look.
   With ?preview=1 the page takes its data from the Shelfiehaus tab that opened it, so you can see it before publishing. */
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
  expand: '<svg class="i" viewBox="0 0 24 24"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg>',
  right: '<svg class="i" viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
  box: '<svg class="i" viewBox="0 0 24 24"><path d="M3 7.5 12 3l9 4.5v9L12 21l-9-4.5z"/><path d="m3 7.5 9 4.5 9-4.5M12 12v9"/></svg>',
  tag: '<svg class="i" viewBox="0 0 24 24"><path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9z"/><circle cx="7.5" cy="7.5" r="1.5"/></svg>',
  wa: '<svg class="i" viewBox="0 0 24 24"><path d="M20.5 11.6a8.5 8.5 0 0 1-12.6 7.4L3.5 20.5 5 16.2a8.5 8.5 0 1 1 15.5-4.6z"/><path d="M9 8.5c0 3.5 3 6.5 6.5 6.5l1-1.6-2-1-1 1a4.5 4.5 0 0 1-2.4-2.4l1-1-1-2z"/></svg>'
};
const CONDS = ["New", "Good", "Fair", "Broken"];

/* ---------- words: Indonesian and English ---------- */
const I18N = {
  id: {
    cond: { New: "Baru", Good: "Baik", Fair: "Cukup", Broken: "Rusak" },
    condInfo: { New: "Belum pernah dipakai, sebagian masih bersegel plastik.", Good: "Bekas pakai, masih bagus dan lengkap. Bekas pemakaian ringan.",
      Fair: "Bekas pakai dengan kekurangan yang terlihat. Detailnya ada di deskripsi dan foto.", Broken: "Rusak atau tidak berfungsi. Cocok untuk suku cadang atau diperbaiki." },
    all: "Semua barang", categories: "Kategori", prev: "Sebelumnya", next: "Berikutnya", pagerAria: "Halaman",
    avail: n => `${n} barang tersedia`, soldN: n => ` · ${n} terjual`, pageOf: (p, n) => ` · halaman ${p} dari ${n}`,
    noMatch: "Tidak ada barang yang cocok.", emptyCat: "Belum ada barang di katalog ini.", loading: "Memuat katalog…", loadFail: "Katalog belum bisa dimuat. Coba muat ulang halaman ini sebentar lagi.",
    inCartN: n => `${n} barang di keranjang`, cart: "Keranjang", addShort: "Keranjang", inCartShort: "Di keranjang", buy: "Beli", soldBadge: "Terjual", newBadge: "Baru", soldOut: "Sudah terjual",
    condRow: c => `Kondisi ${c}`, view: n => `Lihat ${n}`, addedToast: "Masuk keranjang", removedToast: "Dihapus dari keranjang",
    close: "Tutup", photo: n => `Foto ${n}`, zoom: "Perbesar foto", prev: "Foto sebelumnya", next: "Foto berikutnya", more: "+ Baca selengkapnya", less: "− Tutup", condLabel: "Kondisi", inCartLong: "Sudah di keranjang · hapus", addLong: "Masukkan keranjang", ask: "Tanya via WhatsApp",
    perkPhotos: n => `Foto asli barang${n > 1 ? ` (${n})` : ""}`, perkWa: "Pesan lewat WhatsApp", perkPay: "Bayar & kirim diatur via chat",
    accCond: "Kondisi barang", seePhotos: " Lihat semua foto untuk detail kondisinya.", accHow: "Cara pesan",
    howText: "Masukkan barang ke keranjang, buka keranjang, lalu tekan <b>Pesan via WhatsApp</b>. Pesanan terkirim sebagai pesan ke penjual, yang akan membalas untuk memastikan barang masih tersedia.",
    accPay: "Pembayaran & pengiriman", payText: "Diatur langsung lewat chat WhatsApp dengan penjual: transfer, ambil sendiri, atau kirim lewat kurir.",
    total: n => `Total (${n} barang)`, yourName: "Nama kamu", optional: "Opsional", note: "Catatan", notePh: "Contoh: ambil sendiri, atau kirim ke Jakarta Selatan",
    orderBtn: "Pesan via WhatsApp", cartHint: "Pesananmu akan dikirim sebagai pesan WhatsApp ke penjual. Pembayaran dan pengiriman diatur lewat chat.",
    cartEmpty: "Keranjang masih kosong. Pilih barang dulu, ya.", browse: "Lihat barang", remove: n => `Hapus ${n}`,
    hello: t => `Halo, saya mau pesan dari *${t}*:`, totalLine: (m, n) => `Total: *${m}* (${n} barang)`, nameLine: n => `Nama: ${n}`, noteLine: n => `Catatan: ${n}`,
    ask1: "Apakah barang ini masih tersedia? Terima kasih.", askN: "Apakah barang-barang ini masih tersedia? Terima kasih.", noWa: "Nomor WhatsApp penjual belum diatur.",
    updated: "Diperbarui", locale: "id-ID", heading: "Barang preloved", search: "Cari barang…", go: "Cari", viewCart: "Lihat keranjang", preview: "PRATINJAU: belum dipublikasikan"
  },
  en: {
    cond: { New: "New", Good: "Good", Fair: "Fair", Broken: "Broken" },
    condInfo: { New: "Never used, some still sealed in plastic.", Good: "Pre-owned and still in good shape and complete, with light signs of use.",
      Fair: "Pre-owned with visible flaws. Details are in the description and photos.", Broken: "Broken or not working. Good for parts or repair." },
    all: "All items", categories: "Categories", prev: "Previous", next: "Next", pagerAria: "Pages",
    avail: n => `${n} available`, soldN: n => ` · ${n} sold`, pageOf: (p, n) => ` · page ${p} of ${n}`,
    noMatch: "No items match.", emptyCat: "No items in this catalog yet.", loading: "Loading catalog…", loadFail: "The catalog can't be loaded right now. Please try again in a moment.",
    inCartN: n => `${n} item${n === 1 ? "" : "s"} in cart`, cart: "Cart", addShort: "Add", inCartShort: "In cart", buy: "Buy", soldBadge: "Sold", newBadge: "New", soldOut: "Sold out",
    condRow: c => `Condition: ${c}`, view: n => `View ${n}`, addedToast: "Added to cart", removedToast: "Removed from cart",
    close: "Close", photo: n => `Photo ${n}`, zoom: "Enlarge photo", prev: "Previous photo", next: "Next photo", more: "+ Read more", less: "− Show less", condLabel: "Condition", inCartLong: "In cart · remove", addLong: "Add to cart", ask: "Ask on WhatsApp",
    perkPhotos: n => `Real photos${n > 1 ? ` (${n})` : ""}`, perkWa: "Order on WhatsApp", perkPay: "Payment & delivery arranged in chat",
    accCond: "Item condition", seePhotos: " See all the photos for details.", accHow: "How to order",
    howText: "Add items to the cart, open the cart, then tap <b>Order on WhatsApp</b>. Your order is sent as a message to the seller, who will reply to confirm the items are still available.",
    accPay: "Payment & delivery", payText: "Arranged directly with the seller in the WhatsApp chat: bank transfer, pick-up, or a courier.",
    total: n => `Total (${n} item${n === 1 ? "" : "s"})`, yourName: "Your name", optional: "Optional", note: "Note", notePh: "For example: I'll pick it up, or please ship to Jakarta",
    orderBtn: "Order on WhatsApp", cartHint: "Your order is sent as a WhatsApp message to the seller. Payment and delivery are arranged in the chat.",
    cartEmpty: "Your cart is empty. Pick some items first.", browse: "Browse items", remove: n => `Remove ${n}`,
    hello: t => `Hi, I'd like to order from *${t}*:`, totalLine: (m, n) => `Total: *${m}* (${n} item${n === 1 ? "" : "s"})`, nameLine: n => `Name: ${n}`, noteLine: n => `Note: ${n}`,
    ask1: "Is this item still available? Thank you.", askN: "Are these items still available? Thank you.", noWa: "The seller's WhatsApp number isn't set yet.",
    updated: "Updated", locale: "en-GB", heading: "Preloved items", search: "Search items…", go: "Search", viewCart: "View cart", preview: "PREVIEW: not published yet"
  }
};

let C = null;                                  /* the catalog */
const ui = { q: "", cat: "", sub: "", page: 1, locked: false, shown: null, photo: 0, more: false, zoomed: false };
const PER_PAGE = 12;
let cart = [];                                 /* item ids */
const preview = /[?&]preview=/.test(location.search);

const catOf = slug => C && C.catalogs.find(c => c.slug === slug);
/* the page speaks the language of the catalog being viewed; the main page uses the page's own language */
const curLang = () => { if (!C) return "id"; const c = catOf(ui.cat); return c ? c.lang : C.lang; };
const t = (k, ...a) => { const v = I18N[curLang()][k]; return typeof v === "function" ? v(...a) : v; };
/* which details this catalog shows; the main page shows whatever was published */
const showF = f => { const c = catOf(ui.cat); return !c || c.show[f]; };

const money = n => {
  const cur = (C && C.currency) || "IDR", digits = cur === "IDR" ? 0 : 2;
  try { return new Intl.NumberFormat(cur === "IDR" ? "id-ID" : "en-US", { style: "currency", currency: cur, minimumFractionDigits: digits, maximumFractionDigits: digits }).format(Number(n) || 0); }
  catch (_) { return cur + " " + n; }
};
const byId = id => C.items.find(i => i.id === id);
/* a catalog lists the ids it shows; files made before that fall back to categories */
const inCatalog = (i, c) => !c || (c.ids ? c.ids.includes(i.id) : !c.categories.length || c.categories.includes(i.category));
/* ordering is on in shop catalogs only; on the main page an item can be ordered if any shop catalog has it */
const canOrder = () => { const c = catOf(ui.cat); return c ? c.shop : C.items.some(i => i.shop); };
const orderable = i => { const c = catOf(ui.cat); return !i.sold && (c ? c.shop : i.shop); };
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
  if (inCart(id)) { cart = cart.filter(x => x !== id); toast(t("removedToast")); }
  else { cart.push(id); toast(t("addedToast")); }
  saveCart(); paint();
  if ($("#pd").open) paintDetail();
  if ($("#cart").open) paintCart();
}
let toastT = 0;
function toast(m) { const t = $("#toast"); t.textContent = m; t.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("on"), 1600); }

/* the words that are part of the page itself */
function paintStatic() {
  document.documentElement.lang = curLang();
  $("#cartLbl").textContent = t("cart"); $("#cartBtn").setAttribute("aria-label", t("cart"));
  $("#q").placeholder = t("search"); $("#q").setAttribute("aria-label", t("search")); $("#go").textContent = t("go");
  $("#side").setAttribute("aria-label", t("categories")); $("#pager").setAttribute("aria-label", t("pagerAria"));
  $("#barGo").textContent = t("viewCart");
  $("#foot").textContent = C.updated_at ? t("updated") + " " + new Date(C.updated_at).toLocaleDateString(t("locale"), { day: "numeric", month: "long", year: "numeric" }) : "";
}

/* ---------- list ---------- */
const condText = i => t("cond")[i.condition] || i.condition || "";
/* items in the chosen catalog, before the category and search filters */
const inCat = () => { const c = catOf(ui.cat); return C.items.filter(i => inCatalog(i, c)); };
function visible() {
  const words = ui.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return inCat().filter(i => (!ui.sub || i.category === ui.sub) && words.every(w => [i.name, showF("category") ? i.category : "", showF("notes") ? i.notes : "", showF("condition") ? condText(i) : "", showF("attrs") ? i.attrs.map(p => p[1]).join(" ") : ""].join(" ").toLowerCase().includes(w)))
    .sort((a, b) => (a.sold - b.sold) || a.name.localeCompare(b.name, curLang()));
}
function card(i) {
  const on = inCart(i.id), n = i.photos.length, can = orderable(i);
  const cond = showF("condition") && i.condition, cat = showF("category") && i.category, price = showF("price") && i.price > 0;
  return `<article class="card ${i.sold ? "sold" : ""}">
    <button class="ph" data-open="${esc(i.id)}" aria-label="${esc(t("view", i.name))}">${n ? `<img src="${esc(i.photos[0])}" alt="" loading="lazy">` : ""}
      ${i.sold ? `<span class="badge">${esc(t("soldBadge"))}</span>` : cond && i.condition === "New" ? `<span class="badge new">${esc(t("newBadge"))}</span>` : ""}
      ${cat ? `<span class="cat">${esc(i.category)}</span>` : ""}
      ${n > 1 ? `<span class="more">${ICON.camera}${n}</span>` : ""}</button>
    <button class="name" data-open="${esc(i.id)}">${esc(i.name)}</button>
    <div class="row"><span class="cond ${esc(i.condition)}">${esc(cond && condText(i) ? t("condRow", condText(i).toLowerCase()) : "")}</span><span class="price">${price ? esc(money(i.price)) : ""}</span></div>
    <div class="btns">${i.sold ? `<button class="pill-btn outl" disabled>${esc(t("soldOut"))}</button>` : !can ? "" :
      `<button class="pill-btn outl" data-cart="${esc(i.id)}" aria-pressed="${on}">${on ? ICON.check + esc(t("inCartShort")) : ICON.plus + esc(t("addShort"))}</button>
       <button class="pill-btn solid" data-buy="${esc(i.id)}">${esc(t("buy"))}</button>`}</div>
  </article>`;
}
/* sidebar: catalogs, and under the chosen one its categories, like a small tree */
function paintSide() {
  const count = list => list.filter(i => !i.sold).length;
  const btn = (attr, val, label, n, on, icon = "") => `<button ${attr}="${esc(val)}" aria-pressed="${on}">${icon ? `<span class="ic">${icon}</span>` : ""}<span class="lbl">${esc(label)}</span><span class="n">${n}</span></button>`;
  const cats = showF("category") ? [...new Set(inCat().map(i => i.category).filter(Boolean))].sort((a, b) => a.localeCompare(b, curLang())) : [];
  const tree = cats.length > 1 ? `<div class="tree">${cats.map(k => btn("data-sub", k, k, count(inCat().filter(i => i.category === k)), ui.sub === k)).join("")}</div>` : "";
  const tops = ui.locked ? [catOf(ui.cat)] : [{ slug: "", name: t("all") }, ...C.catalogs];
  $("#side").innerHTML = `<h4>${esc(t("categories"))}</h4><div class="grp">${tops.map(c => {
    const here = ui.cat === c.slug;
    return btn("data-cat", c.slug, c.name, count(C.items.filter(i => inCatalog(i, catOf(c.slug)))), here && !ui.sub, ICON.box) + (here ? tree : "");
  }).join("")}</div>`;
}
function paintPager(pages) {
  const nav = $("#pager"); nav.hidden = pages < 2; if (pages < 2) { nav.innerHTML = ""; return; }
  const p = ui.page, nums = [];
  for (let n = 1; n <= pages; n++) if (n <= 3 || n > pages - 3 || Math.abs(n - p) <= 1) nums.push(n);
  const parts = nums.map((n, k) => (k && n - nums[k - 1] > 1 ? `<span class="gap">…</span>` : "") + `<button data-page="${n}" ${n === p ? `aria-current="page"` : ""}>${n}</button>`);
  nav.innerHTML = `<button data-page="${p - 1}" ${p <= 1 ? "disabled" : ""}>${ICON.left}${esc(t("prev"))}</button><div class="nums">${parts.join("")}</div><button data-page="${p + 1}" ${p >= pages ? "disabled" : ""}>${esc(t("next"))}${ICON.right}</button>`;
}
function paint() {
  const c = catOf(ui.cat), rows = visible(), avail = rows.filter(i => !i.sold).length;
  const pages = Math.max(1, Math.ceil(rows.length / PER_PAGE)); ui.page = Math.min(Math.max(1, ui.page), pages);
  paintStatic();
  $("#heading").textContent = ui.sub || (c ? c.name : t("all"));
  paintSide();
  $("#count").textContent = t("avail", avail) + (rows.length > avail ? t("soldN", rows.length - avail) : "") + (pages > 1 ? t("pageOf", ui.page, pages) : "");
  $("#grid").innerHTML = rows.length ? rows.slice((ui.page - 1) * PER_PAGE, ui.page * PER_PAGE).map(card).join("") : `<div class="empty">${esc(ui.q ? t("noMatch") : t("emptyCat"))}</div>`;
  paintPager(pages);
  const n = cart.length, total = cart.reduce((s, id) => s + (Number((byId(id) || {}).price) || 0), 0);
  $("#cartN").hidden = !n; $("#cartN").textContent = n;
  $("#cartBtn").hidden = !canOrder(); $("#bar").hidden = !n || !canOrder(); $("#barTotal").textContent = money(total); $("#barN").textContent = t("inCartN", n);
}
/* the hero shows the page name over a strip of photos of items still for sale */
function paintHero() {
  $("#heroWord").textContent = C.title; $("#heroWord").style.setProperty("--len", Math.max(4, [...C.title].length));
  const pics = C.items.filter(i => !i.sold && i.photos.length).map(i => i.photos[0]);
  const step = Math.max(1, Math.floor(pics.length / 8));
  $("#mosaic").innerHTML = pics.filter((_, n) => n % step === 0).slice(0, 8).map(src => `<img src="${esc(src)}" alt="">`).join("");
}

/* ---------- product detail ---------- */
function openDetail(id) { ui.shown = id; ui.photo = 0; ui.more = false; paintDetail(); if (!$("#pd").open) $("#pd").showModal(); }
/* ---------- full-screen photo viewer: arrows, swipe and the arrow keys move between photos; a tap zooms in at that spot ---------- */
const ZOOM = 2.5;
function openZoom() { ui.zoomed = false; paintZoom(); if (!$("#zoom").open) $("#zoom").showModal(); }
function paintZoom() {
  const i = byId(ui.shown); if (!i || !i.photos.length) return;
  const n = i.photos.length, k = Math.min(ui.photo, n - 1);
  $("#zoom").innerHTML = `<div class="zv" id="zv"><img src="${esc(i.photos[k])}" alt="${esc(i.name)}" draggable="false"></div>
    <button class="z-btn z-x" data-close aria-label="${esc(t("close"))}">${ICON.x}</button>
    ${n > 1 ? `<button class="z-btn z-prev" data-step="-1" aria-label="${esc(t("prev"))}">${ICON.left}</button>
    <button class="z-btn z-next" data-step="1" aria-label="${esc(t("next"))}">${ICON.right}</button>
    <span class="z-count">${k + 1} / ${n}</span>` : ""}`;
}
function stepPhoto(d) {
  const i = byId(ui.shown); if (!i || i.photos.length < 2) return;
  ui.photo = (ui.photo + d + i.photos.length) % i.photos.length; ui.zoomed = false;
  paintDetail(); if ($("#zoom").open) paintZoom();
}
/* zoom in around the point that was tapped, or back out */
function toggleZoom(x, y) {
  const v = $("#zv"), img = v && v.querySelector("img"); if (!img) return;
  if (ui.zoomed) { ui.zoomed = false; v.classList.remove("on"); img.style.width = ""; return; }
  const r = img.getBoundingClientRect(), fx = (x - r.left) / r.width, fy = (y - r.top) / r.height;
  ui.zoomed = true; v.classList.add("on"); img.style.width = Math.round(r.width * ZOOM) + "px";
  v.scrollLeft = fx * img.offsetWidth - v.clientWidth / 2; v.scrollTop = fy * img.offsetHeight - v.clientHeight / 2;
}

/* product page, after a classic shop layout: thumbnails beside a big photo, then name, price, description, condition, buttons and details */
function paintDetail() {
  const i = byId(ui.shown); if (!i) return;
  const on = inCart(i.id), p = i.photos[ui.photo] || i.photos[0], c = catOf(ui.cat), shopView = c ? c.shop : i.shop;
  const notes = showF("notes") ? i.notes : "", long = notes.length > 140, hasCond = showF("condition") && i.condition, price = showF("price") && i.price > 0;
  $("#pd").innerHTML = `<button class="dlg-x" data-close aria-label="${esc(t("close"))}">${ICON.x}</button>
  <div class="pd">
    <div class="gal ${i.photos.length > 1 ? "has-thumbs" : ""}">
      ${i.photos.length > 1 ? `<div class="thumbs">${i.photos.map((src, n) => `<button data-photo="${n}" aria-pressed="${n === ui.photo}" aria-label="${esc(t("photo", n + 1))}"><img src="${esc(src)}" alt="" loading="lazy"></button>`).join("")}</div>` : ""}
      ${p ? `<button class="big" data-zoom aria-label="${esc(t("zoom"))}"><img src="${esc(p)}" alt="${esc(i.name)}">${i.sold ? `<span class="badge">${esc(t("soldBadge"))}</span>` : ""}<span class="zoom-hint">${ICON.expand}</span></button>`
        : `<div class="big">${i.sold ? `<span class="badge">${esc(t("soldBadge"))}</span>` : ""}</div>`}
    </div>
    <div class="info">
      <div class="crumb">${esc(c ? c.name : "Preloved")}${showF("category") && i.category ? ` <span>•</span> ${esc(i.category)}` : ""}</div>
      <h3>${esc(i.name)}</h3>
      ${price ? `<div class="price">${esc(money(i.price))}</div>` : ""}
      ${notes ? `<div class="desc ${long && !ui.more ? "clamp" : ""}">${esc(notes)}</div>${long ? `<button class="more-btn" data-more>${esc(ui.more ? t("less") : t("more"))}</button>` : ""}` : ""}
      ${showF("attrs") && i.attrs.length ? `<dl class="attrs">${i.attrs.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>` : ""}
      ${hasCond ? `<div class="opt"><span class="lbl">${esc(t("condLabel"))}</span>
        <div class="pills">${CONDS.map(k => `<span class="pill" aria-current="${k === i.condition}">${esc(t("cond")[k])}</span>`).join("")}</div></div>` : ""}
      <div class="actions">${i.sold ? `<button class="btn cta" disabled>${esc(t("soldOut"))}</button>` : !orderable(i) ? "" :
        `<button class="btn cta" data-cart="${esc(i.id)}" aria-pressed="${on}">${on ? ICON.check + esc(t("inCartLong")) : esc(t("addLong"))}</button>
         <button class="btn outline" data-buy="${esc(i.id)}">${ICON.wa}${esc(t("ask"))}</button>`}</div>
      <div class="perks">
        <span>${ICON.camera}${esc(t("perkPhotos", i.photos.length))}</span>
        ${shopView ? `<span>${ICON.wa}${esc(t("perkWa"))}</span>` : ""}
        ${shopView ? `<span>${ICON.chat}${esc(t("perkPay"))}</span>` : ""}
      </div>
      <div class="acc">
        ${hasCond ? `<details><summary>${esc(t("accCond"))}</summary><p><b>${esc(t("cond")[i.condition] || i.condition)}.</b> ${esc(t("condInfo")[i.condition] || "")}${i.photos.length > 1 ? esc(t("seePhotos")) : ""}</p></details>` : ""}
        ${shopView ? `<details><summary>${esc(t("accHow"))}</summary><p>${t("howText")}</p></details>
        <details><summary>${esc(t("accPay"))}</summary><p>${esc(t("payText"))}</p></details>` : ""}
      </div>
    </div>
  </div>`;
}

/* ---------- cart and WhatsApp ---------- */
function paintCart() {
  const lines = cart.map(byId).filter(Boolean), total = lines.reduce((s, i) => s + (Number(i.price) || 0), 0);
  const name = (localStorage.getItem("preloved-buyer") || "");
  $("#cart").innerHTML = `<button class="dlg-x" data-close aria-label="${esc(t("close"))}">${ICON.x}</button>
  <div class="in">
    <h3>${esc(t("cart"))}</h3>
    ${lines.length ? `<div class="lines">${lines.map(i => `<div class="line">${i.photos[0] ? `<img src="${esc(i.photos[0])}" alt="">` : `<span class="noimg"></span>`}
        <div><b>${esc(i.name)}</b><span>${esc(money(i.price))}</span></div>
        <button class="rm" data-cart="${esc(i.id)}" aria-label="${esc(t("remove", i.name))}">${ICON.trash}</button></div>`).join("")}</div>
      <div class="total"><span>${esc(t("total", lines.length))}</span><b>${esc(money(total))}</b></div>
      <label>${esc(t("yourName"))} <input id="buyer" value="${esc(name)}" autocomplete="name" placeholder="${esc(t("optional"))}"></label>
      <label>${esc(t("note"))} <textarea id="note" rows="2" placeholder="${esc(t("notePh"))}"></textarea></label>
      <button class="btn wa" id="checkout">${ICON.wa}${esc(t("orderBtn"))}</button>
      <p class="hint">${esc(t("cartHint"))}</p>`
    : `<p class="hint">${esc(t("cartEmpty"))}</p><button class="btn ghost" data-close>${esc(t("browse"))}</button>`}
  </div>`;
}
function orderText(items, buyer, note) {
  const total = items.reduce((s, i) => s + (Number(i.price) || 0), 0);
  return [
    t("hello", C.title), "",
    ...items.map((i, n) => `${n + 1}. ${i.name} - ${money(i.price)}`), "",
    t("totalLine", money(total), items.length),
    ...(buyer ? [t("nameLine", buyer)] : []),
    ...(note ? [t("noteLine", note)] : []), "",
    items.length === 1 ? t("ask1") : t("askN")
  ].join("\n");
}
function openWhatsApp(text) {
  if (!C.whatsapp) return toast(t("noWa"));
  const url = `https://wa.me/${encodeURIComponent(C.whatsapp)}?text=${encodeURIComponent(text)}`;
  const w = window.open(url, "_blank", "noopener"); if (!w) location.href = url;
}

/* ---------- events ---------- */
document.addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return;
  if (b.dataset.open) return openDetail(b.dataset.open);
  if (b.dataset.cart) return toggleCart(b.dataset.cart);
  if (b.dataset.cat !== undefined) { ui.cat = b.dataset.cat; ui.sub = ""; ui.page = 1; paint(); return; }
  if (b.dataset.sub !== undefined) { ui.sub = ui.sub === b.dataset.sub ? "" : b.dataset.sub; ui.page = 1; paint(); return; }
  if (b.dataset.page) { ui.page = Number(b.dataset.page); paint(); $(".headbar").scrollIntoView({ behavior: "smooth", block: "start" }); return; }
  if (b.id === "go") { $("#grid").scrollIntoView({ behavior: "smooth", block: "start" }); return; }
  if (b.hasAttribute("data-zoom")) return openZoom();
  if (b.dataset.step) return stepPhoto(Number(b.dataset.step));
  if (b.dataset.photo !== undefined) { ui.photo = Number(b.dataset.photo); paintDetail(); return; }
  if (b.hasAttribute("data-more")) { ui.more = !ui.more; paintDetail(); return; }
  if (b.dataset.buy) { const i = byId(b.dataset.buy); if (i) openWhatsApp(orderText([i], "", "")); return; }
  if (b.hasAttribute("data-close")) { b.closest("dialog").close(); return; }
  if (b.id === "cartBtn" || b.id === "barGo") { paintCart(); $("#cart").showModal(); return; }
  if (b.id === "checkout") {
    const buyer = $("#buyer").value.trim(), note = $("#note").value.trim(), items = cart.map(byId).filter(i => i && !i.sold);
    if (!items.length) return;
    try { localStorage.setItem("preloved-buyer", buyer); } catch (_) {}
    openWhatsApp(orderText(items, buyer, note));
  }
});
/* the viewer: a mouse drags a zoomed photo around; a tap (not a drag) zooms; a tap beside the photo closes */
{
  const z = $("#zoom"); let down = null;
  z.addEventListener("pointerdown", e => {
    const v = e.target.closest("#zv"); if (!v) return;
    down = { x: e.clientX, y: e.clientY, sl: v.scrollLeft, st: v.scrollTop, moved: false, mouse: e.pointerType === "mouse" };
  });
  z.addEventListener("pointermove", e => {
    if (!down) return;
    const dx = e.clientX - down.x, dy = e.clientY - down.y;
    if (Math.abs(dx) + Math.abs(dy) > 6) down.moved = true;
    if (down.mouse && ui.zoomed && e.buttons) { const v = $("#zv"); v.scrollLeft = down.sl - dx; v.scrollTop = down.st - dy; }
  });
  z.addEventListener("pointerup", e => {
    const d = down; down = null; if (!d || d.moved) return;
    if (e.target.tagName === "IMG") toggleZoom(e.clientX, e.clientY);
    else if (e.target.id === "zv" && !ui.zoomed) z.close();
  });
  z.addEventListener("pointercancel", () => { down = null; });
  z.addEventListener("close", () => { ui.zoomed = false; });
}
/* a swipe left or right moves to the next or previous photo, on the big photo and in the viewer (not while zoomed in) */
{
  let sx = null, sy = 0;
  document.addEventListener("touchstart", e => {
    sx = e.touches.length === 1 && e.target.closest(".pd .big, #zv") && !ui.zoomed ? e.touches[0].clientX : null; sy = sx === null ? 0 : e.touches[0].clientY;
  }, { passive: true });
  document.addEventListener("touchend", e => {
    if (sx === null) return;
    const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy; sx = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > 1.5 * Math.abs(dy)) stepPhoto(dx < 0 ? 1 : -1);
  }, { passive: true });
}
document.addEventListener("keydown", e => {
  if (!$("#pd").open || (e.key !== "ArrowLeft" && e.key !== "ArrowRight")) return;
  if (e.target.closest && e.target.closest("input, textarea")) return;
  e.preventDefault(); stepPhoto(e.key === "ArrowRight" ? 1 : -1);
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
/* in preview, the data is handed over by the Shelfiehaus tab that opened this one, once it has built it */
async function loadRaw() {
  if (preview) {
    for (let k = 0; k < 400; k++) {
      try { if (window.opener && window.opener.__preview) return window.opener.__preview; } catch (_) {}
      await new Promise(r => setTimeout(r, 150));
    }
    throw new Error("no preview data");
  }
  const r = await fetch("catalog.json?t=" + Date.now(), { cache: "no-store" });
  if (!r.ok) throw new Error(r.status);
  return r.json();
}
(async function start() {
  if (preview) document.body.insertAdjacentHTML("afterbegin", `<div class="preview-bar">${esc(I18N.en.preview)}</div>`);
  let raw;
  try { raw = await loadRaw(); }
  catch (e) { $("#grid").innerHTML = `<div class="empty">${esc(I18N.id.loadFail)}</div>`; return; }
  const str = v => String(v ?? "");
  const lang = v => v === "en" ? "en" : "id";
  const okPhoto = p => /^img\/[\w~.-]+\.jpg(\?v=\w+)?$/.test(p) || (preview && /^blob:/.test(p));
  const flags = s => ({ price: !s || s.price !== false, condition: !s || s.condition !== false, category: !s || s.category !== false, notes: !s || s.notes !== false, attrs: !!s && s.attrs === true });
  C = {
    title: str(raw.title) || "Preloved", whatsapp: str(raw.whatsapp).replace(/\D/g, ""), currency: /^[A-Z]{3}$/.test(raw.currency) ? raw.currency : "IDR",
    lang: lang(raw.lang), updated_at: str(raw.updated_at),
    catalogs: (Array.isArray(raw.catalogs) ? raw.catalogs : []).map(c => ({ slug: str(c.slug).toLowerCase(), name: str(c.name), categories: Array.isArray(c.categories) ? c.categories.map(str) : c.category ? [str(c.category)] : [],
      shop: c.shop !== false, lang: lang(c.lang), show: flags(c.show), ids: Array.isArray(c.ids) ? c.ids.map(str) : null })).filter(c => c.slug && c.name),
    /* photo paths must stay inside this site */
    items: (Array.isArray(raw.items) ? raw.items : []).map(i => ({ id: str(i.id), name: str(i.name), category: str(i.category), condition: str(i.condition), notes: str(i.notes),
      attrs: (Array.isArray(i.attrs) ? i.attrs : []).filter(Array.isArray).slice(0, 20).map(p => [str(p[0]).slice(0, 40), str(p[1]).slice(0, 200)]).filter(p => p[0] && p[1]),
      price: Number(i.price) || 0, sold: !!i.sold, shop: i.shop === undefined ? true : !!i.shop, photos: (Array.isArray(i.photos) ? i.photos : []).map(str).filter(okPhoto) })).filter(i => i.id && i.name)
  };
  document.title = C.title;
  $("#title").firstChild.textContent = C.title;
  $("#logo").textContent = (C.title.trim()[0] || "P").toUpperCase();
  paintHero();
  applyHash(); loadCart(); paint();
})();

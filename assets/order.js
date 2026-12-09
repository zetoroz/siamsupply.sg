/* Order builder, shared by the front page and every brand page.
   Expects SHOW_PRICES, WA and PRODUCTS to be defined before this loads. */
const $ = (s, r = document) => r.querySelector(s);
const nf = new Intl.NumberFormat("en-SG");
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

const order = new Map();   // sku -> pieces

const LINE_ORDER = ["Hong Thai", "Poy-Sian", "Pim Saen", "Siang Pure", "Pastel",
                    "Happy Noz", "Snake Brand", "Takabb", "Namman Muay",
                    "Gumgig Pean", "Kamillosan"];

function groupLines() {
  const g = new Map();
  PRODUCTS.forEach(p => {
    if (!g.has(p.line)) g.set(p.line, []);
    g.get(p.line).push(p);
  });
  return [...g.entries()].sort(
    (a, b) => (LINE_ORDER.indexOf(a[0]) + 1 || 99) - (LINE_ORDER.indexOf(b[0]) + 1 || 99));
}

/* The listings are pre-rendered into the HTML by export_site.py so the
   product names exist without JS. This only wires up the counters. */
function syncStats() {
  const skus = $("#statSkus"), lines = $("#statLines");
  if (!skus || !lines) return;        // brand pages carry no stat ledger
  skus.firstChild.textContent = PRODUCTS.length;
  lines.firstChild.textContent = new Set(PRODUCTS.map(p => p.line)).size;
}

function step(sku, dir) {
  const p = PRODUCTS.find(x => x.sku === sku);
  if (!p) return;
  const cur = order.get(sku) || 0;
  /* First click jumps to the trade minimum, then tops up one supplier pack
     at a time. Dropping below the minimum clears the line, so an order that
     cannot be placed cannot be built. */
  let next;
  if (dir > 0) next = cur === 0 ? p.moqPcs : cur + p.pack;
  else         next = (cur - p.pack) < p.moqPcs ? 0 : cur - p.pack;

  if (next === 0) order.delete(sku); else order.set(sku, next);

  const el = [...document.querySelectorAll(".var")].find(v => v.dataset.sku === sku);
  const v = el.querySelector("[data-v]");
  v.innerHTML = `${nf.format(next)}<em>pcs</em>`;
  v.classList.toggle("on", next > 0);
  el.classList.toggle("picked", next > 0);

  updatePills();
  updateTray();
}

/* a collapsed line still has to show what is in it */
function updatePills() {
  document.querySelectorAll(".listing").forEach(l => {
    const n = [...l.querySelectorAll(".var")]
      .filter(v => order.has(v.dataset.sku)).length;
    const pill = l.querySelector("[data-pill]");
    pill.textContent = n;
    pill.classList.toggle("on", n > 0);
  });
}

function orderText() {
  const rows = [...order.entries()].map(([sku, qty]) => {
    const p = PRODUCTS.find(x => x.sku === sku);
    return `• ${p.name} (${sku}) - ${nf.format(qty)} pcs`;
  });
  const pcs = [...order.values()].reduce((a, b) => a + b, 0);
  return [
    "Trade enquiry, Siam Supply Co.",
    "",
    ...rows,
    "",
    `${rows.length} line${rows.length > 1 ? "s" : ""}, ${nf.format(pcs)} pcs total.`,
    "Please quote against current landed cost.",
  ].join("\n");
}

function updateTray() {
  const n = order.size;
  const pcs = [...order.values()].reduce((a, b) => a + b, 0);

  $("#traySum").textContent = n === 0 ? "No lines yet" : `${n} line${n > 1 ? "s" : ""}`;
  $("#trayPcs").textContent = n === 0 ? "" : `${nf.format(pcs)} pieces`;
  $("#traySend").href = n === 0
    ? `https://wa.me/${WA}`
    : `https://wa.me/${WA}?text=${encodeURIComponent(orderText())}`;

  /* fires the first time a line is added, so "built a list" is measurable
     separately from "sent it" */
  if (n > 0 && !updateTray._started) {
    updateTray._started = true;
    if (window.gtag) gtag("event", "order_started");
  }

  $("#tray").classList.toggle("up", n > 0);
  document.body.style.paddingBottom = n > 0 ? "var(--tray)" : "0";
}

/* the conversion that matters: an order list actually sent */
document.addEventListener("click", e => {
  const send = e.target.closest("#traySend");
  if (send && order.size && window.gtag) {
    gtag("event", "order_sent", {
      lines: order.size,
      pieces: [...order.values()].reduce((a, b) => a + b, 0),
      skus: [...order.keys()].join("|").slice(0, 100),
    });
  }
  if (send && order.size) showSent();

  const wa = e.target.closest('a[href*="wa.me"]');
  if (wa && !send && window.gtag) gtag("event", "whatsapp_click");

  const q = e.target.closest(".qty button");
  if (q) { step(q.closest(".var").dataset.sku, Number(q.dataset.step)); return; }

  const h = e.target.closest(".lhead");
  if (h) {
    const open = h.getAttribute("aria-expanded") === "true";
    h.setAttribute("aria-expanded", String(!open));
    h.parentElement.querySelector(".vars").classList.toggle("open", !open);
    return;
  }

  const f = e.target.closest(".filters button");
  if (f) {
    document.querySelectorAll(".filters button")
      .forEach(x => x.setAttribute("aria-pressed", String(x === f)));
    const k = f.dataset.filter;
    document.querySelectorAll(".listing").forEach(l => {
      l.classList.toggle("hide", !(k === "all" || l.dataset.cats.split(" ").includes(k)));
    });
  }
});

$("#trayClear") && $("#trayClear").addEventListener("click", () => {
  order.clear();
  document.querySelectorAll(".var").forEach(v => {
    v.classList.remove("picked");
    const c = v.querySelector("[data-v]");
    c.innerHTML = "0<em>pcs</em>";
    c.classList.remove("on");
  });
  updatePills();
  updateTray();
});

syncStats();
updateTray();
// the contact block only exists on the front page, so these are absent on the
// brand and category pages and the bare assignment threw on every one of them
const waPlain = $("#waPlain"), waTel = $("#waTel");
if (waPlain) waPlain.href = `https://wa.me/${WA}?text=${encodeURIComponent("Hi, I'd like a trade quotation from Siam Supply Co.")}`;
if (waTel) waTel.href = `https://wa.me/${WA}`;

/* After "Send order": WhatsApp opens in a new tab with the list typed in, but
   the buyer still has to press send there, and on a computer without WhatsApp
   it stalls on WhatsApp's install page. This panel stays on our page so the
   list is never lost: copy it, or message the number from a phone. */
const WA_SHOW = "+" + WA.replace(/^(\d{2})(\d{4})(\d{4})$/, "$1 $2 $3");
let sentPanel = null;

function showSent() {
  if (!sentPanel) {
    sentPanel = document.createElement("div");
    sentPanel.className = "sent";
    sentPanel.id = "sentPanel";
    sentPanel.setAttribute("role", "dialog");
    sentPanel.setAttribute("aria-labelledby", "sentTitle");
    sentPanel.innerHTML = `
      <div class="sent-card">
        <button class="sent-x" type="button" aria-label="Close">&times;</button>
        <p class="sent-kicker">One more step</p>
        <h2 id="sentTitle">Press send in WhatsApp</h2>
        <p class="sent-lead">Your list is typed into WhatsApp. It only reaches us once you press send there.</p>
        <div class="sent-alt">
          <p class="sent-q">WhatsApp did not open?</p>
          <p>Copy the list and WhatsApp it to <a class="sent-num" href="tel:+${WA}">${WA_SHOW}</a> from your phone.</p>
          <pre class="sent-text" tabindex="0"></pre>
          <div class="sent-act">
            <button class="btn btn-solid sent-copy" type="button">Copy order</button>
            <a class="btn btn-line sent-retry" target="_blank" rel="noopener">Open WhatsApp again</a>
          </div>
          <p class="sent-done" aria-live="polite"></p>
        </div>
      </div>`;
    document.body.appendChild(sentPanel);
    sentPanel.addEventListener("click", e => {
      if (e.target === sentPanel || e.target.closest(".sent-x")) hideSent();
      if (e.target.closest(".sent-copy")) copyOrder();
    });
    document.addEventListener("keydown", e => { if (e.key === "Escape") hideSent(); });
  }
  sentPanel.querySelector(".sent-text").textContent = orderText();
  sentPanel.querySelector(".sent-retry").href = $("#traySend").href;
  sentPanel.querySelector(".sent-done").textContent = "";
  sentPanel.classList.add("open");
  sentPanel.querySelector(".sent-x").focus({ preventScroll: true });
}

function hideSent() {
  if (sentPanel) sentPanel.classList.remove("open");
}

function copyOrder() {
  const text = orderText();
  const done = msg => { sentPanel.querySelector(".sent-done").textContent = msg; };
  const ok = () => {
    done(`Copied. Paste it into a WhatsApp to ${WA_SHOW}.`);
    if (window.gtag) gtag("event", "order_copied", { lines: order.size });
  };
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(text).then(ok, () => selectText());
  } else {
    selectText();
  }
  function selectText() {
    const r = document.createRange();
    r.selectNodeContents(sentPanel.querySelector(".sent-text"));
    const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
    let copied = false;
    try { copied = document.execCommand("copy"); } catch (_) {}
    if (copied) ok(); else done("Text selected. Press Ctrl+C or Cmd+C to copy it.");
  }
}

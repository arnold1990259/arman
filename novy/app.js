/* ARMAN – nová verze (30.11.2026). Stejná databáze jako původní ARMAN (ten zůstává jako záloha na …/arman/).
   Nové obrazovky: Můj den, Zakázky (přehled po krocích), Karta zakázky. Ostatní části se zatím zobrazují
   z původního ARMANu (vložené, bez jeho menu) – postupně se převedou. Oprávnění hlídá databáze (RLS). */
const SB_URL = "https://bjkfjuuauqnmlckrpafq.supabase.co", SB_KEY = "sb_publishable_FsjA3JW-rq1FtqTmP_p5dg_pms82w8G";
const sb = window.supabase.createClient(SB_URL, SB_KEY, {auth: {persistSession: true, autoRefreshToken: true, detectSessionInUrl: true}});
const $ = s => document.querySelector(s);
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
const kc = v => v == null || v === "" || isNaN(+v) ? "–" : Math.round(+v).toLocaleString("cs-CZ") + " Kč";
const pd = s => s ? new Date(String(s).slice(0, 10) + "T00:00:00") : null;
const iso = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
const today = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); };
const addD = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const cz = s => { const d = pd(s); return d ? d.getDate() + ". " + (d.getMonth() + 1) + "." : ""; };
const WD = ["ne", "po", "út", "st", "čt", "pá", "so"];
const dayLbl = s => { const d = pd(s), t = today(), diff = Math.round((d - t) / 864e5); return (diff === 0 ? "dnes" : diff === 1 ? "zítra" : WD[d.getDay()]) + " " + cz(s); };
const daysTo = s => Math.round((pd(s) - today()) / 864e5);
async function rpc(fn, args = {}) { const {data, error} = await sb.rpc(fn, args); if (error) throw new Error(error.message); return data; }
const safe = async (p, dflt) => { try { const r = await p; return r ?? dflt; } catch (e) { return dflt; } };
function toast(t) { const m = $("#toast"); m.textContent = t; m.style.display = "block"; clearTimeout(toast.t); toast.t = setTimeout(() => m.style.display = "none", 3200); }

const APP_V = ((document.currentScript && document.currentScript.src.match(/[?&]v=(\d+)/)) || [])[1];
// nová verze ARMANu: mobil / aplikace na ploše drží starou stránku v mezipaměti → zkontrolovat a načíst znovu (AA 4.12.2026)
async function checkNewVersion() {
  try {
    const t = await (await fetch("index.html?_=" + Date.now(), {cache: "no-store"})).text();
    const v = (t.match(/app\.js\?v=(\d+)/) || [])[1];
    if (APP_V && v && v !== APP_V && sessionStorage.getItem("arman_reload") !== v) { sessionStorage.setItem("arman_reload", v); location.replace(location.pathname + "?v=" + v + location.hash); }
  } catch (_) {}
}
checkNewVersion();
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") checkNewVersion(); });
const BUILD = 87;   // zvýšit při změně původního ARMANu (obejde mezipaměť prohlížeče)
const S = {view: "den", q: "", zf: "bezi", d: {}, me: null};
const ved = () => S.me && S.me.role === "vedeni";

/* ---------- menu ---------- */
// oblasti nahoře (AA 1.12.2026): LAGO / AIR-LUX / AIR VILLA / Ostatní – mimo vedení jen LAGO
const SECS = [["lago", "LAGO"], ["airlux", "AIR-LUX"], ["airvilla", "AIR VILLA"], ["ostatni", "Ostatní"]];
try { S.sec = localStorage.getItem("arman-sec") || "lago"; } catch (e) { S.sec = "lago"; }
// [klíč, název, skupina, jen vedení, záložka původního ARMANu (vloženě), oblast (výchozí LAGO)]
const MENU = [
  ["den", "Můj den", ""],
  ["zak", "Zakázky", "Provoz"], ["pla", "Potvrzenky k zaplacení", "Provoz"], ["zav", "Závozy z Itálie", "Provoz"], ["kal", "Kalendář", "Provoz", false, "kal"], ["nak", "Náklady a faktury dodavatelů", "Provoz", false, "inv"], ["dbi", "Dodání – bilance", "Provoz"],
  ["nav", "Návrhy ke schválení", "Provoz", false, "nav"], ["dod", "Dodavatelé", "Provoz", false, "dod"],
  ["prl", "Obrat LAGO", "Obchod"], ["sold", "Co jsme prodali", "Obchod"], ["arc", "Architekti", "Obchod"], ["lea", "Rozpracované případy", "Obchod", false, "leads"], ["zap", "Zápůjčky", "Obchod", false, "loans"], ["hot", "Hotové zakázky", "Obchod", false, "real"],
  ["sho", "Showhouse – ceník", "Showhouse", false, "show"], ["vyp", "Výprodej", "Showhouse", false, "vyp"], ["vyb", "Vybavení", "Showhouse", false, "vyb"],
  ["fak", "Vydané faktury a úhrady", "Finance", false, "fak"], ["odm", "Odměny, provize a pohledávky", "Finance", true], ["zis", "Ziskovost a odměny", "Finance", true, "zis"], ["pro", "Výsledky", "Finance", true, "pro"], ["rea", "Kontrola realizací", "Finance", true],
  ["mkt", "Marketing LAGO", "Marketing", true], ["mko", "Marketing – plný editor", "Marketing", true, "some"],
  ["alx", "Newslettery a sociální sítě", "AIR-LUX", true, "some", "airlux"],
  ["avz", "Zájemci AV I / AV III", "AIR VILLA", true, "avz", "airvilla"],
  ["ost", "Ostatní", "Ostatní", true, null, "ostatni"],
];
const secOf = m => m[5] || "lago";
const curSec = () => ved() ? (S.sec || "lago") : "lago";
const TABBAR = [["den", "Můj den", "◉"], ["zak", "Zakázky", "☰"], ["kal", "Kalendář", "▦"], ["zav", "Závozy", "⇄"]];
/* AA 30.12.2026 (Tereza): čísla potvrzenek se po letech opakují – PDF se vybírá podle roku zapsaného u zakázky, jinak podle roku objednávky */
function ocM(o, r) {
  const k = String(r).replace(/^0+/, "").replace(/\D.*$/, ""), e = (S.d.ocMap || {})[k]; if (!e || !e.alts) return e;
  const y = ((o && o.oc_years) || {})[k]; if (y && e.alts[y]) return e.alts[y];
  const oy = o && o.order_date ? +String(o.order_date).slice(0, 4) : new Date().getFullYear();
  return e.alts[Object.keys(e.alts).sort((a, b) => Math.abs(a - oy) - Math.abs(b - oy) || b - a)[0]];
}
const ocFull = (o, r) => { const m = ocM(o, r); return m && m.number ? m.number : String(r); };
function drawTabbar() {
  let tb = $("#tabbar"); if (!tb) { tb = document.createElement("nav"); tb.id = "tabbar"; tb.className = "tabbar"; tb.setAttribute("aria-label", "Rychlé menu"); document.body.appendChild(tb); }
  tb.innerHTML = TABBAR.filter(([k]) => k !== "zav" || (S.me && ["vedeni", "provoz"].includes(S.me.role))).map(([k, n, i]) => '<a href="#' + k + '" data-v="' + k + '"' + (S.view === k || (S.view === "kz" && k === "zak") || (S.view === "zv" && k === "zav") ? ' class="on"' : "") + '><i>' + i + "</i>" + n + "</a>").join("")
    + '<a href="#" data-burger="1"><i>≡</i>Menu</a>';
}
function drawNav() {
  try { drawTabbar(); } catch (e) {}
  const c = counts(); let g = null, h = "", sec = curSec();
  $("#secs").style.display = ved() ? "" : "none";
  $("#secs").innerHTML = SECS.map(([k, n]) => '<button role="tab" data-sec="' + k + '" aria-selected="' + (k === sec) + '">' + n + "</button>").join("");
  for (const [k, n, grp, v, , s] of MENU) {
    if (v && !ved()) continue;
    if (k === "zav" && !(S.me && ["vedeni", "provoz"].includes(S.me.role))) continue;
    if (S.me && S.me.role === "architekt" && ["pla", "nak", "nav", "dod", "fak"].includes(k)) continue;   // architektky: jen to, co potřebují (AA 11.12.2026)
    if ((s || "lago") !== sec) continue;
    if (grp !== g) { g = grp; if (grp) h += '<div class="grp">' + esc(grp) + "</div>"; }
    h += '<a href="#' + k + '" data-v="' + k + '"' + (S.view === k || (S.view === "kz" && k === "zak") || (S.view === "zv" && k === "zav") ? ' class="on"' : "") + ">" + esc(n) + (c[k] ? '<span class="cnt">' + c[k] + "</span>" : "") + "</a>";
  }
  $("#nav").innerHTML = h;
}
function counts() {
  const d = S.d, t = tasks();
  return {den: t.reduce((a, s) => a + (s.urgent ? s.items.length : 0), 0) || "", nak: (d.inv || []).length || "", nav: (d.sugg || []).length || "", pla: (d.topay || []).filter(r => !r.paid_on && r.status !== "Processed").length || "",
    zav: d.zav ? d.zav.zav.filter(z => !["ve_skladu", "zruseno"].includes(z.status) && (zNext(z) || [])[0] === "warn").length || "" : ""};
}

/* ---------- data ---------- */
async function load() {
  const L = await rpc("app_load");
  S.me = L.me; Object.assign(S.d, {orders: L.orders || [], leads: L.leads || [], loans: L.loans || [], inv: L.inv || []});
  const t = today();
  // všechny dotazy najednou (dřív se část čekala jeden po druhém → pomalé načítání; AA 2.12.2026)
  const V = ved();
  const [base, more, vd, topay, pp, , fxr, pk, terms, log, ddone, occ, pouts, pbase] = await Promise.all([
    Promise.all([safe(rpc("app_suggestions"), []), safe(rpc("app_delivery"), []),
      safe(rpc("app_calendar", {p_from: iso(addD(t, -1)), p_to: iso(addD(t, 21))}), []),
      safe(rpc("app_order_pay"), {}), safe(rpc("app_order_montaze"), {}), safe(rpc("app_order_supplies"), {}),
      safe(rpc("app_order_oc_status"), {}), safe(rpc("app_order_invoice_docs"), {}), safe(rpc("app_order_files"), {}),
      safe(rpc("app_order_price_check"), {}), safe(rpc("app_order_paid_on"), {}), safe(rpc("app_oc_docs"), {})]),
    Promise.all([safe(rpc("app_montaz_suggestions"), []), safe(rpc("app_order_drafts"), {}), safe(rpc("app_after_montaz"), {}), safe(rpc("app_logistics_mails"), []), safe(rpc("app_order_dm"), {})]),
    V ? Promise.all([safe(rpc("app_order_dm"), {}), safe(rpc("app_arch_rewards"), []),
      safe(sb.from("arch_reward_claims").select("*").order("received_at", {ascending: false}).limit(20).then(r => r.data), []),
      safe(rpc("app_social_posts"), []), safe(rpc("app_newsletters"), []), safe(rpc("app_marketing_plan"), [])]) : Promise.resolve(null),
    safe(rpc("app_lago_to_pay"), []), safe(rpc("app_order_payplan"), {}),
    safe(zavLoad(), null),
    safe(sb.from("fx_rates").select("day,czk").eq("currency", "EUR").order("day", {ascending: false}).limit(1).then(r => r.data), []),
    safe(sb.from("client_orders").select("id,pickup,pickup_on,no_install,reklamace,next_step").or("pickup.eq.true,no_install.eq.true,reklamace.eq.true,next_step.not.is.null").then(r => r.data), []),
    safe(rpc("app_order_terms"), []),
    safe(sb.from("automat_log").select("step,at,error").like("step", "krok_%").gte("at", new Date(Date.now() - 3 * 864e5).toISOString()).order("at", {ascending: false}).limit(300).then(r => r.data), []),
    safe(rpc("app_dodani_done"), {}), safe(rpc("app_oc_checks"), {}),
    V ? safe(sb.from("reward_payouts").select("client_order_id,kind,paid_on").then(r => r.data), []) : Promise.resolve([]),
    V ? safe(sb.from("payout_baseline").select("kdo,upto").then(r => r.data), []) : Promise.resolve([])]);
  const [sugg, deliv, cal, pay, mont, sup, ocSt, fa, files, pc, paidOn, ocMap] = base;
  Object.assign(S.d, {sugg, deliv, cal, pay, mont, sup, ocSt, fa, files, pc, paidOn, ocMap});
  [S.d.mlink, S.d.odr, S.d.am, S.d.logi, S.d.dm] = more;   // doprava a montáž u zakázky vidí všichni (AA 11.12.2026)
  if (vd) { const [, arw, claims, some, nl, mplan] = vd; Object.assign(S.d, {arw: Object.fromEntries((arw || []).map(r => [r.id, r])), claims, some, nl, mplan}); }
  S.d.topay = topay; S.d.pp = pp || {};
  S.d.fx = (fxr || [])[0] || null;
  const pm = Object.fromEntries((pk || []).map(r => [r.id, r])); S.d.orders.forEach(o => { o.pickup = !!(pm[o.id] && pm[o.id].pickup); o.no_install = !!(pm[o.id] && pm[o.id].no_install); o.pickup_on = pm[o.id] ? pm[o.id].pickup_on : null; o.reklamace = !!(pm[o.id] && pm[o.id].reklamace); o.next_step = pm[o.id] ? pm[o.id].next_step || "" : ""; });
  S.d.log = log;
  S.d.terms = Object.fromEntries((terms || []).map(r => [r.id, r]));
  S.d.occ = occ || {}; S.d.occFull = {};   // kontrola potvrzenky proti objednávce (AA 22.12.2026)
  S.d.ddone = ddone || {};   // dodání dokončeno + bilance nákladů a příjmů na dodání (AA 22.12.2026)
  S.d.pouts = Object.fromEntries((pouts || []).map(r => [r.client_order_id + "|" + r.kind, r.paid_on])); S.d.pbase = Object.fromEntries((pbase || []).map(r => [r.kdo, r.upto]));
  S.loadedAt = new Date();
}

/* ---------- stav zakázky po krocích ---------- */
const ORD = id => S.d.orders.find(o => o.id === id);
// AA 1.12.2026: ziskovost zakázek nahraných do ARMANu do 08124 včetně je v pořádku – kontroluje se až od nových zakázek
const CHECK_FROM = "08125";
const checked = o => String(o.number || "") >= CHECK_FROM;
/* ---------- platební plán: I. ZF / II. ZF / konečná faktura (AA 3.12.2026) ---------- */
// výchozí 50/42/8: I. ZF při objednání, II. ZF před dodáním (upozornit 4 týdny před montáží), konečná FA po dodání; 100 = vše při objednání
function payPlan(o) {
  const r = (S.d.pp || {})[o.id]; if (!r) return null;
  const inv = r.inv || [], zf = inv.filter(i => i.kind === "zalohova"), fa = inv.filter(i => i.kind === "faktura");
  // faktura bez záloh = zaplaceno najednou (100 %), i když plán není ručně změněn
  const plan = !zf.length && fa.length ? "100" : r.plan || "50/42/8", pct = plan.split("/").map(Number);
  const n = pct.length, rows = pct.map((p, i) => ({p, name: n === 1 ? "Faktura" : i === n - 1 ? "Konečná faktura" : ["I.", "II.", "III.", "IV."][i] + " ZF", inv: null}));
  if (n === 1) rows[0].inv = fa[0] || zf[0] || null;
  else { zf.slice(0, n - 1).forEach((z, i) => rows[i].inv = z); rows[n - 1].inv = fa[fa.length - 1] || null; }
  // celková cena (s DPH) odvozená z vystavené zálohy / faktury – jen orientačně
  const k = rows.findIndex(x => x.inv && +x.inv.total && x.p); const base = k >= 0 ? +rows[k].inv.total * 100 / rows[k].p : null;
  rows.forEach(x => { x.est = base ? Math.round(base * x.p / 100) : null; });
  return {plan, pct, rows, base};
}
const nextDelivery = o => { const t = iso(today()); if (o.pickup) return o.pickup_on && o.pickup_on >= t ? o.pickup_on : null;
  const m = ((S.d.mont || {})[o.id] || []).map(x => x.day).filter(x => x >= t).sort(); return m[0] || null; };
function steps(o) {
  const d = S.d, id = o.id, fl = (d.files || {})[id] || [], oc = (d.ocSt || {})[id], pc = (d.pc || {})[id], sup = (d.sup || {})[id] || [],
        mt = ((d.mont || {})[id] || []).slice().sort((a, b) => a.day < b.day ? -1 : 1), fa = (d.fa || {})[id] || [], pay = (d.pay || {})[id];
  const tod = iso(today()), small = !o.lago_oc_refs || !o.lago_oc_refs.length;
  const objs = fl.filter(f => f.kind === "objednavka"), pod = fl.filter(f => f.kind !== "objednavka");
  const next = mt.find(m => m.day >= tod), last = mt.filter(m => m.day < tod).pop();
  const missSup = sup.filter(s => !s.delivered);
  const S_ = [];
  const hasOc = oc && (oc.expected || []).length;
  S_.push({k: "obj", n: "Objednávka", st: objs.length ? "ok" : hasOc ? "na" : "warn", v: objs.length ? objs.length + "× nahrána" : hasOc ? "jen potvrzenka LAGO" : "není nahraná", files: objs});
  const ocFiles = ((oc && oc.expected) || []).map(r => { const m = ocM(o, r); return m && m.kind !== "proforma" ? {path: m.path, name: "OC " + r, bucket: "doklady"} : null; }).filter(Boolean);
  // proforma ≠ potvrzenka (AA 2.12.2026)
  const pfRefs = (o.lago_oc_refs || []).filter(r => { const m = ocM(o, r); return m && m.kind === "proforma"; });
  const pfFiles = pfRefs.map(r => { const m = ocM(o, r); return {path: m.path, name: "proforma " + r, bucket: "doklady"}; });
  const noOc = !oc || !(oc.expected || []).length;
  const pfMiss = (oc && oc.missing || []).map(r => (d.ocMap || {})[r] && d.ocMap[r].kind === "proforma" ? {path: d.ocMap[r].path, name: "proforma " + r, bucket: "doklady"} : null).filter(Boolean);
  S_.push({k: "oc", files: noOc ? pfFiles : ocFiles.concat(pfMiss.filter(f => !ocFiles.some(g => g.path === f.path))), n: "Potvrzenka LAGO", st: o.vyprodej && noOc ? "na" : noOc ? (small && !pfRefs.length ? "na" : "warn") : (oc.missing || []).length ? "warn" : "ok",
           v: o.vyprodej && noOc ? "výprodej – bez potvrzenky" : noOc ? (pfRefs.length ? "zatím jen proforma " + pfRefs.join(", ") : small ? "bez LAGO" : "zatím není")
             : (oc.missing || []).length ? (oc.missing.every(r => ((d.ocMap || {})[r] || {}).kind === "proforma") ? "zatím jen proforma " + oc.missing.join(", ") : "chybí PDF " + oc.missing.join(", "))
             : "OC " + oc.expected.join(", ")});
  if (o.reklamace) S_.push({k: "ceny", n: "Nákupní ceny", st: "na", v: "reklamace – neplatíme, neřeší se"});   // AA 22.12.2026 (08131)
  else if (!checked(o)) S_.push({k: "ceny", n: "Nákupní ceny", st: "na", v: "nekontroluje se (zakázka do 08124)"});
  else S_.push({k: "ceny", n: "Nákupní ceny", st: !pc ? "na" : pc.ok ? "ok" : "bad", v: !pc ? "–" : pc.ok ? "sedí (" + pc.actual_pct + " %)" : pc.actual_pct + " % místo " + pc.expected_pct + " %"});
  S_.push({k: "nak", n: "Nakládka", st: o.loading_weeks ? "ok" : "na", v: o.loading_weeks ? "týden " + o.loading_weeks : "–"});
  S_.push({k: "sklad", n: "Sklad", st: !sup.length ? "na" : missSup.length ? (next && daysTo(next.day) <= 14 ? "bad" : "warn") : "ok",
           v: !sup.length ? "bez dodávek" : missSup.length ? "chybí " + missSup.length + " z " + sup.length + ": " + missSup.slice(0, 4).map(supLbl).join(", ") + (missSup.length > 4 ? "…" : "") : "vše na skladě (" + sup.length + ")"});
  if (o.pickup) S_.push({k: "mont", n: "Vyzvednutí zákazníkem", st: o.pickup_on ? "ok" : "warn", v: o.pickup_on ? dayLbl(o.pickup_on) + " ve skladu" : "domluvit termín vyzvednutí"});
  else S_.push({k: "mont", n: o.no_install ? "Doprava (bez montáže)" : "Montáž", st: next ? "ok" : last ? "ok" : o.no_delivery ? "na" : "warn", v: next ? dayLbl(next.day) + (mt.length > 1 ? " · celkem " + mt.length + " dní (" + cz(mt[0].day) + " – " + cz(mt[mt.length - 1].day) + ")" : "") : last ? "proběhla " + cz(last.day) + (mt.length > 1 ? " · " + mt.length + " dní" : "") : o.no_delivery ? "bez montáže" : o.no_install ? "termín dopravy není v kalendáři" : "není v kalendáři"});
  S_.push({k: "pod", n: "Podklady", st: pod.length ? "ok" : o.needs_podklady ? "bad" : "na", v: pod.length ? pod.length + "× nahráno" : o.needs_podklady ? "chybí" : "–", files: pod});
  S_.push({k: "fa", n: "Faktura", st: fa.length ? "ok" : "na", v: fa.length ? fa.map(f => (f.kind === "zalohova" ? "ZF " : "FA ") + f.number).join(", ") : "zatím není", files: fa});
  { const P = payPlan(o); if (P && !o.expo) {
    const st = P.rows.every(x => x.inv && x.inv.paid) ? "ok" : P.rows.some(x => x.inv && !x.inv.paid && x.inv.due_on && x.inv.due_on < tod) ? "bad" : P.rows.some(x => x.inv) ? "warn" : "na";
    S_.push({k: "pp", n: "Platby " + P.plan + " %", st,
      v: P.rows.map(x => x.name + ": " + (x.inv ? (x.inv.paid ? "uhrazeno" + (x.inv.paid_on ? " " + cz(x.inv.paid_on) : "") : "vystaveno " + cz(x.inv.issued_on) + ", neuhrazeno") : "zatím ne" + (x.est ? " (≈ " + kc(x.est) + ")" : ""))).join(" · ")}); } }
  S_.push({k: "pay", n: "Úhrada", st: pay === "zaplaceno" ? "ok" : pay === "po_splatnosti" ? "bad" : "na",
           v: pay === "zaplaceno" ? "zaplaceno" + (((d.paidOn || {})[id] || []).length ? " " + d.paidOn[id].map(cz).join(", ") : "") : pay === "po_splatnosti" ? "po splatnosti" : "–"});
  {
    const dm = (d.dm || {})[id];
    // příjem a náklady na dodání u každé zakázky vždy vidět – všichni (AA 11.12.2026)
    if (dm && (+dm.rev || +dm.cost || +dm.costn)) { const b = (+dm.rev) - (+dm.cost) - (+dm.costn);
      S_.push({k: "dm", n: "Doprava a montáž", st: !checked(o) ? "na" : +dm.costn ? "warn" : !(+dm.rev) || !(+dm.cost) ? "warn" : b >= 0 ? "ok" : "bad", v: "příjem " + kc(dm.rev) + " · náklady " + kc(+dm.cost + +dm.costn) + (+dm.costn ? " (část návrh)" : "") + " · výsledek " + kc(b)}); }
    else S_.push({k: "dm", n: "Doprava a montáž", st: "na", v: "zatím bez příjmu i nákladů"});
  }
  if (ved()) {
    const r = (d.arw || {})[id];
    // odměna a provize: výpočet i sazby jen ze serveru (app_arch_rewards, jen vedení) – revize 7.12.2026
    const prov = r && +r.prov_eff ? +r.prov_eff : 0, pct = x => String(+x).replace(".", ",") + " %";
    if (r) S_.push({k: "odm", n: "Odměna " + (r.kdo || ""), st: r.has_fa && r.odmena != null ? "ok" : "na",
      v: r.has_fa && r.odmena != null ? kc(r.odmena) : r.chyba || "čeká na fakturu",
      t: r.has_fa && r.odmena != null ? pct(r.sazba_lago_pct) + " z LAGO " + kc(r.zaklad_lago) + ((+r.dopl || 0) ? " + " + pct(r.sazba_dopl_pct) + " z ostatního sortimentu " + kc(r.dopl) : "") + " (prodejní cena po slevě, skontu" + (prov ? " a provizi" : "") + ")" : ""});
    if (prov) S_.push({k: "prov", n: "Provize " + r.provize_kdo, st: "ok", v: kc(prov), t: "provize " + (r.sazba_prov_pct != null ? pct(r.sazba_prov_pct) + " " : "") + "z ceníkové ceny za přivedení klienta – vede se zvlášť od odměny"});
  }
   // reklamace: žádná objednávka, nákupní ceny, faktura, platby ani úhrada (AA 22.12.2026)
   return o.reklamace ? S_.filter(x => !["obj", "ceny", "fa", "pp", "pay"].includes(x.k)) : S_;
}

/* ---------- Můj den ---------- */
// typy kalendáře – barvy stejné jako v kalendáři v mobilu (AA 2.12.2026)
const KC = {schuzka: 1, montaz: 1, poznamka: 1, poznamka2: 1, nepritomnost: 1};
const KCN = {schuzka: "schůzka showhouse", montaz: "montáž / akce", poznamka: "poznámka", poznamka2: "personál", nepritomnost: "poznámky"};
function tasks() {
  const d = S.d; if (!d.orders) return [];
  const t = iso(today()), wk = iso(addD(today(), 7)), out = [];
  const run = d.orders.filter(o => o.status !== "hotovo");
  // kalendář: dnes a příštích 7 dní
  const cal = (d.cal || []).filter(r => r.day >= t && r.day <= wk && r.kind !== "rezervace").sort((a, b) => a.day < b.day ? -1 : 1);
  // hlídání automatu (revize 7.12.2026, E4): poslední běh každého kroku; chyba nebo dlouho bez běhu = červeně (jen vedení vidí log)
  { const last = {}; (d.log || []).forEach(r => { if (!last[r.step]) last[r.step] = r; });
    const okAt = {}; (d.log || []).forEach(r => { if (!r.error && !okAt[r.step]) okAt[r.step] = r.at; });
    const now = new Date(), wd = now.getDay() >= 1 && now.getDay() <= 5, h = now.getHours(), lim = (wd ? 4 : 7) * 36e5;
    const items = Object.keys(last).sort().map(k => { const r = last[k], nm = k.replace(/^krok_/, "");
      if (r.error) return {t: "Krok „" + nm + "“ selhal", s: new Date(r.at).toLocaleString("cs-CZ", {day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit"}) + " · " + String(r.error).split("\n").filter(Boolean).pop().slice(0, 160), tag: ["bad", "chyba"], go: ""};
      const t = okAt[k] ? new Date(okAt[k]) : null;
      if (h >= 8 && h <= 20 && t && now - t > lim) return {t: "Krok „" + nm + "“ dlouho neběžel", s: "naposled " + t.toLocaleString("cs-CZ", {day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit"}), tag: ["warn", "neběží"], go: ""};
      return null; }).filter(Boolean);
    if (ved()) out.push({k: "auto", urgent: items.length > 0, h: "Automat – kroky s chybou nebo bez běhu", items, empty: (d.log || []).length ? "Všechny kroky automatu běží bez chyby." : "Zatím bez záznamu kroků (zapisují se od 7. 12. 2026)."}); }
  // každý e-mail logistiky LAGO (posledních 5 dní) a co z něj ARMAN vyčetl – pojistka, aby výjimka nezapadla (AA 2.12.2026)
  out.push({k: "logi", urgent: (d.logi || []).some(m => /^(NEJASNÉ|CHYBA)/.test(m.note || "")), h: "E-maily z logistiky LAGO (5 dní)",
    items: (d.logi || []).map(m => ({t: (m.subject || "").replace(/^(re|fw|fwd):\s*/i, ""), s: cz(m.at.slice(0, 10)) + " " + m.at.slice(11, 16) + " · " + ((m.note || "").replace(/^logistika: /, "") || "bez textu"),
      tag: /^ZBYTEK/.test(m.note || "") ? ["bad", "zbytek zapsán"] : /^NEJASNÉ/.test(m.note || "") ? ["warn", "zkontrolovat"] : /^CHYBA/.test(m.note || "") ? ["bad", "chyba"] : ["mut", "info"], go: "v:zav"})),
    empty: "Žádné zprávy z logistiky LAGO."});
  out.push({k: "cal", h: "Tento týden v kalendáři", items: cal.map(r => ({t: dayLbl(r.day) + " · " + (r.text || ""), s: "",
    tag: [KC[r.kind] ? "k-" + r.kind : "mut", (KCN[r.kind] || r.kind)], go: r.client_order_id ? "kz:" + r.client_order_id : "v:kal"})), empty: "Nic naplánováno."});
  // faktury dodavatelů k rozdělení
  out.push({k: "nak", urgent: true, h: "Faktury dodavatelů k rozdělení na zakázky", items: (d.inv || []).map(i => ({t: (i.supplier || "dodavatel") + " " + (i.number || ""),
    s: "základ " + kc(i.base_czk) + (i.issued_on ? " · vystavena " + cz(i.issued_on) : "") + ((i.checks && i.checks.problemy || []).length ? " · " + i.checks.problemy[0] : ""),
    tag: (i.checks && i.checks.problemy || []).length ? ["bad", "zkontrolovat"] : ["warn", "návrh"], go: "v:nak", btn: "Rozdělit"})), empty: "Vše rozděleno – nic nezůstalo stranou."});
  // dodávky do skladu před montáží
  const supI = [];
  for (const o of run) { const sup = (d.sup || {})[o.id] || [], miss = sup.filter(s => !s.delivered); if (!miss.length) continue;
    const nm = ((d.mont || {})[o.id] || []).map(m => m.day).filter(x => x >= t).sort()[0];
    if (nm && daysTo(nm) <= 21) supI.push({t: o.number + " " + (o.client_label || ""), s: "chybí " + miss.map(supLbl).join(", ") + " · montáž " + dayLbl(nm),
      tag: daysTo(nm) <= 14 ? ["bad", "montáž za " + daysTo(nm) + " d"] : ["warn", "za " + daysTo(nm) + " d"], go: "kz:" + o.id, sort: daysTo(nm)}); }
  out.push({k: "sup", urgent: true, h: "Dodávky, které chybí před montáží", items: supI.sort((a, b) => a.sort - b.sort), empty: "Ke všem blízkým montážím je vše na skladě."});
  // termíny dodání podle zálohy
  out.push({k: "del", urgent: true, h: "Termín dodání klientovi se blíží", items: (d.deliv || []).filter(x => x.days_left != null && x.days_left <= 14).sort((a, b) => a.days_left - b.days_left)
    .map(x => ({t: x.number + " " + (x.client || ""), s: "dodat do " + cz(x.deadline_to) + (x.next_install ? " · montáž " + cz(x.next_install) : " · montáž zatím není"), tag: [x.days_left < 0 ? "bad" : "warn", x.days_left < 0 ? "po termínu" : "zbývá " + x.days_left + " d"], go: "kz:" + x.client_order_id})),
    empty: "Žádný termín v příštích 14 dnech."});
  // po potvrzení z Itálie: naplánovat montáž (95 %) nebo domluvit vyzvednutí (5 %) – AA 1.12.2026
  const conf = new Set((d.topay || []).filter(r => r.order_id && (r.paid_on || /carico|spedibilit/.test(r.status_desc || ""))).map(r => r.order_id));
  const plan = run.filter(o => conf.has(o.id) && !o.no_delivery && !o.expo).filter(o => o.pickup ? !o.pickup_on : !((d.mont || {})[o.id] || []).some(m => m.day >= t))
    .filter(o => !((d.mont || {})[o.id] || []).length || o.pickup);
  out.push({k: "plan", urgent: true, h: "Naplánovat montáž / dopravu / vyzvednutí", items: plan.map(o => ({t: o.number + " " + (o.client_label || ""),
    s: (o.pickup ? "zákazník si vyzvedne ve skladu – domluvit termín" : o.no_install ? "potvrzeno z Itálie – naplánovat termín dopravy (bez montáže)" : "potvrzeno z Itálie – naplánovat termín montáže") + (o.loading_weeks ? " · nakládka " + o.loading_weeks : ""),
    tag: o.pickup ? ["info", "vyzvednutí"] : o.no_install ? ["info", "doprava"] : ["warn", "montáž"], go: "kz:" + o.id})), empty: "Všechny potvrzené zakázky mají termín."});
  // zálohové faktury: I. ZF po objednání, II. ZF 4 týdny před montáží / dodáním (AA 3.12.2026)
  { const lim = iso(addD(today(), 28)), old = iso(addD(today(), -45)), items = [];
    run.filter(o => !o.expo && !o.no_delivery).forEach(o => { const P = payPlan(o); if (!P || ((S.d.pp || {})[o.id] || {}).paid_manual) return;
      const i = P.rows.findIndex(x => !x.inv); if (i < 0 || i === P.rows.length - 1 && P.rows.length > 1) return;   // konečnou FA řeší „Po montáži“
      const nd = nextDelivery(o), dl = (d.deliv || []).find(x => x.client_order_id === o.id), est = nd || (dl && dl.deadline_from);
      if (i === 0) { if (!(o.order_date && o.order_date >= old) && !(est && est <= lim)) return;
        items.push({t: o.number + " " + (o.client_label || ""), s: (nd ? (o.pickup ? "vyzvednutí " : o.no_install ? "doprava " : "montáž ") + cz(nd) + " a v ARMANu není žádná faktura" : "objednáno " + cz(o.order_date)) + " – vystavit " + (P.rows.length === 1 ? "fakturu (100 %)" : "I. ZF (" + P.rows[0].p + " %)"), tag: ["warn", "záloha"], go: "",
          acts: '<button class="btn sm dark" data-zfreq="' + o.id + '">Podklad pro Martinu</button>'}); return; }
      if (!est || est > lim) return;
      items.push({t: o.number + " " + (o.client_label || ""), s: (nd ? (o.pickup ? "vyzvednutí " : o.no_install ? "doprava " : "montáž ") + cz(nd) : "montáž zatím není v kalendáři, dodání očekáváme od " + cz(est))
        + " – vystavit " + P.rows[i].name + " (" + P.rows[i].p + " %" + (P.rows[i].est ? " ≈ " + kc(P.rows[i].est) : "") + ")", tag: [est <= iso(addD(today(), 14)) ? "bad" : "warn", P.rows[i].name], go: "",
        acts: '<button class="btn sm dark" data-zfreq="' + o.id + '">Podklad pro Martinu</button>'}); });
    out.push({k: "zf", urgent: items.length > 0, h: "Zálohové faktury k vystavení", items, empty: "Žádná záloha teď nečeká na vystavení."}); }
  // montáže v kalendáři, u kterých nejde jednoznačně poznat zakázku (AA 2.12.2026) – jednoznačné propojuje databáze sama
  out.push({k: "mlink", urgent: (d.mlink || []).length > 0, h: "Montáž v kalendáři – ke které zakázce?", items: (d.mlink || []).map(m => ({t: cz(m.day) + " · " + m.text,
    s: "„" + m.tok + "“ sedí na víc zakázek – vyberte, ke které montáž patří:", go: "",
    acts: (m.cand || []).map(c => '<button class="btn sm" data-mlink="' + esc(m.id) + '" data-o="' + esc(c.id) + '">' + esc(c.n + " " + (c.c || "")) + "</button>").join("")
      + '<button class="btn sm" data-mlink="' + esc(m.id) + '" data-o="">Není zakázka</button>'})), empty: "Všechny montáže v kalendáři jsou u zakázek."});
  // po montáži / vyzvednutí: podklad k faktuře – Tereza upraví a pošle Martině (AA 2.12.2026)
  { const am = d.am || {}, req = am.req || {}, proto = am.proto || {}, lim = iso(addD(today(), -60));
    const inv = run.map(o => { const mt = ((d.mont || {})[o.id] || []).map(x => x.day).sort(), pr = proto[o.id] && proto[o.id].day;
        const done = o.pickup ? o.pickup_on : (mt.some(x => x >= t) ? null : mt[mt.length - 1]) || pr;
        return {o, done: pr && (!done || pr > done) ? pr : done}; })
      .filter(x => x.done && x.done < t && x.done >= lim && !req[x.o.id] && !((d.fa || {})[x.o.id] || []).some(f => f.kind === "faktura" && (f.issued_on || "") >= x.done));
    out.push({k: "fak", urgent: inv.length > 0, h: "Po montáži – podklad k faktuře pro Martinu", items: inv.map(x => ({t: x.o.number + " " + (x.o.client_label || ""),
      s: (x.o.pickup ? "vyzvednuto " : x.o.no_install ? "doručeno " : "montáž hotová ") + cz(x.done) + " – připravte podklad k vyúčtování", tag: ["warn", "faktura"], go: "", acts: '<button class="btn sm dark" data-invreq="' + x.o.id + '">Připravit podklad</button>'})),
      empty: "Po montážích nic nečeká na vyúčtování."}); }
  { const zt = typeof zavTasks === "function" ? zavTasks() : null; if (zt) out.push(zt); }
  // potvrzenky a ceny
  const lagoI = [];
  for (const o of run) { const oc = (d.ocSt || {})[o.id], pc = (d.pc || {})[o.id];
    if (pc && pc.ok === false && checked(o)) lagoI.push({t: o.number + " " + (o.client_label || ""), s: "nákupní sleva " + pc.actual_pct + " % místo " + pc.expected_pct + " % (" + (pc.typ || "") + ")", tag: ["bad", "ceny OC"], go: "kz:" + o.id});
    else if (oc && (oc.missing || []).length) lagoI.push({t: o.number + " " + (o.client_label || ""), s: "potvrzenka " + oc.missing.join(", ") + " není nahraná", tag: ["warn", "OC"], go: "kz:" + o.id}); }
  out.push({k: "lago", urgent: true, h: "LAGO – potvrzenky a ceny ke kontrole", items: lagoI, empty: "Potvrzenky i ceny sedí."});
  { const op = (d.topay || []).filter(r => !r.paid_on && r.status !== "Processed"), sm = op.reduce((a, r) => a + (+r.eur || 0), 0);
    out.push({k: "pla", h: "Potvrzenky LAGO, které zaplatíme do Itálie", items: [{t: eur(sm) + " · " + op.length + " potvrzenek", s: "orientačně " + Math.round(sm * (d.fx ? +d.fx.czk : 25)).toLocaleString("cs-CZ") + " Kč" + (d.fx ? " (kurz ČNB " + String(d.fx.czk).replace(".", ",") + ")" : "") + " · zmizí, až Tereza napíše, co vezeme", go: "v:pla", btn: "Otevřít"}], empty: ""}); }
  // ozvat se
  const leads = (d.leads || []).filter(l => ["poptavka", "nabidka", "jednani", "rozpracovano"].includes(l.stage) && (l.followup || "bez_terminu") === "termin" && l.next_step_date && l.next_step_date <= t)
    .sort((a, b) => a.next_step_date < b.next_step_date ? -1 : 1);
  out.push({k: "lea", urgent: true, h: "Ozvat se klientům (termín dnes nebo dříve)", items: leads.map(l => ({t: l.name + (l.products ? " – " + l.products : ""), s: (l.next_step || "ozvat se") + " · " + cz(l.next_step_date),
    tag: l.next_step_date < t ? ["bad", "po termínu"] : ["warn", "dnes"], go: "v:lea"})), empty: "Nikoho dnes kontaktovat nemusíte."});
  // po splatnosti
  const over = d.orders.filter(o => (d.pay || {})[o.id] === "po_splatnosti");
  out.push({k: "pay", urgent: true, h: "Faktury klientům po splatnosti", items: over.map(o => ({t: o.number + " " + (o.client_label || ""), s: "faktura po splatnosti", tag: ["bad", "nezaplaceno"], go: "kz:" + o.id})), empty: "Nic po splatnosti."});
  // návrhy systému
  const sg = d.sugg || [], byK = {}; sg.forEach(s => { (byK[s.kind] = byK[s.kind] || []).push(s); });
  const KN = {lead_followup: "ozvat se – návrh termínu", montaz: "přiřadit montáž k zakázce", montaz_new: "nová montáž z kalendáře"};
  out.push({k: "nav", h: "Návrhy systému ke schválení", items: Object.entries(byK).map(([k, l]) => ({t: (KN[k] || k) + ": " + l.length, s: l.slice(0, 3).map(x => x.title).join(" · "), go: "v:nav", btn: "Projít"})), empty: "Žádné návrhy."});
  // vedení: vyúčtování odměn
  if (ved()) {
    const cl = (d.claims || []).filter(c => !c.ok && !c.approved_at);
    out.push({k: "odm", urgent: true, h: "Vyúčtování odměn architektek ke kontrole", items: cl.map(c => ({t: c.sender + " – " + c.subject + " (" + cz(c.received_at) + ")",
      s: (c.items || []).filter(i => i.stav !== "ok").map(i => i.popis + ": " + (i.stav === "dohoda" ? "dle dohody" : i.pozn)).join(" · "), tag: ["warn", "zkontrolovat"], go: "", bgo: "claimok:" + c.id, btn: "Odsouhlaseno"})), empty: "Všechna vyúčtování sedí nebo jsou odsouhlasená."});
  }
  return out;
}
function viewDen() {
  const ts = tasks(), urg = ts.filter(s => s.urgent);
  const kp = urg.map(s => '<button class="kpi ' + (s.items.length ? (s.items.some(i => i.tag && i.tag[0] === "bad") ? "bad" : "warn") : "ok") + '" data-jump="' + s.k + '"><b>' + s.items.length + "</b><span>" + esc(s.h) + "</span></button>").join("");
  const card = s => '<div class="card" id="c-' + s.k + '"><h2>' + esc(s.h) + ' <span class="cnt">' + s.items.length + "</span></h2>"
    + (s.items.length ? s.items.slice(0, 12).map(i => '<div class="item click" data-go="' + esc(i.go || "") + '"><div class="t">' + (i.tag ? '<span class="tag ' + i.tag[0] + '">' + esc(i.tag[1]) + "</span>" : "") + esc(i.t) + '</div><div class="s">' + esc((i.s || "").length > 220 ? i.s.slice(0, 220) + "…" : (i.s || "")) + "</div>"
      + (i.btn ? '<div class="a"><button class="btn sm" data-go="' + esc(i.bgo || i.go) + '">' + esc(i.btn) + "</button></div>" : "")
      + (i.acts ? '<div class="a" style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px">' + i.acts + "</div>" : "") + "</div>").join("") + (s.items.length > 12 ? '<div class="more">… a dalších ' + (s.items.length - 12) + "</div>" : "")
      : '<div class="empty">✓ ' + esc(s.empty) + "</div>") + "</div>";
  const lg = (S.d.log || []).find(r => !r.error);
  return prlStrip() + '<div class="kpis">' + kp + "</div>" + '<div class="grid">' + ts.map(card).join("") + "</div>"
    + '<p class="more">Načteno ' + S.loadedAt.toLocaleTimeString("cs-CZ", {hour: "2-digit", minute: "2-digit"}) + (lg ? " · automat naposled " + new Date(lg.at).toLocaleString("cs-CZ", {day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit"}) : "") + "</p>";
}

/* ---------- Zakázky ---------- */
const hit = o => { const q = S.q.trim().toLowerCase(); return !q || [o.number, o.client_label, o.spec, o.arch, o.notes].some(x => String(x || "").toLowerCase().includes(q)); };
const MESIC = ["leden", "únor", "březen", "duben", "květen", "červen", "červenec", "srpen", "září", "říjen", "listopad", "prosinec"];
const monthLbl = m => MESIC[+m.slice(5, 7) - 1] + " " + m.slice(0, 4);
const odLbl = o => (o.order_date_src === "odhad" ? "≈ " : "") + (+o.order_date.slice(8, 10)) + ". " + (+o.order_date.slice(5, 7)) + ". " + o.order_date.slice(0, 4);
// dodávka do skladu; zbytek z nakládky (část zakázky nenaložena, přijde později) – AA 2.12.2026
const supLbl = x => x.source === "zbytek" ? "zbytek LAGO " + String(x.ref || "").split(" ")[0] + ": " + ((x.note || "").match(/nenaloženo: ([^;(]+)/) || [, "část"])[1].trim() + (((x.note || "").match(/přijde: ([^(]+)/) || [])[1] ? " (přijde " + (x.note.match(/přijde: ([^(]+)/)[1].trim()) + ")" : "") : x.supplier + (x.ref ? " " + x.ref : "");
// formát klienta v přehledu (AA 2.12.2026): fyzická osoba = jen příjmení; firma bez s.r.o./a.s. a v závorce klient: „BEADESIGN (Haškovcová / Vida)“; EXPO zůstává
const CS_FIRST = /^(jiří|tomáš|david|petr|milan|zdeňka|zd|hana|elena|timea|beáta|petra|martin|michal|jan|jana|eva|kateřina|katerina|radek|radka|filip|karolína|michaela|vincenzo|silvia|naďa|simona|jakub|enrico|howard|damir|kristýna|miroslav|anna|markéta|alžběta|vladimír|šimon|lucie|tereza|josef|pavel|lukáš|ondřej|marek|karel|jaroslav|zdeněk|václav|ivana|lenka|veronika|monika|barbora|klára|alena|jitka|ivan)$/i;
const CS_FIRM = /s\.\s*r\.\s*o|\bsro\b|\ba\.\s*s\.?|spol\.|design|clinic|developer|develop|marketing|propert|investment|group|travel|production|management|faktoring|factoring|systems|rezidence|reality|cars|capital|studio|atelier|centrum|future|power|concept|workers|glass|creche|venirex|voronoi|nehtomania|invelt|gynlife|lomac|mugambazi|richfox|flexira|traib|ramira|olive hill|bojnice|mediprint|home reconstruction|lefay|praktik|\badbz\b|\bjbc\b|naxos|bretton|brasero|vadeo|snvd|33art|&/i;
function csClean(x) {
  return x.replace(/,?\s*(spol\.\s*s\s*r\.\s*o\.?|spol\.\s*s\.\s*r\.\s*o\.?|s\.\s*r\.\s*o\.?|\bsro\b|a\.\s*s\.?)(?=\s*$|\s*[)/,])/gi, "")
    .replace(/\s+(interiery|interiéry)(?=\s|$)/gi, "")
    .replace(/\b(p|pí|pi|mudr|ing|mgr|mr|arch|bc)\.\s*/gi, "").replace(/(^|\s)(pan|paní|pani|manželé|zakázka|fyz\.\s*os|ičo)\.?(?=\s|$)/gi, " ").replace(/\s+/g, " ").trim();
}
function csPerson(x) {
  const t = csClean(x).split(/\s+/).filter(w => w && !CS_FIRST.test(w.replace(/[.,]/g, "")) && !/^[A-ZÁČĎÉĚÍŇÓŘŠŤÚŮÝŽ]{1,2}\.$/.test(w) && !/^(I|II|III|IV|V)$/.test(w) && !/^[\d\s+]+$/.test(w));
  return t.join(" ");
}
function clientShort(label) {
  const l = String(label || "").split("\n")[0].trim();
  if (!l || /^\s*(\d+\s*)?(1np\s*)?expo\b/i.test(l) || /^\d[\d ]+$/.test(l)) return l;
  const segs = l.replace(/\)\s*$/, "").split(/\s*(?:\/|\(|\)|,(?!\s*(?:s\.|a\.s|spol))|\+)\s*/).map(s => s.trim()).filter(Boolean);
  const firms = [], people = [];
  for (const s of segs) {
    if (CS_FIRM.test(s)) firms.push(csClean(s).replace(/\s*,\s*$/, "")); else { const p = csPerson(s); if (p) people.push(p); }
  }
  if (firms.length) return firms.join(" / ") + (people.length ? " (" + people.join(" / ") + ")" : "");
  return people.join(" / ") || l;
}
// klient + „v závorce“ z úpravy zakázky (např. Vojkovský (RICHFOX)) – AA 2.12.2026
function clientDisp(o) {
  const c = clientShort(o.client_label), b = clientShort(String(o.bracket_note || "").trim());
  if (!b || c.toLowerCase().includes(b.toLowerCase())) return c;
  return /\)$/.test(c) ? c.replace(/\)$/, " / " + b + ")") : c + " (" + b + ")";
}
// Termíny u zakázky (AA 15.12.2026): zaplaceno den.měsíc. (KT) → max. dodání +10–15 týdnů; rozmezí KT ze všech potvrzenek LAGO
function isoWk(d) { const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); const day = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - day);
  const y = t.getUTCFullYear(); return {y, w: Math.ceil(((t - Date.UTC(y, 0, 1)) / 864e5 + 1) / 7)}; }
const wkN = x => x.y * 100 + x.w;
const wkRange = (a, b) => { const cy = new Date().getFullYear(), ya = Math.floor(a / 100), yb = Math.floor(b / 100), wa = a % 100, wb = b % 100;
  return (ya === yb ? (wa === wb ? wa : wa + "–" + wb) + (yb !== cy ? "/" + String(yb).slice(2) : "") : wa + "/" + String(ya).slice(2) + "–" + wb + "/" + String(yb).slice(2)); };
function termLine(o) {
  // pořadí a barvy (AA 22.12.2026): zapl. → Itálie KT (z potvrzenky, oranžově) → M (montáž, červeně) → KT (zaplacení + 10 až 15 týdnů, šedě)
  const t = (S.d.terms || {})[o.id] || {}; const out = [];
  // první úhrada klienta; když přišla až po objednání u LAGO, záloha je z doby před ARMANem → datum nevíme, neukazujeme
  const paid = t.paid_on && !(t.oc_first && t.paid_on > t.oc_first) ? new Date(t.paid_on + "T12:00:00") : null;
  const lim = paid && !o.vyprodej ? [wkN(isoWk(addD(paid, 70))), wkN(isoWk(addD(paid, 105)))] : null;
  if (paid) out.push('<span title="První úhrada klienta">zapl. ' + paid.getDate() + "." + (paid.getMonth() + 1) + ". (" + isoWk(paid).w + ")</span>");
  if (t.oc_from) { const late = lim && t.oc_to > lim[1];
    out.push('<span title="Týdny dodání z ' + (t.oc_count > 1 ? "všech " + t.oc_count + " potvrzenek" : "potvrzenky") + ' LAGO' + (late ? " – POZDĚJI než KT (zaplacení + 15 týdnů)" : "") + '" style="color:#d9730d;font-weight:700">Itálie KT ' + wkRange(t.oc_from, t.oc_to) + (late ? " ⚠" : "") + "</span>"); }
  // naplánovaná montáž (kalendář ARMAN) – přiřazuje se ručně
  const md = [...new Set(((S.d.mont || {})[o.id] || []).map(m => m.day))].sort();
  if (md.length) { const tod = iso(today()), nx = md.find(x => x >= tod) || md[md.length - 1], d = new Date(nx + "T12:00:00"), w = isoWk(d);
    const early = t.oc_to && wkN(w) <= t.oc_to;
    out.push('<span title="Naplánovaná montáž' + (md.length > 1 ? " (všechny termíny: " + md.map(x => +x.slice(8, 10) + "." + +x.slice(5, 7) + ".").join(", ") + ")" : "") + (early ? " – NEJPOZDĚJŠÍ DODÁNÍ LAGO JE AŽ V TÝDNU MONTÁŽE NEBO PO NÍ" : "") + '" style="color:#b3261e;font-weight:700">' + (early ? "⚠ " : "") + (o.no_install ? "D " : "M ") + d.getDate() + "." + (d.getMonth() + 1) + ". (" + w.w + ")" + (md.length > 1 ? " +" + (md.length - 1) : "") + "</span>"); }
  // vždy jen 3 možnosti: montáž / jen doprava / vyzvedne si zákazník – když není naplánováno, viditelně upozornit (AA 22.12.2026)
  const pk = o.pickup && o.pickup_on ? new Date(o.pickup_on + "T12:00:00") : null;
  if (pk) out.push('<span title="Zákazník si vyzvedne sám" style="color:#b3261e;font-weight:700">V ' + pk.getDate() + "." + (pk.getMonth() + 1) + ". (" + isoWk(pk).w + ")</span>");
  else if (o.pickup) out.push('<span title="Zákazník si vyzvedne sám – termín zatím není zadaný" style="color:#b3261e;font-weight:700">V</span>');
  else if (!md.length && o.status !== "hotovo" && !o.reklamace && !o.expo && !o.vyprodej) out.push('<span title="U zakázky není naplánováno ' + (o.pickup ? "vyzvednutí zákazníkem (chybí termín)" : o.no_install ? "doprava (bez montáže)" : "montáž – nebo na kartě zakázky zvolte Jen doprava / Vyzvedne si zákazník") + '" style="display:inline-block;background:#b3261e;color:#fff;font-weight:700;border-radius:4px;padding:0 5px;margin:1px 0">⚠ ' + (o.pickup ? "vyzvednutí bez termínu" : o.no_install ? "doprava nenaplánována" : "montáž nenaplánována") + "</span>");
  if (lim) out.push('<span title="Mezní termín pro nás: zaplacení + 10 až 15 týdnů (kalendářní týdny) – do kdy nejpozději má být montáž">max KT ' + wkRange(lim[0], lim[1]) + "</span>");
  return out.length ? '<div class="s" style="font-size:11px;color:#888;white-space:nowrap;line-height:1.35">' + out.join("<br>") + "</div>" : "";
}
/* ---------- kontrola potvrzenky LAGO proti objednávce (AA 22.12.2026) – upozornění k posouzení, rozhoduje člověk ---------- */
function occTag(o) { const c = (S.d.occ || {})[o.id]; if (!c) return ""; const a = +c.open_chyba || 0, b = +c.open_overit || 0;
  if (c.status === "chyba") return ""; if (!a && !b) return "";
  return '<div style="margin-top:3px"><span style="display:inline-block;background:' + (a ? "#b3261e" : "#d9730d") + ';color:#fff;font-weight:700;font-size:11.5px;border-radius:4px;padding:1px 5px;line-height:1.3" title="Kontrola potvrzenky LAGO proti objednávce – podrobnosti na kartě zakázky">⚠ potvrzenka: ' + [a ? a + "× chyba" : "", b ? b + "× ověřit" : ""].filter(Boolean).join(", ") + "</span></div>"; }
function occKarta(o) {
  const brief = (S.d.occ || {})[o.id];
  if (!brief) return o.reklamace || o.vyprodej || o.status === "hotovo" ? "" : '<div class="card"><h2>Kontrola potvrzenky proti objednávce</h2><div class="empty">Zatím neproběhla – spustí se sama, jakmile k zakázce dorazí potvrzenka nebo proforma LAGO.</div></div>';
  const F = S.d.occFull || (S.d.occFull = {});
  if (F[o.id] === undefined) { F[o.id] = null; rpc("app_oc_check", {p_order: o.id}).then(r => { F[o.id] = r || {err: "nenalezeno"}; render(); }).catch(e => { F[o.id] = {err: e.message || String(e)}; render(); }); }
  const c = F[o.id]; if (!c) return '<div class="card"><h2>Kontrola potvrzenky proti objednávce</h2><div class="empty">Načítám…</div></div>';
  if (c.err) return '<div class="card"><h2>Kontrola potvrzenky proti objednávce</h2><div class="empty">Nepodařilo se načíst: ' + esc(c.err) + "</div></div>";
  const R = c.result || {}, N = R.nalezy || [], M = c.marks || {}, tod = iso(today());
  const openN = N.filter((n, i) => !M[i] && (n.zavaznost === "chyba" || n.zavaznost === "overit"));
  const nCh = openN.filter(n => n.zavaznost === "chyba").length, nOv = openN.length - nCh;
  const head = c.status === "chyba" ? '<span class="tag warn">kontrola se technicky nepovedla – zkusí se znovu</span>'
    : openN.length ? '<span class="tag" style="background:#b3261e;color:#fff">' + [nCh ? nCh + "× chyba" : "", nOv ? nOv + "× ověřit" : ""].filter(Boolean).join(", ") + "</span>"
    : N.some(n => n.zavaznost !== "info") ? '<span class="tag ok">vše vyřešeno</span>' : '<span class="tag ok">✓ potvrzenka sedí s podklady</span>';
  const dl = R.zmeny_do, dlTxt = dl ? (dl >= tod ? '<b style="color:#b3261e">Změny u LAGO jsou možné do ' + cz(dl) + "</b>" : '<span style="color:#777">Termín pro změny u LAGO uplynul ' + cz(dl) + "</span>") : "";
  const SEV = {chyba: ["CHYBA", "#b3261e"], overit: ["OVĚŘIT", "#d9730d"], info: ["info", "#777"]};
  const fileA = (bucket, path, name) => path ? '<a href="#" data-open="' + esc(bucket + "|" + path) + '">' + esc(name) + "</a>" : esc(name);
  const item = (n, i) => { const m = M[i], sv = SEV[n.zavaznost] || SEV.info, act = n.zavaznost !== "info";
    return '<div style="display:flex;align-items:flex-start;gap:12px;padding:12px 0;border-top:1px solid #e6e6e1' + (m ? ";opacity:.55" : "") + '"><div style="flex:0 0 66px"><span style="display:inline-block;background:' + sv[1] + ';color:#fff;font-weight:700;font-size:11.5px;border-radius:4px;padding:2px 6px;white-space:nowrap">' + sv[0] + '</span></div>'
      + '<div style="flex:1;min-width:0"><div style="font-weight:600;white-space:normal;line-height:1.4' + (m ? ";text-decoration:line-through" : "") + '">' + esc(n.co || "") + (n.typ ? ' <span class="s" style="color:#777;font-weight:400">· ' + esc(n.typ) + "</span>" : "") + "</div>"
      + (n.objednavka ? '<div class="s" style="white-space:normal;color:#444;margin-top:2px"><b>Objednávka:</b> ' + esc(n.objednavka) + "</div>" : "")
      + (n.potvrzenka ? '<div class="s" style="white-space:normal;color:#444"><b>Potvrzenka:</b> ' + esc(n.potvrzenka) + "</div>" : "")
      + (n.doporuceni ? '<div class="s" style="white-space:normal;color:#777">→ ' + esc(n.doporuceni) + "</div>" : "")
      + (m ? '<div class="s" style="color:#1a7f37;white-space:normal">' + (m.state === "vyreseno" ? "vyřešeno" : "není chyba") + " – " + esc(m.by || "") + ", " + cz(String(m.at || "").slice(0, 10)) + (m.note ? " · " + esc(m.note) : "") + "</div>" : "")
      + (act ? '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">' + (m ? '<button class="btn sm" data-occm="' + c.id + '" data-i="' + i + '" data-o="' + o.id + '">vrátit</button>'
          : '<button class="btn sm dark" data-occm="' + c.id + '" data-i="' + i + '" data-o="' + o.id + '" data-s="vyreseno" title="Opraveno / dořešeno s LAGO">Vyřešeno</button><button class="btn sm" data-occm="' + c.id + '" data-i="' + i + '" data-o="' + o.id + '" data-s="neni_chyba" title="Je to v pořádku, není to chyba">Není chyba</button>') + "</div>" : "") + "</div></div>"; };
  const pol = R.polozky || [];
  return '<div class="card" id="c-occ"><h2>Kontrola potvrzenky proti objednávce ' + head + "</h2>"
    + '<div class="s" style="white-space:normal;color:#555;margin:-4px 0 8px">Upozornění k posouzení – rozhoduje člověk. Kontrola z ' + cz(String(c.created_at).slice(0, 10)) + ". " + dlTxt
      + (c.weak ? ' <span class="tag warn">slabá kontrola – k zakázce není nahraná objednávka, porovnáno jen s popisem</span>' : "") + "</div>"
    + '<div class="s" style="white-space:normal;color:#555;margin-bottom:8px"><b>Porovnáno:</b> ' + ((c.files || []).map(f => fileA("zakazky", f.path, f.filename)).join(", ") || "popis zakázky") + " <b>×</b> " + (c.docs || []).map(d => fileA("doklady", d.path, (d.kind === "proforma" ? "proforma " : "") + d.number + (d.zarucni ? " (záruční)" : ""))).join(", ") + "</div>"
    + (c.status === "chyba" ? '<div class="empty">' + esc(c.error || "") + "</div>" : "")
    + (R.shrnuti ? '<div style="margin-bottom:8px">' + esc(R.shrnuti) + (R.jistota ? ' <span class="s" style="color:#777">(jistota kontroly: ' + esc(R.jistota) + ")</span>" : "") + "</div>" : "")
    + N.map(item).join("")
    + ((R.co_nezkontrolovano || []).length ? '<div class="s" style="white-space:normal;color:#8a5a00;margin-top:8px"><b>Co nešlo zkontrolovat:</b> ' + R.co_nezkontrolovano.map(esc).join(" · ") + "</div>" : "")
    + (pol.length ? '<details style="margin-top:10px"><summary style="cursor:pointer;font-size:13px;color:#555">Objednané položky a jejich řádky v potvrzence (' + pol.length + ")</summary>"
        + '<div style="overflow:auto;margin-top:6px"><table class="t"><thead><tr><th>#</th><th>Objednáno</th><th>Počet</th><th>Rozměry / provedení</th><th>V potvrzence</th><th>Řádky</th></tr></thead><tbody>'
        + pol.map(p => { const v = String(p.v_potvrzence || ""), bad = /^(ne|část|nelze)/i.test(v) && !/netýká/i.test(v); return "<tr><td>" + esc(p.c == null ? "" : p.c) + '</td><td style="white-space:normal">' + esc(p.co || "") + '<div class="s" style="color:#777;white-space:normal">' + esc(p.zdroj || "") + "</div></td><td>" + esc(p.pocet || "") + '</td><td style="white-space:normal;font-size:12px">' + esc([p.rozmery, p.provedeni].filter(Boolean).join(" · ")) + '</td><td style="' + (bad ? "color:#b3261e;font-weight:700" : "") + '">' + esc(v) + '</td><td style="font-size:12px">' + esc((p.radky_oc || []).join(", ")) + "</td></tr>"; }).join("")
        + "</tbody></table></div>"
        + ((R.navic_v_potvrzence || []).length ? '<div class="s" style="white-space:normal;color:#555;margin-top:6px"><b>V potvrzence navíc:</b> ' + R.navic_v_potvrzence.map(n => esc((n.radek || "") + " " + (n.popis || "") + (n.proc ? " – " + n.proc : ""))).join(" · ") + "</div>" : "") + "</details>" : "")
    + "</div>";
}
function viewZak() {
  const F = [["bezi", "Běžící"], ["problem", "Něco chybí"], ["montaz", "Montáž do 3 týdnů"], ["hotovo", "Hotové"], ["vse", "Vše"]];
  let ls = S.d.orders.filter(hit);
  const tod = iso(today());
  if (S.zf === "bezi") ls = ls.filter(o => o.status !== "hotovo");
  if (S.zf === "hotovo") ls = ls.filter(o => o.status === "hotovo");
  if (S.zf === "problem") ls = ls.filter(o => o.status !== "hotovo" && steps(o).some(s => s.st === "bad"));
  if (S.zf === "montaz") ls = ls.filter(o => ((S.d.mont || {})[o.id] || []).some(m => m.day >= tod && daysTo(m.day) <= 21));
  // výběr měsíce podle data objednávky (AA 2.12.2026)
  const months = [...new Set(S.d.orders.filter(o => o.order_date).map(o => o.order_date.slice(0, 7)))].sort().reverse();
  if (S.zm) ls = ls.filter(o => (o.order_date || "").slice(0, 7) === S.zm);
  let msum = "";
  if (S.zm) {
    const P = S.d.profit ? Object.fromEntries(S.d.profit.map(z => [z.id, z])) : null;
    const pz = P ? ls.map(o => P[o.id]).filter(z => z && z.zisk != null) : [];
    msum = '<div class="card" style="margin-bottom:10px"><b>' + esc(monthLbl(S.zm)) + "</b> · " + ls.length + " zakázek"
      + (P ? " · příjem " + kc(pz.reduce((a, z) => a + (+z.trzba_po || 0), 0)) + " · zisk " + (pz.some(z => z.nakup_prov) ? '<b><i title="Předběžné – část nákupu je z proformy LAGO">' + kc(pz.reduce((a, z) => a + (+z.zisk || 0), 0)) + "</i></b> <i>(předběžně – proforma)</i>" : "<b>" + kc(pz.reduce((a, z) => a + (+z.zisk || 0), 0)) + "</b>") + " (z " + pz.length + " zakázek s úplnými čísly)" : "")
      + '<div class="s" style="font-size:12px;color:#777;margin-top:4px">Měsíc = den první žádosti o fakturu u Martiny (od 11/2026), jinak datum objednávky; „≈“ = odhad podle čísla zakázky.</div></div>';
  }
  const shown = ls.slice(0, 300), keys = ["obj", "oc", "ceny", "sklad", "mont", "fa", "pay"];
  // ekonomika ve sloupcích – jen vedení (AA 22.12.2026); data ze serveru app_profit (RLS: jen vedení)
  const V = ved();
  if (V && !S.d.profit && !profitLoading && (S.zakPf || 0) < 3) { profitLoading = true; S.zakPf = (S.zakPf || 0) + 1; rpc("app_profit").then(pr => { S.d.profit = Array.isArray(pr) ? pr : null; }).catch(() => { S.d.profit = null; }).finally(() => { profitLoading = false; setTimeout(render, S.d.profit ? 0 : 1500); }); }
  const PZ = {}; (S.d.profit || []).forEach(z => { PZ[z.id] = z; });
  const nm2 = v => v == null || v === "" ? null : +v;
  const EH = [["PC6", "Konečná prodejní cena nového nábytku LAGO (po slevě a skontu), Kč bez DPH"], ["PC6+V", "PC6 + prodejní cena nábytku LAGO z výprodeje, Kč bez DPH"], ["NC", "Nákup od LAGO vč. EXPO, € bez DPH"], ["Z", "Celkový zisk = nový nábytek + výprodej + doplňky, Kč"], ["Z%", "Ziskovost"], ["Odměna", "Odměna VGJ / HM"], ["P", "Provize"]].map(([t, h]) => '<th class="num" title="' + h + '">' + t + "</th>").join("");
  // kategorie (AA 22.12.2026): PC6 = nový nábytek LAGO s potvrzenkou; PC6+V = totéž + výprodej; zisk celkem = nábytek + výprodej + doplňky
  const isV = z => z.source === "vyprodej", isN = z => !isV(z) && nm2(z.nakup_eur) != null;
  const zC = z => nm2(z.zisk_celkem) != null ? +z.zisk_celkem : nm2(z.zisk);
  // nákup EXPO (platíme, bez reklamací) patří do NC – měsíc podle data objednávky
  S.d.prlExpo = S.d.prlExpo || {}; S.zakEx = S.zakEx || {};
  [...new Set([tod.slice(0, 4), "2026"])].forEach(y => { if (V && S.d.prlExpo[y] === undefined && (S.zakEx[y] || 0) < 3) { S.d.prlExpo[y] = null; S.zakEx[y] = (S.zakEx[y] || 0) + 1;
    rpc("app_obrat_expo", {p_year: +y}).then(r => { S.d.prlExpo[y] = Array.isArray(r) ? r : undefined; }).catch(() => { S.d.prlExpo[y] = undefined; }).finally(() => setTimeout(render, S.d.prlExpo[y] ? 0 : 1500)); } });
  const EXL = Object.values(S.d.prlExpo).filter(Array.isArray).flat(), EXN = Object.fromEntries(EXL.map(e => [e.number, +e.nakup_eur]));
  // součet měsíce (od 10/2026) stojí nad první zakázkou daného měsíce (AA 22.12.2026); při hledání se neukazuje
  const prevM = m => iso(new Date(+m.slice(0, 4), +m.slice(5, 7) - 2, 1)).slice(0, 7);
  const sumsTo = (from, to) => { if (!V || S.q.trim() || !to) return ""; let out = "";   // i měsíce, ze kterých filtr žádnou zakázku neukazuje
    for (let m = from; m >= to && m >= "2026-10"; m = prevM(m)) out += sumRow(m); return out; };
  // dosavadní součet roku do daného měsíce včetně – stejná čísla jako Výsledky (AA 22.12.2026)
  ensureSov(V);
  const ytd = mon => { const y = +mon.slice(0, 4), m = +mon.slice(5, 7), rows = ((S.d.sov || {}).months || []).filter(r => +r.year === y && +r.month <= m); if (!rows.length) return "";
    // PC6 a ziskovost jen z NOVÉHO nábytku – bez výprodeje a ostatních prodejů (AA 22.12.2026); měsíce z Numbers mají PC6 nového zvlášť
    const t = k => rows.reduce((a, r) => a + (+r[k] || 0), 0), PN = S.d.pcNew || {};
    const pc = rows.reduce((a, r) => a + (PN[r.year + "-" + r.month] != null ? PN[r.year + "-" + r.month] : (+r.pc6_czk || 0)), 0), zn = t("z_czk");
    return '<span title="Od ledna ' + y + " do " + esc(monthLbl(mon)) + ' včetně. PC6 = jen nový nábytek (bez výprodeje). Z = celkový zisk vč. výprodeje a ostatního. Z% = zisk z nového nábytku ' + kc(Math.round(zn)) + ' / PC6.">PC6 <b>' + kc(Math.round(pc)) + "</b> · NC <b>" + Math.round(t("nc_eur")).toLocaleString("cs-CZ") + " €</b> · Z <b>" + kc(Math.round(t("z_sum_czk"))) + "</b> · Z% <b>" + (pc ? String(Math.round(1000 * zn / pc) / 10).replace(".", ",") + " %" : "–") + "</b></span>"
      // průměr za měsíc = součet roku / počet měsíců od ledna do tohoto měsíce včetně (AA 1.1.2027)
      + '<div style="margin-top:2px" title="Průměr za měsíc: součet od ledna ' + y + " do " + esc(monthLbl(mon)) + " vydělený " + m + (m === 1 ? " měsícem" : " měsíci") + '. Z% je stejné jako u součtu.">průměr za měsíc: PC6 <b>' + kc(Math.round(pc / m)) + "</b> · NC <b>" + Math.round(t("nc_eur") / m).toLocaleString("cs-CZ") + " €</b> · Z <b>" + kc(Math.round(t("z_sum_czk") / m)) + "</b> · Z% <b>" + (pc ? String(Math.round(1000 * zn / pc) / 10).replace(".", ",") + " %" : "–") + "</b></div>"; };
  const sumRow = mon => { const zz = (S.d.profit || []).filter(z => String(z.date || "").slice(0, 7) === mon);   // všechny zakázky měsíce, nezávisle na filtru; měsíc jako ve Výsledcích (první žádost o fakturu)
    const sum = (a, f) => a.reduce((x, z) => x + (+f(z) || 0), 0);
    const pc6 = sum(zz.filter(isN), z => z.trzba_po), pcv = pc6 + sum(zz.filter(isV), z => z.trzba_po);
    const zis = sum(zz.filter(z => isN(z) || isV(z) || nm2(z.zisk_doplnky) != null), zC), dop = sum(zz, z => z.zisk_doplnky), zv = sum(zz.filter(isV), z => z.zisk);
    const nc = sum(zz, z => z.nakup_eur) + EXL.filter(e => String(e.date || "").slice(0, 7) === mon).reduce((a, e) => a + (+e.nakup_eur || 0), 0);
    const c = (v, t) => '<td class="num" style="white-space:nowrap"' + (t ? ' title="' + esc(t) + '"' : "") + "><b>" + v + "</b></td>";
    return '<tr class="mstart" style="background:#f1f1ee" title="Měsíc se počítá jako ve Výsledcích – podle první žádosti o fakturu"><td colspan="3" style="white-space:nowrap"><b>' + esc((m => m.charAt(0).toUpperCase() + m.slice(1))(monthLbl(mon).split(" ")[0])) + '</b><span style="font-size:12px;color:#444;margin-left:10px">' + ytd(mon) + "</span></td>"
      + c(kc(pc6)) + c(kc(pcv)) + c(Math.round(nc).toLocaleString("cs-CZ") + " €") + c(kc(zis), "nový nábytek " + kc(zis - zv - dop) + " + výprodej " + kc(zv) + " + doplňky " + kc(dop))
      + c(pcv ? String(Math.round(1000 * zis / pcv) / 10).replace(".", ",") + " %" : "–", "celkový zisk / PC6+V") + c(kc(sum(zz, z => z.odmena))) + c(kc(sum(zz, z => z.provize))) + "<td></td><td></td></tr>"
      + '<tr style="background:#f1f1ee;border-bottom:1px solid #8a8a85" title="Zisk z prodeje doplňků (spotřebiče, matrace apod.) – zadává vedení na kartě zakázky; je součástí zisku Z"><td colspan="6" style="font-size:12px;color:#555;padding-top:2px;padding-bottom:4px">z toho zisk z doplňků (spotřebiče, matrace apod.)</td><td class="num" style="white-space:nowrap;font-size:12px;padding-top:2px;padding-bottom:4px">' + kc(dop) + '</td><td colspan="5"></td></tr>'; };
  // odškrtnutí vyplacené odměny / provize přímo v Zakázkách (AA 22.12.2026) – stejná data jako stránka Odměny
  const tick = (o, kind, kdo) => { const base = S.d.pbase[kind === "odmena" ? kdo : "provize"], on = S.d.pouts[o.id + "|" + kind];
    if (!on && base && o.number <= base) return ' <span title="vyplaceno (vše do zakázky ' + esc(base) + ')" style="color:#1a7f37;font-weight:700">✓</span>';
    return ' <button class="btn sm" style="padding:0 6px;min-width:0;' + (on ? "color:#1a7f37;font-weight:700" : "color:#999") + '" data-zpout="' + o.id + '" data-k="' + kind + '" data-on="' + (on ? 0 : 1) + '" title="' + (on ? "vyplaceno " + cz(on) + " – kliknutím vrátit" : "označit jako vyplaceno") + '">' + (on ? "✓" : "☐") + "</button>"; };
  const dcell = o => { const d = S.d.ddone[o.id]; if (!d) return '<td></td>'; const b = +d.bal || 0;
    return '<td class="num" style="white-space:nowrap;font-weight:700;color:' + (b < 0 ? "#b3261e" : b > 0 ? "#1a7f37" : "#777") + '" title="Bilance dodání (příjmy − náklady), dokončeno ' + cz(d.on) + '">' + kc(b) + "</td>"; };
  const ecell = o => { const z = PZ[o.id], td = (v, t) => '<td class="num" style="white-space:nowrap"' + (t ? ' title="' + esc(t) + '"' : "") + ">" + (v == null ? '<span style="color:#aaa">–</span>' : v) + "</td>";
    if (!z) return td(null) + td(null) + td(EXN[o.number] != null ? Math.round(EXN[o.number]).toLocaleString("cs-CZ") + " €" : null, "nákup EXPO") + td(null) + td(null) + td(null) + td(null);
    const it = z.nakup_prov ? x => "<i>" + x + "</i>" : x => x, t = nm2(z.trzba_po), v = isV(z), nw = isN(z), dop = nm2(z.zisk_doplnky), zc = zC(z);
    return td(t == null || v ? null : nw ? kc(t) : '<span style="color:#999">' + kc(t) + "</span>", nw ? "" : v ? "" : "do PC6 se nepočítá (návrh interiéru nebo zatím bez potvrzenky LAGO)")
      + td(t == null || !v ? null : kc(t), v ? "výprodej" : "")
      + td(nm2(z.nakup_eur) == null ? null : Math.round(z.nakup_eur).toLocaleString("cs-CZ") + " €", z.nakup_prov ? "předběžně – z proformy" : "")
      + td(zc == null ? null : it("<b>" + kc(zc) + "</b>") + (dop ? '<div class="s" style="font-size:11px;color:#777;font-weight:400">doplňky ' + kc(dop) + "</div>" : ""), dop ? "nábytek " + kc(z.zisk || 0) + " + doplňky " + kc(dop) : z.nakup_prov ? "předběžně – z proformy" : "") + td(nm2(z.pct) == null ? null : z.pct + " %", "ziskovost nábytku")
      + td(nm2(z.odmena) ? kc(z.odmena) + (z.odmena_kdo ? " " + esc(z.odmena_kdo) : "") + tick(o, "odmena", z.odmena_kdo) : null) + td(nm2(z.provize) ? kc(z.provize) + (z.provize_kdo ? " " + esc(z.provize_kdo) : "") + tick(o, "provize", z.provize_kdo) : null); };
  const head = ["Objednávka", "Potvrzenka", "Ceny", "Sklad", "Montáž", "Faktura", "Úhrada"];
  return '<div class="filters">' + F.map(([k, n]) => '<button class="chipf' + (S.zf === k ? " on" : "") + '" data-zf="' + k + '">' + n + "</button>").join("")
    + '<select id="zm" class="btn" aria-label="Měsíc"><option value="">všechny měsíce</option>' + months.map(m => '<option value="' + m + '"' + (S.zm === m ? " selected" : "") + ">" + esc(monthLbl(m)) + "</option>").join("") + "</select>"
    + '<span style="margin-left:auto"></span><button class="btn" data-go="v:new">Nová zakázka</button></div>' + msum
    + '<div class="card" style="padding:0;overflow:auto"><table class="t"><thead><tr><th>Zakázka</th><th>Klient</th><th>Co</th>' + (V ? EH : "") + '<th class="num" title="Bilance dodání: příjmy za dopravu, montáž a vícepráce minus náklady na dodání. Ukáže se, až je na kartě zakázky „Dodání dokončeno“.">Dodání</th><th title="' + head.join(" · ") + '">Průběh</th></tr></thead><tbody>'
    + (shown.map((o, i) => { const st = steps(o), by = Object.fromEntries(st.map(s => [s.k, s])), nm = ((S.d.mont || {})[o.id] || []).map(m => m.day).filter(x => x >= tod).sort()[0];
        const bad = st.filter(s => s.st === "bad");
        // barvy řádků (AA 22.12.2026): běžné lehce zelené, EXPO lehce modré, reklamace lehce žluté, výprodej lehce šedý, speciální případy lehce červené
        const isExpo = !!o.expo;   // příznak v DB (08122 = prodej, ne EXPO)
        const rowBg = ' style="background:' + (o.reklamace || o.highlight === "zluta" ? "#fff6c8" : o.vyprodej ? "#e6e6e2" : o.highlight === "oranzova" || o.status === "problém" ? "#fde4e4" : isExpo ? "#c9dcf5" : "#e6f4e4") + '"';
        // tenká linka mezi měsíci (AA 22.12.2026) – měsíc podle data objednávky
        // řazeno podle čísla zakázky: linka, když začne starší měsíc (výjimky s jiným datem linku nedělají)
        const om = (o.order_date || "").slice(0, 7);
        let sums = "";
        if (i === 0) { viewZak.minM = om; sums = sumsTo(S.zm || (om > tod.slice(0, 7) ? om : tod.slice(0, 7)), om); }
        else if (om && viewZak.minM && om < viewZak.minM) sums = sumsTo(prevM(viewZak.minM), om);
        const ms = !sums && i > 0 && om && viewZak.minM && om < viewZak.minM ? " mstart" : "";
        if (om && (!viewZak.minM || om < viewZak.minM)) viewZak.minM = om;
        const zm0 = V && PZ[o.id] ? String(PZ[o.id].date || "").slice(0, 7) : "", jinde = zm0 && om && zm0 !== om && (zm0 >= "2026-10" || om >= "2026-10")
          ? '<div class="s" style="font-size:11px;color:#777;white-space:nowrap" title="V součtu a ve Výsledcích je v měsíci první žádosti o fakturu">počítá se: ' + esc(monthLbl(zm0)) + "</div>" : "";
        return sums + '<tr class="click' + ms + '" data-go="kz:' + o.id + '"' + rowBg + '><td><b>' + esc(o.number) + "</b>" + (o.order_date ? '<div class="s" style="font-size:12px;color:#777;white-space:nowrap">' + esc(odLbl(o)) + "</div>" : "") + jinde + termLine(o) + "</td><td style=\"max-width:150px;white-space:normal;overflow-wrap:anywhere\" title=\"" + esc(o.client_label || "") + "\">" + esc(clientDisp(o)) + (o.arch ? '<div class="s" style="font-size:12px;color:#777">' + esc(o.arch) + "</div>" : "")
          + occTag(o)
          + (o.next_step ? '<div style="margin-top:3px;display:flex;gap:4px;align-items:flex-start"><span style="background:#ffd24a;color:#111;font-weight:700;font-size:11.5px;border-radius:4px;padding:1px 5px;line-height:1.3" title="Další krok u zakázky">➜ ' + esc(o.next_step) + '</span><button class="btn sm" style="padding:0 5px;min-width:0;height:18px;line-height:16px;font-size:11px" data-nstep="' + o.id + '" data-on="0" title="Hotovo – odškrtnout krok">✓</button></div>' : "") + '</td><td style="font-size:13px;color:#444;max-width:260px">' + esc(o.spec || "") + "</td>" + (V ? ecell(o) : "") + dcell(o)
          + '<td><div class="steps">' + keys.map((k, i) => '<span class="dot ' + ((by[k] || {}).st || "na") + '" title="' + esc(head[i] + ": " + ((by[k] || {}).v || "–")) + '"></span>').join("") + "</div></td></tr>"; }).join("")
      || '<tr><td colspan="12" class="empty">Nic nenalezeno.</td></tr>')
    + "</tbody></table></div>" + (ls.length > shown.length ? '<p class="more">Zobrazeno ' + shown.length + " z " + ls.length + " – upřesněte hledání.</p>" : "")
    + '<p class="more">Průběh: ' + head.map((h, i) => (i + 1) + " " + h).join(" · ") + ' – <span class="dot ok" style="display:inline-block"></span> hotovo <span class="dot warn" style="display:inline-block"></span> čeká <span class="dot bad" style="display:inline-block"></span> chybí / problém</p>';
}

/* ---------- Karta zakázky ---------- */
/* ---------- ekonomika zakázky – jen vedení (data vrací DB jen roli vedeni; AA 4.12.2026) ---------- */
let profitLoading = false;
function ekoKarta(o) {
  if (S.d.profit === undefined) {
    if (!profitLoading) { profitLoading = true; rpc("app_profit").then(pr => { S.d.profit = Array.isArray(pr) ? pr : null; }).catch(() => { S.d.profit = null; }).finally(() => { profitLoading = false; render(); }); }
    return '<div class="card"><h2>Ekonomika zakázky</h2><div class="empty">Načítám…</div></div>';
  }
  const z = (S.d.profit || []).find(x => x.id === o.id);
  if (!z) return '<div class="card"><h2>Ekonomika zakázky</h2><div class="empty">Zatím bez údajů (chybí tržba i nákup).</div></div>';
  const n = v => v === null || v === undefined || v === "" ? null : +v;
  const K = v => n(v) === null ? "–" : kc(n(v));
  const vyp = z.source === "vyprodej";
  const rows = [
    ["Prodejní cena (bez DPH)", K(z.trzba) + (n(z.sleva) || n(z.skonto) ? " · po slevě a skontu " + K(z.trzba_po) : "")],
    n(z.sleva) ? ["Sleva", K(z.sleva)] : null,
    n(z.skonto) ? ["Skonto", K(z.skonto)] : null,
    ["Nákupní cena", vyp ? "nákupní cena kusu ze showhouse (výprodej)" : n(z.nakup_czk) !== null ? K(z.nakup_czk) + (n(z.nakup_eur) ? " (" + n(z.nakup_eur).toLocaleString("cs-CZ", {maximumFractionDigits: 2}) + " EUR × " + z.kurz + ")" : "") + (z.nakup_src ? " · " + ({potvrzenka: "z potvrzenky LAGO", portal: "z portálu LAGO", prehled: "z přehledu Numbers", rucne: "ručně"}[z.nakup_src] || z.nakup_src) : "") : "–"],
    ["Odměna" + (z.odmena_kdo ? " " + z.odmena_kdo : ""), n(z.odmena) !== null ? K(z.odmena) : (z.odmena_kdo ? "0 Kč" : "–")],
    ["Provize ext. architekta" + (z.provize_kdo ? " (" + z.provize_kdo + ")" : ""), n(z.provize) !== null ? K(z.provize) : "–"],
    ["Zisk ze zboží", '<b>' + K(z.zisk) + "</b>" + (z.pct !== null && z.pct !== undefined ? " · ziskovost <b>" + String(z.pct).replace(".", ",") + " %</b>" : "") + (z.jen_zisk ? " (zisk převzatý z přehledu)" : "")],
    (() => { const dm = (S.d.dm || {})[o.id];   // živě z faktur a nákladů (app_order_dm), jinak z přehledu
      if (dm && (+dm.rev || +dm.cost || +dm.costn)) { const c = +dm.cost + +dm.costn;
        return ["Doprava a montáž", "příjem " + kc(+dm.rev) + " · náklady " + kc(c) + (+dm.costn ? " (část návrh)" : "") + " · výsledek " + kc(+dm.rev - c)]; }
      return (n(z.dm_trzba) !== null || n(z.dm_naklad) !== null) ? ["Doprava a montáž", "příjem " + K(z.dm_trzba) + " · náklady " + K(z.dm_naklad) + (n(z.zisk_dm) !== null ? " · výsledek " + K(z.zisk_dm) : "")]
        : ["Doprava a montáž", "zatím bez příjmu i nákladů"]; })(),
    vyp && n(z.balne) ? ["Demontáž a zabalení", K(z.balne) + " (započteno v zisku)"] : null,
    n(z.ostatni) ? ["Ostatní náklady", K(z.ostatni)] : null,
    (z.chybi || []).length ? ["Chybí", z.chybi.join(", ")] : null].filter(Boolean);
  return '<div class="card"><h2>Ekonomika zakázky <span class="tag mut" title="Vidí jen vedení">jen vedení</span></h2><dl class="kv">'
    + rows.map(([k, v]) => "<dt>" + esc(k) + "</dt><dd>" + (/<b>/.test(v) ? v : esc(v)) + "</dd>").join("")
    + '<dt>Zisk z doplňků <span class="s" style="font-weight:400;color:#777">(spotřebiče, matrace apod.)</span></dt><dd style="display:flex;gap:6px;align-items:center;flex-wrap:wrap"><input id="dopl-' + esc(o.id) + '" inputmode="decimal" value="' + (n(z.zisk_doplnky) === null ? "" : String(n(z.zisk_doplnky))) + '" placeholder="Kč (spotřebiče, doplňky)" style="width:12em;min-height:30px;padding:4px 8px"><button class="btn sm" data-dopl="' + esc(o.id) + '">Uložit</button></dd>'
    + "<dt>Zisk celkem</dt><dd><b>" + K(n(z.zisk_celkem) !== null ? z.zisk_celkem : z.zisk) + "</b> (zboží + doplňky)</dd></dl></div>";
}
// ruční zadání platby klienta (AA 22.12.2026) – jen vedení; platby z „ZAPLACENO“ od Martiny zůstávají, ručně zadané jdou smazat
function platbyKarta(o) {
  S.d.oinv = S.d.oinv || {};
  const X = S.d.oinv[o.id];
  if (X === undefined) { S.d.oinv[o.id] = null;
    Promise.all([rpc("app_order_invoices", {p_order: o.id}), sb.from("client_orders").select("payment_note").eq("id", o.id).single()])
      .then(([inv, pn]) => { S.d.oinv[o.id] = {inv: inv || [], paid: ((pn && pn.data) || {}).payment_note === "zaplaceno"}; })
      .catch(e => { S.d.oinv[o.id] = {err: e.message || String(e), inv: []}; }).finally(render); }
  if (!X) return '<div class="card"><h2>Platby klienta</h2><div class="empty">Načítám…</div></div>';
  const st = {uhrazeno: ["ok", "uhrazeno"], castecne: ["warn", "částečně"], neuhrazeno: ["bad", "neuhrazeno"], storno: ["mut", "storno"]};
  const rows = X.inv.map(i => { const [c, t] = st[i.status] || ["mut", i.status || ""];
    return '<div class="item"><div class="t"><span class="tag ' + c + '">' + esc(t) + "</span>" + (i.kind === "zalohova" ? "ZF " : "FA ") + esc(i.number) + " · " + kc(i.total_czk) + (i.due_on ? ' <span class="s">splatnost ' + cz(i.due_on) + "</span>" : "") + "</div>"
      + '<div class="s">' + (i.payments.length ? i.payments.map(p => (p.amount_czk == null ? "celá částka" : kc(p.amount_czk)) + " " + cz(p.paid_on) + (p.manual ? ' (ručně) <button class="btn sm" data-paydel="' + esc(p.id) + '" data-o="' + esc(o.id) + '" style="padding:0 6px;min-height:22px">×</button>' : " (z e-mailu)")).join(" · ") : "zatím bez platby") + "</div>"
      + (i.status !== "uhrazeno" && i.status !== "storno" ? '<div class="a" style="display:flex;gap:6px;flex-wrap:wrap;margin-top:4px"><input type="date" id="pd-' + esc(i.id) + '" value="' + iso(today()) + '" style="min-height:30px"><input id="pa-' + esc(i.id) + '" inputmode="decimal" placeholder="' + esc(String(Math.round((+i.total_czk || 0) - (+i.paid_czk || 0)))) + ' Kč" style="width:9em;min-height:30px;padding:4px 8px"><button class="btn sm dark" data-payadd="' + esc(i.id) + '" data-o="' + esc(o.id) + '">Zaplaceno</button></div>' : "") + "</div>"; }).join("");
  return '<div class="card"><h2>Platby klienta <span class="tag mut" title="Vidí jen vedení">jen vedení</span></h2>' + (X.err ? '<div class="empty">Nepodařilo se načíst: ' + esc(X.err) + "</div>" : "")
    + (rows || '<div class="empty">K zakázce není v ARMANu vystavená faktura.</div>')
    + '<div class="more" style="margin-top:8px">Prázdná částka = zaplaceno vše, co zbývá. ' + (X.paid ? '<b>Zakázka je ručně označená jako zaplacená.</b> <button class="btn sm" data-paidall="' + esc(o.id) + '" data-on="0">Zrušit</button>' : '<button class="btn sm" data-paidall="' + esc(o.id) + '" data-on="1">Označit celou zakázku jako zaplacenou</button>') + "</div></div>";
}
function viewKarta(id) {
  // odkaz může nést i číslo zakázky (Prodeje, Kontrola realizací, Co jsme prodali) – převést na id (AA 11.12.2026)
  if (!ORD(id) && /^\d{5}/.test(id || "")) { const x = (S.d.orders || []).find(z => z.number === id); if (x) { id = x.id; S.kz = id; } }
  const o = ORD(id); if (!o) return '<div class="card">Zakázka nenalezena.</div>';
  const st = steps(o), d = S.d;
  const mt = ((d.mont || {})[id] || []).slice().sort((a, b) => a.day < b.day ? -1 : 1), sup = (d.sup || {})[id] || [], fl = (d.files || {})[id] || [];
  const fileLink = (bucket, f, label) => '<a href="#" data-open="' + esc(bucket + "|" + f.path) + '">' + esc(label || f.name || f.number || "PDF") + "</a>";
  return '<div class="card"><div class="kz-head"><div><h2>' + esc(o.number) + " · " + esc(clientDisp(o)) + (o.reklamace ? ' <span class="tag warn">reklamace</span>' : "") + '</h2><div class="sub">' + esc(o.spec || "") + (o.arch ? " · architekt " + esc(o.arch) : "") + "</div></div>"
    + '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:8px;padding:8px 10px;border-radius:8px;background:' + (o.next_step ? "#ffe9a8" : "#f4f4f1") + '"><b style="white-space:nowrap">➜ Další krok:</b><input id="nstep-' + id + '" value="' + esc(o.next_step || "") + '" placeholder="co je potřeba udělat (např. vyzvat zákazníka k vyzvednutí)" maxlength="140" style="flex:1;min-width:220px;height:32px;padding:0 8px;border:1px solid #d8d8d3;border-radius:6px;font:inherit">'
      + '<button class="btn" data-nstep="' + id + '" data-on="1">Uložit</button>' + (o.next_step ? '<button class="btn dark" data-nstep="' + id + '" data-on="0">✓ Hotovo</button>' : "") + "</div>"
    + '<div style="display:flex;gap:6px;flex-wrap:wrap">' + (o.status === "hotovo" ? '<button class="btn" data-done="' + id + '" data-on="0">Vrátit mezi běžící</button>' : '<button class="btn dark" data-done="' + id + '" data-on="1">✓ Dokončeno – do hotových</button>') + '<select class="btn" data-dmode="' + id + '" title="Způsob dodání – vždy jen jedna možnost" aria-label="Způsob dodání">' + [["montaz", "Dodání: montáž"], ["doprava", "Dodání: jen doprava"], ["pickup", "Dodání: vyzvedne zákazník"]].map(([k, n]) => '<option value="' + k + '"' + ((o.pickup ? "pickup" : o.no_install ? "doprava" : "montaz") === k ? " selected" : "") + ">" + n + "</option>").join("") + "</select>" + (o.pickup ? '<button class="btn" data-pickup="' + id + '" data-on="1">Termín vyzvednutí' + (o.pickup_on ? ": " + cz(o.pickup_on) : "") + "</button>" : "") + '<button class="btn" data-go="v:costs:' + id + '">Dodání: náklady + příjmy</button><button class="btn" data-go="v:proto:' + id + '">Předávací protokol</button><button class="btn" data-go="v:zakold:' + id + '">Upravit zakázku</button><button class="btn" data-delord="' + id + '" style="color:#b3261e">Smazat zakázku</button></div></div>'
    + '<div class="flow">' + st.map(s => '<div class="st ' + s.st + '"' + (s.t ? ' title="' + esc(s.t) + '"' : "") + '><div class="n">' + esc(s.n) + '</div><div class="v">' + esc(s.v) + "</div>"
      + (s.k === "mont" && !mt.length && o.status !== "hotovo" ? (o.pickup ? (o.pickup_on ? "" : '<button class="btn dark sm" style="margin-top:4px" data-pickup="' + id + '" data-on="1" title="Zadat termín vyzvednutí">＋ termín</button>') : '<button class="btn dark sm" style="margin-top:4px" data-go="v:mont:' + esc(o.id) + '" title="Přidat termín do kalendáře">＋ termín' + (o.no_install ? " dopravy" : "") + "</button>") : "")
      + (s.files && s.files.length ? '<div class="d files">' + s.files.map(f => fileLink(s.k === "fa" || f.bucket === "doklady" ? "doklady" : "zakazky", f, s.k === "fa" ? ((f.kind === "zalohova" ? "ZF " : "FA ") + f.number) : f.name)).join("") + "</div>" : "") + "</div>").join("") + "</div></div>"
    + (ved() && !o.reklamace ? ekoKarta(o) : "")   // u reklamací ekonomika nemá smysl (AA 18.12.2026)
    + (ved() ? platbyKarta(o) : "")
    + '<div class="grid"><div class="card"><h2>Údaje</h2><dl class="kv">'
    + [["Objednáno", o.order_date ? odLbl(o) + (o.order_date_src === "odhad" ? " (odhad podle čísla zakázky)" : "") : null], ["Kontakt", o.client_contact], ["Poznámka", o.notes], ["Nakládka", o.loading_weeks], ["Balení", o.packages_note], ["Potvrzenky LAGO", null], ["Období", o.sheet_period]]
      .filter(([, v]) => v).map(([k, v]) => "<dt>" + esc(k) + "</dt><dd>" + (k === "Kontakt" ? linkify(v) : esc(v)) + "</dd>").join("")
      // potvrzenky jde ručně přidat i odebrat (AA 18.12.2026)
      + '<dt>Potvrzenky / proformy LAGO</dt><dd class="files">' + (o.lago_oc_refs || []).map(r => { const m = ocM(o, r);
          return '<span style="white-space:nowrap">' + (m ? fileLink("doklady", {path: m.path}, (m.kind === "proforma" ? "proforma " : "OC ") + (m.number || r)) : '<span title="PDF potvrzenky v ARMANu chybí" style="color:#999">' + esc(((o.oc_years || {})[String(r).replace(/^0+/, "")] ? o.oc_years[String(r).replace(/^0+/, "")] + "-SO-" : "") + r) + "</span>")
            + ' <button class="btn sm" data-ocdel="' + esc(o.id) + '" data-oc="' + esc(r) + '" title="Odebrat potvrzenku ze zakázky" style="padding:0 6px;min-height:22px">×</button></span>'; }).join(" ")
      + '<div style="display:flex;gap:6px;margin-top:6px"><input id="oc-add-in" placeholder="celé číslo, např. ' + new Date().getFullYear() + '-SO-31894" title="Zadávejte celé číslo potvrzenky i s rokem – čísla se po letech opakují" style="width:17em;min-height:30px;padding:4px 8px"><button class="btn sm" data-ocadd="' + esc(o.id) + '">Přidat</button></div></dd></dl></div>'
    + occKarta(o)
    + '<div class="card"><h2>' + (o.no_install ? "Doprava v kalendáři" : "Montáže v kalendáři") + ' <span class="cnt">' + mt.length + "</span></h2>" + (mt.map(m => '<div class="item"><div class="t">' + esc(dayLbl(m.day)) + '</div><div class="s">' + esc(m.text || "") + "</div></div>").join("") || '<div class="empty">Zatím žádná.</div>') + '<div style="margin-top:8px"><button class="btn dark sm" data-go="v:mont:' + esc(o.id) + '">' + (o.no_install ? (mt.length ? "Změnit termín dopravy" : "Naplánovat dopravu") : (mt.length ? "Změnit termín montáže" : "Naplánovat montáž")) + "</button></div></div>"
    + '<div class="card"><h2>Dodávky do skladu <span class="cnt">' + sup.length + "</span></h2>" + (sup.map(s => '<div class="item"><div class="t"><span class="tag ' + (s.delivered ? "ok" : "bad") + '">' + (s.delivered ? "dodáno" : "chybí") + "</span>" + esc(supLbl(s)) + '</div><div class="s">' + esc((s.note || "") + (s.delivered_on ? " · " + cz(s.delivered_on) : "")) + "</div>"
      + (s.source === "zbytek" && !s.delivered ? '<div class="a"><button class="btn sm" data-zbok="' + esc(s.id) + '">Dorazilo</button></div>' : "") + "</div>").join("") || '<div class="empty">Bez dodávek.</div>')
    + '<div style="margin-top:8px"><button class="btn sm" data-zbadd="' + esc(o.id) + '">Část nenaložena (zbytek)</button></div>'
      + (sup.length && sup.every(s => s.delivered) ? '<div class="more" style="color:var(--ok);font-weight:600">✓ vše na skladě</div>' : "") + "</div>"
    + '<div class="card"><h2>Soubory <span class="cnt">' + fl.length + '</span></h2><div class="files">' + (fl.map(f => fileLink("zakazky", f, (f.kind === "objednavka" ? "objednávka: " : f.kind === "montaz" ? "montážní podklady: " : "") + f.name)
        + (f.id ? ' <button class="btn sm" data-fdel="' + esc(f.id) + '" title="Smazat soubor ze zakázky" style="padding:0 6px;min-height:22px">×</button>' : "")).join("<br>") || '<span class="empty">Žádné.</span>') + "</div>"
      // ruční nahrání objednávky / podkladů (AA 21.12.2026)
      + '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px"><button class="btn dark sm" data-fup="' + esc(o.id) + '" data-kind="objednavka">Nahrát objednávku (PDF)</button><button class="btn sm" data-fup="' + esc(o.id) + '" data-kind="montaz">Nahrát montážní podklady</button></div></div>'
    + (typeof zavKarta === "function" ? zavKarta(o) : "") + "</div>";
}

/* ---------- Potvrzenky LAGO k zaplacení (AA 1.12.2026) ---------- */
const STD = {"Controllato e confermato": "potvrzeno", "Confermato nel piano di carico": "v plánu nakládky", "Confermato nel piano di spedibilita": "v plánu expedice",
  "Esploso ed impegnato il magazzino, in attesa di essere pianificato per il montaggio finale": "ve výrobě", "Controllato in attesa di conferma": "čeká na potvrzení LAGO"};
const eur = v => v == null || v === "" ? "?" : (+v).toLocaleString("cs-CZ", {minimumFractionDigits: 2, maximumFractionDigits: 2}) + " EUR";
// termín expedice z potvrzenky LAGO: „Week NR. 6/2027 - 7/2027“ → „expedice týden 6–7/2027“; po termínu červeně (AA 22.12.2026)
function expTerm(dl) {
  const m = [...String(dl || "").matchAll(/(\d{1,2})\s*\/\s*(20\d\d)/g)]; if (!m.length) return "";
  const a = m[0], b = m[m.length - 1], lbl = a[2] === b[2] ? (a[1] === b[1] ? a[1] : a[1] + "–" + b[1]) + "/" + b[2] : a[1] + "/" + a[2] + "–" + b[1] + "/" + b[2];
  const jan4 = new Date(+b[2], 0, 4), end = new Date(jan4); end.setDate(jan4.getDate() - ((jan4.getDay() + 6) % 7) + (+b[1] - 1) * 7 + 6);   // neděle posledního týdne
  const late = end < today();
  return '<div style="font-size:12px;white-space:nowrap;' + (late ? "color:#b3261e;font-weight:700" : "color:#555") + '"' + (late ? ' title="Termín expedice podle potvrzenky už uplynul"' : "") + ">expedice týden " + lbl + (late ? " – po termínu" : "") + "</div>";
}
function viewPla() {
  const byNew = (a, b) => (b.acquired_on || "") < (a.acquired_on || "") ? -1 : (b.acquired_on || "") > (a.acquired_on || "") ? 1 : (+b.oc || 0) - (+a.oc || 0);   // nahoře nejnovější (AA 11.12.2026)
  // řazení (AA 22.12.2026): nahoře potvrzenky s nejpozdější expedicí, dole ty, které jsou k vyzvednutí nejdřív;
  // zakázka drží pohromadě a řadí se podle své nejpozdější potvrzenky; bez termínu úplně nahoře
  const dkey = r => { const m = [...String(r.delivery || "").matchAll(/(\d{1,2})\s*\/\s*(20\d\d)/g)]; if (!m.length) return 999999; const b = m[m.length - 1]; return +b[2] * 100 + +b[1]; };
  const byExp = rows => { const g = {}; rows.forEach(r => { const k = r.order_id || "oc:" + r.oc; g[k] = Math.max(g[k] || 0, dkey(r)); });
    return rows.sort((a, b) => { const ka = a.order_id || "oc:" + a.oc, kb = b.order_id || "oc:" + b.oc; return g[kb] - g[ka] || (ka < kb ? -1 : ka > kb ? 1 : 0) || dkey(b) - dkey(a) || (+b.oc || 0) - (+a.oc || 0); }); };
  const all = S.d.topay || [], open = byExp(all.filter(r => !r.paid_on && r.status !== "Processed")), wait = all.filter(r => !r.paid_on && r.status === "Processed").sort(byNew),
        paid = all.filter(r => r.paid_on).sort((a, b) => a.paid_on < b.paid_on ? 1 : -1);
  const sum = open.reduce((a, r) => a + (+r.eur || 0), 0), unk = open.filter(r => r.eur == null).length;
  const fx = S.d.fx, rate = fx ? +fx.czk : 25, rateLbl = fx ? "kurz ČNB " + String(rate).replace(".", ",") + " Kč/EUR k " + cz(fx.day) : "25 Kč/EUR (kurz ČNB zatím nenačten)";
  S.sel = S.sel || new Set(); [...S.sel].forEach(x => { if (!open.some(r => r.oc === x)) S.sel.delete(x); });
  const selRows = open.filter(r => S.sel.has(r.oc)), selSum = selRows.reduce((a, r) => a + (+r.eur || 0), 0);
  // první sloupec = zakázka (jedno číslo), pod ní řádek za každou potvrzenku (AA 22.12.2026)
  const row = (r, p, g, first) => '<tr' + (first ? ' class="mstart"' : "") + (p ? ' style="color:#999"' : "") + ">"
    + (first ? '<td rowspan="' + g.length + '" style="vertical-align:top;border-right:1px solid #e4e4e0;background:#fafaf8">' + (r.order_id ? '<a href="#kz:' + r.order_id + '"><b>' + esc(r.number) + "</b></a><div style=\"font-size:13px\">" + esc(r.client || "") + "</div>" : '<span style="color:#999">bez zakázky</span>')
        + (g.length > 1 ? '<div class="s" style="font-size:12px;color:#777;margin-top:4px;white-space:nowrap">' + g.length + " potvrzenky · " + eur(g.reduce((a, x) => a + (+x.eur || 0), 0)) + "</div>" : "") + "</td>" : "")
    + (p ? "<td></td>" : '<td><input type="checkbox" data-sel="' + esc(r.oc) + '"' + (S.sel.has(r.oc) ? " checked" : "") + ' aria-label="Vybrat ' + esc(r.oc) + '"></td>') + '<td' + (p ? ' style="text-decoration:line-through"' : "") + '>' + (r.doc_path ? '<a href="#" data-open="' + esc("doklady|" + r.doc_path) + '" title="Otevřít potvrzenku (PDF)"><b>' + esc(r.oc) + "</b></a>" : "<b>" + esc(r.oc) + '</b> <span style="font-size:11px;color:#999" title="PDF potvrzenky v ARMANu není">bez PDF</span>') + "</td>"   // PDF je uložené jednou v dokladech, odsud jen odkaz (AA 22.12.2026)
    + '<td style="font-size:12px;color:#777">' + esc(r.reference || "") + "</td><td>" + esc(STD[r.status_desc] || (/z e-mailu/.test(r.status_desc || "") ? "potvrzeno" : r.status_desc) || "") + (p ? "" : expTerm(r.delivery)) + "</td><td>" + cz(r.acquired_on) + '</td><td class="num" style="white-space:nowrap' + (p ? ';text-decoration:line-through' : "") + '">' + eur(r.eur)
    + '</td><td style="width:64px">' + (r.eur == null && !p ? '<span class="tag warn" title="U potvrzenky chybí částka">ověřit</span>' : "") + "</td><td>"
    + (p ? '<span class="tag ok">zaplaceno ' + cz(r.paid_on) + "</span>" + (r.paid_source === "email" ? '<span class="tag mut">dle e-mailu Terezy</span>' : "") + ' <button class="btn sm" data-unpay="' + esc(r.oc) + '">vrátit</button>'
       : '<button class="btn sm" data-pay="' + esc(r.oc) + '">Vezeme / zaplaceno</button>') + "</td></tr>";
  const groups = rows => { const m = new Map(); rows.forEach(r => { const k = r.order_id || "oc:" + r.oc; if (!m.has(k)) m.set(k, []); m.get(k).push(r); }); return [...m.values()]; };   // pořadí podle nejnovější potvrzenky zakázky
  const tbl = (rows, p) => '<div class="card" style="padding:0;overflow:auto"><table class="t"><thead><tr><th>Zakázka</th><th></th><th>Potvrzenka</th><th>Reference LAGO</th><th>Stav</th><th>Potvrzeno</th><th class="num">Částka</th><th></th><th></th></tr></thead><tbody>'
    + groups(rows).map(g => g.map((r, i) => row(r, p, g, i === 0)).join("")).join("") + "</tbody></table></div>";
  return '<div class="kpis"><div class="kpi bad"><b>' + eur(sum) + '</b><span>potvrzenky v evidenci, které ještě zaplatíme do Itálie (' + open.length + ' ks)</span></div><div class="kpi"><b>' + Math.round(sum * rate).toLocaleString("cs-CZ") + ' Kč</b><span>orientačně – ' + esc(rateLbl) + '</span></div>'
    + (unk ? '<div class="kpi warn"><b>' + unk + "</b><span>potvrzenek bez částky – ověřit</span></div>" : "") + "</div>"
    + '<p class="more" style="margin-top:-6px">Zaškrtněte potvrzenky, které vezeme, a připravte e-mail Martině. Platba do Itálie = den, kdy Tereza napíše Martině, co vezeme. Pak potvrzenka z přehledu sama zmizí (najdete ji dole pod „Zobrazit zaplacené“).</p>'
    + '<div class="card" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;padding:12px 16px"><b>Vybráno ' + selRows.length + " · " + eur(selSum) + "</b>"
    + '<span class="more" style="padding:0">≈ ' + Math.round(selSum * rate).toLocaleString("cs-CZ") + ' Kč</span><span style="flex:1"></span>'
    + '<label style="font-size:13px">Nakládka plánovaná na <input id="pla-day" placeholder="např. 7.10." value="' + esc(S.plaDay || "") + '" style="height:32px;border:1px solid #d6d6d2;border-radius:8px;padding:0 8px;width:110px"></label>'
    + '<button class="btn" data-selall="1">' + (selRows.length === open.length && open.length ? "Zrušit výběr" : "Vybrat vše") + '</button><button class="btn dark" data-mail="1"' + (selRows.length ? "" : " disabled") + ">Připravit e-mail Martině</button></div>"
    + "<h2 style=\"font-size:16px;margin:18px 0 8px\">K zaplacení</h2>" + (open.length ? tbl(open, false) : '<div class="card empty">Nic k zaplacení.</div>')
    + (wait.length ? "<h2 style=\"font-size:16px;margin:18px 0 8px\">Čeká na potvrzení LAGO (nepočítá se do sumy)</h2>" + tbl(wait, false) : "")
    + (paid.length ? "<h2 style=\"font-size:16px;margin:18px 0 8px\">Zaplaceno (posledních 45 dní)</h2>"
       + '<div class="card" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;padding:12px 16px"><b>E-mail účtárně LAGO (anglicky)</b><span class="more" style="padding:0">co a kolik jsme zaplatili ke dni</span><span style="flex:1"></span><select id="lago-day" style="height:32px;border-radius:8px;border:1px solid #d6d6d2;padding:0 8px">'
       + [...new Set(paid.map(r => r.paid_on))].map(d => '<option value="' + esc(d) + '">' + cz(d) + " (" + paid.filter(r => r.paid_on === d).length + " ks)</option>").join("")
       + '</select><button class="btn dark" data-lagomail="1">Připravit e-mail</button></div>'
       + '<details class="card" style="padding:10px 16px"><summary style="cursor:pointer;font-size:13px;color:#777">Zobrazit zaplacené potvrzenky (' + paid.length + ' ks)</summary><div style="margin-top:10px">' + tbl(paid, true) + "</div></details>" : "");   // zaplacené schované (AA 11.12.2026)
}
const eurCz = v => (+v || 0).toLocaleString("de-DE", {minimumFractionDigits: 2, maximumFractionDigits: 2});   // 5.438,23 – jak píše Tereza
function buildMail() {
  const open = (S.d.topay || []).filter(r => !r.paid_on && r.status !== "Processed" && S.sel.has(r.oc));
  const sum = open.reduce((a, r) => a + (+r.eur || 0), 0), fx = S.d.fx, rate = fx ? +fx.czk : 25, day = (S.plaDay || "").trim();
  const subject = "Platba Itálie - nakládka" + (day ? " " + day : "");
  const intro = day ? "posílám seznam objednávek nakládky plánované na " + day + ":" : "posílám seznam objednávek k zaplacení do Itálie:";
  const kc = "orientačně " + Math.round(sum * rate).toLocaleString("cs-CZ") + " Kč při kurzu " + (fx ? "ČNB " + String(rate).replace(".", ",") + " Kč/EUR k " + cz(fx.day) : "25 Kč/EUR");
  // Řádky (AA 23.12.2026): Potvrzenka (pětimístné číslo bez roku a „SO“) | Zakázka | Klient | Částka. Nahoře nejstarší potvrzenka;
  // potvrzenky jedné zakázky pod sebou, další zakázky téhož klienta hned pod nimi; mezi klienty prázdný řádek.
  // Automat (lago_platby.ARMAN2_RX) čte: potvrzenka, zakázka, … částka EUR na konci řádku.
  const cl = r => String(r.client || r.reference || "").replace(/\s+/g, " ").trim();
  const ckey = r => (cl(r).split(" - ")[0].trim().toLowerCase()) || ("#" + (r.number || r.oc));   // „Volt - doplnění LED“ patří k Voltu
  const ocv = r => +r.oc || 0, mn = (m, k, v) => m.set(k, Math.min(m.has(k) ? m.get(k) : Infinity, v));
  const cMin = new Map(), oMin = new Map();
  open.forEach(r => { mn(cMin, ckey(r), ocv(r)); mn(oMin, r.number || "oc" + r.oc, ocv(r)); });
  open.sort((x, y) => cMin.get(ckey(x)) - cMin.get(ckey(y)) || ckey(x).localeCompare(ckey(y))
    || oMin.get(x.number || "oc" + x.oc) - oMin.get(y.number || "oc" + y.oc) || ocv(x) - ocv(y));
  const FS = "\u2007", GAP = FS + FS + FS;
  const ocN = r => String(r.oc || "").replace(/^0+/, ""), ocW = Math.max(5, ...open.map(r => ocN(r).length));
  const brk = i => i > 0 && ckey(open[i]) !== ckey(open[i - 1]);   // nový klient → prázdný řádek
  // „co v tom je“ (AA 23.12.2026): popis zakázky v závorce před částkou, zkrácený
  const specBy = Object.fromEntries((S.d.orders || []).map(o => [o.number, o.spec || ""]));
  // u zakázky s více potvrzenkami se za popis přidá označení z potvrzenky LAGO (část za poslední pomlčkou), aby se řádky rozlišily
  const perOrd = {}; open.forEach(r => { if (r.number) perOrd[r.number] = (perOrd[r.number] || 0) + 1; });
  const tag = r => { const f = String(r.reference || "").replace(/\s+/g, " ").trim(); if (!f) return "";
    const i = f.lastIndexOf("-"); return (i >= 0 ? f.slice(i + 1) : f.replace(/\b0[78]\d{3}\b/g, "")).trim(); };
  const co = r => { let t = String(specBy[r.number] || "").replace(/\s+/g, " ").trim(); if (t.length > 48) t = t.slice(0, 47).trim() + "…";
    const g = perOrd[r.number] > 1 ? tag(r) : ""; return g ? (t ? t + " – " + g : g) : t; };
  const body = "Dobrý den, Martino,\n\n" + intro + "\n\n"
    + open.map((r, i) => (brk(i) ? "\n" : "") + FS.repeat(ocW - ocN(r).length) + ocN(r) + GAP + (r.number || "–" + FS.repeat(4)) + GAP + cl(r) + (co(r) ? " (" + co(r) + ")" : "") + GAP + eurCz(r.eur) + " EUR").join("\n")
    + "\n\nCelkem: " + eurCz(sum) + " EUR\n(" + kc + ")\n\nDěkuji Vám a s pozdravem";
  // formátovaná verze do schránky: tabulka ve stejném pořadí sloupců, částky zarovnané vpravo; Helvetica 12
  const F = "font-family:Helvetica,Arial,sans-serif;font-size:12px;color:#000", TD = "padding:2px 18px 2px 0;";
  const html = '<div style="' + F + '">Dobrý den, Martino,<br><br>' + esc(intro) + "<br><br>"
    + '<table style="border-collapse:collapse;' + F + '">'
    + '<tr><td style="' + TD + 'color:#555"><u>Potvrzenka</u></td><td style="' + TD + 'color:#555"><u>Zakázka</u></td><td style="' + TD + 'color:#555"><u>Klient</u></td><td style="' + TD + 'color:#555"><u>Co</u></td><td style="padding:2px 0;text-align:right;color:#555"><u>Částka</u></td></tr>'
    + open.map((r, i) => (brk(i) ? '<tr><td colspan="5" style="height:12px"></td></tr>' : "") + '<tr><td style="' + TD + '"><b>' + esc(ocN(r)) + '</b></td><td style="' + TD + '">' + esc(r.number || "–") + '</td><td style="' + TD + '">' + esc(cl(r)) + '</td><td style="' + TD + 'color:#555">' + (co(r) ? "(" + esc(co(r)) + ")" : "") + '</td><td style="padding:2px 0;text-align:right;white-space:nowrap">' + esc(eurCz(r.eur)) + "&nbsp;EUR</td></tr>").join("") + "</table>"
    + "<br><b><u>Celkem: " + esc(eurCz(sum)) + "&nbsp;EUR</u></b><br>(" + esc(kc) + ")<br><br>Děkuji Vám a s pozdravem</div>";
  return {to: "martina@arnold.cz", subject, body, html, n: open.length, unk: open.filter(r => r.eur_src === "potvrzenka" || r.eur == null).map(r => r.oc)};
}
// Anglický e-mail účtárně LAGO: co a kolik jsme ke dni zaplatili (AA 10.12.2026; adresy podle e-mailu Martiny 10.12.2026)
const LAGO_UCTARNA = {to: "junior.accountant01@lago.it", cc: "amministrazione.clienti@lago.it, xenia.gottardello@lago.it, servis@lago.cz"};
const eurEn = v => (+v || 0).toLocaleString("en-GB", {minimumFractionDigits: 2, maximumFractionDigits: 2});
function buildMailLago(day) {
  const rows = (S.d.topay || []).filter(r => r.paid_on === day).sort((a, b) => (a.name || a.oc) < (b.name || b.oc) ? -1 : 1);
  const sum = rows.reduce((a, r) => a + (+r.eur || 0), 0), d = day.split("-").reverse().join("/");
  const F = "font-family:Helvetica,Arial,sans-serif;font-size:12px;color:#000";
  const html = '<div style="' + F + '">Hello,<br><br>I am sending you a list of orders paid on ' + esc(d) + ":<br><br>"
    + '<table style="border-collapse:collapse;' + F + '">' + rows.map(r => '<tr><td style="padding:2px 18px 2px 0"><b>' + esc(r.name || ("SO " + r.oc)) + '</b></td><td style="padding:2px 18px 2px 0;color:#555">' + esc(r.reference || "") + '</td><td style="padding:2px 0;text-align:right;white-space:nowrap">EUR&nbsp;' + esc(eurEn(r.eur)) + "</td></tr>").join("") + "</table>"
    + "<br><b>Total: EUR&nbsp;" + esc(eurEn(sum)) + "</b><br><br>Best regards,<br>Martina Arnoldová</div>";
  return Object.assign({}, LAGO_UCTARNA, {title: "E-mail účtárně LAGO – zaplaceno " + cz(day), subject: "ARNOLD 1990 s.r.o. – orders paid " + d, html, n: rows.length,
    unk: rows.filter(r => r.eur_src === "potvrzenka" || r.eur == null).map(r => r.oc),
    hint: "Otevře se nový e-mail účtárně LAGO (v kopii jejich administrativa, Xenia Gottardello a Tereza) a text je ve schránce – stiskněte <b>⌘V</b>. Odesílá se z Vaší pošty, ARMAN nic neposílá sám. Částky jsou z portálu LAGO / potvrzenek – porovnejte se skutečně odeslanou platbou."});
}
function showMail(mm) {
  const m = mm || buildMail();
  $("#dlg-body").innerHTML = '<div class="dlg-h"><b>' + esc(m.title || "E-mail Martině – platba do Itálie") + '</b><button class="btn" id="dlg-x">Zavřít</button></div><div class="dlg-c" style="padding:16px 18px">'
    + '<dl class="kv"><dt>Komu</dt><dd>' + esc(m.to) + "</dd>" + (m.cc ? "<dt>Kopie</dt><dd>" + esc(m.cc) + "</dd>" : "") + "<dt>Předmět</dt><dd>" + esc(m.subject) + "</dd></dl>"
    + (m.unk && m.unk.length ? '<p class="tag warn" style="margin:10px 0;display:inline-block">Ověřte částku u OC ' + esc(m.unk.join(", ")) + " – v portálu LAGO chybí, vzato z potvrzenky.</p>" : "")
    + '<div id="mail-body" contenteditable="true" style="margin-top:10px;border:1px solid #d6d6d2;border-radius:10px;padding:14px 16px;min-height:260px;max-height:52vh;overflow:auto;background:#fff">' + m.html + "</div>"
    + '<div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap"><button class="btn dark" id="mail-open">Otevřít v poště a vložit text</button><button class="btn" id="mail-copy">Jen zkopírovat text</button></div>'
    + '<p class="more">' + (m.hint || "Po kliknutí se otevře nový e-mail Martině s předmětem a celým textem. Naformátovaná tabulka je navíc ve schránce – kdo ji chce místo prostého textu, označí text v e-mailu a stiskne <b>⌘V</b>. ARMAN nic neodesílá sám. Jakmile e-mail dorazí Martině, automat potvrzenky do hodiny označí jako zaplacené.") + "</p></div>";
  $("#dlg-x").onclick = () => $("#dlg").close();
  const html0 = $("#mail-body").innerHTML;   // když text v okně nikdo neupravil, jde do e-mailu čistá řádková verze
  // formátovaný text do schránky (HTML + čistý text), pak nový e-mail s adresou a předmětem
  const copyRich = async () => { const el = $("#mail-body"), html = el.innerHTML, txt = el.innerText;
    try { await navigator.clipboard.write([new ClipboardItem({"text/html": new Blob([html], {type: "text/html"}), "text/plain": new Blob([txt], {type: "text/plain"})})]); return true; }
    catch (e) { try { const r = document.createRange(); r.selectNodeContents(el); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); const ok = document.execCommand("copy"); sel.removeAllRanges(); return ok; } catch (x) { return false; } } };
  $("#mail-open").onclick = async () => { const ok = await copyRich();
    location.href = "mailto:" + m.to + "?subject=" + encodeURIComponent(m.subject) + (m.cc ? "&cc=" + encodeURIComponent(m.cc) : "") + "&body=" + encodeURIComponent((m.body && $("#mail-body").innerHTML === html0 ? m.body : $("#mail-body").innerText).replace(/\r?\n/g, "\r\n"));
    toast(ok ? "E-mail se otevřel s celým textem. Formátovaná tabulka je navíc ve schránce (⌘V)." : "E-mail se otevřel s celým textem."); };
  $("#mail-copy").onclick = async () => toast((await copyRich()) ? "Text zkopírován i s formátováním." : "Kopírování se nepovedlo – označte text ručně.");
  $("#dlg").showModal();
}
async function markPaid(oc) {
  const d = prompt("Datum, kdy Tereza napsala, co vezeme (zaplaceno do Itálie):", iso(today())); if (!d) return;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) { toast("Datum zadejte ve tvaru RRRR-MM-DD."); return; }
  const {error} = await sb.from("lago_oc_payments").upsert({oc, paid_on: d, source: "arman"}); if (error) { toast("Nepovedlo se: " + error.message); return; }
  toast("OC " + oc + " označena jako zaplacená " + cz(d) + "."); refresh();
}
async function unPaid(oc) { const {error} = await sb.from("lago_oc_payments").delete().eq("oc", oc); if (error) { toast("Nepovedlo se: " + error.message); return; } refresh(); }
async function setPayPlan(id) {
  const o = ORD(id), P = payPlan(o) || {plan: "50/42/8"};
  const v = prompt("Platební plán zakázky " + o.number + " v procentech:\n50/42/8 = I. ZF při objednání, II. ZF před dodáním, konečná faktura po dodání (výchozí)\n100 = vše při objednání (skonto)\njinak např. 35/57/8", P.plan); if (v === null) return;
  try { await rpc("app_set_payplan", {p_id: id, p_plan: v}); toast("Platební plán uložen."); refresh(); } catch (e) { toast("Nepovedlo se: " + e.message); }
}
function zfReqText(o) {
  const P = payPlan(o), r = P.rows.find(x => !x.inv), nd = nextDelivery(o);
  return "Dobrý den, Martino,\n\nprosím o vystavení " + (r ? r.name.replace("ZF", "zálohové faktury") : "faktury") + " k objednávce č. " + o.number + " (" + (o.client_label || "") + ").\n\n"
    + "výše: " + (r ? r.p + " %" : "") + (r && r.est ? " = " + kc(r.est) + " vč. DPH (z celkové ceny " + kc(P.base) + ")" : " z celkové ceny vč. dopravy a montáže: [doplnit] Kč") + "\n"
    + (nd ? "termín " + (o.pickup ? "vyzvednutí" : o.no_install ? "dopravy" : "montáže") + ": " + cz(nd) + "\n" : "")
    + "splatnost: " + (x => x.getDate() + "." + (x.getMonth() + 1) + "." + x.getFullYear())(addD(today(), 7)) + "\n\nDěkuji Vám a s pozdravem";
}
function showZfReq(id) {
  const o = ORD(id); if (!o) return;
  $("#dlg-body").innerHTML = '<div class="dlg-h"><b>Podklad k záloze – ' + esc(o.number + " " + (o.client_label || "")) + '</b><button class="btn" id="dlg-x">Zavřít</button></div><div class="dlg-c" style="padding:16px 18px">'
    + '<dl class="kv"><dt>Komu</dt><dd>martina@arnold.cz</dd><dt>Předmět</dt><dd>Objednávka č. ' + esc(o.number) + ' - zálohová faktura</dd></dl>'
    + '<textarea id="zr-text" style="width:100%;min-height:220px;margin-top:10px;border:1px solid #d6d6d2;border-radius:10px;padding:12px;font:12pt Helvetica,Arial,sans-serif">' + esc(zfReqText(o)) + "</textarea>"
    + '<div style="display:flex;gap:8px;margin-top:12px"><button class="btn dark" id="zr-open">Otevřít v poště</button></div>'
    + '<p class="more">Upozornění zmizí samo, jakmile automat najde vystavenou zálohovou fakturu od Martiny. ARMAN nic neodesílá.</p></div>';
  $("#dlg-x").onclick = () => $("#dlg").close();
  $("#zr-open").onclick = () => { location.href = "mailto:martina@arnold.cz?subject=" + encodeURIComponent("Objednávka č. " + o.number + " - zálohová faktura") + "&body=" + encodeURIComponent($("#zr-text").value); };
  $("#dlg").showModal();
}
async function setDone(id, on) {
  const o = ORD(id);
  try { await rpc("app_set_order_done", {p_id: id, p_done: on}); toast(on ? "Zakázka " + o.number + " je v hotových." : "Zakázka " + o.number + " je zpět mezi běžícími."); refresh(); } catch (e) { toast("Nepovedlo se: " + e.message); }
}
function uploadOrderFile(orderId, kind) {
  const f0 = document.createElement("input"); f0.type = "file"; f0.accept = "application/pdf"; f0.multiple = true;
  f0.onchange = async () => {
    let n = 0;
    for (const f of f0.files) {
      if (f.type !== "application/pdf") { toast(f.name + ": jen PDF."); continue; }
      const safe = f.name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\w.-]+/g, "_");
      const path = orderId + "/" + Date.now() + "-" + safe;
      try {
        const {error} = await sb.storage.from("zakazky").upload(path, f, {contentType: "application/pdf"}); if (error) throw error;
        const {error: e2} = await sb.from("order_files").insert({client_order_id: orderId, kind, filename: f.name, storage_path: path}); if (e2) throw e2;
        n++;
      } catch (e) { toast("Nahrání se nepovedlo: " + (e.message || e)); }
    }
    if (n) { toast((kind === "objednavka" ? "Objednávka nahrána" : "Podklady nahrány") + " (" + n + ")."); refresh(); }
  };
  f0.click();
}
async function ocEdit(id, oc, add) {
  try { await rpc("app_order_oc", {p_id: id, p_oc: oc, p_add: add}); toast(add ? "Potvrzenka " + oc + " přidána k zakázce." : "Potvrzenka " + oc + " odebrána ze zakázky."); refresh(); } catch (e) { toast("Nepovedlo se: " + e.message); }
}
// reklamace i dodatečně z karty zakázky (AA 17.12.2026) – nepočítá se do obratu
async function setRekl(id, on) {
  const o = ORD(id);
  try { await rpc("app_set_reklamace", {p_id: id, p_on: on}); toast(on ? "Zakázka " + o.number + " je reklamace – nepočítá se do obratu." : "Zakázka " + o.number + " už není reklamace."); refresh(); } catch (e) { toast("Nepovedlo se: " + e.message); }
}
async function setMode(id, m) {
  try { await rpc("app_set_mode", {p_id: id, p_mode: m, p_on: null}); toast(m === "doprava" ? "Zakázka: jen doprava, bez montáže." : "Zakázka: montáž u klienta."); refresh(); } catch (e) { toast("Nepovedlo se: " + e.message); }
}
// způsob dodání – vždy jen jedna ze tří možností (AA 22.12.2026)
async function setDMode(id, m) { const o = ORD(id);
  try { await rpc("app_set_mode", {p_id: id, p_mode: m === "pickup" ? "vyzvednuti" : m, p_on: m === "pickup" ? (o.pickup_on || null) : null});
    toast(m === "pickup" ? "Zakázka: vyzvedne si zákazník." : m === "doprava" ? "Zakázka: jen doprava, bez montáže." : "Zakázka: montáž u klienta."); refresh(); } catch (e) { toast("Nepovedlo se: " + e.message); refresh(); }
}
async function setPickup(id, on) {
  const o = ORD(id); let d = null;
  if (on) { d = prompt("Termín vyzvednutí ve skladu (RRRR-MM-DD), nebo nechte prázdné, pokud ještě není domluvený:", o.pickup_on || ""); if (d === null) return;
    if (d && !/^\d{4}-\d{2}-\d{2}$/.test(d)) { toast("Datum zadejte ve tvaru RRRR-MM-DD."); return; } }
  try { await rpc("app_set_pickup", {p_id: id, p_pickup: on, p_on: d || null}); toast(on ? "Zakázka: vyzvedne si zákazník." : "Zakázka: montáž u klienta."); refresh(); } catch (e) { toast("Nepovedlo se: " + e.message); }
}

/* ---------- Marketing LAGO (AA 1.12.2026): týdny, co je potřeba vyřešit, detail ---------- */
const MK = {SOST: {navrh: "návrh", schvaleno: "schváleno", naplanovano: "naplánováno", zverejneno: "zveřejněno", zruseno: "zrušeno"},
  NLST: {planovano: "plánováno", koncept: "koncept", ke_schvaleni: "ke schválení", schvaleno: "schváleno – naplánováno k odeslání", odeslano: "odesláno", zruseno: "zrušeno", odlozeno: "odloženo"},
  TYPE: {post: "příspěvek", carousel: "carousel", story: "story", reel: "reel", nl: "newsletter"},
  CH: {fb: "FB", ig: "IG", li: "LinkedIn", pin: "Pinterest", tt: "TikTok", yt: "YouTube"},
  MON: ["leden", "únor", "březen", "duben", "květen", "červen", "červenec", "srpen", "září", "říjen", "listopad", "prosinec"],
  AREA: {akce: "Akce", "natáčení": "Natáčení", "sítě": "Sociální sítě", newsletter: "Newsletter", "kampaň": "Kampaň", PR: "PR"}};
/* AA 7.12.2026: roční plán – hrubě na celý rok (tabulka marketing_plan), aktuální měsíc rozbalený */
function mkYear() {
  const rows = S.d.mplan || []; if (!rows.length) return "";
  const t0 = today(), years = [...new Set(rows.map(r => r.year))].sort();
  return years.map(y => '<div class="card"><h2>Roční plán ' + y + ' <span class="more" style="padding:0">hrubý plán – konkrétní termíny jsou v plánu po týdnech níže</span></h2>'
    + Array.from({length: 12}, (_, i) => i + 1).map(m => {
      const its = rows.filter(r => r.year === y && r.month === m); if (!its.length) return "";
      const cur = y === t0.getFullYear() && m === t0.getMonth() + 1, nxt = (y === t0.getFullYear() && m === t0.getMonth() + 2) || (y === t0.getFullYear() + 1 && m === 1 && t0.getMonth() === 11);
      return "<details" + (cur || nxt ? " open" : "") + ' style="border-top:1px solid #e7e7e3;padding:8px 0"><summary style="cursor:pointer;font-weight:600">' + MK.MON[m - 1] + " " + y + "</summary>"
        + its.map(r => '<div class="item"><div class="t"><span class="tag ' + (r.brand === "LAGO" ? "ok" : "info") + '">' + esc(r.brand) + "</span> <b>" + esc(MK.AREA[r.area] || r.area) + ":</b> " + esc(r.title) + "</div>" + (r.detail ? '<div class="s">' + esc(r.detail) + "</div>" : "") + "</div>").join("") + "</details>";
    }).join("") + "</div>").join("");
}
const mkDone = x => ["zverejneno", "odeslano"].includes(x.status), mkDead = x => ["zruseno", "odlozeno"].includes(x.status);
const mkReady = x => ["schvaleno", "naplanovano"].includes(x.status);
function mkItems() {
  const so = (S.d.some || []).filter(p => /lago/i.test(p.brand || "")).map(p => ({k: "so", id: p.id, at: p.publish_at, title: p.title || "bez názvu", status: p.status, st: MK.SOST[p.status] || p.status,
    t: p.post_type || "post", ch: (p.channels || []).map(c => MK.CH[c] || c.toUpperCase()).join(" + "), text: p.caption || "", folder: p.media_folder, link: p.link_url, note: p.note, n: p.media_count}));
  const nl = (S.d.nl || []).filter(n => /lago/i.test(n.brand || "")).map(n => ({k: "nl", id: n.id, at: n.send_date ? n.send_date + "T" + (n.send_time ? String(n.send_time).padStart(5, "0") : "09:00") + ":00" : null, timed: !!n.send_time,
    title: (n.number ? "#" + n.number + " " : "") + (n.title || n.subject || "bez názvu"), status: n.status, st: MK.NLST[n.status] || n.status, t: "nl", ch: "E-MAIL", text: n.subject ? "Předmět: " + n.subject : (n.preheader || ""), note: n.note}));
  return [...so, ...nl];
}
function mkNext(x) {
  if (mkDone(x) || mkDead(x)) return null;
  if (!x.at) return "doplnit termín";
  if (x.k === "nl") return x.status === "planovano" ? "připravit obsah" : x.status === "koncept" ? "dokončit a dát ke schválení" : x.status === "ke_schvaleni" ? "schválit" : null;
  return x.status === "navrh" ? "schválit" : null;
}
/* AA 27.12.2026: tabulka newsletterů po letech jako list „NWSL“ v Sheetu – LAGO vlevo, air-lux vpravo, řádek = dvojice týdnů (sudý LAGO, lichý air-lux) */
function mkWeek(n) { if (n.number) return n.number; const d = pd(n.send_date); if (!d) return 0; const t = new Date(d); t.setDate(t.getDate() + 3 - (t.getDay() + 6) % 7); const w1 = new Date(t.getFullYear(), 0, 4); return 1 + Math.round(((t - w1) / 864e5 - 3 + (w1.getDay() + 6) % 7) / 7); }
function mkNl() {
  const all = (S.d.nl || []).filter(n => n.send_date), t0 = today();
  const years = [...new Set(all.map(n => +n.send_date.slice(0, 4)).concat([t0.getFullYear(), t0.getFullYear() + 1]))].sort((a, b) => b - a);
  const Y = S.mkny || (t0.getMonth() === 11 ? t0.getFullYear() + 1 : t0.getFullYear());
  const its = all.filter(n => +n.send_date.slice(0, 4) === Y).sort((a, b) => a.send_date < b.send_date ? -1 : 1);
  // vydání = hlavní newsletter + jeho dosílka (čtyřtýdenní cyklus); začátek cyklu podle první označené dosílky („Dosílka č. N“)
  const isDos = n => /^\s*dos[ií]lka/i.test(n.title || ""), par = n => +((n.title || "").match(/č\.\s*(\d+)/) || [])[1] || 0;
  const main = n => isDos(n) && par(n) ? par(n) : mkWeek(n);   // blok = hlavní vydání + dosílky, které se na něj odkazují („Dosílka č. N“)
  const groups = {}; its.forEach(n => { const k = Math.floor(main(n) / 2); (groups[k] = groups[k] || {L: [], A: []})[/lago/i.test(n.brand) ? "L" : "A"].push(n); });
  const ST = {odeslano: ["sent", "odesláno"], schvaleno: ["ready", "naplánováno k odeslání"], ke_schvaleni: ["draft", "ke schválení"], koncept: ["draft", "koncept"], planovano: ["plan", "jen plán"], zruseno: ["dead", "zrušeno"], odlozeno: ["dead", "odloženo"]};
  const st = n => ST[n.status] || ["plan", n.status];
  const cell = (n, i, side) => {
    if (!n) return '<td class="nle" colspan="3"></td>';
    const dos = isDos(n), when = '<td class="nlc nld ' + st(n)[0] + '" data-mknl="' + n.id + '">' + WD[pd(n.send_date).getDay()] + " " + cz(n.send_date) + (n.send_time ? '<span class="nls">' + esc(String(n.send_time).padStart(5, "0")) + "</span>" : "") + "</td>";
    const wk = '<td class="nlc nlw ' + st(n)[0] + '" data-mknl="' + n.id + '">' + mkWeek(n) + "</td>";
    const t = '<td class="nlc nlt ' + st(n)[0] + (dos ? " dos" : "") + '" data-mknl="' + n.id + '"><span class="nlty">' + (dos ? "dosílka" : "newsletter") + '</span><span class="nlst ' + st(n)[0] + '">' + st(n)[1] + "</span><div>" + esc((n.title || n.subject || "bez názvu").replace(/^\s*dos[ií]lka\s*č\.\s*\d+\s*[–-]\s*/i, "")) + "</div>"
      + (n.subject && n.title && n.subject !== n.title ? '<span class="nls">předmět: ' + esc(n.subject) + "</span>" : "") + "</td>";
    return side === "L" ? when + wk + t : t + wk + when;
  };
  let body = "", c = 0;
  Object.keys(groups).map(Number).sort((a, b) => a - b).forEach(k => { const g = groups[k], m = Math.max(g.L.length, g.A.length); c++;
    body += '<tbody class="nlg">'; for (let i = 0; i < m; i++) body += "<tr>" + cell(g.L[i], i, "L") + (i === 0 ? '<td class="nlm" rowspan="' + m + '">' + c + "</td>" : "") + cell(g.A[i], i, "A") + "</tr>"; body += "</tbody>"; });
  const cnt = b => { const x = its.filter(n => (/lago/i.test(n.brand)) === b && !["zruseno", "odlozeno"].includes(n.status)); return x.filter(n => n.status === "odeslano").length + " odesláno · " + x.filter(n => n.status === "schvaleno").length + " naplánováno · " + x.filter(n => !["odeslano", "schvaleno"].includes(n.status)).length + " rozpracováno"; };
  return '<div class="card"><h2>Newslettery ' + Y + ' <span class="more" style="padding:0">kliknutím na řádek upravíte</span></h2>'
    + '<div class="filters" style="margin:0 0 10px">' + years.map(y => '<button class="chipf' + (y === Y ? " on" : "") + '" data-mkny="' + y + '">' + y + "</button>").join("")
    + '<span style="flex:1"></span><button class="btn" data-mknl="new:LAGO">+ LAGO</button><button class="btn" data-mknl="new:air-lux">+ air-lux</button></div>'
    + '<div class="mkleg" style="margin:0 0 10px"><span class="nlst sent">odesláno</span><span class="nlst ready">naplánováno k odeslání</span><span class="nlst draft">koncept / ke schválení</span><span class="nlst plan">jen plán</span><span class="nlst dead">zrušeno / odloženo</span><span class="more" style="padding:0">jeden blok = newsletter + jeho dosílka (název „Dosílka č. …“) · číslo u data = týden v roce</span></div>'
    + '<div class="nlwrap"><table class="nltab"><thead><tr><th colspan="3">LAGO <span>' + cnt(true) + '</span></th><th></th><th colspan="3">air-lux <span>' + cnt(false) + "</span></th></tr></thead>"
    + (body || '<tbody><tr><td colspan="7" class="empty">Na rok ' + Y + " zatím nic není – přidejte tlačítkem + LAGO / + air-lux.</td></tr></tbody>") + "</table></div></div>";
}
function mkNlEdit(key) {
  const isNew = key.startsWith("new:"), n = isNew ? {brand: key.slice(4), status: "planovano"} : (S.d.nl || []).find(x => x.id === key); if (!n) return;
  const f = (id, lab, val, type, extra) => '<dt>' + lab + '</dt><dd><input id="nl-' + id + '" type="' + (type || "text") + '" value="' + esc(val ?? "") + '" style="height:32px;border-radius:8px;width:100%;max-width:' + (type ? "170px" : "100%") + '"' + (extra || "") + "></dd>";
  $("#dlg-body").innerHTML = '<div class="dlg-h"><b>' + (isNew ? "Nový newsletter " : "Newsletter ") + esc(n.brand) + '</b><button class="btn" id="dlg-x">Zavřít</button></div><div class="dlg-c" style="padding:16px 18px"><dl class="kv">'
    + f("date", "Datum", n.send_date, "date") + f("time", "Čas", n.send_time ? String(n.send_time).padStart(5, "0") : "", "time") + f("num", "Týden (číslo)", n.number, "number", ' min="1" max="53" placeholder="doplní se z data"')
    + f("title", "Téma", n.title) + f("subject", "Předmět e-mailu", n.subject)
    + '<dt>Stav</dt><dd><select id="nl-st" style="height:32px;border-radius:8px">' + Object.entries(MK.NLST).map(([v, t]) => '<option value="' + v + '"' + (v === n.status ? " selected" : "") + ">" + t + "</option>").join("") + "</select></dd>"
    + '<dt>Poznámka</dt><dd><textarea id="nl-note" rows="3" style="width:100%;border-radius:8px">' + esc(n.note || "") + "</textarea></dd></dl>"
    + '<div style="display:flex;gap:8px;margin-top:14px"><button class="btn dark" id="nl-save">Uložit</button></div></div>';
  $("#dlg-x").onclick = () => $("#dlg").close();
  $("#dlg").classList.add("small"); $("#dlg").addEventListener("close", () => $("#dlg").classList.remove("small"), {once: true});
  $("#nl-save").onclick = async () => {
    const date = $("#nl-date").value; if (!date) { toast("Doplňte datum."); return; }
    const v = {brand: n.brand, send_date: date, send_time: $("#nl-time").value.replace(/^0/, ""), number: $("#nl-num").value || String(mkWeek({send_date: date})), title: $("#nl-title").value, subject: $("#nl-subject").value,
      preheader: n.preheader || "", status: $("#nl-st").value, note: $("#nl-note").value};
    try { await rpc("app_save_newsletter", {p_id: isNew ? null : n.id, v}); toast("Uloženo."); S.mkny = +date.slice(0, 4); $("#dlg").close(); refresh(); } catch (er) { toast("Nepovedlo se: " + er.message); }
  };
  $("#dlg").showModal();
}
function viewMkt() {
  const all = mkItems(), t0 = today(), tIso = iso(t0), F = S.mkf || "";
  const ls = all.filter(x => !F || (F === "nl" ? x.k === "nl" : x.k === "so" && (F === "story" ? x.t === "story" : x.t !== "story")));
  const wk = ls.filter(x => x.at && x.at.slice(0, 10) >= tIso && x.at.slice(0, 10) <= iso(addD(t0, 6)) && !mkDead(x));
  const todo = ls.filter(x => mkNext(x)).sort((a, b) => (a.at || "9999") < (b.at || "9999") ? 1 : -1);
  const recent = ls.filter(x => mkDone(x) && x.at && x.at.slice(0, 10) >= iso(addD(t0, -30))).sort((a, b) => a.at < b.at ? 1 : -1);
  const pill = x => '<button class="mkp mk-' + (x.k === "nl" ? "nl" : x.t === "story" ? "story" : x.t === "reel" ? "reel" : "post") + (mkDone(x) ? " done" : mkDead(x) ? " dead" : mkNext(x) ? " todo" : "") + '" data-mk="' + x.k + ":" + x.id + '" title="' + esc(MK.TYPE[x.t] + " · " + x.title + " – " + x.st) + '">'
    + (x.at && (x.k === "so" || x.timed) ? '<span class="mkt">' + new Date(x.at).toLocaleTimeString("cs-CZ", {hour: "2-digit", minute: "2-digit"}) + "</span> " : "") + esc(x.title) + "</button>";
  // AA 1.12.2026: v marketingu výjimečně nejnovější nahoře, dolů starší – týdny od nejvzdálenějšího plánu po 8 týdnů zpět
  const mon = addD(t0, -((t0.getDay() + 6) % 7)); let grid = "";
  const lastAt = ls.filter(x => x.at).map(x => x.at.slice(0, 10)).sort().pop() || tIso;
  const wTop = Math.max(0, Math.ceil((pd(lastAt) - mon) / (7 * 864e5)));
  for (let w = wTop; w >= -8; w--) {
    const ws = addD(mon, w * 7), we = addD(ws, 6), cur = w === 0;
    const days = []; for (let i = 6; i >= 0; i--) { const d = iso(addD(ws, i)), its = ls.filter(x => x.at && x.at.slice(0, 10) === d).sort((a, b) => a.at < b.at ? 1 : -1); if (its.length || d === tIso) days.push([d, its]); }
    if (!days.length) continue;
    grid += '<div class="mkwk' + (cur ? " cur" : w < 0 ? " past" : "") + '"><div class="mkwh">' + (cur ? "Tento týden" : w === 1 ? "Příští týden" : w === -1 ? "Minulý týden" : "Týden") + " · " + cz(iso(ws)) + " – " + cz(iso(we)) + "</div>"
      + days.map(([d, its]) => '<div class="mkrow' + (d === tIso ? " now" : "") + '"><div class="mkday">' + esc(d === tIso ? "dnes " + cz(d) : WD[pd(d).getDay()] + " " + cz(d)) + '</div><div class="mkits">' + (its.map(pill).join("") || '<span class="more" style="padding:0">nic</span>') + "</div></div>").join("") + "</div>";
  }
  const FL = [["", "Vše"], ["nl", "Newslettery"], ["post", "Příspěvky"], ["story", "Stories"]];
  const li = x => '<div class="item click" data-mk="' + x.k + ":" + x.id + '"><div class="t"><span class="tag ' + (x.k === "nl" ? "info" : x.t === "story" ? "warn" : "ok") + '">' + esc(MK.TYPE[x.t] || x.t) + "</span>" + esc(x.title) + '</div><div class="s">'
    + esc((x.at ? new Date(x.at).toLocaleDateString("cs-CZ", {weekday: "short", day: "numeric", month: "numeric"}) + (x.k === "so" || x.timed ? " " + new Date(x.at).toLocaleTimeString("cs-CZ", {hour: "2-digit", minute: "2-digit"}) : "") : "bez termínu") + " · " + x.st + (x.ch ? " · " + x.ch : ""))
    + "</div>" + (mkNext(x) ? '<div class="a"><span class="tag bad">' + esc(mkNext(x)) + "</span></div>" : "") + "</div>";
  return '<div class="filters">' + FL.map(([k, n]) => '<button class="chipf' + (F === k ? " on" : "") + '" data-mkf="' + k + '">' + n + "</button>").join("")
    + '<span style="flex:1"></span><button class="btn" data-go="v:mko">Nový příspěvek / newsletter</button></div>'
    + '<div class="kpis"><div class="kpi"><b>' + wk.length + '</b><span>tento týden ven</span></div><div class="kpi ' + (todo.length ? "bad" : "ok") + '"><b>' + todo.length + '</b><span>potřebuje vyřešit</span></div>'
    + '<div class="kpi ok"><b>' + recent.length + '</b><span>zveřejněno / odesláno za 30 dní</span></div></div>'
    + mkNl() + mkYear()
    + '<div class="card"><h2>Plán po týdnech – nejnovější nahoře</h2><div class="mkleg"><span class="mkp mk-nl">newsletter</span><span class="mkp mk-post">příspěvek / carousel</span><span class="mkp mk-story">story</span><span class="mkp mk-reel">reel</span><span class="more" style="padding:0">přeškrtnuté = hotovo · červený rámeček = potřebuje vyřešit</span></div>' + grid + "</div>"
    + '<div class="grid"><div class="card"><h2>Potřebuje vyřešit <span class="cnt">' + todo.length + "</span></h2>" + (todo.map(li).join("") || '<div class="empty">✓ Vše připravené.</div>') + "</div>"
    + '<div class="card"><h2>Naposledy ven <span class="cnt">' + recent.length + "</span></h2>" + (recent.slice(0, 12).map(li).join("") || '<div class="empty">Za posledních 30 dní nic.</div>') + "</div></div>";
}
function mkDetail(key) {
  const [k, id] = key.split(":"), x = mkItems().find(y => y.k === k && y.id === id); if (!x) return;
  const stMap = k === "nl" ? MK.NLST : MK.SOST;
  const folder = x.folder ? (/^https?:/.test(x.folder) ? '<a href="' + esc(x.folder) + '" target="_blank" rel="noopener">' + esc(x.folder) + "</a>" : '<a href="https://drive.google.com/drive/search?q=' + encodeURIComponent(x.folder.split("/").filter(Boolean).pop()) + '" target="_blank" rel="noopener">' + esc(x.folder) + "</a>") : "";
  $("#dlg-body").innerHTML = '<div class="dlg-h"><b>' + esc(x.title) + '</b><button class="btn" id="dlg-x">Zavřít</button></div><div class="dlg-c" style="padding:16px 18px"><dl class="kv">'
    + "<dt>Typ</dt><dd>" + esc(MK.TYPE[x.t] || x.t) + (x.ch ? " · " + esc(x.ch) : "") + (x.n ? " · " + x.n + " fotek" : "") + "</dd>"
    + "<dt>Termín</dt><dd>" + (x.at ? esc(new Date(x.at).toLocaleString("cs-CZ", Object.assign({weekday: "long", day: "numeric", month: "long", year: "numeric"}, x.k === "so" || x.timed ? {hour: "2-digit", minute: "2-digit"} : {}))) + (x.k === "nl" && !x.timed ? " (čas zatím neurčen)" : "") : "bez termínu") + "</dd>"
    + '<dt>Stav</dt><dd><select id="mk-st" style="height:32px;border-radius:8px">' + Object.entries(stMap).map(([v, n]) => '<option value="' + v + '"' + (v === x.status ? " selected" : "") + ">" + n + "</option>").join("") + "</select>"
    + (mkNext(x) ? ' <span class="tag bad">' + esc(mkNext(x)) + "</span>" : "") + "</dd>"
    + (folder ? "<dt>Fotky</dt><dd>" + folder + "</dd>" : "") + (x.link ? '<dt>Odkaz</dt><dd><a href="' + esc(x.link) + '" target="_blank" rel="noopener">' + esc(x.link) + "</a></dd>" : "")
    + (x.note ? "<dt>Poznámka</dt><dd>" + esc(x.note) + "</dd>" : "") + "</dl>"
    + (x.text ? '<h3 style="font-size:14px;margin:16px 0 6px">Text</h3><div style="white-space:pre-wrap;border:1px solid #e7e7e3;border-radius:10px;padding:12px;font-size:14px;line-height:1.5">' + esc(x.text) + "</div>" : "")
    + '<div style="display:flex;gap:8px;margin-top:14px"><button class="btn" id="mk-edit">Upravit v plném editoru</button></div></div>';
  $("#dlg-x").onclick = () => $("#dlg").close();
  $("#mk-edit").onclick = () => { $("#dlg").classList.remove("small"); openDlg("Marketing – úprava", "some", ""); };
  $("#dlg").classList.add("small"); $("#dlg").addEventListener("close", () => $("#dlg").classList.remove("small"), {once: true});
  $("#mk-st").onchange = async e => { try { await rpc(k === "nl" ? "app_newsletter_status" : "app_social_status", {p_id: id, p_status: e.target.value}); toast("Stav změněn."); $("#dlg").close(); refresh(); } catch (er) { toast("Nepovedlo se: " + er.message); } };
  $("#dlg").showModal();
}


/* ---------- Co jsme prodali (AA 1.12.2026): kdy, komu a kolik kterých produktů – hotové i ve výrobě ---------- */
const fold = t => String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
function soldYear(r) { return r.d ? r.d.slice(0, 4) : (String(r.p || "").match(/20\d\d/g) || []).pop() || ""; }
// Prodeje nového nábytku LAGO po měsících (AA 9.12.2026) – pro všechny: po slevě, bez DPH, bez D+M, bez doplňků, spotřebičů a výprodeje
const MESICE = ["leden","únor","březen","duben","květen","červen","červenec","srpen","září","říjen","listopad","prosinec"];
// měsíční výsledky (stejná čísla jako stránka Výsledky) – používají je Zakázky i Obrat LAGO, aby se nerozcházely (AA 23.12.2026)
function ensureSov(V) {
  if (!V || S.d.sov !== undefined) return;
  S.d.sov = null;
  const again = () => { if (["zak", "prl"].includes(S.view)) render(); };
  Promise.all([rpc("app_sales_overview"), safe(sb.from("lago_pc6_new").select("year,month,pc6_new_czk").then(r => r.data), [])])
    .then(([r, pn]) => { if (!r || !(r.months || []).length) throw new Error("prázdné"); S.d.sov = r; S.d.pcNew = Object.fromEntries((pn || []).map(x => [x.year + "-" + x.month, +x.pc6_new_czk])); again(); })
    .catch(() => { ensureSov.n = (ensureSov.n || 0) + 1; S.d.sov = ensureSov.n < 3 ? undefined : {}; if (ensureSov.n < 3) setTimeout(again, 4000); });
}
function prlData(y) {
  S.d.prl = S.d.prl || {};
  if (!S.d.prl[y] && !(S.prlLoading || {})[y]) { (S.prlLoading = S.prlLoading || {})[y] = true;
    rpc("app_prodeje_lago", {p_year: y}).then(r => { S.d.prl[y] = r || {months: [], orders: []}; S.prlLoading[y] = false; if (["prl", "den"].includes(S.view)) render(); })
      .catch(e => { S.prlLoading[y] = false; console.warn("prodeje:", e); }); }
  return S.d.prl[y];
}
function prlStrip() {
  const now = new Date(), y = now.getFullYear(), mo = now.getMonth() + 1, R = prlData(y);
  if (!R || !R.months) return "";
  const g = m => (R.months.find(x => x.mo === m) || {czk: 0, orders: 0});
  const cur = g(mo), prev = mo > 1 ? g(mo - 1) : null, ytd = R.months.reduce((a, x) => a + (+x.czk || 0), 0);
  return '<div class="card click" data-go="v:prl" style="display:flex;gap:28px;flex-wrap:wrap;align-items:baseline"><div><span class="more" style="padding:0">Prodáno nového nábytku LAGO – ' + MESICE[mo - 1] + '</span><br><b style="font-size:22px">' + kc(cur.czk) + '</b> <span class="more" style="padding:0">' + cur.orders + " zak.</span></div>"
    + (prev ? '<div><span class="more" style="padding:0">' + MESICE[mo - 2] + '</span><br><b style="font-size:17px">' + kc(prev.czk) + "</b></div>" : "")
    + '<div><span class="more" style="padding:0">od začátku roku ' + y + '</span><br><b style="font-size:17px">' + kc(ytd) + "</b></div></div>";
}
/* ---------- Odměny, provize a pohledávky – jen vedení (AA 22.12.2026) ---------- */
function viewOdm() {
  if (!ved()) return '<div class="card empty">Jen pro vedení.</div>';
  if (S.d.odmz === undefined) { S.d.odmz = null; rpc("app_zavazky").then(r => { S.d.odmz = r || {err: "prázdná odpověď"}; }).catch(e => { S.d.odmz = {err: e.message || String(e)}; }).finally(render); }
  const Z = S.d.odmz; if (!Z) return '<div class="card">Načítám…</div>';
  if (Z.err) return '<div class="card">Nepodařilo se načíst: ' + esc(Z.err) + "</div>";
  const B = Z.baseline || {}, bk = r => r.kind === "odmena" ? r.kdo : "provize";
  const settled = r => !!r.paid_on || (B[bk(r)] && r.number <= B[bk(r)]);
  const sum = a => a.reduce((x, r) => x + (+r.amount || 0), 0);
  // filtr: všechny / jen rozpracované zakázky / jen hotové (AA 22.12.2026)
  const F = S.odmF || "vse", run = r => r.status !== "hotovo", fit = r => F === "vse" || (F === "bezi") === run(r);
  const RW = (Z.rewards || []).filter(fit);
  const odm = k => RW.filter(r => r.kind === "odmena" && r.kdo === k), prov = RW.filter(r => r.kind === "provize");
  const unAll = (k, f) => sum((Z.rewards || []).filter(r => f(r) && !settled(r) && run(r)));
  const openInv = (Z.invoices || []), invSum = openInv.reduce((a, i) => a + ((+i.total || 0) - (+i.paid || 0)), 0), tod = iso(today());
  const tbl = (rows, key, withKdo) => { const base = B[key] || "", vis = rows.filter(r => !(base && r.number <= base && !r.paid_on)), hid = rows.filter(r => base && r.number <= base && !r.paid_on);
    return '<div class="more" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:0 0 8px">Vyplaceno vše až do zakázky č. <input id="bl-' + esc(key) + '" value="' + esc(base) + '" placeholder="např. 08098" style="width:7em;min-height:30px;padding:4px 8px"><button class="btn sm" data-bl="' + esc(key) + '">Uložit</button>'
      + (hid.length ? "<span>– " + hid.length + " starších zakázek (" + kc(sum(hid)) + ") se bere jako vyplacené</span>" : "") + "</div>"
      + '<div style="overflow:auto"><table class="t"><thead><tr><th>Zakázka</th><th>Klient</th>' + (withKdo ? "<th>Komu</th>" : "") + '<th>Zakázka je</th><th class="num">Částka</th><th>Vyúčtováno</th><th>Vyplaceno</th></tr></thead><tbody>'
      + (vis.map(r => '<tr' + (r.paid_on ? ' style="color:#999"' : "") + '><td><a href="#kz:' + r.id + '"><b>' + esc(r.number) + "</b></a></td><td>" + esc(r.client || "") + "</td>" + (withKdo ? "<td>" + esc(r.kdo || "–") + "</td>" : "")
          + "<td>" + (run(r) ? '<span class="tag warn">rozpracovaná</span>' : '<span class="tag ok">hotová</span>') + "</td>"
          + '<td class="num"' + (r.paid_on ? ' style="text-decoration:line-through"' : "") + ">" + kc(r.amount) + "</td><td>" + (r.claimed_on ? cz(r.claimed_on) : '<span style="color:#aaa">–</span>') + "</td><td>"
          + (r.paid_on ? '<span class="tag ok">' + cz(r.paid_on) + '</span> <button class="btn sm" data-pout="' + r.id + '" data-k="' + r.kind + '" data-on="0">vrátit</button>' : '<button class="btn sm" data-pout="' + r.id + '" data-k="' + r.kind + '" data-on="1">Vyplaceno</button>') + "</td></tr>").join("")
        || '<tr><td colspan="7" class="empty">Nic.</td></tr>')
      + '<tr><td colspan="' + (withKdo ? 4 : 3) + '"><b>Nevyplaceno</b>' + (F === "vse" ? ' <span class="s" style="color:#777">(z toho rozpracované zakázky ' + kc(sum(vis.filter(r => !r.paid_on && run(r)))) + ")</span>" : "") + '</td><td class="num"><b>' + kc(sum(vis.filter(r => !r.paid_on))) + "</b></td><td></td><td></td></tr></tbody></table></div>"; };
  const un = a => sum(a.filter(r => !settled(r)));
  const ord = (Z.orders || []).map(o => Object.assign({}, o, {rest: o.pc != null && +o.invoiced < +o.pc * 0.98 ? Math.round(+o.pc - +o.invoiced / 1.21) : null})).filter(o => o.rest != null || !+o.n_inv);
  const lbl = F === "bezi" ? " – rozpracované zakázky" : F === "hotovo" ? " – hotové zakázky" : "", sub = (k, f) => F === "vse" ? '<br><span>z toho rozpracované ' + kc(unAll(k, f)) + "</span>" : "";
  return '<div class="filters">' + [["vse", "Všechny zakázky"], ["bezi", "Jen rozpracované"], ["hotovo", "Jen hotové"]].map(([k, n]) => '<button class="chipf' + (F === k ? " on" : "") + '" data-odmf="' + k + '">' + n + "</button>").join("") + "</div>"
    + '<div class="kpis"><div class="kpi bad"><b>' + kc(un(odm("HM"))) + '</b><span>nevyplacené odměny HM' + lbl + "</span>" + sub("HM", r => r.kind === "odmena" && r.kdo === "HM") + '</div><div class="kpi bad"><b>' + kc(un(odm("VGJ"))) + '</b><span>nevyplacené odměny VGJ' + lbl + "</span>" + sub("VGJ", r => r.kind === "odmena" && r.kdo === "VGJ") + "</div>"
    + '<div class="kpi bad"><b>' + kc(un(prov)) + '</b><span>nevyplacené provize' + lbl + "</span>" + sub("p", r => r.kind === "provize") + '</div><div class="kpi warn"><b>' + kc(invSum) + '</b><span>neuhrazené faktury klientů (' + openInv.length + ")</span></div></div>"
    + '<p class="more" style="margin-top:-6px">ARMAN zatím neví, co už bylo vyplaceno. U každé osoby zadejte číslo poslední zakázky, do které je vše vyplaceno, a další odškrtávejte tlačítkem „Vyplaceno“. Částky odměn jsou z ekonomiky zakázek.</p>'
    + '<div class="card"><h2>Odměny HM</h2>' + tbl(odm("HM"), "HM") + '</div><div class="card"><h2>Odměny VGJ</h2>' + tbl(odm("VGJ"), "VGJ") + "</div>"
    + '<div class="card"><h2>Provize</h2>' + tbl(prov, "provize", true) + "</div>"
    + '<div class="card"><h2>Neuhrazené faktury klientů</h2><p class="more" style="margin:0 0 8px">Faktury vystavené od 25. 11. 2026 (starší ARMAN neeviduje).</p><div style="overflow:auto"><table class="t"><thead><tr><th>Faktura</th><th>Zakázka</th><th>Klient</th><th class="num">Částka</th><th class="num">Zbývá</th><th>Splatnost</th></tr></thead><tbody>'
      + (openInv.map(i => "<tr><td><b>" + esc(i.number) + "</b></td><td>" + (i.order_id ? '<a href="#kz:' + i.order_id + '">' + esc(i.order) + "</a>" : '<span style="color:#b3261e">bez zakázky</span>') + "</td><td>" + esc(i.order_client || i.client || "") + '</td><td class="num">' + kc(i.total) + '</td><td class="num"><b>' + kc((+i.total || 0) - (+i.paid || 0)) + "</b></td><td" + (i.due_on && i.due_on < tod ? ' style="color:#b3261e;font-weight:700"' : "") + ">" + (i.due_on ? cz(i.due_on) + (i.due_on < tod ? " – po splatnosti" : "") : "–") + "</td></tr>").join("") || '<tr><td colspan="6" class="empty">Vše uhrazeno.</td></tr>')
      + "</tbody></table></div></div>"
    + '<div class="card"><h2>Rozpracované zakázky, které nejsou celé vyfakturované</h2><p class="more" style="margin:0 0 8px">Cena nábytku je bez DPH, faktury s DPH (vč. dopravy a montáže) – „zbývá“ je proto jen odhad nejméně z ceny nábytku.</p><div style="overflow:auto"><table class="t"><thead><tr><th>Zakázka</th><th>Klient</th><th class="num">Cena nábytku bez DPH</th><th class="num">Vyfakturováno s DPH</th><th class="num">Zbývá vyfakturovat ≈ bez DPH</th></tr></thead><tbody>'
      + (ord.map(o => '<tr><td><a href="#kz:' + o.id + '"><b>' + esc(o.number) + "</b></a></td><td>" + esc(o.client || "") + '</td><td class="num">' + (o.pc == null ? "–" : kc(o.pc)) + '</td><td class="num">' + (+o.n_inv ? kc(o.invoiced) : '<span style="color:#b3261e">žádná faktura</span>') + '</td><td class="num"><b>' + (o.rest == null ? "?" : kc(o.rest)) + "</b></td></tr>").join("") || '<tr><td colspan="5" class="empty">Nic.</td></tr>')
      + "</tbody></table></div></div>";
}
function viewPrl() {
  const y = S.prlY || new Date().getFullYear(), R = prlData(y);
  if (!R) return '<div class="card">Načítám prodeje…</div>';
  const ms = R.months || [], od = R.orders || [], tot = ms.reduce((a, x) => a + (+x.czk || 0), 0), tn = ms.reduce((a, x) => a + (+x.orders || 0), 0);
  const yb = [y - 1, y, y + 1].filter(v => v >= 2023 && v <= new Date().getFullYear()).map(v => '<button class="chipf' + (v === y ? " on" : "") + '" data-prly="' + v + '">' + v + "</button>").join(" ");
  const sel = S.prlM || 0;
  // nákup z Itálie v EUR po zakázkách a měsících – jen vedení (AA 22.12.2026)
  const V = ved();
  // při chybě (např. ještě nepřihlášeno) zkusit znovu, max. 3× (AA 22.12.2026)
  S.prlTry = S.prlTry || {p: 0, e: {}};
  ensureSov(V);
  const sovDone = !V || (S.d.sov && typeof S.d.sov === "object");
  if (V && sovDone && !S.d.profit && !profitLoading && S.prlTry.p < 3) { profitLoading = true; S.prlTry.p++; rpc("app_profit").then(pr => { S.d.profit = Array.isArray(pr) ? pr : null; }).catch(() => { S.d.profit = null; }).finally(() => { profitLoading = false; setTimeout(render, S.d.profit ? 0 : 1500); }); }
  const PF = {}; (S.d.profit || []).forEach(z => { PF[z.number] = z; });
  // EXPO nákupy na showhouse (bez reklamací) patří do nákupu z Itálie (AA 22.12.2026, 08132)
  S.d.prlExpo = S.d.prlExpo || {};
  if (V && sovDone && S.d.profit && S.d.prlExpo[y] === undefined && (S.prlTry.e[y] || 0) < 3) { S.d.prlExpo[y] = null; S.prlTry.e[y] = (S.prlTry.e[y] || 0) + 1; rpc("app_obrat_expo", {p_year: y}).then(r => { S.d.prlExpo[y] = Array.isArray(r) ? r : undefined; }).catch(() => { S.d.prlExpo[y] = undefined; }).finally(() => setTimeout(render, S.d.prlExpo[y] ? 0 : 1500)); }
  const EX = V ? (S.d.prlExpo[y] || []).map(e => Object.assign({}, e, {expo: true})) : [];
  const eurO = o => { if (o.expo) return o.nakup_eur == null ? null : +o.nakup_eur; const z = PF[o.number]; return z && z.nakup_eur != null ? +z.nakup_eur : null; };
  const ziskO = o => { if (o.expo) return null; const z = PF[o.number]; return z && z.zisk != null ? +z.zisk : null; };
  const all = od.concat(EX);
  // nákup a zisk měsíce ze stejného zdroje jako Výsledky (zisk = z nového nábytku); dokud nejsou načtené, ukazuje se „…“
  const SM = {}; ((S.d.sov || {}).months || []).filter(r => +r.year === y).forEach(r => { SM[+r.month] = r; });
  const ready = !!((S.d.sov || {}).months), SMok = m => ready ? (SM[m] || {nc_eur: 0, z_czk: 0}) : null;
  const eurM = m => SMok(m) ? +SMok(m).nc_eur || 0 : null;
  const ziskM = m => SMok(m) ? +SMok(m).z_czk || 0 : null;
  const dots = '<span style="color:#999">…</span>';
  const mAll = Array.from({length: 12}, (_, i) => i + 1), numM = new Set(ms.filter(x => x.from_numbers).map(x => x.mo));
  const EUR = v => v == null ? "–" : Math.round(v).toLocaleString("cs-CZ") + " €";
  const mt = '<table class="t"><thead><tr><th>Měsíc</th><th class="num">Prodáno (Kč bez DPH)</th><th class="num">Zakázek</th><th class="num">Čeká na potvrzenku LAGO</th>' + (V ? '<th class="num">Nákup z Itálie vč. EXPO (€)</th><th class="num">Zisk (Kč)</th>' : "") + "</tr></thead><tbody>"
    + Array.from({length: 12}, (_, i) => i + 1).filter(m => y < new Date().getFullYear() || m <= new Date().getMonth() + 1).map(m => { const x = ms.find(z => z.mo === m) || {czk: 0, orders: 0, czk_wait: 0, orders_wait: 0};
      return '<tr class="click' + (sel === m ? " on" : "") + '" data-prlm="' + m + '"><td>' + MESICE[m - 1] + (x.from_numbers ? ' <span class="s" style="color:#999;font-size:11px" title="Součet měsíce je převzatý z přehledu Numbers – stejně jako ve Výsledcích">·&nbsp;Numbers</span>' : "") + '</td><td class="num"><b>' + kc(x.czk) + '</b></td><td class="num">' + x.orders + '</td><td class="num">' + (+x.orders_wait ? kc(x.czk_wait) + " (" + x.orders_wait + ")" : "–") + "</td>" + (V ? '<td class="num">' + (ready ? EUR(eurM(m)) : dots) + '</td><td class="num">' + (ready ? kc(ziskM(m)) : dots) + "</td>" : "") + "</tr>"; }).join("")
    + '<tr><td><b>Celkem ' + y + '</b></td><td class="num"><b>' + kc(tot) + '</b></td><td class="num"><b>' + tn + "</b></td><td></td>" + (V ? '<td class="num"><b>' + (ready ? EUR(mAll.reduce((a, m) => a + eurM(m), 0)) : dots) + '</b></td><td class="num"><b>' + (ready ? kc(mAll.reduce((a, m) => a + ziskM(m), 0)) : dots) + "</b></td>" : "") + "</tr></tbody></table>";
  const list = all.filter(o => !sel || o.month === sel).sort((a, b) => String(a.date).localeCompare(String(b.date)) || String(a.number).localeCompare(String(b.number)));
  const ot = '<table class="t"><thead><tr><th>Objednáno</th><th>Zakázka</th><th>Co</th><th class="num">Kč bez DPH</th>' + (V ? '<th class="num">Nákup (€)</th><th class="num">Zisk (Kč)</th>' : "") + "</tr></thead><tbody>"
    + list.map(o => '<tr class="click" data-go="kz:' + esc(o.number) + '"><td>' + pd(o.date).toLocaleDateString("cs-CZ") + "</td><td><b>" + esc(o.number) + "</b> " + esc(o.client || "") + "</td><td>" + esc((o.spec || "").slice(0, 90)) + '</td><td class="num">' + (o.expo ? '<span class="tag">EXPO – nákup</span>' : kc(o.czk) + (o.closed ? "" : ' <span class="tag warn">čeká na potvrzenku</span>')) + "</td>" + (V ? '<td class="num">' + EUR(eurO(o)) + '</td><td class="num">' + (o.expo ? "–" : ziskO(o) == null ? "–" : kc(ziskO(o))) + "</td>" : "") + "</tr>").join("")
    + (V ? '<tr><td colspan="3"><b>Celkem</b></td><td class="num"><b>' + kc(list.filter(o => !o.expo).reduce((a, o) => a + (+o.czk || 0), 0)) + '</b></td><td class="num"><b>' + EUR(list.reduce((a, o) => a + (eurO(o) || 0), 0)) + '</b></td><td class="num"><b>' + kc(list.filter(o => !o.expo && o.closed).reduce((a, o) => a + (ziskO(o) || 0), 0)) + "</b></td></tr>" : "") + "</tbody></table>";
  // po letech (AA 11.12.2026): součty let vedle sebe
  const cy = new Date().getFullYear(), yrs = [cy - 3, cy - 2, cy - 1, cy].filter(v => v >= 2023);
  // průměr za měsíc (AA 11.12.2026): uzavřené roky /12, letošek jen za ukončené měsíce (běžící měsíc se nepočítá)
  const cm = new Date().getMonth() + 1;
  const yr = yrs.map(v => { const d = prlData(v); if (!(d && d.months)) return {y: v};
    const czk = d.months.reduce((a, x) => a + (+x.czk || 0), 0), n = d.months.reduce((a, x) => a + (+x.orders || 0), 0);
    const done = v === cy ? d.months.filter(x => x.mo < cm) : d.months, k = v === cy ? cm - 1 : 12;
    return {y: v, czk, n, avg: k ? done.reduce((a, x) => a + (+x.czk || 0), 0) / k : null}; });
  const yt = '<div class="card"><h2>Po letech</h2><table class="t"><thead><tr><th>Rok</th><th class="num">Prodáno (Kč bez DPH)</th><th class="num">Průměr za měsíc</th><th class="num">Zakázek</th></tr></thead><tbody>'
    + yr.map(x => '<tr class="click" data-prly="' + x.y + '"><td>' + x.y + (x.y === cy ? " (zatím)" : "") + '</td><td class="num"><b>' + (x.czk == null ? "načítám…" : kc(x.czk)) + '</b></td><td class="num">' + (x.avg == null ? "" : kc(x.avg)) + '</td><td class="num">' + (x.n == null ? "" : x.n) + "</td></tr>").join("") + "</tbody></table>"
    + '<p class="more">Průměr za měsíc: uzavřené roky = rok / 12; letošek = jen ukončené měsíce (leden–' + MESICE[Math.max(cm - 2, 0)] + "), běžící měsíc se nepočítá.</p></div>";
  return '<div class="filters">' + yb + "</div>" + yt
    + '<div class="card"><h2>Prodej nového nábytku LAGO po měsících</h2><p class="more">Cena nábytku LAGO po slevě a po skontu, bez DPH, bez dopravy a montáže. Bez výprodeje, doplňků, spotřebičů, servisu, návrhů a reklamací. Stejná čísla jako stránka Výsledky: do 10/2026 jsou měsíce převzaté z přehledu Numbers, od 11/2026 je počítá ARMAN (měsíc = první žádost o fakturu; do součtu až s potvrzenkou LAGO).</p>' + mt + "</div>"
    + '<div class="card"><h2>' + (sel ? "Zakázky – " + MESICE[sel - 1] + ' <button class="chipf" data-prlm="0">všechny měsíce</button>' : "Zakázky " + y) + "</h2>" + (sel && numM.has(sel) || !sel && numM.size ? '<p class="more">Pozor: u měsíců převzatých z Numbers (do 10/2026) je seznam zakázek níže z ARMANu podle data objednávky a jeho součet se od součtu měsíce může lišit – Numbers počítá zakázku do měsíce podle fakturace.</p>' : "")
    + (list.length ? ot : '<div class="empty">Žádné zakázky.</div>') + "</div>";
}
// Kontrola realizací (AA 7.12.2026): náklady montáž/doprava/sklad/ubytování proti příjmům za D+M; jen LAGO, měsíc podle data faktury
function viewRea() {
  const y = S.reaY || new Date().getFullYear();
  if (!S.d.rea || S.d.rea.year !== y) { if (!S.reaLoading) { S.reaLoading = true; rpc("app_realizace_kontrola", {p_year: y}).then(r => { S.d.rea = r || {year: y}; S.reaLoading = false; if (S.view === "rea") render(); }).catch(e => { S.reaLoading = false; toast("Načtení kontroly se nepovedlo: " + e.message); }); }
    return '<div class="card">Načítám kontrolu realizací…</div>'; }
  const R = S.d.rea, ms = R.months || [], oc = R.open_costs || [], orv = R.open_rev || [], od = R.orders || [];
  const mn = m => { const [a, b] = m.split("-"); return ["leden","únor","březen","duben","květen","červen","červenec","srpen","září","říjen","listopad","prosinec"][+b - 1] + " " + a; };
  const red = v => +v ? '<b style="color:#b3261e">' + kc(v) + "</b>" : kc(0);
  const sum = k => ms.reduce((a, m) => a + (+m[k] || 0), 0);
  const mt = '<table class="t"><thead><tr><th>Měsíc</th><th class="num">Náklady celkem</th><th class="num">u zakázek</th><th class="num">režie</th><th class="num">nerozděleno</th><th class="num">Příjem D+M</th><th class="num">u zakázek</th><th class="num">bez zakázky</th></tr></thead><tbody>'
    + ms.map(m => "<tr><td>" + mn(m.m) + '</td><td class="num">' + kc(m.costs_total) + '</td><td class="num">' + kc(m.costs_alloc) + '</td><td class="num">' + kc(m.costs_rezie) + '</td><td class="num">' + red(m.costs_open) + '</td><td class="num">' + kc(m.rev_total) + '</td><td class="num">' + kc(m.rev_alloc) + '</td><td class="num">' + red(m.rev_open) + "</td></tr>").join("")
    + '<tr><td><b>Celkem</b></td>' + ["costs_total","costs_alloc","costs_rezie","costs_open","rev_total","rev_alloc","rev_open"].map(k => '<td class="num"><b>' + kc(sum(k)) + "</b></td>").join("") + "</tr></tbody></table>";
  const ct = !oc.length ? '<div class="empty">Všechny náklady jsou rozdělené k zakázkám nebo do režie.</div>' : '<table class="t"><thead><tr><th>Datum</th><th>Dodavatel / faktura</th><th>Druh</th><th class="num">Základ</th><th class="num">rozděleno</th><th class="num">návrh</th><th class="num">zbývá</th></tr></thead><tbody>'
    + oc.map(x => '<tr class="click" data-go="v:nak"><td>' + pd(x.issued_on).toLocaleDateString("cs-CZ") + "</td><td><b>" + esc(x.supplier || "") + "</b> " + esc(x.number || "") + "</td><td>" + esc(x.category || "") + '</td><td class="num">' + kc(x.base) + '</td><td class="num">' + kc(x.alloc) + '</td><td class="num">' + kc(x.navrh) + '</td><td class="num">' + red(x.open) + "</td></tr>").join("") + "</tbody></table>";
  const rt = !orv.length ? "" : '<h3>Příjmy za D+M bez zakázky</h3><table class="t"><tbody>' + orv.map(x => "<tr><td>" + pd(x.issued_on).toLocaleDateString("cs-CZ") + "</td><td>faktura " + esc(x.number) + '</td><td class="num">' + red(x.base) + "</td></tr>").join("") + "</tbody></table>";
  const fl = od.filter(o => o.flag), F = S.reaF || "flag", list = F === "flag" ? fl : od;
  const flagTag = f => !f ? "" : '<span class="tag ' + (f === "ztráta" ? "bad" : "warn") + '">' + esc(f) + "</span>";
  const ot = '<table class="t"><thead><tr><th>Zakázka</th><th class="num">Příjem D+M</th><th class="num">Náklady</th><th class="num">Výsledek</th><th></th></tr></thead><tbody>'
    + list.slice(0, 200).map(o => '<tr class="click" data-go="kz:' + esc(o.number) + '"><td><b>' + esc(o.number) + "</b> " + esc(o.client || "") + '</td><td class="num">' + kc(o.rev) + '</td><td class="num">' + kc(o.cost) + '</td><td class="num">' + (+o.result < 0 ? red(o.result) : kc(o.result)) + "</td><td>" + flagTag(o.flag) + "</td></tr>").join("") + "</tbody></table>";
  const yb = [y - 1, y, y + 1].filter(v => v >= 2025 && v <= new Date().getFullYear() + 1).map(v => '<button class="chipf' + (v === y ? " on" : "") + '" data-reay="' + v + '">' + v + "</button>").join(" ");
  return '<div class="filters">' + yb + '</div><div class="card"><h2>Po měsících (podle data faktury, jen LAGO)</h2><p class="more">Náklady = faktury dodavatelů za montáž, dopravu, sklad a ubytování. Sloupec „nerozděleno“ musí být 0.</p>' + mt + "</div>"
    + '<div class="card"><h2>Nerozdělené náklady (' + oc.length + ")</h2>" + ct + rt + "</div>"
    + '<div class="card"><h2>Po zakázkách</h2><div class="filters"><button class="chipf' + (F === "flag" ? " on" : "") + '" data-reaf="flag">Nesrovnalosti (' + fl.length + ')</button><button class="chipf' + (F === "all" ? " on" : "") + '" data-reaf="all">Všechny (' + od.length + ")</button></div>" + ot + (list.length > 200 ? '<div class="more">Zobrazeno 200 z ' + list.length + ".</div>" : "") + "</div>";
}
// Architekti a co jsme pro ně udělali (AA 17.12.2026) – vidí celý tým; bez peněz (provize a odměny jsou jen ve Ziskovosti)
const ARC_KIND = {architrip: "Architrip", den_otevrenych_dveri: "Den otevřených dveří", workshop: "Workshop", vecer: "Večerní akce", media: "Pro média", jine: "Akce"};
const ARC_ROLE = {architekt: "architekt", designer: "designér", klient: "klient", media: "médium", tym: "náš tým", host: "host"};
/* bilance dodání po zakázkách + kontrola, že se faktury za montáže, dopravu, ubytování a sklad někde projevily (AA 18.12.2026) */
const DCAT = {doprava: "Doprava IT", sklad: "Sklad", doprava_cz: "Doprava CZ", montaz: "Práce", ubytovani: "Ubytování", material: "Materiál navíc", viceprace: "Vícepráce JJ", reklamace: "Reklamace"};
function viewDbi() {
  if (!S.d.dbi) { if (!S.dbiLoading) { S.dbiLoading = true; rpc("app_dodani_bilance").then(r => { S.d.dbi = r || {}; S.dbiLoading = false; if (S.view === "dbi") render(); }).catch(e => { S.dbiLoading = false; toast("Načtení se nepovedlo: " + e.message); }); }
    return '<div class="card">Načítám bilanci dodání…</div>'; }
  const D = S.d.dbi, y = S.dbiYear || String(new Date().getFullYear());
  const all = (D.orders || []).filter(o => y === "vse" || String(o.od || "").slice(0, 4) === y);
  const N = v => +v || 0, Kc = v => kc(Math.round(N(v))), col = v => N(v) < 0 ? "color:var(--bad)" : N(v) > 0 ? "color:var(--ok)" : "";
  const T = k => all.reduce((a, o) => a + N(o[k]), 0);
  const sb = T("std_inc") - T("std_cost"), vb = T("vp_inc") - T("vp_cost");
  const noCost = all.filter(o => N(o.std_inc) > 0 && N(o.std_cost) === 0);
  const ner = (D.nerozdeleno || []).map(v => ({...v, zbyva: N(v.base_czk) - N(v.rozdeleno)})).filter(v => v.zbyva > 0.5);
  const years = ["2026", "2025", "vse"];
  return '<div class="card"><div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center"><b>Rok zakázky:</b>' + years.map(x => '<button class="btn sm' + (x === y ? " dark" : "") + '" data-dbiy="' + x + '">' + (x === "vse" ? "vše" : x) + "</button>").join("") + "</div>"
    + '<div class="kpis" style="margin-top:10px">'
    + [["Standardní dodání – příjem", Kc(T("std_inc"))], ["Standardní dodání – náklady", Kc(T("std_cost"))], ["Bilance standard", '<em style="font-style:normal;' + col(sb) + '">' + Kc(sb) + "</em>"],
       ["Vícepráce – příjem", Kc(T("vp_inc"))], ["Vícepráce – náklady", Kc(T("vp_cost"))], ["Bilance vícepráce", '<em style="font-style:normal;' + col(vb) + '">' + Kc(vb) + "</em>"],
       ["Celková bilance dodání", '<em style="font-style:normal;' + col(sb + vb) + '">' + Kc(sb + vb) + "</em>"]].map(([a, b]) => '<div class="kpi"><b>' + b + "</b><span>" + a + "</span></div>").join("") + "</div></div>"
    + '<div class="card"><h2>Kontrola – náklady na dodání, které se zatím nikde neprojevily <span class="cnt">' + ner.length + "</span></h2>"
    + (ner.length ? '<table class="t"><tr><th>Dodavatel</th><th>Faktura</th><th>Druh</th><th class="num">Základ</th><th class="num">Rozděleno</th><th class="num">Zbývá</th></tr>' + ner.map(v => '<tr class="click" data-go="nak"><td>' + esc(v.supplier || "") + "</td><td>" + esc(v.number || "") + (v.issued_on ? " · " + cz(v.issued_on) : "") + "</td><td>" + esc(DCAT[v.category] || v.category) + '</td><td class="num">' + Kc(v.base_czk) + '</td><td class="num">' + Kc(v.rozdeleno) + '</td><td class="num" style="color:var(--bad);font-weight:600">' + Kc(v.zbyva) + "</td></tr>").join("") + "</table>" : '<div class="empty">✓ Všechny faktury za montáže, dopravu, ubytování a sklad jsou rozdělené do zakázek.</div>')
    + ((D.rezie || []).length ? '<div class="more" style="margin-top:8px">V režii (letos): ' + D.rezie.map(v => esc(v.supplier + " " + (v.number || "") + " " + kc(v.base_czk))).join(" · ") + ' <span class="sub">– do režie patří jen stálý nájem skladu</span></div>' : "")
    + (noCost.length ? '<div class="more" style="margin-top:8px;color:var(--bad)">Příjem za dodání bez jakýchkoli nákladů (' + noCost.length + "): " + noCost.map(o => '<a href="#" data-go="kz:' + o.id + '">' + esc(o.number) + "</a>").join(", ") + "</div>" : "") + "</div>"
    + '<div class="card"><h2>Zakázky <span class="cnt">' + all.length + '</span></h2><table class="t"><tr><th>Zakázka</th><th class="num">Příjem std.</th><th class="num">Náklady std.</th><th class="num">Bilance std.</th><th class="num">Vícepráce příjem</th><th class="num">Vícepráce náklad</th><th class="num">Celkem</th><th>Pozn.</th></tr>'
    + all.map(o => { const b1 = N(o.std_inc) - N(o.std_cost), b2 = N(o.vp_inc) - N(o.vp_cost), cats = Object.entries(o.cats || {}).map(([k, v]) => (DCAT[k] || k) + " " + kc(v)).join(", ");
        return '<tr class="click" data-go="kz:' + o.id + '"><td><b>' + esc(o.number) + "</b> " + esc(o.client_label || "") + '</td><td class="num">' + Kc(o.std_inc) + '</td><td class="num" title="' + esc(cats) + '">' + Kc(o.std_cost) + '</td><td class="num" style="' + col(b1) + '">' + Kc(b1) + '</td><td class="num">' + Kc(o.vp_inc) + '</td><td class="num">' + Kc(o.vp_cost) + '</td><td class="num" style="font-weight:600;' + col(b1 + b2) + '">' + Kc(b1 + b2) + "</td><td>"
          + [N(o.std_inc) > 0 && !N(o.std_cost) ? '<span class="tag bad">chybí náklady</span>' : "", N(o.navrh) ? '<span class="tag warn">návrhy ' + Kc(o.navrh) + "</span>" : "", N(o.k_fakturaci) ? '<span class="tag warn">vyfakturovat ' + Kc(o.k_fakturaci) + "</span>" : ""].join(" ") + "</td></tr>"; }).join("") + "</table></div>";
}
function viewArc() {
  if (!S.d.arc) { if (!S.arcLoading) { S.arcLoading = true; rpc("app_architects").then(r => { S.d.arc = r || {events: [], orgs: []}; S.arcLoading = false; if (S.view === "arc") render(); }).catch(e => { S.arcLoading = false; toast("Načtení se nepovedlo: " + e.message); }); }
    return '<div class="card">Načítám architekty…</div>'; }
  const D = S.d.arc, ev = D.events || [], orgs = D.orgs || [];
  const fd = (a, b) => { const x = pd(a); let t = x.getDate() + ". " + (x.getMonth() + 1) + "."; if (b) { const y = pd(b); t = x.getDate() + ".–" + y.getDate() + ". " + (y.getMonth() + 1) + "."; } return t + " " + x.getFullYear(); };
  const pros = g => ["architekt", "designer"].includes(g.role);
  // účasti po studiích (architekti z adresáře ARMANu)
  const byOrg = {};
  for (const e of ev) for (const g of e.guests) if (g.org_id) (byOrg[g.org_id] = byOrg[g.org_id] || new Map()).set(e.id, e);
  const withOrders = orgs.filter(o => (o.orders || []).length).length;
  const ppl = new Set(); ev.forEach(e => e.guests.filter(pros).forEach(g => ppl.add(fold(g.studio || g.name))));
  let h = '<div class="kpis"><div class="kpi"><b>' + ev.length + '</b><span>akcí pro architekty</span></div><div class="kpi"><b>' + ppl.size + '</b><span>architektů a studií oslovených na akcích</span></div><div class="kpi"><b>' + withOrders + '</b><span>architektů s naší zakázkou</span></div></div>';
  // 1) co jsme pro architekty udělali – časová osa
  h += '<div class="card"><h2>Co jsme pro architekty udělali</h2><p class="more" style="padding:0 0 8px">Akce v LAGO showhouse Praha, v Itálii a pro média. U každé akce rozbalte seznam pozvaných / účastníků.</p>';
  let lastY = "";
  for (const e of ev) {
    const y = String(e.day).slice(0, 4);
    if (y !== lastY) { h += '<h3 style="margin:14px 0 6px">' + y + "</h3>"; lastY = y; }
    const ar = e.guests.filter(pros), oth = e.guests.filter(g => !pros(g));
    const studios = [...new Set(ar.map(g => g.studio || g.name))];
    h += '<div style="border-top:1px solid var(--line);padding:10px 0"><div><span class="tag">' + esc(ARC_KIND[e.kind] || "Akce") + "</span><b>" + esc(e.title) + '</b> <span class="more" style="padding:0">· ' + esc(fd(e.day, e.day_to)) + (e.place ? " · " + esc(e.place) : "") + (e.capacity ? " · kapacita " + e.capacity : "") + "</span></div>"
      + (e.note ? '<div class="more" style="padding:4px 0 0">' + esc(e.note) + "</div>" : "")
      + (studios.length ? '<div style="margin-top:6px;font-size:13px">' + studios.slice(0, 40).map(esc).join(" · ") + (studios.length > 40 ? " … a dalších " + (studios.length - 40) : "") + "</div>" : "")
      + (e.guests.length ? '<details style="margin-top:6px"><summary class="more" style="cursor:pointer;padding:0">Seznam (' + e.guests.length + (ar.length && oth.length ? ", z toho architekti a designéři " + ar.length : "") + ')</summary><table class="t" style="margin-top:6px"><thead><tr><th>Jméno</th><th>Studio</th><th>Kdo</th><th>Kontakt</th><th>Poznámka</th></tr></thead><tbody>'
        + e.guests.map(g => "<tr><td>" + esc(g.name) + (g.plus ? " <b>+" + g.plus + "</b>" : "") + "</td><td>" + esc(g.studio || "") + "</td><td>" + esc(ARC_ROLE[g.role] || g.role) + '</td><td style="white-space:nowrap">' + (g.email ? '<a href="mailto:' + esc(g.email) + '">' + esc(g.email) + "</a>" : "") + (g.phone ? "<br>" + esc(g.phone) : "") + "</td><td>" + esc([g.invited_by && "zve " + g.invited_by, g.project, g.note].filter(Boolean).join(" · ")) + "</td></tr>").join("")
        + "</tbody></table></details>" : "")
      + "</div>";
  }
  h += "</div>";
  // 2) architekti se zakázkami
  const rows = orgs.map(o => ({o, n: (o.orders || []).length, ev: [...(byOrg[o.id] || new Map()).values()]})).sort((a, b) => b.n - a.n || b.ev.length - a.ev.length || a.o.name.localeCompare(b.o.name, "cs"));
  h += '<div class="card"><h2>Architekti, se kterými spolupracujeme</h2><p class="more" style="padding:0 0 8px">Adresář architektů v ARMANu: zakázky přes ně a akce, kterých se zúčastnili nebo na které byli pozváni.</p><table class="t"><thead><tr><th>Architekt / studio</th><th class="num">Zakázek</th><th>Poslední zakázky</th><th>Akce</th></tr></thead><tbody>'
    + rows.map(({o, n, ev}) => "<tr><td><b>" + esc(o.name) + "</b>" + (o.leads ? ' <span class="tag ok">' + o.leads + " rozpracováno</span>" : "") + '</td><td class="num">' + (n || "–") + "</td><td>"
      + (o.orders || []).slice(0, 3).map(z => '<a href="#kz:' + esc(z.number) + '" data-go="kz:' + esc(z.number) + '">' + esc(z.number) + "</a> " + esc(z.client || "")).join("<br>")
      + "</td><td>" + ev.sort((a, b) => a.day < b.day ? 1 : -1).map(e => '<span class="tag" title="' + esc(e.title) + '">' + esc((ARC_KIND[e.kind] || "Akce") + " " + String(e.day).slice(0, 4)) + "</span>").join(" ") + "</td></tr>").join("")
    + "</tbody></table></div>";
  return h;
}

function viewSold() {
  if (!S.d.sold) { if (!S.soldLoading) { S.soldLoading = true; rpc("app_sold_items").then(r => { S.d.sold = r || []; S.soldLoading = false; if (S.view === "sold") render(); }).catch(e => { S.soldLoading = false; toast("Načtení prodejů se nepovedlo: " + e.message); }); }
    return '<div class="card">Načítám prodeje…</div>'; }
  const F = S.sf = Object.assign({q: "", ty: "", st: "", ki: "prodej", y: "", m: ""}, S.sf || {});
  const all = S.d.sold, words = fold(F.q).split(/\s+/).filter(Boolean);
  const rows = all.filter(r => (!F.ty || r.ty === F.ty) && (!F.st || r.st === F.st) && (!F.ki || r.ki === F.ki) && (!F.y || soldYear(r) === F.y) && (!F.m || (F.m === "-" ? !r.m : r.m === F.m))
    && (!words.length || words.every(w => fold([r.t, r.m, r.ty, r.c, r.n, r.oc, r.cd, r.r].join(" ")).includes(w))));
  const types = [...new Set(all.map(r => r.ty).filter(Boolean))].sort((a, b) => a.localeCompare(b, "cs"));
  const years = [...new Set(all.map(soldYear).filter(Boolean))].sort().reverse();
  const sel = (k, opts, lbl) => '<select data-soldsel="' + k + '" style="height:32px;border-radius:999px;border:1px solid #d8d8d3;padding:0 10px;background:#fff"><option value="">' + lbl + "</option>" + opts.map(([v, n]) => '<option value="' + esc(v) + '"' + (F[k] === v ? " selected" : "") + ">" + esc(n) + "</option>").join("") + "</select>";
  const chip = (k, v, n) => '<button class="chipf' + (F[k] === v ? " on" : "") + '" data-sold="' + k + "=" + v + '">' + n + "</button>";
  // souhrn po modelech
  const bym = {};
  for (const r of rows) { const key = (r.m || "(model neurčen)") + "|" + (r.ty || ""); const x = bym[key] = bym[key] || {m: r.m, ty: r.ty, q: 0, o: new Set(), d: "", b: 0}; x.q += +r.q || 0; x.o.add(r.k); const d = r.d || soldYear(r); if (d > x.d) x.d = d; if (r.st === "b") x.b++; }
  const sum = Object.values(bym).sort((a, b) => b.o.size - a.o.size || b.q - a.q);
  const fmtD = d => !d ? "" : d.length > 4 ? pd(d).toLocaleDateString("cs-CZ") : d;
  const sumT = '<table class="t"><thead><tr><th>Model</th><th>Typ</th><th class="num">Zakázek</th><th class="num">Kusů / dílů</th><th>Naposledy</th></tr></thead><tbody>'
    + sum.slice(0, 60).map(x => '<tr class="click" data-sold="m=' + esc(x.m || "-") + '"><td><b>' + esc(x.m || "(model neurčen)") + "</b>" + (x.b ? ' <span class="tag warn">' + x.b + " ve výrobě</span>" : "") + "</td><td>" + esc(x.ty || "") + '</td><td class="num">' + x.o.size + '</td><td class="num">' + x.q + "</td><td>" + esc(fmtD(x.d)) + "</td></tr>").join("")
    + "</tbody></table>" + (sum.length > 60 ? '<div class="more">… a dalších ' + (sum.length - 60) + " modelů – zúžte hledání.</div>" : "");
  // detail po zakázkách
  const byo = {};
  for (const r of rows) { const x = byo[r.k] = byo[r.k] || {n: r.n, c: r.c, d: r.d, y: soldYear(r), p: r.p, st: r.st, oc: new Set(), it: []}; if (r.oc) x.oc.add(r.oc); x.it.push(r); if (r.d && (!x.d || r.d > x.d)) x.d = r.d; if (r.st === "b") x.st = "b"; }
  const ord = Object.values(byo).sort((a, b) => (b.d || b.y || "") < (a.d || a.y || "") ? -1 : 1);
  const detT = '<table class="t"><thead><tr><th>Kdy</th><th>Zakázka / klient</th><th>Co (ks)</th><th>Stav</th></tr></thead><tbody>'
    + ord.slice(0, 150).map(o => '<tr' + (o.n ? ' class="click" data-go="kz:' + esc(o.n) + '"' : "") + '><td style="white-space:nowrap">' + esc(o.d ? pd(o.d).toLocaleDateString("cs-CZ") : (o.p || "")) + "</td><td><b>" + esc(o.n || "") + "</b> " + esc(o.c || "") + '<div class="more" style="padding:0">' + esc([...o.oc].join(", ")) + "</div></td><td>"
      + o.it.map(r => esc((r.t || r.m || "").slice(0, 90)) + (r.q > 1 ? " <b>× " + r.q + "</b>" : "") + (r.r ? ' <span class="more" style="padding:0">· ' + esc(r.r) + "</span>" : "")).join("<br>")
      + "</td><td>" + (o.st === "b" ? '<span class="tag warn">ve výrobě / běží</span>' : '<span class="tag ok">hotovo</span>') + "</td></tr>").join("")
    + "</tbody></table>" + (ord.length > 150 ? '<div class="more">Zobrazeno 150 nejnovějších z ' + ord.length + " zakázek – zúžte hledání.</div>" : "");
  const nb = rows.filter(r => r.st === "b").length;
  return '<div class="filters"><input id="sold-q" placeholder="Hledat produkt, model, klienta, kód… (např. Sand)" value="' + esc(F.q) + '" style="flex:1;min-width:220px;height:36px;border:1px solid #d8d8d3;border-radius:9px;padding:0 12px">'
    + sel("ty", types.map(t => [t, t]), "Všechny typy") + sel("y", years.map(y => [y, y]), "Všechny roky") + "</div>"
    + '<div class="filters">' + chip("st", "", "Hotové i ve výrobě") + chip("st", "h", "Hotové") + chip("st", "b", "Ve výrobě / běží")
    + '<span style="width:14px"></span>' + chip("ki", "prodej", "Prodej klientům") + chip("ki", "expo", "Showhouse (EXPO)") + chip("ki", "ciziho_vyrobce", "Cizí výrobci") + chip("ki", "", "Vše")
    + (F.m ? ' <button class="chipf on" data-sold="m=">Model: ' + esc(F.m === "-" ? "neurčen" : F.m) + " ✕</button>" : "") + "</div>"
    + '<div class="kpis"><div class="kpi"><b>' + ord.length + '</b><span>zakázek</span></div><div class="kpi"><b>' + rows.reduce((a, r) => a + (+r.q || 0), 0) + '</b><span>kusů / dílů</span></div><div class="kpi warn"><b>' + nb + '</b><span>položek ve výrobě / běží</span></div></div>'
    + (F.m ? "" : '<div class="card"><h2>Podle modelů <span class="cnt">' + sum.length + '</span></h2><div class="more" style="padding:0 0 8px">Klikněte na model pro seznam zakázek. U sedaček a systémů z potvrzenek LAGO se počítají jednotlivé díly – rozhodující je počet zakázek.</div>' + sumT + "</div>")
    + '<div class="card"><h2>Zakázky – nejnovější nahoře <span class="cnt">' + ord.length + "</span></h2>" + detT + "</div>"
    + '<div class="more">Zdroj: potvrzenky z portálu LAGO a tabulka zakázek od roku 2018; servisní objednávky nejsou zahrnuté.</div>';
}

/* ---------- vložené části z původního ARMANu ---------- */
const frame = (tab, extra, sec) => '<div class="fwrap"><div class="floading">Načítám…</div><iframe class="frame" onload="setTimeout(()=>this.previousElementSibling&&this.previousElementSibling.remove(),2500)" src="../?embed=' + encodeURIComponent(tab) + (extra || "") + (sec && sec !== "lago" ? "&sec=" + sec : "") + '&v=' + BUILD + '" title="ARMAN"></iframe></div>';
function openDlg(title, tab, extra) {
  $("#dlg-body").innerHTML = '<div class="dlg-h"><b>' + esc(title) + '</b><button class="btn" id="dlg-x">Zavřít</button></div><div class="dlg-c">' + frame(tab, extra).replace('class="frame"', 'style="width:100%;height:100%;border:0"').replace('class="fwrap"', 'class="fwrap" style="height:100%"') + "</div>";
  $("#dlg-x").onclick = () => { $("#dlg").close(); refresh(); };
  $("#dlg").showModal();
}


/* vložený původní ARMAN se načte jen jednou; další kliknutí jen přepnou záložku (AA 1.12.2026: „proč se to tak dlouho načítá“) */
function showEmbed(tab, sec) {
  $("#view-root").hidden = true; const host = $("#fr-host"); host.hidden = false;
  const f = host.querySelector("iframe"), w = f && f.contentWindow;
  try {
    const A = w && w.ARMAN, st = A && A.state;
    if (st && st.me) {
      const sc = sec || "lago";
      if (st.sec !== sc) { st.sec = sc; if (sc === "airlux") st.sof = Object.assign({}, st.sof || {}, {b: "air-lux"}); else if (st.sof && st.sof.b === "air-lux") st.sof = Object.assign({}, st.sof, {b: ""}); }
      const b = w.document.getElementById("t-" + tab);
      if (b) {
        b.click(); if (st.tab !== tab) { st.tab = tab; A.render(); }
        if (Date.now() - (w.__armanLoaded || 0) > 60000) { w.__armanLoaded = Date.now(); A.load().then(() => A.render()).catch(() => {}); }
        return;
      }
    }
  } catch (e) {}
  host.innerHTML = frame(tab, "", sec);
  const nf = host.querySelector("iframe"); nf.addEventListener("load", () => { try { nf.contentWindow.__armanLoaded = Date.now(); } catch (e) {} }, {once: true});
}




// telefon a e-mail v kontaktu jako odkazy (na mobilu rovnou volat / psát) – AA 2.12.2026
function linkify(t) {
  return esc(t).replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, m => '<a href="mailto:' + m + '">' + m + "</a>")
    .replace(/(\+?\d[\d  ]{7,15}\d)/g, m => { const n = m.replace(/[^\d+]/g, ""); return n.length >= 9 ? '<a href="tel:' + n + '">' + m + "</a>" : m; });
}

/* ---------- podklad k faktuře po montáži (Tereza upraví → Martina) ---------- */
function invReqText(o) {
  const n = o.notes || "", pr = ((S.d.am || {}).proto || {})[o.id] || {};
  const dm = n.match(/doprav\S*\s*(?:\/|\+|a)?\s*montá\S*\s*([\d][\d.\s]*,-?\s*Kč[^,;]*)/iu);
  const fa = ((S.d.fa || {})[o.id] || []).filter(f => f.kind === "zalohova");
  const mt = ((S.d.mont || {})[o.id] || []).map(x => x.day).sort(), last = o.pickup ? o.pickup_on : mt[mt.length - 1];
  return "Dobrý den, Martino,\n\nprosím o vystavení faktury k objednávce č. " + o.number + (o.pickup ? " (vyzvednuto " : o.no_install ? " (doručeno " : " (montáž hotová ") + (last ? cz(last) : "") + ").\n\n"
    + "FA údaje: " + (pr.client || o.client_label || "[doplnit]") + (pr.address ? ", " + pr.address : "") + "\n"
    + (dm ? "doprava a montáž: " + dm[1].trim() + "\n" : o.pickup ? "" : "doprava a montáž: [doplnit] Kč bez DPH\n")
    + "doplatek za zboží: [doplnit / není]\n"
    + (fa.length ? "zálohy: " + fa.map(f => { const x = (((S.d.pp || {})[o.id] || {}).inv || []).find(i => i.number === f.number); return "ZF " + f.number + (x && +x.total ? " (" + kc(x.total) + (x.paid ? ", uhrazeno" : ", NEUHRAZENO") + ")" : ""); }).join(", ") + " – odečíst\n" : "")
    + "splatnost: " + (x => x.getDate() + "." + (x.getMonth() + 1) + "." + x.getFullYear())(addD(today(), 7)) + "\n\nDěkuji Vám a s pozdravem";
}
function showInvReq(id) {
  const o = ORD(id); if (!o) return;
  $("#dlg-body").innerHTML = '<div class="dlg-h"><b>Podklad k faktuře – ' + esc(o.number + " " + (o.client_label || "")) + '</b><button class="btn" id="dlg-x">Zavřít</button></div><div class="dlg-c" style="padding:16px 18px">'
    + '<dl class="kv"><dt>Komu</dt><dd>martina@arnold.cz</dd><dt>Předmět</dt><dd id="ir-subj">Objednávka č. ' + esc(o.number) + ' - faktura</dd></dl>'
    + '<textarea id="ir-text" style="width:100%;min-height:280px;margin-top:10px;border:1px solid #d6d6d2;border-radius:10px;padding:12px;font:12pt Helvetica,Arial,sans-serif">' + esc(invReqText(o)) + "</textarea>"
    + '<div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap"><button class="btn dark" id="ir-open">Otevřít v poště</button><button class="btn" id="ir-done">Odesláno – hotovo</button></div>'
    + '<p class="more">Doplňte a zkontrolujte částky ([doplnit]). „Otevřít v poště“ připraví e-mail Martině – odešlete sami. Po odeslání klikněte „Odesláno – hotovo“ a zakázka z Mého dne zmizí. ARMAN nic neodesílá.</p></div>';
  $("#dlg").showModal();
  $("#dlg-x").onclick = () => $("#dlg").close();
  $("#ir-open").onclick = () => { if (/\[doplnit/.test($("#ir-text").value) && !confirm("V textu je ještě [doplnit]. Otevřít i tak?")) return;
    location.href = "mailto:martina@arnold.cz?subject=" + encodeURIComponent($("#ir-subj").textContent) + "&body=" + encodeURIComponent($("#ir-text").value.replace(/\n/g, "\r\n")); };
  $("#ir-done").onclick = async () => { const {error} = await sb.from("invoice_requests").upsert({client_order_id: id, body: $("#ir-text").value, sent_at: new Date().toISOString()});
    if (error) { toast("Nepovedlo se: " + error.message); return; } $("#dlg").close(); toast("Zapsáno – podklad k faktuře odeslán."); refresh(); };
}

/* ---------- stav zakázky pro klienta (AA 2.12.2026): koncept do info@lago.cz, uloží automat (Podpis #3), nic se neodesílá ---------- */
function clientStatus(o) {
  const d = S.d, id = o.id, tod = iso(today());
  const DN = ["neděle", "pondělí", "úterý", "středa", "čtvrtek", "pátek", "sobota"];
  const full = x => { const t = pd(x); return DN[t.getDay()] + " " + t.getDate() + ". " + (t.getMonth() + 1) + ". " + t.getFullYear(); };
  const dd = x => { const t = pd(x); return t.getDate() + ". " + (t.getMonth() + 1) + ". " + t.getFullYear(); };
  const lbl = o.client_label || "";
  const m = lbl.match(/\bp[ií]\.?\s+(?:(?:Ing|Mgr|MUDr|JUDr|Bc)\.\s+)*([A-ZÁČĎÉĚÍŇÓŘŠŤÚŮÝŽ][^\s,\/]+)/);
  const hi = m ? "Dobrý den paní " + m[1] + "," : "Dobrý den,";
  const mt = ((d.mont || {})[id] || []).map(x => x.day).sort(), next = mt.find(x => x >= tod);
  const sup = (d.sup || {})[id] || [], allIn = sup.length && sup.every(x => x.delivered);
  const ocs = new Set(((o.lago_oc_refs) || []).map(x => String(x).replace(/^0+/, "")));
  const zv = (typeof Z === "function" ? Z().zav : []).filter(z => Z().zoc.some(r => r.zavoz_id === z.id && ocs.has(String(r.oc).replace(/^0+/, ""))))
    .sort((a, b) => (b.loading_date || "") < (a.loading_date || "") ? -1 : 1)[0];
  const L = [];
  if (o.spec) L.push("- objednané zboží: " + o.spec);
  if (allIn || (zv && zv.status === "ve_skladu")) L.push("- zboží je " + (allIn ? "kompletně " : "") + "na skladě v Praze");
  else if (zv && zv.status === "nalozeno") L.push("- zboží bylo naloženo v Itálii " + dd(zv.loading_date) + (zv.unloading_by ? ", do skladu v Praze dorazí do " + dd(zv.unloading_by) : " a je na cestě do Prahy"));
  else if (o.loading_weeks) L.push("- výroba v LAGO probíhá, nakládka v Itálii je plánovaná na týden " + o.loading_weeks);
  else L.push("- objednávka je zadaná ve výrobě LAGO, termín nakládky Vám upřesníme");
  if (o.pickup) L.push(o.pickup_on ? "- vyzvednutí ve skladu: " + full(o.pickup_on) : "- termín vyzvednutí ve skladu s Vámi domluvíme, jakmile bude zboží na skladě");
  else if (next) L.push((o.no_install ? "- doprava: " : "- montáž: ") + full(next) + (mt.length > 1 ? " (" + mt.filter(x => x >= tod).length + " dny)" : ""));
  else if (!o.no_delivery) L.push(o.no_install ? "- termín dopravy Vám navrhneme, jakmile bude zboží na skladě" : "- termín dopravy a montáže Vám navrhneme, jakmile bude zboží na skladě");
  const text = hi + "\n\nposíláme Vám aktuální stav Vaší objednávky č. " + o.number + ":\n\n" + L.join("\n") + "\n\nV případě dotazů jsme Vám k dispozici.";
  const mail = ((o.client_contact || "").match(/[\w.+-]+@[\w-]+(\.[\w-]+)+/) || [""])[0];
  return {to: mail, subject: "Stav Vaší objednávky č. " + o.number + " – LAGO showhouse Praha", text};
}
function showClientStatus(id) {
  const o = ORD(id); if (!o) return; const c = clientStatus(o);
  const prev = ((S.d.odr || {})[id] || []);
  $("#dlg-body").innerHTML = '<div class="dlg-h"><b>Stav zakázky ' + esc(o.number) + ' pro klienta</b><button class="btn" id="dlg-x">Zavřít</button></div><div class="dlg-c" style="padding:16px 18px">'
    + '<div style="display:grid;grid-template-columns:90px 1fr;gap:8px;align-items:center"><span class="more" style="padding:0">Komu</span><input id="cs-to" value="' + esc(c.to) + '" placeholder="e-mail klienta" style="height:34px;border:1px solid #d6d6d2;border-radius:8px;padding:0 10px">'
    + '<span class="more" style="padding:0">Předmět</span><input id="cs-subj" value="' + esc(c.subject) + '" style="height:34px;border:1px solid #d6d6d2;border-radius:8px;padding:0 10px"></div>'
    + '<textarea id="cs-text" style="width:100%;min-height:260px;margin-top:10px;border:1px solid #d6d6d2;border-radius:10px;padding:12px;font:12pt Helvetica,Arial,sans-serif">' + esc(c.text) + "</textarea>"
    + '<div style="display:flex;gap:8px;margin-top:12px"><button class="btn dark" id="cs-save">Uložit do Konceptů info@lago.cz</button></div>'
    + '<p class="more">Text upravte podle potřeby. Podpis LAGO STORE Praha a „Děkuji Vám a s pozdravem“ doplní ARMAN sám. Koncept bude do hodiny v info@lago.cz → Koncepty – zkontrolujete a odešlete sami. ARMAN nic neodesílá.</p>'
    + (prev.length ? '<p class="more">Dříve připravené: ' + prev.slice(0, 5).map(x => esc(cz(x.at.slice(0, 10))) + (x.saved ? " (v Konceptech)" : " (čeká na uložení)")).join(", ") + "</p>" : "") + "</div>";
  $("#dlg").showModal();
  $("#dlg-x").onclick = () => $("#dlg").close();
  $("#cs-save").onclick = async () => { const b = $("#cs-save"); b.disabled = true;
    const {error} = await sb.rpc("app_queue_draft", {p_order: id, p_to: $("#cs-to").value, p_subject: $("#cs-subj").value, p_text: $("#cs-text").value});
    if (error) { toast("Nepovedlo se: " + error.message); b.disabled = false; return; }
    $("#dlg").close(); toast("Připraveno – koncept bude do hodiny v info@lago.cz → Koncepty."); refresh(); };
}

/* ---------- směrování ---------- */
const TITLES = Object.fromEntries(MENU.map(m => [m[0], m[1]]));
function render() {
  drawNav();
  const v = S.view, m = MENU.find(x => x[0] === v);
  $("#title").textContent = v === "kz" ? "Karta zakázky" : v === "zv" ? "Závoz z Itálie" : TITLES[v] || "ARMAN";
  $("#q").style.display = ["zak", "kz", "den"].includes(v) ? "" : "none";
  if (m && ved() && secOf(m) !== curSec()) { S.sec = secOf(m); try { localStorage.setItem("arman-sec", S.sec); } catch (e) {} drawNav(); }
  let h;
  if (v === "den") h = viewDen();
  else if (v === "zak") h = viewZak();
  else if (v === "kz") h = viewKarta(S.kz);
  else if (v === "pla") h = viewPla();
  else if (v === "zav") h = viewZav();
  else if (v === "zv") h = viewZv(S.zv);
  else if (v === "mkt") h = viewMkt();
  else if (v === "sold") h = viewSold();
  else if (v === "arc") h = viewArc();
  else if (v === "dbi") h = viewDbi();
  else if (v === "prl") h = viewPrl();
  else if (v === "odm") h = viewOdm();
  else if (v === "rea") h = ved() ? viewRea() : viewDen();
  else if (v === "ost") h = '<div class="card"><h2>Ostatní</h2><div class="empty">Sekce je připravená. Napište, co v ní má být (zakázky, rozpočty, dokumenty, termíny…), a doplníme ji.</div></div>';
  else if (m && m[4]) { showEmbed(m[4], secOf(m)); return; }
  else h = viewDen();
  $("#fr-host").hidden = true; $("#view-root").hidden = false;
  $("#view-root").innerHTML = h;
}
function go(target) {
  if (!target) return;
  if (target.startsWith("kz:")) { S.view = "kz"; S.kz = target.slice(3); location.hash = "kz:" + S.kz; render(); scrollTo(0, 0); return; }
  if (target.startsWith("zv:")) { S.view = "zv"; S.zv = target.slice(3); location.hash = "zv:" + S.zv; render(); scrollTo(0, 0); return; }
  if (target.startsWith("claimok:")) {   // vedení odsouhlasí vyúčtování odměn → zmizí z „ke kontrole“ (AA 12.12.2026)
    const id = target.slice(8);
    sb.from("arch_reward_claims").update({approved_at: new Date().toISOString()}).eq("id", id).select("id").then(r => {
      if (r.error || !(r.data || []).length) return toast("Nepodařilo se uložit: " + ((r.error && r.error.message) || "bez oprávnění"));
      const c = (S.d.claims || []).find(x => x.id === id); if (c) c.approved_at = new Date().toISOString();
      toast("Vyúčtování odsouhlaseno."); render();
    });
    return;
  }
  if (target.startsWith("v:")) {
    const p = target.slice(2).split(":");
    if (p[0] === "costs") return openDlg("Dodání: náklady + příjmy", "orders", "&open=" + p[1] + "&act=costs");
    if (p[0] === "proto") return openDlg("Předávací protokol", "orders", "&open=" + p[1] + "&act=protokol");
    if (p[0] === "mont") return openDlg((ORD(p[1]) || {}).no_install ? "Termín dopravy" : "Termín montáže", "orders", "&open=" + p[1] + "&act=montaz");   // z karty zakázky, zapisuje do kalendáře (AA 17.12.2026)
    if (p[0] === "zakold") return openDlg("Upravit zakázku", "orders", "&open=" + p[1] + "&act=edit");   // rovnou formulář této zakázky (AA 11.12.2026)
    if (p[0] === "new") return openDlg("Nová zakázka", "orders", "&act=new");   // rovnou formulář nové zakázky (AA 11.12.2026)
    if (p[0] === "nak" || p[0] === "nav") return openDlg(TITLES[p[0]], p[0] === "nak" ? "inv" : "nav", "");
    S.view = p[0]; location.hash = p[0]; render(); scrollTo(0, 0); return;
  }
}
async function refresh() { try { await load(); render(); } catch (e) { toast("Obnovení se nepovedlo: " + (e.message || e)); } }

document.addEventListener("click", async e => {
  if (typeof zavClick === "function" && zavClick(e)) return;
  const a = e.target.closest("[data-v]"); if (a) { e.preventDefault(); S.view = a.dataset.v; location.hash = S.view; $("#side").classList.remove("open"); render(); scrollTo(0, 0); return; }
  const op = e.target.closest("[data-open]"); if (op) { e.preventDefault(); e.stopPropagation(); const [b, p] = op.dataset.open.split("|");
    // mobil / aplikace na ploše: nové okno se často neotevře → otevřít ve stejném okně (AA 3.12.2026)
    const mob = matchMedia("(max-width: 900px)").matches || navigator.standalone || matchMedia("(display-mode: standalone)").matches;
    const w = mob ? null : window.open("", "_blank");
    const {data, error} = await sb.storage.from(b).createSignedUrl(p, 600);
    if (error) { if (w) w.close(); toast("Soubor se nepodařilo otevřít: " + (error.message || error)); return; }
    if (w && !w.closed) { try { w.location = data.signedUrl; return; } catch (_) { w.close(); } }
    location.href = data.signedUrl; return; }
  const irq = e.target.closest("[data-invreq]"); if (irq) { e.stopPropagation(); showInvReq(irq.dataset.invreq); return; }
  const cst = e.target.closest("[data-cstat]"); if (cst) { e.stopPropagation(); showClientStatus(cst.dataset.cstat); return; }
  const zba = e.target.closest("[data-zbadd]");
  if (zba) { e.preventDefault(); const o = S.d.orders.find(x => x.id === zba.dataset.zbadd); const oc = (o.lago_oc_refs || [])[0] || "";
    const what = prompt("Co nebylo naloženo? (např. deska stolu)"); if (!what) return;
    const when = prompt("Kdy má přijít? (např. příští týden, týden 51) – nepovinné", "") || "";
    const refOc = prompt("Číslo potvrzenky LAGO (OC)", String(oc).replace(/\D.*$/, "")) || oc;
    const note = "zbytek OC " + refOc + " – nenaloženo: " + what + (when ? "; přijde: " + when : "; přijde později") + " (zapsáno ručně " + cz(iso(today())) + ")";
    const {error} = await sb.from("order_supplies").insert({client_order_id: o.id, supplier: "LAGO", ref: refOc, note, source: "zbytek", delivered: false});
    if (error) { toast("Nepovedlo se: " + error.message); return; } toast("Zbytek zapsán – hlídá se v Můj den a u montáže."); refresh(); return; }
  const zbo = e.target.closest("[data-zbok]");
  if (zbo) { e.preventDefault(); const {error} = await sb.from("order_supplies").update({delivered: true, delivered_on: iso(today())}).eq("id", zbo.dataset.zbok);
    if (error) { toast("Nepovedlo se: " + error.message); return; } toast("Zbytek označen jako dorazil."); refresh(); return; }
  const bg = e.target.closest("[data-burger]"); if (bg) { e.preventDefault(); $("#side").classList.toggle("open"); return; }
  const mlk = e.target.closest("[data-mlink]"); if (mlk) { e.stopPropagation(); mlk.disabled = true;
    sb.from("calendar_entry_orders").insert({entry_id: mlk.dataset.mlink, client_order_id: mlk.dataset.o || null, source: "rucne"}).then(({error}) => {
      if (error) { toast("Nepovedlo se: " + error.message); mlk.disabled = false; return; } toast(mlk.dataset.o ? "Montáž propojena se zakázkou." : "Označeno – není zakázka."); refresh(); }); return; }
  const om = e.target.closest("[data-occm]"); if (om) { e.stopPropagation(); const st = om.dataset.s || null; let note = null;
    if (st) { note = prompt(st === "vyreseno" ? "Poznámka – jak se to vyřešilo (nepovinné):" : "Poznámka – proč to není chyba (nepovinné):", ""); if (note === null) return; }
    om.disabled = true;
    rpc("app_oc_check_mark", {p_check: om.dataset.occm, p_idx: +om.dataset.i, p_state: st, p_note: note}).then(() => Promise.all([rpc("app_oc_checks"), rpc("app_oc_check", {p_order: om.dataset.o})]))
      .then(([a, b]) => { S.d.occ = a || {}; S.d.occFull[om.dataset.o] = b; toast(st ? "Uloženo." : "Vráceno mezi otevřené."); render(); }).catch(x => { toast("Nepovedlo se: " + x.message); om.disabled = false; }); return; }
  const ns = e.target.closest("[data-nstep]"); if (ns) { e.stopPropagation(); const oid = ns.dataset.nstep, inp = $("#nstep-" + oid), txt = ns.dataset.on === "1" ? ((inp && inp.value) || "").trim() : ""; ns.disabled = true;
    rpc("app_set_next_step", {p_id: oid, p_text: txt}).then(() => { const o = ORD(oid); if (o) o.next_step = txt; toast(txt ? "Další krok uložen – je vidět v Zakázkách." : "Krok odškrtnut."); render(); }).catch(x => { toast("Nepovedlo se: " + x.message); ns.disabled = false; }); return; }
  const zp = e.target.closest("[data-zpout]"); if (zp) { e.stopPropagation(); zp.disabled = true; const on = zp.dataset.on === "1";
    rpc("app_set_payout", {p_order: zp.dataset.zpout, p_kind: zp.dataset.k, p_on: on}).then(() => { const k = zp.dataset.zpout + "|" + zp.dataset.k; if (on) S.d.pouts[k] = iso(today()); else delete S.d.pouts[k]; S.d.odmz = undefined; toast(on ? "Označeno jako vyplaceno." : "Vráceno mezi nevyplacené."); render(); }).catch(x => { toast("Nepovedlo se: " + x.message); zp.disabled = false; }); return; }
  const ddn = e.target.closest("[data-ddone]"); if (ddn) { e.stopPropagation(); ddn.disabled = true;
    rpc("app_set_dodani_done", {p_order: ddn.dataset.ddone, p_on: ddn.dataset.on === "1"}).then(() => rpc("app_dodani_done")).then(r => { S.d.ddone = r || {}; toast(ddn.dataset.on === "1" ? "Dodání dokončeno – bilance je vidět v Zakázkách." : "Vráceno – bilance se v Zakázkách neukazuje."); render(); }).catch(x => { toast("Nepovedlo se: " + x.message); ddn.disabled = false; }); return; }
  const g = e.target.closest("[data-go]"); if (g) { e.stopPropagation(); go(g.dataset.go); return; }
  const j = e.target.closest("[data-jump]"); if (j) { const c = $("#c-" + j.dataset.jump); if (c) c.scrollIntoView({behavior: "smooth", block: "start"}); return; }
  const sc = e.target.closest("[data-sec]"); if (sc) { S.sec = sc.dataset.sec; try { localStorage.setItem("arman-sec", S.sec); } catch (er) {}
    const first = MENU.find(m => secOf(m) === S.sec && (!m[3] || ved())); S.view = first ? first[0] : "den"; location.hash = S.view; render(); scrollTo(0, 0); return; }
  const pyr = e.target.closest("[data-prly]"); if (pyr) { S.prlY = +pyr.dataset.prly; S.prlM = 0; render(); return; }
  const of = e.target.closest("[data-odmf]"); if (of) { S.odmF = of.dataset.odmf; render(); return; }
  const po = e.target.closest("[data-pout]"); if (po) { po.disabled = true; rpc("app_set_payout", {p_order: po.dataset.pout, p_kind: po.dataset.k, p_on: po.dataset.on === "1"}).then(() => { S.d.odmz = undefined; render(); }).catch(x => { toast("Nepovedlo se: " + x.message); po.disabled = false; }); return; }
  const bl = e.target.closest("[data-bl]"); if (bl) { rpc("app_set_payout_baseline", {p_kdo: bl.dataset.bl, p_upto: $("#bl-" + bl.dataset.bl).value || ""}).then(() => { toast("Uloženo."); S.d.odmz = undefined; render(); }).catch(x => toast("Nepovedlo se: " + x.message)); return; }
  const pmo = e.target.closest("[data-prlm]"); if (pmo) { S.prlM = +pmo.dataset.prlm; render(); return; }
  const ry = e.target.closest("[data-reay]"); if (ry) { S.reaY = +ry.dataset.reay; render(); return; }
  const rf = e.target.closest("[data-reaf]"); if (rf) { S.reaF = rf.dataset.reaf; render(); return; }
  const so = e.target.closest("[data-sold]"); if (so) { const [k, v] = so.dataset.sold.split("="); S.sf = Object.assign(S.sf || {}, {[k]: v}); render(); return; }
  const mkny = e.target.closest("[data-mkny]"); if (mkny) { S.mkny = +mkny.dataset.mkny; render(); return; }
  const mknl = e.target.closest("[data-mknl]"); if (mknl) { mkNlEdit(mknl.dataset.mknl); return; }
  const mkf = e.target.closest("[data-mkf]"); if (mkf) { S.mkf = mkf.dataset.mkf; render(); return; }
  const mk = e.target.closest("[data-mk]"); if (mk) { mkDetail(mk.dataset.mk); return; }
  const sl = e.target.closest("[data-sel]"); if (sl) { S.sel = S.sel || new Set(); sl.checked ? S.sel.add(sl.dataset.sel) : S.sel.delete(sl.dataset.sel); const y = scrollY; render(); scrollTo(0, y); return; }
  const sa = e.target.closest("[data-selall]"); if (sa) { const op = (S.d.topay || []).filter(r => !r.paid_on && r.status !== "Processed"); S.sel = S.sel || new Set();
    if (op.every(r => S.sel.has(r.oc))) S.sel.clear(); else op.forEach(r => S.sel.add(r.oc)); const y = scrollY; render(); scrollTo(0, y); return; }
  const dor = e.target.closest("[data-delord]"); if (dor) { const o = ORD(dor.dataset.delord); if (!o || !confirm("Opravdu smazat zakázku " + o.number + " (" + (o.client_label || "") + ")? Smazat jde jen zakázka bez faktur, potvrzenek LAGO a nákladů.")) return;
    rpc("app_delete_order", {p_id: o.id}).then(async n => { toast("Zakázka " + n + " smazána."); await refresh(); go("v:zak"); }).catch(x => toast(x.message)); return; }
  const lm = e.target.closest("[data-lagomail]"); if (lm) { const d = ($("#lago-day") || {}).value; if (d) showMail(buildMailLago(d)); return; }
  const ml = e.target.closest("[data-mail]"); if (ml) { S.plaDay = ($("#pla-day") || {}).value || ""; showMail(); return; }
  const py = e.target.closest("[data-pay]"); if (py) { markPaid(py.dataset.pay); return; }
  const up = e.target.closest("[data-unpay]"); if (up) { unPaid(up.dataset.unpay); return; }
  const ppl = e.target.closest("[data-pplan]"); if (ppl) { setPayPlan(ppl.dataset.pplan); return; }
  const zr = e.target.closest("[data-zfreq]"); if (zr) { e.stopPropagation(); showZfReq(zr.dataset.zfreq); return; }
  const dn = e.target.closest("[data-done]"); if (dn) { setDone(dn.dataset.done, dn.dataset.on === "1"); return; }
  const fd = e.target.closest("[data-fdel]"); if (fd) { if (fd.dataset.ok !== "1") { fd.dataset.ok = "1"; fd.textContent = "Smazat?"; return; }
    sb.from("order_files").delete().eq("id", fd.dataset.fdel).then(({error}) => { if (error) toast("Smazání se nepovedlo: " + error.message); else { toast("Soubor smazán ze zakázky."); refresh(); } }); return; }
  const fu = e.target.closest("[data-fup]"); if (fu) { uploadOrderFile(fu.dataset.fup, fu.dataset.kind); return; }
  const dy = e.target.closest("[data-dbiy]"); if (dy) { S.dbiYear = dy.dataset.dbiy; render(); return; }
  const rk = e.target.closest("[data-rekl]"); if (rk) { setRekl(rk.dataset.rekl, rk.dataset.on === "1"); return; }
  const dpl = e.target.closest("[data-dopl]"); if (dpl) { const raw = ($("#dopl-" + dpl.dataset.dopl).value || "").replace(/\s/g, "").replace(",", "."); const val = raw === "" ? null : +raw;
    if (raw !== "" && !isFinite(val)) { toast("Neplatná částka."); return; }
    dpl.disabled = true; rpc("app_set_doplnky", {p_order: dpl.dataset.dopl, p_zisk: val}).then(() => { toast("Zisk z doplňků uložen."); S.d.profit = undefined; render(); }).catch(x => { toast("Nepovedlo se: " + x.message); dpl.disabled = false; }); return; }
  const pa = e.target.closest("[data-payadd]"); if (pa) { const iid = pa.dataset.payadd, raw = ($("#pa-" + iid).value || "").replace(/\s/g, "").replace(",", ".");
    const amt = raw === "" ? null : +raw; if (raw !== "" && !(amt > 0)) { toast("Neplatná částka."); return; }
    pa.disabled = true; rpc("app_manual_payment", {p_inv: iid, p_amount: amt, p_paid_on: $("#pd-" + iid).value || null}).then(() => { toast("Platba zapsána."); delete S.d.oinv[pa.dataset.o]; return load(); }).catch(x => { toast("Nepovedlo se: " + x.message); pa.disabled = false; }); return; }
  const pdl = e.target.closest("[data-paydel]"); if (pdl) { if (pdl.dataset.ok !== "1") { pdl.dataset.ok = "1"; pdl.textContent = "Smazat?"; return; }
    rpc("app_delete_manual_payment", {p_id: pdl.dataset.paydel}).then(() => { toast("Platba smazána."); delete S.d.oinv[pdl.dataset.o]; return load(); }).catch(x => toast("Nepovedlo se: " + x.message)); return; }
  const pal = e.target.closest("[data-paidall]"); if (pal) { rpc("app_set_order_paid", {p_order: pal.dataset.paidall, p_on: pal.dataset.on === "1"}).then(() => { delete S.d.oinv[pal.dataset.paidall]; return load(); }).catch(x => toast("Nepovedlo se: " + x.message)); return; }
  const od = e.target.closest("[data-ocdel]"); if (od) { if (od.dataset.ok !== "1") { od.dataset.ok = "1"; od.textContent = "Odebrat?"; return; } ocEdit(od.dataset.ocdel, od.dataset.oc, false); return; }
  const oa = e.target.closest("[data-ocadd]"); if (oa) { const v = (($("#oc-add-in") || {}).value || "").trim(); if (!v) { toast("Napište číslo potvrzenky."); return; } ocEdit(oa.dataset.ocadd, v, true); return; }
  const mo = e.target.closest("[data-mode]"); if (mo) { setMode(mo.dataset.mode, mo.dataset.m); return; }
  const pu = e.target.closest("[data-pickup]"); if (pu) { setPickup(pu.dataset.pickup, pu.dataset.on === "1"); return; }
  const f = e.target.closest("[data-zf]"); if (f) { S.zf = f.dataset.zf; render(); return; }
});
document.addEventListener("input", e => { if (e.target.id === "pla-day") S.plaDay = e.target.value;
  if (e.target.id === "sold-q") { S.sf = Object.assign(S.sf || {}, {q: e.target.value}); const y = e.target.selectionStart; render(); const i = $("#sold-q"); if (i) { i.focus(); i.setSelectionRange(y, y); } } });
document.addEventListener("change", e => { const dm = e.target.closest("[data-dmode]"); if (dm) { dm.disabled = true; setDMode(dm.dataset.dmode, dm.value); return; }
  const t = e.target.closest("[data-soldsel]"); if (t) { S.sf = Object.assign(S.sf || {}, {[t.dataset.soldsel]: t.value}); render(); } });
$("#q").oninput = e => { S.q = e.target.value; if (S.view === "den" && S.q) S.view = "zak"; if (S.view === "kz") S.view = "zak"; render(); };
$("#burger").onclick = () => $("#side").classList.toggle("open");
$("#run-m").onclick = () => { $("#side").classList.remove("open"); $("#run").click(); };
$("#logout").onclick = async () => { await sb.auth.signOut(); location.reload(); };
$("#run").onclick = async () => { const b = $("#run"); b.disabled = true; b.textContent = "Spouštím…";
  try { const {data, error} = await sb.functions.invoke("spust-automat", {method: "POST"}); let m = data && data.msg;
    if (error) { try { m = (await error.context.json()).msg; } catch (x) { m = "Nepovedlo se: " + error.message; } } toast(m || "Hotovo."); } catch (x) { toast("Nepovedlo se: " + (x.message || x)); }
  b.disabled = false; b.textContent = "Zpracovat poštu"; };
document.addEventListener("change", async e => {
  if (e.target.id !== "zm") return;
  S.zm = e.target.value || null;
  if (S.zm && !S.d.profit && S.me && S.me.role === "vedeni") { try { const pr = await rpc("app_profit"); S.d.profit = Array.isArray(pr) ? pr : null; } catch (x) { S.d.profit = null; } }
  render();
});
window.addEventListener("message", async e => {   // uložená zakázka z vloženého formuláře: zavřít okno, načíst a otevřít kartu
  if (e.origin !== location.origin || !e.data) return;
  if (e.data.arman === "order-close") { try { $("#dlg").close(); } catch (x) {} return; }
  if (e.data.arman !== "order-saved") return;
  try { $("#dlg").close(); } catch (x) {}
  await refresh(); if (e.data.id) go("kz:" + e.data.id);
});
window.addEventListener("hashchange", () => { const h = location.hash.slice(1); if (h.startsWith("kz:")) { S.view = "kz"; S.kz = h.slice(3); } else if (h.startsWith("zv:")) { S.view = "zv"; S.zv = h.slice(3); } else if (h && (TITLES[h])) S.view = h; render(); });

/* ---------- přihlášení ---------- */
// nové heslo přes odkaz z e-mailu (AA 2.12.2026)
function newPassword() {
  const L = $("#login"); L.hidden = false; $("#app").hidden = true;
  $("#login-msg").textContent = "Zadejte nové heslo (aspoň 8 znaků) a uložte.";
  $("#l-mail").hidden = true; $("#l-pass").placeholder = "nové heslo"; $("#l-pass").autocomplete = "new-password";
  let p2 = $("#l-pass2"); if (!p2) { p2 = document.createElement("input"); p2.id = "l-pass2"; p2.type = "password"; p2.placeholder = "nové heslo znovu"; p2.autocomplete = "new-password"; $("#l-pass").after(p2); }
  $("#l-go").textContent = "Uložit heslo";
  $("#l-go").onclick = async () => {
    const a = $("#l-pass").value, b = p2.value;
    if (a.length < 8) { $("#login-msg").textContent = "Heslo musí mít aspoň 8 znaků."; return; }
    if (a !== b) { $("#login-msg").textContent = "Hesla se neshodují."; return; }
    const {error} = await sb.auth.updateUser({password: a});
    if (error) { $("#login-msg").textContent = "Uložení se nepovedlo: " + error.message; return; }
    history.replaceState(null, "", location.pathname + "#den"); location.reload();
  };
}
/* ---------- dvoufázové přihlášení (MFA) pro vedení – revize 7.12.2026, E8 ---------- */
// vrací true = pokračovat do ARMANu; false = zobrazena obrazovka MFA (po ověření se stránka znovu načte)
async function mfaGate() {
  try {
    const {data: aal, error} = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
    if (error || !aal) return true;
    if (aal.currentLevel === "aal2") return true;
    const box = t => { $("#app").hidden = false; $("#view-root").innerHTML = '<div class="card" style="max-width:460px">' + t + "</div>"; };
    const {data: fl} = await sb.auth.mfa.listFactors();
    const verified = ((fl && fl.totp) || []).filter(f => f.status === "verified");
    const ask = async (factorId, intro) => {
      box(intro + '<p><input id="mfa-code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="6místný kód" style="font-size:20px;letter-spacing:4px;width:160px"> <button class="btn dark" id="mfa-ok">Ověřit</button></p><p class="more" id="mfa-msg"></p>');
      $("#mfa-code").focus();
      const go = async () => { const code = $("#mfa-code").value.replace(/\D/g, ""); if (code.length !== 6) { $("#mfa-msg").textContent = "Zadejte 6 číslic z aplikace."; return; }
        const {data: ch, error: e1} = await sb.auth.mfa.challenge({factorId}); if (e1) { $("#mfa-msg").textContent = "Nepovedlo se: " + e1.message; return; }
        const {error: e2} = await sb.auth.mfa.verify({factorId, challengeId: ch.id, code}); if (e2) { $("#mfa-msg").textContent = "Kód nesedí, zkuste další (" + e2.message + ")."; return; }
        location.reload(); };
      $("#mfa-ok").onclick = go; $("#mfa-code").onkeydown = e => { if (e.key === "Enter") go(); };
    };
    if (verified.length) { await ask(verified[0].id, "<h2>Ověření přihlášení</h2><p>Zadejte kód z aplikace pro ověřování v telefonu (Google Authenticator, Microsoft Authenticator…).</p>"); return false; }
    // bez ověřovací aplikace: přihlášení jen heslem (AA 8.12.2026 – ověřování kódem z telefonu vypnuto)
    return true;
    const me = await rpc("app_whoami").catch(() => null), role = me && (me.role || (Array.isArray(me) && me[0] && me[0].role));
    if (role !== "vedeni") return true;
    for (const f of ((fl && fl.all) || []).filter(f => f.status !== "verified")) { try { await sb.auth.mfa.unenroll({factorId: f.id}); } catch (e) {} }
    const {data: en, error: e3} = await sb.auth.mfa.enroll({factorType: "totp", friendlyName: "ARMAN " + new Date().toISOString().slice(0, 10)});
    if (e3 || !en) { console.warn("MFA enroll:", e3); return true; }   // když služba MFA nejde, ARMAN nezablokovat
    await ask(en.id, "<h2>Zabezpečení účtu vedení</h2><p>Účet vedení vidí marže, odměny a ekonomiku. Od teď se přihlášení potvrzuje kódem z telefonu.</p>"
      + "<p>1. V telefonu otevřete aplikaci pro ověřování (např. Google Authenticator nebo Microsoft Authenticator) a naskenujte kód:</p>"
      + '<p><img alt="QR kód" src="' + esc(en.totp.qr_code) + '" style="width:200px;height:200px;background:#fff"></p>'
      + '<p class="more">Nejde naskenovat? Zadejte ručně klíč: <code>' + esc(en.totp.secret) + "</code></p><p>2. Opište 6místný kód z aplikace:</p>");
    return false;
  } catch (e) { console.warn("MFA:", e); return true; }
}

// „Zobrazit jako“ (AA 22.12.2026): databáze se pro účet vedení chová jako pro roli provoz (Tereza, architektky)
async function viewAs() {
  const who = await rpc("app_whoami").catch(() => null); if (!who || who.role !== "vedeni") return;
  const sw = async r => { const {error} = await sb.rpc("app_set_preview", {p_role: r}); if (error) { toast("Nepovedlo se: " + error.message); sel.value = who.preview || ""; return; }
    history.replaceState(null, "", location.pathname + location.search); location.reload(); };
  const sel = $("#view"); sel.innerHTML = '<option value="">Pohled: vedení</option><option value="provoz">Pohled: Tereza</option>' + (who.preview === "architekt" ? '<option value="architekt">Pohled: architekt</option>' : "");
  sel.value = who.preview || ""; sel.hidden = false; sel.onchange = () => sw(sel.value || null);
  if (who.preview) { const b = document.createElement("div"); b.className = "card"; b.id = "as-bar"; b.style.cssText = "background:#fff6c8;margin-bottom:10px;display:flex;gap:10px;align-items:center;flex-wrap:wrap";
    b.innerHTML = "<span>Vidíte ARMAN jako <b>" + (who.preview === "provoz" ? "Tereza" : "architekt") + "</b>. Změny, které uděláte, se uloží doopravdy.</span>";
    const back = document.createElement("button"); back.className = "btn dark"; back.textContent = "Zpět na vedení"; back.onclick = () => sw(null); b.appendChild(back); $("#view-root").before(b); }
}

async function start() {
  const recovery = /type=recovery/.test(location.hash + location.search);
  const {data: {session}} = await sb.auth.getSession();
  if (session && recovery) { newPassword(); return; }
  if (!session) {
    $("#login").hidden = false;
    let fg = $("#l-forgot"); if (!fg) { fg = document.createElement("button"); fg.id = "l-forgot"; fg.className = "lnk"; fg.textContent = "Zapomněl(a) jsem heslo"; $("#l-go").after(fg); }
    fg.onclick = async () => { const m = $("#l-mail").value.trim();
      if (!m) { $("#login-msg").textContent = "Napište nahoru svůj e-mail a klikněte znovu."; return; }
      const {error} = await sb.auth.resetPasswordForEmail(m, {redirectTo: location.origin + location.pathname});
      $("#login-msg").textContent = error ? "Nepovedlo se: " + error.message : "Poslal jsem odkaz na " + m + ". Otevřete ho a nastavte nové heslo."; };
    $("#l-go").onclick = async () => { const {error} = await sb.auth.signInWithPassword({email: $("#l-mail").value.trim(), password: $("#l-pass").value});
      if (error) { $("#login-msg").textContent = "Přihlášení se nepovedlo: " + error.message; return; } location.reload(); };
    return;
  }
  if (!(await mfaGate())) return;
  $("#app").hidden = false; $("#view-root").innerHTML = '<div class="card">Načítám…</div>';
  try { await load(); } catch (e) { $("#view-root").innerHTML = '<div class="card">Data se nepodařilo načíst: ' + esc(e.message || e) + "</div>"; return; }
  await viewAs();
  $("#me").textContent = (S.me && (S.me.name || S.me.email) || "") + " · " + ({vedeni: "vedení", provoz: "provoz", architekt: "architekt"}[S.me && S.me.role] || "");
  const h = location.hash.slice(1); if (h.startsWith("kz:")) { S.view = "kz"; S.kz = h.slice(3); } else if (h.startsWith("zv:")) { S.view = "zv"; S.zv = h.slice(3); } else if (TITLES[h]) S.view = h;
  render();
  setInterval(() => { if (!$("#dlg").open && document.visibilityState === "visible") refresh(); }, 5 * 60 * 1000);
}
start();

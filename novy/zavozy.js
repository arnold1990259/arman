/* ARMAN – Přehled závozů (AA 1.12.2026)
   Postup: Tereza vybere potvrzenky, které pojedou → poptávka dopravcům (e-mail z ARMANu, odesílá sama) → nabídky dopravců →
   výběr nejlepší nabídky → potvrzení dopravci a LAGO logistice (consegne@lago.it) → po nakládce finální dodací list
   (může se na poslední chvíli změnit – každá verze se uloží, ARMAN ukáže rozdíly) → zboží ve skladu A.L.C.Z.
   Dodací list se nahraje přetažením PDF; přečte se přímo v prohlížeči (pk-parse.js) a uloží k závozu i ke každé zakázce.
   U zakázek, které si zákazník vyzvedne sám (bez naší montáže), ARMAN vždy nabídne montážní instrukce (instrukce.js). */

const ZST = [["priprava", "Výběr zboží"], ["poptavka", "Poptávka dopravcům"], ["vybrano", "Dopravce vybrán"], ["potvrzeno_lago", "Potvrzeno LAGO"],
  ["nalozeno", "Naloženo – dodací list"], ["ve_skladu", "Ve skladu A.L.C.Z."]];
const ZSTN = Object.fromEntries(ZST), ZORD = Object.fromEntries(ZST.map(([k], i) => [k, i]));
const PICKUP_PLACE = "LAGO S.p.A., Via dell'Artigianato II, 21, 35010 Villa del Conte (PD), Itálie";
const DROP_PLACE = "Sklady A.L.C.Z., Mezi Úvozy 2000/3, 193 00 Praha 9 – Horní Počernice (otevřeno 8:00–15:00, pracovní dny)";
const SIG = "Mgr. Tereza Válková\nbrand manager\n\nLAGO showhouse Praha\nLedkovská 3253/4, 193 00 Praha 9\nwww.lago.cz / servis@lago.cz / +420 702 048 676";
const kg = v => v == null ? "–" : (Math.round(+v * 10) / 10).toLocaleString("cs-CZ") + " kg";
const m3 = v => v == null ? "–" : (+v).toLocaleString("cs-CZ", {maximumFractionDigits: 2}) + " m³";
const mm = v => v == null ? "–" : Math.round(+v).toLocaleString("cs-CZ") + " mm";
const czD = s => { const d = pd(s); return d ? d.getDate() + ". " + (d.getMonth() + 1) + ". " + d.getFullYear() : ""; };
const enD = s => { const d = pd(s); return d ? String(d.getDate()).padStart(2, "0") + "/" + String(d.getMonth() + 1).padStart(2, "0") + "/" + d.getFullYear() : ""; };
const ocKey = v => String(v || "").replace(/^.*[-\/]/, "").replace(/^0+/, "").replace(/\D.*$/, "");

/* ---------- data ---------- */
async function zavLoad() {
  if (!S.me || !["vedeni", "provoz"].includes(S.me.role)) { S.d.zav = null; return; }
  const q = (t, sel, f) => safe(f(sb.from(t).select(sel)).then(r => { if (r.error) throw r.error; return r.data; }), []);
  const [zav, zoc, nab, dop, pls, pack] = await Promise.all([
    q("zavozy", "*", x => x.order("loading_date", {ascending: false, nullsFirst: true}).limit(200)),
    q("zavoz_oc", "*", x => x), q("zavoz_nabidky", "*", x => x.order("price_czk", {ascending: true, nullsFirst: false})),
    q("zavoz_dopravci", "*", x => x.order("sort")),
    q("packing_lists", "id,zavoz_id,filename,storage_path,doc_date,uploaded_at,note", x => x.order("doc_date", {ascending: false}).order("uploaded_at", {ascending: false}).limit(300)),
    safe(rpc("app_oc_pack"), {})]);
  S.d.zav = {zav, zoc, nab, dop, pls, pack: pack || {}};
}
const Z = () => S.d.zav || {zav: [], zoc: [], nab: [], dop: [], pls: [], pack: {}};
const zOcs = id => Z().zoc.filter(r => r.zavoz_id === id).map(r => r.oc);
const zNab = id => Z().nab.filter(r => r.zavoz_id === id);
const zDop = id => Z().dop.find(d => d.id === id) || {};
const zPls = id => Z().pls.filter(p => p.zavoz_id === id);
const zActive = z => !["ve_skladu", "zruseno"].includes(z.status);
// potvrzenka → řádek z „k zaplacení“ (zakázka, reference, EUR, zaplaceno)
function ocRow(oc) {
  const r = (S.d.topay || []).find(x => x.oc === oc) || {};
  const o = r.order_id ? ORD(r.order_id) : S.d.orders.find(x => (x.lago_oc_refs || []).some(y => ocKey(y) === oc));
  return {oc, order: o, ref: r.reference || "", eur: r.eur, paid_on: r.paid_on, status: r.status_desc, name: r.name || ("2026-SO-" + oc)};
}
// balení: přednostně z posledního dodacího listu, jinak z potvrzenky LAGO
function ocPack(oc) { const p = Z().pack[oc] || {}; const pl = p.pl, po = p.po;
  return pl ? {src: "pl", packages: +pl.packages, kg: +pl.kg, m3: +pl.m3, max_l: +pl.max_l, max_item: pl.max_item, file: pl, versions: pl.versions}
            : po ? {src: "po", packages: po.packages, kg: po.kg, m3: po.m3} : null; }
function zSum(ocs) {
  let s = {packages: 0, kg: 0, m3: 0, max_l: 0, max_item: "", eur: 0, unknown: [], fromPo: 0};
  for (const oc of ocs) { const p = ocPack(oc), r = ocRow(oc); s.eur += +r.eur || 0;
    if (!p) { s.unknown.push(oc); continue; } if (p.src === "po") s.fromPo++;
    s.packages += +p.packages || 0; s.kg += +p.kg || 0; s.m3 += +p.m3 || 0;
    if ((p.max_l || 0) > s.max_l) { s.max_l = p.max_l; s.max_item = p.max_item; } }
  return s;
}
// krok, který je teď na řadě
function zNext(z) {
  const n = zNab(z.id), ocs = zOcs(z.id);
  if (!ocs.length) return ["warn", "vybrat potvrzenky, které pojedou"];
  if (z.status === "priprava") return ["warn", "poslat poptávku dopravcům"];
  if (z.status === "poptavka") return n.some(x => x.price_czk != null) ? ["warn", "vybrat nejlepší nabídku"] : ["info", "čeká na nabídky dopravců"];
  if (z.status === "vybrano") return ["warn", "potvrdit dopravce LAGO logistice"];
  if (z.status === "potvrzeno_lago") return zPls(z.id).length ? ["warn", "zkontrolovat dodací list"] : ["info", "čeká na nakládku a dodací list"];
  if (z.status === "nalozeno") return ["info", "na cestě – po vykládce označit „Ve skladu“"];
  return null;
}

/* ---------- Přehled závozů ---------- */
// otevřené zbytky z nakládek (část zakázky nenaložena, přijde později) – AA 2.12.2026
function zbytkyOpen() {
  const out = [];
  for (const [oid, items] of Object.entries(S.d.sup || {})) for (const x of items) if (x.source === "zbytek" && !x.delivered) {
    const o = (S.d.orders || []).find(y => y.id === oid) || {}; out.push({o, x}); }
  return out;
}
function viewZav() {
  if (!S.d.zav) return '<div class="card empty">Přehled závozů vidí vedení a provoz.</div>';
  const all = Z().zav, act = all.filter(zActive), done = all.filter(z => !zActive(z)).slice(0, 15);
  const inZ = new Set(Z().zoc.filter(r => (all.find(z => z.id === r.zavoz_id) || {}).status !== "zruseno").map(r => r.oc));
  const free = (S.d.topay || []).filter(r => !inZ.has(r.oc) && !r.paid_on && r.status !== "Processed");
  const unl = Z().pls.filter(p => !p.zavoz_id);
  const card = z => { const ocs = zOcs(z.id), s = zSum(ocs), nx = zNext(z), i = ZORD[z.status] ?? 0;
    return '<div class="item click" data-go="zv:' + z.id + '"><div class="t">' + (nx ? '<span class="tag ' + nx[0] + '">' + esc(nx[1]) + "</span>" : '<span class="tag ok">hotovo</span>')
      + esc(z.title || "Závoz") + (z.loading_date ? " · nakládka " + esc(czD(z.loading_date)) : " · termín nakládky zatím není") + '</div><div class="s">'
      + esc(ocs.length + " potvrzenek · " + s.packages + " balíků · " + kg(s.kg) + " · " + m3(s.m3) + (z.carrier_id ? " · " + (zDop(z.carrier_id).name || "") + (z.price_czk ? " " + kc(z.price_czk) : "") : ""))
      + '</div><div class="a"><div class="steps">' + ZST.map((x, j) => '<span class="dot ' + (j < i ? "ok" : j === i ? "warn" : "na") + '" title="' + esc(x[1]) + '"></span>').join("") + "</div></div></div>"; };
  return '<div class="filters"><button class="btn dark" data-znew="1">Nový závoz</button><label class="btn" style="display:inline-flex;align-items:center;cursor:pointer">Nahrát dodací list ručně (PDF)<input type="file" accept="application/pdf" multiple data-pkup="" hidden></label>'
    + '<span class="more" style="padding:0 0 0 8px;align-self:center">Dodací listy z e-mailu logistiky LAGO (consegne@lago.it → servis@lago.cz) nahrává ARMAN sám, do hodiny. Ručně jen když přišel jinak.</span></div>'
    + '<div class="kpis"><div class="kpi ' + (act.length ? "warn" : "ok") + '"><b>' + act.length + '</b><span>rozpracované závozy</span></div><div class="kpi ' + (free.length ? "warn" : "ok") + '"><b>' + free.length + '</b><span>potvrzenky LAGO zatím bez závozu</span></div>'
    + '<div class="kpi' + (unl.length ? " warn" : "") + '"><b>' + unl.length + '</b><span>dodací listy nepřiřazené k závozu</span></div></div>'
    + '<div class="card"><h2>Rozpracované závozy <span class="cnt">' + act.length + "</span></h2>" + (act.map(card).join("") || '<div class="empty">Žádný rozpracovaný závoz. Začněte tlačítkem „Nový závoz“.</div>')
    + '<p class="more">Kroky: ' + ZST.map((x, j) => (j + 1) + " " + x[1]).join(" · ") + "</p></div>"
    + (unl.length ? '<div class="card"><h2>Dodací listy bez závozu <span class="cnt">' + unl.length + "</span></h2>" + unl.map(plItem).join("") + "</div>" : "")
    + (zbytkyOpen().length ? '<div class="card"><h2>Zbytky z nakládek – přidat do dalšího závozu <span class="cnt">' + zbytkyOpen().length + "</span></h2>"
      + zbytkyOpen().map(({o, x}) => '<div class="item click" data-go="kz:' + esc(o.id || "") + '"><div class="t"><span class="tag bad">čeká</span>' + esc((o.number || "") + " " + (o.client_label || "") + " · " + supLbl(x)) + '</div><div class="s">' + esc(x.note || "") + "</div></div>").join("")
      + '<p class="more">Zbytek se uzavře sám, až přijde dodací list s touto potvrzenkou, nebo ručně tlačítkem „Dorazilo“ na kartě zakázky.</p></div>' : "")
    + '<div class="card"><h2>Potvrzenky LAGO zatím bez závozu <span class="cnt">' + free.length + "</span></h2>" + (free.length ? ocTable(free.map(r => r.oc), null) : '<div class="empty">✓ Všechny potvrzenky mají závoz.</div>') + "</div>"
    + '<div class="card"><h2>Dokončené závozy</h2>' + (done.map(card).join("") || '<div class="empty">Zatím žádné.</div>') + "</div>"
    + '<div class="card"><h2>Dopravci</h2>' + Z().dop.map(d => '<div class="item"><div class="t">' + esc(d.name) + (d.active ? "" : ' <span class="tag mut">neaktivní</span>') + '</div><div class="s">' + esc((d.email || "bez e-mailu") + (d.contact ? " · " + d.contact : "")) + '</div><div class="a"><button class="btn sm" data-zdop="' + d.id + '">Upravit</button></div></div>').join("")
    + '<div style="margin-top:8px"><button class="btn sm" data-zdop="new">Přidat dopravce</button></div></div>';
}
function plItem(p) {
  const ocs = Object.entries(Z().pack).filter(([, v]) => v.pl && v.pl.list_id === p.id).map(([k]) => k);
  return '<div class="item"><div class="t">' + esc(p.filename || "dodací list") + '</div><div class="s">' + esc((p.doc_date ? "ze dne " + czD(p.doc_date) + " · " : "") + "nahráno " + new Date(p.uploaded_at).toLocaleString("cs-CZ", {day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit"}) + (ocs.length ? " · aktuální pro OC " + ocs.join(", ") : " · nahrazen novější verzí"))
    + '</div><div class="a">' + (p.storage_path ? '<a class="btn sm" href="#" data-open="zakazky|' + esc(p.storage_path) + '">PDF</a>' : "") + '<button class="btn sm" data-plz="' + p.id + '">Přiřadit k závozu</button></div></div>';
}
function ocTable(ocs, zid) {
  return '<div style="overflow:auto"><table class="t"><thead><tr><th>OC</th><th>Zakázka</th><th>Reference LAGO</th><th class="num">Balíky</th><th class="num">Brutto</th><th class="num">Objem</th><th>Nejdelší kus</th><th class="num">EUR</th><th></th></tr></thead><tbody>'
    + ocs.map(oc => { const r = ocRow(oc), p = ocPack(oc);
      return "<tr><td><b>" + esc(oc) + "</b></td><td>" + (r.order ? '<a href="#kz:' + r.order.id + '">' + esc(r.order.number) + "</a> " + esc(r.order.client_label || "") + (r.order.pickup ? ' <span class="tag info">vyzvedne zákazník</span>' : "") : '<span style="color:#999">–</span>')
        + '</td><td style="font-size:12px;color:#666">' + esc(r.ref) + '</td><td class="num">' + (p ? p.packages : "?") + '</td><td class="num">' + (p ? kg(p.kg) : "?") + '</td><td class="num">' + (p ? m3(p.m3) : "?") + "</td><td style=\"font-size:12px\">"
        + (p && p.src === "pl" ? esc(mm(p.max_l)) : p ? '<span class="tag mut" title="Údaje z potvrzenky – přesné až z dodacího listu">z potvrzenky</span>' : "") + '</td><td class="num">' + (r.eur != null ? eur(r.eur).replace(" EUR", "") : "?")
        + (r.paid_on ? ' <span class="tag ok" title="zaplaceno do Itálie">zapl. ' + cz(r.paid_on) + "</span>" : "") + "</td><td>"
        + (zid ? '<button class="btn sm" data-zrm="' + zid + "|" + esc(oc) + '" title="Odebrat ze závozu">✕</button>' : '<button class="btn sm" data-zadd1="' + esc(oc) + '">Do závozu</button>') + "</td></tr>"; }).join("")
    + "</tbody></table></div>";
}

/* ---------- Detail závozu ---------- */
function viewZv(id) {
  const z = Z().zav.find(x => x.id === id); if (!z) return '<div class="card">Závoz nenalezen.</div>';
  const ocs = zOcs(id), s = zSum(ocs), nab = zNab(id), pls = zPls(id), i = ZORD[z.status] ?? 0, nx = zNext(z);
  const inp = (k, v, t, ph) => '<input data-zfld="' + k + '" data-zid="' + id + '" type="' + (t || "text") + '" value="' + esc(v || "") + '" placeholder="' + esc(ph || "") + '" style="height:32px;border:1px solid #d6d6d2;border-radius:8px;padding:0 8px">';
  const inZ = new Set(Z().zoc.filter(r => (Z().zav.find(x => x.id === r.zavoz_id) || {}).status !== "zruseno").map(r => r.oc));
  const cand = (S.d.topay || []).filter(r => !inZ.has(r.oc) && (!r.paid_on || r.paid_on >= iso(addD(today(), -30))));
  const paidAll = ocs.length && ocs.every(oc => ocRow(oc).paid_on);
  const step = (k, n, body) => { const j = ZORD[k]; return '<div class="card" id="zs-' + k + '"><h2><span class="tag ' + (j < i ? "ok" : j === i ? "warn" : "mut") + '">' + (j + 1) + "</span>" + esc(n) + "</h2>" + body + "</div>"; };
  return '<div class="card"><div class="kz-head"><div><h2>' + esc(z.title || "Závoz") + '</h2><div class="sub">' + esc(ZSTN[z.status] || z.status) + (nx ? " · teď: " + nx[1] : "") + "</div></div>"
    + '<div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn" data-zback="1">← Závozy</button>' + (z.status !== "zruseno" ? '<button class="btn" data-zcancel="' + id + '">Zrušit závoz</button>' : "") + "</div></div>"
    + '<div class="flow">' + ZST.map(([k, n], j) => '<div class="st ' + (j < i ? "ok" : j === i ? "warn" : "na") + '"><div class="n">' + (j + 1) + '</div><div class="v">' + esc(n) + "</div></div>").join("") + "</div>"
    + '<div style="display:flex;gap:14px;flex-wrap:wrap;align-items:center;font-size:13px"><label>Název ' + inp("title", z.title, "text", "např. Nakládka 10.12.") + "</label><label>Nakládka v Itálii " + inp("loading_date", z.loading_date, "date")
    + "</label><label>Vykládka nejpozději " + inp("unloading_by", z.unloading_by, "date") + '</label><label style="flex:1;min-width:220px">Poznámka ' + inp("note", z.note, "text", "") + "</label></div></div>"
    + '<div class="kpis"><div class="kpi"><b>' + ocs.length + '</b><span>potvrzenek</span></div><div class="kpi"><b>' + s.packages + '</b><span>balíků' + (s.fromPo ? " (" + s.fromPo + "× jen z potvrzenky)" : "") + '</span></div><div class="kpi"><b>' + kg(s.kg) + '</b><span>brutto</span></div>'
    + '<div class="kpi"><b>' + m3(s.m3) + '</b><span>objem</span></div><div class="kpi"><b>' + (s.max_l ? mm(s.max_l) : "–") + '</b><span>nejdelší kus' + (s.max_l ? "" : " (až z dodacího listu)") + '</span></div>'
    + '<div class="kpi ' + (paidAll ? "ok" : "warn") + '" data-go="v:pla"><b>' + eur(s.eur) + '</b><span>' + (paidAll ? "zaplaceno do Itálie" : "k zaplacení do Itálie – e-mail Martině") + "</span></div></div>"
    // 1 zboží
    + step("priprava", "Zboží – potvrzenky, které pojedou", (ocs.length ? ocTable(ocs, id) : '<div class="empty">Zatím žádné potvrzenky.</div>')
      + '<div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap;align-items:center"><select id="zadd-sel" style="height:34px;border-radius:8px;max-width:100%"><option value="">+ přidat potvrzenku…</option>'
      + cand.map(r => '<option value="' + esc(r.oc) + '">' + esc(r.oc + " · " + (r.number ? r.number + " " + (r.client || "") : r.reference || "") + " · " + (STD[r.status_desc] || r.status_desc || "")) + "</option>").join("")
      + '</select><button class="btn sm" data-zadd="' + id + '">Přidat</button>' + (ocs.length && !paidAll ? '<button class="btn sm" data-zpay="' + id + '">Připravit e-mail Martině (platba Itálie)</button>' : "") + "</div>"
      + (s.unknown.length ? '<p class="more">U OC ' + esc(s.unknown.join(", ")) + " zatím neznáme balení – doplní se z dodacího listu.</p>" : ""))
    // 2 poptávka
    + step("poptavka", "Poptávka dopravcům", '<div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:8px">' + Z().dop.filter(d => d.active).map(d => { const n = nab.find(x => x.carrier_id === d.id);
        return '<label style="display:flex;gap:6px;align-items:center;border:1px solid var(--line);border-radius:8px;padding:6px 10px"><input type="checkbox" data-zc="' + d.id + '"' + (!S.zcOff || !S.zcOff.has(d.id) ? " checked" : "") + "> " + esc(d.name)
          + (n && n.requested_on ? ' <span class="tag mut">poptáno ' + cz(n.requested_on) + "</span>" : "") + "</label>"; }).join("") + "</div>"
      + '<button class="btn dark" data-zinq="' + id + '"' + (ocs.length ? "" : " disabled") + ">Připravit poptávku</button>"
      + (z.inquiry_sent_on ? ' <span class="tag ok">poptávka odeslána ' + cz(z.inquiry_sent_on) + "</span>" : ""))
    // 3 nabídky + výběr
    + step("vybrano", "Nabídky a výběr dopravce", (nab.length ? '<div style="overflow:auto"><table class="t"><thead><tr><th>Dopravce</th><th class="num">Cena bez DPH</th><th>Nakládka</th><th>Vykládka</th><th>Poznámka</th><th></th></tr></thead><tbody>'
        + nab.slice().sort((a, b) => (a.price_czk == null) - (b.price_czk == null) || (+a.price_czk) - (+b.price_czk)).map((n, k) => { const best = k === 0 && n.price_czk != null;
          const ni = (f, v, t) => '<input data-nf="' + f + '" data-nid="' + n.id + '" type="' + t + '" value="' + esc(v ?? "") + '" style="height:30px;border:1px solid #d6d6d2;border-radius:7px;padding:0 6px;width:' + (t === "number" ? "110px" : t === "date" ? "140px" : "100%") + '">';
          return "<tr" + (n.chosen ? ' style="background:#f4faef"' : "") + "><td><b>" + esc(zDop(n.carrier_id).name || "?") + "</b>" + (best && !n.chosen ? ' <span class="tag ok">nejlevnější</span>' : "") + '</td><td class="num">' + ni("price_czk", n.price_czk, "number")
            + "</td><td>" + ni("loading_date", n.loading_date, "date") + "</td><td>" + ni("unloading_date", n.unloading_date, "date") + "</td><td>" + ni("note", n.note, "text") + "</td><td>"
            + (n.chosen ? '<span class="tag ok">vybráno</span>' : '<button class="btn sm' + (best ? " dark" : "") + '" data-zpick="' + n.id + '"' + (n.price_czk == null ? " disabled" : "") + ">Vybrat</button>") + "</td></tr>"; }).join("")
        + '</tbody></table></div><p class="more">Ceny a termíny z odpovědí dopravců zapisuje ARMAN sám z pošty servis@lago.cz (do hodiny po odpovědi). Zkontrolujte je, případně opravte přímo v tabulce (ukládá se hned). Vybraná nabídka se propíše do nákladů závozu.</p>'
        : '<div class="empty">Po odeslání poptávky sem ARMAN sám zapíše ceny a termíny z odpovědí dopravců.</div>'))
    // 4 potvrzení
    + step("potvrzeno_lago", "Potvrzení dopravci a LAGO logistice", z.carrier_id
        ? '<p style="margin:0 0 10px">Vybraný dopravce: <b>' + esc(zDop(z.carrier_id).name) + "</b>" + (z.price_czk ? " · " + kc(z.price_czk) + " bez DPH" : "") + "</p>"
          + '<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" data-zmail="carrier|' + id + '">E-mail dopravci – potvrzení objednávky</button><button class="btn" data-zmail="lago|' + id + '">E-mail LAGO logistice (consegne@lago.it)</button>'
          + (z.lago_confirmed_on ? '<span class="tag ok" style="align-self:center">LAGO potvrzeno ' + cz(z.lago_confirmed_on) + "</span>" : '<button class="btn dark" data-zconf="' + id + '">LAGO potvrdilo nakládku</button>') + "</div>"
        : '<div class="empty">Nejdřív vyberte dopravce.</div>')
    // 5 dodací list
    + step("nalozeno", "Finální dodací list", (pls.length ? pls.map(plItem).join("") + plDiff(id) : '<div class="empty">Čeká se na dodací list. Logistika LAGO ho pošle po nakládce na servis@lago.cz a ARMAN si ho sám nahraje (do hodiny) a přiřadí k závozu. Může přijít i víckrát – platí vždy poslední verze.</div>')
      + '<div style="margin-top:10px"><label class="btn" style="display:inline-flex;align-items:center;cursor:pointer">Nahrát ručně (PDF)<input type="file" accept="application/pdf" multiple data-pkup="' + id + '" hidden></label> <span class="more" style="padding:0 0 0 6px">jen když dodací list nepřišel e-mailem</span></div>')
    // 6 sklad
    + step("ve_skladu", "Ve skladu A.L.C.Z.", z.status === "ve_skladu" ? '<span class="tag ok">zboží je ve skladu</span>'
        : '<button class="btn' + (z.status === "nalozeno" ? " dark" : "") + '" data-zst="' + id + '|ve_skladu">Zboží je ve skladu</button><p class="more">Pak zakázky v Můj den nabídnou naplánování montáže nebo domluvu vyzvednutí (u vyzvednutí i s montážními instrukcemi).</p>');
}
// rozdíly dodacího listu proti závozu a proti předchozí verzi
function plDiff(id) {
  const ocs = zOcs(id), pack = Z().pack, out = [];
  const inPl = new Set(Object.entries(pack).filter(([, v]) => v.pl && zPls(id).some(p => p.id === v.pl.list_id)).map(([k]) => k));
  const miss = ocs.filter(oc => !inPl.has(oc)), extra = [...inPl].filter(oc => !ocs.includes(oc));
  if (miss.length) out.push('<span class="tag bad">v dodacím listu chybí OC ' + esc(miss.join(", ")) + "</span>");
  if (extra.length) out.push('<span class="tag warn">navíc OC ' + esc(extra.join(", ")) + ' – <a href="#" data-zaddx="' + id + "|" + esc(extra.join(",")) + '">přidat do závozu</a></span>');
  for (const oc of inPl) { const v = pack[oc], po = v.po; if (po && po.packages && v.pl && +po.packages !== +v.pl.packages) out.push('<span class="tag warn">OC ' + esc(oc) + ": " + v.pl.packages + " balíků, potvrzenka uváděla " + po.packages + "</span>");
    if (v.pl && +v.pl.versions > 1) out.push('<span class="tag info">OC ' + esc(oc) + ": " + v.pl.versions + " verze dodacího listu – platí ze dne " + czD(v.pl.doc_date) + "</span>"); }
  return out.length ? '<div style="margin-top:8px;display:flex;flex-wrap:wrap;gap:4px">' + out.join("") + "</div>" : '<p class="more" style="color:var(--ok)">✓ Dodací list odpovídá závozu.</p>';
}

/* ---------- e-maily (nic se neodesílá samo) ---------- */
function zMailDlg(title, to, subject, body, extra, after) {
  $("#dlg-body").innerHTML = '<div class="dlg-h"><b>' + esc(title) + '</b><button class="btn" id="dlg-x">Zavřít</button></div><div class="dlg-c" style="padding:16px 18px">'
    + '<dl class="kv"><dt>Komu</dt><dd><input id="zm-to" value="' + esc(to) + '" style="width:100%;height:32px;border:1px solid #d6d6d2;border-radius:8px;padding:0 8px"></dd><dt>Předmět</dt><dd><input id="zm-subj" value="' + esc(subject) + '" style="width:100%;height:32px;border:1px solid #d6d6d2;border-radius:8px;padding:0 8px"></dd></dl>'
    + (extra || "") + '<textarea id="zm-body" style="width:100%;min-height:320px;margin-top:10px;border:1px solid #d6d6d2;border-radius:10px;padding:12px;font:12pt Helvetica,Arial,sans-serif">' + esc(body) + "</textarea>"
    + '<div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap"><button class="btn dark" id="zm-open">Otevřít v poště (odešlete sami)</button><button class="btn" id="zm-copy">Kopírovat text</button>'
    + (after ? '<button class="btn" id="zm-done">' + esc(after[0]) + "</button>" : "") + '</div><p class="more">ARMAN nic neodesílá sám – e-mail se otevře ve vaší poště (servis@lago.cz), zkontrolujete ho a odešlete. Text je v Helvetice 12.</p></div>';
  $("#dlg-x").onclick = () => $("#dlg").close();
  $("#zm-open").onclick = () => { const t = $("#zm-to").value.split(/[;,]\s*/).filter(Boolean); location.href = "mailto:" + (t.length > 1 ? "?bcc=" + encodeURIComponent(t.join(",")) + "&" : encodeURIComponent(t[0] || "") + "?") + "subject=" + encodeURIComponent($("#zm-subj").value) + "&body=" + encodeURIComponent($("#zm-body").value.replace(/\n/g, "\r\n")); };
  $("#zm-copy").onclick = async () => { try { await navigator.clipboard.writeText($("#zm-body").value); toast("Text zkopírován."); } catch (e) { toast("Kopírování se nepovedlo – označte text ručně."); } };
  if (after) $("#zm-done").onclick = async () => { await after[1](); $("#dlg").close(); };
  $("#dlg").classList.add("small"); $("#dlg").addEventListener("close", () => $("#dlg").classList.remove("small"), {once: true}); $("#dlg").showModal();
}
function zInquiry(id) {
  const z = Z().zav.find(x => x.id === id), ocs = zOcs(id), s = zSum(ocs);
  const car = Z().dop.filter(d => d.active && (!S.zcOff || !S.zcOff.has(d.id)));
  if (!car.length) { toast("Vyberte aspoň jednoho dopravce."); return; }
  // vzor = Terezina poptávka z 18. a 27. 11. 2026 (AA 1.12.2026); údaje o nákladu se počítají z vybraných potvrzenek
  const subj = "ARNOLD 1990 s.r.o. - poptávka dopravy IT - Praha";
  const dD = x => czD(x).replace(/ /g, "");
  const kg = s.kg ? Math.round(s.kg).toLocaleString("de-DE") + " kg" : "[doplnit] kg";
  const m3 = s.m3 ? Math.max(1, Math.round(s.m3)) + " m3" : "[doplnit] m3";
  const ml = s.max_l ? ", nejdelší kus " + (Math.round(s.max_l / 100) / 10).toLocaleString("cs-CZ") + " m" : "";
  const body = "Dobrý den,\n\npoptávám tímto dopravu, specifikaci požadavků naleznete níže. Prosím o informaci, zda jste schopni zakázku realizovat v daných termínech a za jakou cenu.\n\n"
    + "pro náklad: " + (s.packages || "[doplnit]") + " ks / " + kg + " / " + m3 + ml + " - jedná se o nábytek. ! Nutná opatrná manipulace – sklo, křehké, neklopit!\n\n"
    + "nakládka:\n" + (z.loading_date ? dD(z.loading_date) : "[doplnit datum]") + "\n\n"
    + "Adresa nakládky:\nLago spa\nVia dell'Artigianato II, 21\n35010 Villa del Conte (PD)\nopenings: 9.00 -11.45 / 13.30 - 17.00\n\n"
    + "vykládka:\n" + (z.unloading_by ? "do " + dD(z.unloading_by) : "do [doplnit datum]") + "\n\n"
    + "Adresa vykládky:\nSklady A.L.C.Z.\nMezi Úvozy 2000/3, Praha 9 - Horní Počernice, 193 00, tel: 777 252 903\nOtevírací doba skladu: 8:00 -15:00 hod (pracovní dny)\n\n"
    + "Děkuji Vám a s pozdravem\n" + SIG;
  zMailDlg("Poptávka dopravcům (" + car.length + ")", car.map(d => d.email).filter(Boolean).join(", "), subj, body,
    '<p class="more">Více adres = odešle se jako skrytá kopie (každý dopravce vidí jen sebe). Náklad: ' + ocs.length + " potvrzenek (" + esc(ocs.join(", ")) + ")." + (zbytkyOpen().length ? " <b>Pozor – čekají zbytky z dřívějších nakládek: " + esc(zbytkyOpen().map(({o, x}) => (o.number || "") + " " + supLbl(x)).join("; ")) + ". Přidejte je k nakládce (potvrzenku do závozu).</b>" : "") + (s.fromPo ? " Část údajů je z potvrzenek – přesné hodnoty budou až v dodacím listu." : "") + (s.unknown.length ? ' <b style="color:#c62828">U ' + esc(s.unknown.join(", ")) + " neznáme balení – v součtu chybí, doplňte ručně.</b>" : "") + "</p>",
    ["Poptávka odeslána – zapsat", async () => {
      const t = iso(today());
      const {error} = await sb.from("zavoz_nabidky").upsert(car.map(d => ({zavoz_id: id, carrier_id: d.id, requested_on: t})), {onConflict: "zavoz_id,carrier_id", ignoreDuplicates: false});
      if (error) { toast("Nepovedlo se: " + error.message); return; }
      await zUpd(id, {inquiry_sent_on: t, status: ZORD[z.status] < ZORD.poptavka ? "poptavka" : z.status}); }]);
}
function zMail(kind, id) {
  const z = Z().zav.find(x => x.id === id), d = zDop(z.carrier_id), ocs = zOcs(id), s = zSum(ocs), n = zNab(id).find(x => x.chosen) || {};
  if (kind === "carrier") return zMailDlg("Potvrzení dopravci", d.email || "", "ARNOLD 1990 s.r.o. - objednávka dopravy IT - Praha" + (z.loading_date ? " - nakládka " + czD(z.loading_date) : ""),
    "Dobrý den,\n\nděkujeme za nabídku. Potvrzujeme objednávku dopravy:\n\nNakládka: " + PICKUP_PLACE + "\nTermín nakládky: " + (n.loading_date || z.loading_date ? czD(n.loading_date || z.loading_date) : "[doplnit]")
    + "\nVykládka: " + DROP_PLACE + (n.unloading_date ? "\nTermín vykládky: " + czD(n.unloading_date) : "") + "\nZboží: " + s.packages + " balíků, cca " + Math.ceil(s.kg) + " kg, cca " + (Math.ceil(s.m3 * 10) / 10).toLocaleString("cs-CZ") + " m³"
    + "\nCena: " + (z.price_czk ? Math.round(z.price_czk).toLocaleString("cs-CZ") + " Kč bez DPH" : "[doplnit]") + "\n\nProsím o zaslání SPZ vozidla a jména řidiče, abychom je mohli předat do LAGO.\n\nDěkuji Vám a s pozdravem\n" + SIG);
  const ls = ocs.map(oc => { const r = ocRow(oc); return "- " + r.name.replace(/-/g, "/") + (r.ref ? " (" + r.ref + ")" : ""); }).join("\n");
  return zMailDlg("E-mail LAGO logistice", "consegne@lago.it", "ARNOLD 1990 s.r.o. - loading " + (z.loading_date ? enD(z.loading_date).slice(0, 5) : ""),
    "Dear colleagues,\n\nplease find below the details of our next loading:\n\nLoading date: " + (z.loading_date ? enD(z.loading_date) : "[to be confirmed]") + "\nCarrier: " + (d.name || "") + "\nTruck plate / driver: [to be added]\n\nOrders to be loaded:\n" + ls
    + "\n\nCould you please confirm the loading and send us the final packing list after loading?\n\nThank you and best regards,\nTereza Válková\nLAGO showhouse Praha\nARNOLD 1990 s.r.o.\nservis@lago.cz / +420 702 048 676");
}

/* ---------- dodací list: nahrání a přečtení ---------- */
let PDFJS = null;
async function pdfjs() { if (PDFJS) return PDFJS; PDFJS = await import("https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.min.mjs");
  PDFJS.GlobalWorkerOptions.workerSrc = "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs"; return PDFJS; }
async function pkUpload(files, zid) {
  for (const f of files) {
    if (!/\.pdf$/i.test(f.name) && f.type !== "application/pdf") { toast(f.name + ": není PDF."); continue; }
    toast("Čtu " + f.name + "…");
    try {
      const buf = new Uint8Array(await f.arrayBuffer());
      const sha = [...new Uint8Array(await crypto.subtle.digest("SHA-256", buf))].map(b => b.toString(16).padStart(2, "0")).join("");
      const r = await pkParse.fromPdf(await pdfjs(), buf.slice());
      if (!r.orders.length) { toast(f.name + ": nevypadá jako dodací list LAGO (nenašel jsem „Order Nr.“)."); continue; }
      const bad = r.orders.filter(o => !o.check);
      const ocs = r.orders.map(o => o.oc);
      // závoz: zadaný, jinak ten rozpracovaný, se kterým má dodací list nejvíc společných potvrzenek
      if (!zid) { let best = null, bn = 0; for (const z of Z().zav.filter(zActive)) { const k = zOcs(z.id).filter(oc => ocs.includes(oc)).length; if (k > bn) { bn = k; best = z.id; } } zid = best; }
      const ex = await sb.from("packing_lists").select("id,storage_path").eq("sha256", sha).maybeSingle();
      if (ex.data && ex.data.storage_path) { toast(f.name + " už v ARMANu je."); continue; }
      const path = "packing/" + sha + ".pdf";
      const up = await sb.storage.from("zakazky").upload(path, f, {contentType: "application/pdf", upsert: false});
      if (up.error && !/exist|duplicate/i.test(up.error.message)) throw new Error("uložení PDF: " + up.error.message);
      let plId = ex.data && ex.data.id;
      if (plId) await sb.from("packing_lists").update({storage_path: path, filename: f.name}).eq("id", plId);
      else { const ins = await sb.from("packing_lists").insert({filename: f.name, storage_path: path, sha256: sha, doc_date: r.date, zavoz_id: zid || null}).select("id").single();
        if (ins.error) throw new Error(ins.error.message); plId = ins.data.id;
        const rows = r.orders.flatMap(o => o.items.map(i => ({packing_list_id: plId, so: o.so, oc: o.oc, ref: o.ref, delivery_id: o.delivery_id, ic: i.ic, pkg: i.pkg, descr: i.desc, l: i.l, w: i.w, h: i.h, qty: i.qty, vol: i.vol, net: i.net, gross: i.gross})));
        for (let k = 0; k < rows.length; k += 400) { const e = await sb.from("packing_list_items").insert(rows.slice(k, k + 400)); if (e.error) throw new Error(e.error.message); } }
      if (zid) { const z = Z().zav.find(x => x.id === zid); if (z && ZORD[z.status] < ZORD.nalozeno) await sb.from("zavozy").update({status: "nalozeno"}).eq("id", zid); }
      toast(f.name + ": " + r.orders.length + " potvrzenek, " + r.orders.reduce((a, o) => a + o.sum.qty, 0) + " balíků" + (zid ? " – přiřazeno k závozu" : " – bez závozu") + (bad.length ? " · POZOR: u " + bad.map(o => o.oc).join(", ") + " nesedí součty, zkontrolujte PDF" : ""));
    } catch (e) { toast(f.name + ": " + (e.message || e)); }
  }
  await zavLoad(); render();
}

/* ---------- akce ---------- */
async function zUpd(id, patch) { const {error} = await sb.from("zavozy").update(patch).eq("id", id); if (error) { toast("Nepovedlo se: " + error.message); return false; } await zavLoad(); render(); return true; }
async function zNew() {
  const {data, error} = await sb.from("zavozy").insert({title: "Nový závoz", status: "priprava"}).select("id").single();
  if (error) { toast("Nepovedlo se: " + error.message); return; }
  if (S.zsel && S.zsel.size) await sb.from("zavoz_oc").insert([...S.zsel].map(oc => ({zavoz_id: data.id, oc}))); S.zsel = null;
  await zavLoad(); go("zv:" + data.id);
}
async function zAddOc(id, ocs) { const {error} = await sb.from("zavoz_oc").upsert(ocs.map(oc => ({zavoz_id: id, oc})), {onConflict: "zavoz_id,oc", ignoreDuplicates: true}); if (error) toast("Nepovedlo se: " + error.message); await zavLoad(); render(); }
async function zPick(nid) {
  const n = Z().nab.find(x => x.id === nid); if (!n) return;
  await sb.from("zavoz_nabidky").update({chosen: false}).eq("zavoz_id", n.zavoz_id);
  await sb.from("zavoz_nabidky").update({chosen: true}).eq("id", nid);
  const z = Z().zav.find(x => x.id === n.zavoz_id);
  await zUpd(n.zavoz_id, {carrier_id: n.carrier_id, price_czk: n.price_czk, loading_date: n.loading_date || z.loading_date, unloading_by: n.unloading_date || z.unloading_by, status: ZORD[z.status] < ZORD.vybrano ? "vybrano" : z.status});
  toast("Vybrán dopravce " + (zDop(n.carrier_id).name || "") + ".");
}
async function zDopEdit(id) {
  const d = id === "new" ? {} : zDop(id);
  const name = prompt("Název dopravce:", d.name || ""); if (!name) return;
  const email = prompt("E-mail pro poptávky:", d.email || ""); if (email === null) return;
  const contact = prompt("Kontaktní osoba / telefon (nepovinné):", d.contact || ""); if (contact === null) return;
  const active = id === "new" ? true : confirm("Poptávat tohoto dopravce i nadále? (OK = ano, Zrušit = neaktivní)");
  const q = id === "new" ? sb.from("zavoz_dopravci").insert({name, email, contact, sort: 100}) : sb.from("zavoz_dopravci").update({name, email, contact, active}).eq("id", id);
  const {error} = await q; if (error) toast("Nepovedlo se: " + error.message); await zavLoad(); render();
}
// klik – vrací true, když událost obsloužil
function zavClick(e) {
  const t = s => e.target.closest(s);
  let x;
  if ((x = t("[data-znew]"))) { zNew(); return true; }
  if ((x = t("[data-zback]"))) { go("v:zav"); return true; }
  if ((x = t("[data-zadd1]"))) { S.zsel = new Set([x.dataset.zadd1]); const act = Z().zav.filter(zActive);
    if (act.length) { const pick = prompt("Do kterého závozu? Napište číslo, nebo nechte prázdné pro nový závoz:\n" + act.map((z, k) => (k + 1) + " – " + (z.title || "Závoz") + (z.loading_date ? " (" + czD(z.loading_date) + ")" : "")).join("\n"), "1");
      if (pick === null) return true; const z = act[+pick - 1]; if (z) { zAddOc(z.id, [...S.zsel]); S.zsel = null; return true; } }
    zNew(); return true; }
  if ((x = t("[data-zadd]"))) { const v = ($("#zadd-sel") || {}).value; if (v) zAddOc(x.dataset.zadd, [v]); return true; }
  if ((x = t("[data-zaddx]"))) { e.preventDefault(); const [id, l] = x.dataset.zaddx.split("|"); zAddOc(id, l.split(",")); return true; }
  if ((x = t("[data-zrm]"))) { const [id, oc] = x.dataset.zrm.split("|"); sb.from("zavoz_oc").delete().eq("zavoz_id", id).eq("oc", oc).then(async () => { await zavLoad(); render(); }); return true; }
  if ((x = t("[data-zc]"))) { S.zcOff = S.zcOff || new Set(); x.checked ? S.zcOff.delete(x.dataset.zc) : S.zcOff.add(x.dataset.zc); return true; }
  if ((x = t("[data-zinq]"))) { zInquiry(x.dataset.zinq); return true; }
  if ((x = t("[data-zpick]"))) { zPick(x.dataset.zpick); return true; }
  if ((x = t("[data-zmail]"))) { const [k, id] = x.dataset.zmail.split("|"); zMail(k, id); return true; }
  if ((x = t("[data-zconf]"))) { const d = prompt("Kdy LAGO potvrdilo nakládku? (RRRR-MM-DD)", iso(today())); if (d && /^\d{4}-\d{2}-\d{2}$/.test(d)) zUpd(x.dataset.zconf, {lago_confirmed_on: d, status: "potvrzeno_lago"}); return true; }
  if ((x = t("[data-zst]"))) { const [id, st] = x.dataset.zst.split("|"); zUpd(id, {status: st}); return true; }
  if ((x = t("[data-zcancel]"))) { if (confirm("Zrušit tento závoz? Potvrzenky se uvolní pro jiný závoz.")) zUpd(x.dataset.zcancel, {status: "zruseno"}); return true; }
  if ((x = t("[data-zpay]"))) { S.sel = new Set(zOcs(x.dataset.zpay).filter(oc => !ocRow(oc).paid_on)); const z = Z().zav.find(y => y.id === x.dataset.zpay); S.plaDay = z && z.loading_date ? cz(z.loading_date) : ""; showMail(); return true; }
  if ((x = t("[data-zdop]"))) { zDopEdit(x.dataset.zdop); return true; }
  if ((x = t("[data-plz]"))) { const act = Z().zav.filter(z => z.status !== "zruseno"); const pick = prompt("K jakému závozu? Napište číslo:\n" + act.map((z, k) => (k + 1) + " – " + (z.title || "Závoz") + (z.loading_date ? " (" + czD(z.loading_date) + ")" : "")).join("\n"));
    const z = act[+pick - 1]; if (z) sb.from("packing_lists").update({zavoz_id: z.id}).eq("id", x.dataset.plz).then(async () => { if (ZORD[z.status] < ZORD.nalozeno) await sb.from("zavozy").update({status: "nalozeno"}).eq("id", z.id); await zavLoad(); render(); }); return true; }
  if ((x = t("[data-pmail]"))) { pickupMail(x.dataset.pmail); return true; }
  return false;
}
document.addEventListener("change", async e => {
  const f = e.target.closest("[data-zfld]"); if (f) { const v = f.value.trim(); await zUpd(f.dataset.zid, {[f.dataset.zfld]: v || null}); return; }
  const n = e.target.closest("[data-nf]"); if (n) { const v = n.value.trim(), k = n.dataset.nf; const {error} = await sb.from("zavoz_nabidky").update({[k]: v === "" ? null : k === "price_czk" ? +v : v}).eq("id", n.dataset.nid);
    if (error) toast("Nepovedlo se: " + error.message); else { await zavLoad(); const y = scrollY; render(); scrollTo(0, y); } return; }
  const u = e.target.closest("[data-pkup]"); if (u && u.files.length) { pkUpload([...u.files], u.dataset.pkup || null); u.value = ""; }
});
// přetažení PDF kamkoli na stránku Závozy / detail závozu
document.addEventListener("dragover", e => { if (["zav", "zv"].includes(S.view)) e.preventDefault(); });
document.addEventListener("drop", e => { if (!["zav", "zv"].includes(S.view)) return; e.preventDefault(); const fl = [...(e.dataTransfer.files || [])]; if (fl.length) pkUpload(fl, S.view === "zv" ? S.zv : null); });

/* ---------- Můj den ---------- */
function zavTasks() {
  if (!S.d.zav) return null;
  const items = Z().zav.filter(zActive).map(z => ({z, nx: zNext(z)})).filter(x => x.nx).map(({z, nx}) => ({t: (z.title || "Závoz") + (z.loading_date ? " · nakládka " + czD(z.loading_date) : ""),
    s: zOcs(z.id).length + " potvrzenek" + (z.carrier_id ? " · " + (zDop(z.carrier_id).name || "") : ""), tag: [nx[0] === "info" ? "info" : "warn", nx[1]], go: "zv:" + z.id}));
  return {k: "zav", urgent: true, h: "Závozy z Itálie – co je na řadě", items: items.filter(i => i.tag[0] !== "info").concat(items.filter(i => i.tag[0] === "info")), empty: "Žádný závoz nečeká na krok."};
}

/* ---------- karta zakázky: balení + montážní instrukce pro vyzvednutí ---------- */
function mInstr(o) {
  const txt = fold([o.spec, o.client_label].concat((o.lago_oc_refs || []).map(r => { const p = (Z().pack[ocKey(r)] || {}).pl; return p ? p.ref : ""; })).join(" · "));
  return (window.MONT_INSTR || []).filter(i => { try { return new RegExp(i.re).test(txt); } catch (e) { return false; } });
}
// proforma ≠ potvrzenka (AA 2.12.2026): ARMAN zná druh dokladu z app_oc_docs
function isPf(oc) { const m = (S.d.ocMap || {})[String(oc).replace(/^0+/, "")]; return !!(m && m.kind === "proforma"); }
function zavKarta(o) {
  const refs = [...new Set((o.lago_oc_refs || []).map(ocKey).filter(Boolean))];
  const packs = refs.map(oc => [oc, ocPack(oc)]).filter(([, p]) => p);
  let h = "";
  if (S.d.zav && refs.length) {
    const zs = Z().zav.filter(z => z.status !== "zruseno" && zOcs(z.id).some(oc => refs.includes(oc)));
    h += '<div class="card"><h2>Balení a doprava</h2>' + (packs.length ? packs.map(([oc, p]) => '<div class="item"><div class="t">' + (isPf(oc) ? "proforma " : "OC ") + esc(oc) + " · " + p.packages + " balíků · " + kg(p.kg) + " · " + m3(p.m3) + '</div><div class="s">'
        + esc(p.src === "pl" ? "Nejdelší kus: " + (p.max_item || mm(p.max_l)) + " · dodací list ze dne " + czD(p.file.doc_date) + (p.versions > 1 ? " (" + p.versions + ". verze)" : "") : (isPf(oc) ? "podle proformy (potvrzenka zatím není) – přesně až z dodacího listu" : "podle potvrzenky – přesně až z dodacího listu"))
        + "</div>" + (p.src === "pl" && p.file.path ? '<div class="a"><a class="btn sm" href="#" data-open="zakazky|' + esc(p.file.path) + '">Dodací list</a></div>' : "") + "</div>").join("") : '<div class="empty">Balení zatím neznáme.</div>')
      + (zs.length ? '<div class="more">Závoz: ' + zs.map(z => '<a href="#" data-go="zv:' + z.id + '">' + esc((z.title || "Závoz") + (z.loading_date ? " " + czD(z.loading_date) : "") + " – " + (ZSTN[z.status] || "")) + "</a>").join(", ") + "</div>" : '<div class="more">Zatím v žádném závozu.</div>') + "</div>";
  }
  if (o.pickup) {   // AA 1.12.2026: při vyzvednutí bez naší montáže vždy přidat montážní instrukce
    const mi = mInstr(o);
    h += '<div class="card"><h2>Vyzvednutí zákazníkem – montážní instrukce <span class="cnt">' + mi.length + "</span></h2>"
      + (mi.length ? mi.map(i => '<div class="item"><div class="t">' + esc(i.p) + '</div><div class="s files">' + i.f.map(f => '<a href="' + esc(f.u) + '" target="_blank" rel="noopener">' + esc(f.n) + "</a>").join("<br>") + "</div></div>").join("")
          : '<div class="empty">K popisu zakázky jsem nenašel montážní instrukce – vyberte je ručně v rejstříku na Disku („08 montážní instrukce LAGO“).</div>')
      + '<div style="margin-top:10px"><button class="btn dark" data-pmail="' + o.id + '">Připravit e-mail zákazníkovi (balení + instrukce)</button></div>'
      + '<p class="more">PDF instrukcí stáhněte z Disku a přiložte k e-mailu (zákazník odkaz na Disk neotevře).</p></div>';
  }
  return h;
}
function pickupMail(id) {
  const o = ORD(id), refs = [...new Set((o.lago_oc_refs || []).map(ocKey).filter(Boolean))], mi = mInstr(o);
  let s = {packages: 0, kg: 0, m3: 0, max_item: "", max_l: 0}, items = [];
  for (const oc of refs) { const p = ocPack(oc); if (!p) continue; s.packages += +p.packages || 0; s.kg += +p.kg || 0; s.m3 += +p.m3 || 0; if ((p.max_l || 0) > s.max_l) { s.max_l = p.max_l; s.max_item = p.max_item; } }
  const known = s.packages > 0;
  const body = "Dobrý den,\n\n" + (o.pickup_on ? "vaše objednávka bude připravena k vyzvednutí " + czD(o.pickup_on) + " v našem externím skladu:\n" : "vaše objednávka bude připravena k vyzvednutí v našem externím skladu:\n")
    + DROP_PLACE.replace(" (otevřeno", "\nOtevírací doba skladu:").replace(", pracovní dny)", " hod (pracovní dny)") + ", tel: 777 252 903\n\n"
    + (known ? "Údaje k dodávce podle dodacího listu výrobce:\nPočet ložných kusů: " + s.packages + " balíků\nCelková hmotnost: cca " + Math.ceil(s.kg) + " kg brutto\nCelkový objem: " + (Math.round(s.m3 * 100) / 100).toLocaleString("cs-CZ") + " m³\nNejdelší kus: " + Math.round(s.max_l) + " mm\n\n" : "")
    + (mi.length ? "V příloze posílám montážní instrukce:\n" + mi.flatMap(i => i.f.map(f => "– " + f.n)).join("\n") + "\n\n" : "")
    + "Děkuji Vám a s pozdravem\n" + SIG;
  zMailDlg("E-mail zákazníkovi – vyzvednutí", o.client_contact && /@/.test(o.client_contact) ? (o.client_contact.match(/[^\s<>,;]+@[^\s<>,;]+/) || [""])[0] : "", "LAGO - vyzvednutí objednávky" + (o.client_label ? " " + o.client_label : ""), body,
    mi.length ? '<p class="more">Přílohy ke stažení: ' + mi.flatMap(i => i.f.map(f => '<a href="' + esc(f.u) + '" target="_blank" rel="noopener">' + esc(f.n) + "</a>")).join(", ") + "</p>" : "");
}

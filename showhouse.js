// ARMAN – Showhouse: přehled vystavených položek ve stylu ceníku „LAGO showhouse Praha – ceník“ (30. 11. 2026).
// Data: showhouse_pricelist (převzato z ceníku prosinec 2026); nákup (EUR) jen pro vedení (showhouse_pricelist_costs, RLS).
(function () {
  const A = window.ARMAN; if (!A) return;
  const state = new Proxy({}, {get: (_, p) => A.state[p], set: (_, p, v) => (A.state[p] = v, true)});
  const $ = A.$, esc = A.esc, rpc = A.rpc, msg = A.msg, fld = A.fld, inp = A.inp, opt = A.opt;
  const ST = [["k_prodeji", "k prodeji"], ["rezervace", "rezervace"], ["prodano", "prodáno"], ["stazeno", "staženo z ceníku"]];
  const STN = Object.fromEntries(ST);
  const NOBOLD = /^(XGlass|Wildwood|LED|Display|Cinema|Consolle|Niche|Centerpiece|Soft|Slim|Roundy|Glass|Y|U)$/;
  let items = null, loading = false;
  const kc = n => n == null || n === "" ? "" : Math.round(+n).toLocaleString("cs-CZ").replace(/ /g, " ") + " Kč";
  const ved = () => state.me && state.me.role === "vedeni";
  const kurz = () => { const z = (state.zis || []).find(x => x.kurz); return z ? +String(z.kurz).replace(",", ".") : 25; };
  // modelové názvy tučně jako v ceníku: slova s velkým písmenem / číslicí kromě materiálů a doplňků názvu
  const bold = (name, sub) => sub ? esc(name) : esc(name).split(" ").map((w, i) => i && /^[A-ZÁČĎÉĚÍŇÓŘŠŤÚŮÝŽ0-9]/.test(w) && !NOBOLD.test(w) ? "<b>" + w + "</b>" : w).join(" ");

  async function load() {
    if (loading) return; loading = true;
    try { items = await rpc("app_showhouse_pricelist", {}) || []; } catch (e) { items = []; msg("Ceník showhouse se nepodařilo načíst: " + (e.message || e)); }
    loading = false; if (state.tab === "show" || state.tab === "vyp") A.render();
  }

  // potvrzenka LAGO, ze které kus pochází (AA 11.12.2026): odkaz vidí všichni, nákup z potvrzenky jen vedení
  const ocNo = n => { const m = String(n || "").match(/-SO-0*(\d+)$/); return m ? m[1] : String(n || ""); };
  const ocCell = i => !i.oc ? '<span class="sub">–</span>'
    : i.oc.doc ? '<a href="#" class="shc-oc" data-ocp="' + esc(i.oc.doc.path || "") + '" title="Otevřít potvrzenku ' + esc(i.oc.doc.number) + '">OC ' + esc(ocNo(i.oc.doc.number)) + "</a>"
    : (i.oc.cands || []).length ? '<button type="button" class="btn sm" data-ocpick="' + esc(i.id) + '">vybrat OC</button>' : '<span class="sub">–</span>';
  const ocDiff = (i, nck) => {
    if (i.oc_nc_czk == null) return "";
    const d = nck != null ? Math.round(i.oc_nc_czk - nck) : null;
    return '<br><span class="sub" title="nákup podle potvrzenky: ' + esc(String(i.oc_nc_eur)) + " EUR × kurz ČNB " + esc(String(i.oc_fx)) + ' ke dni potvrzenky">' + (nck == null ? "OC " + kc(i.oc_nc_czk)
      : Math.abs(d) > Math.max(500, 0.05 * nck) ? '<span style="color:#b25e00">OC ' + kc(i.oc_nc_czk) + "</span>" : "") + "</span>";
  };
  async function openOc(path) {
    const mob = matchMedia("(max-width: 900px)").matches || navigator.standalone;
    const w = mob ? null : window.open("", "_blank");
    const {data, error} = await A.sb.storage.from("doklady").createSignedUrl(path, 600);
    if (error) { if (w) w.close(); msg("Potvrzenku se nepodařilo otevřít: " + (error.message || error)); return; }
    if (w && !w.closed) { try { w.location = data.signedUrl; return; } catch (_) { w.close(); } }
    location.href = data.signedUrl;
  }
  function pickOc(id) {
    const i = (items || []).find(x => x.id === id); if (!i || !i.oc) return;
    $("#ed").innerHTML = "<h2>Potvrzenka – " + esc(i.name) + "</h2><div class=\"full\"><p class=\"sub\">" + esc([i.dims, i.finish].filter(Boolean).join(" · ")) + "</p>"
      + "<p>ARMAN našel víc možných potvrzenek. Otevřete je a vyberte tu, ze které je tento kus.</p>"
      + (i.oc.cands || []).map(c => '<div class="row" style="grid-template-columns:1fr auto auto;cursor:default"><div><b>OC ' + esc(ocNo(c.number)) + '</b> <span class="sub">' + esc(c.number) + (c.date ? " · " + esc(c.date) : "") + '</span></div><a href="#" class="shc-oc" data-ocp="' + esc(c.path || "") + '">otevřít</a><button type="button" class="btn dark sm" data-ocset="' + esc(c.id) + '">Vybrat</button></div>').join("") + "</div>"
      + '<div class="acts"><button type="button" class="btn" id="x">Zavřít</button></div>';
    $("#x").onclick = () => $("#dlg").close();
    $("#ed").querySelectorAll("[data-ocset]").forEach(b => b.onclick = async () => {
      try { await rpc("app_set_showhouse_oc", {p_item: id, p_doc: b.dataset.ocset}); $("#dlg").close(); msg("Potvrzenka přiřazena."); items = null; load(); } catch (e) { msg("Nepovedlo se: " + (e.message || e)); }
    });
    $("#dlg").showModal();
  }

  function table(rows, forPrint) {
    let out = "", floor = null, room = null;
    const v = !forPrint && ved();
    const head = '<tr class="shc-h"><th>Produkt</th><th>Rozměry (cm)</th><th>Barvy / provedení</th><th class="r">Cena bez DPH</th>' + (v ? '<th class="r">Nákup</th>' : "") + (forPrint ? "" : "<th>Stav</th><th>Potvrzenka</th>") + "</tr>";
    for (const i of rows) {
      if (i.floor !== floor) { if (floor !== null) out += "</tbody></table>"; floor = i.floor; room = null; out += '<h2 class="shc-floor">' + esc(floor) + '</h2><table class="shc"><thead>' + head + "</thead><tbody>"; }
      if (i.room !== room) { room = i.room; out += '<tr class="shc-room"><td colspan="' + (forPrint ? 4 : v ? 7 : 6) + '">' + esc(room) + "</td></tr>"; }
      const nck = i.nc_czk != null ? +i.nc_czk : i.nc_eur != null ? i.nc_eur * kurz() : null, vp = i.sale_price_czk != null;   // výprodej: sleva a cena po slevě
      const cena = i.price_czk != null ? (vp ? '<s class="shc-old" title="' + (i.sale_base_czk != null ? "původní cena ve výprodeji (dle lago.cz); v ceníku " + esc(kc(i.price_czk)) : "") + '">' + kc(i.sale_base_czk ?? i.price_czk) + '</s><br><span class="shc-vp">−' + esc(String(+i.sleva_pct || Math.round(100 * (1 - i.sale_price_czk / (i.sale_base_czk ?? i.price_czk))))) + " % → " + kc(i.sale_price_czk) + "</span>" : kc(i.price_czk)) : i.is_sub ? "v ceně" : "";
      out += '<tr class="shc-r' + (i.is_sub ? " sub" : "") + " st-" + i.status + (vp ? " shc-sale" : "") + '"' + (forPrint ? "" : ' data-shc="' + esc(i.id) + '" tabindex="0"') + "><td>" + bold(i.name, i.is_sub) + "</td><td>" + esc(i.dims || "") + "</td><td>" + esc(i.finish || "") + '</td><td class="r">' + cena + "</td>"
        + (v ? '<td class="r" title="' + esc(i.nc_czk != null ? "soupis zima 2026" + (i.nc_note ? " – " + i.nc_note : "") : i.nc_eur != null ? i.nc_eur.toLocaleString("cs-CZ") + " EUR × kurz " + kurz() : "nákup zatím nevyplněn") + '">' + (nck != null ? kc(nck) : "–") + ocDiff(i, nck) + "</td>" : "")
        + (forPrint ? "" : "<td>" + (i.status !== "k_prodeji" ? '<span class="shc-st">' + esc(STN[i.status] || i.status) + "</span>" : "") + (i.note ? ' <span class="sub">' + esc(i.note) + "</span>" : "") + "</td><td>" + ocCell(i) + "</td>") + "</tr>";
    }
    return out + (floor !== null ? "</tbody></table>" : "");
  }

  function render() {
    if (!items) { load(); return '<div class="empty">Načítám ceník showhouse…</div>'; }
    const q = (state.q || "").toLowerCase();
    // prodané a stažené kusy se v ARMANu nezobrazují, dokud je uživatel nerozbalí (AA 17.12.2026); z PDF ceníku, webu i výprodeje mizí vždy
    const gone = i => i.status === "prodano" || i.status === "stazeno";
    const rows = items.filter(i => (state.shAll || !gone(i)) && (!q || [i.name, i.room, i.floor, i.finish, i.dims, i.note].join(" ").toLowerCase().includes(q)));
    const live = items.filter(i => i.status === "k_prodeji" || i.status === "rezervace");
    const sum = live.reduce((a, i) => a + (+i.price_czk || 0), 0), nvp = live.filter(i => i.sale_price_czk != null).length;
    return '<div class="shead">' + sel() + '<span class="sub">' + live.length + " položek v ceníku · celkem " + esc(kc(sum)) + " bez DPH" + (nvp ? ' · <span class="shc-vp">ve výprodeji ' + nvp + "</span>" : "")
      + "</span>" + (items.some(gone) ? '<button type="button" class="btn" id="shc-all">' + (state.shAll ? "Skrýt prodané a stažené" : "Zobrazit prodané a stažené (" + items.filter(gone).length + ")") + "</button>" : "")
      + '<button type="button" class="btn" id="shc-new">Přidat položku</button><button type="button" class="btn dark" id="shc-pdf">Ceník PDF</button></div>'
      + '<p class="sub" style="margin:0 0 8px">Ve stylu ceníku LAGO showhouse Praha. Kliknutím na řádek upravíte položku, stav (prodáno / rezervace) i cenu' + (ved() ? "; nákup vidí jen vedení; položky ve výprodeji jsou zvýrazněné se slevou a cenou po slevě" : "") + ". „Ceník PDF“ vytvoří nový ceník z aktuálních položek k prodeji.</p>"
      + '<div class="shc-wrap">' + table(rows) + "</div>";
  }
  const sel = () => '<label>Seznam <select id="shf"><option value="cenik"' + ((state.shf || "cenik") === "cenik" ? " selected" : "") + '>vystavené (ceník)</option><option value="vyprodej"' + (state.shf === "vyprodej" ? " selected" : "") + '>výprodej</option><option value="sklad"' + (state.shf === "sklad" ? " selected" : "") + ">sklad (starý list)</option></select></label>";

  function edit(id) {
    const i = (items || []).find(x => x.id === id) || {floor: (items || []).slice(-1)[0]?.floor || "1. patro", room: (items || []).slice(-1)[0]?.room || "", status: "k_prodeji", is_sub: false};
    const floors = [...new Set((items || []).map(x => x.floor))], rooms = [...new Set((items || []).map(x => x.room))];
    $("#ed").innerHTML = "<h2>" + (i.id ? "Položka showhouse" : "Nová položka showhouse") + "</h2>"
      + fld("Patro", '<input id="s-fl" list="s-fls" value="' + esc(i.floor || "") + '"><datalist id="s-fls">' + floors.map(f => '<option value="' + esc(f) + '">').join("") + "</datalist>")
      + fld("Místnost", '<input id="s-rm" list="s-rms" value="' + esc(i.room || "") + '"><datalist id="s-rms">' + rooms.map(f => '<option value="' + esc(f) + '">').join("") + "</datalist>")
      + fld("Produkt", inp("s-nm", i.name || ""), true)
      + fld("Rozměry (cm)", inp("s-dm", i.dims || "")) + fld("Barvy / provedení", inp("s-fi", i.finish || ""))
      + fld("Cena bez DPH (Kč)", inp("s-pr", i.price_czk ?? "", "number"))
      + fld("Výprodej – původní cena (když se liší od ceníku)", inp("s-sb", i.sale_base_czk ?? "", "number"))
      + fld("Výprodej – sleva %", inp("s-sl", i.sleva_pct ?? "", "number")) + fld("Výprodej – cena po slevě (Kč)", inp("s-sp", i.sale_price_czk ?? "", "number")) + fld("Stav", '<select id="s-st">' + opt(ST, i.status) + "</select>")
      + fld("Podpoložka (odsazená, patří k produktu nad ní)", '<label><input type="checkbox" id="s-sub"' + (i.is_sub ? " checked" : "") + "> ano</label>")
      + (ved() ? fld("Nákup (Kč bez DPH) – jen vedení", inp("s-nc", i.nc_czk ?? (i.nc_eur != null ? Math.round(i.nc_eur * kurz()) : ""), "number")) : "")
      + fld("Poznámka (komu prodáno, rezervace do…)", inp("s-no", i.note || ""), true)
      + '<div class="acts"><button type="button" class="btn" id="x">Zavřít</button><button type="button" class="btn dark" id="save">Uložit</button></div>';
    $("#x").onclick = () => $("#dlg").close();
    $("#save").onclick = async () => {
      const v = {floor: $("#s-fl").value.trim(), room: $("#s-rm").value.trim().toUpperCase(), name: $("#s-nm").value.trim(), dims: $("#s-dm").value.trim(), finish: $("#s-fi").value.trim(),
        price_czk: $("#s-pr").value, sleva_pct: $("#s-sl").value, sale_base_czk: $("#s-sb").value, sale_price_czk: $("#s-sp").value || ($("#s-sl").value && ($("#s-sb").value || $("#s-pr").value) ? String(Math.round(($("#s-sb").value || $("#s-pr").value) * (1 - $("#s-sl").value / 100))) : ""), status: $("#s-st").value, is_sub: $("#s-sub").checked, note: $("#s-no").value.trim()};
      if (!i.id) v.pos = (items || []).reduce((a, x) => Math.max(a, x.pos), 0) + 1;
      if (ved()) v.nc_czk = $("#s-nc").value;
      if (!v.floor || !v.room || !v.name) { msg("Vyplňte patro, místnost a produkt."); return; }
      try { await rpc("app_save_showhouse_item", {p_id: i.id || null, v}); $("#dlg").close(); msg("Uloženo."); items = null; load(); } catch (e) { msg("Uložení se nepovedlo: " + (e.message || e)); }
    };
    $("#dlg").showModal();
  }

  // tisk ve stylu ceníku „LAGO showhouse Praha – ceník (prosinec 2026)“: A4, LAGO Sans, logo vpravo nahoře,
  // každé patro od nové strany, nadpis patra na každé straně, stránkování „n / N“, na konci podmínky dodání (30. 11. 2026)
  let fontCss = null;
  async function fonts() {
    if (fontCss) return fontCss;
    try {
      const {data} = await A.sb.from("brand_fonts").select("name,b64");
      const f = Object.fromEntries((data || []).map(r => [r.name, r.b64]));
      fontCss = (f.Medium ? '@font-face{font-family:"LAGO Sans";font-weight:400 600;src:url(data:font/ttf;base64,' + f.Medium + ') format("truetype")}' : "")
        + (f.Bold ? '@font-face{font-family:"LAGO Sans";font-weight:700 900;src:url(data:font/ttf;base64,' + f.Bold + ') format("truetype")}' : "");
    } catch (e) { fontCss = ""; }
    return fontCss;
  }
  const PCSS = '@page{size:A4;margin:0}*{box-sizing:border-box}html,body{margin:0;padding:0}body{font-family:"LAGO Sans","Helvetica Neue",Helvetica,Arial,sans-serif;font-weight:500;color:#111;-webkit-print-color-adjust:exact;print-color-adjust:exact;background:#888}'
    + '.pg{width:210mm;height:297mm;padding:11.6mm 12.6mm 10mm 12.6mm;background:#fff;position:relative;overflow:hidden;margin:0 auto 6mm;display:flex;flex-direction:column}@media print{body{background:#fff}.pg{margin:0;page-break-after:always}.pg:last-child{page-break-after:auto}}'
    + '.hd{display:flex;justify-content:space-between;align-items:flex-start;height:11.2mm}.lbl{font-size:9pt;letter-spacing:.06em;color:#333;margin-top:.4mm}.logo{width:34.3mm;display:block}'
    + '.tt{display:flex;justify-content:space-between;align-items:baseline;border-bottom:.5pt solid #111;padding:3.5mm 0 3.6mm}.tt h1{font-weight:500;font-size:31pt;line-height:1;margin:0;letter-spacing:-.005em}.tt .fl{font-size:20.5pt;font-weight:500}.tt.f2 h1{font-size:24pt}'
    + 'table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:8.4pt;line-height:1.22}col.c1{width:30.8%}col.c2{width:24.6%}col.c3{width:31.4%}col.c4{width:13.2%}'
    + 'th{font-weight:500;font-size:6.9pt;letter-spacing:.16em;text-transform:uppercase;color:#444;text-align:left;padding:4.3mm 0 2.6mm;white-space:nowrap}th.r,td.r{text-align:right}'
    + 'tr.rm td{font-size:7.6pt;letter-spacing:.18em;text-transform:uppercase;color:#111;padding:3.4mm 0 1.4mm;border-bottom:.9pt solid #111}'
    + 'tr.it td{padding:.75mm 2mm .75mm 0;border-bottom:.35pt solid #d6d6d6;vertical-align:top;color:#3a3a3a}tr.it td:first-child{color:#111}tr.it td.r{padding-right:0;color:#111;font-weight:700;white-space:nowrap}'
    + 'tr.sb td:first-child{padding-left:3.3mm;color:#444}b{font-weight:700}.old{color:#8a8a8a;text-decoration:line-through;font-weight:500}.pct{color:#8a8a8a;font-weight:500}.nt{display:block;color:#666;font-size:7.4pt;margin-top:.4mm}'
    + '.ft{margin-top:auto;display:flex;justify-content:space-between;font-size:8pt;letter-spacing:.05em;color:#333;padding-top:3mm}.cond{border-top:.5pt solid #111;margin-top:4mm;padding-top:2.2mm;font-size:8.4pt;line-height:1.5}.cond div{display:flex}.cond .k{width:34mm;flex:none}.cond .v{flex:1}.cond .p{font-weight:700;text-align:right;padding-left:4mm;max-width:70mm}';

  async function printDoc(vyprodej) {
    const w = window.open("", "_blank"); if (!w) { msg("Prohlížeč zablokoval nové okno – povolte vyskakovací okna pro ARMAN."); return; }
    w.document.write("<!doctype html><title>Připravuji…</title><p style='font:14px Helvetica'>Připravuji PDF…</p>");
    const fc = await fonts();
    const all = items || [];
    const rows = vyprodej ? all.filter(i => i.sale_price_czk != null && i.status === "k_prodeji")
      : all.filter(i => (i.status === "k_prodeji" || i.status === "rezervace") && i.floor !== "mimo ceník showhouse");
    // podpoložky jen pod položkou, která v tisku zůstala
    const keep = []; let lastMain = false;
    for (const i of all) { if (!i.is_sub) lastMain = rows.includes(i); if (rows.includes(i) || (i.is_sub && lastMain && !vyprodej)) keep.push(i); }
    const d = new Date(), mesic = d.toLocaleDateString("cs-CZ", {month: "long", year: "numeric"}), den = d.getDate() + ". " + (d.getMonth() + 1) + ". " + d.getFullYear();
    const title = vyprodej ? "LAGO showhouse Praha - výprodej (" + den + ")" : "LAGO showhouse Praha - ceník (" + mesic + ")";
    const logo = new URL("logo-lago.png", location.href).href;
    const cols = vyprodej ? '<colgroup><col style="width:25%"><col style="width:19%"><col style="width:21%"><col style="width:13%"><col style="width:8%"><col style="width:14%"></colgroup>'
      : '<colgroup><col class="c1"><col class="c2"><col class="c3"><col class="c4"></colgroup>';
    const thead = vyprodej ? "<tr><th>Produkt</th><th>Rozměry (cm)</th><th>Barvy / provedení</th><th class=r>Původní cena</th><th class=r>Sleva</th><th class=r>Cena po slevě</th></tr>"
      : "<tr><th>Produkt</th><th>Rozměry (cm)</th><th>Barvy / provedení</th><th class=r>Cena bez DPH</th></tr>";
    const ncol = vyprodej ? 6 : 4;
    const rowHtml = i => {
      const base = i.sale_base_czk ?? i.price_czk, pct = +i.sleva_pct || (base ? Math.round(100 * (1 - i.sale_price_czk / base)) : 0);
      const nm = bold(i.name, i.is_sub) + (vyprodej && i.note && !/\(AA /.test(i.note) ? '<span class="nt">' + esc(i.note.replace(/^výprodej jako na lago\.cz:\s*/i, "")) + "</span>" : "");
      return '<tr class="it' + (i.is_sub ? " sb" : "") + '"><td>' + nm + "</td><td>" + esc(i.dims || "") + "</td><td>" + esc(i.finish || "") + "</td>"
        + (vyprodej ? '<td class="r"><span class="old">' + kc(base) + '</span></td><td class="r"><span class="pct">−' + pct + ' %</span></td><td class="r">' + kc(i.sale_price_czk) + "</td>"
          : '<td class="r">' + (i.price_czk != null ? kc(i.price_czk) : "") + "</td>") + "</tr>";
    };
    // bloky po patrech: [patro, [ [místnost, [řádky]] ]]
    const floors = [];
    for (const i of keep) {
      let f = floors[floors.length - 1]; if (!f || f.n !== i.floor) floors.push(f = {n: i.floor, rooms: []});
      let r = f.rooms[f.rooms.length - 1]; if (!r || r.n !== i.room) f.rooms.push(r = {n: i.room, rows: []});
      r.rows.push(i);
    }
    const lblFirst = vyprodej ? "Výprodej vystavených produktů · stav k " + den : "Ceník vystavených produktů";
    const lblNext = vyprodej ? "LAGO showhouse Praha · výprodej" : "LAGO showhouse Praha · ceník";
    const row = (k, v, pr) => '<div><span class="k">' + k + '</span><span class="v">' + v + '</span><span class="p">' + (pr || "") + "</span></div>";
    // podmínky výprodeje (AA 1.12.2026): demontáž a zabalení +2 % z původní ceny; doprava a montáž lze přiobjednat
    const cond = '<div class="cond">' + (vyprodej
      ? row("Prodej", "kusy tak, jak jsou vystaveny; do vyprodání zásob") + row("Demontáž a zabalení", "", "+2 % z původní ceny")
        + row("Lze přiobjednat", "doprava vč. montáže (2 osoby, skříňové Iveco)") + row("", "– doprava Praha (paušál)", "2.950,- Kč bez DPH")
        + row("", "– montáž", "950,- Kč bez DPH/os/hod")
        + row("", "– dodání mimo Prahu vč. času na cestě (od hranic Prahy), tam i zpět každá cesta", "paušál Praha 2.950,- Kč bez DPH + 26,- Kč bez DPH/km")
      : row("Dodací lhůta", "", "10–15 týdnů") + row("Možnosti dodání", "doprava a montáž (Praha) vč. likvidace obalového materiálu", "+10 % z ceny nábytku")
        + row("", "nebo osobní vyzvednutí v externím skladu v Praze", "zdarma")) + "</div>";
    w.document.open();
    w.document.write('<!doctype html><html lang="cs"><head><meta charset="utf-8"><title>' + esc(title) + "</title><style>" + fc + PCSS + "</style></head><body></body></html>");
    w.document.close();
    const doc = w.document, body = doc.body;
    try { await doc.fonts.load('500 10pt "LAGO Sans"'); await doc.fonts.load('700 10pt "LAGO Sans"'); } catch (e) {}
    const pages = [];
    const newPage = (floorName) => {
      const first = !pages.length, pg = doc.createElement("div"); pg.className = "pg";
      pg.innerHTML = '<div class="hd"><div class="lbl">' + esc(first ? lblFirst : lblNext) + '</div><img class="logo" src="' + logo + '" alt="LAGO"></div>'
        + (first ? '<div class="tt"><h1>LAGO showhouse Praha</h1><span class="fl">' + esc(floorName) + "</span></div>" : '<div class="tt f2"><h1>' + esc(floorName) + "</h1></div>")
        + "<table>" + cols + "<thead>" + thead + "</thead><tbody></tbody></table>" + '<div class="ft"><span class="ct"></span><span class="pn"></span></div>';
      body.appendChild(pg); pages.push(pg); return pg;
    };
    const fits = pg => { const ft = pg.querySelector(".ft"), tb = pg.querySelector("table"); return tb.getBoundingClientRect().bottom <= ft.getBoundingClientRect().top - 2; };
    // výprodej je krátký: patra bez nové strany, patro v názvu místnosti
    if (vyprodej && floors.length) { const one = {n: "výprodej", rooms: []}; floors.forEach(f => f.rooms.forEach(r => one.rooms.push({n: f.n + " · " + r.n, rows: r.rows}))); floors.splice(0, floors.length, one); }
    for (const f of floors) {
      let pg = newPage(f.n), tb = pg.querySelector("tbody");
      for (const r of f.rooms) {
        const add = html => { tb.insertAdjacentHTML("beforeend", html); return tb.lastElementChild; };
        let hdr = add('<tr class="rm"><td colspan="' + ncol + '">' + esc(r.n) + "</td></tr>");
        r.rows.forEach((i, k) => {
          let tr = add(rowHtml(i));
          if (!fits(pg)) {
            tr.remove(); const moveHdr = k === 0; if (moveHdr) hdr.remove();
            pg = newPage(f.n); tb = pg.querySelector("tbody");
            if (moveHdr || true) hdr = add('<tr class="rm"><td colspan="' + ncol + '">' + esc(r.n) + "</td></tr>");
            add(rowHtml(i));
          }
        });
      }
    }
    // podmínky na konec poslední strany (nevejdou-li se, nová strana)
    let last = pages[pages.length - 1]; last.querySelector("table").insertAdjacentHTML("afterend", cond);
    const condFits = () => last.querySelector(".cond").getBoundingClientRect().bottom <= last.querySelector(".ft").getBoundingClientRect().top - 2;
    if (!condFits()) { last.querySelector(".cond").remove(); last = newPage(floors[floors.length - 1].n); last.querySelector("table").remove(); last.querySelector(".tt").insertAdjacentHTML("afterend", cond); }
    pages.forEach((pg, k) => { pg.querySelector(".pn").textContent = (k + 1) + " / " + pages.length; });
    last.querySelector(".ct").textContent = "www.lago.cz · info@lago.cz · +420 777 911 337";
    const img = last.querySelector("img"); if (!img.complete) await new Promise(r => { img.onload = img.onerror = r; });
    setTimeout(() => w.print(), 300);
  }
  const pdf = () => printDoc(false);
  window.__renderShow = () => (state.shf || "cenik") === "cenik" ? render() : state.shf === "vyprodej" ? renderVp() : null;
  // výprodej: položky z ceníku LAGO showhouse Praha se slevou, ceny bez DPH (30. 11. 2026)
  function renderVp(own) {
    if (!items) { load(); return '<div class="empty">Načítám…</div>'; }
    const vp = items.filter(i => i.sale_price_czk != null && i.status !== "stazeno" && i.status !== "prodano");
    const sum = vp.reduce((a, i) => a + (+i.sale_price_czk || 0), 0);
    return '<div class="shead">' + (own ? "" : sel()) + '<span class="sub">' + vp.length + " položek ve výprodeji · po slevě celkem " + esc(kc(sum)) + ' bez DPH</span><button type="button" class="btn dark" id="vp-pdf">Výprodej PDF</button></div>'
      + '<p class="sub" style="margin:0 0 8px">Údaje a plné ceny z ceníku LAGO showhouse Praha, ceny bez DPH. Slevu a cenu po slevě měníte kliknutím na řádek (i v přehledu „vystavené“). Rezervace jsou podbarvené žlutě.</p>'
      + (vp.length ? '<div class="shc-wrap">' + table(vp) + "</div>" : '<div class="empty">Ve výprodeji teď nic není.</div>');
  }
  const vpPdf = () => printDoc(true);
  document.addEventListener("click", e => {
    const op = e.target.closest("[data-ocp]"); if (op) { e.preventDefault(); e.stopPropagation(); if (op.dataset.ocp) openOc(op.dataset.ocp); return; }
    if (state.tab !== "show" && state.tab !== "vyp") return;
    const pk = e.target.closest("[data-ocpick]"); if (pk) { e.stopPropagation(); pickOc(pk.dataset.ocpick); return; }
    const r = e.target.closest("[data-shc]"); if (r) { edit(r.dataset.shc); return; }
    if (e.target.id === "shc-new") edit(null);
    if (e.target.id === "shc-all") { state.shAll = !state.shAll; A.render(); return; }
    if (e.target.id === "shc-pdf") pdf();
    if (e.target.id === "vp-pdf") vpPdf();
  });
  document.addEventListener("change", e => { if (e.target.id === "shf") { state.shf = e.target.value; A.render(); } }, true);
  // samostatná záložka Výprodej za Showhouse (30. 11. 2026)
  const tabsEl = document.querySelector(".tabs"), shb = document.getElementById("t-show");
  let vb = document.getElementById("t-vyp");
  if (tabsEl && shb && !vb) {
    vb = document.createElement("button"); vb.setAttribute("role", "tab"); vb.id = "t-vyp"; vb.setAttribute("aria-selected", "false"); vb.textContent = "Výprodej";
    shb.after(vb);
  }
  if (vb) vb.onclick = () => { state.tab = "vyp"; A.render(); };
  (window.ARMAN_POST = window.ARMAN_POST || []).push(() => {
    const on = state.tab === "vyp", t = document.getElementById("t-vyp");
    if (t) { t.setAttribute("aria-selected", on); t.style.display = (state.sec || "lago") === "lago" ? "" : "none"; }
    if (!on) return;
    document.querySelectorAll('.tabs [role=tab]:not(#t-vyp)').forEach(x => x.setAttribute("aria-selected", "false"));
    const sub = document.getElementById("subtabs"); if (sub) sub.style.display = "none";
    $("#title").textContent = "Výprodej – LAGO showhouse Praha";
    $("#add").hidden = true;
    $("#list").innerHTML = renderVp(true);
  });
  // záložka Vybavení (příslušenství, doplňky Air Villa I – soupis zima 2026) za Výprodejem; nákup jen vedení (30. 11. 2026)
  let eq = null, eqLoading = false;
  async function loadEq() {
    if (eqLoading) return; eqLoading = true;
    try {
      const r = await A.sb.from("showhouse_equipment").select("*").order("pos"); if (r.error) throw r.error;
      eq = r.data || [];
      if (ved()) { const c = await A.sb.from("showhouse_equipment_costs").select("item_id,nc_czk"); const m = Object.fromEntries((c.data || []).map(x => [x.item_id, x.nc_czk])); eq.forEach(i => { i.nc = m[i.id]; }); }
    } catch (e) { eq = []; msg("Vybavení se nepodařilo načíst: " + (e.message || e)); }
    eqLoading = false; if (state.tab === "vyb") A.render();
  }
  function renderEq() {
    if (!eq) { loadEq(); return '<div class="empty">Načítám…</div>'; }
    const v = ved(), sum = eq.reduce((a, i) => a + (+i.price_czk || 0), 0), nsum = eq.reduce((a, i) => a + (+i.nc || 0), 0);
    let out = "", sec = null, grp;
    const head = '<tr class="shc-h"><th>Produkt</th><th>Rozměry / typ</th><th>Barvy / provedení</th><th class="r">Cena bez DPH</th>' + (v ? '<th class="r">Nákup</th>' : "") + "</tr>";
    for (const i of eq) {
      if (i.section !== sec) { if (sec !== null) out += "</tbody></table>"; sec = i.section; grp = undefined; out += '<h2 class="shc-floor">' + esc(sec) + '</h2><table class="shc"><thead>' + head + "</thead><tbody>"; }
      if (i.grp !== grp) { grp = i.grp; if (grp) out += '<tr class="shc-room"><td colspan="' + (v ? 5 : 4) + '">' + esc(grp) + "</td></tr>"; }
      out += '<tr class="shc-r"><td>' + esc(i.name || "") + (i.note ? ' <span class="sub">' + esc(i.note) + "</span>" : "") + "</td><td>" + esc(i.dims || "") + "</td><td>" + esc(i.finish || "") + '</td><td class="r">' + kc(i.price_czk) + "</td>" + (v ? '<td class="r">' + (i.nc != null ? kc(i.nc) : "–") + "</td>" : "") + "</tr>";
    }
    if (sec !== null) out += "</tbody></table>";
    return '<div class="shead"><span class="sub">Příslušenství a doplňky (Air Villa I) · ' + eq.length + " položek · celkem " + esc(kc(sum)) + " bez DPH" + (v ? " · nákup " + esc(kc(nsum)) : "") + "</span></div>"
      + '<p class="sub" style="margin:0 0 8px">Ze soupisu zima 2026 (list „AV I vybavení“), ceny bez DPH.</p><div class="shc-wrap">' + out + "</div>";
  }
  let eb = document.getElementById("t-vyb");
  if (vb && !eb) { eb = document.createElement("button"); eb.setAttribute("role", "tab"); eb.id = "t-vyb"; eb.setAttribute("aria-selected", "false"); eb.textContent = "Vybavení"; vb.after(eb); }
  if (eb) eb.onclick = () => { state.tab = "vyb"; A.render(); };
  (window.ARMAN_POST = window.ARMAN_POST || []).push(() => {
    const on = state.tab === "vyb", t = document.getElementById("t-vyb");
    if (t) { t.setAttribute("aria-selected", on); t.style.display = (state.sec || "lago") === "lago" ? "" : "none"; }
    if (!on) return;
    document.querySelectorAll('.tabs [role=tab]:not(#t-vyb)').forEach(x => x.setAttribute("aria-selected", "false"));
    const sub = document.getElementById("subtabs"); if (sub) sub.style.display = "none";
    $("#title").textContent = "Vybavení – příslušenství a doplňky";
    $("#add").hidden = true;
    $("#list").innerHTML = renderEq();
  });
  const css = document.createElement("style");
  css.textContent = ".shc-wrap{overflow-x:auto}.shc-floor{font-weight:400;font-size:26px;margin:22px 0 8px}table.shc{width:100%;border-collapse:collapse;font-size:13px;margin-bottom:10px}"
    + ".shc th{font-weight:400!important;font-size:10px;letter-spacing:.14em;text-transform:uppercase;text-align:left;border-bottom:1px solid #111;padding:6px 6px}.shc td{padding:5px 6px;border-bottom:1px solid #e3e3e3;vertical-align:top}"
    + ".shc .r{text-align:right;white-space:nowrap}.shc-room td{font-size:11px;letter-spacing:.18em;text-transform:uppercase;padding-top:16px;border-bottom:1px solid #111}"
    + ".shc tr.sub td:first-child{padding-left:22px;color:#444}.shc tr[data-shc]{cursor:pointer}.shc tr[data-shc]:hover td{background:#f6f6f6}"
    + ".shc tr.st-prodano td{color:#999;text-decoration:line-through}.shc tr.st-prodano td:last-child{text-decoration:none}.shc tr.st-rezervace td{background:#fff7d6}.shc tr.st-stazeno td{color:#bbb}"
    + ".shc tr.shc-sale td{background:#fdf1ef}.shc-vp{color:#d9213a;white-space:nowrap}.shc-old{color:#999}"
    + ".shc-st{font-size:11px;border:1px solid #999;padding:0 5px;white-space:nowrap}.shc b{font-weight:600!important}";
  document.head.appendChild(css);
})();

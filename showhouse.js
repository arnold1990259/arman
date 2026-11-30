// ARMAN – Showhouse: přehled vystavených položek ve stylu ceníku „LAGO showhouse Praha – ceník“ (30. 11. 2026).
// Data: showhouse_pricelist (převzato z ceníku prosinec 2026); nákup (EUR) jen pro vedení (showhouse_pricelist_costs, RLS).
(function () {
  const A = window.ARMAN; if (!A) return;
  const state = new Proxy({}, {get: (_, p) => A.state[p], set: (_, p, v) => (A.state[p] = v, true)});
  const $ = A.$, esc = A.esc, rpc = A.rpc, msg = A.msg, fld = A.fld, inp = A.inp, opt = A.opt;
  const ST = [["k_prodeji", "k prodeji"], ["rezervace", "rezervace"], ["prodano", "prodáno"], ["stazeno", "staženo z ceníku"]];
  const STN = Object.fromEntries(ST);
  const NOBOLD = /^(XGlass|Wildwood|LED|Display|Weightless|Cinema|Consolle|Niche|Centerpiece|Soft|Slim|Roundy|Glass|Y|U|N\.O\.W\.)$/;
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

  function table(rows, forPrint) {
    let out = "", floor = null, room = null;
    const v = !forPrint && ved();
    const head = '<tr class="shc-h"><th>Produkt</th><th>Rozměry (cm)</th><th>Barvy / provedení</th><th class="r">Cena bez DPH</th>' + (v ? '<th class="r">Nákup</th>' : "") + (forPrint ? "" : "<th>Stav</th>") + "</tr>";
    for (const i of rows) {
      if (i.floor !== floor) { if (floor !== null) out += "</tbody></table>"; floor = i.floor; room = null; out += '<h2 class="shc-floor">' + esc(floor) + '</h2><table class="shc"><thead>' + head + "</thead><tbody>"; }
      if (i.room !== room) { room = i.room; out += '<tr class="shc-room"><td colspan="' + (forPrint ? 4 : v ? 6 : 5) + '">' + esc(room) + "</td></tr>"; }
      const nck = i.nc_czk != null ? +i.nc_czk : i.nc_eur != null ? i.nc_eur * kurz() : null, vp = i.sale_price_czk != null;   // výprodej: sleva a cena po slevě
      const cena = i.price_czk != null ? (vp ? '<s class="shc-old" title="' + (i.sale_base_czk != null ? "původní cena ve výprodeji (dle lago.cz); v ceníku " + esc(kc(i.price_czk)) : "") + '">' + kc(i.sale_base_czk ?? i.price_czk) + '</s><br><span class="shc-vp">−' + esc(String(+i.sleva_pct || Math.round(100 * (1 - i.sale_price_czk / (i.sale_base_czk ?? i.price_czk))))) + " % → " + kc(i.sale_price_czk) + "</span>" : kc(i.price_czk)) : i.is_sub ? "v ceně" : "";
      out += '<tr class="shc-r' + (i.is_sub ? " sub" : "") + " st-" + i.status + (vp ? " shc-sale" : "") + '"' + (forPrint ? "" : ' data-shc="' + esc(i.id) + '" tabindex="0"') + "><td>" + bold(i.name, i.is_sub) + "</td><td>" + esc(i.dims || "") + "</td><td>" + esc(i.finish || "") + '</td><td class="r">' + cena + "</td>"
        + (v ? '<td class="r" title="' + esc(i.nc_czk != null ? "soupis zima 2026" + (i.nc_note ? " – " + i.nc_note : "") : i.nc_eur != null ? i.nc_eur.toLocaleString("cs-CZ") + " EUR × kurz " + kurz() : "nákup zatím nevyplněn") + '">' + (nck != null ? kc(nck) : "–") + "</td>" : "")
        + (forPrint ? "" : "<td>" + (i.status !== "k_prodeji" ? '<span class="shc-st">' + esc(STN[i.status] || i.status) + "</span>" : "") + (i.note ? ' <span class="sub">' + esc(i.note) + "</span>" : "") + "</td>") + "</tr>";
    }
    return out + (floor !== null ? "</tbody></table>" : "");
  }

  function render() {
    if (!items) { load(); return '<div class="empty">Načítám ceník showhouse…</div>'; }
    const q = (state.q || "").toLowerCase();
    const rows = items.filter(i => !q || [i.name, i.room, i.floor, i.finish, i.dims, i.note].join(" ").toLowerCase().includes(q));
    const live = items.filter(i => i.status === "k_prodeji" || i.status === "rezervace");
    const sum = live.reduce((a, i) => a + (+i.price_czk || 0), 0), nvp = live.filter(i => i.sale_price_czk != null).length;
    return '<div class="shead">' + sel() + '<span class="sub">' + live.length + " položek v ceníku · celkem " + esc(kc(sum)) + " bez DPH" + (nvp ? ' · <span class="shc-vp">ve výprodeji ' + nvp + "</span>" : "")
      + (items.some(i => i.status === "prodano") ? " · prodáno " + items.filter(i => i.status === "prodano").length : "") + "</span>"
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

  // nový ceník k tisku / uložení do PDF – stejné členění a sloupce jako ceník LAGO showhouse Praha
  function pdf() {
    const live = (items || []).filter(i => i.status === "k_prodeji" || i.status === "rezervace");
    const d = new Date(), mesic = d.toLocaleDateString("cs-CZ", {month: "long", year: "numeric"});
    const w = window.open("", "_blank"); if (!w) { msg("Prohlížeč zablokoval nové okno – povolte vyskakovací okna pro ARMAN."); return; }
    w.document.write('<!doctype html><html lang="cs"><head><meta charset="utf-8"><title>LAGO showhouse Praha - ceník (' + esc(mesic) + ')</title><style>'
      + '@page{size:A4;margin:16mm 14mm 16mm 14mm}body{font-family:"LAGO Sans","Helvetica Neue",Helvetica,Arial,sans-serif;font-weight:500;color:#111;font-size:9pt;margin:0}'
      + '.top{display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:6mm}.top small{letter-spacing:.12em;font-size:8pt}.logo{background:#111;color:#fff;font-weight:700;letter-spacing:.06em;padding:2mm 4mm;font-size:12pt}'
      + 'h1{font-weight:500;font-size:26pt;margin:2mm 0 6mm}h2.shc-floor{font-weight:500;font-size:20pt;margin:8mm 0 3mm;break-before:auto}'
      + 'table.shc{width:100%;border-collapse:collapse;margin-bottom:4mm}.shc th{font-weight:500;font-size:6.5pt;letter-spacing:.14em;text-transform:uppercase;text-align:left;border-bottom:.4pt solid #111;padding:1.5mm 1mm}'
      + '.shc td{padding:1.2mm 1mm;border-bottom:.3pt solid #ccc;vertical-align:top}.shc .r{text-align:right;white-space:nowrap}.shc tr.sub td:first-child{padding-left:4mm}'
      + '.shc-room td{font-size:7.5pt;letter-spacing:.18em;text-transform:uppercase;padding-top:4mm;border-bottom:.4pt solid #111}.shc td:nth-child(2),.shc td:nth-child(3){font-size:8pt}b{font-weight:700}'
      + 'tr.shc-sale td{background:#fdf1ef}.shc-vp{color:#d9213a}.shc-old{color:#999}tr{break-inside:avoid}.foot{margin-top:8mm;font-size:8pt;line-height:1.6}</style></head><body>'
      + '<div class="top"><small>CENÍK VYSTAVENÝCH PRODUKTŮ</small><span class="logo">LAGO</span></div><h1>LAGO showhouse Praha</h1>'
      + table(live, true)
      + '<div class="foot">Ceny jsou uvedeny bez DPH. Platnost: ' + esc(mesic) + '.<br>Možnosti dodání: doprava a montáž (Praha) vč. likvidace obalového materiálu, nebo osobní vyzvednutí v externím skladu v Praze.<br>www.lago.cz · info@lago.cz</div>'
      + "<script>document.fonts.ready.then(()=>setTimeout(()=>print(),300))<\/script></body></html>");
    w.document.close();
  }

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
  function vpPdf() {
    const vp = (items || []).filter(i => i.sale_price_czk != null && i.status === "k_prodeji");
    const d = new Date(), mesic = d.toLocaleDateString("cs-CZ", {day: "numeric", month: "numeric", year: "numeric"});
    const w = window.open("", "_blank"); if (!w) { msg("Prohlížeč zablokoval nové okno – povolte vyskakovací okna pro ARMAN."); return; }
    w.document.write('<!doctype html><html lang="cs"><head><meta charset="utf-8"><title>Výprodej LAGO – stav k ' + esc(mesic) + '</title><style>'
      + '@page{size:A4;margin:16mm 14mm}body{font-family:"LAGO Sans","Helvetica Neue",Helvetica,Arial,sans-serif;font-weight:500;color:#111;font-size:9pt;margin:0}.top{display:flex;justify-content:space-between;margin-bottom:6mm}.top small{letter-spacing:.12em;font-size:8pt}.logo{background:#111;color:#fff;font-weight:700;letter-spacing:.06em;padding:2mm 4mm;font-size:12pt}'
      + 'h1{font-weight:500;font-size:26pt;margin:2mm 0 6mm}h2.shc-floor{font-weight:500;font-size:16pt;margin:6mm 0 2mm}table.shc{width:100%;border-collapse:collapse}.shc th{font-weight:500;font-size:6.5pt;letter-spacing:.14em;text-transform:uppercase;text-align:left;border-bottom:.4pt solid #111;padding:1.5mm 1mm}'
      + '.shc td{padding:1.2mm 1mm;border-bottom:.3pt solid #ccc;vertical-align:top}.shc .r{text-align:right;white-space:nowrap}.shc-room td{font-size:7.5pt;letter-spacing:.18em;text-transform:uppercase;padding-top:4mm;border-bottom:.4pt solid #111}.shc-vp{color:#d9213a}.shc-old{color:#999}b{font-weight:700}tr{break-inside:avoid}.foot{margin-top:8mm;font-size:8pt;line-height:1.6}</style></head><body>'
      + '<div class="top"><small>VÝPRODEJ VYSTAVENÝCH PRODUKTŮ · STAV K ' + esc(mesic) + '</small><span class="logo">LAGO</span></div><h1>LAGO showhouse Praha – výprodej</h1>'
      + table(vp, true) + '<div class="foot">Ceny jsou uvedeny bez DPH. Prodej kusů tak, jak jsou vystaveny; do vyprodání zásob.<br>www.lago.cz · info@lago.cz</div>'
      + "<script>document.fonts.ready.then(()=>setTimeout(()=>print(),300))<\/script></body></html>");
    w.document.close();
  }
  document.addEventListener("click", e => {
    if (state.tab !== "show" && state.tab !== "vyp") return;
    const r = e.target.closest("[data-shc]"); if (r) { edit(r.dataset.shc); return; }
    if (e.target.id === "shc-new") edit(null);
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

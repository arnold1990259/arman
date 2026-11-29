// ARMAN – zakázky LAGO (Objednávky + Přehled realizovaných). Od 29. 11. 2026 hlavní místo pro zakázky (dříve list „obj. 26+“).
(function () {
  const A = window.ARMAN; if (!A) return;
  const state = new Proxy({}, {get: (_, p) => A.state[p], set: (_, p, v) => (A.state[p] = v, true)});
  const $ = A.$, esc = A.esc, rpc = A.rpc, msg = A.msg, fld = A.fld, inp = A.inp, opt = A.opt;
  const STATUS = [["bez barvy", "Rozpracováno (bílá)"], ["čeká na LAGO", "Čeká na LAGO – nakládka (tmavě červená)"], ["problém", "Problém (červená)"], ["hotovo", "Hotovo – realizováno (zelená)"]];
  const HL = [["", "bez zvýraznění"], ["zluta", "Žlutá – upozornění / reklamace"], ["svetle", "Světle žlutá – poznámka k vyúčtování"]];
  const costsEditor = id => window.__editOrderCosts(id);   // původní okno: náklady a předávací protokol

  const q = () => (state.q || "").toLowerCase();
  const hit = o => !q() || [o.number, o.client_label, o.bracket_note, o.spec, o.notes, o.arch, o.loading_weeks, (o.oc_lines || []).map(x => x.oc + " " + x.pkg).join(" ")].join(" ").toLowerCase().includes(q());

  window.__renderOrders = function () {
    const real = state.tab === "real";
    const ls = state.orders.filter(o => (real ? o.status === "hotovo" : o.status !== "hotovo") && hit(o));
    if (!ls.length) return '<div class="empty">Nic nenalezeno.</div>';
    const lim = real && !q() ? 300 : 1000, shown = ls.slice(0, lim);
    let html = '<div class="zk-legend"><span class="zk-sw" style="background:#fff"></span>rozpracováno <span class="zk-sw" style="background:#b13b3c"></span>čeká na LAGO (nakládka) <span class="zk-sw" style="background:#ff0000"></span>problém <span class="zk-sw" style="background:#ffff00"></span>upozornění <span class="zk-sw" style="background:#8ab047"></span>hotovo</div>'
      + '<div class="zk-wrap"><table class="zk"><thead><tr><th>zakázka</th><th>akce</th><th>specifikace</th><th>nakládka It<br>ref. číslo LAGO</th><th>D + M<br>balení</th><th>poznámka</th></tr></thead><tbody>';
    let per = null;
    for (const o of shown) {
      const p = o.sheet_period || "";
      if (p !== per) { per = p; html += '<tr class="zk-per"><td colspan="6">' + esc(p || "bez období") + "</td></tr>"; }
      const cls = "zk-o" + (o.status === "hotovo" ? " zk-done" : o.status === "problém" ? " zk-prob" : "") + (o.highlight === "zluta" ? " zk-hl" : "");
      const oc = (o.oc_lines || []);
      const dl = window.__dlChip ? window.__dlChip(o.id) : "";
      html += '<tr class="' + cls + '" tabindex="0" data-order="' + esc(o.id) + '">'
        + '<td class="zk-n">' + esc(o.number) + "</td>"
        + "<td><b>" + esc(o.client_label || "") + "</b>" + (o.bracket_note ? "<br>(" + esc(o.bracket_note) + ")" : "") + (o.arch && o.arch !== o.bracket_note ? '<br><span class="sub">' + esc(o.arch) + "</span>" : "") + "</td>"
        + "<td>" + esc(o.spec || "") + dl + (+o.proposals ? '<br><span class="chip ai">' + esc(o.proposals) + " náklad k potvrzení</span>" : "") + "</td>"
        + '<td class="zk-d">' + (o.loading_weeks ? '<div class="zk-wk' + (o.status === "čeká na LAGO" ? " zk-wait" : "") + '">' + esc(o.loading_weeks) + "</div>" : "") + oc.map(x => "<div>" + (x.oc ? (/^\d/.test(x.oc) ? "OC " : "") + esc(x.oc) : "&nbsp;") + "</div>").join("") + "</td>"
        + '<td class="zk-d">' + (o.loading_weeks ? "<div>&nbsp;</div>" : "") + oc.map(x => "<div>" + (esc(x.pkg || "") || "&nbsp;") + "</div>").join("") + "</td>"
        + '<td class="zk-note' + (o.highlight === "svetle" ? " zk-light" : "") + '">' + esc(o.notes || "").replace(/ \| /g, "<br>") + "</td></tr>";
    }
    html += "</tbody></table></div>";
    if (ls.length > lim) html += '<div class="empty">Zobrazeno ' + lim + " z " + ls.length + ". Starší najdete hledáním.</div>";
    return html;
  };

  function ocText(o) { return (o.oc_lines || []).map(x => (x.oc || "") + (x.pkg ? " ; " + x.pkg : "")).join("\n"); }
  function parseOc(t) { return t.split("\n").map(l => l.trim()).filter(Boolean).map(l => { const [oc, ...rest] = l.split(";"); return {oc: oc.replace(/^OC\s*/i, "").trim(), pkg: rest.join(";").trim()}; }); }

  async function editZak(id) {
    const o = id ? state.orders.find(x => x.id === id) : {number: "", client_label: "", status: "bez barvy", oc_lines: [], sheet_period: ""};
    if (!o) return;
    let next = "";
    if (!id) { try { next = await rpc("app_next_order_number", {}); } catch (e) { next = ""; } }
    $("#ed").innerHTML = "<h2>" + (id ? "Zakázka " + esc(o.number) : "Nová zakázka") + "</h2>"
      + (id ? "" : fld("Číslo zakázky", inp("z-num", next)))
      + fld("Klient (akce)", inp("z-cl", o.client_label || ""))
      + fld("V závorce (architekt, firma, místo)", inp("z-br", o.bracket_note || ""))
      + fld("Specifikace", '<textarea id="z-spec" rows="2">' + esc(o.spec || "") + "</textarea>", true)
      + fld("Nakládka It (týdny, např. 49 - 50)", inp("z-wk", o.loading_weeks || ""))
      + fld("Stav (barva)", '<select id="z-st">' + opt(STATUS, o.status || "bez barvy") + "</select>")
      + fld("Ref. čísla LAGO a balení – řádek = OC ; balení", '<textarea id="z-oc" rows="4" placeholder="77 ; 6ks/108kg/0,4m3">' + esc(ocText(o)) + "</textarea>", true)
      + fld("Poznámka (úhrady, D+M, vyúčtování)", '<textarea id="z-no" rows="3">' + esc((o.notes || "").replace(/ \| /g, "\n")) + "</textarea>", true)
      + fld("Kontakt / adresa", inp("z-ct", o.client_contact || ""))
      + fld("Zvýraznění", '<select id="z-hl">' + opt(HL, o.highlight || "") + "</select>")
      + fld("Období (nadpis skupiny)", inp("z-per", o.sheet_period || ""))
      + fld("Termín dodání", '<label style="display:flex;gap:8px;align-items:center;font-weight:500"><input type="checkbox" id="z-nd"' + (o.no_delivery ? " checked" : "") + '> bez termínu dodání (např. kauce za návrh)</label>')
      + (o.updated_by_name ? '<p class="sub full">Naposledy upravil(a): ' + esc(o.updated_by_name) + ", " + esc(new Date(o.updated_at).toLocaleString("cs-CZ")) + "</p>" : "")
      + '<div class="acts">' + (id ? '<button type="button" class="btn" id="z-hist">Historie změn</button><button type="button" class="btn" id="z-costs">Náklady a protokol</button>' : "")
      + '<button type="button" class="btn" id="x">Zavřít</button><button type="button" class="btn dark" id="save">Uložit</button></div>';
    $("#x").onclick = () => $("#dlg").close();
    if (id) {
      $("#z-costs").onclick = () => costsEditor(id);
      $("#z-hist").onclick = () => showHist(o);
    }
    $("#save").onclick = async () => {
      const v = {number: id ? o.number : $("#z-num").value.trim(), client_label: $("#z-cl").value, bracket_note: $("#z-br").value, spec: $("#z-spec").value,
        loading_weeks: $("#z-wk").value, status: $("#z-st").value, oc_lines: parseOc($("#z-oc").value),
        notes: $("#z-no").value.split("\n").map(s => s.trim()).filter(Boolean).join(" | "), client_contact: $("#z-ct").value,
        highlight: $("#z-hl").value, sheet_period: $("#z-per").value, no_delivery: $("#z-nd").checked};
      if (!v.client_label.trim()) { msg("Vyplňte klienta."); return; }
      try { await rpc("app_save_order", {p_id: id || null, v}); $("#dlg").close(); msg("Uloženo."); await A.load(); } catch (e) { msg("Uložení se nepovedlo: " + (e.message || e)); }
    };
    if (!$("#dlg").open) $("#dlg").showModal();
  }

  const FN = {client_label: "klient", bracket_note: "v závorce", spec: "specifikace", loading_weeks: "nakládka", status: "stav", oc_lines: "OC / balení", notes: "poznámka", client_contact: "kontakt", highlight: "zvýraznění", sheet_period: "období", no_delivery: "bez termínu dodání", lago_oc_refs: null, packages_note: null};
  async function showHist(o) {
    let rows = [];
    try { rows = await rpc("app_order_log", {p_order: o.id}) || []; } catch (e) { msg("Historii se nepodařilo načíst: " + (e.message || e)); return; }
    const val = v => typeof v === "object" && v !== null ? (Array.isArray(v) ? v.map(x => x.oc ? x.oc + (x.pkg ? " " + x.pkg : "") : JSON.stringify(x)).join(", ") : JSON.stringify(v)) : String(v ?? "–");
    $("#ed").innerHTML = "<h2>Historie zakázky " + esc(o.number) + "</h2>" + (rows.length ? '<ul class="kal-log">' + rows.map(r => "<li><small>" + esc(new Date(r.at).toLocaleString("cs-CZ")) + " – " + esc(r.who || "systém") + " " + (r.action === "zalozeno" ? "založil(a)" : "změnil(a)") + "</small>"
      + (r.action === "zmeneno" ? Object.entries(r.changes || {}).filter(([k]) => FN[k]).map(([k, c]) => "<br>" + esc(FN[k]) + ": „" + esc(val(c.z)) + "“ → „" + esc(val(c.na)) + "“").join("") : "") + "</li>").join("") + "</ul>" : '<p class="sub">Zatím žádné změny v ARMAN.</p>')
      + '<div class="acts"><button type="button" class="btn" id="back">Zpět</button><button type="button" class="btn" id="x">Zavřít</button></div>';
    $("#x").onclick = () => $("#dlg").close();
    $("#back").onclick = () => editZak(o.id);
  }

  window.__editOrder = editZak;
  window.newOrder = () => editZak(null);

  const css = document.createElement("style");
  css.textContent = ".zk-wrap{overflow-x:auto}.zk{border-collapse:collapse;width:100%;font-size:13px}.zk th,.zk td{border:1px solid #cfcfcf;padding:4px 6px;vertical-align:top;text-align:left}.zk thead th{font-size:11px;text-transform:uppercase;letter-spacing:.04em;background:var(--bg,#fff);text-align:center}.zk tr.zk-per td{background:#6c4e91;color:#fff;font-weight:700;font-size:12px;padding:3px 6px}.zk tr.zk-o{cursor:pointer}.zk tr.zk-o:hover td{filter:brightness(.97)}.zk tr.zk-o:focus-visible{outline:2px solid #111}.zk td.zk-n{white-space:nowrap;font-weight:600}.zk td.zk-d{white-space:nowrap}.zk td.zk-d div{min-height:1.35em}.zk tr.zk-done td{background:#8ab047}.zk tr.zk-prob td{background:#ff0000}.zk tr.zk-hl td{background:#ffff00}.zk td.zk-light{background:#fff2cc!important}.zk .zk-wk{font-weight:700}.zk .zk-wk.zk-wait{background:#b13b3c;color:#fff;padding:0 4px;display:inline-block}.zk td:nth-child(3){min-width:200px}.zk td.zk-note{min-width:240px}.zk-legend{font-size:12px;margin:0 0 8px;display:flex;flex-wrap:wrap;gap:4px 10px;align-items:center}.zk-sw{display:inline-block;width:14px;height:14px;border:1px solid #999;vertical-align:-2px;margin-right:3px}";
  document.head.appendChild(css);
})();

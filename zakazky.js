// ARMAN – zakázky LAGO (Objednávky + Přehled realizovaných). Od 29. 11. 2026 hlavní místo pro zakázky (dříve list „obj. 26+“).
(function () {
  const A = window.ARMAN; if (!A) return;
  const state = new Proxy({}, {get: (_, p) => A.state[p], set: (_, p, v) => (A.state[p] = v, true)});
  const $ = A.$, esc = A.esc, rpc = A.rpc, msg = A.msg, fld = A.fld, inp = A.inp, opt = A.opt;
  const STATUS = [["bez barvy", "Rozpracováno (bílá)"], ["čeká na LAGO", "Čeká na LAGO – nakládka (tmavě červená)"], ["problém", "Problém (červená)"], ["hotovo", "Hotovo – realizováno (zelená)"]];
  const HL = [["", "bez zvýraznění"], ["zluta", "Žlutá – upozornění / reklamace"], ["svetle", "Světle žlutá – poznámka k vyúčtování"], ["oranzova", "Oranžová – zvláštní podmínky (např. platební)"]];
  const costsEditor = id => window.__editOrderCosts(id);   // původní okno: náklady a předávací protokol

  const q = () => (state.q || "").toLowerCase();
  const hit = o => !q() || [o.number, o.client_label, o.bracket_note, o.spec, o.notes, o.arch, o.loading_weeks, (o.oc_lines || []).map(x => x.oc + " " + x.pkg).join(" ")].join(" ").toLowerCase().includes(q());

  let ocMap = null, files = null, pay = null, mont = null, sup = null, ocSt = null, fa = null, dm = null, pc = null, paidOn = null, loadingX = false;
  const SUPPLIERS = ["LAGO", "Miele", "Franke", "Favia", "Quooker", "Blanco", "Gaggenau", "Siemens", "Bora", "Grohe"];
  const todayIso = () => new Date().toISOString().slice(0, 10);
  const nextMont = id => ((mont || {})[id] || []).map(m => m.day).filter(d => d >= todayIso()).sort()[0];
  const daysTo = d => Math.round((new Date(d + "T00:00:00") - new Date(todayIso() + "T00:00:00")) / 86400000);
  // montážní podklady potřeba? ručně (needs_podklady) nebo odhad: sestavy/kuchyně/skříně/interiér ano, jeden solitér ne
  const BIG = /kuchy|linka|šatn|walk-in|skří|skrin|knihov|koupel|kompozic|interi|obývac|obyvac|byt|rezidenc|n\.o\.w|36e8|et voil|pracovn|vestav|stěn|sten|showhouse|vybaven/i;
  const SMALL = /^(\s*(\d+\s*(x|ks)\s*)?(stůl|stul|stolek|židle|zidle|křeslo|kreslo|postel|matrace|sedačka|sedacka|sedací|pouf|koberec|lavice|zrcadlo|police|deska|sklo|krycí|náhradní|nahradni|reklamace|kování|úchytk|víko|dvířka|dvirka|výprodej|vyprodej|montážní práce|vzorky|lampa|svítidlo)\b)/i;
  function needsPodklady(o) {
    if (o.needs_podklady === true || o.needs_podklady === false) return o.needs_podklady;
    const sp = (o.spec || "").trim();
    if (BIG.test(sp) || (o.oc_lines || []).filter(x => x.oc).length >= 3) return true;
    if (!sp || SMALL.test(sp) || o.no_delivery) return false;
    return (sp.match(/[,+]/g) || []).length >= 2;
  }
  async function loadExtra() {
    if (loadingX) return; loadingX = true;
    try { ocMap = await rpc("app_oc_docs", {}) || {}; } catch (e) { ocMap = {}; }
    try { files = await rpc("app_order_files", {}) || {}; } catch (e) { files = {}; }
    try { pay = await rpc("app_order_pay", {}) || {}; } catch (e) { pay = {}; }
    try { mont = await rpc("app_order_montaze", {}) || {}; } catch (e) { mont = {}; }
    try { sup = await rpc("app_order_supplies", {}) || {}; } catch (e) { sup = {}; }
    try { ocSt = await rpc("app_order_oc_status", {}) || {}; } catch (e) { ocSt = {}; }
    try { fa = await rpc("app_order_invoice_docs", {}) || {}; } catch (e) { fa = {}; }
    try { dm = await rpc("app_order_dm", {}) || {}; } catch (e) { dm = {}; }
    try { pc = await rpc("app_order_price_check", {}) || {}; } catch (e) { pc = {}; }
    try { paidOn = await rpc("app_order_paid_on", {}) || {}; } catch (e) { paidOn = {}; }
    loadingX = false; if (["orders", "real"].includes(state.tab)) A.render();
  }
  const PORTAL = "https://my.lago.it/businessportal/s/ordini";
  const ocLink = oc => { const k = String(oc).replace(/^0+/, ""); const d = (ocMap || {})[k];
    return d ? '<a href="#" class="zk-oc" data-ocpath="' + esc(d.path) + '" title="Otevřít ' + esc(d.number) + ' (PDF)">OC ' + esc(oc) + "</a>"
             : '<a class="zk-oc zk-portal" href="' + PORTAL + '" target="_blank" rel="noopener" title="Otevřít v my.lago.it (vyhledejte číslo ' + esc(oc) + ')">OC ' + esc(oc) + "</a>"; };

  window.__renderOrders = function () {
    if (ocMap === null && !loadingX) loadExtra();
    const real = state.tab === "real";
    const ls = state.orders.filter(o => (real ? o.status === "hotovo" : o.status !== "hotovo") && hit(o));
    if (!ls.length) return '<div class="empty">Nic nenalezeno.</div>';
    const lim = real && !q() ? 300 : 1000, shown = ls.slice(0, lim);
    let html = '<div class="zk-legend"><span class="zk-sw" style="background:#fff"></span>rozpracováno <span class="zk-sw" style="background:#b13b3c"></span>čeká na LAGO (nakládka) <span class="zk-sw" style="background:#ff0000"></span>problém <span class="zk-sw" style="background:#ffff00"></span>upozornění <span class="zk-sw" style="background:#ffc000"></span>zvláštní podmínky <span class="zk-sw" style="background:#8ab047"></span>hotovo · jméno klienta: <span class="zk-sw" style="background:#8ab047"></span>zaplaceno <span class="zk-sw" style="background:#ff0000"></span>po splatnosti · podklady: <span class="zk-sw" style="background:#8ab047"></span>nahrány <span class="zk-sw" style="background:#ff0000"></span>chybí</div>'
      + '<div class="zk-wrap"><table class="zk"><thead><tr><th>zakázka</th><th>akce</th><th>specifikace</th><th>nakládka It<br>ref. číslo LAGO</th><th class="zk-thdm">D + M<br>balení</th><th>montáž<br>(kalendář)</th><th>poznámka</th><th class="zk-thn" title="objednávka od klienta / architekta">obj.</th>'+(dmOn()?'<th class="zk-thbil" title="doprava + montáž: příjem (bez DPH) – náklady">D + M<br>bilance</th>':'')+'<th class="zk-thn" title="vydané faktury (poslední verze PDF)">fa.</th><th class="zk-thn" title="montážní podklady">podkl.</th><th class="zk-thsup">dodávky<br>do skladu</th></tr></thead><tbody>';
    let per = null;
    for (const o of shown) {
      const p = o.sheet_period || "";
      if (p !== per) { per = p; html += '<tr class="zk-per"><td colspan="' + (dmOn() ? 12 : 11) + '">' + esc(p || "bez období") + "</td></tr>"; }
      const cls = "zk-o" + (o.status === "hotovo" ? " zk-done" : o.status === "problém" ? " zk-prob" : "") + (o.vyprodej ? " zk-vy" : o.highlight === "zluta" ? " zk-hl" : o.highlight === "oranzova" ? " zk-or" : "");
      const oc = (o.oc_lines || []);
      const dl = window.__dlChip ? window.__dlChip(o.id) : "";
      html += '<tr class="' + cls + '" tabindex="0" data-order="' + esc(o.id) + '">'
        + '<td class="zk-n">' + esc(o.number) + "</td>"
        + '<td class="' + ((pay || {})[o.id] === "zaplaceno" ? "zk-paid" : (pay || {})[o.id] === "po_splatnosti" ? "zk-over" : "") + '" title="' + ((pay || {})[o.id] === "zaplaceno" ? "vše zaplaceno" : (pay || {})[o.id] === "po_splatnosti" ? "faktura po splatnosti" : "") + '"><b>' + esc(o.client_label || "") + "</b>" + (o.bracket_note ? "<br>(" + esc(o.bracket_note) + ")" : "") + (o.arch && o.arch !== o.bracket_note ? '<br><span class="sub">' + esc(o.arch) + "</span>" : "") + "</td>"
        + "<td>" + esc(o.spec || "") + dl + (+o.proposals ? '<br><span class="chip ai">' + esc(o.proposals) + " náklad k potvrzení</span>" : "") + "</td>"
        + (() => { const os = (ocSt || {})[o.id]; const extra = os ? os.expected.filter(x => !oc.some(l => String(l.oc || "").replace(/^0+/, "") === x)) : [];
            o.__ocx = extra; return '<td class="zk-d' + (os && os.expected.length ? (os.missing.length ? " zk-ocmiss" : " zk-ocok") : "") + '"' + (os && os.missing.length ? ' title="Chybí potvrzenka: OC ' + esc(os.missing.join(", ")) + '"' : "") + ">"; })() + (o.loading_weeks ? '<div class="zk-wk' + (o.status === "čeká na LAGO" ? " zk-wait" : "") + '">' + esc(o.loading_weeks) + "</div>" : "") + oc.map(x => "<div>" + (x.oc ? (/^\d+$/.test(x.oc.trim()) ? ocLink(x.oc.trim()) : esc(x.oc)) : "&nbsp;") + "</div>").join("") + (o.__ocx || []).map(x => "<div>" + ocLink(x) + "</div>").join("") + pcChip(o) + "</td>"
        + '<td class="zk-d zk-dm">' + (o.loading_weeks ? "<div>&nbsp;</div>" : "") + oc.map(x => "<div>" + (esc(x.pkg || "") || "&nbsp;") + "</div>").join("") + "</td>"
        + '<td class="zk-mont">' + ((mont || {})[o.id] || []).map(m => { const d = new Date(m.day + "T00:00:00"), past = m.day < new Date().toISOString().slice(0, 10);
            return '<div' + (past ? ' class="zk-past"' : "") + '><a href="#" data-montday="' + esc(m.day) + '" data-montid="' + esc(m.id) + '" title="' + esc(m.text) + '">' + d.getDate() + "." + (d.getMonth() + 1) + "." + String(d.getFullYear()).slice(2) + "</a></div>"; }).join("")
          + '<button type="button" class="zk-up" data-montadd="' + esc(o.id) + '" title="Naplánovat montáž – zapíše se do kalendáře">+ termín</button>' + (((mont || {})[o.id] || []).length ? '<br><button type="button" class="zk-up" data-proto="' + esc(o.id) + '" title="Předávací protokol (PDF) – předvyplní se z montáže">protokol</button>' : "") + '</td>'
        + '<td class="zk-note' + (o.highlight === "svetle" ? " zk-light" : "") + '">' + esc(o.notes || "").replace(/ \| /g, "<br>") + "</td>"
        + '<td class="zk-files zk-obj' + (((files || {})[o.id] || []).some(f => f.kind === "objednavka") ? " zk-has" : " zk-miss") + '">' + ((files || {})[o.id] || []).filter(f => f.kind === "objednavka").map((f, i) => '<a class="zk-pdf" href="#" data-filepath="' + esc(f.path) + '" title="' + esc(f.name + " – " + (f.by || "automat") + " " + new Date(f.at).toLocaleDateString("cs-CZ")) + '">OBJ' + (i + 1) + "</a>").join(" ")
          + '<button type="button" class="zk-up" data-upload="' + esc(o.id) + '" data-kind="objednavka" title="Nahrát PDF objednávky">+</button></td>'
        + dmCell(o)
        + '<td class="zk-files zk-fa' + ((pay || {})[o.id] === "zaplaceno" ? " zk-paid" : (pay || {})[o.id] === "po_splatnosti" ? " zk-over" : "") + '">' + ((fa || {})[o.id] || []).map(f => '<a class="zk-pdf' + (f.status === "uhrazeno" ? " zk-fapaid" : "") + '" href="#" data-ocpath="' + esc(f.path) + '" title="' + esc((f.kind === "zalohova" ? "zálohová faktura " : f.kind === "dobropis" ? "dobropis " : "faktura ") + f.number + (f.status === "uhrazeno" ? " – uhrazena" : "")) + '">' + (f.kind === "zalohova" ? "ZF" : "FA") + "</a>").join(" ") + ((paidOn || {})[o.id] || []).map(d => { const x = new Date(d + "T00:00:00"); return '<div class="zk-paidon" title="uhrazeno – podle e-mailu o platbě">uhr. ' + x.getDate() + "." + (x.getMonth() + 1) + "." + String(x.getFullYear()).slice(2) + "</div>"; }).join("") + "</td>"
        + '<td class="zk-files' + (((files || {})[o.id] || []).filter(f => f.kind !== "objednavka").length ? " zk-has" : needsPodklady(o) && o.status !== "hotovo" ? " zk-miss" : "") + '">' + ((files || {})[o.id] || []).filter(f => f.kind !== "objednavka").map((f, i) => '<a class="zk-pdf" href="#" data-filepath="' + esc(f.path) + '" title="' + esc(f.name + " – " + (f.by || "") + " " + new Date(f.at).toLocaleDateString("cs-CZ")) + '">PDF' + (i + 1) + "</a>").join(" ")
        + '<button type="button" class="zk-up" data-upload="' + esc(o.id) + '" title="Nahrát PDF s montážními podklady">+</button></td>'
        + supCell(o) + "</tr>";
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
      + fld("Montážní podklady", '<select id="z-np">' + opt([["", "automaticky (systém odhadne)"], ["true", "potřeba"], ["false", "nepotřeba"]], o.needs_podklady === true ? "true" : o.needs_podklady === false ? "false" : "") + "</select>")
      + fld("Výprodej", '<label style="display:flex;gap:8px;align-items:center;font-weight:500"><input type="checkbox" id="z-vy"' + (o.vyprodej ? " checked" : "") + '> položka z výprodeje – bez potvrzenky LAGO</label>')
      + fld("Reklamace", '<label style="display:flex;gap:8px;align-items:center;font-weight:500"><input type="checkbox" id="z-rk"' + (o.reklamace ? " checked" : "") + '> je to reklamace (nepočítá se do obratu)</label>')
      + fld("Termín dodání", '<label style="display:flex;gap:8px;align-items:center;font-weight:500"><input type="checkbox" id="z-nd"' + (o.no_delivery ? " checked" : "") + '> bez termínu dodání (např. kauce za návrh)</label>')
      + (id ? '<p class="full" style="margin:2px 0"><b>Montáž (kalendář):</b> ' + (((mont || {})[id] || []).length ? esc(((mont || {})[id]).map(m => new Date(m.day + "T00:00:00").toLocaleDateString("cs-CZ")).join(", ")) : '<span class="sub">zatím nenaplánováno</span>') + "</p>" : "")
      + (o.updated_by_name ? '<p class="sub full">Naposledy upravil(a): ' + esc(o.updated_by_name) + ", " + esc(new Date(o.updated_at).toLocaleString("cs-CZ")) + "</p>" : "")
      + '<div class="acts">' + (id ? '<button type="button" class="btn" id="z-hist">Historie změn</button><button type="button" class="btn" id="z-costs">Dodání náklady + příjmy navíc</button><button type="button" class="btn" id="z-mont">Termín montáže</button>' : "")
      + '<button type="button" class="btn" id="x">Zavřít</button><button type="button" class="btn dark" id="save">Uložit</button></div>';
    const onlyForm = window.top !== window && /[?&]act=(new|edit)\b/.test(location.search);   // otevřeno z nového ARMANu jen kvůli formuláři
    $("#x").onclick = () => { $("#dlg").close(); if (onlyForm) try { window.parent.postMessage({arman: "order-close"}, location.origin); } catch (x) {} };
    // povinná pole – světle šedě, při chybě světle červeně (AA 11.12.2026)
    const REQ = ["z-num", "z-cl", "z-spec"].filter(k => $("#" + k));
    REQ.forEach(k => { const el = $("#" + k); el.style.background = "#eeeeec"; el.required = true;
      const lb = el.closest("label"), tn = lb && lb.firstChild; if (tn && tn.nodeType === 3 && !/\*\s*$/.test(tn.textContent)) tn.textContent = tn.textContent.trimEnd() + " *";
      el.addEventListener("input", () => { el.style.background = "#eeeeec"; el.style.outline = ""; }); });
    if (id) {
      $("#z-costs").onclick = () => costsEditor(id);
      $("#z-mont").onclick = () => addMontaz(id, true);
      $("#z-hist").onclick = () => showHist(o);
    }
    $("#save").onclick = async () => {
      const v = {number: id ? o.number : $("#z-num").value.trim(), client_label: $("#z-cl").value, bracket_note: $("#z-br").value, spec: $("#z-spec").value,
        loading_weeks: $("#z-wk").value, status: $("#z-st").value, oc_lines: parseOc($("#z-oc").value),
        notes: $("#z-no").value.split("\n").map(s => s.trim()).filter(Boolean).join(" | "), client_contact: $("#z-ct").value,
        highlight: $("#z-hl").value, sheet_period: $("#z-per").value, no_delivery: $("#z-nd").checked, reklamace: $("#z-rk").checked, vyprodej: $("#z-vy").checked, needs_podklady: $("#z-np").value === "" ? null : $("#z-np").value === "true"};
      const miss = REQ.filter(k => !$("#" + k).value.trim());
      miss.forEach(k => { const el = $("#" + k); el.style.background = "#fde8e8"; el.style.outline = "1px solid #d9534f"; });
      if (miss.length) { msg("Vyplňte povinná pole: " + miss.map(k => ({"z-num": "číslo zakázky", "z-cl": "klient", "z-spec": "specifikace"})[k]).join(", ") + "."); $("#" + miss[0]).focus(); return; }
      try { const nid = await rpc("app_save_order", {p_id: id || null, v}); $("#dlg").close(); msg("Uloženo.");
        // v novém ARMANu zavřít okno a ukázat kartu zakázky (AA 11.12.2026)
        if (window.top !== window) { try { window.parent.postMessage({arman: "order-saved", id: nid || id}, location.origin); return; } catch (x) {} }
        await A.load(); } catch (e) { msg("Uložení se nepovedlo: " + (e.message || e)); }
    };
    if (!$("#dlg").open) $("#dlg").showModal();
  }

  const FN = {client_label: "klient", bracket_note: "v závorce", spec: "specifikace", loading_weeks: "nakládka", status: "stav", oc_lines: "OC / balení", notes: "poznámka", client_contact: "kontakt", highlight: "zvýraznění", sheet_period: "období", no_delivery: "bez termínu dodání", needs_podklady: "montážní podklady potřeba", lago_oc_refs: null, packages_note: null};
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

  // dodávky do skladu (víc dodavatelů): zeleně dodáno, červeně chybí; 2 týdny před montáží chybějící = upozornění
  function supWarn(o) { const its = (sup || {})[o.id] || [], nm = nextMont(o.id); const miss = its.filter(x => !x.delivered); return nm && miss.length && daysTo(nm) <= 14 ? {days: daysTo(nm), miss} : null; }
  function supCell(o) {
    const its = (sup || {})[o.id] || [], w = supWarn(o);
    const all = its.length && its.every(x => x.delivered);
    return '<td class="zk-sup' + (w ? " zk-supwarn" : "") + (all ? " zk-supall" : "") + '"' + (w ? ' title="Montáž za ' + w.days + " dní – chybí: " + esc(w.miss.map(x => x.supplier).join(", ")) + '"' : "") + ">"
      + (w ? '<div class="zk-warn">⚠ montáž za ' + w.days + " d.</div>" : "") + (all ? '<div class="zk-allok">✓ vše na skladě</div>' : "")
      + its.map(x => '<span class="zk-s ' + (x.delivered ? "ok" : "no") + '" title="' + esc((x.note || "") + (x.delivered ? " – dodáno " + (x.delivered_on || "") : " – zatím nedodáno")) + '">' + esc(x.supplier + (x.ref ? " " + x.ref : "")) + "</span>").join("")
      + '<button type="button" class="zk-up" data-sup="' + esc(o.id) + '" title="Dodávky do skladu – odškrtnout, přidat dodavatele">' + (its.length ? "✎" : "+") + "</button></td>";
  }
  function editSup(orderId) {
    const o = state.orders.find(x => x.id === orderId); if (!o) return;
    const its = (sup || {})[orderId] || [];
    $("#ed").innerHTML = "<h2>Dodávky do skladu – " + esc(o.number) + " " + esc(o.client_label || "") + "</h2>"
      + '<p class="sub full">Odškrtněte, co už je ve skladu. Co nebude dodáno 2 týdny před montáží, svítí červeně s upozorněním.' + (nextMont(orderId) ? " Montáž: " + esc(new Date(nextMont(orderId) + "T00:00:00").toLocaleDateString("cs-CZ")) + "." : " Montáž zatím není v kalendáři.") + "</p>"
      + '<div class="full">' + (its.length ? its.map(x => '<label class="zk-supl"><input type="checkbox" data-supid="' + esc(x.id) + '"' + (x.delivered ? " checked" : "") + "> <b>" + esc(x.supplier) + "</b> " + esc(x.note || "") + (x.delivered_on ? ' <span class="sub">dodáno ' + esc(new Date(x.delivered_on + "T00:00:00").toLocaleDateString("cs-CZ")) + "</span>" : "") + ' <button type="button" class="zk-up" data-supdel="' + esc(x.id) + '" title="Odebrat">×</button></label>').join("") : '<p class="sub">Zatím žádné dodávky.</p>') + "</div>"
      + fld("Přidat dodavatele", '<input id="sp-sup" list="sp-list" placeholder="Miele, Franke, Favia…"><datalist id="sp-list">' + SUPPLIERS.map(x => '<option value="' + x + '">').join("") + "</datalist>")
      + fld("Co (spotřebiče, dřez, baterie…)", inp("sp-note", ""))
      + '<div class="acts"><button type="button" class="btn" id="x">Zavřít</button><button type="button" class="btn dark" id="sp-add">Přidat</button></div>';
    const refresh = async () => { try { sup = await rpc("app_order_supplies", {}) || {}; } catch (e) {} editSup(orderId); A.render(); };
    $("#x").onclick = () => $("#dlg").close();
    document.querySelectorAll("[data-supid]").forEach(cb => cb.onchange = async () => {
      const {error} = await A.sb.from("order_supplies").update({delivered: cb.checked, delivered_on: cb.checked ? todayIso() : null, updated_at: new Date().toISOString()}).eq("id", cb.dataset.supid);
      if (error) msg("Nepovedlo se: " + error.message); refresh();
    });
    document.querySelectorAll("[data-supdel]").forEach(b => b.onclick = async e => { e.preventDefault(); const {error} = await A.sb.from("order_supplies").delete().eq("id", b.dataset.supdel); if (error) msg("Nepovedlo se: " + error.message); refresh(); });
    $("#sp-add").onclick = async () => {
      const s1 = $("#sp-sup").value.trim(); if (!s1) { msg("Vyplňte dodavatele."); return; }
      const {error} = await A.sb.from("order_supplies").insert({client_order_id: orderId, supplier: s1, note: $("#sp-note").value.trim() || null});
      if (error) { msg("Nepovedlo se: " + error.message); return; } refresh();
    };
    if (!$("#dlg").open) $("#dlg").showModal();
  }


  // nový termín montáže = nový záznam v kalendáři (sloupec Montáž / akce) propojený se zakázkou
  window.__montaz = id => addMontaz(id);   // z karty zakázky v novém ARMANu (AA 17.12.2026)
  async function addMontaz(orderId, fromCard) {
    const o = state.orders.find(x => x.id === orderId); if (!o) return;
    const items = (mont || {})[orderId] || [];
    const today = new Date().toISOString().slice(0, 10);
    let rez = [];
    try { const r = await A.sb.from("calendar_entries").select("id,day,text").eq("kind", "rezervace").gte("day", today).order("day"); rez = r.data || []; } catch (e) { rez = []; }
    const cz = d => new Date(d + "T00:00:00").toLocaleDateString("cs-CZ", {weekday: "short", day: "numeric", month: "numeric"});
    $("#ed").innerHTML = "<h2>Montáž – zakázka " + esc(o.number) + "</h2>"
      + (items.length ? '<div class="full"><b>Naplánované dny montáže</b> – změna data se hned propíše do kalendáře' + items.map(m => '<div style="display:grid;grid-template-columns:11em minmax(0,1fr) auto auto;gap:8px;align-items:center;margin-top:6px"><input type="date" data-mday="' + esc(m.id) + '" value="' + esc(m.day) + '"><span class="sub">' + esc(m.text) + '</span><button type="button" class="btn" data-mmove="' + esc(m.id) + '" style="width:auto">Přesunout</button><button type="button" class="btn" data-mdel="' + esc(m.id) + '" style="width:auto;color:var(--warn)">Smazat</button></div>').join("") + "</div>" : "")
      + (rez.length ? '<div class="full"><b>Volné rezervace JJ</b> – zaškrtnuté se přepíšou na tuto zakázku<div class="zk-rzl">' + rez.map(r => '<label><input type="checkbox" class="m-rz" value="' + esc(r.id) + '"> ' + esc(cz(r.day)) + (r.text && !/^jj\s*rezervace$/i.test(r.text) ? " – " + esc(r.text) : "") + "</label>").join("") + "</div></div>" : "")
      + fld("Nové dny – od", inp("m-day", rez.length ? "" : today, "date")) + fld("do (víc dní – nepovinné)", inp("m-to", "", "date"))
      + fld("Víkendy", '<label><input type="checkbox" id="m-we" checked> bez sobot a nedělí</label>')
      + '<div class="full" id="m-days"></div>'
      + fld("Text v kalendáři", inp("m-text", "JJ " + (o.client_label || o.number)), true)
      + '<div class="acts">' + (fromCard ? '<button type="button" class="btn" id="m-back">Zpět na zakázku</button>' : "") + '<button type="button" class="btn" id="x">Zavřít</button><button type="button" class="btn dark" id="save">Zapsat do kalendáře</button></div>';
    const again = async () => { if (state.kal) state.kal.all = null; mont = null; ocMap = null; await loadExtra(); addMontaz(orderId, fromCard); };
    if (fromCard) $("#m-back").onclick = () => editZak(orderId);
    document.querySelectorAll("[data-mmove]").forEach(b => b.onclick = async () => {
      const m = items.find(x => x.id === b.dataset.mmove), d = document.querySelector('[data-mday="' + b.dataset.mmove + '"]').value;
      if (!d) { msg("Zadejte datum."); return; } if (d === m.day) { msg("Datum je stejné."); return; }
      try { await rpc("app_save_cal_entry", {p_id: m.id, v: {day: d, kind: "montaz", text: m.text, client_order_id: orderId}}); msg("Montáž přesunuta na " + new Date(d + "T00:00:00").toLocaleDateString("cs-CZ") + "."); again(); } catch (e) { msg("Nepovedlo se: " + (e.message || e)); }
    });
    document.querySelectorAll("[data-mdel]").forEach(b => b.onclick = async () => {
      if (b.dataset.ok !== "1") { b.dataset.ok = "1"; b.textContent = "Opravdu smazat?"; return; }
      try { await rpc("app_delete_cal_entry", {p_id: b.dataset.mdel}); msg("Den montáže smazán z kalendáře."); again(); } catch (e) { msg("Nepovedlo se: " + (e.message || e)); }
    });
    const days = () => A.dayRange($("#m-day").value, $("#m-to").value, $("#m-we").checked);
    const showDays = () => { const d = days(); $("#m-days").innerHTML = d.length > 1 ? '<div class="zk-rzl">' + d.map(x => '<label><input type="checkbox" class="m-d" value="' + x + '" checked> ' + esc(cz(x)) + "</label>").join("") + '</div><p class="sub">Odškrtněte dny, kdy se nemontuje.</p>' : ""; };
    ["#m-day", "#m-to", "#m-we"].forEach(q => $(q).onchange = showDays); showDays();
    $("#x").onclick = () => $("#dlg").close();
    $("#save").onclick = async () => {
      const text = $("#m-text").value.trim();
      const rzIds = [...document.querySelectorAll(".m-rz:checked")].map(x => x.value);
      const box = [...document.querySelectorAll(".m-d")];
      const nd = box.length ? box.filter(x => x.checked).map(x => x.value) : days();
      if (!text) { msg("Vyplňte text."); return; }
      if (!rzIds.length && !nd.length) { msg("Vyberte rezervaci nebo zadejte den."); return; }
      if (nd.length > 31) { msg("Najednou nejvýš 31 dní."); return; }
      try {
        for (const id of rzIds) { const r = rez.find(x => x.id === id); await rpc("app_save_cal_entry", {p_id: id, v: {day: r.day, kind: "montaz", text, client_order_id: orderId}}); }
        for (const d of nd) await rpc("app_save_cal_entry", {p_id: null, v: {day: d, kind: "montaz", text, client_order_id: orderId}});
        msg("Zapsáno do kalendáře (" + (rzIds.length + nd.length) + " dní)."); if (fromCard) { again(); } else { $("#dlg").close(); if (state.kal) state.kal.all = null; mont = null; ocMap = null; loadExtra(); }
      } catch (e) { msg("Nepovedlo se: " + (e.message || e)); }
    };
    $("#dlg").showModal();
  }

  async function openSigned(bucket, path) {
    const w = window.open("", "_blank");
    try {
      const {data, error} = await A.sb.storage.from(bucket).createSignedUrl(path, 600);
      if (error) throw error;
      if (w) w.location = data.signedUrl; else location.href = data.signedUrl;
    } catch (e) { if (w) w.close(); msg("Soubor se nepodařilo otevřít: " + (e.message || e)); }
  }
  async function upload(orderId, kind) {
    const inpF = document.createElement("input"); inpF.type = "file"; inpF.accept = "application/pdf"; inpF.multiple = true;
    inpF.onchange = async () => {
      for (const f of inpF.files) {
        if (f.type !== "application/pdf") { msg(f.name + ": jen PDF."); continue; }
        const safe = f.name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\w.-]+/g, "_");
        const path = orderId + "/" + Date.now() + "-" + safe;
        try {
          const {error} = await A.sb.storage.from("zakazky").upload(path, f, {contentType: "application/pdf"});
          if (error) throw error;
          const {error: e2} = await A.sb.from("order_files").insert({client_order_id: orderId, kind: kind || "montaz", filename: f.name, storage_path: path});
          if (e2) throw e2;
          msg("Nahráno: " + f.name);
        } catch (e) { msg("Nahrání se nepovedlo: " + (e.message || e)); }
      }
      files = null; ocMap = null; loadExtra();
    };
    inpF.click();
  }
  document.addEventListener("click", e => {
    if (!["orders", "real"].includes(state.tab)) return;
    const a = e.target.closest("[data-ocpath]"); if (a) { e.preventDefault(); e.stopPropagation(); openSigned("doklady", a.dataset.ocpath); return; }
    const p = e.target.closest(".zk-portal"); if (p) { e.stopPropagation(); return; }
    const f = e.target.closest("[data-filepath]"); if (f) { e.preventDefault(); e.stopPropagation(); openSigned("zakazky", f.dataset.filepath); return; }
    const u = e.target.closest("[data-upload]"); if (u) { e.preventDefault(); e.stopPropagation(); upload(u.dataset.upload, u.dataset.kind); return; }
    const md = e.target.closest("[data-montday]"); if (md) { e.preventDefault(); e.stopPropagation(); const k = state.kal || (state.kal = {}); k.jump = md.dataset.montday.slice(0, 7); k.all = null; state.tab = "kal"; A.render(); return; }
    const sp = e.target.closest("[data-sup]"); if (sp) { e.preventDefault(); e.stopPropagation(); editSup(sp.dataset.sup); return; }
    const pr = e.target.closest("[data-proto]"); if (pr) { e.preventDefault(); e.stopPropagation(); window.__protocol(pr.dataset.proto); return; }
    const ma = e.target.closest("[data-montadd]"); if (ma) { e.preventDefault(); e.stopPropagation(); addMontaz(ma.dataset.montadd); }
  }, true);
  window.newOrder = () => editZak(null);

  const css = document.createElement("style");
  // kontrola nákupních cen LAGO z potvrzenek (jen vedení) – sazby jen na serveru (order_price_check)
  const PCT = {moc: "maloobchod", developer: "developer", projekt: "projekt", expo: "EXPO"};
  function pcChip(o) {
    if (String(o.number || "") < "08125") return "";   // AA 1.12.2026: starší zakázky se nekontrolují
    const c = (pc || {})[o.id]; if (!c) return "";
    const t = "Nákup LAGO – podmínky " + PCT[c.typ] + ": sleva " + String(c.expected_pct).replace(".", ",") + " %, na potvrzenkách " + String(c.actual_pct).replace(".", ",") + " % (ceník " + Math.round(c.list_eur).toLocaleString("cs-CZ") + " EUR, nákup " + Math.round(c.net_eur).toLocaleString("cs-CZ") + " EUR)" + (c.ok ? "" : "\nrozdíl ≈ " + Math.round(c.list_eur * (c.expected_pct - c.actual_pct) / 100).toLocaleString("cs-CZ") + " EUR")
      + "\n" + (c.ocs || []).map(x => x.oc + ": " + String(x.pct).replace(".", ",") + " %").join("\n");
    return '<div class="zk-pc ' + (c.ok ? "ok" : "no") + '" title="' + esc(t) + '">ceny ' + (c.ok ? "✓" : "✗ " + String(c.actual_pct).replace(".", ",") + " %") + "</div>";
  }
  function dmOn(){ return dm && Object.keys(dm).length > 0; }
  function kc(n){ return Math.round(n).toLocaleString("cs-CZ"); }
  function dmCell(o){ if(!dmOn()) return ""; const d=dm[o.id]; if(!d||(!+d.rev&&!+d.cost&&!+d.costn)) return '<td class="zk-bil"></td>'; const b=(+d.rev)-(+d.cost)-(+d.costn); const t=(d.det||[]).map(x=>x.fa+': '+x.r).join('\n')+(+d.costn?'\nnáklady '+kc(d.costn)+' Kč jsou zatím návrh':''); const n=(+d.cost)+(+d.costn), full=(+d.rev)>0&&n>0&&!(+d.costn); return '<td class="zk-bil'+(full?(b>=0?' zk-has':' zk-miss'):'')+'" title="'+esc(t+(full?'':'\nbilance až budou příjem i všechny náklady potvrzené'))+'">P '+((+d.rev)?kc(d.rev):'–')+'<br>N '+(n?kc(n)+(+d.costn?'*':''):'–')+(full?'<br><b>'+(b>0?'+':'')+kc(b)+'</b>':'')+'</td>'; }
  css.textContent = ".zk-paidon{font-size:10px;font-weight:700;white-space:nowrap;margin-top:2px}.zk-pc{font-size:10px;font-weight:700;margin-top:3px;padding:0 3px;display:inline-block}.zk-pc.ok{color:#2f5d0a;background:#fff}.zk-pc.no{color:#fff;background:#b13b3c}.zk-rzl{display:flex;flex-wrap:wrap;gap:4px 14px;margin:6px 0;font-size:13px}.zk-wrap{overflow-x:auto}.zk{border-collapse:collapse;width:100%;font-size:13px}.zk th,.zk td{border:1px solid #cfcfcf;padding:4px 6px;vertical-align:top;text-align:left}.zk thead th{font-size:11px;text-transform:uppercase;letter-spacing:.04em;background:var(--bg,#fff);text-align:center}.zk tr.zk-per td{background:#6c4e91;color:#fff;font-weight:700;font-size:12px;padding:3px 6px}.zk tr.zk-o{cursor:pointer}.zk tr.zk-o:hover td{filter:brightness(.97)}.zk tr.zk-o:focus-visible{outline:2px solid #111}.zk td.zk-n{white-space:nowrap;font-weight:600}.zk td.zk-d{white-space:nowrap}.zk td.zk-d div{min-height:1.35em}.zk tr.zk-done td{background:#8ab047}.zk tr.zk-prob td{background:#ff0000}.zk tr.zk-hl td{background:#ffff00}.zk tr.zk-or td{background:#ffc000}.zk td.zk-light{background:#fff2cc!important}.zk .zk-wk{font-weight:700}.zk .zk-wk.zk-wait{background:#b13b3c;color:#fff;padding:0 4px;display:inline-block}.zk td:nth-child(3){min-width:120px;max-width:170px;font-size:12px}.zk td:nth-child(4){max-width:110px;white-space:normal;word-break:break-word}.zk td.zk-bil{width:78px;font-size:11px;white-space:nowrap;text-align:right}.zk th.zk-thbil{width:78px}.zk td.zk-note{min-width:140px;max-width:200px;font-size:12px;word-break:break-word}.zk a.zk-oc{color:inherit;text-decoration:underline;text-underline-offset:2px}.zk a.zk-oc:hover{color:#d9213a}.zk a.zk-portal{text-decoration-style:dotted}.zk tr.zk-o td.zk-paid{background:#8ab047}.zk tr.zk-o td.zk-over{background:#ff0000;color:#fff}.zk tr.zk-o td.zk-over .sub{color:#fff}.zk tr.zk-o td.zk-has{background:#8ab047}.zk tr.zk-o td.zk-miss{background:#ff0000}.zk td.zk-dm{white-space:normal;font-size:11px;width:92px;max-width:100px;word-break:break-word}.zk th.zk-thdm{width:92px}.zk td.zk-sup{width:96px;font-size:11px}.zk th.zk-thsup{width:96px}.zk .zk-s{display:inline-block;padding:0 4px;margin:1px 2px 1px 0;font-weight:700}.zk .zk-s.ok{background:#8ab047}.zk .zk-s.no{background:#ff0000;color:#fff}.zk tr.zk-o td.zk-supwarn{background:#ffd6d6}.zk .zk-warn{color:#c00;font-weight:700}.zk-supl{display:flex;gap:6px;align-items:center;padding:4px 0;border-bottom:1px solid #eee}.zk a.zk-fapaid{text-decoration:line-through}.zk tr.zk-o td.zk-ocok{background:#8ab047}.zk tr.zk-o td.zk-ocmiss{background:#ff0000}.zk td.zk-mont{white-space:nowrap;font-size:12px}.zk td.zk-mont a{color:inherit;font-weight:700}.zk td.zk-mont .zk-past a{font-weight:400;color:#666}.zk td.zk-files{width:52px;max-width:60px;font-size:11px;text-align:center}.zk td.zk-files a.zk-pdf{color:inherit;font-weight:700;display:inline-block;margin:1px 0}.zk th.zk-thn{width:52px}.zk .zk-up{all:unset;cursor:pointer;font-size:11px;font-weight:700;border:1px solid #999;padding:1px 6px;margin-top:3px;background:#fff;color:#111}.zk .zk-up:hover{border-color:#111}.zk-legend{font-size:12px;margin:0 0 8px;display:flex;flex-wrap:wrap;gap:4px 10px;align-items:center}.zk-sw{display:inline-block;width:14px;height:14px;border:1px solid #999;vertical-align:-2px;margin-right:3px}";
  document.head.appendChild(css);
})();

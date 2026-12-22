// ARMAN – kalendář showhouse a montáží. Od 29. 11. 2026 hlavní kalendář LAGO (list „26“ v Sheetu se už nepoužívá).
(function () {
  const A = window.ARMAN; if (!A) return;
  const state = new Proxy({}, {get: (_, p) => A.state[p], set: (_, p, v) => (A.state[p] = v, true)});
  const $ = A.$, esc = A.esc, rpc = A.rpc, msg = A.msg, fld = A.fld, inp = A.inp, opt = A.opt, render = A.render;
  // sloupec „HM + VGJ“ (pritomnost) zrušen 29.11.2026 – data zůstávají v DB, jen se nezobrazují
  const KINDS = [["schuzka", "Schůzky showhouse"], ["poznamka", "Poznámka"], ["montaz", "Montáž / akce"], ["poznamka2", "Personál / poznámka"], ["nepritomnost", "Poznámky"]];
  const KN = Object.fromEntries([...KINDS, ["pritomnost", "HM + VGJ"]]);
  const WD = ["ne", "po", "út", "st", "čt", "pá", "so"];
  const p2 = n => String(n).padStart(2, "0");
  const iso = d => d.getFullYear() + "-" + p2(d.getMonth() + 1) + "-" + p2(d.getDate());
  // státní svátky ČR (pevné + Velký pátek a Velikonoční pondělí) – pro barevné označení jako v listu „26“
  function easter(y) { const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451); return new Date(y, Math.floor((h + l - 7 * m + 114) / 31) - 1, ((h + l - 7 * m + 114) % 31) + 1); }
  function svatekCR(d) {
    const md = (d.getMonth() + 1) + "-" + d.getDate();
    if (["1-1", "5-1", "5-8", "7-5", "7-6", "9-28", "10-28", "11-17", "12-24", "12-25", "12-26"].includes(md)) return true;
    const e = easter(d.getFullYear()), gf = new Date(e), em = new Date(e); gf.setDate(e.getDate() - 2); em.setDate(e.getDate() + 1);
    return iso(d) === iso(gf) || iso(d) === iso(em);
  }
  function holiday(key, d, dayRows) {
    const t = (dayRows || []).map(r => r.text).join(" ").toUpperCase();
    if (/SVÁTEK\s*ČR/.test(t) || svatekCR(d)) return "kal-hcz";
    if (/SVÁTEK\s*IT/.test(t)) return "kal-hit";
    return "";
  }
  const weekNo = d => { const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); const n = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - n); const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1)); return Math.ceil(((t - y0) / 86400000 + 1) / 7); };
  const addM = (m, n) => { const d = new Date(m + "-01T00:00:00"); d.setMonth(d.getMonth() + n); return iso(d).slice(0, 7); };
  const thisM = () => iso(new Date()).slice(0, 7);
  // plynulé rolování: načtený rozsah měsíců [from, to] v jedné tabulce, měsíce oddělené nadpisem
  const K = () => { const k = state.kal = state.kal || {jump: "today"}; if (!k.from) Object.assign(k, {from: addM(thisM(), -1), to: addM(thisM(), 5), all: null, loading: false});
    if (k.jump && /^\d{4}-\d{2}$/.test(k.jump)) { if (k.jump < k.from) k.from = k.jump; if (k.jump > k.to) k.to = k.jump; } return k; };
  const lastDay = m => { const d = new Date(m + "-01T00:00:00"); d.setMonth(d.getMonth() + 1); d.setDate(0); return iso(d); };

  async function fetchRange() {
    const k = K(); if (k.loading) return; k.loading = true;
    try { k.all = await rpc("app_calendar", {p_from: k.from + "-01", p_to: lastDay(k.to)}) || []; }
    catch (e) { k.all = []; msg("Kalendář se nepodařilo načíst: " + (e.message || e)); }
    k.loading = false; if (state.tab === "kal") render();
  }
  async function extend(back, fwd) {
    const k = K(); if (k.loading) return;
    k.from = addM(k.from, -back); k.to = addM(k.to, fwd);
    const sc = box(), y = sc ? sc.scrollTop : 0, h = sc ? sc.scrollHeight : 0;
    await fetchRange();
    const sc2 = box(); if (back && sc2) sc2.scrollTop = y + sc2.scrollHeight - h;   // starší měsíce přibyly nahoře – zůstat na stejném místě
  }

  const monthName = m => new Date(m + "-01T00:00:00").toLocaleDateString("cs-CZ", {month: "long", year: "numeric"});

  function renderKal() {
    const k = K();
    const nav = '<div class="shead kal-nav"><button type="button" class="btn" data-kalm="-1" aria-label="Předchozí měsíc">‹</button><button type="button" class="btn" data-kalm="1" aria-label="Další měsíc">›</button><button type="button" class="btn" data-kalm="0">Dnes</button><button type="button" class="btn" data-kallog="">Historie změn</button><button type="button" class="btn dark" data-kaladd="">Nový záznam</button></div>';
    if (!k.all) { fetchRange(); return nav + '<div class="empty">Načítám…</div>'; }
    const rz = {}; k.all.filter(r => r.kind === "rezervace" && r.day >= iso(new Date())).forEach(r => { const m = r.day.slice(0, 7); rz[m] = (rz[m] || 0) + 1; });
    const rzs = Object.keys(rz).sort().map(m => MN(m) + ": " + rz[m] + (rz[m] === 1 ? " den" : rz[m] < 5 ? " dny" : " dní")).join(" · ");
    const rzBar = rzs ? '<p class="kal-rzs"><span class="kal-e k-montaz k-rez">Rezervace JJ</span> volné, bez zakázky – ' + esc(rzs) + "</p>" : "";
    const by = {}; k.all.forEach(r => { const c = r.kind === "rezervace" ? "montaz" : r.kind; ((by[r.day] = by[r.day] || {})[c] = by[r.day][c] || []).push(r); });   // rezervace JJ ve sloupci montáží
    // pořadí v rámci dne (AA 22.12.2026): ručně nastavené pořadí, jinak abecedně
    Object.values(by).forEach(dd => Object.values(dd).forEach(a => a.sort((x, y) => (x.pos ?? 1e9) - (y.pos ?? 1e9) || String(x.text).localeCompare(String(y.text), "cs"))));
    const today = iso(new Date()), cols = KINDS.length + 1;
    let body = "", mob = "";
    // chronologicky: starší nahoře, rolování dolů do budoucna (pondělí nahoře, neděle dole); týden se nedělí podle měsíců
    const weeks = []; let cur = null;
    for (let d = new Date(k.from + "-01T00:00:00"); d <= new Date(lastDay(k.to) + "T00:00:00"); d.setDate(d.getDate() + 1)) {
      if (!cur || d.getDay() === 1) { cur = []; weeks.push(cur); }   // pondělí = začátek týdne
      cur.push(new Date(d));
    }
    const seenM = new Set(); let S_lastY = null;
    weeks.forEach((wk, wi) => {
      if (wi) body += '<tr class="kal-gap"><td colspan="' + cols + '"></td></tr>';
      let zebra = 0; const rows = []; let mobW = "";
      const t0 = new Date(today + "T00:00:00"), thisWeek = wk[0] <= t0 && t0 <= wk[wk.length - 1];
      for (const d of wk) {   // pondělí nahoře
        const key = iso(d), wd = d.getDay(), we = wd === 0 || wd === 6, m = key.slice(0, 7);
        if (we && !by[key] && key !== today) continue;
        const all = Object.values(by[key] || {}).flat(), hol = holiday(key, d, all);
        // předěl mezi roky (AA 18.12.2026) – první zobrazený den nového roku
        if (key.slice(0, 4) !== (S_lastY || key.slice(0, 4)) ) { rows.push('<tr class="kal-year"><td colspan="' + cols + '">' + key.slice(0, 4) + "</td></tr>"); mobW += '<div class="kal-yearm">' + key.slice(0, 4) + "</div>"; }
        S_lastY = key.slice(0, 4);
        zebra++;
        let ids = "", idm = "";
        if (!seenM.has(m)) { seenM.add(m); ids = ' data-mid="kal-' + m + '"'; idm = ' data-mid="kalm-' + m + '"'; }
        const anchor = thisWeek && zebra === 1 ? ' id="kal-today"' : "";
        rows.push('<tr class="' + (key === today ? "kal-now " : "") + (zebra % 2 ? "kal-odd " : "") + (we ? "kal-we " : "") + hol + '"' + anchor + ids + '><th scope="row"><b class="kal-wk">' + (zebra === 1 ? weekNo(d) : "") + "</b><span>" + WD[wd] + "</span> " + d.getDate() + ". " + (d.getMonth() + 1) + "." + (key === today ? ' <em class="kal-dnes">DNES</em>' : "") + "</th>"
          + KINDS.map(([kk]) => '<td class="' + (kk === "montaz" && (by[key] || {})[kk] ? "kal-m" : kk === "poznamka2" && ((by[key] || {})[kk] || []).some(r => /dovol/i.test(r.text || "") && /(\bTV\b|terez)/i.test(r.text || "")) ? "kal-dov" : "") + '" data-kalday="' + key + '" data-kalkind="' + kk + '">' + ((by[key] || {})[kk] || []).map(r => '<button type="button" class="kal-e k-' + kk + (r.kind === "rezervace" ? " k-rez" : "") + '" data-kalid="' + esc(r.id) + '"' + ((r.by || r.order_no) ? ' title="' + esc((r.order_no ? "zakázka " + r.order_no + (r.by ? " · " : "") : "") + (r.by ? r.by + ", " + new Date(r.at).toLocaleString("cs-CZ") : "")) + '"' : "") + '>' + esc(r.text) + "</button>").join("") + "</td>").join("") + "</tr>");
        const items = KINDS.filter(([kk]) => (by[key] || {})[kk]).map(([kk, n]) => '<div class="kal-mi km-' + kk + '"><small>' + esc(n) + '</small>' + by[key][kk].map(r => '<button type="button" class="kal-e k-' + kk + (r.kind === "rezervace" ? " k-rez" : "") + '" data-kalid="' + esc(r.id) + '">' + esc(r.text) + "</button>").join("") + "</div>").join("");
        mobW += '<div class="kal-md ' + hol + (key === today ? " kal-now" : "") + '"' + (thisWeek && zebra === 1 ? ' id="kalm-today"' : "") + idm + '><button type="button" class="kal-mh" data-kalday="' + key + '" data-kalkind="schuzka">' + WD[wd] + " " + d.getDate() + ". " + (d.getMonth() + 1) + "." + (key === today ? ' <em class="kal-dnes">DNES</em>' : "") + ' <span>+</span></button>' + (items || '<div class="kal-mi kal-none">–</div>') + "</div>";
      }
      // černý obvod celého týdne (AA 1.12.2026)
      if (rows.length) { rows[0] = rows[0].replace('<tr class="', '<tr class="kal-wfirst '); rows[rows.length - 1] = rows[rows.length - 1].replace('<tr class="', '<tr class="kal-wlast '); body += rows.join(""); }
      if (mobW) mob += '<div class="kal-mw">' + mobW + "</div>";
    });
    const more = (dir, lab) => '<p class="kal-more"><button type="button" class="btn" data-kalmore="' + dir + '">' + lab + "</button></p>";
    return nav + rzBar + '<div id="kal-scroll">' + more("-1", "Načíst starší měsíce") + '<div class="kal-mob">' + mob + '</div><div class="kal-wrap"><table class="kal"><thead><tr><th>den</th>' + KINDS.map(([, n]) => "<th>" + esc(n) + "</th>").join("") + "</tr></thead><tbody>" + body + "</tbody></table></div>" + more("1", "Načíst další (budoucí) měsíce") + '</div>';
  }

  const mobile = () => window.matchMedia("(max-width:760px)").matches;
  // kalendář roluje ve vlastním okně pod menu – menu ARMAN zůstává pořád vidět
  const box = () => document.getElementById("kal-scroll");
  function fitBox() { const b = box(); if (b) b.style.height = Math.max(320, window.innerHeight - b.getBoundingClientRect().top - 12) + "px"; }
  window.addEventListener("resize", () => { if (state.tab === "kal") fitBox(); });
  function scrollToId(id) {
    const b = box(), pre = (mobile() ? "kalm-" : "kal-") + id, el = document.getElementById(pre) || document.querySelector('[data-mid="' + pre + '"]'); if (!b || !el) return false;
    const head = mobile() ? 0 : (b.querySelector(".kal thead") || {offsetHeight: 0}).offsetHeight;
    b.scrollTop += el.getBoundingClientRect().top - b.getBoundingClientRect().top - head - 4; return true;
  }
  function visibleMonth() {   // měsíc, jehož nadpis je naposledy nad horním okrajem okna
    let cur = K().to;
    document.querySelectorAll("[data-mid^=" + (mobile() ? "kalm-" : "kal-") + "]").forEach(h => { if (h.getBoundingClientRect().top < box().getBoundingClientRect().top + 60) cur = h.dataset.mid.replace(/^kalm?-/, ""); });
    return cur;
  }
  async function goMonth(m) {
    const k = K();
    if (m < k.from) await extend(Math.round((new Date(k.from + "-01") - new Date(m + "-01")) / 2629800000) + 1, 0);
    if (m > k.to) await extend(0, Math.round((new Date(m + "-01") - new Date(k.to + "-01")) / 2629800000) + 2);
    scrollToId(m);
  }

  function dayRange(from, to, noWe) {
    if (!from) return []; if (!to) return [from]; const out = [];
    for (let d = new Date(from + "T12:00:00"), e = new Date(to + "T12:00:00"); d <= e; d.setDate(d.getDate() + 1)) { const w = d.getDay(); if (noWe && (w === 0 || w === 6)) continue; out.push(iso(d)); }
    return out;
  }
  window.ARMAN.dayRange = dayRange;
  function MN(m) { return ["leden","únor","březen","duben","květen","červen","červenec","srpen","září","říjen","listopad","prosinec"][+m.slice(5, 7) - 1] + " " + m.slice(2, 4); }
  function editKal(id, day, kind) {
    const k = K(); const r = (k.all || []).find(x => x.id === id) || {day: day || iso(new Date()), kind: kind || "schuzka", text: ""};
    const zo = r.id ? (state.orders || []).find(o => (r.order_id && o.id === r.order_id) || (r.order_no && o.number === r.order_no)) : null;
    const grp = x => x === "rezervace" ? "montaz" : x;
    const sib = r.id ? (k.all || []).filter(x => x.day === r.day && grp(x.kind) === grp(r.kind)).length : 0;
    $("#ed").innerHTML = "<h2>" + (r.id ? "Upravit záznam" : "Nový záznam v kalendáři") + "</h2>"
      + fld("Den" + (r.id ? "" : " (od)"), inp("k-day", r.day, "date")) + fld("Sloupec", '<select id="k-kind">' + opt([...KINDS, ["rezervace", "Rezervace JJ (bez zakázky)"]], r.kind) + "</select>")
      + (r.id ? "" : fld("Do (víc dní najednou – nepovinné)", inp("k-to", "", "date")) + fld("Víkendy", '<label><input type="checkbox" id="k-we" checked> bez sobot a nedělí</label>'))
      // zakázka z rolovacího výběru; text záznamu se z ní vyplní sám (AA 22.12.2026)
      + fld("Zakázka (u montáže – vyberte, text se vyplní sám)", '<select id="k-ord"><option value="">– bez zakázky –</option>' + (state.orders || []).filter(o => o.status !== "hotovo" || o.number === r.order_no).map(o => '<option value="' + esc(o.number) + '"' + (o.number === r.order_no ? " selected" : "") + ">" + esc(o.number + " · " + (o.client_label || "")) + "</option>").join("") + "</select>", true)
      + fld("Text", '<textarea id="k-text" rows="3">' + esc(r.text || "") + "</textarea>", true)
      + (r.id && r.by ? '<p class="sub">Naposledy: ' + esc(r.by) + ", " + esc(new Date(r.at).toLocaleString("cs-CZ")) + "</p>" : "")
      + '<div class="acts">' + (r.id ? '<button type="button" class="btn" id="k-del">Smazat</button>' : "") + (sib > 1 ? '<button type="button" class="btn" id="k-up" title="Posunout v tomto dni výš">↑ Dřív</button><button type="button" class="btn" id="k-dn" title="Posunout v tomto dni níž">↓ Později</button>' : "") + (zo ? '<button type="button" class="btn" id="k-card">Karta zakázky ' + esc(zo.number) + "</button>" : "") + '<button type="button" class="btn" id="x">Zavřít</button><button type="button" class="btn dark" id="save">Uložit</button></div>';
    $("#x").onclick = () => $("#dlg").close();
    { const lbl = n => { const o = (state.orders || []).find(x => x.number === n); return o ? (o.client_label || o.number) : ""; }; let auto = lbl(r.order_no || "");
      $("#k-ord").onchange = () => { const t = $("#k-text"), nw = lbl($("#k-ord").value), cur = t.value.trim();
        if (nw && (!cur || cur === auto)) t.value = nw; else if (nw && cur !== nw && auto && cur.includes(auto)) t.value = cur.replace(auto, nw);
        if (nw && $("#k-kind").value !== "montaz" && !r.id) $("#k-kind").value = "montaz"; auto = nw || auto; }; }
    // z montáže v kalendáři rovnou na kartu zakázky (AA 22.12.2026)
    if (sib > 1) [["#k-up", -1], ["#k-dn", 1]].forEach(([sel, dir]) => $(sel).onclick = async () => {
      try { await rpc("app_cal_move", {p_id: r.id, p_dir: dir}); $("#dlg").close(); msg("Pořadí změněno."); k.jump = r.day.slice(0, 7); fetchRange(); } catch (e) { msg("Nepovedlo se: " + (e.message || e)); } });
    if (zo) $("#k-card").onclick = () => { $("#dlg").close(); try { if (window.top !== window) { window.top.location.hash = "kz:" + zo.id; return; } } catch (e) {} location.href = "novy/#kz:" + zo.id; };
    if (r.id) $("#k-del").onclick = async () => {
      try { await rpc("app_delete_cal_entry", {p_id: r.id}); $("#dlg").close(); msg("Smazáno."); k.jump = null; fetchRange(); } catch (e) { msg("Nepovedlo se: " + (e.message || e)); }
    };
    $("#save").onclick = async () => {
      const on = $("#k-ord").value.trim(), oo = on ? (state.orders || []).find(o => o.number === on) : null;
      if (on && !oo) { msg("Zakázka " + on + " neexistuje."); return; }
      const v = {day: $("#k-day").value, kind: $("#k-kind").value, text: $("#k-text").value, client_order_id: oo ? oo.id : ""};
      if (!v.text.trim()) { msg("Vyplňte text."); return; }
      if (v.kind === "rezervace") v.client_order_id = "";
      const days = r.id ? [v.day] : dayRange(v.day, $("#k-to").value, $("#k-we").checked);
      if (!days.length) { msg("Zkontrolujte datum od – do."); return; }
      if (days.length > 31) { msg("Najednou nejvýš 31 dní."); return; }
      try { for (const d of days) await rpc("app_save_cal_entry", {p_id: r.id || null, v: {...v, day: d}}); $("#dlg").close(); msg(days.length > 1 ? "Uloženo (" + days.length + " dní)." : "Uloženo."); k.jump = v.day.slice(0, 7); fetchRange(); } catch (e) { msg("Uložení se nepovedlo: " + (e.message || e)); }
    };
    $("#dlg").showModal();
  }

  const ACT = {pridano: "přidal(a)", zmeneno: "změnil(a)", smazano: "smazal(a)"};
  async function showLog() {
    let rows = [];
    try { rows = await rpc("app_calendar_log", {p_limit: 100}) || []; } catch (e) { msg("Historii se nepodařilo načíst: " + (e.message || e)); return; }
    const f = (d, k, t) => d ? esc(new Date(d + "T00:00:00").toLocaleDateString("cs-CZ")) + " · " + esc(KN[k] || k) + " · „" + esc(t) + "“" : "";
    $("#ed").innerHTML = "<h2>Historie změn kalendáře</h2>" + (rows.length ? '<ul class="kal-log">' + rows.map(r => "<li><small>" + esc(new Date(r.at).toLocaleString("cs-CZ")) + " – " + esc(r.who || "systém") + " " + (ACT[r.action] || r.action) + "</small><br>"
      + (r.action === "zmeneno" ? f(r.day, r.kind, r.text) + " → " + f(r.new_day, r.new_kind, r.new_text) : r.action === "pridano" ? f(r.new_day, r.new_kind, r.new_text) : f(r.day, r.kind, r.text)) + "</li>").join("") + "</ul>" : '<p class="sub">Zatím žádné změny.</p>')
      + '<div class="acts"><button type="button" class="btn" id="x">Zavřít</button></div>';
    $("#x").onclick = () => $("#dlg").close();
    $("#dlg").showModal();
  }

  document.addEventListener("click", e => {
    if (state.tab !== "kal") return;
    const m = e.target.closest("[data-kalm]");
    if (m) { if (m.dataset.kalm === "0") { if (!scrollToId("today")) goMonth(thisM()); } else goMonth(addM(visibleMonth(), +m.dataset.kalm)); return; }
    const mo = e.target.closest("[data-kalmore]"); if (mo) { mo.dataset.kalmore === "-1" ? extend(3, 0) : extend(0, 6); return; }
    if (e.target.closest("[data-kallog]")) { showLog(); return; }
    const a = e.target.closest("[data-kaladd]"); if (a) { editKal(null); return; }
    const b = e.target.closest("[data-kalid]"); if (b) { editKal(b.dataset.kalid); return; }
    const c = e.target.closest("[data-kalday]"); if (c) { editKal(null, c.dataset.kalday, c.dataset.kalkind); }
  });

  // záložka a napojení na hlavní vykreslení
  const css = document.createElement("style");
  css.textContent = ".kal tr.kal-year td{background:#111!important;color:#fff!important;font-weight:700!important;font-size:15px;letter-spacing:.12em;padding:6px 10px!important;border-top:3px solid #111!important;text-align:left}.kal-yearm{background:#111;color:#fff;font-weight:700;letter-spacing:.12em;padding:6px 10px;margin:10px 0 4px;border-radius:6px}#kal-scroll,#kal-scroll *,.kal-rzs,.kal-rzs *{font-family:\"Helvetica Neue\",Helvetica,Arial,sans-serif!important;font-weight:400!important}#kal-scroll b,#kal-scroll th{font-weight:400!important}#kal-scroll .kal-dnes{font-weight:700!important}.kal-e.k-rez{background:repeating-linear-gradient(135deg,#eee 0 6px,#fff 6px 12px)!important;border:1px dashed #888!important;color:#333!important}.kal-rzs{font-size:12px;margin:4px 0 8px}#kal-scroll{overflow:auto;border-top:1px solid var(--line,#ddd);-webkit-overflow-scrolling:touch}.kal{border-collapse:collapse;width:100%;font-size:13px}.kal th,.kal td{border:1px solid var(--line,#ddd);padding:4px 6px;vertical-align:top;text-align:left}.kal thead th{position:sticky;top:0;z-index:2;background:var(--bg,#fff);font-size:12px;text-transform:uppercase;letter-spacing:.04em}.kal tbody th{white-space:nowrap;font-weight:600}.kal tbody th span{display:inline-block;width:1.6em;color:#777;font-weight:400}.kal td{min-width:140px;cursor:pointer}.kal td:hover{background:rgba(0,0,0,.03)}.kal tr.kal-odd th,.kal tr.kal-odd td{background:#f3f3f3}.kal tr.kal-gap td{height:14px;border-left:0;border-right:0;background:#fff;cursor:default}.kal tr.kal-hcz td,.kal tr.kal-hcz th{background:#7ff7f7}.kal tr.kal-hit td,.kal tr.kal-hit th{background:#a4c2e8}.kal tr td.kal-m{background:#7cf55a}.kal tr td.kal-dov,.kal tr.kal-now td.kal-dov,.kal tr.kal-odd td.kal-dov{background:#fff27a}.kal tbody th .kal-wk{display:inline-block;width:1.6em;font-weight:700}.kal tr.kal-we{opacity:.6}.kal tr.kal-now{opacity:1}.kal-md.kal-hcz{background:#7ff7f7}.kal-md.kal-hit{background:#a4c2e8}.kal tr.kal-now th,.kal tr.kal-now td{border-top:3px solid #d9213a;border-bottom:3px solid #d9213a}.kal tr.kal-now th{background:#d9213a;color:#fff}.kal tr.kal-now th span{color:#fff}.kal tr.kal-now td{background:#fdecee}.kal tr.kal-now td.kal-m{background:#7cf55a}.kal-dnes{font-style:normal;font-size:10px;font-weight:700;letter-spacing:.08em;background:#fff;color:#d9213a;padding:1px 4px;margin-left:4px}.kal-md.kal-now{border:3px solid #d9213a;background:#fdecee}.kal-md.kal-now .kal-dnes{background:#d9213a;color:#fff}.kal-e{all:unset;display:block;cursor:pointer;padding:1px 0;line-height:1.35}.kal-e:hover{text-decoration:underline}.kal-e:focus-visible{outline:2px solid #111}.kal-e.k-montaz{font-weight:600}.kal-mob{display:none}.kal tr.kal-month td{padding:0;height:14px;border-left:0;border-right:0;background:#fff;cursor:default}.kal-mmonth{height:10px}.kal-nav{padding:6px 0}.kal-more{margin:10px 0}.kal-log{list-style:none;padding:0;margin:0;max-height:60vh;overflow:auto;font-size:13px}.kal-log li{padding:6px 0;border-bottom:1px solid var(--line,#ddd)}.kal-log small{color:#777}@media (max-width:760px){.kal-wrap{display:none}.kal-mob{display:block}.kal-md{border-bottom:1px solid var(--line,#ddd);padding:8px 0}.kal-mh{all:unset;display:flex;justify-content:space-between;width:100%;box-sizing:border-box;font-weight:600;padding:4px 6px;cursor:pointer}.kal-mi{padding:2px 6px}.kal-mi small{display:block;color:#777;font-size:11px;text-transform:uppercase;letter-spacing:.04em}.kal-mi .kal-e{padding:3px 0}.kal-none{color:#aaa}.shead{flex-wrap:wrap;gap:6px}}";
  document.head.appendChild(css);
  const tabs = document.querySelector(".tabs"), tools = tabs && tabs.querySelector(".tools");
  let kb = document.getElementById("t-kal");
  if (tabs && !kb) {
    kb = document.createElement("button"); kb.setAttribute("role", "tab"); kb.id = "t-kal"; kb.setAttribute("aria-selected", "false"); kb.textContent = "Kalendář";
    tabs.insertBefore(kb, tools || null);
  }
  if (kb) kb.onclick = () => { state.tab = "kal"; render(); };
  (window.ARMAN_POST = window.ARMAN_POST || []).push(() => {
    const on = state.tab === "kal", t = document.getElementById("t-kal");
    if (t) t.setAttribute("aria-selected", on);
    if (!on) return;
    document.querySelectorAll('.tabs [role=tab]:not(#t-kal)').forEach(x => x.setAttribute("aria-selected", "false"));
    const sub = document.getElementById("subtabs"); if (sub) sub.style.display = "none";
    $("#title").textContent = "Kalendář showhouse a montáží";
    $("#add").hidden = true;
    const k = K(), keepY = box() ? box().scrollTop : k.scroll;   // návrat z jiné záložky: stejné místo jako naposledy
    $("#list").innerHTML = renderKal(); fitBox();
    const b = box(); if (b) b.addEventListener("scroll", () => { k.scroll = b.scrollTop; }, {passive: true});
    if (k.all && (k.jump || keepY == null)) { const j = k.jump || "today"; k.jump = null; setTimeout(() => { if (j === "today") { if (!scrollToId("today")) scrollToId(thisM()); } else goMonth(j); k.scroll = box() ? box().scrollTop : null; }, 0); }
    else if (b) b.scrollTop = keepY;
  });
})();

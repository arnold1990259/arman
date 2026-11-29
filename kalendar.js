// ARMAN – kalendář showhouse a montáží. Od 29. 11. 2026 hlavní kalendář LAGO (list „26“ v Sheetu se už nepoužívá).
(function () {
  const A = window.ARMAN; if (!A) return;
  const state = new Proxy({}, {get: (_, p) => A.state[p], set: (_, p, v) => (A.state[p] = v, true)});
  const $ = A.$, esc = A.esc, rpc = A.rpc, msg = A.msg, fld = A.fld, inp = A.inp, opt = A.opt, render = A.render;
  const KINDS = [["schuzka", "Schůzky showhouse"], ["pritomnost", "HM + VGJ"], ["poznamka", "Poznámka"], ["montaz", "Montáž / akce"], ["poznamka2", "Personál / poznámka"], ["nepritomnost", "Poznámky"]];
  const KN = Object.fromEntries(KINDS);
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
  const K = () => (state.kal = state.kal || {m: iso(new Date()).slice(0, 7), rows: {}, loading: false});

  async function fetchMonth(m) {
    const k = K(); if (k.loading) return; k.loading = true;
    const from = m + "-01", d = new Date(from + "T00:00:00"); d.setMonth(d.getMonth() + 1); d.setDate(0);
    try { k.rows[m] = await rpc("app_calendar", {p_from: from, p_to: iso(d)}) || []; }
    catch (e) { k.rows[m] = []; msg("Kalendář se nepodařilo načíst: " + (e.message || e)); }
    k.loading = false; if (state.tab === "kal") render();
  }

  function renderKal() {
    const k = K(), m = k.m, rows = k.rows[m];
    const nav = '<div class="shead"><button type="button" class="btn" data-kalm="-1" aria-label="Předchozí měsíc">‹</button><b>' + esc(new Date(m + "-01T00:00:00").toLocaleDateString("cs-CZ", {month: "long", year: "numeric"})) + '</b><button type="button" class="btn" data-kalm="1" aria-label="Další měsíc">›</button><button type="button" class="btn" data-kalm="0">Dnes</button><button type="button" class="btn" data-kallog="">Historie změn</button><button type="button" class="btn dark" data-kaladd="">Nový záznam</button></div>';
    if (!rows) { fetchMonth(m); return nav + '<div class="empty">Načítám…</div>'; }
    const by = {}; rows.forEach(r => ((by[r.day] = by[r.day] || {})[r.kind] = by[r.day][r.kind] || []).push(r));
    const first = new Date(m + "-01T00:00:00"), last = new Date(first); last.setMonth(last.getMonth() + 1); last.setDate(0);
    const today = iso(new Date());
    let body = "", zebra = 0;
    for (let d = new Date(first); d <= last; d.setDate(d.getDate() + 1)) {
      const key = iso(d), wd = d.getDay(), we = wd === 0 || wd === 6;
      if (we && !by[key]) continue;
      const all = Object.values(by[key] || {}).flat(), hol = holiday(key, d, all);
      if (wd === 1 && body) body += '<tr class="kal-gap"><td colspan="' + (KINDS.length + 1) + '"></td></tr>';
      zebra++;
      body += '<tr class="' + (key === today ? "kal-now " : "") + (zebra % 2 ? "kal-odd " : "") + (we ? "kal-we " : "") + hol + '"><th scope="row"><b class="kal-wk">' + (wd === 1 || zebra === 1 ? weekNo(d) : "") + "</b><span>" + WD[wd] + "</span> " + d.getDate() + ". " + (d.getMonth() + 1) + ".</th>"
        + KINDS.map(([kk]) => '<td class="' + (kk === "montaz" && (by[key] || {})[kk] ? "kal-m" : "") + '" data-kalday="' + key + '" data-kalkind="' + kk + '">' + ((by[key] || {})[kk] || []).map(r => '<button type="button" class="kal-e k-' + kk + '" data-kalid="' + esc(r.id) + '"' + (r.by ? ' title="' + esc(r.by + ", " + new Date(r.at).toLocaleString("cs-CZ")) + '"' : "") + '>' + esc(r.text) + "</button>").join("") + "</td>").join("") + "</tr>";
    }
    let mob = "";
    for (let d = new Date(first); d <= last; d.setDate(d.getDate() + 1)) {
      const key = iso(d), wd = d.getDay(), we = wd === 0 || wd === 6;
      if (we && !by[key]) continue;
      const items = KINDS.filter(([kk]) => (by[key] || {})[kk]).map(([kk, n]) => '<div class="kal-mi"><small>' + esc(n) + '</small>' + by[key][kk].map(r => '<button type="button" class="kal-e k-' + kk + '" data-kalid="' + esc(r.id) + '">' + esc(r.text) + "</button>").join("") + "</div>").join("");
      mob += '<div class="kal-md ' + holiday(key, d, Object.values(by[key] || {}).flat()) + (key === today ? " kal-now" : "") + '"><button type="button" class="kal-mh" data-kalday="' + key + '" data-kalkind="schuzka">' + WD[wd] + " " + d.getDate() + ". " + (d.getMonth() + 1) + '. <span>+</span></button>' + (items || '<div class="kal-mi kal-none">–</div>') + "</div>";
    }
    return nav + '<div class="kal-mob">' + mob + '</div><div class="kal-wrap"><table class="kal"><thead><tr><th>den</th>' + KINDS.map(([, n]) => "<th>" + esc(n) + "</th>").join("") + "</tr></thead><tbody>" + body + "</tbody></table></div>";
  }

  function editKal(id, day, kind) {
    const k = K(); const r = (k.rows[k.m] || []).find(x => x.id === id) || {day: day || iso(new Date()), kind: kind || "schuzka", text: ""};
    $("#ed").innerHTML = "<h2>" + (r.id ? "Upravit záznam" : "Nový záznam v kalendáři") + "</h2>"
      + fld("Den", inp("k-day", r.day, "date")) + fld("Sloupec", '<select id="k-kind">' + opt(KINDS, r.kind) + "</select>")
      + fld("Text", '<textarea id="k-text" rows="3">' + esc(r.text || "") + "</textarea>", true)
      + (r.id && r.by ? '<p class="sub">Naposledy: ' + esc(r.by) + ", " + esc(new Date(r.at).toLocaleString("cs-CZ")) + "</p>" : "")
      + '<div class="acts">' + (r.id ? '<button type="button" class="btn" id="k-del">Smazat</button>' : "") + '<button type="button" class="btn" id="x">Zavřít</button><button type="button" class="btn dark" id="save">Uložit</button></div>';
    $("#x").onclick = () => $("#dlg").close();
    if (r.id) $("#k-del").onclick = async () => {
      try { await rpc("app_delete_cal_entry", {p_id: r.id}); $("#dlg").close(); msg("Smazáno."); k.rows = {}; render(); } catch (e) { msg("Nepovedlo se: " + (e.message || e)); }
    };
    $("#save").onclick = async () => {
      const v = {day: $("#k-day").value, kind: $("#k-kind").value, text: $("#k-text").value};
      if (!v.text.trim()) { msg("Vyplňte text."); return; }
      try { await rpc("app_save_cal_entry", {p_id: r.id || null, v}); $("#dlg").close(); msg("Uloženo."); k.rows = {}; k.m = v.day.slice(0, 7); render(); } catch (e) { msg("Uložení se nepovedlo: " + (e.message || e)); }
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
    if (m) { const k = K(); if (m.dataset.kalm === "0") k.m = iso(new Date()).slice(0, 7); else { const d = new Date(k.m + "-01T00:00:00"); d.setMonth(d.getMonth() + (+m.dataset.kalm)); k.m = iso(d).slice(0, 7); } render(); return; }
    if (e.target.closest("[data-kallog]")) { showLog(); return; }
    const a = e.target.closest("[data-kaladd]"); if (a) { editKal(null); return; }
    const b = e.target.closest("[data-kalid]"); if (b) { editKal(b.dataset.kalid); return; }
    const c = e.target.closest("[data-kalday]"); if (c) { editKal(null, c.dataset.kalday, c.dataset.kalkind); }
  });

  // záložka a napojení na hlavní vykreslení
  const css = document.createElement("style");
  css.textContent = ".kal-wrap{overflow-x:auto}.kal{border-collapse:collapse;width:100%;font-size:13px}.kal th,.kal td{border:1px solid var(--line,#ddd);padding:4px 6px;vertical-align:top;text-align:left}.kal thead th{position:sticky;top:0;background:var(--bg,#fff);font-size:12px;text-transform:uppercase;letter-spacing:.04em}.kal tbody th{white-space:nowrap;font-weight:600}.kal tbody th span{display:inline-block;width:1.6em;color:#777;font-weight:400}.kal td{min-width:140px;cursor:pointer}.kal td:hover{background:rgba(0,0,0,.03)}.kal tr.kal-odd th,.kal tr.kal-odd td{background:#f3f3f3}.kal tr.kal-gap td{height:14px;border-left:0;border-right:0;background:#fff;cursor:default}.kal tr.kal-hcz td,.kal tr.kal-hcz th{background:#7ff7f7}.kal tr.kal-hit td,.kal tr.kal-hit th{background:#a4c2e8}.kal tr td.kal-m{background:#7cf55a}.kal tbody th .kal-wk{display:inline-block;width:1.6em;font-weight:700}.kal tr.kal-we{opacity:.6}.kal-md.kal-hcz{background:#7ff7f7}.kal-md.kal-hit{background:#a4c2e8}.kal tr.kal-now th{background:var(--ink,#111);color:#fff}.kal-e{all:unset;display:block;cursor:pointer;padding:1px 0;line-height:1.35}.kal-e:hover{text-decoration:underline}.kal-e:focus-visible{outline:2px solid #111}.kal-e.k-montaz{font-weight:600}.kal-mob{display:none}.kal-log{list-style:none;padding:0;margin:0;max-height:60vh;overflow:auto;font-size:13px}.kal-log li{padding:6px 0;border-bottom:1px solid var(--line,#ddd)}.kal-log small{color:#777}@media (max-width:760px){.kal-wrap{display:none}.kal-mob{display:block}.kal-md{border-bottom:1px solid var(--line,#ddd);padding:8px 0}.kal-md.kal-now .kal-mh{background:var(--ink,#111);color:#fff}.kal-mh{all:unset;display:flex;justify-content:space-between;width:100%;box-sizing:border-box;font-weight:600;padding:4px 6px;cursor:pointer}.kal-mi{padding:2px 6px}.kal-mi small{display:block;color:#777;font-size:11px;text-transform:uppercase;letter-spacing:.04em}.kal-mi .kal-e{padding:3px 0}.kal-none{color:#aaa}.shead{flex-wrap:wrap;gap:6px}}";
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
    $("#list").innerHTML = renderKal();
  });
})();

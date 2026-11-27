// ARMAN – AIR VILLA: zájemci o Air Villa I a III (formát listů „AV I“ / „AV III“ z Numbers přehledu). Jen vedení.
(function () {
  const A = window.ARMAN; if (!A) return;
  const state = new Proxy({}, {get: (_, p) => A.state[p], set: (_, p, v) => (A.state[p] = v, true)});
  const $ = A.$, esc = A.esc, rpc = A.rpc, msg = A.msg, fld = A.fld, inp = A.inp, opt = A.opt, render = A.render;
  const PROJ = [["AV I", "Air Villa I"], ["AV III", "Air Villa III"]];
  const ECO = [["", "nerozhodnuto"], ["ne", "nepřidávat"], ["air-lux", "přidat do air-lux"], ["LAGO", "přidat do LAGO"]];
  const CH = ["mail", "tel", "sms", "osobně", "Reakce newsletter", "web", "jiné"];
  const Z = () => (state.avz = state.avz || {rows: null, p: "AV I", q: "", loading: false});
  const vedeni = () => !!window.claude || (state.me && state.me.role === "vedeni");   // v Claude (artefakt) = vedení, stejně jako hlavní kód
  const cz = d => d ? new Date(d + "T00:00:00").toLocaleDateString("cs-CZ") : "";

  async function fetchRows() {
    const z = Z(); if (z.loading) return; z.loading = true;
    try { z.rows = await rpc("app_av_leads") || []; } catch (e) { z.rows = []; msg("Zájemce se nepodařilo načíst: " + (e.message || e)); }
    z.loading = false; if (state.tab === "avz") render();
  }

  function renderList() {
    const z = Z();
    const head = '<div class="shead"><div class="seg" role="group" aria-label="Projekt">' + PROJ.map(([k, n]) => '<button type="button" class="btn' + (z.p === k ? " dark" : "") + '" data-avp="' + k + '" aria-pressed="' + (z.p === k) + '">' + n + "</button>").join("")
      + '</div><input id="avq" type="search" placeholder="Hledat jméno, e-mail, telefon, text…" value="' + esc(z.q) + '" aria-label="Hledat zájemce"><button type="button" class="btn dark" data-avadd="">Nový zájemce</button></div>';
    if (!z.rows) { fetchRows(); return head + '<div class="empty">Načítám…</div>'; }
    const q = z.q.trim().toLowerCase();
    const rows = z.rows.filter(r => r.project === z.p && (!q || JSON.stringify([r.name, r.position, r.phones, r.emails, r.steps, r.channel]).toLowerCase().includes(q)));
    const n = z.rows.filter(r => r.project === z.p).length;
    const body = rows.map(r => '<tr data-avid="' + esc(r.id) + '" tabindex="0"><td class="num">' + esc(r.seq ?? "") + "</td><td><b>" + esc(r.name) + "</b>" + (r.position ? '<div class="sub">' + esc(r.position) + "</div>" : "") + (r.source === "mail" ? '<div class="sub">z e-mailu' + (r.ecomail ? "" : " · Ecomail: rozhodnout") + "</div>" : "") + (r.ecomail && r.ecomail !== "ne" ? '<div class="sub">Ecomail: ' + esc(r.ecomail) + "</div>" : "")
      + '</td><td class="nw">' + esc(cz(r.inquiry_date)) + "</td><td>" + esc(r.channel || "") + '</td><td class="nw">' + (r.phones || []).map(esc).join("<br>") + "</td><td>" + (r.emails || []).map(e => '<a href="mailto:' + esc(e) + '">' + esc(e) + "</a>").join("<br>")
      + '</td><td class="av-st">' + (r.steps || []).map((s, i) => '<div><span class="sub">' + (i + 1) + (s.date ? " · " + esc(cz(s.date)) : "") + "</span> " + esc(s.text || "") + "</div>").join("") + "</td></tr>").join("");
    return head + '<p class="sub">' + rows.length + (q ? " z " + n : "") + " zájemců · nejnovější nahoře. Osobní údaje zájemců vidí jen vedení.</p>"
      + '<div class="av-wrap"><table class="av"><thead><tr><th>#</th><th>jméno / status</th><th>datum</th><th>úvod</th><th>tel.</th><th>mail</th><th>stavy</th></tr></thead><tbody>' + (body || '<tr><td colspan="7" class="empty">Nic nenalezeno.</td></tr>') + "</tbody></table></div>";
  }

  // stavy v editoru: jeden na řádek, volitelně s datem na začátku („27.11.2026: text“)
  const stepsToText = s => (s || []).map(x => (x.date ? cz(x.date) + ": " : "") + (x.text || "")).join("\n");
  function textToSteps(t) {
    return t.split("\n").map(l => l.trim()).filter(Boolean).map(l => {
      const m = l.match(/^(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})\s*[:–-]?\s*(.*)$/);
      return m ? {date: m[3] + "-" + m[2].padStart(2, "0") + "-" + m[1].padStart(2, "0"), text: m[4] || null} : {date: null, text: l};
    });
  }
  const list = s => s.split(/[,;\n]/).map(x => x.trim()).filter(Boolean);

  function edit(id) {
    const z = Z(), r = (z.rows || []).find(x => x.id === id) || {project: z.p, inquiry_date: new Date().toISOString().slice(0, 10), channel: "mail", phones: [], emails: [], steps: []};
    $("#ed").innerHTML = "<h2>" + (r.id ? "Zájemce – " + esc(r.name) : "Nový zájemce") + "</h2>"
      + fld("Projekt", '<select id="a-p">' + opt(PROJ, r.project) + "</select>") + fld("Datum poptávky", inp("a-d", r.inquiry_date || "", "date"))
      + fld("Jméno", inp("a-n", r.name || "")) + fld("Status (kdo to je)", inp("a-s", r.position || ""))
      + fld("Úvod (kanál)", inp("a-c", r.channel || "") + '<datalist id="a-cl">' + CH.map(c => '<option value="' + esc(c) + '">').join("") + "</datalist>")
      + fld("Telefon(y)", inp("a-t", (r.phones || []).join(", "))) + fld("E-mail(y)", inp("a-m", (r.emails || []).join(", ")), true)
      + fld("Stavy (jeden na řádek, datum na začátku volitelně – např. „27.11.2026: prohlídka“)", '<textarea id="a-st" rows="7">' + esc(stepsToText(r.steps)) + "</textarea>", true)
      + fld("Poznámka", '<textarea id="a-no" rows="2">' + esc(r.note || "") + "</textarea>", true)
      + (r.id ? fld("Ecomail", '<select id="a-ec">' + opt(ECO, r.ecomail || "") + "</select>" + (r.ecomail && r.ecomail !== "ne" ? '<div class="sub">Automat kontakt přidá do seznamu při nejbližším běhu (jednou).</div>' : ""), true) : "")
      + '<div class="acts"><button type="button" class="btn" id="x">Zavřít</button><button type="button" class="btn dark" id="save">Uložit</button></div>';
    $("#a-c").setAttribute("list", "a-cl");
    $("#x").onclick = () => $("#dlg").close();
    $("#save").onclick = async () => {
      const v = {project: $("#a-p").value, seq: r.seq ?? "", name: $("#a-n").value, position: $("#a-s").value, inquiry_date: $("#a-d").value, channel: $("#a-c").value,
        phones: list($("#a-t").value), emails: list($("#a-m").value), steps: textToSteps($("#a-st").value), note: $("#a-no").value};
      if (!v.name.trim()) { msg("Vyplňte jméno."); return; }
      try { await rpc("app_save_av_lead", {p_id: r.id || null, v});
        if (r.id && $("#a-ec") && ($("#a-ec").value || null) !== (r.ecomail || null)) await rpc("app_av_ecomail", {p_id: r.id, p_status: $("#a-ec").value || null}); $("#dlg").close(); msg("Uloženo."); z.p = v.project; z.rows = null; render(); }
      catch (e) { msg("Uložení se nepovedlo: " + (e.message || e)); }
    };
    $("#dlg").showModal();
  }

  document.addEventListener("click", e => {
    if (state.tab !== "avz") return;
    const p = e.target.closest("[data-avp]"); if (p) { Z().p = p.dataset.avp; render(); return; }
    if (e.target.closest("[data-avadd]")) { edit(null); return; }
    if (e.target.closest("a")) return;
    const t = e.target.closest("tr[data-avid]"); if (t) edit(t.dataset.avid);
  });
  document.addEventListener("keydown", e => {
    if (state.tab !== "avz" || e.key !== "Enter") return;
    const t = e.target.closest && e.target.closest("tr[data-avid]"); if (t) edit(t.dataset.avid);
  });
  document.addEventListener("input", e => {
    if (state.tab !== "avz" || e.target.id !== "avq") return;
    Z().q = e.target.value; const pos = e.target.selectionStart; render();
    const i = $("#avq"); if (i) { i.focus(); i.setSelectionRange(pos, pos); }
  });

  const css = document.createElement("style");
  css.textContent = ".seg{display:inline-flex;gap:6px}.av-wrap{overflow-x:auto}.av{border-collapse:collapse;width:100%;font-size:13px}.av th,.av td{border-bottom:1px solid var(--line,#ddd);padding:7px 8px;vertical-align:top;text-align:left}.av thead th{font-size:12px;text-transform:uppercase;letter-spacing:.04em}.av tbody tr{cursor:pointer}.av tbody tr:hover{background:rgba(0,0,0,.03)}.av tbody tr:focus-visible{outline:2px solid #111}.av .num{color:#777;width:2.5em}.av .nw{white-space:nowrap}.av-st{min-width:320px;max-width:560px}.av-st div{margin-bottom:3px;line-height:1.4}#avq{min-width:260px}";
  document.head.appendChild(css);
  const tabs = document.querySelector(".tabs"), tools = tabs && tabs.querySelector(".tools");
  if (tabs && !document.getElementById("t-avz")) {
    const b = document.createElement("button"); b.setAttribute("role", "tab"); b.id = "t-avz"; b.setAttribute("aria-selected", "false"); b.textContent = "Zájemci AV I / AV III"; b.hidden = true;
    tabs.insertBefore(b, tools || null);
    b.onclick = () => { state.tab = "avz"; render(); };
  }
  (window.ARMAN_POST = window.ARMAN_POST || []).push(() => {
    const t = document.getElementById("t-avz"); if (t) t.hidden = !vedeni();
    const on = state.tab === "avz" && vedeni();
    if (t) t.setAttribute("aria-selected", on);
    if (!on) return;
    document.querySelectorAll(".tabs [role=tab]:not(#t-avz)").forEach(x => x.setAttribute("aria-selected", "false"));
    $("#title").textContent = "Zájemci Air Villa";
    $("#add").hidden = true;
    $("#list").innerHTML = renderList();
  });
})();

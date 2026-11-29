// ARMAN – základní členění nahoře: LAGO / AIR-LUX / AIR VILLA / Ostatní
(function () {
  const A = window.ARMAN; if (!A) return;
  const state = new Proxy({}, {get: (_, p) => A.state[p], set: (_, p, v) => (A.state[p] = v, true)});
  const $ = A.$, esc = A.esc, render = A.render;
  const SECS = [["lago", "LAGO"], ["airlux", "AIR-LUX"], ["airvilla", "AIR VILLA"], ["ostatni", "Ostatní"]];
  const SEC_TABS = {airlux: ["some"], airvilla: ["avz"]};   // záložky patřící jen do dané oblasti
  const OWN = Object.values(SEC_TABS).flat().filter(t => t !== "some");   // „some“ je i v LAGO
  state.sec = state.sec || "lago";
  const css = document.createElement("style");
  css.textContent = "header img.lg-l,header img.lg-d{margin-bottom:22px}header h1 .app{margin-right:1em}.secs{display:flex;gap:0;margin:10px 0 22px;border-bottom:1px solid var(--line,#ddd)}.secs button{all:unset;cursor:pointer;padding:10px 18px 9px;font-size:14px;font-weight:700;letter-spacing:.08em;border-bottom:3px solid transparent}.secs button[aria-selected=true]{border-bottom-color:var(--ink,#111)}.secs button:focus-visible{outline:2px solid #111}.sec-empty{padding:28px 0;font-size:15px;line-height:1.6;max-width:640px}";
  document.head.appendChild(css);
  const tabs = document.querySelector(".tabs");
  if (tabs && !document.querySelector(".secs")) {
    const bar = document.createElement("div"); bar.className = "secs"; bar.setAttribute("role", "tablist"); bar.setAttribute("aria-label", "Oblast");
    bar.innerHTML = SECS.map(([k, n]) => '<button role="tab" data-sec="' + k + '" aria-selected="false">' + n + "</button>").join("");
    tabs.parentNode.insertBefore(bar, tabs);
    bar.onclick = e => {
      const b = e.target.closest("[data-sec]"); if (!b) return;
      state.sec = b.dataset.sec;
      if (state.sec === "airvilla") state.tab = "avz";
      if (state.sec === "airlux") { state.tab = "some"; state.sof = {...(state.sof || {}), b: "air-lux"}; }
      if (state.sec === "lago") { state.sof = {...(state.sof || {}), b: (state.sof || {}).b === "air-lux" ? "" : (state.sof || {}).b}; if (!state.tab || state.tab === "none" || OWN.includes(state.tab)) state.tab = "kal"; }
      render();
    };
  }
  const ved = () => !!window.claude || (state.me && state.me.role === "vedeni");
  (window.ARMAN_PRE = window.ARMAN_PRE || []).push(() => {
    if (state.me && !ved()) state.sec = "lago";   // mimo vedení jen LAGO
    const st = SEC_TABS[state.sec || "lago"];
    if (st && !st.includes(state.tab)) state.tab = st[0];
  });
  (window.ARMAN_POST = window.ARMAN_POST || []).push(() => {
    const sec = state.sec || "lago";
    const bar = document.querySelector(".secs"); if (bar) bar.style.display = (state.me || window.claude) && !ved() ? "none" : "";
    document.querySelectorAll(".secs [data-sec]").forEach(b => b.setAttribute("aria-selected", b.dataset.sec === sec));
    const all = [...document.querySelectorAll(".tabs [role=tab]")];
    ["#figs", "#funnel"].forEach(q => { const el = document.querySelector(q); if (el) el.style.display = sec === "lago" && state.tab === "leads" ? "" : "none"; });   // čísla a fáze jsou o rozpracovaných případech
    { const el = document.querySelector("#q"); if (el) el.style.display = sec === "lago" && state.tab !== "kal" ? "" : "none"; }
    const sub = document.getElementById("subtabs"); if (sub && sec !== "lago") sub.style.display = "none";
    if (sec === "lago") { all.forEach(t => t.style.display = OWN.includes(t.id.slice(2)) ? "none" : ""); return; }
    const mine = SEC_TABS[sec] || [];
    all.forEach(t => t.style.display = (mine.includes(t.id.slice(2)) && !t.hidden) ? "" : "none");
    if (sec === "airlux" && state.some) return;
    if (sec === "airvilla" && state.tab === "avz" && (window.claude || (state.me && state.me.role === "vedeni"))) return;
    const name = Object.fromEntries(SECS)[sec];
    $("#title").textContent = name;
    $("#add").hidden = true;
    $("#list").innerHTML = '<div class="sec-empty">' + (sec === "airlux"
      ? "Sekce AIR-LUX: newslettery a sociální sítě vidí jen vedení."
      : "Sekce " + esc(name) + " je připravená. Napište, co v ní má být (zakázky, rozpočty, dokumenty, termíny…), a doplníme ji.") + "</div>";
  });
  if (state.me) render();
})();

// ARMAN – LAGO: přehled prodejů po měsících, letech a celkem (jen vedení; data hlídá RLS a app_sales_overview)
(function () {
  const A = window.ARMAN; if (!A) return;
  const state = new Proxy({}, {get: (_, p) => A.state[p], set: (_, p, v) => (A.state[p] = v, true)});
  const render = () => A.render();
  const MES = ["leden", "únor", "březen", "duben", "květen", "červen", "červenec", "srpen", "září", "říjen", "listopad", "prosinec"];
  const PEOPLE = {TV: "TV", VGJ: "VGJ", HM: "HM"};
  const n0 = v => v == null || v === "" ? "–" : Math.round(+v).toLocaleString("cs-CZ").replace(/\s/g, ".");
  const czk = v => v == null || v === "" ? "–" : n0(v) + ",- Kč";
  const eur = v => v == null || v === "" ? "–" : n0(v) + " EUR";
  const pc = v => v == null || !isFinite(v) ? "–" : (100 * v).toFixed(1).replace(".", ",") + " %";
  const ch = (a, b) => (a == null || !b) ? "" : '<span class="pr-ch ' + (a >= b ? "up" : "dn") + '">' + (a >= b ? "+" : "") + (100 * (a / b - 1)).toFixed(0) + " %</span>";
  const e = s => String(s ?? "").replace(/[&<>"]/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}[c]));
  const css = document.createElement("style");
  css.textContent = `.pr-seg{display:flex;gap:6px;flex-wrap:wrap;margin:4px 0 14px}.pr-seg button[aria-pressed=true]{background:var(--ink);color:var(--bg)}
  .pr-kpi{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;margin:0 0 16px}.pr-kpi div{background:var(--pane);border-radius:10px;padding:10px 12px}
  .pr-kpi small{display:block;color:var(--mut);font-size:12px}.pr-kpi b{font-size:19px;font-weight:600}
  table.pr{width:100%;border-collapse:collapse;font-size:13.5px;font-variant-numeric:tabular-nums}table.pr th{font-weight:500;color:var(--mut);text-align:right;padding:6px 8px;border-bottom:1px solid var(--line);white-space:nowrap}
  table.pr th:first-child,table.pr td:first-child{text-align:left}table.pr td{text-align:right;padding:6px 8px;border-bottom:1px solid var(--line);white-space:nowrap}
  table.pr tr.sum td{font-weight:600;border-top:2px solid var(--ink)}table.pr tr.part td{color:var(--mut)}table.pr tr.prov td{font-style:italic}
  .pr-wrap{overflow-x:auto}.pr-bar{display:inline-block;height:8px;background:var(--acc);border-radius:4px;vertical-align:middle;margin-left:6px;opacity:.75}
  .pr-ch{font-size:11.5px;margin-left:4px}.pr-ch.up{color:var(--acc)}.pr-ch.dn{color:var(--warn)}.pr h3{margin:22px 0 8px;font-size:15px}`;
  document.head.appendChild(css);

  window.renderPro = function () {
    const d = state.pro; if (!d) return '<div class="empty">Přehled prodejů je jen pro vedení.</div>';
    const v = state.prv || "m", M = d.months || [], Y = d.years || [], P = d.people || [];
    const yrs = [...new Set(M.map(m => m.year))].sort();
    const y = state.pry || yrs[yrs.length - 1];
    const now = new Date(), curY = now.getFullYear(), curM = now.getMonth() + 1;
    let h = '<div class="pr-seg">' + [["m", "Po měsících"], ["r", "Po letech"], ["c", "Celkem"]].map(([k, t]) => '<button class="btn" data-prv="' + k + '" aria-pressed="' + (v === k) + '">' + t + "</button>").join("")
      + (v === "m" ? '<span style="width:14px"></span>' + yrs.map(r => '<button class="btn" data-pry="' + r + '" aria-pressed="' + (r === y) + '">' + r + "</button>").join("") : "") + "</div>";

    if (v === "m") {
      // PC6 = jen NOVÝ nábytek (AA 22.12.2026): u měsíců převzatých z Numbers je „∑ PC6“ včetně výprodeje a ostatního →
      // nový nábytek zvlášť v lago_pc6_new; ziskovost = Z (nový nábytek) / PC6 (nový nábytek), stejně jako v Zakázkách a v Numbers (list 26)
      if (state.pcNew === undefined) { state.pcNew = null; A.sb.from("lago_pc6_new").select("year,month,pc6_new_czk").then(r => { state.pcNew = Object.fromEntries((r.data || []).map(x => [x.year + "-" + x.month, +x.pc6_new_czk])); render(); }); }
      const PN = state.pcNew || {}, imp = m => !/^ARMAN/.test(m.source || "");
      const rows = M.filter(m => m.year === y).map(m => { const pn = PN[m.year + "-" + m.month];
        return imp(m) ? {...m, pc6_all_czk: m.pc6_czk, pc6_czk: pn != null ? pn : null} : m; }), prev = Object.fromEntries(M.filter(m => m.year === y - 1).map(m => [m.month, m]));
      const hasNew = rows.every(m => m.pc6_czk != null), base = hasNew ? "pc6_czk" : "pc6_all_czk";
      const s = k => rows.reduce((a, m) => a + (+m[k] || 0), 0), sp = k => rows.reduce((a, m) => a + (+(prev[m.month] || {})[k] || 0), 0);
      const max = Math.max(1, ...rows.map(m => +m.z_sum_czk || 0));
      h += '<div class="pr-kpi"><div><small>' + (hasNew ? "PC6 – nový nábytek " : "Prodej (∑ PC6) ") + y + '</small><b>' + czk(s(base)) + "</b>" + (hasNew ? "" : ch(s(base), sp("pc6_czk"))) + "</div>" + (hasNew ? '<div><small>PC6 + výprodej</small><b>' + czk(s("pc6_all_czk")) + "</b>" + ch(s("pc6_all_czk"), sp("pc6_czk")) + "</div>" : "") + '<div><small>Nákup (NC)</small><b>' + eur(s("nc_eur")) + '</b></div><div><small>Zisk ∑ Z</small><b>' + czk(s("z_sum_czk")) + "</b>" + ch(s("z_sum_czk"), sp("z_sum_czk"))
        + '</div><div><small>' + (hasNew ? "Z% – nový nábytek (Z / PC6)" : "Marže (∑ Z / ∑ PC6)") + '</small><b>' + pc(hasNew ? s("z_czk") / s("pc6_czk") : s("z_sum_czk") / s("pc6_all_czk")) + '</b></div><div><small>Zakázek</small><b>' + n0(s("orders")) + "</b></div></div>";
      h += '<div class="pr-wrap"><table class="pr"><tr><th>měsíc</th><th>zakázek</th><th>nákup NC</th><th title="Konečná prodejní cena nového nábytku LAGO (po slevě a skontu)">prodej PC6</th><th title="PC6 + prodejní cena nábytku LAGO z výprodeje. U měsíců převzatých z Numbers (do 10/2026) je jen jedno číslo.">PC6 + výprodej</th><th title="Zisk z nového nábytku LAGO">Z</th><th title="Zisk z výprodeje a z doplňků">Z ostatní</th><th>∑ Z</th><th title="Ziskovost nového nábytku = Z / PC6">Z%</th><th>∑ Z proti ' + (y - 1) + "</th></tr>";
      let cum = 0, cumP = 0;
      for (const m of rows) {
        const p = prev[m.month]; cum += +m.z_sum_czk || 0; cumP += p ? +p.z_sum_czk || 0 : 0;
        const part = m.year === curY && m.month === curM;
        h += '<tr class="' + (part ? "part" : "") + (m.prov ? " prov" : "") + '"' + (m.prov ? ' title="Předběžné – část nákupu je z proformy LAGO, definitivní až po potvrzence"' : "") + '><td>' + MES[m.month - 1] + (part ? " (běží)" : "") + (/^ARMAN/.test(m.source || "") ? ' <span class="sub" title="Dopočteno z ARMANu (zakázky s datem objednávky v tomto měsíci) – měsíce po posledním načtení přehledu z Numbers">· ARMAN</span>' : "") + "</td><td>" + n0(m.orders) + "</td><td>" + eur(m.nc_eur) + "</td><td>" + (m.pc6_czk == null ? "–" : czk(m.pc6_czk)) + "</td><td>" + (m.pc6_all_czk == null ? "–" : czk(m.pc6_all_czk)) + "</td><td>" + czk(m.z_czk) + "</td><td>" + czk(m.z_other_czk)
          + "</td><td><b>" + czk(m.z_sum_czk) + '</b><span class="pr-bar" style="width:' + Math.max(0, 60 * (+m.z_sum_czk || 0) / max).toFixed(0) + 'px"></span></td><td>' + pc(+m.pc6_czk ? m.z_czk / m.pc6_czk : +m.pc6_all_czk && m.pc6_czk == null ? m.z_sum_czk / m.pc6_all_czk : null) + "</td><td>" + (p ? ch(+m.z_sum_czk, +p.z_sum_czk) : "") + "</td></tr>";
      }
      h += '<tr class="sum' + (rows.some(m => m.prov) ? " prov" : "") + '"><td>Σ ' + y + "</td><td>" + n0(s("orders")) + "</td><td>" + eur(s("nc_eur")) + "</td><td>" + (hasNew ? czk(s("pc6_czk")) : "–") + "</td><td>" + (rows.every(m => m.pc6_all_czk != null) ? czk(s("pc6_all_czk")) : "–") + "</td><td>" + czk(s("z_czk")) + "</td><td>" + czk(s("z_other_czk")) + "</td><td>" + czk(s("z_sum_czk")) + "</td><td>" + pc(hasNew ? s("z_czk") / s("pc6_czk") : s("z_sum_czk") / s("pc6_all_czk")) + "</td><td>" + ch(cum, cumP) + "</td></tr>";
      h += '<tr><td>⌀ / měsíc</td><td></td><td>' + eur(s("nc_eur") / rows.length) + "</td><td>" + (hasNew ? czk(s("pc6_czk") / rows.length) : "–") + "</td><td>" + czk(s("pc6_all_czk") / rows.length) + "</td><td></td><td></td><td>" + czk(s("z_sum_czk") / rows.length) + "</td><td></td><td></td></tr></table></div>";
      const pp = P.filter(p => p.year === y);
      if (pp.length) {
        h += "<h3>Podle prodejců " + y + '</h3><div class="pr-wrap"><table class="pr"><tr><th>prodejce</th><th>nákup NC</th><th>prodej PC6</th><th>Z</th><th>odměna</th><th>podíl na PC6</th></tr>';
        const tot = pp.reduce((a, p) => a + (+p.pc6_czk || 0), 0);
        for (const k of Object.keys(PEOPLE)) {
          const r = pp.filter(p => p.person === k), f = c => r.reduce((a, p) => a + (+p[c] || 0), 0);
          h += "<tr" + (r.some(p => p.prov) ? ' class="prov" title="Předběžné – část nákupu je z proformy LAGO"' : "") + "><td>" + PEOPLE[k] + "</td><td>" + eur(f("nc_eur")) + "</td><td>" + czk(f("pc6_czk")) + "</td><td>" + czk(f("z_czk")) + "</td><td>" + czk(f("reward_czk")) + "</td><td>" + pc(tot ? f("pc6_czk") / tot : null) + "</td></tr>";
        }
        h += "</table></div>";
      }
      h += '<p class="note">' + (y === 2023 ? "Za rok 2023 jsou v přehledu jen měsíce září–prosinec. " : "") + "PC6 = konečná prodejní cena nového nábytku LAGO (po slevě a skontu), PC6 + výprodej = všechny prodeje nábytku. Z = zisk z nového nábytku, Z ostatní = výprodej a doplňky (spotřebiče, matrace apod.), Z% = Z / PC6. NC 2024 bez EXPO, od 2025 včetně EXPO. Probíhající měsíc je šedě.</p>";
    } else if (v === "r") {
      const max = Math.max(1, ...Y.map(r => +r.z_czk || 0));
      h += '<div class="pr-wrap"><table class="pr"><tr><th>rok</th><th>nákup NC</th><th>meziročně</th><th>prodej PC6 (nové)</th><th>∑ PC6 (vše)</th><th>∑ Z</th><th>meziročně</th><th>marže</th><th>⌀ Z / měsíc</th><th>poznámka</th></tr>';
      Y.forEach((r, i) => {
        const p = Y[i - 1] || {}, mm = r.year === curY ? M.filter(m => m.year === r.year).length || 12 : 12;
        h += "<tr><td>" + r.year + "</td><td>" + eur(r.nc_eur) + "</td><td>" + ch(+r.nc_eur, +p.nc_eur) + "</td><td>" + czk(r.pc6_new) + "</td><td>" + czk(r.pc6_all) + "</td><td><b>" + czk(r.z_czk) + "</b>" + (r.z_czk ? '<span class="pr-bar" style="width:' + (60 * r.z_czk / max).toFixed(0) + 'px"></span>' : "")
          + "</td><td>" + (r.z_czk && p.z_czk ? ch(+r.z_czk, +p.z_czk) : "") + "</td><td>" + (r.margin == null ? "–" : pc(+r.margin)) + "</td><td>" + (r.z_czk ? czk(r.z_czk / mm) : "–") + "</td><td>" + e(r.note || "") + "</td></tr>";
      });
      h += '</table></div><p class="note">PC6 (nové) nezahrnuje výprodej LAGO, doplňky (spotřebiče, matrace atd.) ani dopravu a montáž. ∑ PC6 (vše) nezahrnuje doplňky ani dopravu a montáž. ∑ Z zahrnuje všechny zisky LAGO ČR (od 2018). Rok ' + curY + " zatím za " + M.filter(m => m.year === curY).length + " měsíců.</p>";
    } else {
      const f = (arr, k) => arr.reduce((a, r) => a + (+r[k] || 0), 0);
      const zY = Y.filter(r => r.z_czk), best = zY.slice().sort((a, b) => b.z_czk - a.z_czk)[0] || {};
      const bm = M.slice().sort((a, b) => b.z_sum_czk - a.z_sum_czk)[0] || {};
      const pcAll = f(zY, "pc6_new");
      h += '<div class="pr-kpi"><div><small>Nákup NC od ' + (Y[0] || {}).year + '</small><b>' + eur(f(Y, "nc_eur")) + '</b></div><div><small>Prodej PC6 (nové) od 2018</small><b>' + czk(pcAll) + '</b></div><div><small>∑ Z od 2018</small><b>' + czk(f(zY, "z_czk"))
        + '</b></div><div><small>Průměrná marže od 2018</small><b>' + pc(f(zY, "z_czk") / pcAll) + '</b></div><div><small>Nejlepší rok (∑ Z)</small><b>' + (best.year || "–") + "</b> " + czk(best.z_czk) + '</div><div><small>Nejlepší měsíc (∑ Z)</small><b>' + (bm.month ? MES[bm.month - 1] + " " + bm.year : "–") + "</b> " + czk(bm.z_sum_czk) + "</div></div>";
      const yy = [...new Set(P.map(p => p.year))].sort();
      h += '<h3>Prodejci po letech (prodej PC6 · Z · odměna)</h3><div class="pr-wrap"><table class="pr"><tr><th>prodejce</th>' + yy.map(r => "<th>" + r + "</th>").join("") + "<th>celkem</th></tr>";
      for (const k of Object.keys(PEOPLE)) {
        const r = P.filter(p => p.person === k), cell = a => czk(f(a, "pc6_czk")) + '<br><span class="sub">Z ' + n0(f(a, "z_czk")) + " · odm. " + n0(f(a, "reward_czk")) + "</span>";
        h += "<tr><td>" + PEOPLE[k] + "</td>" + yy.map(y2 => "<td>" + cell(r.filter(p => p.year === y2)) + "</td>").join("") + "<td><b>" + cell(r) + "</b></td></tr>";
      }
      h += "</table></div>";
      const act = (state.leads || []).filter(l => !/prohr|ztrac|zruš|realiz|vyhr/i.test(l.stage || "") && +l.estimate_czk);
      if (act.length) {
        const tot = f(act, "estimate_czk"), ch2 = [...new Set(act.map(l => l.chance || "bez šance"))].sort();
        h += '<h3>Rozpracované obchodní případy (ARMAN)</h3><div class="pr-kpi"><div><small>Otevřených případů s odhadem</small><b>' + act.length + '</b></div><div><small>Odhad celkem</small><b>' + czk(tot) + "</b></div>"
          + ch2.map(c => { const a = act.filter(l => (l.chance || "bez šance") === c); return "<div><small>Šance " + e(c) + " (" + a.length + ")</small><b>" + czk(f(a, "estimate_czk")) + "</b></div>"; }).join("") + "</div>";
      }
      h += '<p class="note">Zdroj: Přehled LAGO (Numbers) – listy historie, srovnání a rozpis; načteno ' + e(d.imported ? new Date(d.imported).toLocaleDateString("cs-CZ") : "–") + ". Rozpracované případy jsou živě z ARMAN.</p>";
    }
    return h;
  };
  document.addEventListener("click", ev => {
    const a = ev.target.closest("[data-prv]"), b = ev.target.closest("[data-pry]");
    if (a) { state.prv = a.dataset.prv; render(); } else if (b) { state.pry = +b.dataset.pry; render(); }
  });
})();

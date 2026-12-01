/* Parser dodacího listu LAGO (PDF „TCRPackingColli01.rpt“) – AA 1.12.2026.
   Vstup: stránky jako pole textových položek {s, x, y} (z pdf.js). Výstup: {date, orders: [{so, oc, ref, delivery_id, items: [...], totals}]}.
   Sloupce podle x: Main IC < 100 · Package 100–145 · Description 145–320 · Dimensions 320–385 · Q.ty 385–420 · Volume 420–470 · Net 470–520 · Gross > 520. */
(function (root) {
  const MES = {gennaio: 1, febbraio: 2, marzo: 3, aprile: 4, maggio: 5, giugno: 6, luglio: 7, agosto: 8, settembre: 9, ottobre: 10, novembre: 11, dicembre: 12};
  const num = s => { const v = parseFloat(String(s || "").replace(/\./g, "").replace(",", ".")); return isNaN(v) ? null : v; };
  const DIM = /^(\d{1,5}(?:,\d+)?)x(\d{1,5}(?:,\d+)?)x(\d{1,5}(?:,\d+)?)$/;
  function rows(items) {   // seskupit podle řádku (y ± 2), shora dolů, zleva doprava
    const r = [];
    for (const it of items.filter(i => String(i.s).trim()).sort((a, b) => b.y - a.y || a.x - b.x)) {
      const row = r.find(x => Math.abs(x.y - it.y) <= 2.5);
      if (row) row.c.push(it); else r.push({y: it.y, c: [it]});
    }
    r.forEach(x => x.c.sort((a, b) => a.x - b.x));
    return r.sort((a, b) => b.y - a.y);
  }
  function parse(pages) {
    const out = {date: null, orders: []}; let cur = null, last = null;
    for (const items of pages) {
      for (const row of rows(items)) {
        const txt = row.c.map(c => String(c.s).trim()).join(" ");
        const dm = txt.match(/(\d{1,2})\s+(gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre)\s+(\d{4})/i);
        if (dm && !out.date) out.date = dm[3] + "-" + String(MES[dm[2].toLowerCase()]).padStart(2, "0") + "-" + dm[1].padStart(2, "0");
        const so = txt.match(/Order Nr\.\s*(\d{4}\/SO\/\d+)/);
        if (so) {
          const ref = row.c.filter(c => c.x > 345).map(c => c.s.trim()).join(" ").trim();
          const di = txt.match(/Delivery ID:\s*(\S+)/);
          cur = {so: so[1], oc: so[1].split("/").pop().replace(/^0+/, ""), ref, delivery_id: di ? di[1] : null, items: [], totals: null};
          out.orders.push(cur); last = null; continue;
        }
        if (!cur) continue;
        const dim = row.c.find(c => DIM.test(String(c.s).trim()) && c.x > 300 && c.x < 390);
        if (dim) {
          const col = (a, b) => row.c.filter(c => c.x >= a && c.x < b).map(c => String(c.s).trim()).join(" ").trim();
          const m = String(dim.s).trim().match(DIM), d = [num(m[1]), num(m[2]), num(m[3])];
          last = {ic: col(0, 100), pkg: col(100, 145), desc: col(145, 320), l: d[0], w: d[1], h: d[2], qty: num(col(385, 420)) || 1,
                  vol: num(col(420, 470)), net: num(col(470, 520)), gross: num(col(520, 700)), _y: row.y};
          cur.items.push(last); continue;
        }
        if (/^Totals$/.test(txt.split(" ")[0]) && !/Invoice|DDT/.test(txt)) {
          const n = row.c.filter(c => c.x > 380).map(c => num(c.s));
          if (!cur.totals) cur.totals = n.length >= 4 ? {qty: n[0], vol: n[1], net: n[2], gross: n[3]} : {qty: null, vol: n[0], net: n[1], gross: n[2]};
          last = null; continue;
        }
        // pokračování popisu na dalším řádku (např. „406“, „80 x 406“, „P.40,6“)
        if (last && last._y - row.y < 14 && row.c.every(c => c.x >= 145 && c.x < 320) && txt.length < 40 && !last._cont) { last.desc += " " + txt; last._cont = true; continue; }
        last = null;
      }
    }
    for (const o of out.orders) { o.items.forEach(i => { delete i._y; delete i._cont; });
      const s = o.items.reduce((a, i) => ({qty: a.qty + i.qty, vol: a.vol + (i.vol || 0), gross: a.gross + (i.gross || 0)}), {qty: 0, vol: 0, gross: 0});
      o.sum = {qty: s.qty, vol: Math.round(s.vol * 1000) / 1000, gross: Math.round(s.gross * 1000) / 1000};
      o.check = !o.totals || ((o.totals.qty == null || o.totals.qty === s.qty) && Math.abs((o.totals.gross || 0) - s.gross) < 0.05); }
    return out;
  }
  async function fromPdf(pdfjs, data) {
    const doc = await pdfjs.getDocument({data}).promise, pages = [];
    for (let p = 1; p <= doc.numPages; p++) { const tc = await (await doc.getPage(p)).getTextContent(); pages.push(tc.items.map(i => ({s: i.str, x: i.transform[4], y: i.transform[5]}))); }
    return parse(pages);
  }
  const api = {parse, fromPdf};
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.pkParse = api;
})(typeof window !== "undefined" ? window : globalThis);

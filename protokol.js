/* Protokol o převzetí – LAGO / ARNOLD 1990 s.r.o. Rozvržení podle šablony „LAGO_Protokol_o_prevzeti_Apple_final“.
   makeProtocol(jsPDF, fonts {medium, bold: base64 TTF}, logo {data: dataURL, w, h}, d) -> jsPDF dokument (A4, mm). */
(function (root) {
  function makeProtocol(jsPDF, fonts, logo, d) {
    const doc = new jsPDF({unit: "mm", format: "a4"});
    doc.addFileToVFS("LAGOSans-Medium.ttf", fonts.medium);
    doc.addFont("LAGOSans-Medium.ttf", "LAGO", "normal");
    doc.addFileToVFS("LAGOSans-Bold.ttf", fonts.bold);
    doc.addFont("LAGOSans-Bold.ttf", "LAGO", "bold");
    const L = 18.5, R = 195.8, COL = 79.8, INK = [17, 17, 17], GREY = [120, 120, 120], RULE = [150, 150, 150];
    const f = (size, bold) => { doc.setFont("LAGO", bold ? "bold" : "normal"); doc.setFontSize(size); };
    const label = (t, x, y) => { f(7, true); doc.setTextColor(...INK); doc.setCharSpace(0.9); doc.text(t, x, y); doc.setCharSpace(0); };
    const rule = (y, x1 = L, x2 = R, w = 0.25, c = RULE) => { doc.setDrawColor(...c); doc.setLineWidth(w); doc.line(x1, y, x2, y); };
    const fit = (t, size, bold, maxW) => { f(size, bold); let s = size; while (doc.getTextWidth(t) > maxW && s > 7) { s -= 0.5; f(s, bold); } return s; };

    // logo a nadpis
    doc.addImage(logo.data, "PNG", 20.6, 14.7, 30, 30 * logo.h / logo.w);
    doc.setTextColor(...INK);
    f(27, true); doc.text("PROTOKOL O PŘEVZETÍ", 20.6, 41.5);
    f(9); doc.setTextColor(...GREY); doc.text("mezi", 21.3, 50.4);

    // strany
    rule(56.8, L, 100, 0.6, INK); rule(56.8, 110.4, 191.4, 0.6, INK);
    label("OBJEDNAVATELEM", 20.6, 62.2); label("ZHOTOVITELEM", 111.9, 62.2);
    doc.setTextColor(...INK);
    const who = d.client + (d.phone ? " (" + d.phone + ")" : "");
    fit(who, 11, true, 79); doc.text(who, 20.6, 68.6);
    f(10); const adr = (d.street || d.city ? [d.street, d.city].filter(Boolean).map(t => doc.splitTextToSize(t, 79)[0]) : doc.splitTextToSize(d.address || "", 79)).slice(0, d.email ? 2 : 3);
    if (d.email) adr.push(d.email);
    const st = adr.length > 2 ? 4.8 : 6.3, y0 = adr.length > 2 ? 74.2 : 74.9;   // 3 řádky (ulice, město, e-mail) se vejdou nad čáru
    adr.forEach((t, i) => doc.text(t, 20.6, y0 + i * st));
    f(11, true); doc.text("ARNOLD 1990 s.r.o.", 111.9, 68.6);
    f(10); doc.text("Ledkovská 3253/4", 111.9, 74.9); doc.text("193 00 Praha 9", 111.9, 81.2);

    // přejímka
    rule(86.3);
    label("PŘEJÍMKA", 20.6, 90.6);
    f(11); doc.setTextColor(...INK); doc.text("objednávka č. " + d.order, COL, 92.2);
    rule(96.2);
    label("PŘEJÍMKA:", 20.6, 100.3);
    f(11); doc.text("Objednatel přejímá dílo:", COL, 101.6);
    const box = (y, t, on) => {
      doc.setDrawColor(...INK); doc.setLineWidth(0.3); doc.rect(COL, y - 3, 3, 3);
      if (on) { doc.line(COL + 0.5, y - 1.5, COL + 1.3, y - 0.5); doc.line(COL + 1.3, y - 0.5, COL + 2.6, y - 2.6); }
      f(11); doc.text(t, COL + 5, y);
    };
    box(112.1, "A) Bez závad.", d.ok === "A"); box(122.4, "B) Se závadami", d.ok === "B");
    const defects = d.defects ? doc.splitTextToSize(d.defects, 112) : [];
    for (let i = 0; i < 7; i++) {
      const y = 134.2 + i * 7.27;
      rule(y, COL, 192.3, 0.2, RULE);
      if (defects[i]) { f(10); doc.text(defects[i], COL + 0.5, y - 1.3); }
    }
    rule(189.2);
    label("POČET MONTÁŽNÍCH HODIN", 20.6, 194.1);
    rule(196.0, COL, 105.1, 0.3, INK);
    if (d.hours) { f(11); doc.text(String(d.hours), COL + 2, 195.2); }
    f(11); doc.text("hodin", 107.5, 195.4);
    rule(199.3);

    // podmínky
    f(8.6); doc.setTextColor(...INK);
    const p = "Odstranění závad bude provedeno v nejkratším možném termínu. Případné vady a nedostatky na zboží, které je vyráběno na zakázku, budou odstraněny nejpozději do 10-ti týdnů.";
    doc.text(doc.splitTextToSize(p, 179.5), 15.3, 211.4, {lineHeightFactor: 1.45});
    doc.text(doc.splitTextToSize("O konkrétním termínu odstranění bude zhotovitel objednavatele informovat, jakmile bude zboží vyrobeno a připraveno k montáži.", 179.5), 15.3, 222.3, {lineHeightFactor: 1.45});
    f(11); doc.text(d.place || "V ______________ dne ______________", 15.3, 235.4);

    // podpisy
    rule(254.4, 18.5, 94.2, 0.5, INK); rule(254.4, 119.3, 194.4, 0.5, INK);
    label("ZA ZHOTOVITELE", 20.6, 259.2); label("ZA OBJEDNAVATELE", 120.5, 259.2);
    if (d.contractor) { f(9); doc.setTextColor(...GREY); doc.text(d.contractor, 20.6, 264); doc.setTextColor(...INK); }

    label("POZNÁMKY:", 15.3, 275.6);
    if (d.notes) { f(9); doc.text(doc.splitTextToSize(d.notes, 140), 45, 275.6); }
    f(7); doc.setTextColor(...INK); doc.setCharSpace(0.9); doc.text("ARNOLD 1990 s.r.o. IČO: 26112744", 15.3, 289.6); doc.setCharSpace(0);
    return doc;
  }
  root.makeProtocol = makeProtocol;
  if (typeof module !== "undefined") module.exports = {makeProtocol};
})(typeof window !== "undefined" ? window : globalThis);

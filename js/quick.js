// Barakat — quick add: understands short phrases like
//   "taksi 25 ming", "non 8 ming, sut 12 ming", "oylik 7 mln tushdi", "kecha dori 45000",
//   "такси 25 тысяч", "jamg'arma 1 mln"
// and turns them into entries { kind, cat, amt, note, date }. Runs on the phone; nothing is sent anywhere.
window.BarakatQuick = (function () {
  // Uzbek Cyrillic → Latin, so "такси", "нон", "сут" match the Latin words below
  const CYR = { а:'a',б:'b',в:'v',г:'g',д:'d',е:'e',ё:'yo',ж:'j',з:'z',и:'i',й:'y',к:'k',л:'l',м:'m',н:'n',о:'o',п:'p',р:'r',с:'s',т:'t',у:'u',ф:'f',х:'x',ц:'ts',ч:'ch',ш:'sh',щ:'sh',ъ:"'",ы:'i',ь:'',э:'e',ю:'yu',я:'ya',ў:"o'",қ:'q',ғ:"g'",ҳ:'h' };
  const toLatin = (s) => s.replace(/[а-яёўқғҳ]/g, (c) => CYR[c] ?? c);
  // one form for all the apostrophes people type: o' oʻ o‘ o’ o`
  const norm = (s) => toLatin(String(s).toLowerCase()).replace(/[ʻʼ‘’`´]/g, "'").replace(/\s+/g, ' ').trim();

  // ---- words → category (Uzbek Latin/Cyrillic and Russian, already in Latin letters) ----
  const EXPENSE = [
    ['Oziq-ovqat', "non nonvoy sut qatiq go'sht gosht tovuq baliq meva sabzavot bozor korzinka makro havas oziq ovqat produkt produkti guruch un yog' tuxum shakar kartoshka piyoz sabzi pomidor bodring olma choy kofe-dan qand pishloq kolbasa supermarket magazin xleb moloko myaso ovoshi frukti bazar"],
    ['Uy va kommunal', "kommunal kommunalka svet elektr elektrchiroq gaz suv ijara kvartira arenda kvartplata musor chiqindi remont ta'mir uy-joy jkx mebel"],
    ['Transport', "taksi taxi yandex mytaxi metro avtobus marshrutka benzin yoqilg'i propan metan mashina moshina parkovka avtoyuvish moyka shina yo'lkira transport benzina avtobus"],
    ['Telefon va internet', "telefon internet beeline ucell mobiuz uzmobile uztelecom paynet aloqa svyaz balans tarif wifi"],
    ["Sog'liq", "dori dorixona apteka shifokor doktor vrach klinika kasalxona bolnitsa tish stomatolog analiz tahlil lekarstvo vitamin massaj"],
    ["Ta'lim", "kurs kitob maktab o'qish oqish universitet kontrakt repetitor shkola kniga ucheba ingliz ielts daftar ruchka bog'cha bogcha detsad"],
    ['Kiyim', "kiyim oyoqkiyim poyabzal ko'ylak koylak shim kurtka futbolka palto etik krossovka tufli odejda obuv sumka"],
    ["Oila, sovg'a va to'y", "to'y toy sovg'a sovga gul tug'ilgan hadya svadba podarok tsveti nahor ma'raka xudoyi aqiqa beshik"],
    ['Kafe', "kafe restoran choyxona lavash shaurma burger pizza evos kfc fastfud kofe coffee somsa osh plov kafeteriy tushlik nonushta"],
  ];
  const INCOME = [
    ['Oylik maosh', "maosh oylik zarplata ish-haqi ishhaqi avans premiya bonus stipendiya pensiya"],
    ['Biznes', "biznes savdo sotdim foyda vyruchka prodal buyurtma zakaz"],
    ["Olingan sovg'a", "sovg'a-oldim hadya-oldim podarili"],
  ];
  const INCOME_HINTS = "tushdi keldi kirim daromad oldim-pul pul-oldim poluchil prishlo prishla zarabotal ishladim topdim";
  const SAVINGS_HINTS = "jamg'arma jamgarma jamg'ardim jamgardim jamladim omonat depozit kopilka otlojil sberejeniya cho'chqa";

  const words = (s) => s.split(' ');
  const has = (text, list) => words(list).some((w) => {
    const k = w.replace(/-/g, ' ');
    return (' ' + text + ' ').includes(' ' + k + ' ') || (k.length >= 4 && text.split(' ').some((t) => t.startsWith(k)));
  });
  const catOf = (text, table) => { for (const [cat, list] of table) if (has(text, list)) return cat; return null; };

  // ---- amounts ----
  const UNIT = [
    [/^(mlrd|milliard|mlrd\.)$/, 1e9],
    [/^(mln|million|millon|million?|mln\.|m|mil)$/, 1e6],
    [/^(ming|ming\.|k|tys|tis|tysyach|tisyach|tysyachi|t)$/, 1e3],
  ];
  const unitOf = (w) => { for (const [re, m] of UNIT) if (re.test(w)) return m; return 0; };
  // finds the amount in one phrase; returns [amount, the words that made it]
  function amountOf(tokens) {
    for (let i = 0; i < tokens.length; i++) {
      let tok = tokens[i];
      let half = false;
      if (tok === 'yarim' || tok === 'pol') { half = true; }
      // "25ming", "1.5mln", "300k"
      const glued = tok.match(/^(\d+(?:[.,]\d+)?)([a-z.]+)$/);
      if (glued && unitOf(glued[2])) return [Math.round(parseFloat(glued[1].replace(',', '.')) * unitOf(glued[2])), [i]];
      if (half && tokens[i + 1] && unitOf(tokens[i + 1])) return [Math.round(0.5 * unitOf(tokens[i + 1])), [i, i + 1]];
      if (!/^\d/.test(tok)) continue;
      // "25 000", "1 250 000" written with spaces
      const used = [i];
      let digits = tok;
      while (/^\d{3}$/.test(tokens[used[used.length - 1] + 1] || '') && /^\d{1,3}$/.test(tokens[used[0]])) {
        used.push(used[used.length - 1] + 1); digits += tokens[used[used.length - 1]];
      }
      let n;
      if (/^\d{1,3}([,.]\d{3})+$/.test(digits)) n = Number(digits.replace(/[,.]/g, ''));   // 25,000 / 1.250.000
      else n = parseFloat(digits.replace(',', '.'));                                       // 25 / 1.5 / 1,5
      if (!isFinite(n)) continue;
      const next = tokens[used[used.length - 1] + 1];
      const m = next ? unitOf(next) : 0;
      if (m) { used.push(used[used.length - 1] + 1); n *= m; }
      if (tokens[used[used.length - 1] + 1] === 'yarim') { used.push(used[used.length - 1] + 1); n += 0.5 * (m || 1); }
      return [Math.round(n), used];
    }
    return [0, []];
  }

  const DROP = new Set(["so'm", 'som', 'sum', 'sumga', "so'mga", 'somga', 'uzs', 'sum.', 'ga', 'uchun', 'na', 'za', 'dlya', 'to\'ladim', 'toladim', 'berdim', 'oldim', 'sotib', 'xarid', 'qildim', 'kecha', 'bugun', 'ertalab', 'kechqurun', 'vchera', 'segodnya', 'pozavchera', "o'tgan", 'kuni', 'tushdi', 'keldi', 'potratil', 'kupil', 'zaplatil', 'xarajat', 'chiqim']);

  function parseOne(raw, todayIso) {
    const text = norm(raw).replace(/[!?;:()"]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!text) return null;
    const tokens = text.split(' ');
    const [amt, used] = amountOf(tokens);

    // date: kecha / вчера = yesterday, o'tgan kuni / позавчера = 2 days ago
    let back = 0;
    if (/(^| )(kecha|vchera)( |$)/.test(text)) back = 1;
    if (/(^| )(o'tgan kuni|pozavchera)( |$)/.test(text)) back = 2;
    const d = new Date(todayIso + 'T00:00:00'); d.setDate(d.getDate() - back);
    const date = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');

    // what kind of money is it?
    const giftIn = /(sovg'a|sovga|hadya)\b.*\b(oldim|qilishdi|berishdi)|podarili/.test(text);
    let kind = 'expense', cat = null;
    if (has(text, SAVINGS_HINTS)) { kind = 'savings'; cat = "Jamg'arma"; }
    else if (giftIn) { kind = 'income'; cat = "Olingan sovg'a"; }
    else {
      const inc = catOf(text, INCOME);
      if (inc || has(text, INCOME_HINTS)) { kind = 'income'; cat = inc || 'Boshqa kirim'; }
      else cat = catOf(text, EXPENSE) || 'Boshqa';
    }

    // the note: the person's own words, without the amount and filler words
    const orig = String(raw).replace(/[!?;:()"]/g, ' ').trim().split(/\s+/);
    const keep = orig.filter((w, i) => !used.includes(i) && !DROP.has(norm(w)) && !/^\d+([.,]\d+)?$/.test(w));
    let note = keep.join(' ').replace(/\s+/g, ' ').trim().slice(0, 60);
    if (note) note = note.charAt(0).toUpperCase() + note.slice(1);

    return { kind, cat, amt, note, date, src: String(raw).trim() };
  }

  // a line can hold several entries: "non 8 ming, sut 12 ming va taksi 20 ming"
  function parse(input, todayIso) {
    const parts = String(input).split(/[,;\n]+|\s+va\s+|\s+и\s+|\s+\+\s+/i).map((p) => p.trim()).filter(Boolean);
    // "1,5 mln" must not be split at its comma: glue back pieces that are only digits
    const merged = [];
    parts.forEach((p) => {
      if (merged.length && /^\d/.test(p) && /\d$/.test(merged[merged.length - 1]) && /^\d{1,3}\b/.test(p)) merged[merged.length - 1] += ',' + p;
      else merged.push(p);
    });
    return merged.map((p) => parseOne(p, todayIso)).filter(Boolean);
  }

  return { parse, parseOne, norm };
})();

// Barakat — Telegram Mini App (Asosiy screen).
// Entries are saved in Supabase through our guard function ("dynamic-endpoint"),
// which checks with Telegram who the user is. A copy is kept on the
// device so the screen opens instantly.
(function () {
  const API = 'https://refatvqgzcenlmqiwkwt.supabase.co/functions/v1/dynamic-endpoint';
  const tg = window.Telegram && window.Telegram.WebApp;
  if (tg) { tg.ready(); tg.expand(); }

  const $ = (s) => document.querySelector(s);
  // languages (if js/i18n.js didn't load, keep working in Oʻzbekcha)
  const L = window.I18N || {
    lang: 'uz', LANGS: { uz: 'Oʻzbekcha' }, translatePage() {}, setLang() {},
    MONTHS: ['Yanvar','Fevral','Mart','Aprel','May','Iyun','Iyul','Avgust','Sentabr','Oktabr','Noyabr','Dekabr'],
    t: (s, v) => (v ? String(s).replace(/\{([a-z]+)\}/g, (m, k) => (k in v ? v[k] : m)) : s),
  };
  const t = L.t;
  const SOM = t("so'm");
  L.translatePage();

  // Full-screen button (Telegram 8.0 and newer)
  const canFull = !!(tg && tg.requestFullscreen && tg.isVersionAtLeast && tg.isVersionAtLeast('8.0'));
  function setFsIcon() {
    const b = document.getElementById('fsBtn');
    if (!b) return;
    b.setAttribute('aria-label', tg.isFullscreen ? t("To'liq ekrandan chiqish") : t("To'liq ekran"));
  }
  if (canFull) {
    const b = document.getElementById('fsBtn');
    b.hidden = false;
    b.addEventListener('click', () => {
      try { if (tg.isFullscreen) tg.exitFullscreen(); else tg.requestFullscreen(); } catch (e) {}
    });
    tg.onEvent('fullscreenChanged', setFsIcon);
    setFsIcon();
  }

  const OLD_KEY = 'barakat-entries';   // entries saved on the phone before cloud saving
  const CACHE_KEY = 'barakat-cache';  // copy of the cloud entries, for instant start
  const MONTHS = L.MONTHS;

  // Categories for each button
  const CATS = {
    income:  { title: "Kirim qo'shish",     color: 'var(--income)',  list: ['Oylik maosh', 'Biznes', 'Qaytarilgan qarz', "Olingan sovg'a", 'Boshqa kirim'] },
    expense: { title: "Chiqim qo'shish",    color: 'var(--expense)', list: ['Oziq-ovqat', 'Uy va kommunal', 'Transport', 'Telefon va internet', "Sog'liq", "Ta'lim", 'Kiyim', "Oila, sovg'a va to'y", 'Kafe', 'Boshqa'] },
    savings: { title: "Jamg'armaga qo'shish", color: 'var(--savings)', list: ["Jamg'arma"] },
  };

  // Colour for each spending category (used in the report)
  const CAT_COLORS = {
    'Oziq-ovqat': '#1f6f4a', 'Uy va kommunal': '#1d3f94', 'Transport': '#d99a1c', 'Telefon va internet': '#6a5acd',
    "Sog'liq": '#b8322a', "Ta'lim": '#2f8fd8', 'Kiyim': '#b85c9e', "Oila, sovg'a va to'y": '#d9822b', 'Kafe': '#8a6d3b', 'Boshqa': '#7a869e',
  };

  // ---------- helpers ----------
  const fmtMoney = (n) => (Number(n) || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  // 👁 hide numbers: when on, amounts show as dots everywhere (remembered on this device)
  let hideNum = false;
  try { hideNum = localStorage.getItem('barakat-hide') === '1'; } catch (e) {}
  const money = (n) => hideNum ? '•••••' : fmtMoney(n);
  const group = (v) => { const d = String(v).replace(/\D/g, ''); return d ? Number(d).toLocaleString('en-US') : ''; };
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

  function readLS(k) { try { return JSON.parse(localStorage.getItem(k)) || []; } catch (e) { return []; } }
  function writeLS(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

  const initData = (tg && tg.initData) || '';
  const cloud = !!initData;            // only inside Telegram can we prove who the user is
  let entries = cloud ? readLS(CACHE_KEY) : readLS(OLD_KEY);

  function status(text, bad) { const el = $('#sync'); if (!el) return; el.textContent = text; el.classList.toggle('bad', !!bad); }

  async function call(action, extra) {
    let r;
    try {
      r = await fetch(API, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(Object.assign({ initData, action }, extra || {})) });
    } catch (e) { throw new Error('network'); }
    const data = await r.json().catch(() => ({}));
    if (!r.ok) {
      if (data.error === 'private') { showPrivate(data.id); throw new Error('private'); }
      throw new Error(data.error || ('http_' + r.status));
    }
    return data;
  }

  // Private mode: someone who isn't on the owner's list sees only this message.
  function showPrivate(id) {
    try { localStorage.removeItem(CACHE_KEY); } catch (e) {}
    document.body.innerHTML =
      '<div class="private"><div class="private-icon">🔒</div>' +
      '<h2>' + t('Bu ilova shaxsiy') + '</h2>' +
      '<p>' + t('Barakat hozircha faqat egasi uchun ishlaydi.') + '</p>' +
      (id ? '<p class="private-id">' + t('Sizning Telegram ID:') + ' <b>' + String(Number(id)) + '</b></p>' : '') +
      '<form class="joinbox" id="joinForm"><p><b>' + t('Oilangiz bormi?') + '</b> ' + t('Oila boshligʻidan olingan kodni kiriting:') + '</p>' +
      '<input id="joinCode" maxlength="12" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="K7QM2PXA" aria-label="' + t('Oila kodi') + '">' +
      '<p class="jerr" id="joinErr" role="alert"></p>' +
      '<button class="btn" type="submit">' + t('Oilaga qoʻshilish') + '</button>' +
      '<p>' + t('Qoʻshilsangiz, oila boshligʻi daromad va xarajatlaringizni koʻra oladi.') + '</p></form>' +
      '</div>';
    const form = document.getElementById('joinForm');
    if (form) form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const code = document.getElementById('joinCode').value.trim().toUpperCase();
      const err = document.getElementById('joinErr');
      if (code.length < 6) { err.textContent = t('Kodni toʻliq kiriting'); return; }
      err.textContent = t('Yuborilmoqda…');
      try { await call('fam_join', { code }); location.reload(); }
      catch (x) { err.textContent = x.message === 'fam_code' ? t('Bunday kod topilmadi') : await explain(x); }
    });
  }

  // When something fails, find out exactly what, and say it plainly.
  async function explain(err) {
    const code = (err && err.message) || '';
    if (code === 'private') return '';
    if (code === 'not_telegram') {
      try {
        const h = await call('health');
        if (!h.token) return t("Sozlash xatosi: Supabase Secrets'da TELEGRAM_BOT_TOKEN yo'q");
      } catch (e) {}
      return t("Sozlash xatosi: bot tokeni mos kelmadi (Secrets'dagi tokenni tekshiring)");
    }
    if (code === 'db') {
      try {
        const h = await call('health');
        if (!h.table) return t("Sozlash xatosi: 'entries' jadvali yo'q (SQL'ni ishga tushiring)");
      } catch (e) {}
      return t('Sozlash xatosi: maʼlumotlar bazasi xatosi');
    }
    if (code === 'db_debts') {
      try {
        const h = await call('health');
        if (h.debts === false) return t("Sozlash xatosi: 'debts' jadvali yo'q (02 SQL'ni ishga tushiring)");
      } catch (e) {}
      return t('Sozlash xatosi: qarzlar bazasi xatosi');
    }
    if (code === 'db_rem') {
      try {
        const h = await call('health');
        if (h.reminders === false) return t("Sozlash xatosi: 'reminders' jadvali yo'q (03 SQL'ni ishga tushiring)");
      } catch (e) {}
      return t('Sozlash xatosi: eslatmalar bazasi xatosi');
    }
    if (code === 'tg_send') return t("Bot xabar yubora olmadi (botda /start bosilganmi?)");
    if (code === 'db_fam') {
      try {
        const h = await call('health');
        if (h.family === false) return t("Sozlash xatosi: oila jadvallari yoʻq (06 SQL'ni ishga tushiring)");
      } catch (e) {}
      return t('Sozlash xatosi: oila bazasi xatosi');
    }
    if (code === 'fam_already') return t('Siz allaqachon oiladasiz');
    if (code === 'fam_not_allowed' || code === 'fam_not_head') return t('Buni faqat oila boshligʻi qila oladi');
    if (code === 'unknown_action') return t("Sozlash xatosi: funksiya eski (yangi kodni Deploy qiling)");
    if (code === 'network' || code === 'http_404' || code === 'http_401') {
      return t("Sozlash xatosi: funksiyaga ulanib bo'lmadi ({c})", { c: code });
    }
    return t('Xato: {c}', { c: code });
  }
  const fromRow = (r) => ({ id: r.id, kind: r.kind, cat: r.cat, amt: Number(r.amt), note: r.note, date: r.date, t: Date.parse(r.created_at) });

  async function syncFromCloud() {
    if (!cloud) { status(t("Faqat shu qurilmada (Telegram'dan oching)")); return; }
    status(t('Yuklanmoqda…'));
    try {
      // one time: move entries that were saved on the phone into the cloud
      const old = readLS(OLD_KEY);
      if (old.length) {
        await call('add', { entries: old });
        try { localStorage.removeItem(OLD_KEY); } catch (e) {}
      }
      const data = await call('list');
      entries = data.entries.map(fromRow);
      writeLS(CACHE_KEY, entries);
      render();
      status(t('Bulutda saqlangan ☁️'));
    } catch (e) {
      status(await explain(e), true);
    }
  }

  // ---------- greeting ----------
  // Telegram name, written in Latin letters (Муроджон → Murodjon)
  const CYR = { а:'a',б:'b',в:'v',г:'g',д:'d',е:'e',ё:'yo',ж:'j',з:'z',и:'i',й:'y',к:'k',л:'l',м:'m',н:'n',о:'o',п:'p',р:'r',с:'s',т:'t',у:'u',ф:'f',х:'x',ц:'ts',ч:'ch',ш:'sh',щ:'sh',ъ:'ʼ',ы:'i',ь:'',э:'e',ю:'yu',я:'ya',ў:'oʻ',қ:'q',ғ:'gʻ',ҳ:'h' };
  function latin(t) {
    let out = '';
    for (let i = 0; i < t.length; i++) {
      const ch = t[i], low = ch.toLowerCase();
      let r = CYR[low];
      if (r === undefined) { out += ch; continue; }
      if (low === 'е' && (i === 0 || /[\s\-аеёиоуэюяў]/i.test(t[i - 1]))) r = 'ye'; // Е at the start → Ye
      if (ch !== low && r) r = r[0].toUpperCase() + r.slice(1);
      out += r;
    }
    return out;
  }
  const rawName = tg && tg.initDataUnsafe && tg.initDataUnsafe.user && tg.initDataUnsafe.user.first_name;
  // Latin letters for Oʻzbekcha and English; Cyrillic languages keep the name as written
  const name = rawName ? (L.lang === 'uz' || L.lang === 'en' ? latin(rawName) : rawName) : '';
  const now = new Date();
  $('#month').textContent = MONTHS[now.getMonth()] + ' ' + now.getFullYear();

  function greet() {
    const h = new Date().getHours();
    const n = name ? ', ' + name : '';
    let g;
    if (h >= 5 && h < 11) g = '☀️ Xayrli tong{n}!';
    else if (h >= 11 && h < 17) g = '🌤️ Kuningiz xayrli oʻtsin{n}!';
    else if (h >= 17 && h < 22) g = '🌆 Xayrli kech{n}!';
    else g = '🌙 Xayrli tun{n}, dam oling';
    $('#hello').textContent = t(g, { n });
  }
  greet();
  setInterval(greet, 10 * 60 * 1000);

  // line of the day — family, the future, work and barakat (folk proverbs + warm wishes)
  const SAYINGS = [
    'Ahil oila — barakali uy.',
    'Ota rozi — Xudo rozi.',
    'Mehnatning tagi — rohat.',
    'Tomchi-tomchi koʻl boʻlur.',
    'Yaxshi niyat — yarim davlat.',
    'Sabr tagi — sariq oltin.',
    'Halol mehnat bilan topilgan pulning barakasi boʻladi.',
    'Bugungi kichik tejash — farzandlaringizning ertangi quvonchi.',
    'Oilangiz bilan oʻtgan har bir kun — eng katta boylik.',
    'Kelajak bugun qoʻygan qadamingizdan boshlanadi.',
    'Har bir jamgʻarilgan soʻm — orzungiz sari bir qadam.',
    'Bugun ekkan niholingiz ertaga soya beradi.',
    'Shukr qilingan uyga baraka keladi.',
    'Farzandlarga eng yaxshi meros — yaxshi tarbiya va bilim.',
    'Rejali oila — xotirjam oila.',
    'Mehnat qilgan qoʻl hech qachon boʻsh qolmaydi.',
    'Ota-onangizni xursand qilish — eng yaxshi sarmoya.',
    'Kichik orzular — katta kelajakning boshlanishi.',
    'Pul qaytib keladi, oila bilan oʻtgan vaqt esa qaytmaydi.',
    'Bugun qilgan mehnatingiz — ertangi xotirjamligingiz.',
  ];
  const dayNo = Math.floor((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - Date.UTC(now.getFullYear(), 0, 0)) / 864e5);
  $('#say').textContent = '“' + t(SAYINGS[dayNo % SAYINGS.length]) + '”';

  // seasons and holidays
  const md = String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0');
  const ymd = now.getFullYear() + '-' + md;
  const inMD = (a, b) => (a <= b ? md >= a && md <= b : md >= a || md <= b); // b < a wraps over New Year
  // Hayit dates move every year (Muslim Board announces them) — approximate, update yearly
  const HAYIT = [
    ['2027-03-09', '2027-03-11', '🌙 Ramazon hayiti muborak!'],
    ['2027-05-16', '2027-05-18', '🐑 Qurbon hayiti muborak!'],
  ];
  let fest = '';
  HAYIT.forEach(([a, b, msg]) => { if (ymd >= a && ymd <= b) fest = t(msg); });
  if (!fest) {
    const until = (mm, dd) => { const tg0 = new Date(now.getFullYear(), mm - 1, dd); return Math.round((tg0 - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 864e5); };
    if (inMD('12-01', '12-30')) fest = t('🎄 Yangi yilga {n} kun qoldi!', { n: until(12, 31) });
    else if (md === '12-31') fest = '🎄 Bugun Yangi yil kechasi!';
    else if (inMD('01-01', '01-10')) fest = '🎉 Yangi yilingiz muborak!';
    else if (inMD('03-01', '03-18')) fest = t('🌷 Navroʻzga {n} kun qoldi!', { n: until(3, 21) });
    else if (md === '01-14') fest = '🇺🇿 Vatan himoyachilari kuni muborak!';
    else if (md === '03-08') fest = '💐 8-Mart bayrami muborak!';
    else if (inMD('03-19', '03-23')) fest = '🌷 Navroʻz muborak!';
    else if (md === '05-09') fest = '🕊️ Xotira va qadrlash kuni';
    else if (md === '09-01') fest = '🇺🇿 Mustaqillik kuni muborak!';
    else if (md === '10-01') fest = '💐 Ustozlar va murabbiylar kuni muborak!';
    else if (md === '12-08') fest = '📜 Konstitutsiya kuni muborak!';
  }
  if (fest) { $('#fest').textContent = t(fest); $('#fest').hidden = false; }

  const m = now.getMonth() + 1;
  const isHayit = HAYIT.some(([a, b]) => ymd >= a && ymd <= b);
  const season = inMD('03-19', '03-23') ? 'navruz' : (m === 12 || m <= 2) ? 'winter' : m <= 5 ? 'spring' : m <= 8 ? 'summer' : 'autumn';
  const scene = isHayit ? 'hayit' : inMD('12-01', '01-10') ? 'newyear' : season;
  // Season decoration for every screen's header: picture, snow/petals, New Year lights.
  const SC = window.BARAKAT_SCENES || {};
  const FX = {
    winter: { n: 28, items: ['dot', 'dot', 'dot', '❄'] },
    spring: { n: 7, items: ['🌸'] },
    navruz: { n: 7, items: ['🌸', '🌷'] },
    autumn: { n: 7, items: ['🍂', '🍁'] },
    summer: { n: 0, items: [] },
  }[season];
  const rnd = (a, b) => a + Math.random() * (b - a);
  const lightsOn = inMD('12-01', '01-10');

  function decorate(hd, mini) {
    hd.classList.add('deco');
    if (mini) hd.classList.add('mini');
    let fx = hd.querySelector('.fx');
    if (!fx) { fx = document.createElement('div'); fx.setAttribute('aria-hidden', 'true'); hd.prepend(fx); }
    fx.className = 'fx ' + season;

    if (SC[scene]) {
      const box = document.createElement('div');
      box.className = 'scene';
      box.innerHTML = '<svg viewBox="0 0 220 170" preserveAspectRatio="xMaxYMax meet" aria-hidden="true">' + SC[scene] + '</svg>';
      hd.appendChild(box);
    }

    const n = mini ? Math.ceil(FX.n / 2) : FX.n;
    for (let i = 0; i < n; i++) {
      const it = FX.items[i % FX.items.length];
      const el = document.createElement('i');
      if (it === 'dot') { el.className = 'dot'; el.style.setProperty('--s', rnd(3, 7).toFixed(1) + 'px'); el.style.opacity = rnd(0.45, 0.9).toFixed(2); }
      else { el.textContent = it; el.style.fontSize = rnd(11, 16).toFixed(0) + 'px'; el.style.opacity = rnd(0.6, 0.9).toFixed(2); }
      el.style.left = rnd(0, 100).toFixed(1) + '%';
      el.style.setProperty('--sway', rnd(-30, 30).toFixed(0) + 'px');
      const dur = rnd(9, 17);
      el.style.animationDuration = dur.toFixed(1) + 's';
      el.style.animationDelay = (-rnd(0, dur)).toFixed(1) + 's';
      fx.appendChild(el);
    }

    // confetti once on the big days (main screen only)
    if (!mini && (md === '01-01' || md === '03-21' || isHayit)) {
      const C = ['#ffd54a', '#5ed17a', '#5fb4ff', '#ff6b6b', '#fff4e3', '#e85a8a'];
      for (let i = 0; i < 40; i++) {
        const c = document.createElement('i');
        c.className = 'conf';
        c.style.left = rnd(0, 100).toFixed(1) + '%';
        c.style.background = C[i % C.length];
        c.style.setProperty('--sway', rnd(-60, 60).toFixed(0) + 'px');
        c.style.animationDelay = rnd(0, 1.2).toFixed(2) + 's';
        c.style.animationDuration = rnd(2.4, 3.6).toFixed(2) + 's';
        fx.appendChild(c);
      }
    }

    // New Year lights
    if (lightsOn) {
      let gl = hd.querySelector('.garland');
      if (!gl) { gl = document.createElement('div'); gl.className = 'garland'; gl.setAttribute('aria-hidden', 'true'); hd.appendChild(gl); }
      const C = ['#ffd54a', '#5ed17a', '#5fb4ff', '#ff6b6b', '#fff4e3'];
      for (let i = 0; i < 24; i++) {
        const b = document.createElement('i');
        b.style.setProperty('--c', C[i % C.length]);
        b.style.setProperty('--d', (i % 3) * 0.5 + 's');
        gl.appendChild(b);
      }
      gl.hidden = false;
      hd.classList.add('lights');
    }
  }
  document.querySelectorAll('.view > .hd').forEach((hd) => decorate(hd, hd.id !== 'homeHd'));

  // ---------- Sozlamalar ----------
  const user = (tg && tg.initDataUnsafe && tg.initDataUnsafe.user) || {};
  const fullName = [user.first_name, user.last_name].filter(Boolean).join(' ');
  $('#sName').textContent = fullName ? (L.lang === 'uz' || L.lang === 'en' ? latin(fullName) : fullName) : 'Barakat';
  if (user.id) $('#sId').textContent = String(user.id);
  const ava = $('#sAva');
  if (user.photo_url && /^https:\/\//.test(user.photo_url)) ava.style.backgroundImage = 'url("' + user.photo_url.replace(/["\\]/g, '') + '")';
  else ava.textContent = (name || 'B').charAt(0).toUpperCase();
  const langBox = $('#sLangs');
  Object.entries(L.LANGS).forEach(([code, label]) => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = label; b.lang = { uz: 'uz-Latn', cyr: 'uz-Cyrl', ru: 'ru', en: 'en' }[code];
    b.setAttribute('aria-pressed', String(code === L.lang));
    b.addEventListener('click', () => { if (code !== L.lang) L.setLang(code); });
    langBox.appendChild(b);
  });
  $('#rmInfo').innerHTML = t("🤖 Bot har kuni soat <b>09:00</b> da Telegram'ga xabar yuboradi: to'lovdan <b>1 kun oldin</b> va <b>o'sha kuni</b>. Qarzlarni qaytarish muddatini ham eslatadi.");


  // ---------- Oila (family budget) ----------
  // Head: sees family totals and every member's income/spending. Member: sees only their own data.
  let famAnchor = new Date(), famData = null, famPeople = [];
  const famStatus = (text, bad) => { const el = $('#famSync'); el.textContent = text || ''; el.classList.toggle('bad', !!bad); };
  const famRange = () => [new Date(famAnchor.getFullYear(), famAnchor.getMonth(), 1), new Date(famAnchor.getFullYear(), famAnchor.getMonth() + 1, 1)];
  const el = (tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text !== undefined) x.textContent = text; return x; };
  const btn = (cls, text, fn) => { const b = el('button', cls, text); b.type = 'button'; b.addEventListener('click', fn); return b; };
  const personName = (p) => (p.name ? (L.lang === 'uz' || L.lang === 'en' ? latin(p.name) : p.name) : t('Aʼzo'));

  async function famLoad() {
    if (!cloud) { famStatus(t("Telegram'dan oching")); return; }
    famStatus(t('Yuklanmoqda…'));
    try {
      famData = await call('fam_get');
      famStatus('');
      if (famData.role === 'head') await famSummary(); else famRender();
    } catch (e) { famStatus(await explain(e), true); }
  }

  async function famSummary() {
    const [a, b] = famRange();
    try {
      const d = await call('fam_summary', { from: ds(a), to: ds(b) });
      famPeople = d.people; famData.cats = d.cats;
      famRender();
    } catch (e) { famStatus(await explain(e), true); }
  }

  function famRender() {
    const box = $('#famBox'); box.textContent = '';
    const d = famData; if (!d) return;

    if (!d.role) {
      box.appendChild(el('p', 'empty', t('Oila yarating va aʼzolarni taklif kodi bilan qoʻshing. Siz har bir aʼzoning daromad va xarajatlarini koʻrasiz, ular esa faqat oʻzinikini.')));
      if (d.canCreate) box.appendChild(btn('sbtn pri', t('Oila yaratish'), async () => {
        famStatus(t('Saqlanmoqda…'));
        try { await call('fam_create', { name: t('{name} oilasi', { name: name || 'Barakat' }) }); await famLoad(); } catch (e) { famStatus(await explain(e), true); }
      }));
      return;
    }

    if (d.role === 'member') {
      const h = el('div', 'fhead'); h.append(el('b', '', d.family.name), el('span', 'tag', t('Aʼzo'))); box.appendChild(h);
      box.appendChild(el('p', 'empty', t('Siz shu oilaning aʼzosisiz. Oila boshligʻi daromad va xarajatlaringizni koʻradi; siz faqat oʻzingiznikini koʻrasiz.')));
      box.appendChild(btn('danger', t('Oiladan chiqish'), () => ask(t('Oiladan chiqasizmi?'), async () => {
        try { await call('fam_leave'); location.reload(); } catch (e) { famStatus(await explain(e), true); }
      })));
      return;
    }

    // ----- head -----
    const h = el('div', 'fhead'); h.append(el('b', '', d.family.name), el('span', 'tag', t('Oila boshligʻi'))); box.appendChild(h);

    const code = el('div', 'fcode');
    code.append(el('span', '', t('Taklif kodi')), el('span', 'cv', d.family.code));
    const row = el('div', 'brow');
    row.append(
      btn('sbtn', t('Nusxa olish'), async () => {
        try { await navigator.clipboard.writeText(d.family.code); famStatus(t('Kod nusxalandi ✓')); } catch (e) { famStatus(d.family.code); }
      }),
      btn('sbtn pri', t('Ulashish'), () => {
        const text = t('Barakat oilamizga qoʻshiling! Botni oching va shu kodni kiriting: {c}', { c: d.family.code });
        const url = 'https://t.me/share/url?url=' + encodeURIComponent('https://t.me/Barakali_oila_bot') + '&text=' + encodeURIComponent(text);
        if (tg && tg.openTelegramLink) tg.openTelegramLink(url); else window.open(url, '_blank');
      }));
    code.appendChild(row);
    code.appendChild(el('small', '', t('Oila aʼzosi @Barakali_oila_bot ni ochadi va shu kodni kiritadi.')));
    box.appendChild(code);

    // month switcher
    const [a] = famRange();
    const nav = el('div', 'pnav');
    nav.append(
      btn('', '‹', () => { famAnchor = new Date(famAnchor.getFullYear(), famAnchor.getMonth() - 1, 1); famSummary(); }),
      el('b', '', MONTHS[a.getMonth()] + ' ' + a.getFullYear()),
      btn('', '›', () => { famAnchor = new Date(famAnchor.getFullYear(), famAnchor.getMonth() + 1, 1); famSummary(); }));
    nav.firstChild.setAttribute('aria-label', t('Oldingi')); nav.lastChild.setAttribute('aria-label', t('Keyingi'));
    box.appendChild(nav);

    // family totals
    const tot = famPeople.reduce((x, p) => ({ inc: x.inc + p.inc, out: x.out + p.out, sav: x.sav + p.sav }), { inc: 0, out: 0, sav: 0 });
    box.appendChild(el('div', 'ct', t('Oila jami')));
    box.appendChild(kpis(tot));

    // members
    box.appendChild(el('div', 'ct', t('Oila aʼzolari')));
    const list = el('div');
    famPeople.slice().sort((x, y) => (y.me - x.me) || (y.out - x.out)).forEach((p) => {
      const b = el('button', 'fm'); b.type = 'button';
      const nm = personName(p);
      b.append(el('span', 'av', nm.charAt(0).toUpperCase()), el('span', '', nm + (p.me ? ' (' + t('siz') + ')' : '')));
      const amt = el('b', '', '−' + money(p.out)); amt.style.color = 'var(--expense)';
      b.appendChild(amt);
      b.appendChild(el('small', '', t('Kirim') + ': ' + money(p.inc) + ' · ' + t("Jamg'arildi") + ': ' + money(p.sav)));
      b.addEventListener('click', () => famOpen(p));
      list.appendChild(b);
    });
    if (famPeople.length < 2) list.appendChild(el('p', 'empty', t('Hozircha faqat siz. Kodni oila aʼzolaringizga yuboring.')));
    box.appendChild(list);

    // spending by category across the family
    const cats = Object.entries(d.cats || {}).sort((x, y) => y[1] - x[1]);
    if (cats.length) {
      box.appendChild(el('div', 'ct', t('Oila puli qayerga ketdi')));
      cats.slice(0, 8).forEach(([name, v]) => {
        const rw = el('div', 'cat');
        const dot = el('i'); dot.style.background = CAT_COLORS[name] || '#7a869e';
        rw.append(dot, el('span', '', t(name)), el('b', '', money(v)), el('small', '', t('{p}% xarajatlardan', { p: Math.round(v / tot.out * 100) })));
        box.appendChild(rw);
      });
    }

    const foot = el('div', 'brow');
    foot.append(
      btn('danger', t('Yangi kod olish'), () => ask(t('Eski kod ishlamay qoladi. Yangi kod olasizmi?'), async () => {
        try { const r = await call('fam_newcode'); d.family.code = r.code; famRender(); } catch (e) { famStatus(await explain(e), true); }
      })),
      btn('danger', t('Oilani oʻchirish'), () => ask(t('Oila oʻchiriladi va aʼzolar chiqariladi. Ularning yozuvlari oʻzlarida qoladi. Davom etasizmi?'), async () => {
        try { await call('fam_leave'); famData = null; await famLoad(); } catch (e) { famStatus(await explain(e), true); }
      })));
    box.appendChild(foot);
  }

  function kpis(x) {
    const k = el('div', 'k4 fk');
    const bal = x.inc - x.out - x.sav;
    [[t('Kirim'), x.inc, 'var(--income)'], [t('Sarflandi'), x.out, 'var(--expense)'], [t("Jamg'arildi"), x.sav, 'var(--savings)'], [t('Qoldiq'), bal, bal < 0 ? 'var(--expense)' : 'var(--ink)']]
      .forEach(([label, v, c]) => { const d = el('div', 'k'); const b = el('b', '', money(v)); b.style.color = c; d.append(el('em', '', label), b); k.appendChild(d); });
    return k;
  }

  // one member's month: totals and entries
  let famCur = null;
  async function famOpen(p) {
    famCur = p;
    const [a, b] = famRange();
    $('#fmName').textContent = personName(p);
    $('#fmPeriod').textContent = MONTHS[a.getMonth()] + ' ' + a.getFullYear();
    const tbox = $('#fmTotals'); tbox.replaceWith(Object.assign(kpis(p), { id: 'fmTotals' }));
    $('#fmRemove').hidden = !!p.me;
    const list = $('#fmList'); list.textContent = ''; list.appendChild(el('p', 'empty', t('Yuklanmoqda…')));
    $('#dim').hidden = false; $('#famSheet').hidden = false;
    if (tg && tg.BackButton) tg.BackButton.show();
    try {
      const d = await call('fam_entries', { member: p.id, from: ds(a), to: ds(b) });
      list.textContent = '';
      if (!d.entries.length) list.appendChild(el('p', 'empty', t("Bu oyda yozuv yo'q.")));
      d.entries.forEach((e) => {
        const row = el('div', 'tx');
        const left = el('span', '', e.note || t(e.cat));
        const dd = new Date(e.date + 'T00:00:00');
        left.appendChild(el('em', '', t(e.cat) + ' · ' + dd.getDate() + ' ' + MONTHS[dd.getMonth()].slice(0, 3)));
        const amt = el('b', '', (e.kind === 'income' ? '+' : e.kind === 'savings' ? '→ ' : '−') + money(Number(e.amt)));
        amt.style.color = CATS[e.kind] ? CATS[e.kind].color : 'var(--ink)';
        row.append(left, amt); list.appendChild(row);
      });
    } catch (e) { list.textContent = ''; list.appendChild(el('p', 'empty', await explain(e))); }
  }
  $('#fmRemove').addEventListener('click', () => {
    const p = famCur; if (!p) return;
    closeSheet();
    ask(t('{name} oiladan chiqarilsinmi?', { name: personName(p) }), async () => {
      try { await call('fam_remove', { member: p.id }); await famSummary(); } catch (e) { famStatus(await explain(e), true); }
    });
  });

  // 👁 button
  const eye = $('#eye');
  function setEye() {
    eye.setAttribute('aria-pressed', String(hideNum));
    eye.setAttribute('aria-label', hideNum ? t('Raqamlarni koʻrsatish') : t('Raqamlarni yashirish'));
  }
  setEye();
  $('#sHide').checked = hideNum;
  $('#sHide').addEventListener('change', () => { if ($('#sHide').checked !== hideNum) eye.click(); });
  eye.addEventListener('click', () => {
    hideNum = !hideNum;
    try { localStorage.setItem('barakat-hide', hideNum ? '1' : '0'); } catch (e) {}
    setEye();
    $('#sHide').checked = hideNum;
    render(); renderDebts(); renderRem();
    if (tg && tg.HapticFeedback) tg.HapticFeedback.selectionChanged();
  });

  // ---------- pie chart ----------
  function drawPie(parts, svg) {
    svg = svg || $('#pie');
    const total = parts.reduce((a, p) => a + p.v, 0);
    if (!total) { svg.innerHTML = '<circle cx="50" cy="50" r="24" fill="none" stroke="var(--line)" stroke-width="48"/>'; return; }
    let a = -Math.PI / 2, out = '';
    parts.filter((p) => p.v > 0).forEach((p) => {
      const f = p.v / total;
      if (f > 0.9999) { out += '<circle cx="50" cy="50" r="24" fill="none" stroke="' + p.c + '" stroke-width="48"/>'; return; }
      const b = a + f * 2 * Math.PI;
      const x1 = 50 + 24 * Math.cos(a), y1 = 50 + 24 * Math.sin(a), x2 = 50 + 24 * Math.cos(b), y2 = 50 + 24 * Math.sin(b);
      out += '<path d="M' + x1.toFixed(2) + ' ' + y1.toFixed(2) + 'A24 24 0 ' + (f > 0.5 ? 1 : 0) + ' 1 ' + x2.toFixed(2) + ' ' + y2.toFixed(2) + '" fill="none" stroke="' + p.c + '" stroke-width="48"/>';
      a = b;
    });
    svg.innerHTML = out;
  }

  // ---------- debts in the budget ----------
  // Lending takes money out, borrowing brings it in, repayments reverse that.
  // "Old" debts (from before Barakat) count only when they are repaid.
  const dayOf = (iso) => ds(new Date(iso));
  function debtFlows(a, b) {
    const f = { lentOut: 0, borrowedIn: 0, backToMe: 0, repaidByMe: 0 };
    (typeof debts === 'undefined' ? [] : debts).forEach((d) => {
      const made = dayOf(d.created_at);
      if (!d.old && made >= a && made < b) { if (d.dir === 'lent') f.lentOut += d.amt; else f.borrowedIn += d.amt; }
      if (d.paid && d.paid_at) {
        const back = dayOf(d.paid_at);
        if (back >= a && back < b) { if (d.dir === 'lent') f.backToMe += d.amt; else f.repaidByMe += d.amt; }
      }
    });
    f.in = f.borrowedIn + f.backToMe;
    f.out = f.lentOut + f.repaidByMe;
    return f;
  }

  // ---------- render ----------
  function render() {
    const ym = today().slice(0, 7);
    const month = entries.filter((e) => e.date.slice(0, 7) === ym);
    const inc = month.filter((e) => e.kind === 'income').reduce((a, e) => a + e.amt, 0);
    const spent = month.filter((e) => e.kind === 'expense').reduce((a, e) => a + e.amt, 0);
    const saved = month.filter((e) => e.kind === 'savings').reduce((a, e) => a + e.amt, 0);
    const t0 = new Date(), mStart = ds(new Date(t0.getFullYear(), t0.getMonth(), 1)), mEnd = ds(new Date(t0.getFullYear(), t0.getMonth() + 1, 1));
    const F = debtFlows(mStart, mEnd);
    const left = inc + F.in - spent - saved - F.out;

    $('#left').textContent = money(left);
    $('#sSpent').textContent = money(spent);
    $('#sSaved').textContent = money(saved);
    $('#sDebt').textContent = money(F.out);
    $('#sDebtRow').hidden = !F.out;
    $('#sLeft').textContent = money(Math.max(0, left));
    drawPie([{ v: spent, c: 'var(--expense)' }, { v: saved, c: 'var(--income)' }, { v: F.out, c: 'var(--debt)' }, { v: Math.max(0, left), c: 'var(--balance)' }]);

    const list = $('#list');
    list.textContent = '';
    entries.slice().sort((a, b) => b.date.localeCompare(a.date) || b.t - a.t).slice(0, 8).forEach((e) => {
      const row = document.createElement('div');
      row.className = 'tx';
      const left = document.createElement('span');
      left.textContent = e.note || t(e.cat);
      const meta = document.createElement('em');
      const d = new Date(e.t);
      meta.textContent = t(e.cat) + ' · ' + d.getDate() + ' ' + MONTHS[d.getMonth()].slice(0, 3);
      left.appendChild(meta);
      const amt = document.createElement('b');
      const sign = e.kind === 'income' ? '+' : e.kind === 'savings' ? '→ ' : '−';
      amt.textContent = sign + money(e.amt);
      amt.style.color = CATS[e.kind].color;
      row.append(left, amt);
      list.appendChild(row);
    });
    $('#empty').hidden = entries.length > 0;
    if (!$('#v-report').hidden) renderReport();
  }

  // ---------- Hisobot (report) ----------
  let period = 'month', anchor = new Date();
  const ds = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  function range(p, a) {
    const d = new Date(a.getFullYear(), a.getMonth(), a.getDate());
    if (p === 'week') { const s = new Date(d); s.setDate(d.getDate() - ((d.getDay() + 6) % 7)); const e = new Date(s); e.setDate(s.getDate() + 7); return [s, e]; }
    if (p === 'month') return [new Date(d.getFullYear(), d.getMonth(), 1), new Date(d.getFullYear(), d.getMonth() + 1, 1)];
    return [new Date(d.getFullYear(), 0, 1), new Date(d.getFullYear() + 1, 0, 1)];
  }
  function sums(s, e) {
    const a = ds(s), b = ds(e);
    const list = entries.filter((x) => x.date >= a && x.date < b);
    const sum = (k) => list.filter((x) => x.kind === k).reduce((t, x) => t + x.amt, 0);
    return { list, inc: sum('income'), out: sum('expense'), sav: sum('savings') };
  }
  function periodLabel(s, e) {
    if (period === 'week') { const l = new Date(e); l.setDate(e.getDate() - 1); return s.getDate() + ' ' + MONTHS[s.getMonth()].slice(0, 3) + ' – ' + l.getDate() + ' ' + MONTHS[l.getMonth()].slice(0, 3); }
    if (period === 'month') return MONTHS[s.getMonth()] + ' ' + s.getFullYear();
    return String(s.getFullYear());
  }
  // banners at the top of Hisobot about debts
  function renderAlerts(openD, owedToMe, iOwe) {
    const box = $('#rAlerts'); box.textContent = '';
    const td = today(), soon = ds(new Date(Date.now() + 3 * 864e5));
    const add = (color, title, sub, amt) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'alert'; b.style.setProperty('--c', color);
      const sp = document.createElement('span'); sp.textContent = title;
      const sm = document.createElement('small'); sm.textContent = sub; sp.appendChild(sm);
      b.appendChild(sp);
      if (amt !== undefined) { const v = document.createElement('b'); v.textContent = money(amt); b.appendChild(v); }
      b.addEventListener('click', () => { const tb = document.querySelector('.tabs [data-tab=debts]'); if (tb) tb.click(); });
      box.appendChild(b);
    };
    const who = (d) => t(d.dir === 'lent' ? '{name} sizga qaytarishi kerak' : '{name}ga qaytarishingiz kerak', { name: d.person });
    openD.filter((d) => d.due && d.due < td).sort((a, b) => a.due.localeCompare(b.due)).slice(0, 3)
      .forEach((d) => add('var(--expense)', '⚠️ ' + who(d), t('Muddati oʻtdi: {d}', { d: dayMon(d.due) }), d.amt));
    openD.filter((d) => d.due && d.due >= td && d.due <= soon).sort((a, b) => a.due.localeCompare(b.due)).slice(0, 3)
      .forEach((d) => add('var(--balance)', '⏰ ' + who(d), d.due === td ? t('Bugun') : t('Muddat: {d}', { d: dayMon(d.due) }), d.amt));
    if (openD.length) add('var(--debt)', t('🤝 Qarzlar'), t('Sizga qarzdorlar: {a} · Sizning qarzingiz: {b}', { a: money(owedToMe), b: money(iOwe) }));
  }

  function renderReport() {
    const [s, e] = range(period, anchor);
    const R = sums(s, e);
    const F = debtFlows(ds(s), ds(e));
    const bal = R.inc + F.in - R.out - R.sav - F.out;
    $('#rPeriod').textContent = periodLabel(s, e);
    $('#rLabel').textContent = t({ week: 'Hafta', month: 'Oy', year: 'Yil' }[period]);
    $('#rIn').textContent = money(R.inc);
    $('#rOut').textContent = money(R.out);
    $('#rSav').textContent = money(R.sav);
    $('#rBal').textContent = money(bal);
    $('#rBal').style.color = bal < 0 ? 'var(--expense)' : 'var(--ink)';

    // compare spending with the previous period
    const ps = new Date(s);
    if (period === 'week') ps.setDate(s.getDate() - 7); else if (period === 'month') ps.setMonth(s.getMonth() - 1); else ps.setFullYear(s.getFullYear() - 1);
    const prev = sums(ps, s).out;
    const word = { week: 'haftaga', month: 'oyga', year: 'yilga' }[period];
    let cmp;
    if (!prev) cmp = t("O'tgan davrda xarajat yozilmagan");
    else {
      const pct = Math.round((R.out - prev) / prev * 100);
      cmp = pct === 0 ? t('Oʻtgan ' + word + ' nisbatan bir xil sarflandi')
        : t('Oʻtgan ' + word + ' nisbatan {p}% ' + (pct > 0 ? 'koʻp' : 'kam') + ' sarflandi', { p: Math.abs(pct) });
    }
    $('#rCmp').textContent = cmp;

    // pie: where the income went
    const left = Math.max(0, bal), tot = R.out + R.sav + F.out + left;
    const pct = (v) => tot ? Math.round(v / tot * 100) + '% · ' : '';
    drawPie([{ v: R.out, c: 'var(--expense)' }, { v: R.sav, c: 'var(--income)' }, { v: F.out, c: 'var(--debt)' }, { v: left, c: 'var(--balance)' }], $('#rPie'));
    $('#rPSpent').textContent = pct(R.out) + money(R.out);
    $('#rPSaved').textContent = pct(R.sav) + money(R.sav);
    $('#rPDebt').textContent = pct(F.out) + money(F.out);
    $('#rPDebtRow').hidden = !F.out;
    $('#rPLeft').textContent = pct(left) + money(left);

    // debts card: what moved in this period, and the balance if all open debts were settled
    const openD = (typeof debts === 'undefined' ? [] : debts).filter((d) => !d.paid);
    const owedToMe = openD.filter((d) => d.dir === 'lent').reduce((t, d) => t + d.amt, 0);
    const iOwe = openD.filter((d) => d.dir === 'borrowed').reduce((t, d) => t + d.amt, 0);
    $('#rDebtCard').hidden = !(F.lentOut || F.borrowedIn || F.backToMe || F.repaidByMe || openD.length);
    $('#rdLent').textContent = money(F.lentOut);
    $('#rdBorrowed').textContent = money(F.borrowedIn);
    $('#rdBack').textContent = money(F.backToMe);
    $('#rdRepaid').textContent = money(F.repaidByMe);
    $('#rdNet').textContent = money(bal + owedToMe - iOwe) + ' ' + SOM;
    renderAlerts(openD, owedToMe, iOwe);

    // where the money went, by category
    const by = {};
    R.list.filter((x) => x.kind === 'expense').forEach((x) => { by[x.cat] = (by[x.cat] || 0) + x.amt; });
    const cats = Object.entries(by).sort((a, b) => b[1] - a[1]);
    const box = $('#rCats');
    box.textContent = '';
    if (!cats.length) { const p = document.createElement('p'); p.className = 'empty'; p.textContent = t("Bu davrda xarajat yo'q."); box.appendChild(p); }
    cats.forEach(([name, v]) => {
      const row = document.createElement('div'); row.className = 'cat';
      const dot = document.createElement('i'); dot.style.background = CAT_COLORS[name] || '#7a869e';
      const n = document.createElement('span'); n.textContent = t(name);
      const amt = document.createElement('b'); amt.textContent = money(v);
      const sh = document.createElement('small'); sh.textContent = t('{p}% xarajatlardan', { p: Math.round(v / R.out * 100) });
      row.append(dot, n, amt, sh); box.appendChild(row);
    });

    // facts
    const now = new Date(), end = now < e ? new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1) : e;
    const days = Math.max(1, Math.round((Math.max(+s, Math.min(+end, +e)) - s) / 864e5));
    $('#rAvg').textContent = money(R.out / days) + ' ' + SOM;
    const big = R.list.filter((x) => x.kind === 'expense').sort((a, b) => b.amt - a.amt)[0];
    $('#rBig').textContent = big ? (big.note || t(big.cat)) + ' · ' + money(big.amt) + ' ' + SOM : '—';
  }
  document.querySelectorAll('.seg button').forEach((b) => b.addEventListener('click', () => {
    period = b.dataset.p; anchor = new Date();
    document.querySelectorAll('.seg button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    renderReport();
  }));
  function shift(k) {
    if (period === 'week') anchor.setDate(anchor.getDate() + 7 * k);
    else if (period === 'month') anchor = new Date(anchor.getFullYear(), anchor.getMonth() + k, 1);
    else anchor = new Date(anchor.getFullYear() + k, 0, 1);
    renderReport();
  }
  $('#rPrev').addEventListener('click', () => shift(-1));
  $('#rNext').addEventListener('click', () => shift(1));

  // ---------- bottom menu ----------
  const SOON = {};
  document.querySelectorAll('.tabs button').forEach((b) => b.addEventListener('click', () => {
    const tab = b.dataset.tab;
    document.querySelectorAll('.tabs button').forEach((x) => { if (x === b) x.setAttribute('aria-current', 'page'); else x.removeAttribute('aria-current'); });
    $('#v-home').hidden = tab !== 'home';
    $('#v-report').hidden = tab !== 'report';
    $('#v-debts').hidden = tab !== 'debts';
    $('#v-remind').hidden = tab !== 'remind';
    $('#v-settings').hidden = tab !== 'settings';
    $('#v-soon').hidden = !SOON[tab];
    if (SOON[tab]) $('#soonTitle').textContent = SOON[tab];
    if (tab === 'report') renderReport();
    if (tab === 'debts') renderDebts();
    if (tab === 'remind') renderRem();
    if (tab === 'settings') famLoad();
    window.scrollTo(0, 0);
    if (tg && tg.HapticFeedback) tg.HapticFeedback.selectionChanged();
  }));

  // ---------- add sheet ----------
  let kind = 'expense', cat = '';
  let sheetDate = null; // a date other than today (from quick add, e.g. "kecha")
  function openSheet(k, pre) {
    kind = k;
    const C = CATS[k];
    cat = pre && C.list.includes(pre.cat) ? pre.cat : C.list[0];
    sheetDate = pre && pre.date ? pre.date : null;
    document.documentElement.style.setProperty('--accent', C.color);
    $('#shTitle').textContent = t(C.title);
    $('#shTitle').style.color = C.color;
    const chips = $('#chips');
    chips.textContent = '';
    if (C.list.length > 1) {
      C.list.forEach((c) => {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'chip'; b.textContent = t(c);
        b.setAttribute('aria-pressed', String(c === cat));
        b.onclick = () => { cat = c; chips.querySelectorAll('.chip').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); };
        chips.appendChild(b);
      });
    }
    $('#amt').value = pre && pre.amt ? group(pre.amt) : ''; $('#note').value = pre && pre.note ? pre.note : '';
    $('#dim').hidden = false; $('#sheet').hidden = false;
    setTimeout(() => $('#amt').focus(), 50);
    if (tg && tg.BackButton) tg.BackButton.show();
  }
  function closeSheet() {
    $('#dim').hidden = true;
    document.querySelectorAll('.sheet').forEach((x) => { x.hidden = true; });
    if (tg && tg.BackButton) tg.BackButton.hide();
  }

  document.querySelectorAll('.q[data-kind]').forEach((b) => b.addEventListener('click', () => openSheet(b.dataset.kind)));
  $('#dim').addEventListener('click', closeSheet);
  if (tg && tg.BackButton) tg.BackButton.onClick(closeSheet);
  $('#amt').addEventListener('input', (e) => { e.target.value = group(e.target.value); });

  $('#sheet').addEventListener('submit', async (e) => {
    e.preventDefault();
    const amt = Number($('#amt').value.replace(/\D/g, ''));
    if (!amt) { $('#amt').focus(); return; }
    const entry = { kind, cat, amt, note: $('#note').value.trim(), date: sheetDate || today(), t: Date.now() };
    closeSheet();
    if (!cloud) {
      entries.push(entry); writeLS(OLD_KEY, entries); render();
      return;
    }
    // show it at once, then confirm with the cloud
    const temp = Object.assign({ pending: true }, entry);
    entries.push(temp); render(); status(t('Saqlanmoqda…'));
    try {
      const data = await call('add', { entry });
      entries[entries.indexOf(temp)] = fromRow(data.entries[0]);
      writeLS(CACHE_KEY, entries); render();
      status(t('Bulutda saqlangan ☁️'));
      if (tg && tg.HapticFeedback) tg.HapticFeedback.notificationOccurred('success');
    } catch (err) {
      entries.splice(entries.indexOf(temp), 1); render();
      status(t('Saqlanmadi. {e}', { e: await explain(err) }), true);
      if (tg && tg.HapticFeedback) tg.HapticFeedback.notificationOccurred('error');
    }
  });


  // ---------- ✨ Tez qo'shish (quick add) ----------
  // Type "taksi 25 ming, non 8 ming" → check the preview → Saqlash. Read on the phone by js/quick.js.
  const QK = window.BarakatQuick;
  let qItems = [];
  const KIND_LABEL = { income: 'Kirim', expense: 'Chiqim', savings: "Jamg'arma" };
  function qRender() {
    const box = $('#qPrev'); box.textContent = '';
    box.hidden = !qItems.length;
    if (!qItems.length) return;
    qItems.forEach((it, i) => {
      const row = document.createElement('div'); row.className = 'qrow';
      const dot = document.createElement('i'); dot.style.background = CATS[it.kind].color;
      const left = document.createElement('span');
      left.textContent = it.note || t(it.cat);
      const meta = document.createElement('em');
      const dd = new Date(it.date + 'T00:00:00');
      meta.textContent = t(KIND_LABEL[it.kind]) + ' · ' + t(it.cat) + (it.date !== today() ? ' · ' + dd.getDate() + ' ' + MONTHS[dd.getMonth()].slice(0, 3) : '');
      left.appendChild(meta);
      const amt = document.createElement('b');
      if (it.amt) { amt.textContent = (it.kind === 'income' ? '+' : it.kind === 'savings' ? '→ ' : '−') + fmtMoney(it.amt); amt.style.color = CATS[it.kind].color; }
      else { amt.textContent = t('Summa topilmadi'); amt.className = 'miss'; }
      const ed = document.createElement('button'); ed.type = 'button'; ed.className = 'qb'; ed.textContent = '✎'; ed.setAttribute('aria-label', t('Tahrirlash'));
      ed.onclick = () => { qItems.splice(i, 1); qRender(); openSheet(it.kind, it); };
      const del = document.createElement('button'); del.type = 'button'; del.className = 'qb'; del.textContent = '×'; del.setAttribute('aria-label', t('Olib tashlash'));
      del.onclick = () => { qItems.splice(i, 1); qRender(); };
      row.append(dot, left, amt, ed, del);
      box.appendChild(row);
    });
    const ok = qItems.filter((x) => x.amt);
    const foot = document.createElement('div'); foot.className = 'qfoot';
    const save = document.createElement('button'); save.type = 'button'; save.className = 'sbtn pri';
    save.textContent = t('Saqlash') + (ok.length > 1 ? ' (' + ok.length + ')' : '');
    save.disabled = !ok.length;
    save.onclick = qSave;
    const cancel = document.createElement('button'); cancel.type = 'button'; cancel.className = 'sbtn';
    cancel.textContent = t('Bekor qilish');
    cancel.onclick = () => { qItems = []; qRender(); };
    foot.append(save, cancel);
    if (qItems.length > ok.length) foot.appendChild(Object.assign(document.createElement('small'), { textContent: t('✎ bosib summani kiriting') }));
    box.appendChild(foot);
  }
  $('#quick').addEventListener('submit', (e) => {
    e.preventDefault();
    const text = $('#qIn').value.trim();
    if (!text || !QK) return;
    qItems = QK.parse(text, today()).map((x) => Object.assign(x, { note: x.note === t(x.cat) ? '' : x.note }));
    $('#qIn').value = '';
    qRender();
    if (tg && tg.HapticFeedback) tg.HapticFeedback.selectionChanged();
  });
  async function qSave() {
    const list = qItems.filter((x) => x.amt).map((x) => ({ kind: x.kind, cat: x.cat, amt: x.amt, note: x.note, date: x.date, t: Date.now() }));
    if (!list.length) return;
    qItems = qItems.filter((x) => !x.amt); qRender();
    if (!cloud) { list.forEach((e) => entries.push(e)); writeLS(OLD_KEY, entries); render(); return; }
    const temps = list.map((e) => Object.assign({ pending: true }, e));
    temps.forEach((e) => entries.push(e)); render(); status(t('Saqlanmoqda…'));
    try {
      const data = await call('add', { entries: list });
      temps.forEach((tmp) => entries.splice(entries.indexOf(tmp), 1));
      data.entries.forEach((row) => entries.push(fromRow(row)));
      writeLS(CACHE_KEY, entries); render();
      status(t('Bulutda saqlangan ☁️'));
      if (tg && tg.HapticFeedback) tg.HapticFeedback.notificationOccurred('success');
    } catch (err) {
      temps.forEach((tmp) => entries.splice(entries.indexOf(tmp), 1)); render();
      status(t('Saqlanmadi. {e}', { e: await explain(err) }), true);
      if (tg && tg.HapticFeedback) tg.HapticFeedback.notificationOccurred('error');
    }
  }

  // ---------- Qarzlar (debts) ----------
  const DEBT_KEY = cloud ? 'barakat-debts' : 'barakat-debts-local';
  let debts = readLS(DEBT_KEY);
  const dStatus = (text, bad) => { const el = $('#dSync'); if (!el) return; el.textContent = text; el.classList.toggle('bad', !!bad); };
  const dayMon = (iso) => { const d = new Date(iso.length === 10 ? iso + 'T00:00:00' : iso); return d.getDate() + ' ' + MONTHS[d.getMonth()].slice(0, 3); };
  const saveDebts = () => writeLS(DEBT_KEY, debts);

  function debtRow(d) {
    const row = document.createElement('button');
    row.type = 'button';
    row.className = 'dt' + (d.paid ? ' done' : '');
    const left = document.createElement('span');
    left.textContent = d.person;
    const meta = document.createElement('em');
    let m = t(d.dir === 'lent' ? 'Qarz berdim' : 'Qarz oldim') + ' · ' + dayMon(d.created_at);
    if (d.paid && d.paid_at) m = t('Qaytarildi · {d}', { d: dayMon(d.paid_at) });
    else if (d.due) {
      const late = d.due < today();
      m += ' · ' + t(late ? 'Muddati oʻtdi: {d}' : 'Muddat: {d}', { d: dayMon(d.due) });
      if (late) meta.className = 'late';
    }
    if (d.note) m += ' · ' + d.note;
    meta.textContent = m;
    left.appendChild(meta);
    const amt = document.createElement('b');
    amt.textContent = money(d.amt);
    amt.style.color = d.dir === 'lent' ? 'var(--income)' : 'var(--expense)';
    row.append(left, amt);
    row.addEventListener('click', () => openAct(d));
    return row;
  }

  function renderDebts() {
    const open = debts.filter((d) => !d.paid);
    const paid = debts.filter((d) => d.paid);
    const sum = (dir) => open.filter((d) => d.dir === dir).reduce((a, d) => a + d.amt, 0);
    $('#dLent').textContent = money(sum('lent'));
    $('#dBorrowed').textContent = money(sum('borrowed'));
    $('#dCount').textContent = t('{n} ta ochiq', { n: open.length });

    // soonest due date first; debts without a date after them, newest first
    open.sort((a, b) => (a.due || '9999') .localeCompare(b.due || '9999') || b.created_at.localeCompare(a.created_at));
    ['Lent', 'Borrowed'].forEach((k) => {
      const list = open.filter((d) => d.dir === k.toLowerCase());
      const box = $('#dOpen' + k); box.textContent = '';
      list.forEach((d) => box.appendChild(debtRow(d)));
      $('#dEmpty' + k).hidden = list.length > 0;
    });

    paid.sort((a, b) => String(b.paid_at).localeCompare(String(a.paid_at)));
    const pbox = $('#dPaid'); pbox.textContent = '';
    paid.forEach((d) => pbox.appendChild(debtRow(d)));
    $('#dPaidBox').hidden = paid.length === 0;
    $('#dPaidN').textContent = '(' + paid.length + ')';
    render(); // balance and report include debts
  }

  async function syncDebts() {
    if (!cloud) return;
    dStatus(t('Yuklanmoqda…'));
    try {
      const data = await call('debts_list');
      debts = data.debts.map((d) => Object.assign(d, { amt: Number(d.amt) }));
      saveDebts(); renderDebts();
      dStatus(t('Bulutda saqlangan ☁️'));
    } catch (e) { dStatus(await explain(e), true); }
  }

  // add sheet
  let dDir = 'lent';
  function openDebtSheet(dir) {
    dDir = dir;
    const c = dir === 'lent' ? 'var(--income)' : 'var(--expense)';
    document.documentElement.style.setProperty('--accent', c);
    $('#dTitle').textContent = t(dir === 'lent' ? 'Qarz berdim' : 'Qarz oldim');
    $('#dTitle').style.color = c;
    $('#dPerson').placeholder = t(dir === 'lent' ? 'Kimga berdingiz? (ism)' : 'Kimdan oldingiz? (ism)');
    $('#dAmt').value = ''; $('#dPerson').value = ''; $('#dNote').value = ''; $('#dDue').value = ''; $('#dOld').checked = false;
    $('#dim').hidden = false; $('#dSheet').hidden = false;
    setTimeout(() => $('#dAmt').focus(), 50);
    if (tg && tg.BackButton) tg.BackButton.show();
  }
  document.querySelectorAll('[data-dir]').forEach((b) => b.addEventListener('click', () => openDebtSheet(b.dataset.dir)));
  $('#dAmt').addEventListener('input', (e) => { e.target.value = group(e.target.value); });

  $('#dSheet').addEventListener('submit', async (e) => {
    e.preventDefault();
    const amt = Number($('#dAmt').value.replace(/\D/g, ''));
    if (!amt) { $('#dAmt').focus(); return; }
    const person = $('#dPerson').value.trim();
    if (!person) { $('#dPerson').focus(); return; }
    const debt = { dir: dDir, person, amt, note: $('#dNote').value.trim(), due: $('#dDue').value || null, old: $('#dOld').checked };
    closeSheet();
    const temp = Object.assign({ id: 'tmp' + Date.now(), paid: false, paid_at: null, created_at: new Date().toISOString() }, debt);
    debts.push(temp); renderDebts();
    if (!cloud) { saveDebts(); return; }
    dStatus(t('Saqlanmoqda…'));
    try {
      const data = await call('debts_add', { debt });
      debts[debts.indexOf(temp)] = Object.assign(data.debts[0], { amt: Number(data.debts[0].amt) });
      saveDebts(); renderDebts();
      dStatus(t('Bulutda saqlangan ☁️'));
      if (tg && tg.HapticFeedback) tg.HapticFeedback.notificationOccurred('success');
    } catch (err) {
      debts.splice(debts.indexOf(temp), 1); renderDebts();
      dStatus(t('Saqlanmadi. {e}', { e: await explain(err) }), true);
      if (tg && tg.HapticFeedback) tg.HapticFeedback.notificationOccurred('error');
    }
  });

  // options for one debt: mark returned / delete
  let cur = null;
  function openAct(d) {
    cur = d;
    $('#aTitle').textContent = d.person;
    $('#aSub').textContent = t(d.dir === 'lent' ? 'Qarz berdim' : 'Qarz oldim') + ' · ' + money(d.amt) + ' ' + SOM + (d.note ? ' · ' + d.note : '');
    $('#aPaid').textContent = t(d.paid ? 'Qaytarilmagan deb belgilash' : (d.dir === 'lent' ? 'Qaytarib berdi ✓' : 'Qaytarib berdim ✓'));
    document.documentElement.style.setProperty('--accent', d.paid ? 'var(--mute)' : 'var(--income)');
    $('#dim').hidden = false; $('#dAct').hidden = false;
    if (tg && tg.BackButton) tg.BackButton.show();
  }

  $('#aPaid').addEventListener('click', async () => {
    const d = cur; if (!d) return;
    closeSheet();
    const before = { paid: d.paid, paid_at: d.paid_at };
    d.paid = !d.paid; d.paid_at = d.paid ? new Date().toISOString() : null;
    renderDebts();
    if (!cloud) { saveDebts(); return; }
    try {
      const data = await call('debts_paid', { id: d.id, paid: d.paid });
      if (data.debts && data.debts[0]) d.paid_at = data.debts[0].paid_at;
      saveDebts(); renderDebts(); dStatus(t('Bulutda saqlangan ☁️'));
      if (tg && tg.HapticFeedback) tg.HapticFeedback.notificationOccurred('success');
    } catch (err) {
      Object.assign(d, before); renderDebts();
      dStatus(t("O'zgarmadi. {e}", { e: await explain(err) }), true);
    }
  });

  function ask(text, yes) {
    if (tg && tg.showConfirm && tg.isVersionAtLeast && tg.isVersionAtLeast('6.2')) tg.showConfirm(text, (ok) => { if (ok) yes(); });
    else if (window.confirm(text)) yes();
  }

  $('#aDel').addEventListener('click', () => {
    const d = cur; if (!d) return;
    closeSheet();
    ask(d.person + ' — ' + money(d.amt) + ' ' + SOM + '.\n' + t('Bu qarzni oʻchirasizmi? Uni qaytib tiklab boʻlmaydi.'), async () => {
      const i = debts.indexOf(d);
      debts.splice(i, 1); renderDebts();
      if (!cloud) { saveDebts(); return; }
      try {
        await call('debts_delete', { id: d.id });
        saveDebts(); dStatus(t("O'chirildi"));
      } catch (err) {
        debts.splice(i, 0, d); renderDebts();
        dStatus(t("O'chirilmadi. {e}", { e: await explain(err) }), true);
      }
    });
  });

  // ---------- Eslatma (reminders) ----------
  const REM_KEY = cloud ? 'barakat-reminders' : 'barakat-reminders-local';
  let rems = readLS(REM_KEY);
  const rmStatus = (text, bad) => { const el = $('#rmSync'); if (!el) return; el.textContent = text; el.classList.toggle('bad', !!bad); };
  const saveRems = () => writeLS(REM_KEY, rems);
  const plusDays = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return ds(d); };
  const nextMonth = (iso) => {
    const [y, m, d] = iso.split('-').map(Number);
    const last = new Date(y, m + 1, 0).getDate();
    return ds(new Date(y, m, Math.min(d, last)));
  };
  const QUICK = ['Internet', 'Telefon', 'Kommunal', 'Kredit', 'Ijara', "O'qish to'lovi"];

  function remRow(r) {
    const row = document.createElement('button');
    row.type = 'button';
    row.className = 'dt' + (r.done ? ' done' : '');
    const left = document.createElement('span');
    left.textContent = r.title;
    const meta = document.createElement('em');
    const td = today(), tm = plusDays(1);
    let when = dayMon(r.due);
    if (!r.done) {
      if (r.due < td) { when = t('Muddati oʻtdi: {d}', { d: when }); meta.className = 'late'; }
      else if (r.due === td) { when = t('Bugun'); meta.className = 'late'; }
      else if (r.due === tm) { when = t('Ertaga'); meta.className = 'soon'; }
    }
    meta.textContent = when + ' · ' + t(r.repeat === 'monthly' ? 'Har oy' : 'Bir marta');
    left.appendChild(meta);
    const amt = document.createElement('b');
    amt.textContent = r.amt ? money(r.amt) : '';
    row.append(left, amt);
    row.addEventListener('click', () => openRemAct(r));
    return row;
  }

  function renderRem() {
    const open = rems.filter((r) => !r.done).sort((a, b) => a.due.localeCompare(b.due));
    const done = rems.filter((r) => r.done).sort((a, b) => b.due.localeCompare(a.due));
    $('#rmCount').textContent = t('{n} ta', { n: open.length });
    const box = $('#rmList'); box.textContent = '';
    open.forEach((r) => box.appendChild(remRow(r)));
    $('#rmEmpty').hidden = open.length > 0;
    const dbox = $('#rmDone'); dbox.textContent = '';
    done.forEach((r) => dbox.appendChild(remRow(r)));
    $('#rmDoneBox').hidden = done.length === 0;
    $('#rmDoneN').textContent = '(' + done.length + ')';
  }

  async function syncRem() {
    if (!cloud) return;
    rmStatus(t('Yuklanmoqda…'));
    try {
      const data = await call('rem_list');
      rems = data.reminders.map((r) => Object.assign(r, { amt: r.amt ? Number(r.amt) : null }));
      saveRems(); renderRem();
      rmStatus(t('Bulutda saqlangan ☁️'));
    } catch (e) { rmStatus(await explain(e), true); }
  }

  // add sheet
  let rep = 'once';
  const chipBox = $('#rmChips');
  QUICK.forEach((q) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'chip'; b.textContent = t(q);
    b.onclick = () => { $('#rmTitle').value = t(q); chipBox.querySelectorAll('.chip').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); };
    chipBox.appendChild(b);
  });
  document.querySelectorAll('[data-rep]').forEach((b) => b.addEventListener('click', () => {
    rep = b.dataset.rep;
    document.querySelectorAll('[data-rep]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  }));
  $('#rmAdd').addEventListener('click', () => {
    document.documentElement.style.setProperty('--accent', 'var(--header)');
    $('#rmTitle').value = ''; $('#rmAmt').value = ''; $('#rmDue').value = plusDays(1);
    chipBox.querySelectorAll('.chip').forEach((x) => x.setAttribute('aria-pressed', 'false'));
    rep = 'once';
    document.querySelectorAll('[data-rep]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.rep === 'once')));
    $('#dim').hidden = false; $('#rmSheet').hidden = false;
    if (tg && tg.BackButton) tg.BackButton.show();
  });
  $('#rmAmt').addEventListener('input', (e) => { e.target.value = group(e.target.value); });

  $('#rmSheet').addEventListener('submit', async (e) => {
    e.preventDefault();
    const title = $('#rmTitle').value.trim();
    if (!title) { $('#rmTitle').focus(); return; }
    const due = $('#rmDue').value;
    if (!due) { $('#rmDue').focus(); return; }
    const amt = Number($('#rmAmt').value.replace(/\D/g, '')) || null;
    const reminder = { title, amt, due, repeat: rep };
    closeSheet();
    const temp = Object.assign({ id: 'tmp' + Date.now(), done: false, created_at: new Date().toISOString() }, reminder);
    rems.push(temp); renderRem();
    if (!cloud) { saveRems(); return; }
    rmStatus(t('Saqlanmoqda…'));
    try {
      const data = await call('rem_add', { reminder });
      const r = data.reminders[0];
      rems[rems.indexOf(temp)] = Object.assign(r, { amt: r.amt ? Number(r.amt) : null });
      saveRems(); renderRem();
      rmStatus(t('Bulutda saqlangan ☁️'));
      if (tg && tg.HapticFeedback) tg.HapticFeedback.notificationOccurred('success');
    } catch (err) {
      rems.splice(rems.indexOf(temp), 1); renderRem();
      rmStatus(t('Saqlanmadi. {e}', { e: await explain(err) }), true);
    }
  });

  // options for one reminder
  let curR = null;
  function openRemAct(r) {
    curR = r;
    $('#rmATitle').textContent = r.title;
    $('#rmASub').textContent = dayMon(r.due) + ' · ' + t(r.repeat === 'monthly' ? 'Har oy' : 'Bir marta') + (r.amt ? ' · ' + money(r.amt) + ' ' + SOM : '');
    $('#rmADone').hidden = r.done;
    $('#rmADone').textContent = t(r.repeat === 'monthly' ? "To'landi ✓ (keyingi oyga o'tadi)" : "To'landi ✓");
    document.documentElement.style.setProperty('--accent', 'var(--income)');
    $('#dim').hidden = false; $('#rmAct').hidden = false;
    if (tg && tg.BackButton) tg.BackButton.show();
  }

  $('#rmADone').addEventListener('click', async () => {
    const r = curR; if (!r) return;
    closeSheet();
    const before = { due: r.due, done: r.done };
    if (r.repeat === 'monthly') r.due = nextMonth(r.due); else r.done = true;
    renderRem();
    if (!cloud) { saveRems(); return; }
    try {
      const data = await call('rem_done', { id: r.id });
      if (data.reminders && data.reminders[0]) Object.assign(r, { due: data.reminders[0].due, done: data.reminders[0].done });
      saveRems(); renderRem(); rmStatus(t('Bulutda saqlangan ☁️'));
      if (tg && tg.HapticFeedback) tg.HapticFeedback.notificationOccurred('success');
    } catch (err) {
      Object.assign(r, before); renderRem();
      rmStatus(t("O'zgarmadi. {e}", { e: await explain(err) }), true);
    }
  });

  $('#rmADel').addEventListener('click', () => {
    const r = curR; if (!r) return;
    closeSheet();
    ask(r.title + '.\n' + t('Bu eslatmani oʻchirasizmi? Uni qaytib tiklab boʻlmaydi.'), async () => {
      const i = rems.indexOf(r);
      rems.splice(i, 1); renderRem();
      if (!cloud) { saveRems(); return; }
      try {
        await call('rem_delete', { id: r.id });
        saveRems(); rmStatus(t("O'chirildi"));
      } catch (err) {
        rems.splice(i, 0, r); renderRem();
        rmStatus(t("O'chirilmadi. {e}", { e: await explain(err) }), true);
      }
    });
  });

  $('#rmTest').addEventListener('click', async () => {
    if (!cloud) { rmStatus(t("Telegram'dan oching"), true); return; }
    rmStatus(t('Yuborilmoqda…'));
    try { await call('rem_test', { lang: L.lang }); rmStatus(t("Sinov xabari yuborildi — botni tekshiring 📩")); }
    catch (err) { rmStatus(await explain(err), true); }
  });

  render();
  renderDebts();
  renderRem();
  syncFromCloud().then(syncDebts).then(syncRem);

  // tell the guard my language once, so the bot writes to me in it (09:00 messages)
  if (cloud) {
    let synced = null;
    try { synced = localStorage.getItem('barakat-lang-synced'); } catch (e) {}
    if (synced !== L.lang) {
      call('set_lang', { lang: L.lang })
        .then(() => { try { localStorage.setItem('barakat-lang-synced', L.lang); } catch (e) {} })
        .catch(() => {}); // not set up yet → messages stay in Oʻzbekcha, try again next time
    }
  }
})();

// Barakat — Telegram Mini App (Asosiy screen).
// Entries are saved in Supabase through our guard function ("dynamic-endpoint"),
// which checks with Telegram who the user is. A copy is kept on the
// device so the screen opens instantly.
(function () {
  const API = 'https://refatvqgzcenlmqiwkwt.supabase.co/functions/v1/dynamic-endpoint';
  const tg = window.Telegram && window.Telegram.WebApp;
  if (tg) { tg.ready(); tg.expand(); }

  // Full-screen button (Telegram 8.0 and newer)
  const canFull = !!(tg && tg.requestFullscreen && tg.isVersionAtLeast && tg.isVersionAtLeast('8.0'));
  function setFsIcon() {
    const b = document.getElementById('fsBtn');
    if (!b) return;
    b.setAttribute('aria-label', tg.isFullscreen ? "To'liq ekrandan chiqish" : "To'liq ekran");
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

  const $ = (s) => document.querySelector(s);
  const OLD_KEY = 'barakat-entries';   // entries saved on the phone before cloud saving
  const CACHE_KEY = 'barakat-cache';  // copy of the cloud entries, for instant start
  const MONTHS = ['Yanvar','Fevral','Mart','Aprel','May','Iyun','Iyul','Avgust','Sentabr','Oktabr','Noyabr','Dekabr'];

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
  const money = (n) => (Number(n) || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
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
      '<h2>Bu ilova shaxsiy</h2>' +
      "<p>Barakat hozircha faqat egasi uchun ishlaydi.</p>" +
      (id ? '<p class="private-id">Sizning Telegram ID: <b>' + String(Number(id)) + '</b></p>' : '') +
      '</div>';
  }

  // When something fails, find out exactly what, and say it plainly.
  async function explain(err) {
    const code = (err && err.message) || '';
    if (code === 'private') return '';
    if (code === 'not_telegram') {
      try {
        const h = await call('health');
        if (!h.token) return "Sozlash xatosi: Supabase Secrets'da TELEGRAM_BOT_TOKEN yo'q";
      } catch (e) {}
      return "Sozlash xatosi: bot tokeni mos kelmadi (Secrets'dagi tokenni tekshiring)";
    }
    if (code === 'db') {
      try {
        const h = await call('health');
        if (!h.table) return "Sozlash xatosi: 'entries' jadvali yo'q (SQL'ni ishga tushiring)";
      } catch (e) {}
      return 'Sozlash xatosi: maʼlumotlar bazasi xatosi';
    }
    if (code === 'network' || code === 'http_404' || code === 'http_401') {
      return "Sozlash xatosi: funksiyaga ulanib bo'lmadi (" + code + ')';
    }
    return 'Xato: ' + code;
  }
  const fromRow = (r) => ({ id: r.id, kind: r.kind, cat: r.cat, amt: Number(r.amt), note: r.note, date: r.date, t: Date.parse(r.created_at) });

  async function syncFromCloud() {
    if (!cloud) { status("Faqat shu qurilmada (Telegram'dan oching)"); return; }
    status('Yuklanmoqda…');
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
      status('Bulutda saqlangan ☁️');
    } catch (e) {
      status(await explain(e), true);
    }
  }

  // ---------- greeting ----------
  const name = tg && tg.initDataUnsafe && tg.initDataUnsafe.user && tg.initDataUnsafe.user.first_name;
  if (name) $('#hello').textContent = 'Assalomu alaykum, ' + name + '!';
  const now = new Date();
  $('#month').textContent = MONTHS[now.getMonth()] + ' ' + now.getFullYear();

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

  // ---------- render ----------
  function render() {
    const ym = today().slice(0, 7);
    const month = entries.filter((e) => e.date.slice(0, 7) === ym);
    const inc = month.filter((e) => e.kind === 'income').reduce((a, e) => a + e.amt, 0);
    const spent = month.filter((e) => e.kind === 'expense').reduce((a, e) => a + e.amt, 0);
    const saved = month.filter((e) => e.kind === 'savings').reduce((a, e) => a + e.amt, 0);
    const left = inc - spent - saved;

    $('#left').textContent = money(left);
    $('#sSpent').textContent = money(spent);
    $('#sSaved').textContent = money(saved);
    $('#sLeft').textContent = money(Math.max(0, left));
    drawPie([{ v: spent, c: 'var(--expense)' }, { v: saved, c: 'var(--income)' }, { v: Math.max(0, left), c: 'var(--balance)' }]);

    const list = $('#list');
    list.textContent = '';
    entries.slice().sort((a, b) => b.date.localeCompare(a.date) || b.t - a.t).slice(0, 8).forEach((e) => {
      const row = document.createElement('div');
      row.className = 'tx';
      const left = document.createElement('span');
      left.textContent = e.note || e.cat;
      const meta = document.createElement('em');
      const d = new Date(e.t);
      meta.textContent = e.cat + ' · ' + d.getDate() + ' ' + MONTHS[d.getMonth()].slice(0, 3);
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
  function renderReport() {
    const [s, e] = range(period, anchor);
    const R = sums(s, e);
    const bal = R.inc - R.out - R.sav;
    $('#rPeriod').textContent = periodLabel(s, e);
    $('#rLabel').textContent = { week: 'Hafta', month: 'Oy', year: 'Yil' }[period];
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
    if (!prev) cmp = "O'tgan davrda xarajat yozilmagan";
    else {
      const pct = Math.round((R.out - prev) / prev * 100);
      cmp = pct === 0 ? "O'tgan " + word + ' nisbatan bir xil sarflandi'
        : "O'tgan " + word + ' nisbatan ' + Math.abs(pct) + '% ' + (pct > 0 ? "ko'p" : 'kam') + ' sarflandi';
    }
    $('#rCmp').textContent = cmp;

    // pie: where the income went
    const left = Math.max(0, bal), tot = R.out + R.sav + left;
    const pct = (v) => tot ? Math.round(v / tot * 100) + '% · ' : '';
    drawPie([{ v: R.out, c: 'var(--expense)' }, { v: R.sav, c: 'var(--income)' }, { v: left, c: 'var(--balance)' }], $('#rPie'));
    $('#rPSpent').textContent = pct(R.out) + money(R.out);
    $('#rPSaved').textContent = pct(R.sav) + money(R.sav);
    $('#rPLeft').textContent = pct(left) + money(left);

    // where the money went, by category
    const by = {};
    R.list.filter((x) => x.kind === 'expense').forEach((x) => { by[x.cat] = (by[x.cat] || 0) + x.amt; });
    const cats = Object.entries(by).sort((a, b) => b[1] - a[1]);
    const box = $('#rCats');
    box.textContent = '';
    if (!cats.length) { const p = document.createElement('p'); p.className = 'empty'; p.textContent = "Bu davrda xarajat yo'q."; box.appendChild(p); }
    cats.forEach(([name, v]) => {
      const row = document.createElement('div'); row.className = 'cat';
      const dot = document.createElement('i'); dot.style.background = CAT_COLORS[name] || '#7a869e';
      const n = document.createElement('span'); n.textContent = name;
      const amt = document.createElement('b'); amt.textContent = money(v);
      const sh = document.createElement('small'); sh.textContent = Math.round(v / R.out * 100) + '% xarajatlardan';
      row.append(dot, n, amt, sh); box.appendChild(row);
    });

    // facts
    const now = new Date(), end = now < e ? new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1) : e;
    const days = Math.max(1, Math.round((Math.max(+s, Math.min(+end, +e)) - s) / 864e5));
    $('#rAvg').textContent = money(R.out / days) + " so'm";
    const big = R.list.filter((x) => x.kind === 'expense').sort((a, b) => b.amt - a.amt)[0];
    $('#rBig').textContent = big ? (big.note || big.cat) + ' · ' + money(big.amt) + " so'm" : '—';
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
  const SOON = { debts: 'Qarzlar', remind: 'Eslatmalar' };
  document.querySelectorAll('.tabs button').forEach((b) => b.addEventListener('click', () => {
    const tab = b.dataset.tab;
    document.querySelectorAll('.tabs button').forEach((x) => { if (x === b) x.setAttribute('aria-current', 'page'); else x.removeAttribute('aria-current'); });
    $('#v-home').hidden = tab !== 'home';
    $('#v-report').hidden = tab !== 'report';
    $('#v-soon').hidden = !SOON[tab];
    if (SOON[tab]) $('#soonTitle').textContent = SOON[tab];
    if (tab === 'report') renderReport();
    window.scrollTo(0, 0);
    if (tg && tg.HapticFeedback) tg.HapticFeedback.selectionChanged();
  }));

  // ---------- add sheet ----------
  let kind = 'expense', cat = '';
  function openSheet(k) {
    kind = k;
    const C = CATS[k];
    cat = C.list[0];
    document.documentElement.style.setProperty('--accent', C.color);
    $('#shTitle').textContent = C.title;
    $('#shTitle').style.color = C.color;
    const chips = $('#chips');
    chips.textContent = '';
    if (C.list.length > 1) {
      C.list.forEach((c) => {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'chip'; b.textContent = c;
        b.setAttribute('aria-pressed', String(c === cat));
        b.onclick = () => { cat = c; chips.querySelectorAll('.chip').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); };
        chips.appendChild(b);
      });
    }
    $('#amt').value = ''; $('#note').value = '';
    $('#dim').hidden = false; $('#sheet').hidden = false;
    setTimeout(() => $('#amt').focus(), 50);
    if (tg && tg.BackButton) tg.BackButton.show();
  }
  function closeSheet() {
    $('#dim').hidden = true; $('#sheet').hidden = true;
    if (tg && tg.BackButton) tg.BackButton.hide();
  }

  document.querySelectorAll('.q').forEach((b) => b.addEventListener('click', () => openSheet(b.dataset.kind)));
  $('#dim').addEventListener('click', closeSheet);
  if (tg && tg.BackButton) tg.BackButton.onClick(closeSheet);
  $('#amt').addEventListener('input', (e) => { e.target.value = group(e.target.value); });

  $('#sheet').addEventListener('submit', async (e) => {
    e.preventDefault();
    const amt = Number($('#amt').value.replace(/\D/g, ''));
    if (!amt) { $('#amt').focus(); return; }
    const entry = { kind, cat, amt, note: $('#note').value.trim(), date: today(), t: Date.now() };
    closeSheet();
    if (!cloud) {
      entries.push(entry); writeLS(OLD_KEY, entries); render();
      return;
    }
    // show it at once, then confirm with the cloud
    const temp = Object.assign({ pending: true }, entry);
    entries.push(temp); render(); status('Saqlanmoqda…');
    try {
      const data = await call('add', { entry });
      entries[entries.indexOf(temp)] = fromRow(data.entries[0]);
      writeLS(CACHE_KEY, entries); render();
      status('Bulutda saqlangan ☁️');
      if (tg && tg.HapticFeedback) tg.HapticFeedback.notificationOccurred('success');
    } catch (err) {
      entries.splice(entries.indexOf(temp), 1); render();
      status('Saqlanmadi. ' + await explain(err), true);
      if (tg && tg.HapticFeedback) tg.HapticFeedback.notificationOccurred('error');
    }
  });

  render();
  syncFromCloud();
})();

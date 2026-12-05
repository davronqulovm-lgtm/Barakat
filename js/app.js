// Barakat — Telegram Mini App, first version (Asosiy screen).
// Data is kept on this phone for now (localStorage).
// Next step: save it in Supabase so it is safe and works on every device.
(function () {
  const tg = window.Telegram && window.Telegram.WebApp;
  if (tg) { tg.ready(); tg.expand(); }

  const $ = (s) => document.querySelector(s);
  const KEY = 'barakat-entries';
  const MONTHS = ['Yanvar','Fevral','Mart','Aprel','May','Iyun','Iyul','Avgust','Sentabr','Oktabr','Noyabr','Dekabr'];

  // Categories for each button
  const CATS = {
    income:  { title: "Kirim qo'shish",     color: 'var(--income)',  list: ['Oylik maosh', 'Biznes', 'Qaytarilgan qarz', "Olingan sovg'a", 'Boshqa kirim'] },
    expense: { title: "Chiqim qo'shish",    color: 'var(--expense)', list: ['Oziq-ovqat', 'Uy va kommunal', 'Transport', 'Telefon va internet', "Sog'liq", "Ta'lim", 'Kiyim', "Oila, sovg'a va to'y", 'Kafe', 'Boshqa'] },
    savings: { title: "Jamg'armaga qo'shish", color: 'var(--savings)', list: ["Jamg'arma"] },
  };

  // ---------- helpers ----------
  const money = (n) => (Number(n) || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const group = (v) => { const d = String(v).replace(/\D/g, ''); return d ? Number(d).toLocaleString('en-US') : ''; };
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; } }
  function save(list) { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (e) {} }
  let entries = load();

  // ---------- greeting ----------
  const name = tg && tg.initDataUnsafe && tg.initDataUnsafe.user && tg.initDataUnsafe.user.first_name;
  if (name) $('#hello').textContent = 'Assalomu alaykum, ' + name + '!';
  const now = new Date();
  $('#month').textContent = MONTHS[now.getMonth()] + ' ' + now.getFullYear();

  // ---------- pie chart ----------
  function drawPie(parts) {
    const svg = $('#pie');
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
    drawPie([{ v: spent, c: 'var(--expense)' }, { v: saved, c: 'var(--savings)' }, { v: Math.max(0, left), c: 'var(--balance)' }]);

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
  }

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

  $('#sheet').addEventListener('submit', (e) => {
    e.preventDefault();
    const amt = Number($('#amt').value.replace(/\D/g, ''));
    if (!amt) { $('#amt').focus(); return; }
    entries.push({ kind, cat, amt, note: $('#note').value.trim(), date: today(), t: Date.now() });
    save(entries);
    closeSheet();
    render();
    if (tg && tg.HapticFeedback) tg.HapticFeedback.notificationOccurred('success');
  });

  render();
})();

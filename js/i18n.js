// Barakat — languages.
//   uz  = Oʻzbekcha (Latin)  — the texts as written in the app
//   cyr = Ўзбекча (Cyrillic) — made automatically from the Latin text, letter by letter
//   ru  = Русский, en = English — from the dictionary below
// t('Uzbek text', {vars}) returns the text in the chosen language.
window.I18N = (function () {
  const LANGS = { uz: 'Oʻzbekcha', cyr: 'Ўзбекча', ru: 'Русский', en: 'English' };
  let lang = 'uz';
  try { lang = localStorage.getItem('barakat-lang') || 'uz'; } catch (e) {}
  if (!LANGS[lang]) lang = 'uz';

  // ---------- Uzbek Latin → Cyrillic ----------
  const AP = /[ʻ'‘’`]/;                 // oʻ, gʻ marks
  const MAP = { a:'а',b:'б',c:'с',d:'д',e:'е',f:'ф',g:'г',h:'ҳ',i:'и',j:'ж',k:'к',l:'л',m:'м',n:'н',o:'о',p:'п',q:'қ',r:'р',s:'с',t:'т',u:'у',v:'в',w:'в',x:'х',y:'й',z:'з' };
  const VOW = /[aeiouаеиоуўэяюё]/i;
  const KEEP = /^(Telegram|Supabase|Secrets|Deploy|SQL|ID|TELEGRAM_BOT_TOKEN|ALLOWED_USERS|CRON_SECRET|UZS)$/;
  const FIX = { Konstitutsiya: 'Конституция' };
  function cyrWord(w) {
    if (FIX[w]) return FIX[w];
    if (KEEP.test(w) || /_/.test(w) || /^[A-Z0-9]{2,}$/.test(w)) return w;
    const tech = w.match(/^(Telegram|Supabase|Secrets|SQL|Barakat)(['ʼ’])(.+)$/);
    if (tech) return tech[1] === 'Barakat' ? 'Баракат' + cyrWord(tech[3]) : tech[1] + tech[2] + cyrWord(tech[3]);
    let out = '';
    for (let i = 0; i < w.length; i++) {
      const ch = w[i], lo = ch.toLowerCase(), up = ch !== lo;
      const nx = (w[i + 1] || '').toLowerCase(), nx2 = w[i + 2] || '';
      const cap = (s) => (up ? s[0].toUpperCase() + s.slice(1) : s);
      if ((lo === 'o' || lo === 'g') && AP.test(w[i + 1] || '')) { out += cap(lo === 'o' ? 'ў' : 'ғ'); i++; continue; }
      if (lo === 's' && nx === 'h') { out += cap('ш'); i++; continue; }
      if (lo === 'c' && nx === 'h') { out += cap('ч'); i++; continue; }
      if (lo === 'y' && 'oaue'.includes(nx) && nx && !(nx === 'o' && AP.test(nx2))) {
        out += cap({ o: 'ё', a: 'я', u: 'ю', e: 'е' }[nx]); i++; continue;
      }
      if (lo === 'e') { const prev = w[i - 1]; out += cap(!prev || !/[a-zʻ'‘’ʼ]/i.test(prev) ? 'э' : 'е'); continue; }
      if (AP.test(ch) || ch === 'ʼ') { const prev = w[i - 1] || ''; if (VOW.test(prev)) out += 'ъ'; continue; }
      if (MAP[lo]) { out += cap(MAP[lo]); continue; }
      out += ch;
    }
    return out;
  }
  // converts text, leaving HTML tags and {placeholders} untouched
  function cyr(s) {
    return String(s).split(/(<[^>]*>|\{[a-z]+\}|@\w+)/).map((part) =>
      /^(<|\{|@)/.test(part) ? part : part.replace(/[A-Za-zʻ'‘’ʼ`]+/g, (w) => cyrWord(w))).join('');
  }

  // ---------- dictionary: Uzbek → [Русский, English] ----------
  const D = {
    // general
    "so'm": ['сум', 'UZS'],
    "To'liq ekran": ['Полный экран', 'Full screen'],
    "To'liq ekrandan chiqish": ['Выйти из полноэкранного режима', 'Exit full screen'],
    'Assalomu alaykum!': ['Здравствуйте!', 'Hello!'],
    'Sarflash uchun qoldi': ['Осталось на расходы', 'Left to spend'],
    'Raqamlarni yashirish': ['Скрыть суммы', 'Hide amounts'],
    'Raqamlarni koʻrsatish': ['Показать суммы', 'Show amounts'],
    'Kirim': ['Доход', 'Income'],
    'Chiqim': ['Расход', 'Expense'],
    "Jamg'arma": ['Накопления', 'Savings'],
    'Kirim qayerga ketdi': ['Куда ушёл доход', 'Where the income went'],
    'Sarflandi': ['Потрачено', 'Spent'],
    "Jamg'arildi": ['Отложено', 'Saved'],
    'Qarzlarga': ['На долги', 'To debts'],
    'Qoldiq': ['Остаток', 'Left'],
    "So'nggi yozuvlar": ['Последние записи', 'Recent entries'],
    "Hozircha yozuv yo'q. Yuqoridagi tugmalardan birini bosing.": ['Пока записей нет. Нажмите одну из кнопок выше.', 'No entries yet. Tap one of the buttons above.'],
    'Hisobot': ['Отчёт', 'Report'],
    'Kirim va xarajatlar tahlili': ['Анализ доходов и расходов', 'Income and spending analysis'],
    'Davr': ['Период', 'Period'],
    'Hafta': ['Неделя', 'Week'],
    'Oy': ['Месяц', 'Month'],
    'Yil': ['Год', 'Year'],
    'Oldingi': ['Назад', 'Previous'],
    'Keyingi': ['Вперёд', 'Next'],
    'Qarzlar harakati': ['Движение долгов', 'Debt activity'],
    'Qarz berdim': ['Дал в долг', 'I lent'],
    'Qarz oldim': ['Взял в долг', 'I borrowed'],
    'Menga qaytarildi': ['Мне вернули', 'Paid back to me'],
    'Men qaytardim': ['Я вернул', 'I paid back'],
    'Hamma qarzlar yopilsa, qoldiq:': ['Если закрыть все долги, останется:', 'If all debts were settled, left:'],
    'Pul qayerga ketdi': ['Куда ушли деньги', 'Where the money went'],
    "Kuniga o'rtacha:": ['В среднем в день:', 'Daily average:'],
    'Eng katta xarajat:': ['Самый большой расход:', 'Biggest expense:'],
    'Qarzlar': ['Долги', 'Debts'],
    'Menga qaytarishlari kerak': ['Мне должны вернуть', 'Owed to me'],
    'Men qaytarishim kerak': ['Я должен вернуть', 'I owe'],
    'Menga qarzdorlar': ['Мои должники', 'People who owe me'],
    'Mening qarzlarim': ['Мои долги', 'My debts'],
    'Hech kim sizga qarzdor emas.': ['Вам никто не должен.', 'Nobody owes you.'],
    "Sizda qarz yo'q. 👍": ['У вас нет долгов. 👍', 'You have no debts. 👍'],
    'Qaytarilganlar': ['Возвращённые', 'Settled'],
    'Eslatmalar': ['Напоминания', 'Reminders'],
    'Eslatma': ['Напоминания', 'Reminders'],
    "Eslatma qo'shish": ['Добавить напоминание', 'Add reminder'],
    "Kelayotgan to'lovlar": ['Предстоящие платежи', 'Upcoming payments'],
    "Hozircha eslatma yo'q. Masalan: internet, kommunal, kredit to'lovi.": ['Напоминаний пока нет. Например: интернет, коммуналка, кредит.', 'No reminders yet. For example: internet, utilities, a loan payment.'],
    "🤖 Bot har kuni soat <b>09:00</b> da Telegram'ga xabar yuboradi: to'lovdan <b>1 kun oldin</b> va <b>o'sha kuni</b>. Qarzlarni qaytarish muddatini ham eslatadi.":
      ['🤖 Каждый день в <b>09:00</b> бот пишет вам в Telegram: <b>за 1 день</b> до платежа и <b>в сам день</b>. Также напоминает о сроках возврата долгов.',
       '🤖 Every day at <b>09:00</b> the bot messages you in Telegram: <b>1 day before</b> a payment and <b>on the day</b>. It also reminds you about debt due dates.'],
    'Sinov xabarini yuborish': ['Отправить тестовое сообщение', 'Send a test message'],
    'Bajarilganlar': ['Выполненные', 'Done'],
    "Bu bo'lim tez orada qo'shiladi. 🌱": ['Этот раздел скоро появится. 🌱', 'This section is coming soon. 🌱'],
    "Bo'limlar": ['Разделы', 'Sections'],
    'Asosiy': ['Главная', 'Home'],
    'Sozlamalar': ['Настройки', 'Settings'],
    "Kirim qo'shish": ['Добавить доход', 'Add income'],
    "Chiqim qo'shish": ['Добавить расход', 'Add expense'],
    "Jamg'armaga qo'shish": ['Отложить в накопления', 'Add to savings'],
    'Summa': ['Сумма', 'Amount'],
    'Summa (ixtiyoriy)': ['Сумма (необязательно)', 'Amount (optional)'],
    'Izoh (ixtiyoriy)': ['Комментарий (необязательно)', 'Note (optional)'],
    'Saqlash': ['Сохранить', 'Save'],
    'Kimga? (ism)': ['Кому? (имя)', 'To whom? (name)'],
    'Kimga berdingiz? (ism)': ['Кому дали? (имя)', 'Who did you lend to? (name)'],
    'Kimdan oldingiz? (ism)': ['У кого взяли? (имя)', 'Who did you borrow from? (name)'],
    "Eski qarz — Barakat'dan oldin boʻlgan": ['Старый долг — был до Barakat', 'Old debt — from before Barakat'],
    'Balansga taʼsir qilmaydi, faqat qaytarilganda hisoblanadi': ['Не меняет баланс, учитывается только при возврате', "Doesn't change the balance; counted only when repaid"],
    'Qaytarish muddati': ['Срок возврата', 'Due date'],
    '(ixtiyoriy)': ['(необязательно)', '(optional)'],
    "O'chirish": ['Удалить', 'Delete'],
    'Nima uchun? (masalan: Internet)': ['За что? (например: Интернет)', 'What for? (e.g. Internet)'],
    'Qachon?': ['Когда?', 'When?'],
    'Takrorlash': ['Повтор', 'Repeat'],
    'Bir marta': ['Один раз', 'Once'],
    'Har oy': ['Каждый месяц', 'Monthly'],

    // categories
    'Oylik maosh': ['Зарплата', 'Salary'],
    'Biznes': ['Бизнес', 'Business'],
    'Qaytarilgan qarz': ['Возврат долга', 'Debt repaid'],
    "Olingan sovg'a": ['Полученный подарок', 'Gift received'],
    'Boshqa kirim': ['Другой доход', 'Other income'],
    'Oziq-ovqat': ['Продукты', 'Groceries'],
    'Uy va kommunal': ['Дом и коммуналка', 'Home & utilities'],
    'Transport': ['Транспорт', 'Transport'],
    'Telefon va internet': ['Телефон и интернет', 'Phone & internet'],
    "Sog'liq": ['Здоровье', 'Health'],
    "Ta'lim": ['Образование', 'Education'],
    'Kiyim': ['Одежда', 'Clothes'],
    "Oila, sovg'a va to'y": ['Семья, подарки и свадьбы', 'Family, gifts & weddings'],
    'Kafe': ['Кафе', 'Café'],
    'Boshqa': ['Другое', 'Other'],
    // reminder quick picks
    'Internet': ['Интернет', 'Internet'],
    'Telefon': ['Телефон', 'Phone'],
    'Kommunal': ['Коммуналка', 'Utilities'],
    'Kredit': ['Кредит', 'Loan'],
    'Ijara': ['Аренда', 'Rent'],
    "O'qish to'lovi": ['Оплата учёбы', 'Tuition'],

    // status and errors
    "Faqat shu qurilmada (Telegram'dan oching)": ['Только на этом устройстве (откройте в Telegram)', 'Only on this device (open in Telegram)'],
    'Yuklanmoqda…': ['Загрузка…', 'Loading…'],
    'Bulutda saqlangan ☁️': ['Сохранено в облаке ☁️', 'Saved in the cloud ☁️'],
    'Saqlanmoqda…': ['Сохранение…', 'Saving…'],
    'Saqlanmadi. {e}': ['Не сохранено. {e}', 'Not saved. {e}'],
    "O'zgarmadi. {e}": ['Не изменено. {e}', 'Not changed. {e}'],
    "O'chirildi": ['Удалено', 'Deleted'],
    "O'chirilmadi. {e}": ['Не удалено. {e}', 'Not deleted. {e}'],
    'Yuborilmoqda…': ['Отправка…', 'Sending…'],
    'Sinov xabari yuborildi — botni tekshiring 📩': ['Тестовое сообщение отправлено — проверьте бота 📩', 'Test message sent — check the bot 📩'],
    "Telegram'dan oching": ['Откройте в Telegram', 'Open in Telegram'],
    "Sozlash xatosi: Supabase Secrets'da TELEGRAM_BOT_TOKEN yo'q": ['Ошибка настройки: в Supabase Secrets нет TELEGRAM_BOT_TOKEN', 'Setup error: TELEGRAM_BOT_TOKEN is missing in Supabase Secrets'],
    "Sozlash xatosi: bot tokeni mos kelmadi (Secrets'dagi tokenni tekshiring)": ['Ошибка настройки: токен бота не подходит (проверьте токен в Secrets)', "Setup error: the bot token doesn't match (check it in Secrets)"],
    "Sozlash xatosi: 'entries' jadvali yo'q (SQL'ni ishga tushiring)": ["Ошибка настройки: нет таблицы 'entries' (запустите SQL)", "Setup error: the 'entries' table is missing (run the SQL)"],
    'Sozlash xatosi: maʼlumotlar bazasi xatosi': ['Ошибка настройки: ошибка базы данных', 'Setup error: database error'],
    "Sozlash xatosi: 'debts' jadvali yo'q (02 SQL'ni ishga tushiring)": ["Ошибка настройки: нет таблицы 'debts' (запустите SQL 02)", "Setup error: the 'debts' table is missing (run SQL 02)"],
    'Sozlash xatosi: qarzlar bazasi xatosi': ['Ошибка настройки: ошибка таблицы долгов', 'Setup error: debts table error'],
    "Sozlash xatosi: 'reminders' jadvali yo'q (03 SQL'ni ishga tushiring)": ["Ошибка настройки: нет таблицы 'reminders' (запустите SQL 03)", "Setup error: the 'reminders' table is missing (run SQL 03)"],
    'Sozlash xatosi: eslatmalar bazasi xatosi': ['Ошибка настройки: ошибка таблицы напоминаний', 'Setup error: reminders table error'],
    'Bot xabar yubora olmadi (botda /start bosilganmi?)': ['Бот не смог отправить сообщение (вы нажали /start в боте?)', "The bot couldn't send a message (did you press /start in the bot?)"],
    'Sozlash xatosi: funksiya eski (yangi kodni Deploy qiling)': ['Ошибка настройки: функция устарела (сделайте Deploy нового кода)', 'Setup error: the function is outdated (Deploy the new code)'],
    "Sozlash xatosi: funksiyaga ulanib bo'lmadi ({c})": ['Ошибка настройки: не удалось подключиться к функции ({c})', "Setup error: couldn't reach the function ({c})"],
    'Xato: {c}': ['Ошибка: {c}', 'Error: {c}'],
    'Bu ilova shaxsiy': ['Это личное приложение', 'This app is private'],
    'Barakat hozircha faqat egasi uchun ishlaydi.': ['Barakat пока работает только для владельца.', 'For now, Barakat works only for its owner.'],
    'Sizning Telegram ID:': ['Ваш Telegram ID:', 'Your Telegram ID:'],

    // greetings
    '☀️ Xayrli tong{n}!': ['☀️ Доброе утро{n}!', '☀️ Good morning{n}!'],
    '🌤️ Kuningiz xayrli oʻtsin{n}!': ['🌤️ Хорошего дня{n}!', '🌤️ Have a good day{n}!'],
    '🌆 Xayrli kech{n}!': ['🌆 Добрый вечер{n}!', '🌆 Good evening{n}!'],
    '🌙 Xayrli tun{n}, dam oling': ['🌙 Доброй ночи{n}, отдыхайте', '🌙 Good night{n}, get some rest'],

    // line of the day
    'Ahil oila — barakali uy.': ['Дружная семья — благословенный дом.', 'A united family is a blessed home.'],
    'Ota rozi — Xudo rozi.': ['Доволен отец — доволен и Бог.', 'When your father is pleased, God is pleased.'],
    'Mehnatning tagi — rohat.': ['За трудом приходит отдых.', 'Hard work ends in comfort.'],
    'Tomchi-tomchi koʻl boʻlur.': ['Капля за каплей — и будет озеро.', 'Drop by drop, a lake is made.'],
    'Yaxshi niyat — yarim davlat.': ['Добрые намерения — половина богатства.', 'A good intention is half of wealth.'],
    'Sabr tagi — sariq oltin.': ['Терпение вознаграждается золотом.', 'Patience ends in gold.'],
    'Halol mehnat bilan topilgan pulning barakasi boʻladi.': ['Деньги, заработанные честным трудом, приносят благодать.', 'Money earned by honest work carries blessing.'],
    'Bugungi kichik tejash — farzandlaringizning ertangi quvonchi.': ['Маленькая экономия сегодня — радость ваших детей завтра.', "Today's small saving is your children's joy tomorrow."],
    'Oilangiz bilan oʻtgan har bir kun — eng katta boylik.': ['Каждый день с семьёй — самое большое богатство.', 'Every day with your family is the greatest wealth.'],
    'Kelajak bugun qoʻygan qadamingizdan boshlanadi.': ['Будущее начинается с шага, сделанного сегодня.', 'The future starts with the step you take today.'],
    'Har bir jamgʻarilgan soʻm — orzungiz sari bir qadam.': ['Каждый отложенный сум — шаг к вашей мечте.', 'Every sum you save is a step toward your dream.'],
    'Bugun ekkan niholingiz ertaga soya beradi.': ['Саженец, посаженный сегодня, завтра даст тень.', 'The sapling you plant today gives shade tomorrow.'],
    'Shukr qilingan uyga baraka keladi.': ['В дом, где благодарят, приходит благодать.', 'Blessing comes to a grateful home.'],
    'Farzandlarga eng yaxshi meros — yaxshi tarbiya va bilim.': ['Лучшее наследство детям — хорошее воспитание и знания.', 'The best inheritance for children is a good upbringing and knowledge.'],
    'Rejali oila — xotirjam oila.': ['Семья с планом — спокойная семья.', 'A family with a plan is a family at peace.'],
    'Mehnat qilgan qoʻl hech qachon boʻsh qolmaydi.': ['Трудолюбивые руки никогда не остаются пустыми.', 'Hard-working hands are never empty.'],
    'Ota-onangizni xursand qilish — eng yaxshi sarmoya.': ['Радовать родителей — лучшая инвестиция.', 'Making your parents happy is the best investment.'],
    'Kichik orzular — katta kelajakning boshlanishi.': ['Маленькие мечты — начало большого будущего.', 'Small dreams are the start of a big future.'],
    'Pul qaytib keladi, oila bilan oʻtgan vaqt esa qaytmaydi.': ['Деньги вернутся, а время с семьёй — нет.', 'Money comes back; time with family does not.'],
    'Bugun qilgan mehnatingiz — ertangi xotirjamligingiz.': ['Сегодняшний труд — завтрашнее спокойствие.', "Today's work is tomorrow's peace of mind."],

    // holidays
    '🎄 Yangi yilga {n} kun qoldi!': ['🎄 До Нового года {n} дн.!', '🎄 {n} days until New Year!'],
    '🎄 Bugun Yangi yil kechasi!': ['🎄 Сегодня новогодняя ночь!', "🎄 It's New Year's Eve!"],
    '🎉 Yangi yilingiz muborak!': ['🎉 С Новым годом!', '🎉 Happy New Year!'],
    '🌷 Navroʻzga {n} kun qoldi!': ['🌷 До Навруза {n} дн.!', "🌷 {n} days until Navro'z!"],
    '🇺🇿 Vatan himoyachilari kuni muborak!': ['🇺🇿 С Днём защитников Родины!', '🇺🇿 Happy Defenders of the Motherland Day!'],
    '💐 8-Mart bayrami muborak!': ['💐 С 8 Марта!', "💐 Happy International Women's Day!"],
    '🌷 Navroʻz muborak!': ['🌷 С Наврузом!', "🌷 Happy Navro'z!"],
    '🕊️ Xotira va qadrlash kuni': ['🕊️ День памяти и почестей', '🕊️ Day of Remembrance and Honour'],
    '🇺🇿 Mustaqillik kuni muborak!': ['🇺🇿 С Днём независимости!', '🇺🇿 Happy Independence Day!'],
    '💐 Ustozlar va murabbiylar kuni muborak!': ['💐 С Днём учителей и наставников!', "💐 Happy Teachers' and Mentors' Day!"],
    '📜 Konstitutsiya kuni muborak!': ['📜 С Днём Конституции!', '📜 Happy Constitution Day!'],
    '🌙 Ramazon hayiti muborak!': ['🌙 С праздником Рамазан хайит!', '🌙 Happy Eid al-Fitr!'],
    '🐑 Qurbon hayiti muborak!': ['🐑 С праздником Курбан хайит!', '🐑 Happy Eid al-Adha!'],

    // report
    "O'tgan davrda xarajat yozilmagan": ['В прошлом периоде расходов не было', 'No spending recorded in the previous period'],
    'Oʻtgan haftaga nisbatan bir xil sarflandi': ['Потрачено столько же, сколько на прошлой неделе', 'Same spending as last week'],
    'Oʻtgan oyga nisbatan bir xil sarflandi': ['Потрачено столько же, сколько в прошлом месяце', 'Same spending as last month'],
    'Oʻtgan yilga nisbatan bir xil sarflandi': ['Потрачено столько же, сколько в прошлом году', 'Same spending as last year'],
    'Oʻtgan haftaga nisbatan {p}% koʻp sarflandi': ['Потрачено на {p}% больше, чем на прошлой неделе', '{p}% more spending than last week'],
    'Oʻtgan oyga nisbatan {p}% koʻp sarflandi': ['Потрачено на {p}% больше, чем в прошлом месяце', '{p}% more spending than last month'],
    'Oʻtgan yilga nisbatan {p}% koʻp sarflandi': ['Потрачено на {p}% больше, чем в прошлом году', '{p}% more spending than last year'],
    'Oʻtgan haftaga nisbatan {p}% kam sarflandi': ['Потрачено на {p}% меньше, чем на прошлой неделе', '{p}% less spending than last week'],
    'Oʻtgan oyga nisbatan {p}% kam sarflandi': ['Потрачено на {p}% меньше, чем в прошлом месяце', '{p}% less spending than last month'],
    'Oʻtgan yilga nisbatan {p}% kam sarflandi': ['Потрачено на {p}% меньше, чем в прошлом году', '{p}% less spending than last year'],
    "Bu davrda xarajat yo'q.": ['В этом периоде расходов нет.', 'No spending in this period.'],
    '{p}% xarajatlardan': ['{p}% от расходов', '{p}% of spending'],
    '{name} sizga qaytarishi kerak': ['{name} должен вернуть вам', '{name} owes you'],
    '{name}ga qaytarishingiz kerak': ['Вы должны вернуть: {name}', 'You owe {name}'],
    'Muddati oʻtdi: {d}': ['Просрочено: {d}', 'Overdue: {d}'],
    'Muddat: {d}': ['Срок: {d}', 'Due: {d}'],
    'Bugun': ['Сегодня', 'Today'],
    'Ertaga': ['Завтра', 'Tomorrow'],
    '🤝 Qarzlar': ['🤝 Долги', '🤝 Debts'],
    'Sizga qarzdorlar: {a} · Sizning qarzingiz: {b}': ['Вам должны: {a} · Вы должны: {b}', 'Owed to you: {a} · You owe: {b}'],

    // debts and reminders
    '{n} ta ochiq': ['{n} открыто', '{n} open'],
    '{n} ta': ['{n}', '{n}'],
    'Qaytarildi · {d}': ['Возвращено · {d}', 'Settled · {d}'],
    'Qaytarib berdi ✓': ['Вернул(а) ✓', 'Paid back ✓'],
    'Qaytarib berdim ✓': ['Я вернул(а) ✓', 'I paid it back ✓'],
    'Qaytarilmagan deb belgilash': ['Отметить как невозвращённый', 'Mark as not paid back'],
    "Bu qarzni oʻchirasizmi? Uni qaytib tiklab boʻlmaydi.": ['Удалить этот долг? Восстановить его будет нельзя.', "Delete this debt? It can't be restored."],
    "Bu eslatmani oʻchirasizmi? Uni qaytib tiklab boʻlmaydi.": ['Удалить это напоминание? Восстановить его будет нельзя.', "Delete this reminder? It can't be restored."],
    "To'landi ✓ (keyingi oyga o'tadi)": ['Оплачено ✓ (перейдёт на следующий месяц)', 'Paid ✓ (moves to next month)'],
    "To'landi ✓": ['Оплачено ✓', 'Paid ✓'],

    // settings
    'Profil': ['Профиль', 'Profile'],
    'Til': ['Язык', 'Language'],
    'Koʻrinish': ['Внешний вид', 'Display'],
    'Ilova ochilganda summalar yashirin boʻladi': ['При открытии суммы будут скрыты', 'Amounts stay hidden when the app opens'],
    'Oila byudjeti': ['Семейный бюджет', 'Family budget'],
    'Tez orada: oila aʼzolarini qoʻshib, ularning daromad va xarajatlarini bir joyda koʻrasiz. 👨‍👩‍👧': ['Скоро: добавьте членов семьи и смотрите их доходы и расходы в одном месте. 👨‍👩‍👧', "Coming soon: add family members and see their income and spending in one place. 👨‍👩‍👧"],
    'Ilova haqida': ['О приложении', 'About'],
    'Pulingizga barakat.': ['Пусть ваши деньги приносят благодать.', 'May your money be blessed.'],
    'Versiya': ['Версия', 'Version'],
    'Bot xabarlari hozircha oʻzbek tilida keladi.': ['Сообщения бота пока приходят на узбекском.', 'Bot messages come in Uzbek for now.'],

    // family
    'Oilangiz bormi?': ['Есть семейный код?', 'Have a family code?'],
    'Oila boshligʻidan olingan kodni kiriting:': ['Введите код, полученный от главы семьи:', 'Enter the code from the head of your family:'],
    'Oila kodi': ['Код семьи', 'Family code'],
    'Oilaga qoʻshilish': ['Присоединиться к семье', 'Join the family'],
    'Qoʻshilsangiz, oila boshligʻi daromad va xarajatlaringizni koʻra oladi.': ['После присоединения глава семьи сможет видеть ваши доходы и расходы.', 'If you join, the head of the family will be able to see your income and spending.'],
    'Kodni toʻliq kiriting': ['Введите код полностью', 'Enter the full code'],
    'Bunday kod topilmadi': ['Такой код не найден', 'Code not found'],
    "Sozlash xatosi: oila jadvallari yoʻq (06 SQL'ni ishga tushiring)": ['Ошибка настройки: нет таблиц семьи (запустите SQL 06)', 'Setup error: the family tables are missing (run SQL 06)'],
    'Sozlash xatosi: oila bazasi xatosi': ['Ошибка настройки: ошибка таблиц семьи', 'Setup error: family tables error'],
    'Siz allaqachon oiladasiz': ['Вы уже состоите в семье', 'You are already in a family'],
    'Buni faqat oila boshligʻi qila oladi': ['Это может сделать только глава семьи', 'Only the head of the family can do this'],
    'Aʼzo': ['Участник', 'Member'],
    'Oila yarating va aʼzolarni taklif kodi bilan qoʻshing. Siz har bir aʼzoning daromad va xarajatlarini koʻrasiz, ular esa faqat oʻzinikini.': ['Создайте семью и добавьте участников по коду приглашения. Вы будете видеть доходы и расходы каждого, а они — только свои.', "Create a family and add members with an invite code. You'll see everyone's income and spending; they'll see only their own."],
    'Oila yaratish': ['Создать семью', 'Create a family'],
    'Siz shu oilaning aʼzosisiz. Oila boshligʻi daromad va xarajatlaringizni koʻradi; siz faqat oʻzingiznikini koʻrasiz.': ['Вы участник этой семьи. Глава семьи видит ваши доходы и расходы; вы видите только свои.', 'You are a member of this family. The head of the family sees your income and spending; you see only your own.'],
    'Oiladan chiqish': ['Выйти из семьи', 'Leave the family'],
    'Oiladan chiqasizmi?': ['Выйти из семьи?', 'Leave the family?'],
    'Oila boshligʻi': ['Глава семьи', 'Head of family'],
    'Taklif kodi': ['Код приглашения', 'Invite code'],
    'Nusxa olish': ['Копировать', 'Copy'],
    'Kod nusxalandi ✓': ['Код скопирован ✓', 'Code copied ✓'],
    'Ulashish': ['Поделиться', 'Share'],
    'Barakat oilamizga qoʻshiling! Botni oching va shu kodni kiriting: {c}': ['Присоединяйтесь к нашей семье в Barakat! Откройте бота и введите код: {c}', 'Join our family in Barakat! Open the bot and enter this code: {c}'],
    'Oila aʼzosi @Barakali_oila_bot ni ochadi va shu kodni kiritadi.': ['Член семьи открывает @Barakali_oila_bot и вводит этот код.', 'A family member opens @Barakali_oila_bot and enters this code.'],
    'Oila jami': ['Итого по семье', 'Family total'],
    'Oila aʼzolari': ['Члены семьи', 'Family members'],
    'siz': ['вы', 'you'],
    'Hozircha faqat siz. Kodni oila aʼzolaringizga yuboring.': ['Пока только вы. Отправьте код членам семьи.', 'Just you for now. Send the code to your family.'],
    'Oila puli qayerga ketdi': ['Куда ушли деньги семьи', "Where the family's money went"],
    'Yangi kod olish': ['Получить новый код', 'Get a new code'],
    'Eski kod ishlamay qoladi. Yangi kod olasizmi?': ['Старый код перестанет работать. Получить новый?', 'The old code will stop working. Get a new one?'],
    'Oilani oʻchirish': ['Удалить семью', 'Delete the family'],
    'Oila oʻchiriladi va aʼzolar chiqariladi. Ularning yozuvlari oʻzlarida qoladi. Davom etasizmi?': ['Семья будет удалена, участники исключены. Их записи останутся у них. Продолжить?', 'The family will be deleted and members removed. Their entries stay with them. Continue?'],
    "Bu oyda yozuv yo'q.": ['В этом месяце записей нет.', 'No entries this month.'],
    '{name} oiladan chiqarilsinmi?': ['Исключить {name} из семьи?', 'Remove {name} from the family?'],
    'Yozuvlar': ['Записи', 'Entries'],
    'Oiladan chiqarish': ['Исключить из семьи', 'Remove from family'],
    '{name} oilasi': ['Семья {name}', "{name}'s family"],
    // quick add
    'Tez qoʻshish: taksi 25 ming': ['Быстро: такси 25 тысяч', 'Quick add: taxi 25k'],
    'Tez qoʻshish': ['Быстрое добавление', 'Quick add'],
    'Summa topilmadi': ['Сумма не найдена', 'No amount found'],
    'Tahrirlash': ['Изменить', 'Edit'],
    'Olib tashlash': ['Убрать', 'Remove'],
    'Bekor qilish': ['Отмена', 'Cancel'],
    '✎ bosib summani kiriting': ['Нажмите ✎ и введите сумму', 'Tap ✎ to enter the amount'],
  };

  const MONTHS = {
    uz: ['Yanvar','Fevral','Mart','Aprel','May','Iyun','Iyul','Avgust','Sentabr','Oktabr','Noyabr','Dekabr'],
    ru: ['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'],
    en: ['January','February','March','April','May','June','July','August','September','October','November','December'],
  };
  MONTHS.cyr = ['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];

  function t(s, vars) {
    let out;
    if (lang === 'ru' || lang === 'en') { const e = D[s]; out = e ? e[lang === 'ru' ? 0 : 1] : s; }
    else if (lang === 'cyr') out = cyr(s);
    else out = s;
    if (vars) out = out.replace(/\{([a-z]+)\}/g, (m, k) => (k in vars ? vars[k] : m));
    return out;
  }

  // translate the fixed texts already in the page
  function translatePage(root) {
    if (lang === 'uz') return;
    const walk = document.createTreeWalker(root || document.body, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (n.parentElement && n.parentElement.closest('[translate="no"],script,style,svg') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
    });
    const nodes = [];
    while (walk.nextNode()) nodes.push(walk.currentNode);
    nodes.forEach((n) => {
      const raw = n.nodeValue, key = raw.trim();
      if (!key || !/[A-Za-z]/.test(key)) return;
      n.nodeValue = raw.replace(key, t(key));
    });
    (root || document).querySelectorAll('[placeholder],[aria-label]').forEach((el) => {
      ['placeholder', 'aria-label'].forEach((a) => { const v = el.getAttribute(a); if (v && /[A-Za-z]/.test(v)) el.setAttribute(a, t(v)); });
    });
  }

  function setLang(l) {
    try { localStorage.setItem('barakat-lang', l); } catch (e) {}
    location.reload();
  }

  document.documentElement.lang = { uz: 'uz-Latn', cyr: 'uz-Cyrl', ru: 'ru', en: 'en' }[lang];
  return { lang, LANGS, t, cyr, MONTHS: MONTHS[lang], translatePage, setLang };
})();

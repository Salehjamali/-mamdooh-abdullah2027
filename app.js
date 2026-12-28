// منصة تقرير النواقص v2.2.0 — GitHub Pages + Supabase (بدون خادم)
// الدخول بـ Supabase Auth، والبيانات في جدول submissions محمية بـ RLS.
// كل موظف يشوف تقاريره فقط، وصالح (Salehjamali) يشوف الكل — في الواجهة وفي RLS معًا.
// الواجهة عربي/English مع حفظ اختيار كل مستخدم، وملف Excel ما يتغيّر باللغة.
// المفتاح الظاهر في config.js هو publishable فقط، ولا يوجد أي مفتاح سري هنا.

// ترتيب المنتجات هنا هو نفس ترتيب أعمدة ملف Danone بالضبط. لا تغيّر الترتيب.
const PRODUCTS = [
  'Aptamil 1 400 g','Aptamil 1 800 g','Aptamil 2 400 g','Aptamil 2 800 g',
  'Aptamil 3 1200 g','Aptamil 3 400 g','Aptamil 3 800 g','Aptamil 4 800 g',
  'Aptamil AR','Aptamil Cesar 1  - 400G','Aptamil Cesar 1  - 800G',
  'Aptamil Cesar 2 - 400G','Aptamil Cesar 2 - 800G','Aptamil LF',
  'Aptamil Omneo 1','Aptamil Omneo 2','Aptamil Omneo 3','Aptamil PDF',
  'Aptamil Pepti Junior','Aptamil Prosyneo  1','Aptamil Prosyneo  2',
  'Bebelac 1 400 g','Bebelac 1 800 g','Bebelac 2 400 g','Bebelac 2 800 g',
  'Bebelac 3 1200 g','Bebelac 3 400 g','Bebelac 3 800 g','Bebelac AR',
  'Bebelac Extra','Bebelac Stage 4',
  'Fortini Neutral','Fortini Vanilla','Infatrini POWDER',
  'Neocate DHA','Neocate Junior','Neocate Spoon','Neocate SYNEO'
];
function brandOf(name) {
  if (name.startsWith('Aptamil')) return 'Aptamil';
  if (name.startsWith('Bebelac')) return 'Bebelac';
  if (name.startsWith('Fortini') || name.startsWith('Infatrini')) return 'Fortini / Infatrini';
  return 'Neocate';
}
const PRODUCT_LIST = PRODUCTS.map((name, i) => ({
  id: `p${String(i + 1).padStart(2, '0')}`,
  name,
  brand: brandOf(name),
  image: `images/p${String(i + 1).padStart(2, '0')}.jpg`
}));
const HEADERS = ['Date ', 'Merchendizer Name ', 'City', 'Chain', 'Ph No.', ...PRODUCTS];
const EMPLOYEES = ['Musa', 'Mamdooh', 'Ahmed'];

const CONFIG = (typeof window !== 'undefined' && window.APP_CONFIG) ||
  (typeof globalThis !== 'undefined' && globalThis.APP_CONFIG) || {};
const SUPABASE_URL = String(CONFIG.SUPABASE_URL || '').replace(/\/$/, '');
const SUPABASE_KEY = String(CONFIG.SUPABASE_PUBLISHABLE_KEY || '');
const EMAIL_DOMAIN = CONFIG.EMAIL_DOMAIN || 'mamdooh-stock.app';
const configReady = Boolean(SUPABASE_URL && SUPABASE_KEY && !SUPABASE_KEY.includes('PASTE_'));

// ---------- جلسة الدخول ----------
const SESSION_KEY = 'mamdooh-session';
let session = null;
function saveSession(s) {
  session = s;
  try {
    if (s) localStorage.setItem(SESSION_KEY, JSON.stringify(s));
    else localStorage.removeItem(SESSION_KEY);
  } catch { /* تجاهل */ }
}
function loadSession() {
  try { session = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null'); }
  catch { session = null; }
  return session;
}
// أسماء الدخول المعروفة وتحويلها إلى بريد Supabase Auth.
// Salehjamali هو حساب صالح، وبقية الأسماء للموظفين وadmin إن وُجد حسابه.
const LOGIN_USERS = {
  salehjamali: 'Salehjamali',
  musa: 'Musa',
  mamdooh: 'Mamdooh',
  ahmed: 'Ahmed',
  admin: 'admin'
};
function canonicalUsername(username) {
  const name = String(username).trim();
  const localPart = name.includes('@') ? name.split('@')[0] : name;
  return LOGIN_USERS[localPart.toLowerCase()] || name;
}

// ---------- اللغة: عربي افتراضيًا، واختيار محفوظ لكل مستخدم ----------
const I18N = {
  ar: {
    pageTitle: 'تقرير النواقص — Stock Availability Report',
    appTitle: 'تقرير النواقص', appSubtitle: 'Stock Availability Report',
    language: 'اللغة / Language', refresh: 'تحديث', refreshTitle: 'تحديث لآخر نسخة',
    logout: 'تسجيل خروج', version: 'آخر إصدار: 28.12.2026 · v2.2.0',
    loginTitle: 'تسجيل الدخول', loginHint: 'ادخل باسمك وكلمة السر',
    username: 'اسم المستخدم', password: 'كلمة السر', loginButton: 'دخول',
    tabForm: 'النموذج', tabSubmissions: 'التسجيلات',
    merchandizer: 'اسم المندوب *', chooseName: 'اختر الاسم', city: 'المدينة *',
    chain: 'السلسلة *', chainPlaceholder: 'مثال: Nahdi',
    phNo: 'رقم الصيدلية *', phPlaceholder: 'رقم الصيدلية',
    searchPlaceholder: 'ابحث عن منتج…', allBrands: 'الكل',
    available: 'Y متوفر', shortage: 'N ناقص', notChosen: 'لم يُختر بعد',
    progress: 'تم اختيار {done} من {total} · النواقص N: {shortages}',
    saveReport: 'حفظ التقرير',
    statsTitle: 'أعلى نسبة نواقص',
    statsHint: 'أعلى عميل وأعلى صنف ناقص، ونسبة نواقص صنف تختاره، حسب الفترة.',
    statsPeriod: 'فترة الإحصائيات', today: 'اليوم', week: 'الأسبوع', month: 'الشهر',
    statsLoading: 'جاري حساب الإحصائيات…', selectedProduct: 'نسبة نواقص صنف أختاره',
    excelTitle: 'تنزيل ملف الإكسل',
    excelHint: 'الملف بنفس شكل وترتيب ملف Danone Portfolio - Availability، وكل تسجيل سطر واحد.',
    allReports: 'كل التقارير', specificDay: 'يوم معين', chooseDate: 'اختر التاريخ',
    downloadExcel: 'تنزيل ملف الإكسل',
    userAll: 'الدخول باسم: {username} · تشوف تقارير الكل',
    userOwn: 'الدخول باسم: {username} · تشوف تقاريرك فقط',
    configMissing: 'لسا ما انحط مفتاح Supabase في ملف config.js',
    invalidLogin: 'اسم المستخدم أو كلمة السر غير صحيحة',
    sessionExpired: 'انتهت الجلسة، سجل دخول مرة ثانية',
    genericError: 'صار خطأ، حاول مرة ثانية',
    noPermission: 'حسابك ما له صلاحية تسجيل تقارير',
    fillFields: 'اختر الاسم واكتب السلسلة ورقم الصيدلية أولًا.',
    chooseAllProducts: 'فيه منتجات لسه ما اخترت لها Y أو N، معلّمة بالأحمر.',
    saved: 'انحفظ التقرير ✓ تقدر تسجل صيدلية ثانية أو تروح للتسجيلات وتنزّل الإكسل.',
    saveFailed: 'ما انحفظ التقرير، حاول مرة ثانية',
    noName: 'بدون اسم',
    periodDay: 'اليوم {date} بتوقيت الرياض',
    periodWeek: 'الأسبوع من الاثنين {start} إلى الأحد {end} بتوقيت الرياض',
    periodMonth: 'شهر {month} {year} الميلادي · {start} إلى {end} بتوقيت الرياض',
    chainStatLabel: 'أعلى عميل / سلسلة نسبة نواقص',
    productStatLabelAll: 'أعلى منتج / صنف ناقص في إجمالي كل الأسواق',
    productStatLabelOwn: 'أعلى منتج / صنف ناقص في تقاريرك',
    noSubmissionsPeriod: 'لا توجد تسجيلات في هذه الفترة',
    noShortagesPeriod: 'لا توجد نواقص في هذه الفترة',
    submissionsCount: '{count} تسجيل', ofSubmissions: 'من {count} تسجيل',
    tieCustomers: 'تعادل بين {count} عملاء', tieProducts: 'تعادل بين {count} أصناف',
    chainDetail: '{shortages} ناقص من {answers} إجابة · {submissions} تسجيل',
    chainPercentNote: 'نسبة N من كل إجابات تسجيلات العميل',
    productPercentNote: 'N في {count} من {total} تسجيل',
    noSubmissionsYet: 'لا توجد تسجيلات بعد.',
    shortagesCount: 'نواقص: {count}', deleteSubmission: 'حذف هذا التسجيل',
    notYourSubmission: 'هذا التسجيل مو من تقاريرك',
    confirmDelete: 'تحذف هذا التسجيل؟', deleteFailed: 'ما انحذف التسجيل',
    downloadAll: 'تنزيل إكسل كل التقارير ({count})',
    downloadDay: 'تنزيل إكسل هذا اليوم ({count})',
    exportInfo: 'بينزل في الملف {count} تسجيل.',
    exportEmpty: 'لا توجد تسجيلات في هذا الاختيار، الملف بينزل بالعناوين فقط.',
    preparingFile: 'جاري تجهيز الملف…',
    excelLibFailed: 'ما نزلت مكتبة الإكسل، تأكد من النت وحاول ثانية',
    downloadFailed: 'ما نزل الملف، حاول مرة ثانية'
  },
  en: {
    pageTitle: 'Stock Availability Report — Shortage Report',
    appTitle: 'Stock Availability Report', appSubtitle: 'Shortage Report',
    language: 'Language / اللغة', refresh: 'Refresh', refreshTitle: 'Refresh to the latest version',
    logout: 'Log out', version: 'Latest version: 28.12.2026 · v2.2.0',
    loginTitle: 'Log in', loginHint: 'Enter your name and password',
    username: 'Username', password: 'Password', loginButton: 'Log in',
    tabForm: 'Form', tabSubmissions: 'Submissions',
    merchandizer: 'Merchandizer Name *', chooseName: 'Select name', city: 'City *',
    chain: 'Chain *', chainPlaceholder: 'Example: Nahdi',
    phNo: 'Ph No. *', phPlaceholder: 'Pharmacy number',
    searchPlaceholder: 'Search for a product…', allBrands: 'All',
    available: 'Y Available', shortage: 'N Shortage', notChosen: 'Not chosen yet',
    progress: 'Selected {done} of {total} · Shortages N: {shortages}',
    saveReport: 'Save report',
    statsTitle: 'Highest shortage rate',
    statsHint: 'Top customer and top missing product, plus the shortage rate of a product you choose, by period.',
    statsPeriod: 'Statistics period', today: 'Today', week: 'Week', month: 'Month',
    statsLoading: 'Calculating statistics…', selectedProduct: 'Shortage rate for a product I choose',
    excelTitle: 'Download Excel file',
    excelHint: 'The file has the same format and order as Danone Portfolio - Availability, one submission per row.',
    allReports: 'All reports', specificDay: 'Specific day', chooseDate: 'Choose date',
    downloadExcel: 'Download Excel file',
    userAll: 'Logged in as: {username} · You can see all reports',
    userOwn: 'Logged in as: {username} · You can see only your reports',
    configMissing: 'The Supabase key has not been added to config.js yet',
    invalidLogin: 'Incorrect username or password',
    sessionExpired: 'Session expired, please log in again',
    genericError: 'Something went wrong, please try again',
    noPermission: 'Your account cannot submit reports',
    fillFields: 'Select the name and enter the chain and pharmacy number first.',
    chooseAllProducts: 'Some products still need Y or N, marked in red.',
    saved: 'Report saved ✓ You can record another pharmacy or go to Submissions and download Excel.',
    saveFailed: 'The report was not saved, please try again',
    noName: 'No name',
    periodDay: 'Today {date}, Riyadh time',
    periodWeek: 'Week from Monday {start} to Sunday {end}, Riyadh time',
    periodMonth: '{month} {year} · {start} to {end}, Riyadh time',
    chainStatLabel: 'Customer / chain with the highest shortage rate',
    productStatLabelAll: 'Most missing product across all markets',
    productStatLabelOwn: 'Most missing product in your reports',
    noSubmissionsPeriod: 'No submissions in this period',
    noShortagesPeriod: 'No shortages in this period',
    submissionsCount: '{count} submissions', ofSubmissions: 'of {count} submissions',
    tieCustomers: 'Tie between {count} customers', tieProducts: 'Tie between {count} products',
    chainDetail: '{shortages} missing of {answers} answers · {submissions} submissions',
    chainPercentNote: 'N rate across all answers in this customer’s submissions',
    productPercentNote: 'N in {count} of {total} submissions',
    noSubmissionsYet: 'No submissions yet.',
    shortagesCount: 'Shortages: {count}', deleteSubmission: 'Delete this submission',
    notYourSubmission: 'This submission is not one of your reports',
    confirmDelete: 'Delete this submission?', deleteFailed: 'The submission was not deleted',
    downloadAll: 'Download Excel for all reports ({count})',
    downloadDay: 'Download Excel for this day ({count})',
    exportInfo: 'The file will contain {count} submissions.',
    exportEmpty: 'No submissions in this selection; the file will contain headers only.',
    preparingFile: 'Preparing file…',
    excelLibFailed: 'The Excel library did not load; check your connection and try again',
    downloadFailed: 'The file did not download, please try again'
  }
};
let currentLanguage = 'ar';
function isValidLanguage(lang) { return lang === 'ar' || lang === 'en'; }
function t(key, vars = {}) {
  const text = I18N[currentLanguage]?.[key] ?? I18N.ar[key] ?? key;
  return text.replace(/\{(\w+)\}/g, (_, name) => String(vars[name] ?? ''));
}
function languageStorageKey(username) {
  const name = username ? canonicalUsername(username).toLowerCase() : 'guest';
  return `mamdooh-lang:${name}`;
}
function storedLanguage(username) {
  try {
    const lang = localStorage.getItem(languageStorageKey(username));
    return isValidLanguage(lang) ? lang : null;
  } catch { return null; }
}
function saveLanguage(lang, username) {
  if (!isValidLanguage(lang)) return;
  try { localStorage.setItem(languageStorageKey(username), lang); } catch { /* تجاهل */ }
}
function setCurrentLanguage(lang) {
  if (isValidLanguage(lang)) currentLanguage = lang;
  return currentLanguage;
}
function localizedError(key, vars) {
  const err = new Error(t(key, vars));
  err.messageKey = key;
  err.messageVars = vars;
  return err;
}
// نطاق رؤية المستخدم: صالح يشوف الكل، والموظف تقاريره فقط، وغيرهم لا شيء.
const OWNER_USERNAME = 'Salehjamali';
function userScope(username) {
  const name = canonicalUsername(username || '');
  if (name === OWNER_USERNAME) return { all: true, merchandizer: null };
  const employee = EMPLOYEES.find(e => e.toLowerCase() === name.toLowerCase());
  return { all: false, merchandizer: employee || null };
}
function currentScope() {
  return userScope(session?.username || '');
}
// فلترة دفاعية في الواجهة فوق فلترة الخادم وRLS: لا يمر إلا ما يخص المستخدم.
function visibleSubmissions(rows, username) {
  const scope = username === undefined ? currentScope() : userScope(username);
  if (scope.all) return rows;
  if (!scope.merchandizer) return [];
  return rows.filter(r =>
    String(r.merchandizer || '').trim().toLowerCase() === scope.merchandizer.toLowerCase());
}
function usernameToEmail(username) {
  const name = String(username).trim().toLowerCase();
  if (name.includes('@')) return name;
  return `${name}@${EMAIL_DOMAIN}`;
}
async function authRequest(path, body) {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/${path}`, {
    method: 'POST',
    headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw localizedError('invalidLogin');
  return data;
}
async function login(username, password) {
  const data = await authRequest('token?grant_type=password', {
    email: usernameToEmail(username), password
  });
  saveSession({
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expires_at: data.expires_at || Math.floor(Date.now() / 1000) + (data.expires_in || 3600),
    // الاسم من بريد الحساب الفعلي اللي ردّ به Supabase، مو من اللي انكتب.
    username: canonicalUsername(data.user?.email || username)
  });
  return session;
}
async function refreshSession() {
  if (!session?.refresh_token) return null;
  try {
    const data = await authRequest('token?grant_type=refresh_token', {
      refresh_token: session.refresh_token
    });
    saveSession({
      ...session,
      access_token: data.access_token,
      refresh_token: data.refresh_token || session.refresh_token,
      expires_at: data.expires_at || Math.floor(Date.now() / 1000) + (data.expires_in || 3600)
    });
    return session;
  } catch { saveSession(null); return null; }
}
async function ensureSession() {
  if (!session) loadSession();
  if (!session) return null;
  if (session.expires_at && session.expires_at * 1000 < Date.now() + 60000) {
    return refreshSession();
  }
  return session;
}

// ---------- بيانات Supabase ----------
async function restRequest(path, options = {}, retry = true) {
  await ensureSession();
  if (!session) throw localizedError('sessionExpired');
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...options,
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${session.access_token}`,
      'Content-Type': 'application/json',
      ...(options.headers || {})
    }
  });
  if (res.status === 401 && retry && await refreshSession()) {
    return restRequest(path, options, false);
  }
  if (!res.ok) {
    await res.text().catch(() => '');
    throw localizedError('genericError');
  }
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}
function normalize(row) {
  return {
    id: row.id,
    createdAt: row.created_at,
    day: row.day,
    dateLabel: row.date_label,
    merchandizer: row.merchandizer,
    city: row.city,
    chain: row.chain,
    phNo: row.ph_no,
    answers: typeof row.answers === 'string' ? JSON.parse(row.answers) : row.answers
  };
}
async function listSubmissions() {
  const scope = currentScope();
  if (!scope.all && !scope.merchandizer) return [];
  // الموظف يطلب تقاريره بس من الخادم، وRLS تفرض نفس الشيء حتى لو تغيّر الطلب.
  const filter = scope.all ? '' : `&merchandizer=ilike.${encodeURIComponent(scope.merchandizer)}`;
  const rows = await restRequest(`submissions?select=*&order=created_at.desc${filter}`);
  return visibleSubmissions(rows.map(normalize));
}
function riyadhToday() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Riyadh', year: 'numeric', month: '2-digit', day: '2-digit'
  }).format(new Date());
}
function dateLabelFromDay(day) {
  const [y, m, d] = day.split('-');
  return `${d}.${m}.${y}`;
}
async function addSubmission({ merchandizer, city, chain, phNo, answers }) {
  const scope = currentScope();
  // الموظف يسجّل باسمه فقط؛ صالح يقدر يسجّل لأي موظف. RLS تفرض نفس القاعدة.
  if (!scope.all) {
    if (!scope.merchandizer) throw localizedError('noPermission');
    merchandizer = scope.merchandizer;
  }
  const day = riyadhToday();
  const rows = await restRequest('submissions', {
    method: 'POST',
    headers: { Prefer: 'return=representation' },
    body: JSON.stringify({
      day, date_label: dateLabelFromDay(day), merchandizer, city,
      chain: String(chain).trim(), ph_no: String(phNo).trim(), answers
    })
  });
  return normalize(rows[0]);
}
async function deleteSubmission(id) {
  await restRequest(`submissions?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE' });
}

// ---------- حسابات إحصائيات النواقص (على التقارير الظاهرة للمستخدم فقط) ----------
function topProductShortage(submissions, products = PRODUCT_LIST) {
  const total = submissions.length;
  if (!total) return { total, count: 0, percent: 0, products: [] };
  const counts = products.map((_, i) =>
    submissions.reduce((sum, s) => sum + (s.answers?.[i] === 'N' ? 1 : 0), 0));
  const count = Math.max(...counts);
  return { total, count, percent: (count / total) * 100,
    products: count ? products.filter((_, i) => counts[i] === count) : [] };
}
function topChainShortage(submissions, products = PRODUCT_LIST) {
  const groups = new Map();
  for (const s of submissions) {
    const chain = String(s.chain || '').trim() || t('noName');
    const key = chain.toLowerCase();
    if (!groups.has(key)) groups.set(key, { chain, submissions: 0, shortages: 0, answers: 0 });
    const group = groups.get(key);
    group.submissions += 1;
    group.answers += Array.isArray(s.answers) ? s.answers.length : products.length;
    group.shortages += Array.isArray(s.answers) ? s.answers.filter(a => a === 'N').length : 0;
  }
  const rows = [...groups.values()].map(g => ({ ...g,
    percent: g.answers ? (g.shortages / g.answers) * 100 : 0 }));
  if (!rows.length) return { total: 0, percent: 0, chains: [] };
  const best = rows.reduce((winner, row) =>
    row.shortages * winner.answers > winner.shortages * row.answers ? row : winner);
  const chains = rows
    .filter(row => row.shortages * best.answers === best.shortages * row.answers)
    .sort((a, b) => b.shortages - a.shortages || a.chain.localeCompare(b.chain));
  return { total: submissions.length, percent: best.percent, chains };
}

// ---------- Excel في المتصفح، بنفس شكل ملف Danone بالضبط ----------
// عرض الأعمدة مأخوذ من ملف Danone الأصلي.
const WIDTHS = [11.16,10.63,7.80,9.01,7.26,13.59,13.59,13.59,13.59,14.66,13.59,13.59,13.59,9.95,20.31,19.91,19.91,19.91,9.55,15.47,15.47,15.47,10.89,17.62,17.48,17.48,13.59,13.59,13.59,14.66,13.59,13.59,9.95,11.97,13.72,12.91,12.11,15.47,11.84,13.18,13.45,13.72,13.72];
async function buildExcelBuffer(submissions, ExcelJSImpl) {
  const wb = new ExcelJSImpl.Workbook();
  const ws = wb.addWorksheet('Sheet1');
  ws.columns = HEADERS.map((header, i) => ({ header, width: WIDTHS[i] || 13 }));
  const thin = { style: 'thin', color: { indexed: 64 } };
  const border = { left: thin, right: thin, top: thin, bottom: thin };
  ws.getRow(1).eachCell((cell) => {
    cell.font = { name: 'Aptos Narrow', size: 11, bold: true };
    cell.border = border;
    cell.alignment = { horizontal: 'left', vertical: 'center' };
  });
  // الأقدم أولًا داخل الملف، مثل ملف Danone.
  const ordered = [...submissions].reverse();
  for (const s of ordered) {
    const ph = /^\d+$/.test(String(s.phNo).trim()) ? Number(s.phNo) : s.phNo;
    const row = ws.addRow([s.dateLabel, s.merchandizer, s.city, s.chain, ph, ...s.answers]);
    row.eachCell((cell) => {
      cell.font = { name: 'Aptos Narrow', size: 11 };
      cell.border = border;
      cell.alignment = { horizontal: 'left', vertical: 'center' };
    });
  }
  ws.views = [{ state: 'frozen', xSplit: 0, ySplit: 1, topLeftCell: 'A2', activePane: 'bottomLeft' }];
  ws.dataValidations.add('F2:AQ2000', {
    type: 'list', allowBlank: true, formulae: ['"Y,N"'], showDropDown: false
  });
  return wb.xlsx.writeBuffer();
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    PRODUCTS, PRODUCT_LIST, HEADERS, login, listSubmissions, addSubmission,
    deleteSubmission, buildExcelBuffer, usernameToEmail, canonicalUsername,
    userScope, visibleSubmissions, topProductShortage, topChainShortage, _setSession: saveSession,
    I18N, t, storedLanguage, saveLanguage, setCurrentLanguage,
    getCurrentLanguage: () => currentLanguage, languageStorageKey
  };
}

// ---------- الواجهة ----------
if (typeof document !== 'undefined') {
const ALL_BRANDS = '__all__';
const state = { products: PRODUCT_LIST, answers: Array(PRODUCT_LIST.length).fill(null),
  brand: ALL_BRANDS, query: '', submissions: [], days: [], exportMode: 'all',
  statsPeriod: 'day', statsProductIndex: 0, showMissing: false, submissionsLoaded: false };
const $ = (id) => document.getElementById(id);

// اختيار لغة انضغط في شاشة الدخول ينتقل لحساب اللي يدخل بعدها.
let guestLanguageChosen = false;
function setMessage(el, key, type, vars) {
  el.dataset.messageKey = key || '';
  el.dataset.messageVars = vars ? JSON.stringify(vars) : '';
  el.className = `message${type ? ` ${type}` : ''}`;
  el.textContent = key ? t(key, vars) : '';
}
function setErrorMessage(el, err, fallbackKey) {
  if (err?.messageKey) setMessage(el, err.messageKey, 'error', err.messageVars);
  else setMessage(el, fallbackKey, 'error');
}
function refreshMessages() {
  document.querySelectorAll('[data-message-key]').forEach(el => {
    if (!el.dataset.messageKey) return;
    const vars = el.dataset.messageVars ? JSON.parse(el.dataset.messageVars) : undefined;
    el.textContent = t(el.dataset.messageKey, vars);
  });
}
function updateUserLine() {
  if (!session) return;
  $('userLine').textContent = t(currentScope().all ? 'userAll' : 'userOwn',
    { username: session.username });
}
function applyLanguage(lang, rerender = true) {
  setCurrentLanguage(lang);
  document.documentElement.lang = currentLanguage;
  document.documentElement.dir = currentLanguage === 'ar' ? 'rtl' : 'ltr';
  document.title = t('pageTitle');
  document.querySelectorAll('[data-i18n]').forEach(el => {
    el.textContent = t(el.dataset.i18n);
  });
  document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
    el.placeholder = t(el.dataset.i18nPlaceholder);
  });
  document.querySelectorAll('[data-i18n-title]').forEach(el => {
    el.title = t(el.dataset.i18nTitle);
  });
  document.querySelectorAll('[data-i18n-aria]').forEach(el => {
    el.setAttribute('aria-label', t(el.dataset.i18nAria));
  });
  document.querySelectorAll('[data-lang]').forEach(btn => {
    const active = btn.dataset.lang === currentLanguage;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
  });
  refreshMessages();
  if (!rerender) return;
  updateUserLine();
  renderBrands();
  renderProducts();
  renderShortageStats();
  if (state.submissionsLoaded) renderSubmissions();
  updateExport();
}
document.querySelectorAll('[data-lang]').forEach(btn => {
  btn.addEventListener('click', () => {
    const lang = btn.dataset.lang;
    if (session) saveLanguage(lang, session.username);
    else { saveLanguage(lang); guestLanguageChosen = true; }
    applyLanguage(lang);
  });
});
// لغة البداية: لغة الحساب المحفوظة إن فيه جلسة، وإلا اختيار الجهاز، وإلا عربي.
loadSession();
applyLanguage(
  (session && storedLanguage(session.username)) || storedLanguage() || 'ar', false);

$('refreshBtn').addEventListener('click', () => {
  location.href = `${location.pathname}?v=${Date.now()}`;
});

function showLogin(messageKey) {
  $('loginView').hidden = false;
  $('appView').hidden = true;
  $('logoutBtn').hidden = true;
  $('userLine').hidden = true;
  if (messageKey) setMessage($('loginMessage'), messageKey, 'error');
}
function showApp() {
  $('loginView').hidden = true;
  $('appView').hidden = false;
  $('logoutBtn').hidden = false;
  $('userLine').hidden = false;
  updateUserLine();
  const employee = EMPLOYEES.find(e => e.toLowerCase() === session.username.toLowerCase());
  if (employee) $('merchandizer').value = employee;
  // الموظف يسجّل باسمه فقط فالاختيار مقفل عليه؛ صالح يختار أي اسم.
  $('merchandizer').disabled = Boolean(employee);
  renderBrands();
  renderProducts();
  loadSubmissions(false);
}
$('logoutBtn').addEventListener('click', () => {
  saveLanguage(currentLanguage); // شاشة الدخول تبقى بنفس اللغة بعد الخروج
  saveSession(null);
  guestLanguageChosen = false;
  setMessage($('loginMessage'), '');
  showLogin();
});
$('loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const msg = $('loginMessage');
  setMessage(msg, '');
  if (!configReady) {
    setMessage(msg, 'configMissing', 'error');
    return;
  }
  $('loginBtn').disabled = true;
  try {
    await login($('loginUser').value, $('loginPass').value);
    $('loginPass').value = '';
    if (guestLanguageChosen) {
      saveLanguage(currentLanguage, session.username);
      guestLanguageChosen = false;
    } else {
      applyLanguage(storedLanguage(session.username) || currentLanguage, false);
    }
    showApp();
  } catch {
    setMessage(msg, 'invalidLogin', 'error');
  } finally { $('loginBtn').disabled = false; }
});

function showView(list) {
  $('formView').hidden = list;
  $('listView').hidden = !list;
  $('tabForm').classList.toggle('active', !list);
  $('tabList').classList.toggle('active', list);
  if (list) loadSubmissions();
}
$('tabForm').addEventListener('click', () => showView(false));
$('tabList').addEventListener('click', () => showView(true));

function renderBrands() {
  const brands = [ALL_BRANDS, ...new Set(state.products.map(p => p.brand))];
  $('brandFilters').innerHTML = brands.map(b =>
    `<button type="button" class="chip ${b === state.brand ? 'active' : ''}" data-brand="${b}">${b === ALL_BRANDS ? t('allBrands') : b}</button>`).join('');
  $('brandFilters').querySelectorAll('[data-brand]').forEach(btn => {
    btn.addEventListener('click', () => { state.brand = btn.dataset.brand; renderBrands(); renderProducts(); });
  });
}
function renderProducts() {
  const q = state.query.trim().toLowerCase();
  $('products').innerHTML = state.products.map((p, i) => {
    const visible = (state.brand === ALL_BRANDS || p.brand === state.brand) &&
      (!q || p.name.toLowerCase().includes(q));
    if (!visible) return '';
    const missing = state.showMissing && !state.answers[i];
    return `<article class="product ${missing ? 'missing' : ''}" id="card-${i}" data-missing-label="${t('notChosen')}">
      <img src="${p.image}" alt="${p.name}" loading="lazy">
      <h3>${p.name}</h3>
      <div class="yn">
        <button type="button" class="y ${state.answers[i] === 'Y' ? 'active' : ''}" data-i="${i}" data-v="Y">${t('available')}</button>
        <button type="button" class="n ${state.answers[i] === 'N' ? 'active' : ''}" data-i="${i}" data-v="N">${t('shortage')}</button>
      </div>
    </article>`;
  }).join('');
  $('products').querySelectorAll('[data-i]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.answers[Number(btn.dataset.i)] = btn.dataset.v;
      if (state.answers.every(Boolean)) state.showMissing = false;
      renderProducts();
    });
  });
  updateProgress();
}
function updateProgress() {
  const done = state.answers.filter(Boolean).length;
  const shortages = state.answers.filter(a => a === 'N').length;
  $('progress').textContent = t('progress',
    { done, total: state.answers.length, shortages });
}
$('search').addEventListener('input', (e) => { state.query = e.target.value; renderProducts(); });

$('reportForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const msg = $('formMessage');
  setMessage(msg, '');
  if (!$('merchandizer').value || !$('chain').value.trim() || !$('phNo').value.trim()) {
    setMessage(msg, 'fillFields', 'error');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    return;
  }
  const missing = state.answers.findIndex(a => !a);
  if (missing !== -1) {
    state.brand = ALL_BRANDS; state.query = ''; $('search').value = '';
    state.showMissing = true;
    renderBrands(); renderProducts();
    document.getElementById(`card-${missing}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setMessage(msg, 'chooseAllProducts', 'error');
    return;
  }
  $('submitBtn').disabled = true;
  try {
    await addSubmission({
      merchandizer: $('merchandizer').value, city: $('city').value,
      chain: $('chain').value, phNo: $('phNo').value, answers: state.answers
    });
    setMessage(msg, 'saved', 'ok');
    state.answers = Array(state.products.length).fill(null);
    state.showMissing = false;
    $('chain').value = ''; $('phNo').value = '';
    renderProducts();
    loadSubmissions(false);
  } catch (err) {
    setErrorMessage(msg, err, 'saveFailed');
    if (!session) showLogin('sessionExpired');
  } finally { $('submitBtn').disabled = false; }
});

// إحصائيات النواقص للعرض في المنصة فقط، ولا تدخل في ملف Excel.
function shiftDay(day, delta) {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + delta)).toISOString().slice(0, 10);
}
function statsPeriodRange(period = state.statsPeriod) {
  const today = riyadhToday();
  const [y, m, d] = today.split('-').map(Number);
  if (period === 'week') {
    const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
    const start = shiftDay(today, -((dow + 6) % 7));
    const end = shiftDay(start, 6);
    return { start, end, label: t('periodWeek', { start: dateLabelFromDay(start), end: dateLabelFromDay(end) }) };
  }
  if (period === 'month') {
    const start = `${y}-${String(m).padStart(2, '0')}-01`;
    const end = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
    const monthName = new Intl.DateTimeFormat(
      currentLanguage === 'ar' ? 'ar-SA-u-ca-gregory' : 'en-US', { month: 'long' })
      .format(new Date(Date.UTC(y, m - 1, 1)));
    return { start, end, label: t('periodMonth', { month: monthName, year: y, start: dateLabelFromDay(start), end: dateLabelFromDay(end) }) };
  }
  return { start: today, end: today, label: t('periodDay', { date: dateLabelFromDay(today) }) };
}
function formatPercent(value) {
  return `${Number(value.toFixed(1)).toLocaleString('en-US')}%`;
}
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function renderChainStat(submissions) {
  const stat = topChainShortage(submissions);
  const label = t('chainStatLabel');
  if (!stat.total) return `<div class="stat-label">${label}</div>
      <div class="stat-empty">${t('noSubmissionsPeriod')}</div>
      <div class="stat-meta">${t('submissionsCount', { count: 0 })}</div>`;
  if (!stat.percent) return `<div class="stat-label">${label}</div>
      <div class="stat-empty stat-empty-ok">${t('noShortagesPeriod')}</div>
      <div class="stat-score"><strong>0%</strong><span>${t('ofSubmissions', { count: stat.total })}</span></div>`;
  const tie = stat.chains.length > 1
    ? `<span class="stat-tie">${t('tieCustomers', { count: stat.chains.length })}</span>` : '';
  const details = stat.chains.map(c =>
    `<div class="stat-chain"><span dir="auto">${escapeHtml(c.chain)}</span><small>${t('chainDetail', c)}</small></div>`).join('');
  return `<div class="stat-label">${label} ${tie}</div>
    <div class="stat-chains">${details}</div>
    <div class="stat-score"><strong>${formatPercent(stat.percent)}</strong><span>${t('chainPercentNote')}</span></div>`;
}
function renderProductStat(submissions) {
  const stat = topProductShortage(submissions);
  const label = t(currentScope().all ? 'productStatLabelAll' : 'productStatLabelOwn');
  if (!stat.total) return `<div class="stat-label">${label}</div>
      <div class="stat-empty">${t('noSubmissionsPeriod')}</div>
      <div class="stat-meta">${t('submissionsCount', { count: 0 })}</div>`;
  if (!stat.count) return `<div class="stat-label">${label}</div>
      <div class="stat-empty stat-empty-ok">${t('noShortagesPeriod')}</div>
      <div class="stat-score"><strong>0%</strong><span>${t('productPercentNote', { count: 0, total: stat.total })}</span></div>`;
  const tie = stat.products.length > 1
    ? `<span class="stat-tie">${t('tieProducts', { count: stat.products.length })}</span>` : '';
  return `<div class="stat-label">${label} ${tie}</div>
    <div class="stat-products" dir="ltr">${stat.products.map(p => `<span>${escapeHtml(p.name)}</span>`).join('')}</div>
    <div class="stat-score"><strong>${formatPercent(stat.percent)}</strong><span>${t('productPercentNote', { count: stat.count, total: stat.total })}</span></div>`;
}
function renderSelectedProductStat(submissions) {
  const product = state.products[state.statsProductIndex];
  const total = submissions.length;
  if (!total) return `<div class="stat-empty">${t('noSubmissionsPeriod')}</div>
      <div class="stat-meta"><span dir="ltr">${escapeHtml(product.name)}</span> · ${t('submissionsCount', { count: 0 })}</div>`;
  const count = submissions.reduce((sum, s) =>
    sum + (s.answers?.[state.statsProductIndex] === 'N' ? 1 : 0), 0);
  return `<div class="stat-products" dir="ltr"><span>${escapeHtml(product.name)}</span></div>
    <div class="stat-score"><strong>${formatPercent((count / total) * 100)}</strong><span>${t('productPercentNote', { count, total })}</span></div>`;
}
function renderShortageStats() {
  document.querySelectorAll('[data-period]').forEach(btn =>
    btn.classList.toggle('active', btn.dataset.period === state.statsPeriod));
  const range = statsPeriodRange();
  $('statsPeriodInfo').textContent = range.label;
  const select = $('statsProductSelect');
  if (select.options.length !== state.products.length) {
    select.innerHTML = state.products.map((p, i) =>
      `<option value="${i}">${escapeHtml(p.name)}</option>`).join('');
  }
  select.value = String(state.statsProductIndex);
  const submissions = state.submissions.filter(s => s.day >= range.start && s.day <= range.end);
  $('chainStat').innerHTML = renderChainStat(submissions);
  $('productStat').innerHTML = renderProductStat(submissions);
  $('selectedProductStat').innerHTML = renderSelectedProductStat(submissions);
}
document.querySelectorAll('[data-period]').forEach(btn => {
  btn.addEventListener('click', () => { state.statsPeriod = btn.dataset.period; renderShortageStats(); });
});
$('statsProductSelect').addEventListener('change', (e) => {
  state.statsProductIndex = Number(e.target.value);
  renderShortageStats();
});

async function loadSubmissions(render = true) {
  try {
    state.submissions = await listSubmissions();
    state.submissionsLoaded = true;
    const byDay = new Map();
    for (const s of state.submissions) {
      if (!byDay.has(s.day)) byDay.set(s.day, { day: s.day, dateLabel: s.dateLabel, count: 0 });
      byDay.get(s.day).count += 1;
    }
    state.days = [...byDay.values()].sort((a, b) => b.day.localeCompare(a.day));
    $('totalBadge').textContent = state.submissions.length ? `(${state.submissions.length})` : '';
    renderShortageStats();
    if (render) renderSubmissions();
    updateExport();
  } catch {
    if (!session) showLogin('sessionExpired');
  }
}
function renderSubmissions() {
  $('listTotal').textContent = `(${state.submissions.length})`;
  if (!state.submissions.length) {
    $('submissionsList').innerHTML = `<p class="muted">${t('noSubmissionsYet')}</p>`;
    return;
  }
  $('submissionsList').innerHTML = state.submissions.map(s => {
    const shortages = s.answers.map((a, i) => a === 'N' ? state.products[i]?.name : null).filter(Boolean);
    return `<div class="submission">
      <div class="meta">${escapeHtml(s.dateLabel)} · ${escapeHtml(s.merchandizer)} · ${escapeHtml(s.city)} · ${escapeHtml(s.chain)} · Ph ${escapeHtml(s.phNo)}
        · ${t('shortagesCount', { count: shortages.length })}</div>
      ${shortages.length ? `<div class="shortages">${shortages.map(escapeHtml).join(' · ')}</div>` : ''}
      <button type="button" class="delete-btn" data-delete="${s.id}">${t('deleteSubmission')}</button>
    </div>`;
  }).join('');
  $('submissionsList').querySelectorAll('[data-delete]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const target = state.submissions.find(s => String(s.id) === String(btn.dataset.delete));
      if (!target || !visibleSubmissions([target]).length) { alert(t('notYourSubmission')); return; }
      if (!confirm(t('confirmDelete'))) return;
      try { await deleteSubmission(btn.dataset.delete); loadSubmissions(); }
      catch (err) { alert(err?.messageKey ? t(err.messageKey, err.messageVars) : t('deleteFailed')); }
    });
  });
}

function setExportMode(mode) {
  state.exportMode = mode;
  $('modeAll').classList.toggle('active', mode === 'all');
  $('modeDay').classList.toggle('active', mode === 'day');
  $('dayPicker').hidden = mode !== 'day';
  if (mode === 'day' && !$('exportDay').value) $('exportDay').value = riyadhToday();
  updateExport();
}
$('modeAll').addEventListener('click', () => setExportMode('all'));
$('modeDay').addEventListener('click', () => setExportMode('day'));
$('exportDay').addEventListener('change', updateExport);

function exportSelection() {
  const day = state.exportMode === 'all' ? 'all' : $('exportDay').value;
  const submissions = day === 'all'
    ? state.submissions
    : state.submissions.filter(s => s.day === day);
  return { day, submissions };
}
function updateExport() {
  const { day, submissions } = exportSelection();
  $('downloadBtn').textContent = t(day === 'all' ? 'downloadAll' : 'downloadDay',
    { count: submissions.length });
  $('exportInfo').textContent = submissions.length
    ? t('exportInfo', { count: submissions.length })
    : t('exportEmpty');
  $('dayChips').innerHTML = state.days.map(d =>
    `<button type="button" class="chip ${d.day === day ? 'active' : ''}" data-day="${d.day}">${d.dateLabel} (${d.count})</button>`).join('');
  $('dayChips').querySelectorAll('[data-day]').forEach(btn => {
    btn.addEventListener('click', () => { $('exportDay').value = btn.dataset.day; updateExport(); });
  });
}

// مكتبة Excel تنزل عند أول ضغطة تنزيل فقط، عشان فتح المنصة يبقى سريع.
let excelJsPromise = null;
function loadExcelJs() {
  if (window.ExcelJS) return Promise.resolve(window.ExcelJS);
  if (!excelJsPromise) {
    excelJsPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'vendor/exceljs.min.js';
      script.onload = () => resolve(window.ExcelJS);
      script.onerror = () => reject(localizedError('excelLibFailed'));
      document.head.appendChild(script);
    });
  }
  return excelJsPromise;
}
$('downloadBtn').addEventListener('click', async () => {
  const btn = $('downloadBtn');
  const original = btn.textContent;
  btn.disabled = true;
  btn.textContent = t('preparingFile');
  try {
    await loadSubmissions(false); // أحدث البيانات قبل التنزيل
    const { day, submissions } = exportSelection();
    const ExcelJSImpl = await loadExcelJs();
    const buffer = await buildExcelBuffer(submissions, ExcelJSImpl);
    const blob = new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    });
    const filename = day === 'all'
      ? 'Danone Portfolio - Availability.xlsx'
      : `Danone Portfolio - Availability - ${dateLabelFromDay(day)}.xlsx`;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  } catch (err) {
    alert(err?.messageKey ? t(err.messageKey, err.messageVars) : t('downloadFailed'));
  } finally {
    btn.disabled = false;
    updateExport();
    if (!btn.textContent) btn.textContent = original;
  }
});

// البداية: جلسة محفوظة تدخل مباشرة، وغير كذا تظهر شاشة الدخول.
(async () => {
  if (!configReady) { showLogin('configMissing'); return; }
  const current = await ensureSession();
  if (current) showApp(); else showLogin();
})();
}

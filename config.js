// إعدادات الاتصال بـ Supabase
// هذا المفتاح اسمه publishable (أو anon) وهو آمن للظهور في المتصفح،
// لأن الحماية الحقيقية من تسجيل الدخول وقواعد RLS في Supabase.
// لا تحط هنا أبدًا المفتاح السري sb_secret أو service_role.
window.APP_CONFIG = {
  SUPABASE_URL: 'https://cgnectjhcuvtgqphuhhn.supabase.co',
  // الصق هنا المفتاح الذي يبدأ بـ sb_publishable من:
  // Supabase > Project Settings > API Keys > Publishable key
  SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_hJ65Rxs6tVjWa5INIfsJOg_iZa3lZ0F',
  // أسماء المستخدمين تتحول تلقائيًا إلى بريد بهذا النطاق عند الدخول،
  // مثال: Musa يدخل كأنه musa@mamdooh-stock.app
  EMAIL_DOMAIN: 'mamdooh-stock.app'
};

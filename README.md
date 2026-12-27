# تقرير النواقص v2.0.0 — GitHub Pages + Supabase

نسخة سريعة الفتح بدون Render: الواجهة على GitHub Pages والبيانات والدخول على Supabase.
التسجيلات القديمة تبقى كما هي لأن الجدول نفسه ما تغيّر.

## الخطوات بالترتيب

### 1) Supabase: شغّل كود الحماية
- افتح مشروعك في Supabase ثم **SQL Editor**
- الصق محتوى ملف `supabase-setup.sql` كاملًا واضغط **Run**
- لازم يطلع Success

### 2) Supabase: سوِّ حسابات الدخول
من **Authentication > Users > Add user > Create new user** سوِّ أربعة حسابات،
وكل مرة فعّل **Auto Confirm User** وحط كلمة السر اللي تبغاها:

| اسم الدخول في المنصة | البريد اللي تكتبه في Supabase |
|---|---|
| Musa | musa@mamdooh-stock.app |
| Mamdooh | mamdooh@mamdooh-stock.app |
| Ahmed | ahmed@mamdooh-stock.app |
| admin | admin@mamdooh-stock.app |

الموظف يكتب اسمه بس (Musa) وكلمة سره، والمنصة تكمل البريد لوحدها.
تقدر تستخدم نفس كلمات السر الحالية، بس الأفضل كلمات أقوى لأن الرابط عام.

### 3) Supabase: اقفل التسجيل العام
من **Authentication > Sign In / Providers > Email** طفِّ خيار
**Allow new users to sign up**، عشان ما أحد يسوي حساب لنفسه ويدخل.

### 4) انسخ المفتاح العام
من **Project Settings > API Keys** انسخ **Publishable key**
(يبدأ بـ `sb_publishable`). هذا المفتاح آمن يظهر في المتصفح.
لا تنسخ أبدًا المفتاح السري `sb_secret`.

### 5) GitHub: مستودع جديد عام
- سوِّ مستودعًا جديدًا اسمه `mamdooh-stock` واختر **Public**
  (لازم عام عشان GitHub Pages المجاني يشتغل؛ الكود والصور بتكون ظاهرة،
  بس التقارير محمية بتسجيل الدخول وما تظهر لأحد)
- ارفع **محتويات** هذا المجلد كلها (الملفات ومجلدَي `images` و`vendor`)،
  مو المجلد نفسه، واضغط **Commit changes**

### 6) حط المفتاح في config.js
- في GitHub افتح `config.js` واضغط القلم ✏️
- استبدل `PASTE_PUBLISHABLE_KEY_HERE` بالمفتاح اللي نسخته في الخطوة 4
- اضغط **Commit changes**

### 7) فعّل GitHub Pages
- **Settings > Pages**
- عند **Build and deployment** اختر **Deploy from a branch**
- الفرع **main** والمجلد **/ (root)** ثم **Save**
- انتظر حوالي دقيقة، بيطلع رابط المنصة:
  `https://salehjamali.github.io/mamdooh-stock/`

### 8) جرّب
افتح الرابط، ادخل باسم Musa، سجّل تقريرًا تجريبيًا، نزّل Excel،
وبعدها احذف التجريبي من تبويب التسجيلات.
إذا كل شيء تمام ارسل الرابط الجديد للشباب، وخَلِّ رابط Render القديم
شغال لين تتأكد، وبعدها تقدر تحذف خدمة Render.

## ملاحظات
- أول فتح سريع، ما فيه نوم ولا انتظار دقيقة.
- ملف Excel يتصنع في المتصفح بنفس شكل وترتيب ملف Danone (43 عمودًا).
- أي تعديل مستقبلي: حدّث الملف في GitHub وتتحدث المنصة لوحدها خلال دقيقة.

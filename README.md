# 🥊 FitCombat AI

**لياقة + فنون قتالية + تغذية + مدرب ذكي — تطبيق واحد لأندرويد والويب.**
**Fitness + combat arts + nutrition + AI coach — one app for Android and the web.**

> ⚠️ هذا التطبيق لا يستبدل الطبيب ولا يقدم تشخيصاً طبياً. استشر مختصاً قبل بدء أي برنامج.
> ⚠️ This app does not replace a doctor or provide medical diagnosis. Consult a professional before starting.

## ما هو الموجود فعلياً | What actually ships (v0.1.0)

| المكوّن | الحالة |
|---|---|
| تطبيق Expo (TypeScript) — شاشات: ترحيب/لغة، استبيان 4 خطوات، لوحة رئيسية، تمارين، مكتبة + تصفية، تفاصيل تمرين، مشغّل جلسة (مؤقت/مجموعات/راحة/ألم/استبدال)، تقدم برسوم، تغذية، مدرب AI، إعدادات وخصوصية | ✅ مبني ويُصدَّر للويب بنجاح |
| RTL كامل للعربية + English + Français | ✅ |
| مناهج فنون قتالية: ملاكمة، كيك بوكسينغ، مواي تاي، دفاع عن النفس، لياقة قتالية، سرعة ورد فعل، قدمين وتوازن، كيس وظل — 8 أقسام، دروس مبتدئ→متقدم بأسماء عربية/إنجليزية وتنبيهات سلامة | ✅ (بيانات أصلية في `packages/shared`) |
| مكتبة 40 تمرين مع عضلات، أخطاء شائعة، تحذيرات، بدائل أسهل/أصعب + استيراد مرجعي من wger API (CC-BY-SA) | ✅ |
| ماسح باركود (expo-camera) بحث في Open Food Facts + تذكير يومي عبر expo-notifications مع ساعات هدوء | ✅ |
| مولّد خطط محلي + مراجعة أسبوعية بقواعد معلنة + زر تراجع | ✅ مع اختبارات |
| خادم Go + Gin: تسجيل/دخول (bcrypt + JWT)، بروفايل بموافقة صحية صريحة، بروكسي AI (مفتاح من البيئة فقط)، حذف بيانات/حساب | ✅ يُبنى ويجتاز 10/10 اختبارات |
| مدرب AI: Gemini عبر الخادم + مدرب محلي بدون اتصال كخطة بديلة | ✅ |
| تحليل الحركة بالكاميرا (MediaPipe) | ✅ على الويب: PoseLandmarker حقيقي يعمل على جهاز المستخدم (WASM) مع عدّ تكرارات وكشف لكمات مباشر؛ على أندرويد: طبقة العدّ مكتملة ومعالجة الإطارات عبر MediaPipe Tasks موثقة في `docs/ARCHITECTURE.md` — تجريبي وبلا ادعاءات طبية |
| مزامنة سحابية (حساب + دفع/سحب بسجل آخر-يكسب، مقيّدة بموافقة الصحة) | ✅ خادم `server/sync.go` + عميل `src/lib/sync.ts` وبطاقة الحساب في الإعدادات |
| تحليل صورة الوجبة بنموذج رؤية (Gemini عبر الخادم — المفتاح من البيئة فقط) | ✅ خادم `server/vision.go` + زر في شاشة التغذية؛ يُرجع 501 بلا مفتاح |
| وسائط تمارين تعليمية مرخصة (open-exercise-db — شيفرة MIT، بيانات CC0) | ✅ بطاقة صور/فيديو في شاشة تفاصيل التمرين مع نسب المصدر |
| نسخة ويب | ✅ `npm run export:web` → `dist/` |
| APK | 📋 جاهز للبناء: `expo prebuild -p android` ✔ مُتحقق في CI، و`eas build -p android --profile preview` ينتج APK (يتطلب حساب Expo مجاني). **لم يُنتج APK في هذه الجلسة** — البيئة بلا Android SDK ولا صلاحيات تثبيت |

## البنية | Structure

```
apps/mobile/      Expo (React Native + Web) — TypeScript, expo-router, RTL
packages/shared/  منطق مشترك: i18n، معادلات تغذية، مولّد خطط، مناهج قتالية، FSM عدّ التكرارات
server/           Go + Gin + SQLite — مصادقة، بروفايل، بروكسي AI (GEMINI_API_KEY من البيئة)
docs/             تقرير المرحلة 1، المعمارية، البناء، الإسنادات والتراخيص
```

## تشغيل سريع | Quick start

```bash
# تطبيق (ويب + محاكي)
cd apps/mobile
npm install
npm run web           # ويب على localhost
npm start             # Expo Dev Client

# خادم AI (اختياري لكن مطلوب للمدرب الذكي الكامل)
cd server
cp .env.example .env  # ضع GEMINI_API_KEY وJWT_SECRET (لا يُرفعان أبداً)
go run .

# ثم في apps/mobile:
EXPO_PUBLIC_API_URL=http://<server>:8080 npm run web
```

## الاختبارات | Tests

```bash
cd packages/shared && npm test     # 10 اختبارات: بيانات، تغذية، خطط، مراجعة، عدّاد
cd server && go test ./...         # 6 اختبارات: مصادقة، موافقة، بروكسي، حذف
cd apps/mobile && npx tsc --noEmit # فحص أنواع كامل
```

## الخصوصية | Privacy

- لا تُحفظ بيانات صحية بدون موافقة صريحة (شاشة الاستبيان + الإعدادات).
- حذف فوري للبيانات الصحية أو الحساب بالكامل من الإعدادات/الخادم.
- لا إعلانات أثناء التمرين، ولا استخدام للبيانات الصحية للإعلانات.

## الترخيص والإسنادات | License & attribution

MIT — راجع `docs/THIRD_PARTY_NOTICES.md` للاسناد: Lyftr وHealthOS (MIT)، wger API (CC-BY-SA — تُستهلك كخدمة فقط)، Open Food Facts (ODbL)، أفكار FormAI (GPL-3) معاد كتابتها أصلاً دون نسخ كود، MediaPipe (Apache-2.0).

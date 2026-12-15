import type { Product } from '../types';

function makeProductSvg(title: string, subtitle: string, bgStart: string, bgEnd: string, accent: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800" viewBox="0 0 800 800">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${bgStart}"/>
      <stop offset="100%" stop-color="${bgEnd}"/>
    </linearGradient>
  </defs>
  <rect width="800" height="800" rx="48" fill="url(#g)"/>
  <circle cx="400" cy="340" r="180" fill="${accent}" opacity="0.16"/>
  <rect x="260" y="200" width="280" height="280" rx="44" fill="#ffffff" opacity="0.92"/>
  <path d="M335 300 L400 262 L465 300 L465 380 L400 418 L335 380 Z" fill="none" stroke="${bgStart}" stroke-width="14" stroke-linejoin="round"/>
  <path d="M335 300 L400 338 L465 300 M400 338 L400 418" fill="none" stroke="${bgStart}" stroke-width="14" stroke-linejoin="round"/>
  <text x="400" y="575" text-anchor="middle" font-family="Cairo, Arial, sans-serif" font-size="38" font-weight="700" fill="#ffffff">${title}</text>
  <text x="400" y="628" text-anchor="middle" font-family="Cairo, Arial, sans-serif" font-size="24" font-weight="500" fill="#ffffff" opacity="0.88">${subtitle}</text>
</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

const now = new Date().toISOString();

export const SAMPLE_PRODUCTS: Product[] = [
  {
    id: 'demo-watch-pro',
    name: 'ساعة ذكية ألترا برو الجيل التاسع',
    notes: 'التوصيل مجاني لأول 48 ساعة — متاح اللون الأسود والتيتانيوم.',
    images: [
      {
        id: 'img-w1',
        name: 'smartwatch-front.svg',
        url: makeProductSvg('ساعة ألترا برو', 'الواجهة الرئيسية - شاشة AMOLED', '#4338ca', '#7c3aed', '#ffffff'),
      },
      {
        id: 'img-w2',
        name: 'smartwatch-box.svg',
        url: makeProductSvg('محتويات العلبة', 'أستيك إضافي + شاحن مغناطيسي', '#312e81', '#4f46e5', '#a5b4fc'),
      },
    ],
    content: {
      instagram: `وقتك في إيدك بأحدث تكنولوجيا ✨⌚
ساعة ألترا برو الجديدة بشاشة AMOLED فائقة الوضوح وبطارية تكمل معاك حتى 7 أيام!

✅ مقاومة للماء والغبار
✅ مكالمات بلوتوث واضحة جداً
✅ قياس نبض القلب وخطوات الجري

🔥 اطلبها دلوقتي من رسالة الصفحة أو اللينك في البايو 📩

#ساعة_ذكية #عروض_اليوم #تكنولوجيا #تسوق_اونلاين #ساعات`,
      facebook: `⌚ وصلت أخيراً: ساعة ذكية ألترا برو (الجيل التاسع) بمواصفات عالمية!

لو بتدور على ساعة شيك للشغل والرياضة وفيها كل المميزات اللي تحتاجها:
🔹 شاشة AMOLED عالية السطوع حتى في الشمس
🔹 استقبال والرد على المكالمات وإشعارات الواتساب والفيسبوك بالعربي
🔹 بطارية قوية تدوم من 5 إلى 7 أيام استخدام متواصل
🔹 بيجي معاها أستيك رياضي إضافي هدية 🎁

🚚 الدفع عند الاستلام مع حق المعاينة قبل الاستلام.
للطلب ابعتلنا رسالة على الصفحة أو اكتب "مهتم" في التعليقات 👇`,
    },
    published: {
      instagram: true,
      facebook: true,
    },
    createdAt: now,
    updatedAt: now,
  },
  {
    id: 'demo-earbuds-anc',
    name: 'سماعة لاسلكية بعزل ضوضاء ANC',
    notes: 'التركيز في الإعلان على عزل الصوت في المواصلات والمكالمات.',
    images: [
      {
        id: 'img-e1',
        name: 'earbuds-studio.svg',
        url: makeProductSvg('سماعة ANC برو', 'عزل ضوضاء احترافي 40dB', '#0f766e', '#059669', '#ffffff'),
      },
    ],
    content: {
      instagram: `افصل عن الدوشة وعيش مع مزيكتك 🎧✨
سماعة ANC برو بعزل ضوضاء حقيقي وميكروفون نقي جداً للمكالمات!

🔋 30 ساعة تشغيل بالعلبة
⚡ شحن سريع Type-C
🎵 صوت Bass عميق ومجسم

ابعتلنا DM للحجز 📩

#سماعات_بلوتوث #صوتيات #عزل_ضوضاء #عروض`,
      facebook: `🎧 استمتع بصوت نقي وبدون أي دوشة مع سماعة ANC برو اللاسلكية!

مميزات السماعة:
✔️ عزل ضوضاء نشط (ANC) يقلل دوشة الشارع والمواصلات
✔️ 4 ميكروفونات لوضوح تام في المكالمات والاجتماعات
✔️ بطارية تشتغل معاك 6 ساعات متواصل + 24 ساعة إضافية من الباور بانك
✔️ مقاومة للعرق ومناسبة جداً للجيم

اطلبها الآن والدفع عند الاستلام 🚚`,
    },
    published: {
      instagram: false,
      facebook: false,
    },
    createdAt: now,
    updatedAt: now,
  },
  {
    id: 'demo-leather-bag',
    name: 'حقيبة ظهر جلد طبيعي للابتوب 15.6 بوصة',
    notes: 'متاح ألوان: بني هافان وأسود.',
    images: [
      {
        id: 'img-b1',
        name: 'laptop-bag-main.svg',
        url: makeProductSvg('حقيبة لابتوب فاخرة', 'جلد طبيعي معالج ضد الماء', '#9a3412', '#d97706', '#ffffff'),
      },
    ],
    content: {
      instagram: `شياكة الشغل في شنطة واحدة 💼✨
حقيبة اللابتوب الجلدية بتصميم عملي يحمي جهازك ومظهرك في كل اجتماع.

💻 تناسب لابتوب حتى 15.6 بوصة
🔌 منفذ USB خارجي للشحن
🌧️ خامة مقاومة للمياه

متاحة باللون الأسود والبني الهافان.

#حقائب_لابتوب #شياكة #شغل #ستايل`,
      facebook: `💼 الحقيبة العملية الأشيك للشغل والسفر!

حقيبة ظهر مخصصة للابتوب مقاس حتى 15.6 بوصة بخامة جلد طبيعي معالج ضد المطر والخدوش:
🔸 بطانة داخلية مبطنة لحماية اللابتوب من الصدمات
🔸 جيوب متعددة لتنظيم الشاحن والتابلت والأوراق
🔸 منفذ USB جانبي لتوصيل الباور بانك بسهولة
🔸 ظهر مريح ببطانة تهوية للسفر والمشاوير الطويلة

الألوان المتاحة: أسود كلاسيك - بني هافان
شحن سريع لباب البيت 🚚`,
    },
    published: {
      instagram: true,
      facebook: true,
    },
    createdAt: now,
    updatedAt: now,
  },
];

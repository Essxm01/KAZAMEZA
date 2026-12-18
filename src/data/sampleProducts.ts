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
    id: 'demo-granite-cookware',
    name: 'طقم حلل جرانيت أصلي 10 قطع لتجهيز العرايس',
    notes: 'التركيز في البوست على التوزيع المتساوي للحرارة وعدم الالتصاق والضمان.',
    images: [
      {
        id: 'img-k1',
        name: 'granite-set-main.svg',
        url: makeProductSvg('طقم حلل جرانيت', '10 قطع — توزيع حرارة متساوي', '#ea580c', '#c2410c', '#ffffff'),
      },
      {
        id: 'img-k2',
        name: 'granite-set-details.svg',
        url: makeProductSvg('جودة وخامة ممتازة', 'طلاء صحي غير لاصق وآمن تماماً', '#9a3412', '#ea580c', '#fed7aa'),
      },
    ],
    content: {
      instagram: `مطبخك هيفرق 180 درجة مع طقم الحلل الجرانيت الأصلي ✨🍳
خامة تقيلة، توزيع حرارة متساوي، وأكل صحي بأقل دهون!

✅ طلاء جرانيت غير لاصق وسهل التنظيف
✅ أغطية بايركس حراري محكمة
✅ مثالي لتجهيز العرايس والاستخدام اليومي

📩 للطلب ومعرفة السعر ابعتلنا رسالة على الصفحة دلوقتي!

#أدوات_مطبخ #تجهيز_عرايس #طقم_حلل #جرانيت #كزاميزا`,
      facebook: `✨ طقم حلل جرانيت أصلي 10 قطع — شياكة وعملي في كل مطبخ!

لو بتجهزي مطبخك أو بتجددي أدواتك، الطقم ده بيجمع بين المتانة والشكل الشيك:
🔹 خامة عالية الجودة مقاومة للخدش والالتصاق
🔹 توزيع حراري ممتاز يضمن تسوية مظبوطة لكل الأكلات
🔹 سهل التنظيف وآمن تماماً للاستخدام اليومي
🔹 مناسب جداً كهدية أو ضمن جهاز العروسة 🎁

🚚 متاح الشحن لجميع المحافظات.
للطلب والاستفسار ابعتلنا رسالة على الصفحة أو اكتب "السعر" في التعليقات 👇`,
    },
    publishTarget: 'social_store',
    socialPublished: true,
    storePublished: true,
    isPublished: true,
    scheduledAt: null,
    metaStatus: 'scheduled',
    createdAt: now,
    updatedAt: now,
  },
  {
    id: 'demo-titanium-pans',
    name: 'طقم قلايات تيتانيوم 3 مقاسات غير لاصقة',
    notes: 'متاح مقاسات 20 و24 و28 سم — مناسب للقلي والشوي بأقل زيت.',
    images: [
      {
        id: 'img-p1',
        name: 'titanium-pans.svg',
        url: makeProductSvg('طقم قلايات تيتانيوم', '3 مقاسات عملية لكل يوم', '#0f766e', '#059669', '#ffffff'),
      },
    ],
    content: {
      instagram: `وداعاً للالتصاق وأهلاً بالأكل الصحي 🍳✨
طقم القلايات التيتانيوم بـ 3 مقاسات عملية تغطي كل احتياجات مطبخك اليومية!

🔥 تسخين سريع وتوزيع حرارة متساوي
🧽 تنظيف في ثواني بدون مجهود
💪 يد مريحة وعازلة للحرارة

ابعتلنا DM للحجز والطلب 📩

#قلايات #تيتانيوم #أدوات_مطبخ #عروض_المطبخ #كزاميزا`,
      facebook: `🍳 طقم قلايات تيتانيوم 3 قطع بمقاسات عملية تناسب كل وجبة!

مميزات الطقم:
✔️ طبقة تيتانيوم قوية مانعة للالتصاق ومقاومة للخدش
✔️ طهي صحي بأقل كمية زيت أو سمنة
✔️ مقابض مريحة وآمنة وعازلة للحرارة
✔️ 3 مقاسات مختلفة للاستخدام اليومي من الفطار للعشا

اطلبي الطقم دلوقتي من رسائل الصفحة 🚚`,
    },
    publishTarget: 'social_store',
    socialPublished: true,
    storePublished: false,
    isPublished: false,
    scheduledAt: null,
    metaStatus: 'scheduled',
    createdAt: now,
    updatedAt: now,
  },
  {
    id: 'demo-bridal-organizer',
    name: 'طقم منظمات مطبخ وثلاجة أكريليك 6 قطع',
    notes: 'خامة أكريليك شفاف متين آمن للطعام — مناسب لرفايع العرايس.',
    images: [
      {
        id: 'img-o1',
        name: 'acrylic-organizers.svg',
        url: makeProductSvg('منظمات مطبخ أكريليك', 'تنظيم شيك وعملي للمطبخ والثلاجة', '#4338ca', '#6366f1', '#ffffff'),
      },
    ],
    content: {
      instagram: `التنظيم هو سر راحة المطبخ ✨🧊
طقم منظمات الأكريليك الشفاف 6 قطع هيخلي تلاجتك ومطبخك دايماً مرتبين وشيك!

✅ خامة أكريليك شفافة ومتينة
✅ آمنة تماماً لحفظ الطعام
✅ توفر مساحة وتسهل الوصول لكل حاجة

📩 اطلبيه دلوقتي من رسائل الصفحة!

#رفايع_مطبخ #منظمات #تجهيز_عرايس #تنظيم_المطبخ #كزاميزا`,
      facebook: `🧊 نظّمي تلاجتك ودواليب مطبخك بشكل عملي وشيك مع طقم منظمات الأكريليك 6 قطع!

🔸 خامة أكريليك تقيلة وشفافة لرؤية المحتويات بسهولة
🔸 آمنة 100% لحفظ الخضار والفاكهة والبقوليات
🔸 تصميم موفر للمساحة يليق بمطبخ كل عروسة
🔸 سهلة التنظيف والغسيل

متاح التوصيل لباب البيت 🚚 — ابعتلنا رسالة للطلب والاستفسار 👇`,
    },
    publishTarget: 'social',
    socialPublished: false,
    storePublished: false,
    isPublished: false,
    scheduledAt: null,
    metaStatus: 'draft',
    createdAt: now,
    updatedAt: now,
  },
];

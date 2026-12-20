/* ============================================================
   نور الحفظ — إعدادات الربط (Supabase)
   ------------------------------------------------------------
   الديمو شغّال دلوقتي على localStorage بدون أي سيرفر.
   لما يوسف يبعت بيانات مشروع Supabase، حط القيم هنا وبس:

   1) supabaseUrl      = Project URL      (Settings → API)
   2) supabaseAnonKey  = anon public key  (Settings → API)
   3) mode             = 'supabase'

   وبعدها أي شغل يتحوّل للسحابة (حسابات، تلاوات، تقييمات) بدل
   التخزين المحلي. لحد ما القيم تتكتب، الموقع بيفضل ديمو محلي
   وبيقول كده في شاشة الدخول.
   ============================================================ */
window.NOOR_CONFIG = {
  mode: 'demo',                 // 'demo' أو 'supabase'
  supabaseUrl: '',              // مثال: https://xxxxxxxx.supabase.co
  supabaseAnonKey: '',          // مفتاح anon public
  tables: {                     // أسماء الجداول لما نربط
    profiles: 'profiles',
    recitations: 'recitations',
    reviews: 'reviews',
    progress: 'progress'
  }
};

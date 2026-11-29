// Konfigurasi opsional Cloud Supabase untuk MMQA Al-Rifai PWA.
// Saat deploy otomatis via GitHub Pages (.github/workflows/deploy-pwa.yml),
// nilai ini otomatis diisi dari GitHub Secrets (SUPABASE_URL & SUPABASE_ANON_KEY).
// Admin juga dapat mengatur atau menimpa URL/Key langsung dari menu Kontrol Admin -> Tab 6.
window.MMQA_PWA_CONFIG = window.MMQA_PWA_CONFIG || {
  supabaseUrl: "",
  supabaseAnonKey: "",
  appVersion: "1.0.18",
  versionCode: 4
};

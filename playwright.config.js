// اختبارات المتصفح الحقيقي (Chromium): npm run test:browser
const { defineConfig, devices } = require("@playwright/test");

module.exports = defineConfig({
  testDir: "tests/browser",
  timeout: 30000,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["line"], ["html", { open: "never" }]] : "list",
  webServer: {
    command: "node tools/static-server.js 4173",
    url: "http://127.0.0.1:4173/index.html",
    // لا نعيد استخدام سيرفر شغّال: لو البورت مشغول يفشل الاختبار بوضوح بدل أن يختبر كودًا قديمًا
    reuseExistingServer: false,
  },
  use: {
    baseURL: "http://127.0.0.1:4173",
    // مقصود: يمنع كاش الـ Service Worker من التأثير على الاختبارات (فحص الأوفلاين تم يدويًا/بسكربت منفصل)
    serviceWorkers: "block",
    trace: "on-first-retry",
    screenshot: "only-on-failure",
    launchOptions: process.env.KA_CHROMIUM ? { executablePath: process.env.KA_CHROMIUM } : {},
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});

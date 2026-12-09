// اختبارات المتصفح الحقيقي (Chromium): npm run test:browser
const {defineConfig}=require("@playwright/test");
module.exports=defineConfig({testDir:"tests/browser",timeout:30000,retries:process.env.CI?1:0,reporter:process.env.CI?"line":"list",
 webServer:{command:"node tools/static-server.js 4173",url:"http://127.0.0.1:4173/index.html",reuseExistingServer:!process.env.CI},
 use:{baseURL:"http://127.0.0.1:4173",serviceWorkers:"block",launchOptions:process.env.KA_CHROMIUM?{executablePath:process.env.KA_CHROMIUM}:{}},
 projects:[{name:"chromium"}]});

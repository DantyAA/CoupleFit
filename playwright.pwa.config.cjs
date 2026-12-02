const {defineConfig,devices}=require('@playwright/test');
module.exports=defineConfig({testDir:'./pwa-tests',testMatch:'**/*.spec.cjs',reporter:[['list']],use:{serviceWorkers:'allow',trace:'retain-on-failure',screenshot:'only-on-failure'},projects:[{name:'iPhone WebKit',use:{...devices['iPhone 13']}},{name:'Android Chromium',use:{...devices['Pixel 7']}}]});

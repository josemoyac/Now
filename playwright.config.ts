import {defineConfig,devices} from '@playwright/test';
import {randomUUID} from 'node:crypto';

// The isolated test server and Playwright workers inherit this one-run credential.
if(!process.env.DEMO_ADMIN_PASSWORD)process.env.DEMO_ADMIN_PASSWORD=randomUUID();
export default defineConfig({testDir:'./tests/e2e',fullyParallel:false,workers:1,timeout:60000,expect:{timeout:15000},reporter:[['list'],['html',{open:'never'}]],use:{baseURL:'http://localhost:3100',trace:'retain-on-failure',screenshot:'only-on-failure'},projects:[{name:'chromium',use:{...devices['Desktop Chrome'],viewport:{width:1440,height:1000}}}],webServer:{command:'node scripts/e2e-server.mjs',url:'http://localhost:3100',reuseExistingServer:false,timeout:120000}});

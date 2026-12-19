import { chromium } from 'playwright';
import fs from 'node:fs';
const API=process.env.RESTOCK_API_URL || 'http://localhost:8001';
const OUT=process.env.OUT || '../docs/screenshots/after';
const label=process.env.LABEL || 'after';
fs.mkdirSync(OUT,{recursive:true});
async function shot(page,name,full=true){await page.waitForTimeout(400);await page.screenshot({path:`${OUT}/${label}-${name}.png`,fullPage:full});}
async function waitLoaded(page){await page.waitForSelector('.shell',{timeout:15000});await page.waitForTimeout(700);}
async function reset(){const r=await fetch(API+'/api/demo/reset',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});if(!r.ok)throw new Error('reset failed '+r.status);}
async function nav(page,name){await page.getByRole('button',{name,exact:true}).click();await page.waitForTimeout(300);}
async function run(width,height){
  const browser=await chromium.launch({executablePath:process.env.HOME+'/Library/Caches/ms-playwright/chromium-1259/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'});
  const ctx=await browser.newContext({viewport:{width,height}});
  const page=await ctx.newPage();
  const errs=[];page.on('pageerror',e=>errs.push(e.message));page.on('console',m=>{if(m.type()==='error')errs.push('console: '+m.text())});
  await reset();
  await page.goto('http://localhost:3000/');await waitLoaded(page);
  await shot(page,`overview-${width}`);
  await nav(page,'Check my invoice');
  await shot(page,`invoice-empty-${width}`);
  await page.getByRole('button',{name:'Load pre-extracted sample (NOT live AI)',exact:true}).click();
  await page.waitForSelector('text=Review my offer');await page.waitForTimeout(500);
  await shot(page,`invoice-result-${width}`);
  await nav(page,'Review my offer');
  await page.waitForSelector('text=Accept simulated offer');await page.waitForTimeout(500);
  await shot(page,`offer-${width}`);
  await page.getByRole('checkbox').check();
  await nav(page,'Accept simulated offer');
  await page.waitForSelector('text=Simulate distributor payment');await page.waitForTimeout(400);
  await shot(page,`active-${width}`);
  await nav(page,'Simulate distributor payment');
  await page.waitForTimeout(500);
  await nav(page,'7 days');
  await page.waitForTimeout(700);
  await shot(page,`active-days-${width}`);
  await nav(page,'Distributor');
  await page.waitForSelector('text=Recent payments received');await page.waitForTimeout(500);
  await shot(page,`distributor-dashboard-${width}`);
  await nav(page,'Invoices');await shot(page,`distributor-invoices-${width}`);
  await nav(page,'Receivables');await shot(page,`distributor-receivables-${width}`);
  await nav(page,'Payment history');await shot(page,`distributor-payments-${width}`);
  await nav(page,'Lending partner');
  await page.waitForSelector('text=Loan book');await page.waitForTimeout(500);
  await shot(page,`lender-portfolio-${width}`);
  await nav(page,'Assessments');await shot(page,`lender-assessments-${width}`);
  await nav(page,'Fraud alerts');await shot(page,`lender-fraud-${width}`);
  await nav(page,'Repayment collections');await shot(page,`lender-collections-${width}`);
  await nav(page,'Merchant');
  await nav(page,'Restock insights');
  await page.waitForSelector('text=Planning assumptions');await page.waitForTimeout(500);
  await shot(page,`restock-insights-${width}`);
  console.log(width,'errors',JSON.stringify(errs));
  await browser.close();
}
await run(1440,1000);
await run(390,844);

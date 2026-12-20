import { chromium } from 'playwright';
import fs from 'node:fs';
const API=process.env.RESTOCK_API_URL || 'http://localhost:8001';
const WEB=process.env.RESTOCK_WEB_URL || 'http://localhost:3000';
const OUT=process.env.OUT || '../docs/screenshots/after';
const label=process.env.LABEL || 'after';
fs.mkdirSync(OUT,{recursive:true});
async function shot(page,name,full=true){await page.waitForTimeout(450);await page.screenshot({path:`${OUT}/${label}-${name}.png`,fullPage:full});}
async function reset(){const r=await fetch(API+'/api/demo/reset',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});if(!r.ok)throw new Error('reset failed '+r.status);}
async function nav(page,name){await page.getByRole('button',{name,exact:true}).click();await page.waitForTimeout(350);}
async function login(page,kind){
  await page.goto(`${WEB}/login/${kind}`);
  await page.getByRole('button',{name:'Fill demo credentials'}).click();
  await page.getByRole('button',{name:'Sign in',exact:true}).click();
  await page.getByRole('button',{name:'Sign out',exact:true}).waitFor();
  await page.waitForTimeout(700);
}
async function logout(page,kind){
  await page.getByRole('button',{name:'Sign out',exact:true}).click();
  await page.waitForURL(new RegExp(`/login/${kind}$`));
}
async function run(width,height){
  const browser=await chromium.launch({executablePath:process.env.HOME+'/Library/Caches/ms-playwright/chromium-1259/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'});
  const ctx=await browser.newContext({viewport:{width,height}});
  const page=await ctx.newPage();
  const errs=[];page.on('pageerror',e=>errs.push(e.message));page.on('console',m=>{if(m.type()==='error')errs.push('console: '+m.text())});
  await reset();
  await page.goto(`${WEB}/login/merchant`);await shot(page,`login-${width}`);
  await login(page,'merchant');
  await page.getByText('90 days of synthetic settlement history').waitFor();
  await shot(page,`overview-${width}`);
  await nav(page,'Invoice intelligence');
  await shot(page,`invoice-empty-${width}`);
  await page.getByRole('button',{name:'Load pre-extracted sample (NOT live AI)',exact:true}).click();
  await page.getByRole('button',{name:'Review my offer'}).waitFor();
  await page.waitForTimeout(500);
  await shot(page,`invoice-result-${width}`);
  await nav(page,'Review my offer');
  await page.getByRole('heading',{name:'Request financing approval'}).waitFor();await page.waitForTimeout(500);
  await shot(page,`offer-request-${width}`);
  await page.getByLabel('Note for lender').fill('Medicine stock for the next two weeks');
  await page.getByRole('button',{name:'Submit financing request'}).click();
  await page.getByRole('heading',{name:'Your financing requests'}).waitFor();await page.waitForTimeout(400);
  await shot(page,`merchant-requests-${width}`);
  await logout(page,'merchant');
  await login(page,'lender');
  await page.getByRole('heading',{name:'Pending approvals'}).waitFor();
  await shot(page,`lender-portfolio-${width}`);
  await nav(page,'Approval queue');
  await page.getByRole('heading',{name:'Financing approval queue'}).waitFor();
  await shot(page,`lender-queue-${width}`);
  await page.getByLabel(/Lender note for/).fill('Stock need verified');
  await page.getByRole('button',{name:'Approve request'}).click();
  await page.getByRole('status').filter({hasText:'approved.'}).waitFor();await page.waitForTimeout(400);
  await shot(page,`lender-queue-approved-${width}`);
  await nav(page,'Activity');
  await page.getByRole('heading',{name:'Latest shared actions'}).waitFor();await page.waitForTimeout(300);
  await shot(page,`lender-activity-${width}`);
  await logout(page,'lender');
  await login(page,'merchant');
  await nav(page,'Financing requests');
  await page.getByRole('button',{name:'Review approved offer'}).click();
  await page.locator('.notice.success').filter({hasText:'Approved by'}).waitFor();await page.waitForTimeout(400);
  await shot(page,`offer-approved-${width}`);
  await page.getByRole('checkbox').check();
  await page.getByRole('button',{name:'Accept simulated offer'}).click();
  await page.getByRole('button',{name:'Simulate distributor payment',exact:true}).waitFor();await page.waitForTimeout(500);
  await shot(page,`active-${width}`);
  await page.getByRole('button',{name:'Simulate distributor payment',exact:true}).click();
  await page.getByRole('button',{name:'Payment simulated',exact:true}).waitFor();
  await page.getByRole('button',{name:'7 days',exact:true}).click();
  await page.waitForTimeout(700);
  await shot(page,`active-days-${width}`);
  await nav(page,'Restock insights');
  await page.waitForSelector('text=Planning assumptions');await page.waitForTimeout(500);
  await shot(page,`restock-insights-${width}`);
  await logout(page,'merchant');
  await login(page,'distributor');
  await page.getByRole('heading',{name:'Recent payments received',exact:true}).waitFor();
  await shot(page,`distributor-dashboard-${width}`);
  await page.getByLabel('Distributor note for lender').fill('Two cartons dispatched to the clinic');
  await page.getByRole('button',{name:'Send update to lender'}).click();
  await page.getByText('Update sent.',{exact:false}).waitFor();await page.waitForTimeout(400);
  await page.getByRole('button',{name:'Send update to lender'}).scrollIntoViewIfNeeded();
  await shot(page,`distributor-update-${width}`);
  await nav(page,'Invoices');await shot(page,`distributor-invoices-${width}`);
  await nav(page,'Receivables');await shot(page,`distributor-receivables-${width}`);
  await nav(page,'Payment history');await shot(page,`distributor-payments-${width}`);
  await logout(page,'distributor');
  await login(page,'lender');
  await nav(page,'Assessments');await shot(page,`lender-assessments-${width}`);
  await nav(page,'Fraud alerts');await shot(page,`lender-fraud-${width}`);
  await nav(page,'Repayment collections');await shot(page,`lender-collections-${width}`);
  await nav(page,'Activity');
  await page.locator('.actrow').filter({hasText:'Two cartons dispatched to the clinic'}).first().waitFor();
  await shot(page,`lender-activity-distributor-${width}`);
  const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth);
  console.log(width,'overflow',overflow,'errors',JSON.stringify(errs));
  await browser.close();
}
const onlyWidth=process.env.SCREEN_WIDTH ? Number(process.env.SCREEN_WIDTH) : null;
if(onlyWidth) await run(onlyWidth,onlyWidth===390?844:1000);
else { await run(1440,1000); await run(390,844); }

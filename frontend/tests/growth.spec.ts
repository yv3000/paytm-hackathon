import {test,expect,type Page} from '@playwright/test';

async function login(page:Page,email:string,role='merchant'){
  await page.goto('/login/'+role);
  await page.getByLabel('Email',{exact:true}).fill(email+'@restock.demo');
  await page.getByLabel('Password',{exact:true}).fill('Restock@123');
  await page.getByRole('button',{name:'Sign in',exact:true}).click();
  await expect(page.getByRole('button',{name:'Sign out',exact:true})).toBeVisible();
}
test('merchant savings and product inventory work on desktop and mobile',async({page})=>{
  await login(page,'merchant');
  await page.getByRole('button',{name:'Business services',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Put your next rupee to work.'})).toBeVisible();
  await page.getByRole('button',{name:'Save demo plan',exact:true}).click();
  await expect(page.getByRole('button',{name:'Cancel & release budget'})).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button',{name:'Cancel & release budget'})).toBeVisible();
  await page.getByRole('button',{name:'Cancel & release budget'}).click();
  await expect(page.getByRole('button',{name:'Cancel & release budget'})).toHaveCount(0);
  await page.getByRole('button',{name:'Restock insights',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Know what to restock next.'})).toBeVisible();
  const product=page.locator('article').filter({hasText:'Paracetamol'});
  await product.getByRole('button',{name:'Update stock & sales'}).click();
  await page.getByLabel('Current stock',{exact:true}).fill('40');
  await page.getByLabel('Daily units sold, oldest first').fill('12, 12, 12, 12, 12, 12, 12');
  await page.getByRole('button',{name:'Save & recalculate'}).click();
  await expect(page.getByRole('heading',{name:'Update Paracetamol 500 mg'})).toHaveCount(0);
  await product.getByRole('button',{name:'Plan restock',exact:true}).click();
  await expect(product.getByRole('button',{name:'Simulate receipt'})).toBeVisible();
  await product.getByRole('button',{name:'Simulate receipt'}).click();
  await expect(product.getByRole('button',{name:'Simulate receipt'})).toHaveCount(0);
  await page.screenshot({path:'test-results/inventory-desktop.png',fullPage:true});
  await page.setViewportSize({width:390,height:844});
  await expect(page.getByRole('heading',{name:'Know what to restock next.'})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBeTruthy();
  await page.screenshot({path:'test-results/inventory-mobile.png'});
  await product.scrollIntoViewIfNeeded();
  await expect(product.getByRole('heading',{name:'Paracetamol 500 mg'})).toBeVisible();
  await page.screenshot({path:'test-results/inventory-mobile-product.png'});
});
test('peer offer reaches borrower and lender and completes repayment',async({browser})=>{
  const source=await browser.newPage(),borrower=await browser.newPage(),lender=await browser.newPage();
  try{
    await login(source,'merchant');
    await source.getByRole('button',{name:'Peer lending',exact:true}).click();
    await source.getByRole('button',{name:'Create demo offer'}).click();
    await expect(source.locator('.tag').filter({hasText:/^offered$/}).first()).toBeVisible();
    await login(borrower,'merchant2');
    await borrower.getByRole('button',{name:'Peer lending',exact:true}).click();
    await borrower.getByRole('button',{name:'Accept these terms'}).first().click();
    await expect(borrower.locator('.tag').filter({hasText:/^pending review$/}).first()).toBeVisible();
    await login(lender,'lender','lender');
    await lender.getByRole('button',{name:'Peer lending',exact:true}).click();
    await lender.getByRole('button',{name:'Approve demo funding'}).first().click();
    await expect(lender.locator('.tag').filter({hasText:/^funded$/}).first()).toBeVisible();
    await borrower.getByRole('button',{name:'Refresh',exact:true}).click();
    await borrower.getByRole('button',{name:/Repay .* in demo/}).first().click();
    await expect(borrower.locator('.tag').filter({hasText:/^repaid$/}).first()).toBeVisible();
    await source.getByRole('button',{name:'Refresh',exact:true}).click();
    await expect(source.locator('.tag').filter({hasText:/^repaid$/}).first()).toBeVisible();
  }finally{await source.close();await borrower.close();await lender.close();}
});

test('switching growth tabs preserves the correct screen data',async({page})=>{
  const errors:string[]=[];
  page.on('pageerror',error=>errors.push(error.message));
  await login(page,'merchant');
  for(let i=0;i<3;i++){
    await page.getByRole('button',{name:'Business services',exact:true}).click();
    await expect(page.getByRole('heading',{name:'Your saved plans'})).toBeVisible();
    await page.getByRole('button',{name:'Peer lending',exact:true}).click();
    await expect(page.getByRole('heading',{name:'Create a peer offer'})).toBeVisible();
  }
  expect(errors).toEqual([]);
});

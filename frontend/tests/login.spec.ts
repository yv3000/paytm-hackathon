import {test,expect} from '@playwright/test';
for(const kind of ['merchant','distributor','lender']){
 test(`${kind} demo login and logout`,async({page})=>{
  await page.goto(`/login/${kind}`);
  await page.getByRole('button',{name:'Fill demo credentials'}).click();
  await page.getByLabel('Password',{exact:true}).fill('incorrect');
  await page.getByRole('button',{name:'Sign in',exact:true}).click();
  await expect(page.getByRole('alert').filter({hasText:'Demo email or password'})).toContainText('incorrect');
  await page.getByRole('button',{name:'Fill demo credentials'}).click();
  await page.getByRole('button',{name:'Sign in',exact:true}).click();
  await expect(page.getByRole('button',{name:'Sign out',exact:true})).toBeVisible();
  if(kind==='lender')await expect(page.getByRole('heading',{name:'Merchant & distributor activity'})).toBeVisible();
  await page.getByRole('button',{name:'Sign out',exact:true}).click();
  await expect(page).toHaveURL(new RegExp(`/login/${kind}$`));
 });
}

const {test,expect}=require('@playwright/test');
test.use({baseURL:'http://127.0.0.1:5173'});
test('2D preview loads without old 3D assets and retains health entry',async({page})=>{const requests=[];page.on('request',r=>{if(/\.(glb|vrm)(\?|$)/i.test(r.url()))requests.push(r.url())});await page.goto('/game/');await expect(page.locator('#game canvas')).toBeVisible();await expect(page.getByRole('link',{name:'健康手帐'})).toHaveAttribute('href','../index.html');expect(requests).toEqual([])});

const {test,expect}=require('@playwright/test');
test.use({baseURL:'http://127.0.0.1:5173'});

test('art rebuild page does not load the game or expose its inactive controls',async({page})=>{
 const gameRequests=[];
 page.on('request',request=>{if(/\/game\/world\.js(?:\?|$)|\.(?:vrm|glb)(?:\?|$)/i.test(request.url()))gameRequests.push(request.url());});
 await page.goto('/game/');
 await expect(page.getByText('美术概念图 · 非游戏截图')).toBeVisible();
 await expect(page.getByRole('link',{name:'打开健康手帐'})).toHaveAttribute('href','../index.html');
 await expect(page.getByRole('link',{name:'进入开发预览'})).toHaveAttribute('href','?playtest=1');
 await expect(page.getByRole('button',{name:'摸摸'})).toHaveCount(0);
 await expect(page.locator('#world')).toHaveJSProperty('inert',true);
 expect(gameRequests).toEqual([]);
});

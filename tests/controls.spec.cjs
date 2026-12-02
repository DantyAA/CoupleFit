const {test,expect}=require('@playwright/test');
test.use({baseURL:'http://127.0.0.1:5173'});
test('movement input interrupts a care animation without waiting for it to finish',async({page})=>{
 test.setTimeout(90000);
 await page.goto('/game/?playtest=1');
 await expect(page.locator('body')).toHaveAttribute('data-ready','true',{timeout:60000});
 await page.locator('#pet-button').click();
 await expect.poll(()=>page.evaluate(()=>window.CoupleFitPreview.getState().save.pet.interactions),{intervals:[50],timeout:10000}).toBe(1);
 const start=await page.evaluate(()=>window.CoupleFitPreview.getState().world.player.position);
 await page.keyboard.down('d');
 await expect.poll(()=>page.evaluate(p=>{const q=window.CoupleFitPreview.getState().world.player.position;return Math.hypot(q[0]-p[0],q[2]-p[2]);},start),{intervals:[50],timeout:1400}).toBeGreaterThan(.12);
 await page.keyboard.up('d');
});

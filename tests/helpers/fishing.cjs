const {expect}=require('@playwright/test');
const {clickGameWorld}=require('./game-world-point.cjs');
/** Open the real bank action, not the hidden legacy button or its onclick. */
async function openPondInteraction(page){
 await expect.poll(()=>page.evaluate(()=>new Promise(resolve=>{const c=window.CoupleFit2D.game.scene.getScene('farm').cameras.main,x=c.scrollX,y=c.scrollY;requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(Math.hypot(c.scrollX-x,c.scrollY-y)<1)));})),{timeout:8000}).toBe(true);
 await clickGameWorld(page,1480,630);
 await expect(page.locator('[data-context-action="fish"]')).toBeVisible();
 await page.locator('[data-context-action="fish"]').click();
}
module.exports={openPondInteraction};

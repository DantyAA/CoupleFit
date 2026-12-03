const {openGameMenuAction}=require('./helpers/game-world-point.cjs');
const {test,expect}=require('@playwright/test');
test.use({baseURL:'http://127.0.0.1:5173'});
test('a pet action remains successful when the subsequent scene refresh throws',async({page})=>{
 await page.goto('/game/');await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.getState().player))).toBe(true);
 await page.locator('#pet-room').click();
 await page.evaluate(()=>{const scene=window.CoupleFit2D.game.scene.getScene('farm');scene.originalDrawPlots=scene.drawPlots;scene.drawPlots=()=>{throw Error('synthetic rendering failure')}});
 try{
  await page.getByRole('button',{name:'轻轻摸摸'}).click();
  await expect(page.getByRole('region',{name:'团团的陪伴记录'})).toContainText('相伴 1 次');
  await expect(page.getByText('团团收到了你的温柔抚摸。')).toBeVisible();
  expect(await page.evaluate(()=>window.CoupleFit2D.getState().save.pet.interactions)).toBe(1);
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('couplefit-farm-calendar-v3')).pet.interactions)).toBe(1);
 }finally{await page.evaluate(()=>{const scene=window.CoupleFit2D.game.scene.getScene('farm');scene.drawPlots=scene.originalDrawPlots})}
});
test('a cooked dish remains successful when the subsequent scene refresh throws',async({page})=>{
 const old={schemaVersion:2,revision:4,inventory:{carrotSeed:6,strawberrySeed:3,pumpkinSeed:2,carrot:2,strawberry:0,pumpkin:0},plots:{},pet:{affection:0,interactions:0,lastAction:null},calendar:{year:1,season:'spring',day:1}};
 await page.addInitScript(v=>localStorage.setItem('couplefit-farm-calendar-v2',JSON.stringify(v)),old);
 await page.goto('/game/');await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.getState().player))).toBe(true);
 await openGameMenuAction(page,'kitchen');
 await page.evaluate(()=>{const scene=window.CoupleFit2D.game.scene.getScene('farm');scene.originalDrawPlots=scene.drawPlots;scene.drawPlots=()=>{throw Error('synthetic rendering failure')}});
 try{
  await page.getByRole('button',{name:'制作胡萝卜汤'}).click();
  await expect(page.getByRole('status').filter({hasText:'胡萝卜汤做好了'})).toBeVisible();
  const state=await page.evaluate(()=>JSON.parse(localStorage.getItem('couplefit-farm-calendar-v3')));
  expect(state.dishes.carrot_soup).toBe(1);expect(state.inventory.carrot).toBe(0);
 }finally{await page.evaluate(()=>{const scene=window.CoupleFit2D.game.scene.getScene('farm');scene.drawPlots=scene.originalDrawPlots})}
});

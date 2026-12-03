const {test,expect}=require('@playwright/test');
const {readyGame}=require('./helpers/game-world-point.cjs');
const url=process.env.CF_GAME_TEST_URL||'http://127.0.0.1:5173/game/';

test('account pet growth discards the old result on switching, signing out and closing',async({page})=>{
  await page.goto(url);
  await readyGame(page);
  await page.evaluate(async()=>{
    const {openPetRoom}=await import('/game/pet-room.mjs');
    const save=window.CoupleFit2D.getState().save;
    const listeners=new Set(), reads=[];
    window.accountGrowthTest={
      readCount:()=>reads.length,
      invalidate:()=>{for(const listener of listeners)listener();},
      finish:(index,name)=>reads[index]({status:'ready',profile:{
        name,level:2,xp:38,stage:'growing',scarf:true,keepsake:false
      }}),
      listenerCount:()=>listeners.size,
    };
    openPetRoom({
      state:{schemaVersion:1,revision:save.revision,inventory:save.inventory,dishes:save.dishes,plots:save.plots,pet:save.pet},
      healthPetSource:{
        subscribe(listener){listeners.add(listener);return ()=>listeners.delete(listener);},
        read(){return new Promise(resolve=>reads.push(resolve));},
      },
    });
  });
  const view=page.getByRole('region',{name:'云端猫咪成长'});
  const show=view.getByRole('button',{name:'显示云端成长'});
  const status=view.getByRole('status');
  expect(await page.evaluate(()=>window.accountGrowthTest.readCount())).toBe(0);

  await show.click();
  await expect(status).toContainText('正在读取');
  await page.evaluate(()=>{
    window.accountGrowthTest.invalidate();
    window.accountGrowthTest.finish(0,'旧账号的猫');
  });
  await expect(status).toContainText('账号已变化');
  await expect(view.getByText('旧账号的猫',{exact:false})).toHaveCount(0);

  await show.click();
  await page.evaluate(()=>window.accountGrowthTest.finish(1,'当前账号的猫'));
  await expect(status).toContainText('当前账号的猫');
  await expect(status).toContainText('已获得围巾');
  await page.evaluate(()=>window.accountGrowthTest.invalidate());
  await expect(view.getByText('当前账号的猫',{exact:false})).toHaveCount(0);

  await show.click();
  await page.getByRole('button',{name:'关闭宠物照护'}).click();
  await page.evaluate(()=>window.accountGrowthTest.finish(2,'离开后返回的猫'));
  expect(await page.evaluate(()=>window.accountGrowthTest.listenerCount())).toBe(0);
  await expect(view).toHaveCount(0);
});

const {test,expect} = require('@playwright/test');
const {readyGame} = require('./helpers/game-world-point.cjs');
const url = process.env.CF_GAME_TEST_URL || 'http://127.0.0.1:5173/game/';

test('room refresh waits for care and keeps only the latest complete farm view', async ({page}) => {
  await page.goto(url);
  await readyGame(page);
  await page.evaluate(async () => {
    const {openPetRoom}=await import('/game/pet-room.mjs');
    const actions=[];
    let pending;
    function snapshot(revision,{carrot=1,strawberry=1,ripe=false}={}){
      return {
        schemaVersion:1,revision,
        inventory:{carrotSeed:6,strawberrySeed:3,pumpkinSeed:2,carrot,strawberry,pumpkin:0},
        dishes:{carrot_soup:0,strawberry_jam:0},
        plots:ripe?{'tile-10-15':{crop:'carrot',watered:2,wateredToday:false}}:{},
        pet:{affection:revision-1,interactions:revision>1?1:0,lastAction:revision>1?'play':null},
      };
    }
    const room=openPetRoom({
      state:snapshot(1),
      memoryJournal:{load:()=>({revision:0,saved:[],observed:[]})},
      onAction(...args){
        actions.push(args);
        return new Promise((resolve,reject)=>{pending={resolve,reject};});
      },
    });
    window.petRoomRefreshFixture={
      room,snapshot,actions,
      finishPlay(){pending.resolve(snapshot(2));},
      rejectGift(){pending.reject(new Error('照护未保存，收获已变化。'));},
    };
  });
  const giftSelect=page.getByLabel('选择农场礼物');
  const giftButton=page.getByRole('button',{name:'送收获礼物'});
  const bond=page.getByRole('region',{name:'团团的陪伴记录'});
  const gardenMemory=page.getByRole('button',{name:'保存这个瞬间：菜园的新芽'});
  await giftSelect.selectOption('carrot');
  await expect(gardenMemory).toBeDisabled();
  await page.getByRole('button',{name:'陪团团玩'}).click();
  expect(await page.evaluate(()=>{
    const {room,snapshot}=window.petRoomRefreshFixture;
    return [room.refresh(snapshot(2,{carrot:2})),room.refresh(snapshot(3,{carrot:3,ripe:true})),room.refresh(snapshot(2))];
  })).toEqual([true,true,false]);
  await expect(bond).toContainText('亲密 0 / 100');
  await expect(giftSelect.locator('option[value="carrot"]')).toHaveText('胡萝卜 · 1 个');
  await page.evaluate(()=>window.petRoomRefreshFixture.finishPlay());
  await expect(bond).toContainText('亲密 2 / 100');
  await expect(gardenMemory).toBeEnabled();
  await expect(giftSelect).toHaveValue('carrot');
  await expect(giftSelect.locator('option[value="carrot"]')).toHaveText('胡萝卜 · 3 个');
  await expect(page.getByRole('status').filter({hasText:'你陪团团玩了一会儿。'})).toBeVisible();
  await expect(page.getByRole('button',{name:'拨动小布球'})).toBeVisible();

  await giftButton.press('Enter');
  expect(await page.evaluate(()=>{
    const {room,snapshot,actions}=window.petRoomRefreshFixture;
    return {
      actions,
      refreshed:[
        room.refresh(snapshot(4,{carrot:0,strawberry:2})),
        room.refresh(snapshot(5,{carrot:0,strawberry:3})),
        room.refresh({...snapshot(6),dishes:{carrot_soup:0}}),
      ],
    };
  })).toEqual({actions:[['play',undefined],['gift','carrot']],refreshed:[true,true,false]});
  await expect(giftSelect).toHaveValue('carrot');
  await page.evaluate(()=>window.petRoomRefreshFixture.rejectGift());
  await expect(page.getByRole('status').filter({hasText:'照护未保存，收获已变化。'})).toBeVisible();
  await expect(bond).toContainText('亲密 4 / 100');
  await expect(giftSelect).toHaveValue('');
  await expect(giftSelect.locator('option[value="strawberry"]')).toHaveText('草莓 · 3 个');
  await expect(giftButton).toBeDisabled();
  await expect(giftSelect).toBeFocused();
  await expect(gardenMemory).toBeDisabled();
  await page.getByRole('button',{name:'关闭宠物照护'}).click();
  expect(await page.evaluate(()=>{
    const {room,snapshot}=window.petRoomRefreshFixture;
    return room.refresh(snapshot(6));
  })).toBe(false);
});

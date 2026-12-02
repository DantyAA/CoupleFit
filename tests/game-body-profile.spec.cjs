const {test,expect}=require('@playwright/test');
test.use({baseURL:'http://127.0.0.1:5173'});
test('both avatars update independently from locally entered measurements and persist',async({page})=>{
 await page.goto('/game/');await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D?.getState().player)).not.toBeNull();
 await page.locator('#body-profile').click();const dialog=page.locator('.body-profile-dialog');
 const self=dialog.locator('form[data-role=self]'),partner=dialog.locator('form[data-role=partner]');
 await self.locator('[name=heightCm]').fill('170');await self.locator('[name=weightKg]').fill('110');await self.locator('button[type=submit]').click();
 await partner.locator('[name=heightCm]').fill('165');await partner.locator('[name=weightKg]').fill('45');await partner.locator('button[type=submit]').click();
 await dialog.locator('[data-close]').click();
 await expect.poll(()=>page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('farm');return [s.selfBodyLayer?.displayWidth,s.partnerBodyLayer?.displayWidth]})).toEqual([expect.any(Number),expect.any(Number)]);
 const result=await page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('farm');return {self:s.selfBodyLayer.displayWidth,partner:s.partnerBodyLayer.displayWidth,head:s.player.displayWidth}});
 expect(result.self).toBeGreaterThan(result.head);expect(result.partner).toBeLessThan(result.head);expect(result.head).toBeCloseTo(105);
 await page.reload();await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D?.game.scene.getScene('farm').selfBodyLayer?.displayWidth)).toBeGreaterThan(105);
 await page.locator('#body-profile').click();const selfAgain=page.locator('.body-profile-dialog form[data-role=self]');await selfAgain.locator('[data-clear]').click();await selfAgain.locator('button[type=submit]').click();await page.locator('.body-profile-dialog [data-close]').click();
 await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D.game.scene.getScene('farm').selfBodyLayer))).toBe(false);
 expect(await page.evaluate(()=>Boolean(window.CoupleFit2D.game.scene.getScene('farm').partnerBodyLayer))).toBe(true);
});
test('body proportions follow walk animation and return to idle without changing head width',async({page})=>{
 await page.addInitScript(()=>localStorage.setItem('couplefit-body-profiles-v1',JSON.stringify({schemaVersion:1,self:{heightCm:170,weightKg:110},partner:{heightCm:null,weightKg:null}})));
 await page.goto('/game/');await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D?.game.scene.getScene('farm').selfBodyLayer?.displayWidth)).toBeGreaterThan(105);
 await page.keyboard.down('ArrowRight');await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').selfBodyLayer?.texture.key)).toBe('male-walk');
 const sizes=await page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('farm');return{head:s.walkSprite.displayWidth,body:s.selfBodyLayer.displayWidth}});expect(sizes.head).toBeCloseTo(105);expect(sizes.body).toBeGreaterThan(sizes.head);
 await page.keyboard.up('ArrowRight');await expect.poll(()=>page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('farm');return [s.player.texture.key,s.selfBodyLayer?.texture.key]})).toEqual(['male-idle-side','male-idle-side']);
});
test('another tab updates local avatar proportions without a reload',async({page,context})=>{
 await page.goto('/game/');await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D?.getState().player)).not.toBeNull();
 const other=await context.newPage();await other.goto('/game/');await expect.poll(()=>other.evaluate(()=>window.CoupleFit2D?.getState().player)).not.toBeNull();
 await other.locator('#body-profile').click();const form=other.locator('.body-profile-dialog form[data-role=self]');await form.locator('[name=heightCm]').fill('170');await form.locator('[name=weightKg]').fill('110');await form.locator('button[type=submit]').click();
 await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').selfBodyLayer?.displayWidth)).toBeGreaterThan(105);await other.close();
});
test('opening a panel during movement preserves facing and both body layers',async({page})=>{
 await page.addInitScript(()=>localStorage.setItem('couplefit-body-profiles-v1',JSON.stringify({schemaVersion:1,self:{heightCm:170,weightKg:110},partner:{heightCm:165,weightKg:45}})));
 await page.goto('/game/');await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.game.scene.getScene('farm').partnerBodyLayer?.visible))).toBe(true);
 await page.keyboard.down('ArrowUp');await expect.poll(()=>page.evaluate(()=>window.CoupleFit2D.game.scene.getScene('farm').walkSprite?.anims.currentAnim?.key)).toBe('walk-male-back');
 await page.locator('#help').click();
 await expect.poll(()=>page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('farm');return {texture:s.player.texture.key,visible:s.selfBodyLayer?.visible,bodyTexture:s.selfBodyLayer?.texture.key,partnerVisible:s.partnerBodyLayer?.visible}})).toEqual({texture:'male-idle-back',visible:true,bodyTexture:'male-idle-back',partnerVisible:true});
 await page.keyboard.up('ArrowUp');await page.locator('#close').click();
 await expect.poll(()=>page.evaluate(()=>{const s=window.CoupleFit2D.game.scene.getScene('farm');return [s.player.texture.key,s.selfBodyLayer?.visible,s.partnerBodyLayer?.visible]})).toEqual(['male-idle-back',true,true]);
});

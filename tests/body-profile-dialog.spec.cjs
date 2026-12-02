const {test, expect} = require('@playwright/test');

async function openEditor(page) {
  await page.goto('http://127.0.0.1:5173/');
  await page.evaluate(async () => {
    localStorage.clear();
    const {createBodyProfiles} = await import('/game/body-profile.mjs');
    const {openBodyProfileDialog} = await import('/game/body-profile-dialog.mjs');
    window.changes = []; window.closes = 0;
    window.editor = openBodyProfileDialog({repository: createBodyProfiles(), onChange: (state, role) => window.changes.push({state, role}), onClose: () => window.closes++});
  });
}

test('independent edits, validation, clearing and close do not touch other storage', async ({page}) => {
  await openEditor(page);
  await page.evaluate(() => localStorage.setItem('couplefit-health-data', 'private untouched'));
  const dialog = page.getByRole('dialog', {name: '人物体型资料'});
  const self = dialog.locator('form[data-role="self"]');
  const partner = dialog.locator('form[data-role="partner"]');
  await self.getByLabel('身高（厘米）').fill('170');
  await self.getByLabel('体重（公斤）').fill('oops');
  await self.getByRole('button', {name: '保存我的资料'}).click();
  await expect(self.locator('.feedback')).toContainText('有效数字');
  await expect(self.getByLabel('体重（公斤）')).toHaveValue('oops');
  await expect.poll(() => page.evaluate(() => window.changes.length)).toBe(0);
  await self.getByLabel('体重（公斤）').fill('70');
  await self.getByRole('button', {name: '保存我的资料'}).click();
  await partner.getByLabel('身高（厘米）').fill('160');
  await partner.getByLabel('体重（公斤）').fill('60');
  await partner.getByRole('button', {name: '保存伴侣资料'}).click();
  await self.getByRole('button', {name: '清空'}).click();
  await self.getByRole('button', {name: '保存我的资料'}).click();
  const stored = await page.evaluate(() => ({profile: JSON.parse(localStorage.getItem('couplefit-body-profiles-v1')), other: localStorage.getItem('couplefit-health-data'), changes: window.changes.length}));
  expect(stored.profile.self).toEqual({heightCm: null, weightKg: null});
  expect(stored.profile.partner).toEqual({heightCm: 160, weightKg: 60});
  expect(stored.other).toBe('private untouched'); expect(stored.changes).toBe(3);
  await dialog.getByRole('button', {name: '关闭人物体型资料'}).click();
  await expect.poll(() => page.evaluate(() => window.closes)).toBe(1);
  await expect(dialog).toHaveCount(0);
});

test('invalid and unreadable saves retain raw data and never claim success', async ({page}) => {
  await openEditor(page);
  const dialog = page.getByRole('dialog', {name: '人物体型资料'});
  const self = dialog.locator('form[data-role="self"]');
  await self.getByLabel('身高（厘米）').fill('251');
  await self.getByRole('button', {name: '保存我的资料'}).click();
  await expect(self.locator('.feedback')).toContainText('50–250');
  await expect(self.getByLabel('身高（厘米）')).toHaveValue('251');
  await page.evaluate(() => localStorage.setItem('couplefit-body-profiles-v1', '{broken'));
  await self.getByLabel('身高（厘米）').fill('170');
  await self.getByRole('button', {name: '保存我的资料'}).click();
  await expect(self.locator('.feedback')).toContainText('损坏');
  expect(await page.evaluate(() => localStorage.getItem('couplefit-body-profiles-v1'))).toBe('{broken');
  expect(await page.evaluate(() => window.changes.length)).toBe(0);
  await page.keyboard.press('Escape');
  await expect.poll(() => page.evaluate(() => window.closes)).toBe(1);
});

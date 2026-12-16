const { test, expect } = require('@playwright/test');

test('mobile pages keep scale while controls and scroll areas work', async ({ page, browserName }) => {
  await page.route('https://**/*', route => route.abort());
  for (const path of ['/index.html', '/assessment.html', '/assistant.html', '/assistant.html?solo=1', '/design-previews/realtime-feedback.html']) {
    await page.goto(path);
    await expect(page.locator('meta[name=viewport]')).toHaveAttribute('content', /minimum-scale=1,maximum-scale=1,user-scalable=no/);
    const result = await page.evaluate(() => {
      const field = document.createElement('textarea');
      const area = document.createElement('div');
      area.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:200px;overflow:auto;z-index:999999';
      field.style.height = '600px';
      area.append(field);
      document.body.append(area);
      field.focus();
      area.scrollTop = 60;
      return [getComputedStyle(document.body).touchAction, getComputedStyle(field).fontSize,
        document.activeElement === field, area.scrollTop,
        document.dispatchEvent(new Event('gesturestart', {cancelable:true}))];
    });
    expect(result).toEqual(['pan-x pan-y', '16px', true, 60, false]);
    if (browserName === 'chromium') {
      const client = await page.context().newCDPSession(page);
      await client.send('Input.synthesizePinchGesture', {x:150,y:150,scaleFactor:1.8,gestureSourceType:'touch'});
      await client.detach();
    }
    expect(await page.evaluate(() => visualViewport.scale)).toBeCloseTo(1, 2);
  }
});

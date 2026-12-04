const {test,expect}=require('@playwright/test');
const http=require('node:http');
const fs=require('node:fs/promises');
const path=require('node:path');
const root=path.resolve(__dirname,'../dist');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png'};
async function staticServer(){
 const server=http.createServer(async(req,res)=>{
  try{
   let pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
   if(pathname.endsWith('/'))pathname+='index.html';
   const file=path.resolve(root,'.'+pathname);
   if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return}
   let body=await fs.readFile(file);
   if(server.badUpdate && pathname==='/sw.js'){
    let source=body.toString();
    source=source.replace(/^const C = .*; \/\/ BUILD_CACHE_NAME$/m,"const C = 'couplefit-shell-invalid-test'; // BUILD_CACHE_NAME");
    source=source.replace(/^const appShell = (.*); \/\/ BUILD_PRECACHE$/m,(_line,json)=>`const appShell = ${JSON.stringify([...JSON.parse(json),'./missing-test-asset.webp'])}; // BUILD_PRECACHE`);
    body=Buffer.from(source);
   }
   res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});res.end(body);
  }catch{res.writeHead(404).end()}
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 return server;
}

async function waitForFarm(page){
  // Phaser preloads its textures after the HTML document has loaded.
  await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.getState().player)),{timeout:30000}).toBe(true);
}

test('built health shell and game load after the server disconnects without caching private requests',async({page})=>{
 test.setTimeout(90000);
 const server=await staticServer();const origin=`http://127.0.0.1:${server.address().port}`;let stopped=false;
 try{
  await page.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
  await page.goto(origin+'/');
  await page.evaluate(()=>navigator.serviceWorker.ready);
  await page.reload();
  await expect.poll(()=>page.evaluate(()=>Boolean(navigator.serviceWorker.controller))).toBe(true);
  const cacheInfo=await page.evaluate(async()=>{
   const keys=await caches.keys(),key=keys.find(k=>k.startsWith('couplefit-shell-'));
   const entries=await (await caches.open(key)).keys();return {key,urls:entries.map(r=>new URL(r.url).pathname)};
  });
  expect(cacheInfo.key).toMatch(/^couplefit-shell-[0-9a-f]{16}$/);
  expect(cacheInfo.urls).toContain('/index.html');expect(cacheInfo.urls).toContain('/game/index.html');
  expect(cacheInfo.urls.some(url=>url.endsWith('.webp'))).toBe(true);
  await page.evaluate(()=>fetch('/index.html?private_marker=synthetic-test',{cache:'no-store'}));
  const hasPrivate=await page.evaluate(async()=>{for(const key of await caches.keys())for(const request of await (await caches.open(key)).keys())if(request.url.includes('private_marker'))return true;return false});
  expect(hasPrivate).toBe(false);
  await new Promise(resolve=>{server.close(resolve);server.closeAllConnections?.()});stopped=true;
  await page.goto(origin+'/index.html');await expect(page).toHaveTitle('CoupleFit 夫妻健康挑战');
  await expect(page.locator('#mode')).toContainText('仅保存在本机');
  await page.locator('[data-tab=check]').first().click();
  await page.locator('#date').fill('2020-01-01');await page.locator('#weight').fill('160');
  await page.locator('#form').evaluate(form=>form.requestSubmit());
  await expect(page.locator('#status')).toHaveText('已保存到本机，尚未同步云端');
  await page.goto(origin+'/game/?offline=1');
  await waitForFarm(page);
  await expect(page.locator('canvas')).toBeVisible();
  await page.locator('#game-date').click();await page.locator('#next-day').click();
  await expect(page.locator('#game-date')).toContainText('2日');
  await page.reload();
  await waitForFarm(page);
  expect(await page.evaluate(()=>window.CoupleFit2D.getState().save.calendar.day)).toBe(2);
  await expect(page.locator('#game-date')).toContainText('2日');
  await page.getByLabel('打开更多功能').click();
  await page.getByRole('button',{name:'拍摄当前地图'}).click();const photo=page.getByRole('img',{name:'刚刚拍摄的小岛地图画面'});await expect(photo).toBeVisible();await expect.poll(()=>photo.evaluate(el=>el.naturalWidth)).toBeGreaterThan(100);await page.getByRole('button',{name:'收入本机相册'}).click();await expect(page.getByRole('status').filter({hasText:'已收入本机相册'})).toBeVisible();await page.getByRole('button',{name:'查看相册'}).click();await expect(page.getByRole('img',{name:'保存的小岛照片'})).toHaveCount(1);await page.locator('#close').click();
  const beforeFeed=await page.evaluate(()=>window.CoupleFit2D.getState().save);
  await page.getByRole('button',{name:'照顾团团'}).click();
  await page.getByRole('button',{name:'喂一点点'}).click();
  const bowl=page.locator('.pet-room-food-bowl');
  await expect(bowl).toBeVisible();
  await expect.poll(()=>bowl.evaluate(image=>image.naturalWidth)).toBeGreaterThan(0);
  const petPhoto=page.getByRole('region',{name:'团团留影'});
  await petPhoto.getByRole('button',{name:'给团团留影'}).click();
  await expect.poll(()=>petPhoto.getByRole('img').evaluate(image=>image.naturalWidth)).toBe(720);
  const afterFeed=await page.evaluate(()=>window.CoupleFit2D.getState().save);
  expect(afterFeed.inventory).toEqual(beforeFeed.inventory);
  expect(afterFeed.pet.interactions).toBe(beforeFeed.pet.interactions+1);
  expect(await page.evaluate(()=>fetch('/uncached-private?marker=synthetic',{cache:'no-store'}).then(()=>true,()=>false))).toBe(false);
 }finally{if(!stopped)await new Promise(resolve=>{server.close(resolve);server.closeAllConnections?.()})}
});

test('a failed update keeps the previously installed offline shell',async({page})=>{
 test.setTimeout(90000);
 const server=await staticServer();const origin=`http://127.0.0.1:${server.address().port}`;let stopped=false;
 try{
  await page.goto(origin+'/');await page.evaluate(()=>navigator.serviceWorker.ready);await page.reload();
  await expect.poll(()=>page.evaluate(()=>Boolean(navigator.serviceWorker.controller))).toBe(true);
  const before=await page.evaluate(()=>navigator.serviceWorker.controller.scriptURL);
  server.badUpdate=true;
  const state=await page.evaluate(async()=>{
   const registration=await navigator.serviceWorker.ready;
   const result=new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('update did not settle')),20000);
    registration.addEventListener('updatefound',()=>{
     const worker=registration.installing;
     worker.addEventListener('statechange',()=>{if(worker.state==='redundant'||worker.state==='installed'){clearTimeout(timer);resolve(worker.state)}});
    },{once:true});
   });
   await registration.update();return result;
  });
  expect(state).toBe('redundant');
  expect(await page.evaluate(()=>navigator.serviceWorker.controller.scriptURL)).toBe(before);
  await new Promise(resolve=>{server.close(resolve);server.closeAllConnections?.()});stopped=true;
  await page.goto(origin+'/game/');
  await waitForFarm(page);
 }finally{if(!stopped)await new Promise(resolve=>{server.close(resolve);server.closeAllConnections?.()})}
});

test('a direct online game visit installs the offline shell',async({page})=>{
 test.setTimeout(90000);
 const server=await staticServer();const origin=`http://127.0.0.1:${server.address().port}`;let stopped=false;
 try{
  await page.goto(origin+'/game/');
  await waitForFarm(page);
  await page.evaluate(()=>navigator.serviceWorker.ready);await page.reload();
  await expect.poll(()=>page.evaluate(()=>Boolean(navigator.serviceWorker.controller))).toBe(true);
  await waitForFarm(page);
  await new Promise(resolve=>{server.close(resolve);server.closeAllConnections?.()});stopped=true;
  await page.reload();
  await waitForFarm(page);
 }finally{if(!stopped)await new Promise(resolve=>{server.close(resolve);server.closeAllConnections?.()})}
});

test('bundled cloud client works with a synthetic authenticated account',async({page})=>{
 test.setTimeout(60000);
 const server=await staticServer();const origin=`http://127.0.0.1:${server.address().port}`;
 const user={id:'11111111-1111-4111-8111-111111111111',aud:'authenticated',role:'authenticated',email:'synthetic@example.invalid'};
 const payload=Buffer.from(JSON.stringify({sub:user.id,exp:Math.floor(Date.now()/1000)+3600,role:'authenticated'})).toString('base64url');
 const session={access_token:`eyJhbGciOiJub25lIn0.${payload}.synthetic`,refresh_token:'synthetic-refresh',token_type:'bearer',expires_in:3600,expires_at:Math.floor(Date.now()/1000)+3600,user};
 let rows=[], recordQueries=[];
 try{
  await page.addInitScript(value=>localStorage.setItem('sb-uaedhyqvaiazpvfsixqg-auth-token',JSON.stringify(value)),session);
  await page.route('**/*',async route=>{
   const url=new URL(route.request().url());if(url.origin===origin)return route.continue();
   if(url.hostname==='uaedhyqvaiazpvfsixqg.supabase.co'){
    const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'GET,POST,OPTIONS'};
    if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers});
    if(url.pathname==='/auth/v1/user')return route.fulfill({json:user,headers});
    if(url.pathname==='/rest/v1/cf_members')return route.fulfill({json:{role:'男方'},headers});
    if(url.pathname==='/rest/v1/cf_records'){
     if(route.request().method()==='GET')recordQueries.push(url.searchParams.toString());
     if(route.request().method()==='POST'){rows=[{...route.request().postDataJSON(),photos:[]}];return route.fulfill({status:201,body:'',headers})}
     return route.fulfill({json:rows,headers});
    }
   }
   return route.abort();
  });
  await page.goto(origin+'/');await expect(page.locator('#mode')).toHaveText('云端同步 · 男方');
  await page.locator('[data-tab=check]').first().click();await page.locator('#date').fill('2020-01-01');await page.locator('#weight').fill('160');
  await page.locator('#form').evaluate(form=>form.requestSubmit());await expect(page.locator('#status')).toHaveText('云端保存成功');
  expect(recordQueries.some(q=>{const p=new URLSearchParams(q);return p.get('user_id')==='eq.'+user.id&&p.get('day')==='eq.2020-01-01'})).toBe(true);
  expect(rows).toHaveLength(1);expect(rows[0].weight).toBe(160);expect(rows[0].user_id).toBe(user.id);
 }finally{await new Promise(resolve=>{server.close(resolve);server.closeAllConnections?.()})}
});

test('an unverifiable saved session is clearly identified as local-only',async({page})=>{
 test.setTimeout(60000);
 const server=await staticServer();const origin=`http://127.0.0.1:${server.address().port}`;
 const user={id:'11111111-1111-4111-8111-111111111111',aud:'authenticated',role:'authenticated',email:'synthetic@example.invalid'};
 const payload=Buffer.from(JSON.stringify({sub:user.id,exp:Math.floor(Date.now()/1000)+3600,role:'authenticated'})).toString('base64url');
 const session={access_token:`eyJhbGciOiJub25lIn0.${payload}.synthetic`,refresh_token:'synthetic-refresh',token_type:'bearer',expires_in:3600,expires_at:Math.floor(Date.now()/1000)+3600,user};
 try{
  await page.addInitScript(value=>localStorage.setItem('sb-uaedhyqvaiazpvfsixqg-auth-token',JSON.stringify(value)),session);
  await page.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
  await page.goto(origin+'/');
  await expect(page.locator('#authStatus')).toContainText('无法确认云端登录',{timeout:20000});
  await expect(page.locator('#mode')).toContainText('仅保存在本机');
  await page.locator('[data-tab=check]').first().click();await page.locator('#date').fill('2020-01-01');await page.locator('#weight').fill('160');
  await page.locator('#form').evaluate(form=>form.requestSubmit());await expect(page.locator('#status')).toHaveText('已保存到本机，尚未同步云端');
 }finally{await new Promise(resolve=>{server.close(resolve);server.closeAllConnections?.()})}
});

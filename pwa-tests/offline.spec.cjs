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

test('built health shell and game load after the server disconnects without caching private requests',async({page})=>{
 test.setTimeout(60000);
 const server=await staticServer();const origin=`http://127.0.0.1:${server.address().port}`;let stopped=false;
 try{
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
  await page.goto(origin+'/game/?offline=1');
  await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.getState().player)),{timeout:20000}).toBe(true);
  await expect(page.locator('canvas')).toBeVisible();
  await page.locator('#game-date').click();await page.locator('#next-day').click();
  await expect(page.locator('#game-date')).toContainText('2日');
  await page.reload();await expect(page.locator('#game-date')).toContainText('2日');
  expect(await page.evaluate(()=>fetch('/uncached-private?marker=synthetic',{cache:'no-store'}).then(()=>true,()=>false))).toBe(false);
 }finally{if(!stopped)await new Promise(resolve=>{server.close(resolve);server.closeAllConnections?.()})}
});

test('a failed update keeps the previously installed offline shell',async({page})=>{
 test.setTimeout(60000);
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
  await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.getState().player)),{timeout:20000}).toBe(true);
 }finally{if(!stopped)await new Promise(resolve=>{server.close(resolve);server.closeAllConnections?.()})}
});

test('a direct online game visit installs the offline shell',async({page})=>{
 test.setTimeout(60000);
 const server=await staticServer();const origin=`http://127.0.0.1:${server.address().port}`;let stopped=false;
 try{
  await page.goto(origin+'/game/');
  await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.getState().player)),{timeout:20000}).toBe(true);
  await page.evaluate(()=>navigator.serviceWorker.ready);await page.reload();
  await expect.poll(()=>page.evaluate(()=>Boolean(navigator.serviceWorker.controller))).toBe(true);
  await new Promise(resolve=>{server.close(resolve);server.closeAllConnections?.()});stopped=true;
  await page.reload();
  await expect.poll(()=>page.evaluate(()=>Boolean(window.CoupleFit2D?.getState().player)),{timeout:20000}).toBe(true);
 }finally{if(!stopped)await new Promise(resolve=>{server.close(resolve);server.closeAllConnections?.()})}
});

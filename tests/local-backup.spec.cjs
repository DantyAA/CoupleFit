const {test,expect}=require('@playwright/test');
const image='data:image/png;base64,aGVsbG8=';
const record=(date,weight,photos=[])=>({key:'男方'+date,who:'男方',date,weight,photos,period:false,unwell:false});
async function prepare(page){
 await page.route('**/*',route=>new URL(route.request().url()).hostname==='127.0.0.1'?route.continue():route.abort());
 await page.goto('/');await page.locator('[data-tab=history]').click();await page.locator('#local-records summary').click();
 await expect(page.locator('#import-local')).toBeEnabled();
}
test('restores new local records and photos without overwriting existing ones',async({page})=>{
 await prepare(page);
 await page.evaluate(()=>new Promise((resolve,reject)=>{const q=indexedDB.open('couplefit',1);q.onsuccess=()=>{const tx=q.result.transaction('records','readwrite');tx.objectStore('records').put({key:'男方2020-01-01',who:'男方',date:'2020-01-01',weight:'150',photos:[]});tx.oncomplete=()=>{q.result.close();resolve()};tx.onerror=()=>reject(tx.error)}}));
 const records=[record('2020-01-01','160'),record('2020-01-02','159',[image])];
 await page.locator('#import-local').setInputFiles({name:'backup.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(records))});
 await expect(page.locator('#local-import-status')).toContainText('已恢复 1 条，跳过 1 条');
 await expect(page.locator('#local-records-list')).toContainText('2020-01-01 · 男方 · 150斤');
 await expect(page.locator('#local-records-list')).toContainText('2020-01-02 · 男方 · 159斤');
 const restored=await page.evaluate(()=>new Promise((resolve,reject)=>{const q=indexedDB.open('couplefit',1);q.onsuccess=()=>{const tx=q.result.transaction('records');const r=tx.objectStore('records').get('男方2020-01-02');r.onsuccess=()=>resolve({type:r.result.photos[0].type,bytes:Array.from(new Uint8Array(r.result.photos[0].bytes))});r.onerror=()=>reject(r.error)}}));
 expect(restored).toEqual({type:'image/png',bytes:[104,101,108,108,111]});
 await page.reload();await page.locator('[data-tab=history]').click();await page.locator('#local-records summary').click();await expect(page.locator('#local-records-list')).toContainText('2020-01-02');
});
test('invalid backup is rejected without inserting its valid records',async({page})=>{
 await prepare(page);const records=[record('2020-01-02','159'),record('2020-02-30','155')];
 await page.locator('#import-local').setInputFiles({name:'invalid.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(records))});
 await expect(page.locator('#local-import-status')).toContainText('未恢复备份');
 await expect(page.locator('#local-records-list')).toContainText('本机暂无记录');
});

const {test}=require('node:test');const assert=require('node:assert/strict');
test('export retains only farm records, even damaged and legacy data, without writes',async()=>{
 const {exportLocalFarm,FARM_EXPORT_KEYS}=await import('../game/farm-export.mjs');const data=new Map([['couplefit-farm-calendar-v3','{damaged'],['couplefit-farm-calendar-v2','old'],['couplefit-fishing-v2','new-fishing'],['couplefit-legacy-soil-v1','legacy-soil'],['cf-love-pet-v2','private'],['couplefit-body-profiles-v1','private']]);
 const storage={getItem:k=>data.get(k)??null,setItem(){throw Error('unexpected write')}};const result=exportLocalFarm({storage,now:()=>new Date('2026-01-01T00:00:00Z')});
 assert.equal(result.records['couplefit-farm-calendar-v3'],'{damaged');assert.equal(result.records['couplefit-farm-calendar-v2'],'old');assert.equal(result.records['couplefit-fishing-v2'],'new-fishing');assert.equal(result.records['couplefit-legacy-soil-v1'],'legacy-soil');assert.deepEqual(Object.keys(result.records),FARM_EXPORT_KEYS);assert.equal(result.exportedAt,'2026-01-01T00:00:00.000Z');assert.equal(JSON.stringify(result).includes('private'),false);
});
test('empty, changing and unreadable data fail without creating a snapshot',async()=>{
 const {exportLocalFarm}=await import('../game/farm-export.mjs');assert.throws(()=>exportLocalFarm({storage:{getItem:()=>null}}),/没有可导出/);
 let reads=0;assert.throws(()=>exportLocalFarm({storage:{getItem:()=>String(reads++)}}),/正在变化/);assert.throws(()=>exportLocalFarm({storage:{getItem(){throw Error('denied')}}}),/读取本机存档失败/);
});
test('a legacy world alone can be backed up unchanged without migrating it',async()=>{
 const {exportLocalFarm}=await import('../game/farm-export.mjs');
 const legacy='{ "pet": { "interactions": 5 }, "raw": true }';
 const records=new Map([['couplefit-world-v1',legacy]]);
 const storage={getItem:key=>records.get(key)??null,setItem(){throw Error('unexpected write')}};
 const result=exportLocalFarm({storage});
 assert.equal(result.records['couplefit-world-v1'],legacy);
 assert.equal(result.records['couplefit-farm-calendar-v3'],null);
 assert.deepEqual([...records],[['couplefit-world-v1',legacy]]);
});

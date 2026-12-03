# 首批正式鱼篓与养殖设施转移补丁

此提案只开放养殖塘投放、取回和领取成熟幼鱼，以及展示缸精确放入、取回。补丁基于 `9da758ed297aad342ea5e4622baacbc0b1daed43` 的正式钓鱼存档。`schemaVersion:3` 继续用当前 `couplefit-fishing-v2` 键，首次有效设施转移才采用新结构。鱼篓和目标设施在同一个文档中保存，原 `pending`、`released` 和旧键比对保留。健康系统不参与该存储。扩容、普通物品日产物和多人同步独立接入。 [正式钓鱼存档](../../../game/fishing-store.mjs) · [新设施规则适配器](../../../game/ported/fishing/aquaculture-save-rules.mjs)

## 供整合端审阅的存档补丁

```diff
diff --git a/game/fishing-store.mjs b/game/fishing-store.mjs
--- a/game/fishing-store.mjs
+++ b/game/fishing-store.mjs
@@ -44,7 +44,10 @@ function validate(s) {
     fail('CORRUPT_SAVE','钓鱼存档格式异常，原内容已保留。');
   return s;
 }
-export function createFishingStore({storage,random=Math.random}={}) {
+export function createFishingStore({storage,random=Math.random,aquaculture}={}) {
+  if(aquaculture!==undefined && !['validate','apply'].every(key=>typeof aquaculture?.[key]==='function')){
+    throw new TypeError('A complete aquaculture rules adapter is required');
+  }
   if(storage===undefined) { try {storage=globalThis.localStorage;} catch(cause) {throw new FishingError('STORAGE_UNAVAILABLE','本机存档不可用。',cause);} }
   if(!storage || typeof storage.getItem!=='function' || typeof storage.setItem!=='function' || typeof random!=='function') fail('STORAGE_UNAVAILABLE','本机存档不可用。');
   const read=(key=FISHING_SAVE_KEY)=>{try{return storage.getItem(key);}catch(cause){throw new FishingError('STORAGE_READ','读取钓鱼存档失败。',cause);}};
@@ -52,11 +55,15 @@ export function createFishingStore({storage,random=Math.random}={}) {
     const rawV2=read(FISHING_SAVE_V2_KEY), raw=read();
     if(rawV2!==null){
       let v;try{v=JSON.parse(rawV2)}catch(cause){throw new FishingError('CORRUPT_SAVE','钓鱼存档无法解析，原内容已保留。',cause)}
-      if(v&&Number.isSafeInteger(v.schemaVersion)&&v.schemaVersion!==2)fail('UNSUPPORTED_SCHEMA','钓鱼存档版本不支持，原内容已保留。');
-      if(!exact(v,['schemaVersion','revision','inventory','pending','released','legacy'])||v.schemaVersion!==2||(typeof v.legacy!=='string'&&v.legacy!==null))fail('CORRUPT_SAVE','钓鱼存档格式异常，原内容已保留。');
+      const withFacilities=v?.schemaVersion===3 && !!aquaculture;
+      if(v&&Number.isSafeInteger(v.schemaVersion)&&v.schemaVersion!==2&&!withFacilities)fail('UNSUPPORTED_SCHEMA','钓鱼存档版本不支持，原内容已保留。');
+      const fields=['schemaVersion','revision','inventory','pending','released','legacy'];
+      if(withFacilities)fields.push('ponds','tanks');
+      if(!exact(v,fields)||(!withFacilities&&v.schemaVersion!==2)||(typeof v.legacy!=='string'&&v.legacy!==null))fail('CORRUPT_SAVE','钓鱼存档格式异常，原内容已保留。');
       expandFishCounts(v.released);
       if(v.legacy!==raw)fail('LEGACY_CHANGED','旧钓鱼存档发生变化，已暂停修改，请检查存档。');
       validate({schemaVersion:1,revision:v.revision,inventory:v.inventory,pending:v.pending});
+      if(withFacilities)aquaculture.validate(v);
       return {raw,rawV2,state:v};
     }
     if(raw===null) return {raw,rawV2,state:validate(initial())};
@@ -64,8 +71,25 @@ export function createFishingStore({storage,random=Math.random}={}) {
     return {raw,rawV2,state:validate(state)};
   }
   function roll() {const n=random(); if(typeof n!=='number' || !Number.isFinite(n) || n<0 || n>=1) fail('INVALID_RANDOM','随机结果无效。'); return n;}
+  function save(snap,state) {
+    validate({schemaVersion:1,revision:state.revision,inventory:state.inventory,pending:state.pending});
+    if(state.schemaVersion===3)aquaculture.validate(state);
+    if(read()!==snap.raw||read(FISHING_SAVE_V2_KEY)!==snap.rawV2) fail('REVISION_CONFLICT','钓鱼存档已更新，请重新读取。');
+    try {storage.setItem(state.schemaVersion===1?FISHING_SAVE_KEY:FISHING_SAVE_V2_KEY,JSON.stringify(state));} catch(cause) {throw new FishingError('STORAGE_WRITE','钓鱼存档保存失败。',cause);}
+    return clone(state);
+  }
   return Object.freeze({
     load(){return clone(snapshot().state);},
+    commitTransfer(request) {
+      if(!aquaculture)fail('UNSUPPORTED_SCHEMA','此入口未启用水产存档。');
+      const snap=snapshot(), state=snap.state;
+      if(!integer(request?.expectedInventoryRevision)||request.expectedInventoryRevision!==state.revision)fail('REVISION_CONFLICT','钓鱼存档已更新，请重新读取。');
+      if(state.revision===Number.MAX_SAFE_INTEGER)fail('REVISION_LIMIT','钓鱼存档已达到版本上限。');
+      const {inventory,ponds,tanks}=aquaculture.apply(state,request);
+      return save(snap,{...state,schemaVersion:3,revision:state.revision+1,inventory,ponds,tanks,
+        released:state.released??Object.fromEntries(Object.keys(FISH).map(id=>[id,0])),
+        legacy:state.schemaVersion===1?snap.raw:state.legacy});
+    },
     commit(command,{expectedRevision,now,weather='clear',season='spring'}={}) {
       const snap=snapshot(), state=snap.state;
       if(!integer(expectedRevision) || expectedRevision!==state.revision) fail('REVISION_CONFLICT','钓鱼存档已更新，请重新读取。');
@@ -99,10 +123,8 @@ export function createFishingStore({storage,random=Math.random}={}) {
         }
         state.pending=null;
       }
-      state.revision++; validate({schemaVersion:1,revision:state.revision,inventory:state.inventory,pending:state.pending});
-      if(read()!==snap.raw||read(FISHING_SAVE_V2_KEY)!==snap.rawV2) fail('REVISION_CONFLICT','钓鱼存档已更新，请重新读取。');
-      try {storage.setItem(state.schemaVersion===2?FISHING_SAVE_V2_KEY:FISHING_SAVE_KEY,JSON.stringify(state));} catch(cause) {throw new FishingError('STORAGE_WRITE','钓鱼存档保存失败。',cause);}
-      return clone(state);
+      state.revision++;
+      return save(snap,state);
     }
   });
 }
```

## 同一整合提交内的挂点

- 正式入口导入 `aquacultureSaveRules`，由现有背包读取和南岸钓鱼打开两个位置都使用 `createFishingStore({aquaculture:aquacultureSaveRules})` 创建实例。两个实例共享同一权威键。把两个原键纳入水产面板的重读触发，保留备份清单。设施规则从钓鱼存档模块读取 `FISH`，由正式入口注入适配器可避免模块初始化循环。 [背包](../../../game/main.js#L1138) · [南岸钓鱼](../../../game/main.js#L1187) · [版本存储](aquaculture-persistence-plan.md)
- 正式场景必须先从真实建造对象解析塘 ID，或从当前住宅与装修家具记录解析缸的双键。下例的 `readOwnedFacility`、`isCurrentFacility`、`canUseFacility` 是整合端需绑定的实际设施校验，不用点击位置、静态南岸钓位或面板传入的对象代替。同步确认实际类型、所有权、交互距离及建造/房间修订。养殖设施可被删除前，先给既有回收路径接上同锁占用检查。 [回收挂点](aquaculture-removal-host.md)

```js
const fishing = createFishingStore({aquaculture: aquacultureSaveRules});
const transfers = createAquacultureCommands({
  isCurrent: isCurrentFacility,
  authorize: canUseFacility,
  read(target) {
    const facility = readOwnedFacility(target);
    if (!facility) return null;
    const saved = fishing.load();
    return {
      facilityRevision: facility.revision,
      inventoryRevision: saved.revision,
      inventory: saved.inventory,
      [target.kind]: aquacultureSaveRules.read(saved, target),
      ...(target.kind === 'pond' && {calendar: store.load().calendar}),
    };
  },
  commit({target, before, command}) {
    fishing.commitTransfer({
      target, command, calendar: before.calendar,
      expectedInventoryRevision: before.inventoryRevision,
      expectedRevision: before[target.kind].revision,
    });
    return true;
  },
});
```

现有写锁涵盖读取、重新计算、保存和回读。正式弹层可使用 `mountFishFacilityPanel({target,lifecycle,commands:transfers,read:readCurrentFacility,signal,onSaved})`，其中 `readCurrentFacility` 是创建 `transfers` 时使用的同一同步读取。把返回的 `element` 放进正式弹层，在跨标签或日期更新时调用 `refresh()`，关闭时调用 `close()` 或终止父级 `signal`。`onSaved(view)` 用已读回的同一份状态刷新场景。此首批入口提供鱼塘投放、取回和幼鱼领取、展示缸精确槽位放入和取回。Chromium 合成宿主验证了这些控件和关闭时取消待锁操作，正式挂点仍待接入。 [面板挂接层](../../../game/ported/fishing/facility-panel-mount.mjs) · [命令外层](../../../game/ported/fishing/aquaculture-commands.mjs)

受保护存档文件未修改。补丁副本的两个定向检查通过：一次真实投放只写当前钓鱼键一次并保留竿与放生记录；带伪造数量的投放命令被拒绝，存档字节未变。安装正式补丁后，最小现场验收是用南岸实际鱼获走正式建塘投放、收回和室内指定槽取放，重载核对同一鱼篓。

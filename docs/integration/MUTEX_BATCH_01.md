# NetMutex / MultipleMutexRequest 第一批

状态：完整逐成员可执行 provider 协议与 native callback 协调器，**adapter-only**。没有真实传输绑定，不表述为已联机；工作台依然是本地事务。只新增两个独立模块与本文，不改 cloud/main/store/台账、健康或实际连接状态。

## 来源和准确数量

|源文件（本地 Stardew Valley 根下）|行|字节|SHA-256|方法数|
|---|---:|---:|---|---:|
|StardewValley.Network/NetMutex.cs|106|2207|7eb3a4dae20aeb22478a45d6420439cb5cad11c89606854aaddb060a733019cf|7（1构造、4操作、2 Update重载）|
|StardewValley/MultipleMutexRequest.cs|110|2200|ab5956a6c364fdbd0478787e20d1a905b80c76f21f98b8d0e6be8f751bd96e53|7（2构造重载、5方法）|

合计216行/4407字节/14个显式方法。NetMutex 内嵌 onEvent delegate 与 farmers谓词均已映射，不另算显式方法。来源为本地反编译参考，不称为开源授权，不复制原图/资产目录。复用 JS 原生函数闭包与同步回调顺序，无额外传输依赖。

## NetMutex 协议

```js
const mutex=createNetMutex({
 transport:{
  getOwner(){ /* 实际复制字段当前值 */ },
  setOwner(id){ /* 实际传输层写权限与复制 */ },
  markOwnerDirty(){ /* 源 MarkDirty */ },
  fireLockRequest(playerId){ /* 发给实际绑定事件通道 */ },
  pollLockRequests(handler){ /* 本帧同步排空已送达请求并handler(id) */ }
 },
 authority:{getLocalPlayerId(){ /* 实际本地actor */ },isMaster(){ /* 实际权威角色 */ }}
});
mutex.requestLock(acquired?,failed?);
mutex.releaseLock(); mutex.isLocked(); mutex.isLockHeld();
mutex.update([{id,locationBeforeForcedEvent:null},...]);
mutex.updateLocation({farmers:[...]});
mutex.snapshot(); // 诊断 owner/prevOwner/回调是否pending，非连接证明
```

所有 provider 必需且明确失败，不能传 `isConnected:true`、`lockGranted:true` 代替。传输层负责字段注册、初始化新NetLong为NoOwner、InterpolationWait=false、收到复制状态、实际发包/送达/权限。适配不在构造时强制重置已有权威owner，以免重绑已有锁时释放他人。`NET_MUTEX_FIELDS` 导出字段结构描述，不假装具有真实 NetFields 实例；源 owner/lockRequest 两字段与事件仍需传输宿主绑定。

Int64 playerId采用规范十进制字符串，接受BigInt/安全number并规范化；超JS安全范围的number拒绝，完整signed Int64范围严格校验，NoOwner为字符串`-1`。没有将网络id截成浮点或32位。

|源行|成员|可执行对应与边界|
|---:|---|---|
|10|NoOwner=-1L|NET_MUTEX_NO_OWNER，lossless string|
|12/14/19|prevOwner/owner/lockRequest|prevOwner闭包初始-1；owner/请求事件由实际transport负责，禁用插值元数据保留|
|24/26|onLockAcquired/onLockFailed|native闭包，初始null，不塞入JSON存档、不持久化函数|
|29|NetFields getter|NET_MUTEX_FIELDS描述；实际NetFields需要真实宿主，不伪造Netcode连接|
|32|NetMutex() + event delegate|createNetMutex显式绑定provider协议；poll handler仅master且owner无主/同player时写owner并MarkDirty，否则忽略|
|45|RequestLock(Action,Action)|已由本地持有立即acquired；被他人持有立即failed；无主先Fire再保存两个pending回调，不提前成功|
|62|ReleaseLock()|写NoOwner后清两个pending回调；不额外调用failed。源无持有人权限分支，实际可写性由transport强制，不能将该函数当开放客户端管理接口|
|69|IsLocked()|实际owner != NoOwner，无模拟状态|
|74|IsLockHeld()|实际owner==实际localPlayerId|
|79|Update(GameLocation)|updateLocation转发实际location.farmers投影；无location时明确拒绝|
|84|Update(FarmerCollection)|先poll；owner与prevOwner不同才回调；先acquired分支，再重新读owner处理failed分支，保留callback重入释放的源顺序；之后清回调并更新prevOwner。master最后检查持有人仍在farmers且locationBeforeForcedEvent严格null，否则Release|

farmer投影必须有实际id与明确locationBeforeForcedEvent；字段缺失不当作在线。owner变更但无需本地pending时仍更新prevOwner。master移除断线持有人后，本帧prevOwner仍保留清理前owner，到下一帧再观察NoOwner，和源顺序相同。无超时、自动抢锁或“pending即成功”分支。

## MultipleMutexRequest 协议

```js
const request=createMultipleMutexRequest([mutexA,mutexB],
 r=>{/* 所有锁获取后 */},r=>{/* 所有回报后失败且已释放部分锁 */});
request.releaseLocks();
request.snapshot(); // reportedCount/requestedCount/acquiredIndices
```

mutex handle需提供实际 `isLocked/requestLock/releaseLock`，本模块不能验证某transport实际部署；仅负责源协议。原 List/数组两个构造器在JS合并为数组入口并复制列表，null输入像源List构造一样拒绝。成功/失败回调传同一request控制器以保留源this对象语义。

|源行|成员|目标/顺序|
|---:|---|---|
|10/12/14|_reportedCount/_acquiredLocks/_mutexList|闭包0、空获取列表、复制的原mutex handle列表（不是复制锁对象）|
|16/18|_onSuccess/_onFailure|native callbacks，缺省null|
|19|List构造器|createMultipleMutexRequest立即requestMutexes|
|28|数组构造器|同上，源无额外逻辑，单独计入构造覆盖|
|37|_RequestMutexes()|requestMutexes；空列表立即可选success；预检任一IsLocked立即可选failure，不发请求；否则按原顺序请求全部锁，两回调捕获对应handle|
|70|_OnLockAcquired(NetMutex)|onLockAcquired；reported++，按回调实际到达顺序加入acquired；达到总数才finalize|
|80|_OnLockFailed(NetMutex)|onLockFailed；reported++不加入acquired；仍等其他所有回报，不提前丢弃晚到成功锁|
|89|_Finalize()|finalize；获取数不足先releaseLocks再failure；否则success。源这两处非?.，缺callback按明确错误抛出，非静默成功|
|102|ReleaseLocks()|releaseLocks；按获取到达顺序释放，再清空列表。第二次正常调用无重复释放|

source protected方法以控制器同名方法提供可执行对应，宿主正常只用构造器/ReleaseLocks；不能将这些回调入口暴露给不可信客户端自行宣称获取。保持源没有去重/超时/自动重试/预占排序规则：输入同一handle两次或传输重复回调不会被隐式改造成更强协议；真实传输必须只递交对应请求的一次完成，源事件同样依赖这一点。拒绝把已有本地持锁当作多锁请求“可跳过”：源预检IsLocked即失败，保留此行为。

## 唯一必要证明与缺口

`node /tmp/couplefit-mutex-proof.mjs` PASS：明确合成事件队列request后仍pending，poll才获得锁；Int64大于JS安全范围的字符串精确；master update无人集合后释放owner；多锁回调按失败B→成功C→成功A乱序到达，等待全部后按C/A获取顺序释放再failure，不调用success、不重复释放。两个模块 `node --check` 通过，未跑矩阵。

该证明不等于真实多人运输、断线检测、NetFields复制、跨进程互斥或Supabase/RPC已完成。root现本地farm锁不替换为本模块，不给工作台新增“已联机”标签；后续真实网络宿主必须绑定与核验复制字段/权威身份、事件可靠性和释放权限后再接入。

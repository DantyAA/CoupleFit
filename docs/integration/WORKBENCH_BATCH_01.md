# Workbench 相邻箱制作核心

完整读取本地反编译 `../StardewValleyDecompiled/Stardew Valley/StardewValley.Objects/Workbench.cs`，117行，SHA-256 `766aadf26cdf64a75f450a6b44caed6496907d8addfc2bd2827f69156ed9c075`。新增 `game/ported/objects/workbench.mjs`，全5构造/方法、mutex字段和TypeDefinition属性。复用现Chest本地Items读取和CraftingRecipe材料消耗，不重造库存/钱包/配方/图集。来源不是OSS授权。

为核实重复锁语义，完整只读依赖 `StardewValley/MultipleMutexRequest.cs`，110行，SHA `ab5956a6c364fdbd0478787e20d1a905b80c76f21f98b8d0e6be8f751bd96e53`；本批未新增其通用网络锁模块，不声称该类已转译，所有真实锁仍由宿主执行。另定位Chest.cs:189的Items是netItems.Value，Workbench取的是**本地Items**，不是GetItemsForPlayer/global仓库。该行调查不重复计为完整Chest转换。

## 全字段/成员映射

| 源行 | 成员 | 实现 |
| --- | --- | --- |
| 13 | mutex NetMutex，XmlIgnore | host真实锁，getWorkbenchNetFields只本地字段描述；不把客户端bool当网络互斥 |
| 16 | TypeDefinitionId | workbenchTypeDefinitionId→(BC) |
| 19 | initNetFields | getWorkbenchNetFields登记base Object与mutex.NetFields，isNetworked:false |
| 25 | Workbench() | createWorkbench(null,{createDefaultObject})，真实Object工厂 |
| 29 | Workbench(position) | createWorkbench({position},{createBaseObject})，source itemId208、name Workbench、type Crafting、bigCraftable/canBeSetDown=true；不复制原data目录 |
| 39 | checkForAction(who,probe) | checkWorkbenchForAction+两阶段锁完成回调+close，见下文 |
| 108 | updateWhenCurrentLocation | tickWorkbench：地点非null先updateWorkbenchMutex(environment)意图，始终再baseObjectUpdateWhenCurrentLocation；不假更新网络 |

## 实际邻箱发现

`findWorkbenchAdjacentChests(state,location,providers)`按源顺序扫描tile偏移：(-1,+1),(0,+1),(+1,+1),(-1,0),(+1,0),(-1,-1),(0,-1),(+1,-1)。基准用state.tileLocation（兼容现投影tile），source浮点相加后向零截断为tile整数。

- 每邻格通过真实getObjectAt(location,tile)读实体；必须isChest且specialChestType为None0或BigChest5才加入。MiniShippingBin/JunimoChest/AutoLoader/Enricher不加入，未允许全箱类型/全局共享仓库。
- source fridge判断在循环里比较**工作台自身tile**等于GetFridgePosition，而非当前neighbor。若刚好相等，每次循环都GetFridge并加入同一冰箱，可能8次；若冰箱只是普通相邻而非object字典Chest，并不会按“附近冰箱”常识加入。核心保留此真实流程，不悄悄修复再宣称源等价。
- 多个来源顺序/重复保存在sourceEntries/sourceMutexRefs；未把发现列表复制成另一个可花费库存。

providers：getFridgePosition(location)→point|null、getFridge(location)→Chest|null、getObjectAt(location,tile)→Object|null、isChest(object)→bool。读world必须真实provider，不凭空创建冰箱或箱子。

## 源锁/菜单阶段

1. checkWorkbenchForAction：地点null返回handledfalse。probe有地点直接true，**不查邻箱或锁**。实际先建立相邻列表/真实本地Inventory与mutex引用，然后查工作台mutex.IsLocked；锁已占用时返回handledtrue、无请求/无菜单，无擅自添加警告。
2. 未锁时session.stage=waitingChestLocks并输出requestMultipleChestMutexes，带source原始mutexRefs与显式uniqueMutexRefs。源MultipleMutexRequest检查任一已锁后直接失败；空列表立即成功；否则逐锁RequestLock并等回报。失败后的已获取锁必须由实际MultipleMutexRequest释放，**失败回调时不是仍持部分锁**。
3. 宿主真实箱锁结果调用completeWorkbenchChestLocks(session,{acquired})。失败：stagefailed、showRedMessage `Strings\\UI:Workbench_Chest_Warning`；partialChestLocksMustAlreadyBeReleased=true。成功：stagewaitingWorkbenchLock，requestWorkbenchMutex。
4. 工作台锁结果调用completeWorkbenchLock。失败：释放箱锁，不额外警告。成功：stageopen，getCenteredPosition实际视口求中心，菜单宽800+border×2/高600+border×2，border默认40即880×680；openCraftingPage cooking:false/standaloneMenu:true，带sourceInventoryRefs以及uniqueInventoryRefs。
5. 菜单退出closeWorkbenchSession只接受open状态：stageclosed，先releaseWorkbenchMutex，再releaseWorkbenchChestMutexes，顺序与源exitFunction一致。

这是异步执行计划，不能把请求intent或session.stage字段自己改为open当作锁已拿到。所有完成函数必须由可信宿主实际锁回调调用；主端仍要维护关闭/断线/失效会话清理。没有新增持久锁/存储key。

## 明确的CoupleFit守恒适配差异

源MultipleMutexRequest保留重复mutex，不去重；源CraftingPage得到原列表重复的同一Inventory，若直接把这些引用展开成独立数组会重复计算余额。本批没有隐瞒source bug：sourceEntries与sourceInventoryRefs仍完整保留；**正式材料授权/扣减只使用uniqueInventories**。host亦可显式选择uniqueMutexRefs请求，避免同一锁重复请求；这是项目适配策略，不能写成原版已去重。

`getWorkbenchMaterialSources(state,{location},p)`调用真实`getChestAuthorityRefs(chest,location)`返回 `{chestId,inventoryRef,mutexRef}` 三个非空、具有全局作用域的引用ID。InventoryRef必须指本地Chest.Items，MutexRef必须指原chest.mutex字段；**不能误用getChestMutex切到globalInventoryId等全局锁/仓库**。相同inventoryRef若对应不同chestId明确拒绝，防错误映射。

这些ID只是现实体的查询引用，不是新余额或新schema。session只持引用，不缓存物资items，避免菜单打开后的陈旧余额授权。

## 真正可接的材料授权与现CraftingRecipe消费

```js
const result=planWorkbenchMaterialConsumption(openSession,actualKnownRecipe,{
  backpack:freshBackpack,workbench:freshWorkbench,
  location:freshLocation,actorId:authenticatedActorId,
},providers);
// 在现同一shared transaction中校验revision，再共同提交backpack/inventoryWrites/制作产物。
```

该额外薄host适配不是source Workbench新增玩法；它让原本传给CraftingPage的物资来源可安全进入现已有消费核心：

- authorizeWorkbenchMaterialSources要求sessionopen、实际工作台reference未变、holdsWorkbenchMutex(ref,actorId)=true。
- 锁内重新发现真实相邻箱，要求每个session inventory仍对应同chestId/mutexRef，已移走/被替换则拒绝。
- 每个箱要holdsChestMutex=true、authorizeChestMaterialSource({actorId,workbenchRef,...refs})=true，未实现provider不默认同意。
- readFreshChest(source)→{chest,revision}必须是真实当前本地箱快照/非负revision，再校验其实际authority refs与请求一致，防取错箱。共享getChestLocalItems只读取此实际Items，保留所有实例元数据；不复制玩家/全局钱包库存。
- planWorkbenchMaterialConsumption调用既有planConsumeIngredients，背包优先、再unique容器，输出backpack/带真实ref与revision的inventoryWrites/consumed。任一材料不足整个纯计划失败，不写部分库存；拒绝isCookingRecipe，因为source是crafting-only。

调用方必须校验配方为当前已知且由真实目录提供，并在一个现有锁/事务内重新读取与提交全部材料、背包与产物；本模块不提供独立制作按钮或自动创建产物，不自行保存inventoryWrites。纯计划不是制作已到账。

## 剩余/正式接线建议

当前箱子/工坊可先在真实workbench交互上下文里接上述发现→锁→材料计划，复用既有Chest和CraftingPage/目录；不新增菜单大列表。source208是来源constructor标识，项目Object工厂须映射已有合法工作台实体/素材，不能因模块存在免费赠送工作台。实际world位置、材料权限、网络mutex/MultipleMutexRequest、菜单中心布局与真实CraftingPage UI、关闭/断线、基础Object更新均由provider/intents保留边界。

未修改main/store/UI/全局台账，未复制原版图集或添加第二库存。

## 唯一必要证明

一次Node纯检查通过：`PASS workbench source duplicates/lock stages/authorized unique material conservation`。合成工作台正好在冰箱tile得到8原sourceEntries但1真实inventory；排除MiniShippingBin；probe无world依赖；锁前消费拒绝，箱锁→工作台锁→菜单880；从真实5wood只扣3剩2，一次write而非8次，原5不变；权限拒绝；close先工作台再箱锁；箱锁失败返回源警告。没有用真实玩家数据或运行矩阵。

# BuffManager.cs：玩家临时效果管理

完整读取本地 `../StardewValleyDecompiled/Stardew Valley/StardewValley.Buffs/BuffManager.cs`：**258行、10个构造器/方法、18个行为属性（另NetFields getter）**。

SHA-256：`6aedcb8fd5d1ad438caf6db2bd49c656eec45379fc283411de52390412647f56`。

交付 `game/ported/buffs/buff-manager.mjs`，复用已交付Buff核心onBuffAdded/onBuffRemoved/updateBuff，以及现有BuffEffects清零/相加/float32校验。不复制Buff基类、食物目录、装备数据或另建增益钱包。反编译参考不因可公开访问而成为开源授权；原视觉图集、触发动作数据、玩家实体由宿主提供。所有结果均为纯快照/intents，不写减脂评分、体重、BMI或健康计划。

## 逐成员映射

| 源行 | 成员 | 对应实现与行为 |
| --- | --- | --- |
| 85 | BuffManager() | createBuffManager；appliedBuffs/ids空、combinedEffects零、Dirty=true；NetFields描述导出，不伪同步网络。 |
| 92 | GetValues() | getBuffManagerValues；非dirty直接缓存；dirty清零/stopGlow→逐buff累加/顺序glow→重建ids→实际装备effects→local显示dirty→Dirty=false→夹真实游戏stamina上限。 |
| 129 | SetOwner(Farmer) | setBuffManagerOwner；只换ownerId，不擅自清buff或设dirty。 |
| 136 | IsApplied(string) | isManagerBuffApplied只查appliedBuffIds，不偷偷改查dictionary。 |
| 143 | HasBuffWithNameContaining(string) | hasManagerBuffNameContaining，大小写敏感substring，非法null明确拒绝。 |
| 156 | IsLocallyControlled() | isBuffManagerLocallyControlled，真实owner/local ID相等；缺任一身份明确拒绝。 |
| 163 | Apply(Buff) | applyManagerBuff；null/空id/无效duration警告；有效但非local直接忽略；先同idRemove、再Add、按序actions/display IDs/dirty/OnAdded。 |
| 210 | Remove(string) | removeManagerBuff；仅local，先OnRemoved、再dictionary/ids/updatedIDs三个移除（非短路），任一变化才dirty。 |
| 226 | Clear() | clearManagerBuffs，local且按appliedBuffIds逆序Remove。 |
| 239 | Update(GameTime) | updateBuffManager；非local无更新，ids逆序查buff/计时/过期Remove，dirty才GetValues。 |

18个属性均由 `getBuffManagerProperty(state,name,p)` 经GetValues派生，不维护第二份独立属性缓存：

| 源行 | 属性 | 返回语义 |
| --- | --- | --- |
| 31 | CombatLevel | C# int向零截断 |
| 34 | FarmingLevel | int |
| 37 | FishingLevel | int |
| 40 | MiningLevel | int |
| 43 | LuckLevel | int |
| 46 | ForagingLevel | int |
| 49 | MaxStamina | int |
| 52 | MagneticRadius | int |
| 55 | Speed | float32值 |
| 58 | Defense | int |
| 61 | Attack | int |
| 64 | Immunity | int |
| 67 | AttackMultiplier | float32值 |
| 70 | KnockbackMultiplier | float32值 |
| 73 | WeaponSpeedMultiplier | float32值 |
| 76 | CriticalChanceMultiplier | float32值 |
| 79 | CriticalPowerMultiplier | float32值 |
| 82 | WeaponPrecisionMultiplier | float32值 |

NetFields getter:27以及源AppliedBuffIds/CombinedEffects.NetFields只作为同步字段描述 `BUFF_MANAGER_NET_FIELDS`，本模块无假Netcode。Player由ownerId代表，CombinedEffects→combinedEffects，AppliedBuffs→appliedBuffs记录，AppliedBuffIds→appliedBuffIds，Dirty→dirty。source buffsDisplay.updatedIDs为外部集合，本模型updatedIds及Add/Remove意图需宿主与真实Display保持同一快照，非另一个权威。

## 正式API与本地authority

```js
let state=createBuffManager({ownerId:actualPlayerId,localPlayerId:actualLocalId});
const p={
  shouldTimePass: actualVisiblePlayTimePasses,
  getEquippedItems: ownerId=>actualEquippedItems(ownerId),
  addEquipmentEffects: (combined,item,ownerId)=>actualEquipmentEffectReducer(combined,item,ownerId),
  getPlayerStaminaState: ({ownerId,combinedEffects})=>actualGameStamina(ownerId,combinedEffects)
};
const applied=applyManagerBuff(state,actualCreatedBuff,p);
const updated=updateBuffManager(applied.state,{elapsedMilliseconds:actualVisibleFrameDelta},p);
```

apply返回 `{state,applied,intents}`；remove/clear/update返回 `{state,intents}`；getValues返回 `{state,values,intents}`，getProperty返回 `{state,value,intents}`。必须继续持有返回state以保留dirty/缓存/计时变化。

ownerId/localPlayerId须实际非空字符串或安全整数，类型也须一致；provider.localPlayerId可覆盖会话local ID。不能靠两个null相等授予控制。pure参数不替代真实服务器/农场事务权限，宿主不可接受任意用户声称的ownerId/localPlayerId。

appliedBuffs是 `[{id,buff,dictionarySlot}]`，保留字典枚举位置，避免普通JS对象将数字buff ID重排。freeDictionarySlots/nextDictionarySlot按删除槽后进先出复用，保留.NET Dictionary同idRemove→Add常见槽复用行为与光效顺序；ids另按源显式Add，GetValues时重建成dictionary枚举。导出 `getAppliedManagerBuffs` 只读Buff克隆数组供Display使用。

## 食物/饮料替换与计时

**本文件源码没有food/drink分类清除逻辑**，只有id精确相同才Remove→Add。调用方可为项目真实食物与饮料使用各自固定id，从而食物互替、饮料互替、两类共存；具体ID/食谱buff必须从实际消费来源配置，不能按displaySource猜类型或清除其他增益。

同id替换先OnRemoved，删除旧dictionary/ids/Display更新ID，然后新buff存入、Add id、逐actionsOnApply→Display updatedID→dirty→OnAdded。新duration/effects完整替换，不取较大值、不叠旧同id时长。永久值仅 -2 合法；0/其他负数按源warn且忽略，不借此免费产生永久效果。

动作字符串仅当真实 `tryRunAction(action)` provider存在时执行纯计划：返回 `{success:boolean,intents?,error?,exception?}`；成功verbose、失败error并继续后续动作和buff应用。缺动作执行器明确拒绝，克隆输入不会留下半写状态。OnAdded/Removed默认调用共享Buff核心；自定义覆写必须返回 `{state,intents}`。

update只用共享Buff.update推进一次duration，逆序过期Remove；Manager不再另扣时长。共享源码使用 `time.ElapsedGameTime.Milliseconds` **分量**，即整数总帧ms%1000，而非TotalMilliseconds。宿主正常小帧delta可按实际可见游玩时间传入；长离线/切后台期间不调用、不用Date.now补偿。若需要真实总时间语义，应作为项目显式调整，而不能把传60000等价于源扣60000。shouldTimePass=false暂停、-2不推进，均沿共享核心；root可见游玩策略不是将健康数据当时钟。

## effect/glow/装备与游戏stamina

BuffEffects 12加性与6乘子字段在该阶段均按源Add相加，乘子不是在Manager里相乘。Speed和6乘子属性保留float32，其他11属性向零截断（超int32明确拒绝，避免JS异常数值）。

GetValues清旧glow后逐dictionary buff：只有非纯白且alpha>0才startPlayerGlowing(border=false,rate .05)。多个光效按源枚举顺序输出，不私自选最强或混色。重建appliedBuffIds后读取 **实际** getEquippedItems(ownerId)；非数组拒绝，非空每件须addEquipmentEffects(combined,item,ownerId) reducer，不猜所有装备无效果。无装备宿主可明确返回[]。

最后 `getPlayerStaminaState({ownerId,combinedEffects})` 必须返回实际游戏 `{stamina,maxStamina}`；输出clampPlayerStamina最小值计划。MaxStamina是玩家完整计算值，不能仅拿buff.MaxStamina当最终上限。GetValues即便远程主动调用也有聚合/glow/stamina计划，只有Display dirty限定local；Apply/Remove/Clear/Update才完全受local gate。纯缓存非dirty路径不重复这些效果。所有stamina均指游戏角色资源，不是现实健康建议或减脂评分。

## Display桥与未接入边界

`replaceManagerBuffDisplayState(state,buffs,{updatedIds?})`仅允许相同现有ID集合的displayAlphaTimer/alreadyUpdatedIconAlpha回写，可同步Display真实updatedIDs；不修改duration/effects、不加删buff、不设dirty。Manager发buffDisplayUpdatedIdAdd/Remove和setBuffDisplayDirty意图由宿主消费；Display只管图标alpha，不能再对duration计时，防止一帧扣两次。

原Glow/OnAdded粒子、actions、Display renderer、装备、游戏stamina与多人同步均为真实宿主依赖；缺provider明确拒绝或输出指定意图，不把动画意图当可见效果。未改实际consume、角色移动、农场存储或健康数据，本文件不等于正式料理buff已可玩。

## 唯一必要生命周期证明

`node /tmp/couplefit-buff-manager-proof.mjs` **PASS**：同food id重置与独立drink共存、顺序/聚合及int截断、暂停、过期移除、-2永久、local/remote/空身份守卫、Display只回alpha、clear、缺动作provider拒绝与失败action日志继续。`node --check game/ported/buffs/buff-manager.mjs`通过。不扩大测试矩阵，不改共享台账/宿主，不提交。

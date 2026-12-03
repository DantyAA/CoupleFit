# Fence 第一批：可嵌入正式建造账本的纯核心

2026-12-03。本批根据 `FENCE_SOURCE_METHOD_MAP.md` 中已逐成员解析的本地 Fence.cs 实现；来源 SHA-256 `6c592aeb08b57b43a1fd2770a49f3f622902dcda96c1f3fb8566976e3d040fe8`。另完整核对本地 `StardewValley.GameData/StardewValley.GameData.Fences/FenceData.cs` 字段及默认值，作为宿主数据契约。没有加载来源游戏资源、开预览、单独写存档或碰健康数据。

本批所有权仅：

- `game/ported/terrain/fence.mjs`：纯规则、事务计划、表现/导航契约。
- `tests/ported-fence.test.cjs`：29项独立行为测试。
- 本说明。

**当前是纯规则已实现并测试，正式地图/建造账本尚由主端接入；不是 Fence.cs 全文件完成。**

## 调查与实现依据

现有 Phaser/A*、建造材料事务、48px网格和已记录CC0 Fence.glb是可复用基础设施；当前 BUILDINGS 只有三件家具，无围栏规则/门状态或成熟兼容模块。该纯核心补的是已解析的明确业务缺口，复用既有建造存储与引擎，不另造游戏引擎、库存、网络、编辑器或预览。现有连接土块算法不能替代按材质/耐久/修理/门过滤的围栏邻接。代码与素材许可必须分别核实，本文不将来源可读误写为开源许可。

## 给主端的稳定接口

```js
import {
  createFence, validateFences, applyFenceCommand,
  fenceDrawSum, fenceRenderPlan, fenceObstacles,
  fenceIsPassable, fenceCanRepair, fenceProbeDrop,
  fenceCanRemoveWithTool, normalizeFenceData
} from './ported/terrain/fence.mjs';
```

一个围栏实例的精确字段：

```js
{
  id, itemId, col, row,
  health, maxHealth,
  isGate, gatePosition, gateMotion,
  repairQueued, heldItemId // null 或真实物品 ID
}
```

- `col/row` 为非负安全整数网格坐标；使用本项目48px世界格。外部必须检查实际地图范围、可建地形、建筑/树/农田/人物/宠物占用及材料；本模块不能冒充已检查位置。
- `createFence({id,itemId,col,row,isGate=false}, options)` 返回一个对象，**不发物、不收费、不写盘**。创建必须提供 `rng()`，范围 `[0,1)`；默认木栏初耐久 `(Health + [-1,1] 的0.01步长随机调整) × 2`。新建门按照源额外只将当前health×2，maxHealth不变。
- `validateFences(fences)` 拒绝未知字段、重复ID/格、坏数字、不合法门位置或门挂物；最多4,000段。界限/存储是本项目守卫，不是源最大数量；无软删除或自动重置。
- options：`catalog` 按自有 `itemId` 提供 FenceData 形状；`gateItemId` 默认源325、`torchItemId` 默认源93，主端应传自有目录ID；`cellSize=48`；`rng` 明确注入；`isMaster=true`；`timeOfDay=600`；`goldClockBuilt=false/goldClockOff=false`；可选 `canCloseGate(fence,bounds)` 返回严格true才允许关闭。
- `catalog[itemId]` 用来源字段名：`Health`、修理调整上下限、`Texture`、放置/拆除音效、`RemovalToolIds/Types`、`RemovalDebrisType`、`HeldObjectDrawOffset:{X,Y}`、两端物件X偏移。可选字段按源默认，null工具列表视为空；缺Health用源ResetHealth回退100。未知字段/不存在itemId拒绝，避免错材质被默认为木栏。Health必须>1且修理最小结果>0，是本项目校验，不是来源所有改模数据都可无条件通过。

### 单快照命令计划

```js
const plan = applyFenceCommand(fences, command, options);
// plan = {fences, consumed, drops, effects, removedIds, changedIds, handled}
```

输入数组和对象不变，所有变更只在结果副本；**主端必须在同一个建造快照事务内校验/扣 `consumed`、发放 `drops` 并保存 `plan.fences`**，任何一步失败整笔放弃。不要先存fences、再在另一个键扣料/发物。不支持存储、奖励或伪造服务端权限。

| command | 已实现规则 | 事务与外部要求 |
|---|---|---|
| `{type:'toggleGate',id,open}` | 6种合法连接开88/关0；四单端精确匹配相向双门，同一结果联动；非法连接强制关闭，耐久<=1不动。 | `canCloseGate` 可同时检查玩家/宠物格；任一半门被占用则抛GATE_OCCUPIED，整数组不变。含临时通行tile事件，宿主决定具体安全通过机制。 |
| `{type:'installGate',id}` | 非门合法连接；相向门范围校验、拒绝其他相邻门；卸下已有挂物返物；置isGate，**保留原itemId与耐久**。 | consumed一件gateItemId；drops只卸下的挂物。先确保门真实在包中；不可免费安装。 |
| `{type:'attachTorch',id}` | 非门空挂槽；生成初始化光源/声音事件。 | consumed一件torchItemId。挂灯不是独立重复发放灯具。 |
| `{type:'queueRepair',id,itemId}` | health<=1、未排队且itemId同当前基材；仅排队，不立即刷新health。 | consumed一件同基材物；队列应与消费同存，避免断网后重复收费。 |
| `{type:'repairNow',id}` | 源直接repair：主机随机[-1,1]调整，门调整归0，设置health及maxHealth。 | **管理/设施内部命令，不可作为免费用户按钮**；它不生成消费计划，因为源repair本体不收费。宿主需按调用场景授权，玩家修理应用queueRepair。 |
| `{type:'tick',id}` | 主机执行排队修理，按元数据随机区间；更新gateMotion/终点停止，非法开门连接纠正关闭；挂物tick事件。 | 不进库存；不在后台一帧一笔写存档。局部时间/表现节流与真实提交由宿主决定。 |
| `{type:'elapsedMinutes',id,minutes}` | 非主机不变；先执行排修；无有效Gold Clock保护时health-=minutes/1440；health<=-1且<=6:10或>18:00移除，无返物。 | minutes为显式**游戏分钟**，不是实际离线时长；同一事件只执行一次。设施保护由宿主状态决定，不由用户自传免费启用。 |
| `{type:'tool',id,tool}` | 重击且非近战优先卸挂物，此次不拆栏；门仅斧/镐拆并掉一件门；普通栏用名单“或”判断，完好差<0.5才返栏，4碎屑+6径向效果；返回handled=false可仍有变更。 | 工具为null或`{id,type,kind:'axe'|'pickaxe'|'melee'|'other',heavyHitter:boolean}`；id对应源BaseName，type由可信宿主映射源工具类型，不能直接信用户任意字符串冒充拥有工具。 |

`consumed` 元素 `{itemId,quantity:1}`；`drops` 元素 `{itemId,quantity:1,col,row}`。当前只是返物计划，宿主选择同账本入包或可拾取世界实体，但必须处理满包并保证不丢/复制。`removedIds/changedIds` 为提交后的差异提示，不代替revision。`handled` 保留源工具方法false的语义，不能以它判断是否有资源/物体变化。

`fenceProbeDrop` 保留源特殊probe语义：门物品probe固定false，空槽非门火把true，可排修同基材true；不执行命令、不消耗。它不代表玩家实际拥有该物。`fenceCanRepair` 本身不检查队列，与源CanRepairWithThisItem相同；queueRepair额外检查队列。

## 渲染与实际导航契约

- `fenceDrawSum(fence,fences,{gateItemId})`：N1000/E100/S500/W10加权，非按位掩码。仅邻格非门且health>1或排修，且同材质或查询者为通用门itemId才连接。
- `FENCE_DRAW_GUIDE` 完整16组合映射；自有图集可用方向拓扑重新画，来源帧数不等于已授权来源纹理。
- `fenceRenderPlan`：texture是宿主自有资产key；drawSum、intact、isGate、orientation、open、passable、splitLayers、heldItemId/heldOffset、bounds。frame为普通栏连接索引/破损1/孤门17；**合法连接门frame=null，要按orientation+open选自有门图层，不能画孤门17冒充**。竖向完整门splitLayers=true，主端需前后遮挡；heldOffset按cellSize/16将原4倍像素缩放适配到世界格。
- `fenceObstacles(fences,{cellSize})` 返回**当前不可通**的整格矩形{id,x,y,width,height}。普通栏即使损坏仍不可通；门位置>=88才可通。
- 正式提交门/摆放/拆除/损耗后，主端必须使用同一结果刷新Phaser物理和A*快照，取消或重规划旧路线；渲染“门开”而旧碰撞仍在不算完成。
- 每次邻居材料/破损/排修/门状态变化后需重绘相关邻居，并运行需要的门tick纠正非法开门。纯核心不偷偷修改宿主未传入的另一份场景数组。

## 明确适配差异与未接分支

1. 源update非法门在局部position=88时toggle(false)后又把旧局部88写回（Fence.cs207–224）。本实现保持关闭结果，不回写陈旧88；测试明确覆盖。门运动clamp0..88防止过冲导致图像/通行不一致，源只停motion而不clamp，此处为显式修复。
2. 源没有关门占位回调；本实现增加可选canCloseGate，防夹玩家/猫，双门整笔失败。宿主不能省略实际安全验收就声称支持了该保护。
3. 本项目统一所有Fence.Type为建造对象，转换时拒绝其他相邻门；源比较Type，若未来支持不同Type子类需补显式字段，不把所有材质误当Type差异。
4. 源repairQueued不存XML；本批以宿主快照字段保留队列供同事务消费与恢复，是明确的网页存储策略。当前仍无真实服务器权威、Net事件或断网验证，isMaster输入只是宿主契约。
5. 校验与未知目录拒绝是项目守卫；源缺FenceData可回退health100/错误纹理。本模块可对已知空metadata用100，未知item直接拒绝，防止损坏/不支持配置悄悄变木栏。
6. 尚未实现checkForAction的邻门转发、被围脱困（源北判断重复漏南）、Object基类投放回退、加载旧来源存档、角色携带/背包图、真正音效粒子/灯实体、素材生成、实际建筑材料配方与场景点击。这些仍需主端或后续批次，不标Fence.cs完成。
7. dropItem自身任意起终点掉落仍由宿主世界物品层负责；本批仅提供工具与卸灯的确定掉落计划。地形边界与移动围栏的合法性同样在建造适配层。

## 验证

`node --test tests/ported-fence.test.cjs`：**29 / 29通过**。包括16连接组合、异材质/破损/排修/通用门、构造门health与max差异、横纵双门、占位关闭整笔拒绝、非法开门纠正、安装保留材质/耐久且卸灯、probe、修理一次消费与主机、卸灯优先、工具ID或类型、完好阈值、门斧/镐、时段损耗/Gold Clock、竖门渲染层、输入不变与坏数据拒绝。

这证明纯核心的列举规则，不证明手机视觉、正式点击、联网、素材或Fence全文件完成。未写健康记录、未清游戏或其他存档、未自行提交。

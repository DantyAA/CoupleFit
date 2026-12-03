# 世界木牌正式宿主：批次 01

本批仅新增 `game/world-sign-host.mjs`，复用已逐成员转译的 `ported/objects/sign.mjs`、真实 Item 复制/序列化与实例背包。来源及源 SHA/135 行/成员覆盖见 `SIGN_BATCH_01.md`；本批是 CoupleFit 宿主适配，不再次声称读取新的源文件，也不把反编译代码称为开源。没有复制原游戏目录、贴图或新增钱包。

## 可执行契约

- `createWorldSignLedger()`：`{schemaVersion:1,revision:0,nextId:1,signs:[]}`。
- `validateWorldSignLedger(ledger)`：严格字段、唯一 `sign-N`/格子、合法递增 ID、有限 revision、最多 1000 牌、合法 farm-grid tile；成功返回输入，失败抛 `WorldSignError`。
- `applyWorldSignAction({ledger,bank,materials},command,context)`：纯事务计划，返回 `{ledger,bank,materials,outcome}`。所有输入先验证并复制，失败不改输入；成功只将木牌 revision 加一。bank 始终完整保留（包括 revision、时钟、份额、槽位、metadata）。

牌记录为 `{id,tileId,displayItem,displayType}`；空展示必须 `null/0`，非空展示必须源 Item 合法、count=1、`inventoryForbidden:true`、displayType=1..5。拒绝保存源明确的临时 metadata；其余颜色、品质、modData、风味等持久字段保留。

| command | 真实行为 |
| --- | --- |
| `{type:'create',tileId}` | 实际探索材料 driftwood 扣 2，真实位置授权和项目 `(BC)world_sign` factory 校验后建立空牌 |
| `{type:'move',signId,tileId}` | 先验证靠近原牌、目标可放和无其他牌，再移动；展示不变 |
| `{type:'reclaim',signId}` | 靠近后删除牌及其展示投影，退 2 driftwood；不退展示物品 |
| `{type:'setDisplay',signId,bankSlot}` | 从本次真实 bank 精确非空槽，调用源 `checkSignForAction` + `getOneItemInstance`；不扣原物品，展示只读复制 |
| `{type:'setDisplayMaterial',signId,itemId}` | 仅现有 `EXPLORATION_ITEMS` 白名单、当前真实材料数量 >0；由项目 registry 创建一份显示输入，共用源展示流程，不扣材料、不镜像 count 库存 |
| `{type:'clearDisplay',signId}` | 清展示，不增物品/材料 |

每命令可带 `expectedRevision`，不等于现木牌 revision 直接拒绝；其他未声明字段拒绝。材料记录只接受真实探索目录 key/非负 safe integer，扣费/退款溢出均拒绝。

## 必须由正式主端提供的上下文

```js
{
  canPlace: ({type,tileId,sign,ledger}) => /* 本次 fresh 世界占地检查，严格 true */,
  near: tileId => /* 本次真实 actor 与原牌距离检查，严格 true */,
  createSignBaseObject: (tile,itemId) => /* itemId 必须 world_sign；真实 registry (BC)world_sign + tileLocation */,
  createMaterialItem: (id,count) => /* 可选，仅 setDisplayMaterial：真实 registry (O)id、count1 */,
  actorIsMoving: false // 可选；实际源 setHaltAfterCheck / coin 意图由 outcome.effects 给主端
}
```

`createSignBaseObject` 返回值必须通过 Item 校验，qualified ID 必须 `(BC)world_sign`。`createMaterialItem` 返回值必须 `(O)选中材料`、count1、非库存禁入投影；缺 factory 明确拒绝。其返回值是展示输入，绝不放入 bank。tile 给 factory 为 48px 农场 tile 的整格坐标，场景绘制转换由主端负责。

主端必须在现有 farm 共享写锁内，读取同一 farm snapshot 的 ledger/bank/materials、当前位置、真实障碍与权限，用 farm CAS 一次保存返回三份；本模块不另存档、不伪装网络 mutex，也不检查健康数据。木牌自己的 expectedRevision 不能代替 farm CAS。create 的玩家距离/有效放置范围也由 `canPlace` 验证，不能传恒 true 到正式世界。

## 展示份额与防复制

源 Sign 展示本来使用 getOne 而不消耗持有物。本项目将展示副本标记 `inventoryForbidden:true`，只能保存在牌记录；验证使用源 `assertItemInstance`（它能验证展示副本）而非 bank validator。真实 `applyInstanceBankCommand` 会以 `INSTANCE_OWNERSHIP_TRANSFER_REQUIRED` 拒绝此投影。没有“取出展示物”的命令。搬牌保留投影；回收删除投影且只退建牌材料。源 Sign 分类决定对象/帽子/大型对象/戒指/家具 1..5，未虚构原图集。

## 一条必要证明

一次合成 Node 链通过：真实 bank 番茄 7 份、quality2/color/modData → 消耗 2 漂流木造牌 → 槽位展示副本1且原 bank 全字段仍7 → 投影加入 bank 被拒 → 搬牌保持投影 → 放置拒绝不改原位置 → 真实材料只读展示仍剩2、无材料时拒绝 → 回收剩4且牌/投影删除 → ledger JSON roundtrip 有效。

结果：`PASS world sign create/display7-preserved/forbidden-bank/move/material-view/reclaim atomic conservation`。未扩大测试矩阵、未运行新浏览器预览。

## 边界

主端仍需接现 farm 快照、真实锁/CAS、world 占地/可达性、靠近上下文、项目 registry factory、场景点按/绘制与 source effects。源 base Object draw/网络字段/递归物品遍历仍沿既有 source providers；本批不宣称这些引擎内容已经正式接完。木牌不是容器，也不会建立第二物品库存。

## Formal farm delivery (2026-12-04)

The main Phaser scene now consumes this host. Ground context offers creation for two owned driftwood; real world sign pointer opens the item/material selector. Source Sign.checkForAction drives display-only getOne; source Sign.draw plans drive item offset/shadow with project artwork. Original item count and metadata remain owned only in the instance bank. Reclaim clears the display and returns the two construction materials, never a new copy of the displayed item. Display, ledger, material debit/refund and bank persist in the same farm revision. Buildings/paths/actors are freshly checked and existing farm lock/CAS applies. Unsupported clients refuse writing this optional capability. Soil, grass, buildings and chest placement respect the sign footprint.

One bounded store check and actual mobile-viewport canvas click → clear → select owned carrot → reload passed. Write rejection leaves the previous snapshot intact; original seven carrots and the synthetic health sentinel remain unchanged. Build passed. Screenshots: screenshots/world-sign-world.png and world-sign-view.png. No broad repeated regression suite was run. Move has a transaction but not a dedicated UI yet. Unknown item art remains a name fallback; network providers remain unbound. Sign therefore stays partially integrated.

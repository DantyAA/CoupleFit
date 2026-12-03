# LostItemQuest 第 01 批

完整读取 `Stardew Valley/StardewValley.Quests/LostItemQuest.cs`：137 行，SHA-256 `51cb85e64e9d482389382faeb1629f86c37ba41799cd629a2e1f5cc3ecebabec`。**2 构造器 + 4 方法 = 6 行为成员**，另 7 个子类 Net 字段。来源为本地反编译目录，授权边界沿用现来源审计，不将反编译称为开源，不复制原任务数据/剧情文本/图集。

交付 `game/ported/quests/lost-item-quest.mjs`。调查既有模块后复用 Quest 基类、DescriptionElement 解析、Item 的 qualifiedItemId/cloneItemInstance；没有另造库存或任务存档。现有任务模块尚无失物流程，新增薄纯规则适配，不引入第三事件库。本文所有“地图/物品交付”均是明确 intent/provider，**不声称当前正式地图已有失物拾取**。

## 字段与接口

| 源字段 / XML | 状态 | 默认 |
|---|---|---|
| npcName | npcName | null |
| locationOfItem | locationOfItem | null |
| ItemId / itemIndex | ItemId | null，qualified object ID，不另建 itemIndex 余额 |
| tileX | tileX | 0 |
| tileY | tileY | 0 |
| itemFound | itemFound | false |
| objective | objective | null，DescriptionElement 值 |

`createLostItemQuest()` 对应空构造，不查询 registry、不改变基类默认 questType0。`createLostItemQuest({npcName,locationOfItem,itemId|ItemId,tileX,tileY,...baseFields},p)` 对应参数构造：qualifyItemId(raw)??raw、查询 getItemDataOrError，严格要求返回 typeId `(O)`。原参数构造设置 **questType9**（与 harvest 共值），未自行改为别的枚举。未知/非对象类型明确拒绝。

`adjustLostItemQuestLocation(state,{name|Name},p)` 返回 `{state,intents}`。未找到且位置名匹配时调用 createObject(ItemId)（返回真实 Item 实例），依次 removeOverlayObject/addOverlayObject，新增 item 复制保留元数据并设置 tileLocation、questItem、questId、isSpawnedObject。使用真实 Item core 验证实例/qualified ID；不直接改当前地图、库存或物品数量。宿主必须原子应用替换，否则不能把两个 intent 单独提交。

`checkLostItemQuest(state,{n|npc,item,probe},p)` 返回 `{state,intents,matched}`：

1. completed 立即 false、无 intent。
2. 未找到且 item qualified ID 匹配：probe 不改；正常 itemFound=true，getCharacterFromName 取 NPC 展示名（null 时回退内部名），loadString 提示，stopPlayerAction/objectDialogue、回交 objective、jingle1。**拾到本身仍 matched=false、未完成、不发奖励。**此处源并不要求 item.questItem/questId 相同，不擅改源判定；正式宿主应只传真实合法拾取事件。
3. 已找到且 n 为 npcName 对应村民，且最新 inventoryContainsId(ItemId) 为 true：probe 只 true；正常调用 base questComplete，再 setNpcDialogue/drawNpcDialogue、friendship+250、removeFirstItemFromInventory(count1)；只生成消费 intent，没有擅自改库存。宿主需要同快照执行严格扣除，失败整体回滚，防止完成后消费失败。
4. 原 number1/number2/str 在此文件未使用，不虚构行为。

`reloadLostItemQuestObjective(state,p)` 在 objective 非 null 时复用 loadDescriptionElement 更新 _currentObjective。**源声明是 `public new void reloadObjective()` 而非 override**；这里只提供具体类显式调用，不误将它安装成 base virtual reload hook，保留源成员隐藏差异。HOST 若明确采用它，应登记为目标端适配决定。

`LOST_ITEM_QUEST_NET_FIELDS` 是 base15+子类7的22项描述，不提供 Netcode/多人权限。

## 全成员对应

| 源行 | 成员 | 可执行实现 / 依赖 |
|---:|---|---|
| 40 | LostItemQuest() | createLostItemQuest()，原默认值 |
| 51 | LostItemQuest(string npcName,string locationOfItem,string itemId,int tileX,int tileY) | 有参 createLostItemQuest；真实 registry qualify 与对象类型检查；基类 id 在默认时为 null |
| 65 | initNetFields() | LOST_ITEM_QUEST_NET_FIELDS，仅数据描述，未冒充联网 |
| 75 | adjustGameLocation(GameLocation) | adjustLostItemQuestLocation；物品未找到/地点匹配；替换 overlay 与 questItem/questId/IsSpawnedObject 标记 |
| 90 | new reloadObjective() | reloadLostItemQuestObjective；明确 concrete 方法隐藏语义 |
| 98 | checkIfComplete(NPC,int,int,Item,string,bool) | checkLostItemQuest；全部 found/return/probe/completed 分支；base completion 复用 |

辅助核查 `ItemExtensions.HasTypeObject`（ItemExtensions.cs19–21）仅为 HasTypeId("(O)")，不是 BC 也算对象。感谢对话读取 base getRawQuestFields 的第9列，缺失/空白回退 `Data\\ExtraDialogue:LostItemQuest_DefaultThankYou`；只保留键/原数据 provider，未复制感谢词。

## 必要证明与接入边界

唯一 Node 合成链 PASS：自有物品注册→正确地图生成两个 overlay intents→真实 item 事件置 found（不完成）→probe 回交保持未完成→NPC 回交完成，仅一个 count1 消费 intent→再次回交没有任何 intent；原输入快照未改。空构造 type0/参数构造 type9 也在同链检查。无私人健康数据、没有测试矩阵。

本批为 **可执行适配已交付、正式地图/库存/NPC宿主尚未接**。没有修改 store/main/ledger/ItemDelivery。源 createObject 与 NPC/lookups/文本、背包 contains、overlay 操作必须来自真实宿主。原 NPC、原地图、任务奖励没有凭空生成。parent 后续接线要在农场权威快照中同时完成任务与 removeFirstItem，不能只消费完成标记；健康评分/健康积分不受此文件写入。

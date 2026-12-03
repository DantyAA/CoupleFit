# 交付数量流程：正式共同委托簿接线

2026-12-04。复用ItemDeliveryQuest的Item qualified ID、clone/split和原Quest完成/领奖状态；不造第二钱包、物品仓库或NPC。

## 真实交付与原流程边界

从原checkItemDeliveryQuest抽出 `planItemDeliveryStack`：同一有效物品堆足量才消费，probe不扣物，真实split保留品质/modData等全部metadata。原NPC check继续保留村民/目标/物品门、短堆对话和友情/完成intents；抽出planner没有允许任意receiver绕过该NPC方法。

共同委托簿是**明确的项目替代接收入口**，仅复用上述扣物planner与Quest基类完成，不伪造NPC/友情或宣称地图NPC交付完成。新增一次性“3个胡萝卜→45经营币”补给委托：必须先接取，交付会消耗物品，页面明示数量和消耗；完成不自动发钱，下一步显式领取。该材料是委托消费，不是假称已存入可取出的家庭储物箱。数值为本项目游戏平衡，不是原任务数据、健康评分或现实奖金。

普通农作物仍用既有count库存：投影最多999份的当前可用堆，仅按planner实际consumed3从总数扣除；1005份交3后为1002，不丢999之外的余量。实例背包品质物品没有被暗中换成普通作物；未来需独立接实例交付。

journal schema3只读升级1/2，保留全部旧任务接受/完成/已领奖状态，首次成功事务才落新格式；原farm版本/键、健康数据和旧源快照保持。交付/任务完成同一farm写锁、revision检查和单次setItem；金币另一步同快照领取一次。

## 交互与必要证据

- 手记显示“背包拥有/需要数量”、明确“交付3个胡萝卜”；有足量物品才出现交付动作，不再把交付进度误当背包数量。
- 长手记仅列表滚动，现有标题/关闭按钮保持可见；未新增常驻底部按钮。
- 必要store链覆盖probe/品质2物品5交3余2/源NPC门、失败写不扣物、1005交3余1002、重复交付拒绝、完成后显式领奖、旧schema2只读迁移，通过。初次检查暴露base questType覆盖子类类型，已在host明确传Delivery3/Resource10并修复，通过后才算证据。
- 430px隔离浏览器实际菜单→接取→交付3→确认背包0且金币未加→领取45→检查持久claimed/合成健康哨兵未变，pageerror为空。目视检查交付前后文字、长列表与关闭按钮，截图在 `screenshots/quest-delivery-before.png` / `quest-delivery-after.png`。
- 一次focused只读审查未发现守恒/迁移/NPC/probe回归；审查不代替UI、联机或全局并发验收。本批生产构建通过（4.10 秒），git diff --check 通过；未运行整套长回归。

## 剩余

原NPC/地图/对话入口、实例背包交付、全部随机任务内容、来源数据/文本许可与联机权威仍待接入。本批不把ItemDeliveryQuest标为完整玩法。LostItem/SecretLostItem/SlayMonster同批仅纯适配和成员对应，真实地图/战斗/任务物品不在本批。

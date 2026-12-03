# 采集与钓鱼委托：正式同快照接线

2026-12-04。沿用前批 Quest 生命周期、统一 farm store、现菜单手记和原鱼篓，不新增钱包、任务事件库或独立存档。

## 实际接入

- `explorationGather` 成功后，从返回的真实 item/quantity 给 ResourceCollectionQuest 计数；失败、冷却、已有背包数量不计。自有委托采4份枯木，之后可用同批材料做木雕或其他既有玩法。
- 统一 fishery 内的 `fishing/reel` 成功后，按这次 pending 的真实鱼种记1次 FishingQuest；cast、cancel、过早reel、重复reel、放养取回及普通库存变化都不是钓获。自有委托钓2条银光小鱼。
- 数量达标仍不完成、不自动发币。手记出现“记入共同手记”，记录后才显示“领取报酬”；只发固定项目经营币18/25一次，材料/鱼均保留。
- journal 升级为schema2，严格校验schema1原三项并只读补新项，保持旧接受/完成/已领状态；原farm外层版本/键不改。下一次成功事务才写升级；旧写者拒绝未知能力，防吞字段。

## 与源流程的明确区别

ResourceCollectionQuest/FishingQuest 原本要求和真实发布NPC对话回交。当前CoupleFit世界没有这些NPC，因此首批家庭委托**明确替换为共同手记记录接收**：`ProjectQuestJournal`为本项目接收点标识，仅供原目标描述意图投影，未创建NPC、未伪造IsVillager、未发NPC对话事件。数量累计复用源子类，显式记录调用基类完成；原NPC回交分支仍保留在纯模块中待真正场景接线。这不是原版NPC交付已经完成，也不是自动采完即奖励。

项目任务说明、数量、经营币为自有平衡数据，不是原作对白或健康评价。普通游戏活动不产生健康积分，不影响真实体重、夫妻比赛、奖金、健康钱包或原私有记录。

## 必要证明

`tests/quest-journal-farm.test.cjs` 新增一条链：旧journal只读升级保留已领→实际采集/冷却/过日/采集→未记录不能领→记录领取且材料不变→实际cast/reel两次→无pending重复reel拒绝→记录领取且鱼保留→同farm键重载，通过。鱼种在隔离合成pending中固定，保留真实cast/readyAt/reel协议，不使用用户数据。

实际430px隔离浏览器：菜单→手记→记录→领取→核对同一farm金币/claimed，pageerror为空；截图保存在 `docs/integration/screenshots/quest-journal-report.png`，已目视检查430px纸张手记、领取状态与滚动布局；Vite生产构建通过。不代表全套浏览器或CI通过。

## 剩余

真实NPC关系/对话/地图回交、ItemDeliveryQuest实际世界入口、更多采集/捕鱼来源、Quest世界/统计/音效intent消费、联网权威与对应人物素材尚未全部接线。原随机任务目录需要真实数据/provider，本批不伪造NPC/原价格/原季节物品。三个源文件均不标完整玩法完成。

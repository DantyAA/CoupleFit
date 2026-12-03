# 挤奶桶与剪毛剪批次 01

2026-12-04。完整读取本地两个源文件：

|源文件|行数|SHA-256|
|---|---|---|
|StardewValley.Tools/MilkPail.cs|135|`a3530c3054f32457ac8c07176c1f4dbd5bcfbfd2ce3e4a2c527617087c663ba1`|
|StardewValley.Tools/Shears.cs|115|`305b82e75b5415d95a3358bc8e4efa7e6c7e8fbb80dba2666d0e5f6e437901e5`|

新增 `game/ported/animals/animal-harvest-tools.mjs`；修改既有farm-animal-lifecycle-host、animal-care、animal-view叶模块。来源沿既有逆向输入审计，不标为开源许可。复用已实现CanGetProduceWithTool、HarvestType、成年判断、品质批次、同快照资源计划与现经营材料，不把新工具塞进严格限定四种农具的tool-rules存档结构。

## 逐成员覆盖与引擎缺口

|源成员|MilkPail行 / Shears行|实际对应|
|---|---|---|
|构造器|17 / 17|createAnimalHarvestTool；不可堆叠，基础名称MilkPail/Shears，源显示名Milk Pail/Shears，菜单索引6/7|
|GetOneNew|23 / 23|copyAnimalHarvestTool；重新构造空目标、非使用中工具，不复制动物引用|
|initNetFields|28 / 28|源finishEvent语义由宿主原子命令结束及明确finish意图表达；**未伪造Netcode注册/网络事件回放**|
|beginUsing|35 / 35|beginAnimalHarvest；源MilkPail 287+方向、Shears 283+方向，4帧×50ms、Halt/UsingTool/CanMove锁；桶成功目标emote20、Milking、暂停1500ms、友情+5。工具矩形64×64和Utility.GetBestHarvestableFarmAnimal目前正式DOM面板按动物ID选择，不宣称地图空间挑选已实现|
|playSnip|无 / 49|剪毛DoFunction输出scissors音效意图，未导入原音频|
|tickUpdate|88 / 54|原lastUser/base tick/finishEvent.Poll由宿主命令完成边界代替；没有后台假tick或网络确认|
|DoFunction|95 / 61|doAnimalHarvest；成年/正确工具/真实品质批次/容量；金饼干工具产物翻倍；成功清空原产物、RecordAnimalProduce意图、coin音效、纹理重载、游戏farming经验5；剪毛友情+5。源stamina4作为明确成本意图返回，现角色尚无对应体力宿主，未扣真实健康积分|
|finish|122 / 102|finishAnimalHarvest完成意图；不会自行保存/广播finishEvent|
|doFinish|127 / 107|清目标与使用状态、释放移动、停动画、canReleaseTool意图|

两个文件共17个显式可调用成员（桶8、剪9）均逐项核对；机械核心/事务真实执行与引擎意图/未接分支在表中分别列明，不能据此宣称地图人物挤奶/剪毛、网络动作和音效全部视觉验收。源失败对话依赖本地化字符串/延时调度，本批以中文错误拒绝表达，不导入原文本。源桶友情在begin成功时增加，剪毛在收取成功后增加；本宿主将整个动作原子提交，失败不会只发友情而未发物。

## 真实工具所有权与schema3

仅`supportsAnimalHarvestTools:true`且已有supportsFarmAnimalLifecycle的客户端，在成功动物命令中把schema1/2内存升级为3；不启动自动写。仅旧lifecycle能力仍保持schema2。schema3继续保存旧品质/Grass字段，新增：

```
harvestTools: {MilkPail:false, Shears:false}
harvestProgress: {farmingExperience:0, lastAction:null}
```

lastAction成功后为`{animalId,tool,day,effects}`；load验证拥有该工具、有效游戏日及有限意图列表。farmingExperience是游戏经营经验，不是减脂分或健康积分。旧schema3写入缺新能力明确拒绝ANIMAL_HARVEST_CAPABILITY_REQUIRED；projectAnimalCareLegacy仅用于原规则校验/运算，删除新工具字段的投影从不落盘。品质assert/reconcile与完整schema校验均支持3。

命令契约：

- `{type:'buyHarvestTool',tool:'MilkPail'|'Shears'}`；opts必须提供`toolEconomy:{coins,materials}`。真实成本为项目自有设计：桶80经营币+driftwood3，剪90经营币+pebble3，**不是声称源工具文件包含该配方**。已拥有/余额或材料不足拒绝，只有成功购买返回额外toolEconomy新快照；root同farm事务保存coins与exploration.inventory，绝不发免费工具或健康奖励。
- `{type:'collect',id,tool:'MilkPail'|'Shears'}`；牛羊依次检查工具已拥有、源CanGetProduceWithTool、成年与真实待收产物；批次品质保留、原stored清零、品质索引与inventory同快照变化、游戏经验与友情按源时点计划一并写入。
- `{type:'collectAll'}`只收HarvestType=DropOvernight的地面产物（当前鸡蛋）；不能绕过牛羊工具。工具产物未选错工具会保留，不被批量动作吞掉。

源工具每次取currentProduce；项目当前明确允许累积产物，为保护已有收成，本工具一次收取该动物全部待收品质批次，品质不丢、经验每次动作5，不按批次重复刷。金饼干若真实启用时对工具输出翻倍；当前无金饼干UI/获取入口，不宣称已上线。

## 正式叶UI

`createAnimalView`新增显式supportsAnimalHarvestTools参数；为true或读schema3显示工具制作成本/已拥有状态，牛羊显示“挤奶/剪毛”并缺工具禁用；鸡蛋批量按钮只收鸡蛋。工具按钮发送真实tool command。轻量200ms Web Animations仅是现面板动作反馈，复用浏览器成熟API，不冒充角色骨骼动作。真实动画/音效意图已保存在lastAction.effects，主场景仍需把它们对应到已有角色动作框架；未拥有main文件本批不自行写入。

root负责本批正式farm命令白名单、新capability、toolEconomy单快照保存、main向UI传true和Grass新能力转发。非购买命令不返回或覆盖经营余额。root接入完成前，不把本纯宿主检查称为已完成浏览器试玩。

## 一次必要守恒核查

真实三物种目录连续3天：批量只收鸡蛋3、牛奶/羊毛各1保留；未拥有/错误工具拒绝。成功扣170经营币+driftwood3+pebble3后，正确桶/剪分别取milk1/wool1，品质索引相等；farming经验10，牛羊友情各+5。重复购买不再扣款；旧工具writer拒绝，旧onlyLifecycle客户端仍生成schema2。

结果：`Schema3 tools: paid 170 coins+3 driftwood+3 pebble; collectAll eggs only; owned correct tools milk/wool once with preserved quality; XP10/friendship5 each; old tool writer/duplicate purchase rejected; schema2 opt-in unchanged`。只用合成游戏数据，无健康数据，无浏览器矩阵。

## 正式农场接线补充（主端）

main/store/Grass均转发supportsAnimalHarvestTools，schema3所有写入口拒旧writer，原schema2仅生命周期客户端仍保留原兼容。farm买工具白名单执行返回toolEconomy并与持有标记一起保存；全局品质assert/reconcile覆盖schema>=2。一次真实持久store链：原barn/领牛羊/3次明确过日→扣170币、漂木3、卵石3制作→正确工具取奶1羊毛1、品质索引与游戏经验10同存；未持有/错工具/旧writer拒绝，健康合成哨兵不变。日志/tmp/couplefit-animal-tools-farm.log。未把头像工具动画意图冒充已播放的地图动画。

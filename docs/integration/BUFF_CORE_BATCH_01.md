# Buff 核心第 01 批

完整读取本地 `Stardew Valley/StardewValley/Buff.cs`：269行，SHA-256 `c044de4e206e3d88b2261db6ca4bbd3a2030b830fa739f06742eb9b0a1635a61`。**1构造器+5方法=6行为成员**，原状态15字段与常量完整保留。来源为既有本地反编译目录，沿用来源审计，不称为开源，不复制原数据、贴图或文本。

交付 `game/ported/buffs/buff.mjs`。调查现有 BuffData/BuffEffects 后直接复用 `normalizeBuffData/createBuffEffects/addBuffEffects/buffEffectsHasAnyValue`。源 Add(BuffAttributesData)为字段赋值、Add(BuffEffects)为累加，两者使用现有正确分支，不另写一套效果计算。未新增全局状态、玩家统计、健康评分或存储键。

## API与原状态

`createBuff({id,source=null,displaySource=null,duration=-1,iconTexture=null,iconSheetIndex=-1,effects=null,isDebuff=false,displayName=null,description=null},p)`→state。状态全部源lowerCamel：millisecondsDuration、totalMillisecondsDuration、effects、id、displayName、description、source、displaySource、iconTexture、iconSheetIndex、glow、displayAlphaTimer、alreadyUpdatedIconAlpha、actionsOnApply、visible。

C#初始 Color 结构体为零，所以 glow 默认 **[0,0,0,0]**，没有擅自改成white。iconSheetIndex默认字段值0，duration初始0；参数duration=-1与iconSheetIndex=-1是“不覆盖”哨兵，不是实际默认计时值。displayAlphaTimer0、alreadyUpdatedIconAlpha false、visible true。

非null id要求真实 getBuffData(id) 返回data或null；缺provider明确异常，不猜存在原buff目录。data存在：文字由parseTokenText处理，GlowColor交stringToColor（null保留默认）；MaxDuration>0且大于Duration才nextInt(Duration,MaxDuration+1)，包括上限；图集TileSheets\\BuffsIcons使用getBuffsIconTexture，其余loadTexture。贴图handle由宿主提供，不声称有原素材。Effects使用属性构造，ActionsOnApply复制保存，不由Buff.OnAdded执行。

依次应用显式duration/icon/name/description覆盖；isDebuff默认 **false**（不会自动取data.IsDebuff），仅显式null才取数据默认。isDebuff true且isWearingRing("525")时剩余毫秒整数除2，ENDLESS=-2不减半；totalMillisecondsDuration在减半后设为最终值。额外effects才使用完整BuffEffects累加。

`updateBuff(state,{elapsedMilliseconds},p)`→`{state,expired,intents}`。ENDLESS直接false；其余必须有shouldTimePass布尔/函数，暂停false时不扣时间。输入帧毫秒截断后%1000，忠实源 `time.ElapsedGameTime.Milliseconds` **分量**，不是TotalMilliseconds；宿主如已传0..999分量不会重复缩放。帧超一秒不擅自按总量扣除。允许到0/负数并expired=true，不夹0伪造剩余时间。

id13（slimed）只在 old%500 < new%500 且 old<3000 时产生broadcastTemporarySprite：原index44、玩家脚底相对位置、Green颜色乘0.5、length8、随机flipped、interval70、scale1。RNG顺序nextInt(-8,12)、nextInt(-32,-16)、nextBool，缺真实RNG明确拒绝。位置/地点/真正广播由host实现，不能用intent当动画已上线。

`onBuffAdded(state)`→`{state,intents}`：仅id19 frozen新增源纹理依赖/16×13矩形、脚底(-32,-21)、层深(StandingPixelY+1)/10000、单帧2000ms、scale4的视觉intent。`onBuffRemoved`为源空方法，返回无intent。不会在此改变任何玩家能力，聚合属于BuffManager。

`buffHasAnyEffects(state)`复用已实现effects检测。`buffTimeLeft(state,{loadString})`用源前缀键及整数分段构造 `分钟:十秒个位`，不擅自对ENDLESS加额外文本。`buffView/getBuffDescriptions`是目标端纯字段视图，后者仅返回既有displayName/description/displaySource；**Buff.cs没有getDescriptions方法**，逐stat格式属于BuffAttributeDisplay，不在本批重复实现。

## 逐成员表

| 源行 | 签名 | 对应 / 状态 |
|---:|---|---|
|161|Buff(string,string,string,int,Texture2D,int,BuffEffects,bool?,string,string)|createBuff；完整数据/参数优先级、随机时长、nullable debuff/ring/ENDLESS、effects两重载语义|
|215|HasAnyEffects()|buffHasAnyEffects|
|221|getTimeLeft()|buffTimeLeft；source整除与余数符号保留|
|228|update(GameTime)|updateBuff；ENDLESS/shouldTimePass、分量毫秒、slimed随机sprite、到期bool|
|251|OnAdded()|onBuffAdded；frozen视觉intent，实际世界依赖未接|
|266|OnRemoved()|onBuffRemoved；源无操作，不发返物/奖励|

BUFF_CONSTANTS保留glowRate float32 .05、ENDLESS -2、全部原技能索引、debuff字符串ID、fullness180000/quenched60000；不新增物品或实际效果目录。

## 唯一必要证明与接入边界

一次合成生命周期PASS：自有BuffData500ms/Speed1/debuff默认→显式isDebuff null继承数据→真实ring provider减半250ms→暂停不扣→1200ms帧按source分量扣200剩50→50到期；原输入不变；ENDLESS不扣、frozen一个视觉intent、OnRemoved空。没有私人健康数据、无测试矩阵。

本批 **可执行核心已交付，BuffManager/BuffsDisplay agent同步接线**；未修改它们或共享台账/宿主，未commit。真实player stats、shouldTimePass、装备/ring权限、trigger actions、渲染图集/广播、离线暂停策略由真实宿主负责。源负值/Int32越界与可序列化handle验证边界明确，未把视觉intent当实际美术、联机或永久奖励已完成。

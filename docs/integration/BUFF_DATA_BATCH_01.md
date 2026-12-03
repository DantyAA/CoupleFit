# BuffData 与 BuffEffects 可执行适配

本批实际调查 GameData.Buffs 全目录，只有 BuffData.cs、BuffAttributesData.cs 两文件；另完整读取运行时 BuffEffects.cs。三源共 297 行。BuffAttributesData 已由 `ported/data/objects/buff-attributes-data.mjs` 实现，本批直接复用并重导出，不重复复制，也不应在全局台账重复新增一次。新增两个代码文件：`ported/data/buffs/buff-data.mjs`、`buff-effects.mjs`。来源为本地反编译内容，不是开源授权或美术资源授权。

## 来源证据

路径相对 `../StardewValleyDecompiled/`，SHA-256 按原字节。

| 文件 | 行数 | SHA-256 | 本批状态 |
| --- | ---: | --- | --- |
| StardewValley.GameData/StardewValley.GameData.Buffs/BuffData.cs | 48 | `7909318e06d1369277f09415f06ae1f0623acf6170eff7c0f75b8161edc8aabf` | 全读，11 字段新增适配 |
| StardewValley.GameData/StardewValley.GameData.Buffs/BuffAttributesData.cs | 47 | `a8bdc06a72854ef4d360527ab89c8d0cc5c1c2947d639fc2c24e84482671d344` | 全读核查，复用既有 10 字段模块 |
| Stardew Valley/StardewValley.Buffs/BuffEffects.cs | 202 | `c2c8a6d1484a47577f9fed76eacfd45aec7c3843d23a46c19338c42e98a08941` | 全读，18 字段、2 私有字段组、NetFields 属性、7 构造/方法 |

## BuffData 全字段

| 源行 | 字段 | 源类型/默认 | 适配 |
| --- | --- | --- | --- |
| 10 | DisplayName | string null | 保留 token 文本，不假翻译 |
| 14 | Description | string null | 同上 |
| 18 | IsDebuff | bool false | 数据保存，未执行 Sturdy Ring 时长减半 |
| 22 | GlowColor | string null | 保留颜色文本，不造着色器/光效 |
| 25 | Duration | int 0 | Int32；-2 保留全天语义，不改为毫秒0 |
| 29 | MaxDuration | int -1 | 不自动抽样；源备注最大值大于 Duration 时才随机取值 |
| 32 | IconTexture | string null | 资产引用保留，未复制原图集 |
| 35 | IconSpriteIndex | int 0 | 保留 sprite 索引，未伪造对应贴图 |
| 39 | Effects | BuffAttributesData null | 非空调用既有完整属性 normalizer |
| 43 | ActionsOnApply | List<string> null | 复制/校验动作列表，不执行未知 trigger action |
| 47 | CustomFields | Dictionary<string,string> null | 复制保存模组扩展，不解释行为 |

`normalizeBuffData(input={},options={})` 复用共享 `shape`，默认拒未知字段，options 可显式允许扩展。保持 null 与空列表区别，Int32/布尔/字符串/字典校验与既有数据适配一致。源数据类没有自定义构造器、方法或行为属性。

## BuffAttributesData 全字段（复用）

源行 10 FarmingLevel、14 FishingLevel、18 MiningLevel、22 LuckLevel、26 ForagingLevel、30 MaxStamina、34 MagneticRadius、38 Speed、42 Defense、46 Attack，全部 float，默认0。没有 CombatLevel/Immunity/六种 multiplier，不能给 raw Effects 擅自新增这八项。既有 normalizer 按 finite number 校验，本批进入 BuffEffects 运算时统一转为 float32。

## BuffEffects 全成员

| 源行 | 成员 | 默认/源行为 | 可执行对应 |
| --- | --- | --- | --- |
| 10 | AdditiveFields | 引用12个 NetFloat，不是另一份余额 | BUFF_ADDITIVE_FIELDS 字段名顺序，仅引用同一纯状态 |
| 13 | MultiplicativeFields | 引用6个 NetFloat | BUFF_MULTIPLICATIVE_FIELDS；不复制字段值到第二账本 |
| 16 | CombatLevel | NetFloat0 | 同名 float32 |
| 19 | FarmingLevel | NetFloat0 | 同名 float32 |
| 22 | FishingLevel | NetFloat0 | 同名 float32 |
| 25 | MiningLevel | NetFloat0 | 同名 float32 |
| 28 | LuckLevel | NetFloat0 | 同名 float32 |
| 31 | ForagingLevel | NetFloat0 | 同名 float32 |
| 34 | MaxStamina | NetFloat0 | 同名 float32 |
| 37 | MagneticRadius | NetFloat0 | 同名 float32 |
| 40 | Speed | NetFloat0 | 同名 float32 |
| 43 | Defense | NetFloat0 | 同名 float32 |
| 46 | Attack | NetFloat0 | 同名 float32 |
| 49 | Immunity | NetFloat0 | 同名 float32 |
| 52 | AttackMultiplier | NetFloat0 | 同名 float32，不默认1 |
| 55 | KnockbackMultiplier | NetFloat0 | 同上 |
| 58 | WeaponSpeedMultiplier | NetFloat0 | 同上 |
| 61 | CriticalChanceMultiplier | NetFloat0 | 同上 |
| 64 | CriticalPowerMultiplier | NetFloat0 | 同上 |
| 67 | WeaponPrecisionMultiplier | NetFloat0 | 同上 |
| 69 | NetFields getter | owner BuffEffects，注册18字段 | getBuffEffectsNetFields；isNetworked:false，无 Netcode/XML 假实现 |
| 73 | BuffEffects() | 初始化字段组并注册字段 | createBuffEffects()，字段全部0 |
| 102 | BuffEffects(BuffAttributesData) | 默认构造后 Add(data) | createBuffEffects(rawData) |
| 110 | Add(BuffEffects) | 非null时18字段逐项 += | addBuffEffects(state,other)，两类字段全部加法；null保持 |
| 127 | Add(BuffAttributesData) | 非null时给十属性赋值 | applyBuffAttributeData(state,data)，**覆盖十项而非累加**；保留 Combat/Immunity/multipliers |
| 145 | HasAnyValue() | 任一字段 !=0 | buffEffectsHasAnyValue(state) |
| 167 | Clear() | 18字段=0 | clearBuffEffects(state) 返回独立零状态 |
| 183 | ToLegacyAttributeFormat() | 13项，十属性、两个占位0、末空串；Speed为float文本其余截断int | buffEffectsToLegacyAttributeFormat(state,{formatFloat}) |

AdditiveFields 的实际顺序为 Farming/Fishing/Mining/Luck/Foraging/MaxStamina/MagneticRadius/Speed/Defense/Attack/Combat/Immunity；不是源码声明顺序。Net字段登记沿同序再接六 multiplier。运算使用 Math.fround 保持 float32 累加与赋值，拒绝 JSON 无法保存的非有限数。

Legacy 输出顺序：Farming、Fishing、Mining、"0"、Luck、Foraging、"0"、MaxStamina、MagneticRadius、Speed、Defense、Attack、""。Combat/Immunity/multipliers 不在此旧格式。整数溢出转换明确拒绝；Speed 非整数必须注入真实 .NET 对应文化/精度 `formatFloat(value)`，不以 JS 精度长串冒充源 ToString；整数 Speed 可直接输出字符串。该 formatter 属文本兼容边界，不影响数值核心。

## 宿主接线边界

现模块只做数据与字段运算，未声称玩家 Buff 生命周期已接好。没有计时器、随机持续时间、Sturdy Ring 判定、行动触发器、光效、UI、战斗/移速/体力最终应用或联机同步。没有新增数据库/存储 key/钱包；不将游戏体力数值写回私人健康记录。

后续正式玩家属性宿主可持有一个 BuffEffects 状态，由已激活 Buff 列表重建：raw data 构造每 Buff，再 addBuffEffects 合并；不能对 aggregate 连续调用 raw-data Add 并误以为累加。实际 duration/action/装备规则仍需对应源与明确 provider，不可把 BuffData schema 通过当成效果已生效。

## 唯一必要证明

一次 Node 纯检查通过：`PASS buff data nested defaults/JSON + effect sum vs raw assignment/clear/legacy`。覆盖 BuffData -2/MaxDuration=-1/Effects=null、嵌套完整属性及 JSON 往返；两 Buff Farming3+2=5、multiplier .25+.5=.75；raw属性调用后 Farming 覆盖为1同时 Combat4/multiplier.75保留；输入不变、clear/hasAny、13项 legacy 顺序与未知属性拒绝。未运行矩阵或写真实玩家状态。

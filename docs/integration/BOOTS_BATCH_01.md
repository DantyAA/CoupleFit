# Boots.cs：装备实例、外观/属性融合与 BuffEffects

完整读取 `StardewValley.Objects/Boots.cs` **270行、8640字节**，SHA-256 `4856344be995e2e55bb0c8ba494570ad3144afc3b464b4e62704b1c4425982a1`。**2构造器+21方法、2属性、8字段（6Net字段+2缓存）**全部核查。来源为用户本地反编译参考，不宣称开源授权；未复制Data/Boots目录、原版鞋子、图集或装备奖励。

新增 `game/ported/objects/boots.mjs`。先查已有实现后复用 `BootsDataDefinition/ParsedItemData` 的真实slash记录与sprite index、Item的validateUnqualifiedItemId/base-copy/description width/recipe draw、BuffEffects的实际schema。基类onEquip/onUnequip/AddEquipmentEffects在既有Item core已核查为no-op；有真实子类base provider时先消费其计划。未引入第二装备账本、玩家健康属性或数值库。

## 立即可用 API

- `createSourceBoots(itemId=null,p) → {state,intents}`。默认构造仅category=-97和Net默认值，itemId=null的未入账模板，不可当已拥有合法鞋；带ID则复用Item的前缀检查/警告、真实definition记录reload。`p.definition`可直接传现 `createBootsDataDefinition`；否则用p.entries/getBootsData建立同样provider。项目没有真实Boots目录时创建指定ID明确失败，不默赠装备。
- `reloadSourceBoots`：现Parsed内部名/sprite、slash price/defense/immunity/colorIndex；int字段按Convert.ToInt32的普通十进制/前后空格/正负号校验及Int32范围，不宽松parseInt吞尾。无记录/字段或非法数值直接错误，未造默认属性。
- `applySourceBootsStats(appearanceBoots,appliedBoots,p)`：先reload外观鞋真实原属性；防御/免疫相同则清appliedBootSheetIndex，否则使用donor.getStatsIndex；复制donor防御/免疫/price，保留外观sprite/color，再loadDisplayFields。
- `sourceBootsDisplayName/sourceBootsDescription`返回 `{state,value,intents}`，保留lazy缓存。customized名称/合计属性说明经 `loadString`，换行/parseText/字体宽度经真实provider；没有默带原文字。
- `sourceBootsEquipmentEffects(state,effects,p) → {effects,intents}`先实际baseAddEquipmentEffects（缺省使用已核查Item no-op），再把Defense/Immunity加至现BuffEffects；仅游戏equipment effects，没有改现实健康评价或分数。
- `equipSourceBoots/unequipSourceBoots(state,actualPlayer,p) → {state,player,intents}`要求真实 `changeShoeColor(player,colorString)→{player,intents}`。equip用目录色表前缀及index，unequip按源'12'；没有凭空构造或修改global Farmer。
- `sourceBootsStatsIndex/sourceBootsSalePrice/sourceBootsColorString/sourceBootsDescriptionCategories`为原规则。sale=(defense+immunity)*100，**不以price字段售卖**；只有两者>0才返回2类，其他（即使都0）返回1类。
- `newSourceBootsCopy(state,p)`对应GetOneNew（重新按真实目录构造）；`copySourceBootsFrom(destination,source,p)`先现Item基类copy，再Boots额外stats/applied/color及名称缓存重算。源没有复制price，所以不能擅自把donor price带入GetOne副本。
- `sourceBootsTooltip/sourceBootsTooltipExtraSpace/sourceBootsMenuView`输出主题VM、字体测量/解析依赖及ref y结果，实例metadata完整。现Parsed的getRenderInfo为实际图集依据；缺图renderable=false，不假称可渲染。

## 全成员逐行映射

|源行|成员|可执行对应/依赖|
|---|---|---|
|14–30|6Net字段defense/immunity/tile/price/color/appliedIndex|state相同lowerCamel字段；NetInt/NetString只输出注册计划，不假造同步|
|34/37|displayName、description缓存|保留null/lazy，不在reloadData时擅自清缓存|
|40|TypeDefinitionId '(B)'|`BOOTS_TYPE_DEFINITION_ID`及实例字段|
|45–55|DisplayName getter|`sourceBootsDisplayName`，null才load，返回新缓存state|
|57–60|Boots()|`createSourceBoots()`默认模板，category=-97|
|62–69|Boots(itemId)|同函数非null ID路径，现Item ValidateUnqualifiedItemId、真实reload、category再次赋值|
|72–75|MigrateLegacyItemId()|`migrateLegacyBootsItemId`，indexInTileSheet int转字符串ID，清旧qualified缓存|
|78–85|initNetFields()|`initSourceBootsNetFields`，base意图后六字段及对应Net类型|
|87–97|reloadData()|`reloadSourceBoots`，Parsed错误/真实数据provider、Name空白fallback内部名、slash字段2..5整数、Parsed.SpriteIndex|
|99–114|applyStats(Boots)|`applySourceBootsStats`，原属性对比→applied/null→复制两stats/price→显示重载|
|116–119|getStatsIndex()|`sourceBootsStatsIndex`，applied??itemId|
|122–125|salePrice(ignoreMargins)|`sourceBootsSalePrice`，忽略参数按两stat×100、Int32未检查溢出；不写coins|
|128–133|onEquip(Farmer)|`equipSourceBoots`，真实base（已核查缺省no-op）后changeShoeColor真实player计划|
|135–139|onUnequip(Farmer)|`unequipSourceBoots`，base后色'12'|
|141–146|AddEquipmentEffects(BuffEffects)|`sourceBootsEquipmentEffects`，现schema归一化/float32累加Defense、Immunity；无health改变|
|148–159|GetBootsColorString()|`sourceBootsColorString`，目录field7存在且非空则'prefix:index'，其余index字符串；不自换色表|
|161–168|getNumberOfDescriptionCategories()|`sourceBootsDescriptionCategories`，两项>0才2否则1|
|170–186|drawTooltip(batch,ref x,ref y,font,alpha,override)|`sourceBootsTooltip`，描述解析/真实font高度、两stat正值行、icons源矩形依赖、y每行max(TT,48)；描述opacity1、stat文本0.9×alpha保持源差异|
|188–196|getExtraSpaceNeededForTooltipSpecialIcons(...)|`sourceBootsTooltipExtraSpace`，先减descriptionText高度再加categories×48+解析描述高度；maxStat9999量宽，未硬编码像素字体|
|198–204|drawInMenu(...)|`sourceBootsMenuView`，现Item recipe draw调整、Parsed真实渲染数据、location+(32,32)*scale、origin8*scale、scale4*size、DrawMenuIcons计划。drawShadow参数源未使用不乱加影|
|206–209|maximumStackSize()|`sourceBootsMaximumStackSize`恒1|
|212–215|getCategoryName()|`sourceBootsCategoryName`，真实getCategoryDisplayName(-97)|
|217–224|getDescription()|`sourceBootsDescription`，null时load，描述+两换行+真实loadString合计stat，再真实parseText|
|226–229|isPlaceable()|`sourceBootsIsPlaceable`恒false|
|232–235|GetOneNew()|`newSourceBootsCopy`重新真实构造同ID|
|238–249|GetOneCopyFrom(Item)|`copySourceBootsFrom`，先现sourceItemBaseCopy；仅source Boots再复制applied/color/defense/immunity并loadDisplay；不额外复制price|
|251–269|loadDisplayFields()|`loadSourceBootsDisplayFields`，无raw返回false；displayName Name或field6（包括空串），applied时真实localized wrapper，description field1|

## 尚未formal的真实依赖

BootsDataDefinition已完成但当前项目无实际Boots目录。注册/制作/购买、item bank所有权、玩家装备槽、BuffManager装备集合、卖出扣物/入coins、现实UI与纹理均需主端正式接入。模块不发物、不写装备槽、不假装玩家已装备。clone与applyStats是纯实例计划，宿主若有耗材/裁缝规则必须在同事务验证扣料，本源码此文件本身没有扣鞋规则。

Net字段/玩家变更/字体/图标/本地化为真实provider或意图。空缺数据不取用未经授权目录。源描述宽度依赖现Item helper或显式getDescriptionWidth，实际语言/字体由宿主；本批不声称所有语言环境的排版已视觉验收。

## 唯一必要纯链

一次Node链PASS：自有两条slash数据经现BootsDataDefinition/Parsed生成实例→外观鞋吸收donor4防御/2免疫而保sprite/color→lazy定制名、sale600、色表prefix:5→BuffEffects Defense4/Immunity2→真实鞋色planner equip与unequip12→GetOneNew+Copy保留stats/color/modData，但源price按原外观目录100重建而非donor500→描述sum6、缺真实纹理getRenderInfo.renderable=false。原donor未变；没有真实私人数据。语法通过，无测试矩阵或主端修改。

# Cask.cs：陈酿品质生命周期

完整读取本地 `StardewValley.Objects/Cask.cs` **203行**，SHA-256 `687c634a0cdb33542ece574464ffb766e5a1e9fa508eded6262f5de807c35efa`。覆盖**12个显式构造器/方法、1个行为属性、2个NetFloat字段、1常量**。本地反编译参考不能据此称开源授权；未带原版数据目录/酒类名单/配方/图集。

新增 `game/ported/objects/cask.mjs`，不改main、farm、machine-runtime、台账。先调查仓库现有实现：`machine-runtime.mjs`、MachineData/MachineItemOutput、Item实例、统一source Tool均已存在；无cask/aging专用实现。因此复用机器OutputMethod的item/分钟契约、Item.getOne/clone/source runtime类型与Tool.isHeavyHitter，不引入第二套生产库存/钱包/计时器。直接引入通用状态机或UI库不能替代此小段源品质门槛规则，故补纯cask核心。

## 宿主可立即消费的 API

- `createCaskState({baseState?,tileLocation?,agingRate?,daysToMature?},p) → {state,intents}`。state是源父Object快照的扁平扩展，包含runtimeType:'Cask'、typeDefinitionId:'(BC)'、quality（桶自身品质）、heldObject、readyForHarvest、minutesUntilReady、agingRate、daysToMature。带tile的源构造器必须给真实baseState或 `createBaseObject(tile,'163')`，不凭空制造所有权/贴图。
- `outputCask(machine,inputItem,{probe=false,outputData=null},p) → {state,item,minutesUntilReady,intents}`。非Cask/null返回null item；合法位置与品质门槛后getOne，保留完整metadata；非probe设置agingRate/daysToMature及override999999。**此函数不把item塞入heldObject、不扣input**，沿源MachineOutput职责，由宿主同一机器加载事务完成。
- `isValidCaskLocation(location,p)`：真实Cellar或 `hasMapPropertyWithValue(location,'CanCaskHere')`；位置null为false。支持实际 `isCellar` provider，未创建自有地窖或地图属性。
- `caskDayUpdate(state,p)`：先 `baseDayUpdate(state) → {state,intents}`，再held非空时minutes=999999、float32天数减agingRate、check一次成熟。base缺失明确throw，不假装父Object规则已执行。
- `caskDaysForQuality/caskNextQuality/checkCaskMaturity`：真实56→42→28→0阈值，品质0→1→2→4，**一次check最多变一次品质**。大的倍率跨多个门槛也不会擅自连跳；quality3按源默认分支走，不自改规则。
- `tryApplyCaskFairyDust(state,{probe}) → {state,value,intents}`：无held或quality恰好4拒绝；probe只判定；非probe设下一品质的阈值并check，喷粒子/yoba为意图。**不自行扣或赠送仙尘**。
- `performCaskToolAction(state,tool,p) → {state,value,intents}`：沿统一Tool heavy-hitter判定，MeleeWeapon除外。非空桶吐出唯一held、清ready并minutes=-1、返回false（保留桶）；空桶重击返回true（父宿主可移除桶）；其余工具要求 `basePerformToolAction` provider。
- `caskView(state,{x,y,alpha,scale,shakeTimer},p) → {plans}`：父Object先绘，质量徽章/缩放/抖动/深度为VM；需真实globalToLocal和shake时randomInt，无原atlas也不假声称可渲染。

### 关键接线限制

现 `machine-runtime` 的OutputMethod只消费item与minutesUntilReady，**不会自动保存本函数额外返回的cask state**。正式接线需宿主在同一事务把该state、真实input扣1与machine.job/heldObject一起保存；不能在纯callback中偷改数据库或另建缓存。日更沿统一calendar调用，不再造墙钟计时器。

`quality`是源桶Object本身字段，`heldObject.quality`才是产物品质，二者不得混淆。OutputCask先检查桶quality>=4，再inputQuality>=4；参数probe不会修改陈酿字段，overrideMinutes仍null。AgingMultiplier自CustomData准确键名读取；真实文化相关float.TryParse由 `tryParseFloat(raw)→{success,value}` 提供，拒绝失败/非正数并返回source错误意图。无该键倍率1；未用parseFloat宽松吞尾字符。源浮点NaN经比较可不产物、正Infinity可能进入state；持久宿主须明确决定是否支持非JSON数值，不能悄悄钳值声称源一致。

Cask继承的收取/玩家背包、Object.DayUpdate时间推进/ready、地图权限、联网NetFloat、世界掉落及仙尘库存尚未formal接入；本批状态/意图不是这些依赖已落地的证据。核心不会写健康分、不会发健康资源。

## 全成员逐行映射

|源行|成员|实际适配/依赖|
|---|---|---|
|14|defaultDaysToMature=56|`CASK_DEFAULT_DAYS_TO_MATURE`，常量保留|
|16–20|agingRate/daysToMature NetFloat|state字段float32；纯模块不伪造Netcode同步|
|23|TypeDefinitionId => '(BC)'|`CASK_TYPE_DEFINITION_ID`及构造state字段|
|26–30|initNetFields()|`initCaskNetFields`，base注册意图后两个NetFloat字段注册意图|
|32–34|Cask()|`createCaskState`默认构造，不调用tile基类，不凭空给163装备|
|36–39|Cask(Vector2 v):base(v,'163')|同函数tile选项，真实baseState或createBaseObject；tile/原ID保留|
|41–60|performToolAction(Tool)|`performCaskToolAction`，heavy且非近战、held debris、woodWhack、空桶true/非空清产物false；非命中走base provider|
|62–74|IsValidCaskLocation()|`isValidCaskLocation`，null、Cellar、真实map property三个分支|
|78–121|OutputCask(machine,input,probe,output,outminutes)|`outputCask`，非Cask/无地窖提示（非autoload且非probe）/桶及输入quality>=4/CustomData倍率解析/对象cast/getOne/probe/fields/999999；不假造配方|
|123–141|TryApplyFairyDust(probe=false)|`tryApplyCaskFairyDust`，空/最高品质拒绝、probe不改、喷粒子/声音、下一阈值check；Utility参数经真实签名核对400为总时长、40为粒子间隔|
|143–152|DayUpdate()|`caskDayUpdate`，先真实父provider，held存在则999999、float32减倍率、一次check|
|154–163|GetDaysForQuality(int)|`caskDaysForQuality`，4=0/2=28/1=42/其余56|
|165–177|GetNextQuality(int)|`caskNextQuality`，2或4→4、1→2、其余1|
|179–189|checkForMaturity()|`checkCaskMaturity`，days<=下级阈值则升级一次；4时minutes=1，未假设立刻ready；无held按明确错误拒绝|
|191–202|draw(batch,x,y,alpha)|`caskView`，父VM先行、held品质>0才badge，remaining>0的scale、全局转本地、shake两次独立随机、silver/gold/iridium源rect、opacity0.95（未错误乘alpha）、源depth|

## 唯一必要可执行证明

一次Node完整链PASS：input4件→probe返回一件模板但不修改陈酿状态→宿主真实split扣1（余3）并装入→14次统一日更得到silver/42天→仙尘probe完全不动→两次执行到gold/28天、iridium/0天且minutes=1→VM最高品质徽章→斧头仅吐1件最高品质metadata完整产物、清held→第二次只返回可拆空桶且无重复产物；总4件守恒，原输入不变。仙尘扣料和父Object日更在正式宿主尚未接入，proof使用明确base provider，不冒充真实世界验证。启动语法检查通过；未增加测试矩阵。

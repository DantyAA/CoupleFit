# ErrorTool / GenericTool 可执行子类

完整读取本地源：

|文件|行数|SHA-256|行为成员|
|---|---:|---|---|
|StardewValley.Tools/ErrorTool.cs|33|5d0ab7923da1bdde938ffb6c941f3a0cd83c593a2f11d51fa8a3e967a891f3dd|构造器2+方法3=5|
|StardewValley.Tools/GenericTool.cs|11|9fabfcf5a56ef51955c56880ddf7fad8ae580d91efd69eb2f370c88e06a960f0|方法1；无自定义构造器，隐式调用Tool()|

来源沿既有本地反编译审计，不标为开源授权。新增 `ported/tools/error-tool.mjs` / `generic-tool.mjs`；没有改provider/registry/main/bank/工具账本。

|源|成员|可执行对应与依赖|
|---|---|---|
|ErrorTool:6|ErrorTool()|createSourceErrorTool()：Tool(Error Item,0,0,0,false)，无显式itemId时按Tool.MigrateLegacyItemId最终解析ErrorTool。|
|ErrorTool:11|ErrorTool(itemId,upgradeLevel=0,numAttachmentSlots=0)|createSourceErrorTool({itemId,upgradeLevel,numAttachmentSlots})保留(T)身份/源Error Item内部名/真实升级与槽数。参数是源local ItemId；桥对同(T)前缀做canonical normalization，不作为可发放工具注册。|
|ErrorTool:19|GetOneNew()|newSourceErrorToolCopy(source)只按构造复制ID/level/槽数，附件内容保持null，绝不复制5份bait。|
|ErrorTool:24|loadDescription()|sourceErrorToolDescription：registry.RequireTypeDefinition(T).GetErrorData(itemId).Description，或显式getErrorData回调；缺依赖抛，不猜来源说明。|
|ErrorTool:29|loadDisplayName()|sourceErrorToolDisplayName同路径DisplayName，支持源Pascal/已移植camel字段。不是把内部Name='Error Item'直接当本地化显示。|
|GenericTool:7|GetOneNew()|newSourceGenericToolCopy返回新GenericTool；createSourceGenericTool复用Tool()默认，BaseName是源NetString初始null，无自带动作/效果。|

`getOneSourceErrorTool/getOneSourceGenericTool`另提供真实Item.getOne全链：GetOneNew→sourceItemBaseCopy→copySourceToolFrom。源基类复制count1/quality/modData/临时值等，Tool复制索引/名字/等级/槽数/附魔与历史，**不复制附件槽内实际物品**；最后刷新qualified ID缓存。它们只返回纯副本/附魔意图，不自动入库、不发物。

## 安全错误记录契约

```
createSourceErrorTool({itemId:'UnknownTool',upgradeLevel:0,numAttachmentSlots:0})
→ (T)UnknownTool / runtimeType:'ErrorTool' / count1 / maxStack1
  isErrorItem:true / diagnosticOnly:true / inventoryForbidden:true
  usable:false / renderable:false
```

这些禁止使用/入库/贴图标志是CoupleFit桥的安全约束，源ErrorTool本身只是Tool子类；不要谎称原游戏声明了这些额外字段。未知工具记录用于解释无法构造真实类，不表示用户获得一把有用工具，不设置ownershipSource=farm.tools、不给玩家创建真实装备权。后续ToolDataDefinition ErrorTool seam可传此构造器，但调用方仍需保留错误标志、确保bank不发放，不能只因为record有(T)ID就允许装备/收取。

sourceErrorToolPresentation输出本地化名字/说明及安全标志。ErrorTool基类Tool.DisplayName若真实data.ApplyUpgradeLevelToDisplayName=true，还需沿统一Tool registry view注入升级本地化；本模块只实现源loadDisplayName override，不把未接本地化prefix伪称完成。原error图集/装备动作未提供，明确renderable=false，索引0只是源默认，不是素材安装证据。

GenericTool仅有GetOneNew，自身无业务逻辑；`sourceGenericToolClaimPlan/PurchasePlan`直接复用已移植Tool基类源分支（菜单13..16垃圾桶claim+1/Clint两天升级intent）。这是现有源基类方法，不为通用工具新增“万能效果”。未有真实垃圾桶等级/升级商店宿主时不得执行/标玩法完成；Generic record.requiresExternalBehavior=true。它也没有目录注册或实际装备发放。

## 一条必要证明

联合链PASS：ErrorTool MissingTool等级2/槽1，槽内bait5；GetOneNew/GetOne均槽仍null，modData保留、原附件5未变、错误对象仍禁止使用/入库/渲染；名字/说明走假设的(T)ErrorData provider，没用真实健康数据。GenericTool更换ItemId使用现setItemId正确失效qualified cache，再getOne保留新ID/menu14，其继承claim intent+1；基础Generic menu0没有claim。

首次同一链fixture直接改itemId但保留旧qualified缓存，Item校验正确拒ITEM_QUALIFIED_ID_MISMATCH；修正fixture调用真正Item setter，并补getOne返回的qualified缓存刷新后同链通过，没有放宽标准。未扩矩阵。该证明仅验证新core，不冒称错误记录已接实际provider/bank/UI；root负责下一次明确接线。

## 主端诊断工厂接线

实际 project-tool-item-provider 的 getErrorTool 现调用 createSourceErrorTool，默认升级/附件数与源 GetErrorTool(data.ItemId) 一致。错误呈现使用实际定义 getErrorData，bank拒绝入库。单链核对通过。不注册未知工具、不新增装备/库存或动画；GenericTool 仍待真实业务宿主。

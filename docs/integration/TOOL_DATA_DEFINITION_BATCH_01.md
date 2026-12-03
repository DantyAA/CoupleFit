# ToolDataDefinition 与现有四工具目录

完整读取 `StardewValley.ItemTypeDefinitions/ToolDataDefinition.cs` **163行**（前期口述195不准确，以此核查为准）：9方法+Identifier属性1，0构造器。完整来源SHA见下。额外完整阅读ReflectionExtensions.TrySetValueFromString（一个方法），以及Game1.cs15413–15416方格纹理公式，不把整Game1再登记完成。来源沿既有本地反编译审计。

新增 `ported/items/tool-data-definition.mjs`、`project-tool-item-provider.mjs`。复用已交BaseItemDataDefinition/ParsedItemData、Tool基础索引/附件槽、WateringCan真实容量、现createToolDataHost及TOOL_TYPES/validateTools；没有第二工具库存或升级收费。

## 全成员映射

|源行|成员|实际实现/引擎边界|
|---:|---|---|
|17|Identifier|definition.identifier='(T)'，StandardDescriptor继承null。|
|20|GetAllIds()|listToolIds注入；正式provider仅四个现有TOOL_TYPES，不假注册原版工具全集。|
|26|Exists(itemId)|getRawData!==null；null拒；项目低层只认unqualified四ID，限定ID由Registry解析。|
|36|GetData(itemId)|raw缺失null；menuIndex>-1优先否则spriteIndex，texture/raw/display/description/内部名itemId，category固定-99/objectType null；TokenParser通过parseToken注入，现项目普通中文不虚构token内容。|
|47|GetSourceRect(data,texture,index)|toolItemSourceRect：data/texture不得空，16×16；x=index*16%texture.width、y=trunc(index*16/width)*16。无图集时Parsed lazy保持null，不以默认sprite0当已安装工具图。|
|61|CreateItem(parsed)|真实factory→ItemId→SetSpriteIndex→可选menu→Name→可选UpgradeLevel/AttachmentSlots→SetProperties逐项诊断→ModData叠加。水壶level更新同时真实容量40/55/70/85/100，不自动赠补水。|
|108|GetRawData(itemId)|真实catalog注入，null/缺失均null。|
|121|CreateToolInstance(parsed,raw)|通用classFactories严格名单替C# Assembly反射；不eval、不加载任意mod JS。未知类需显式ErrorTool adapter；项目专门override委托现host.createItem，见下。|
|140|GetErrorTool(parsed)|createErrorTool注入；未有真实ErrorTool移植则明确TOOL_ERROR_CLASS_ADAPTER_REQUIRED/PROJECT_ERROR_TOOL_NOT_CONFIGURED，不凭空发假工具。|
|150|TrySetProperty(type,tool,name,raw)|trySetToolItemProperty：property优先field的公开成员表、显式custom setter；primitive int32/bool/float32/string转换、未知/格式失败诊断保留旧值，继续其他项。没有直接给任意JS属性赋值。|

## 反射依赖及保真边界

源ReflectionExtensions.cs的GetProperty/GetField、CanWrite、Convert.ChangeType、SetValue是一条具体引擎依赖；target用确定的公开primitive property/field表，保留优先级、失败日志意图和继续流程。Tool/Item公开名称、升级/槽/效率/速度等，水壶WaterLeft/IsBottomless/waterCanMax有真实字段处理。NetInt等包装字段、任意C#类型、culture-specific转换、只读反射、未知子类public fields仍需显式setter，不能声称JS已完成.NET反射。源ReflectionExtensions只捕获部分转换异常，目标未知/非法值用结构化诊断，不导致任意属性写入。

`createToolItemDataDefinition`可执行构造通用provider；`createToolInstance`允许真实classFactories，项目provider使用明确override，是必要适配，不谎称当前ToolDataHost.ClassName:null可直接C#反射创建。source class派生原ErrorTool未提供，不将其标完成。

## 项目provider及正式接入

```
const definition=createProjectToolItemProvider({
  tools:freshFarm.tools,
  sourceTools:freshFarm.sourceTools??null
});
registry.addTypeDefinition(definition);
definition.availabilityForItemId('(T)hoe');
definition.getOwnedToolSnapshot();
```

仍直接返回BaseItemDataDefinition接口，registry加入的definition与ParsedData.itemType为同一对象。额外辅助：

- availabilityForItemId→{price:false,texture:false,palette:false,category:true,physicalOwnership:false,readOnlyProjection:true,ownershipSource:'farm.tools',toolKind,upgradeLevel}|null。
- getOwnedToolSnapshot→深拷贝{tools,sourceTools}，不回写；sourceTools未初始化时null，不偷偷初始化水量。

快照只含已有hoe/wateringCan/axe/pickaxe四种和其真实level，重新读取farm后必须重建provider。根端处理tools缺省的只读base0兼容，不在本模块制造存档。水壶sourceTools如存在，保留真实负waterLeft与bottomless；没有真实水状态不伪造已存档水量。贴图仍未知null，category=-99来自源工具类型常量；价格不可用，不假定原版商店售价。

返回实例是**已有farm.tools的目录投影**，标记projectToolProjection:true / ownershipSource:'farm.tools'；纯registry create不等于玩家又获得一把工具，不能把该projection再无条件入machine产物bank复制物理份额。要保存为可转移装备，必须先做真实所有权迁移，而本批没有该迁移。root目前可用于正式背包工具描述/工具目录查询，不新建装备账本、不免费升级。

## 必要证明及状态

唯一合成PASS：实际tools={hoe:1,wateringCan:2,axe:0,pickaxe:3}→注册T→创建已有工具投影保留level；水壶waterLeft=-1不截断；ParsedData category=-99/缺图getTexture=null；只枚举4且未知FishingRod null；16px纹理公式17号/256宽得(16,16,16,16)；效率primitive setter成功、未知成员诊断拒；原tools字节不变。之后只补availability快照辅助/水壶容量/诊断code、syntax检查，不重复测试矩阵。main/farm/machine/现tool-data-host/registry均未修改，root随后接线。

SHA-256：ToolDataDefinition.cs `40803637f9af9ac6a22347aa2bbdf94965863b6bb6de387755ca61cae6cf5f77`；ReflectionExtensions.cs `9d832cbd703e8cb31d4033bfadfa8904d58ada68b756d4ca1d2d3f926459bcb7`（helper仅作为依赖核查，不在本批另标全套反射引擎完成）。

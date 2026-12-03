# Wallpaper 对象第一批

完整读取本地 `Stardew Valley/StardewValley.Objects/Wallpaper.cs`：269行，7502字节，SHA-256 `191c511087141e8204182a01b55b77c3b7b1b56fc221605b17666b94122fa303`。17行为成员（3构造器+14方法）、2属性、6字段全部映射。仅新增 `game/ported/objects/wallpaper.mjs` 与本文；不改 main/store/interior/台账、不提交。

本模块是独立可执行适配，真实房间provider缺失则明确拒绝，不能把显示/选择配置当作成功装修。原图集、112/88原版目录、原文本未复制；本地反编译参考可读不等于开源资产或再分发许可。复用现 Item、ParsedItemData 类型判定与已有 WP/FL definition 工厂接口，没有新依赖。

## 正式室内可消费契约

```js
const providers={
 getAdditionalWallpaperFlooring:()=>[
  {Id:'couplefit.wall',IsFlooring:false,Texture:null,Count:3},
  {Id:'couplefit.floor',IsFlooring:true,Texture:null,Count:3}
 ],
 isDecoratable:location=>/* 实际homeId/room有效 */ true,
 getFloorId:(location,tileX,tileY)=>/* 实际区域ID或null */ 'main-floor',
 getWallpaperId:(location,tileX,tileY)=>/* 实际区域ID或null */ 'main-wall',
 applyFloor:(location,{areaId,designId,who})=>({
  location:/* 实际经过现房间规则的新snapshot */, applied:true
 }),
 applyWallpaper:(location,{areaId,designId,who})=>({location:/* 同上 */,applied:true})
};
const item=createSetWallpaper('couplefit.floor',0,providers);
const result=placeWallpaper(item,{location:room,x:0,y:0,who:actualActor},providers);
// {state:带缓存的Wallpaper,location:真实新房间,value:true,intents:[声音...]}
```

- `x/y` 是源64单位像素整数，内部按C#整数除法向零截断为tile；CoupleFit现48单位房间由宿主映射，不能直接把48像素误作64像素。
- who为null时必须 `getLocalPlayer()`；`createObjectBase?()=>snapshot`可注入真实Object基础状态。主端可直接传actor避免local player依赖。
- `getAdditionalWallpaperFlooring()`返回真实项目集合，源按Id首匹配；setData非null缓存，查无数据不负缓存。源set查无结果时将setId清null，却保留原ItemId字符串，保留该分支。
- `applyFloor/applyWallpaper` 必须实际调用现房间变更并返回 `{location,applied:true,intents?:[]}`；undefined/null或未确认结果抛 `WALLPAPER_APPLICATION_NOT_CONFIRMED`，无provider明确抛错。false非装饰场景/区域null按源返回value=false，无声音。
- 本纯对象不扣卷材、不生成拥有权、不写存档。主端现免费换finish政策可继续：只用wall/floor集合索引映射现三种finish，忽略源item price100，不收费、不发已拥有卷材。price100是这个对象的原成员语义，不是新项目经济定价。
- 既有WP/FL DataDefinition可注入 `createLegacyWallpaper(which,isFloor)` / `createWallpaper(setId,which)` 适配本模块两个构造器。`createWallpaperFromParsedData`接实际ParsedItemData类型，legacy还需明确 `legacyCatalogAvailable:true`，不会因数值ID就假称有原图与目录。

## 全成员映射

|源行|成员|适配与依赖|
|---:|---|---|
|14|sourceRect NetRectangle|state.sourceRect，默认全零；构造保留源取模/截断/32位坐标计算|
|18|isFloor NetBool|state.isFloor，默认false|
|22|setId NetString|state.setId，默认null；源XML名sourceTexture仅作为来源注记，不作素材所有权|
|25|setData|state.setData，null或实际集合数据缓存|
|27/29|wallpaperContainerRect/floorContainerRect|两个只读导出，(39,31,16,16)/(55,31,16,16)，只给draw plan，不带原图|
|32|TypeDefinitionId|wallpaperTypeDefinitionId→WP/FL，构造snapshot亦存同typeDefinitionId|
|46|Name|wallpaperName→name，不擅自本地化内部名|
|48|Wallpaper()|createWallpaper，默认incomplete itemId=null，不能直接进入拥有物品银行；可注入Object base|
|52|Wallpaper(int,bool)|createLegacyWallpaper：which字串ID、父sprite index、Flooring/Wallpaper内部名、源price100；源地板rect(列×32,336+行×32,28,26)，墙纸rect(列×16,行×48+8,16,28)|
|63|Wallpaper(string,int)|createSetWallpaper：按真实set.IsFlooring；有效自定义地板Y无336偏移；查无set回墙纸但保留原ID；无实际集合provider明确拒绝|
|85|initNetFields()|initWallpaperNetFields；base provider或显式baseInitNetFields意图，然后registerNetFields三字段；未宣称真NetFields复制|
|92|GetSetData()|getWallpaperSetData→{state,value}；setId=null立即null，nonnull缓存优先，否则逐真实列表首Id匹配|
|114|loadDisplayName()|loadWallpaperDisplayName，loadString实际provider，墙13204/地13203键|
|123|getDescription()|getWallpaperDescription，实际本地化provider，墙13206/地13205键|
|133|performDropDownAction(Farmer)|performWallpaperDropDownAction恒true，源不扣料/不装修|
|139|performObjectDropInAction(...)|performWallpaperObjectDropInAction恒false，源忽略probe等参数|
|144|canBePlacedHere(...)|canPlaceWallpaperHere；源tile×64+32中心，碰撞整型点；实际getFurniture/getFurnitureType/getFurnitureBoundingBox provider；家具type12跳过，其余含点则false，未按纹理凭空判断|
|159|placementAction(...)|placeWallpaper；who默认实际player；实际Decoratable类型/区域查询；优先有效setId:index否则父index；真实apply确认后才true与coin声音意图；不会将bool选择等同于持久化|
|206|isPlaceable()|wallpaperIsPlaceable恒true；不意味着当前位置可放|
|212|salePrice(bool)|wallpaperSalePrice→price，源忽略利润参数；无出售事务|
|217|maximumStackSize()|wallpaperMaximumStackSize恒1，state.maxStack亦1|
|222|drawWhenHeld(...)|wallpaperHeldDrawPlan→menu draw，复核Item.cs432三参重载默认transparency1、depth.9、Draw、White、shadowtrue|
|227|drawInMenu(...)|wallpaperMenuDrawPlan；复用Item.itemMenuPlan的recipe缩放/.5透明度；真实loadTexture自定义出错才试源默认图名，fallback也不可用就失败；getContainerTexture必须实际句柄。两draw保留源container4×、样片2×、floor位置+32,+30/原点14,13、wall+32,+32/原点8,14，depth+.001；DrawMenuIcons输出明确后续引擎意图，不冒称已画图|
|260|GetOneNew()|createWallpaperOneNew→{state,value}，重建正确legacy或set构造，返回新实例；额外getOneWallpaper复用sourceItemGetOne/baseCopy，仅是源复制协议，不是物品银行发放|

绘制输出的源贴图名仅是provider查询参数，没有复制对应文件。owner/readOnlyProjection保护仍由现ItemInstanceBank执行；新工厂只用于合法物品创建链/只读装修adapter，调用者不能用GetOne绕过现拥有权校验。ParsedItemData对象的纹理可用性也不能从price或sourceRect推断。

## 唯一必要证明

`node /tmp/couplefit-wallpaper-proof.mjs` → PASS：自有floor set索引2正确rect与FL类型、nonnull缓存不重读、实际room apply更新副本且原room/item不变、未确认apply拒绝、家具挡点、实际纹理加载失败后fallback计划与菜单图标意图、GetOneNew构造、legacy地板index8的368源Y。仅合成房间与素材句柄，不加载原图、不使用私人健康信息、不发资源。

`node --check game/ported/objects/wallpaper.mjs`通过。未跑矩阵，真实UI/保存由root单次正式装修链验证，本模块不自行改动原免费装修政策或数据库。

## 即时正式接入：现有住所墙地

`game/interior-finish-source.mjs` 已消费 `createWallpaperFromParsedData` 与 `placeWallpaper`。现墙纸/地板数据定义的实际 ParsedItemData/集合驱动源类判型和目标区域判定；`interior-layout` 的 wall/floor 命令调用真实、homeId 范围内的 room.wallFinish/floorFinish 写入，之后仍由 BuildingStore 原有 revision 与保存路径提交。防止循环依赖，六种饰面常量只抽到 `interior-finishes.mjs`，公开 export 保持兼容。

保留既有免费切换饰面政策：仅有 inventoryForbidden 命令投影，不生成卷材、不改变收纳、不使用源 price=100 收费。项目 room-finish provider 仍拒绝 createItem/salePrice。复用现有 WP/FL data definition、ParsedItemData 与室内 renderer，不新增 UI、墙地区域或另一套装修系统；现有能力已适配，无需再引入通用编辑器。

本次仅运行已有 `tests/interior-layout.test.cjs`（7条通过）和构建，未扩张浏览器测试矩阵。没有新增美术，仍用现自有房间墙地表现；原图集、卷材库存和完整目录未接，故仅标部分正式接入。

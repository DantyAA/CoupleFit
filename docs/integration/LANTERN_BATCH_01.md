# Lantern.cs：手持灯与现户外 LightSource VM

完整读取 `StardewValley.Tools/Lantern.cs` **76行、1804字节**，SHA-256 `e18e3eb8c7cf9e47ac98efffb6c3503b1d39f9f65fb235f380b89708a0fa00ac`。**1构造器+3方法、3字段、3常量**完整核查。来源为用户本地反编译参考，不能标为开源授权；没有复制原贴图、燃料目录或商店内容。

新增 `game/ported/tools/lantern.mjs`。先查仓库，复用现Tool的 `createSourceTool/useSourceToolBase`，现 `world/light-source.mjs` 的 `createLightSource/getLightSourceIdentifier/drawLightSource` 和LightContext/identifier常量。未新增光照引擎、纹理、物品库存或墙钟。此源没有购买、添油、燃料获取逻辑，本批不自造这些流程。

## 现户外宿主契约

```js
let r = useSourceLantern(actualOwnedTool, actualCurrentLightSources, {
  location: actualLocation, x, y, power, who: {id, position: actualPosition}
}, {rng, getTexture: actualProjectLightMaskProvider});
// r = {tool, lights, intents}
r = tickSourceLantern(r.tool, r.lights, {
  elapsedMilliseconds: visibleFrameDelta,
  who: {id, position: actualPosition}, drawLighting: actualDrawLighting
}, providers);
const vm = sourceLanternOutdoorLightView(r.tool, r.lights, {location}, {
  getTexture, isOnScreen, lightingQuality, getTextureBounds, globalToLocal
});
```

- `createSourceLantern()`为未入账实例模板：fuelLeft=0、fuelTimer=0、on=false、InstantUse=true、sprite74。**不赠工具或燃料**。当前项目Tool目录若无真实Lantern，不得把构造函数当已购买装备。
- `newSourceLanternCopy()`只对应源GetOneNew，重建fresh0燃料；完整Item.GetOne的基类metadata/Tool copy属于既有流程，未偷偷复制开灯或燃料状态。
- `useSourceLantern(tool,lights,args,p)`：真实Tool基类先执行（lastUser/共享RNG种子），之后toggle、CurrentParentTileIndex=menuIndex；on时现LightSource构造index1、position=who+(21,64)、radius=2.5+fuel/100×10×.75、color=[0,131,255,255]、id=-85736、context=None、playerID='0'；off按Utility.RemoveWhere语义删全部该id。真实who.id和on时位置/rng/项目light纹理必需。
- `tickSourceLantern`需要现权威lights数组，不新建“当前世界”占位。更新实际首个-85736灯位置；丢失才按当前fuel创建。只复制并返回下一快照，不读写存档或global collection。
- `sourceLanternOutdoorLightView`直接消费现LightSource.draw流程，返回对应灯的draws及fade后lights；其他户外灯原样保留但不重复绘制。需要现户外renderer的真实贴图与viewport providers；无贴图会沿现LightSource明确报错，不声称具备原素材。不能把intents和返回lights同时再次apply造成双加灯，宿主选择快照或动作消费一种。
- 纯core保存工具状态/灯快照，主端须先确认持有工具与可见帧/位置权限，再原子更新状态；没有新钱包、fuel发放或健康资源。场景暂停、不聚焦是否推进由实际主端可见frame决定。

## 全成员图

|源行|字段/成员|对应与关键边界|
|---|---|---|
|7|baseRadius=10f|`LANTERN_CONSTANTS.baseRadius`|
|9|millisecondsPerFuelUnit=6000|同constants；严格大于比较，不误写>=|
|11|maxFuel=100|同constants；源未执行上限clamp，core也不暗改公开fuel字段|
|13|public int fuelLeft|tool.fuelLeft，源Int32范围；不钳0..100、不赠默认100|
|15|private int fuelTimer|tool.fuelTimer纯快照；源没有NetField，同步能力不伪造|
|17|public bool on|tool.on；耗尽不会自动写false，保持源行为|
|19–23|Lantern():base('Lantern',0,74,74,false)|`createSourceLantern`复用共享Tool初始字段/附件/升级，instantUse=true，单件不可堆|
|26–29|GetOneNew()|`newSourceLanternCopy`，新构造，不额外复制fuel/on|
|31–44|DoFunction(location,x,y,power,who)|`useSourceLantern`，共享base→toggle→menuIndex→现LightSource add/Utility remove；没有额外体力/健康扣分|
|46–75|tickUpdate(time,who)|`tickSourceLantern`，on&&fuel>0&&drawLighting才累加Milliseconds分量；>6000只减1且timer重置0；先找首灯只改位置、缺灯创建；独立的on&&fuel<=0删identifier1分支；未擅自加base.tick调用|

## 忠实保留的源异常与未接线

源用-85736创建/移动/手动关灯，但燃料耗尽时竟调用 `removeLightSource(1)`（73行）。本批**保留**此差异并在意图注明sourceIdentifierMismatch；不假说耗尽已经正确移除了自己的灯。另已有灯只改position，radius不会随fuel下降自动重算；fuel0也能手动toggle并创建radius2.5灯。要做正式可玩的修正需要主端独立注明产品适配，不能计为源原本就正确。

固定全局identifier=-85736与playerID0也不具备双人独立灯所有权。当前纯模块没有伪造多人隔离；主端若namespace每人灯id须另做明确适配。真实购买/配方、fuel提供/消耗库存、Tool目录注册、持有实例存档、网络/暂停权限仍待主端接入。本批户外VM可直接组合现LightSource renderer，但没有改main/store或宣称正式入口已可用。

## 唯一必要证明

一次纯Node生命周期PASS：新模板0燃料/instant/sprite74；明确测试restore fuel2/timer6000→toggle建立真实LightSource→1000ms分量0不耗→1ms时严格>6000耗1并timer归零→已有灯只移动、radius保留→现drawLightSource产一个VM→drawLighting=false不推进→fuel0保留源删id1异常、自己的-85736仍在→手动off移除-85736→fresh copy fuel0。原输入未改，未用真实健康/私人数据。测试纹理为显式proof descriptor，不作为游戏素材交付。语法检查通过，无矩阵/浏览器回归。

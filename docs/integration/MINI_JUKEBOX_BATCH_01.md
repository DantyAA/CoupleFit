# MiniJukebox 可执行转译：批次 01

完整读取本地 `Stardew Valley/StardewValley.Objects/MiniJukebox.cs`：117 行、2981 bytes，SHA-256 `f1a24e12896f2ef9d82bdba823c7d39372489fb4a1db7589cd02dfe5612d5278`。覆盖 2 构造器、5 方法、1 属性、1 字段。来源是反编译项目，不称开源；没有复制曲目、音源、图集或地点目录。

仅新增 `game/ported/objects/mini-jukebox.mjs` 与本文；不修改共享文件、宿主、台账或提交。

## 全成员映射

| 源行/成员 | 可执行对应 |
| --- | --- |
| 10 showNote | 实例 bool showNote默认false，沿单个对象的瞬时状态返回，不新增存储/世界账本 |
| 13 TypeDefinitionId | `miniJukeboxTypeDefinitionId()` / instance typeDefinitionId=`(BC)` |
| 15–17 MiniJukebox() | `createMiniJukebox(null,p)`，调用真实 createDefaultObject provider，不编造base Object |
| 19–26 MiniJukebox(position) | `createMiniJukebox(position,p)` → `createBaseObject(position,'209')`，内部名Mini-Jukebox、type Crafting、bigCraftable/canBeSetDown true；source209只作为明确构造参数，由项目工厂合法映射，未造原版BC数据 |
| 29–52 checkForAction | `checkMiniJukeboxForAction(state,{who,justCheckingForActivity},p)`，probe直接true；实际依次判断Farm/Greenhouse/Cellar/IslandWest，户外雨天拒绝；可选曲时真实local player/currentLocation取tracks，在新列表前加turn_off后加random，返回有callback与defaultSelection的菜单意图；source忽略who，不擅自改成receiver曲库 |
| 54–57 RegisterToLocation | `registerMiniJukeboxToLocation`：真实location非null才产生onMiniJukeboxAdded |
| 59–63 performRemoveAction | `removeMiniJukebox`：先真实地点removed，再base Object remove；空地点仍有base调用意图 |
| 65–92 updateWhenCurrentLocation | `updateMiniJukebox(state,time,p)`：真实playing则showNextIndex true；showNote true仅一次变false并创建4条note VM，独立随机偏移/速度、每条delay递增300ms；不playing则showNextIndex false。总是在最后追加base Object update意图 |
| 94–116 OnSongChosen | `onMiniJukeboxSongChosen`：无location无操作；turn_off只写空track后返回；与现track不同才showNote true/shake1000；总写选择，random在写之后请求真实地点随机曲选择 |

## API / provider 契约

纯调用统一返回 `{state,intents}`，check另有 `handled:true`。输入状态、地点、曲库和玩家不修改。实例克隆复用公共 `assertItemInstance` / `cloneItemInstance`，不重新定义Item或库存。实际图像依赖完全沿 Object 的真实构造/ParsedItemData renderer，本源没有draw override，因而不再造一套ParsedItemData/世界sprite renderer。

必需依赖只在相应分支检查：

```js
{
  createDefaultObject(),
  createBaseObject(tilePosition,sourceItemId), // sourceItemId='209'，项目实际工厂负责映射
  getLocation(item), // 真实地点snapshot或null
  getLocationIdentity(location), // 可省略时读取真实 location.id；必须稳定非空string
  isLocationType(location,typeName), // source Cellar / IslandWest 类型检查
  isRainingHere(location),
  getLocalPlayer(), // 实际本地玩家，含currentLocation
  getJukeboxTracks(localPlayer,localPlayerCurrentLocation), // 实际已解锁曲目string[]
  isMiniJukeboxPlaying(location),
  randomNext(minInclusive,maxExclusive)
}
```

地点真实snapshot字段：`isFarm/isGreenhouse/isOutdoors` bool、`miniJukeboxTrack` string。执行只读取实际走到的分支，按源短路顺序判断；字段/provider缺少拒绝，不把未接地点/天气当允许。probe不要求世界provider。song选择源本身接受string且不校验列表，正式宿主须验证它来自有效菜单会话，不能把 arbitrary callback 当玩家权限。

世界意图：`showRedMessage` 带原本地化key（未附原文本）；`openChooseFromListMenu` 带实际 tracks/defaultSelection、locationId与callback；`onMiniJukeboxAdded/Removed`；`setLocationMiniJukeboxTrack`；`selectRandomMiniJukeboxTrack`（明确requiresRealMusicQueue）；`baseObjectPerformRemoveAction/baseObjectUpdateWhenCurrentLocation`。主端必须按顺序消费并执行自己的真实音乐/地点计数，不能把输出意图当已经播放音源。无真实播放器可以展示“音频未接入”，不能伪装播放。

四条 `addLocationTemporarySprite` VM 保留源rect516,1916,7,10、动画9999ms/长度1/循环1、tile64位置x随机0..47和y−80、alphaFade.01、scale4、层深、x周期1200/range8、motion随机−.10.. .09与y−1、delay1200/1500/1800/2100。textureDependency是原源引用语义，不提供或复制该图像；主端需项目合法note图标映射与TemporarySprite renderer。无需新draw方法或假音源。

## 不能误“修复”的源行为

- turn_off不清showNote、shakeTimer，showNote待下一次真实playing tick消费。
- 已选相同track不重新note/shake，但random依旧请求随机选曲。
- 地点停止播放时只关闭showNextIndex，不清showNote。
- 每轮音符只有showNote触发时四条，不是每帧生成四条；随机必须真实宿主注入，不能固定默认。
- 曲库来自全局local player，不来自check的who参数。

## 一次必要证明与边界

合成实际地点/玩家/曲库provider链通过：Farm菜单turn_off/曲库/random且原列表不改 → 户外雨天拒绝 → 选择random先写再随机意图且地点曲目不被纯核心修改 → 播放tick恰4音符、下一tick仅baseupdate → 停止播放showNextIndex false → turn_off保留pending note → removed先于base → probe无需世界provider。输出 `PASS MiniJukebox real-location menu/rain/music intents/one-shot four notes/no audio mutation`，语法检查通过；未扩大矩阵。

尚未接入正式家具配方、registry209映射、地点计数/曲队列、菜单与真实音频播放、note renderer，缺口都由明确provider/intents表达，不宣称已完成场景音乐。没有新增钱包、存档或健康写入。

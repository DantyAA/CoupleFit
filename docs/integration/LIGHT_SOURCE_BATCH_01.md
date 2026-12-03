# LightSource 可执行状态与绘制计划

完整读取本地反编译 `../StardewValleyDecompiled/Stardew Valley/StardewValley/LightSource.cs`，207 行，SHA-256 `0ff3b4bb565960817cfcfd8c1483aa79a6a8db29d285bd95a36cac51a4f68ef7`。本批新增 `game/ported/world/light-source.mjs`；不更改正式场景/存档/台账，不包含原版图集。来源不是 OSS 授权。

## API

```js
const lamp=createLightSource({
  textureIndex:8, position:{x:400,y:300}, radius:2,
  color:[255,220,190,255], identifier:7,
  lightContext:'WindowLight', playerID:0,
},{getTexture:(sourceName,{scope,textureIndex})=>projectLightTextureHandle});
const frame=drawLightSource(lamp,{location,lightMultiplier:1},providers);
// 保存 frame.state 供下一帧，frame.draws 给现有 renderer；无自动世界注册。
```

`createLightSource(options=null,providers={})`：null为源默认构造；options必须含 textureIndex/position/radius，可选color/identifier/context/playerID，字段名为lightContext。不传color选择Black无色参数重载；有identifier则必须有color，避免创造源不存在的重载。其余导出：`LightContext`、`LIGHT_CONSTANTS`、`LIGHT_NET_FIELDS`、`normalizeLightContext`、`normalizeLightPlayerID`、`getLightSourceNetFields`、`setLightSourceTexture`、`loadLightTextureFromConstantValue`、`get/setLightSourceIdentifier`、`get/setLightSourcePlayerID`、`cloneLightSource`、`drawLightSource`。

playerID默认以JSON十进制字符串"0"保存，完整支持Int64范围；安全整数/BigInt/十进制字符串输入转同一表示，拒绝已失精度JS number。Identifier为Int32。Vector2/radius采用float32，RGBA四通道0–255。没有新增持久key或玩家账户。

## 全字段、常量与属性

| 源行 | 成员 | 默认与适配 |
| --- | --- | --- |
| 11–16 | LightContext enum | None0 / MapLight1 / WindowLight2，严格名字或数值 |
| 18 | lantern | 1 |
| 20 | windowLight | 2 |
| 22 | sconceLight | 4 |
| 24 | cauldronLight | 5 |
| 26 | indoorWindowLight | 6 |
| 28 | projectorLight | 7 |
| 30 | fishTankLight | 8 |
| 32 | townWinterTreeLight | 9 |
| 34 | pinpointLight | 10 |
| 36 | playerLantern | -85736，是标识常量，**不是纹理选择case** |
| 38 | textureIndex | NetInt0，插值false/waitfalse；setLightSourceTexture在值改变时触发纹理重选 |
| 40 | lightTexture | 非Net Texture2D引用默认null；适配为项目可序列化handle，不复制原图片 |
| 42 | position | NetVector2零向量，插值true/waittrue；本地float32坐标 |
| 44 | color | NetColor默认CLR零值[0,0,0,0]；无color参数的特定构造重载另设Black[0,0,0,255] |
| 46 | radius | NetFloat0 |
| 48 | identifier | NetInt0 |
| 50 | lightContext | NetEnum None0 |
| 52 | playerID | NetLong0，插值false/waitfalse；JSON Int64字符串 |
| 54 | fadeOut | NetInt -1 |
| 56–66 | Identifier get/set | 转发identifier；get/setLightSourceIdentifier |
| 68–78 | PlayerID get/set | 转发playerID；get/setLightSourcePlayerID |
| 80 | NetFields get | owner LightSource与8个字段描述，isNetworked:false；不声称Netcode/插值传输已实现 |

## 全构造/方法映射

| 源行 | 签名 | 流程与对应 |
| --- | --- | --- |
| 83 | LightSource() | 设置owner/登记8字段，订阅textureIndex.fieldChangeEvent；create(null)+getLightSourceNetFields |
| 98 | LightSource(int,Vector2,float,Color,LightContext,long) | 默认构造后赋texture/position/radius/color/context/player；create带color不带identifier |
| 109 | LightSource(int,Vector2,float,Color,int,LightContext,long) | 同上增加identifier；create带color与identifier |
| 121 | LightSource(int,Vector2,float,LightContext,long) | 同上但color=Black；create无color |
| 132 | loadTextureFromConstantValue(int) | 下表全部case；loadLightTextureFromConstantValue |
| 172 | Draw(SpriteBatch,GameLocation,float) | 按下节顺序返回新状态与drawLightSprite plan |
| 203 | Clone() | 以7个字段重新构造；cloneLightSource；不会保留fadeOut，纹理重新选取 |

## 纹理选择及项目provider

| 索引 | 源资源名 | scope |
| --- | --- | --- |
| 1 | lantern | game |
| 2 | windowLight | game |
| 4 | sconceLight | game |
| 5 | cauldronLight | game |
| 6 | indoorWindowLight | game |
| 7 | LooseSprites/Lighting/projectorLight | temporaryContent |
| 8 | LooseSprites/Lighting/fishTankLight | content |
| 9 | LooseSprites/Lighting/treeLights | content |
| 10 | LooseSprites/Lighting/pinpointLight | content |

实际API保留源反斜线。`getTexture(sourceName,{scope,textureIndex})` 必须返回项目合法纹理handle，缺纹理明确拒绝，不能凭空声称找到原图。3及其它未知值源无赋值分支，因此保留旧lightTexture；本适配不乱补默认。默认textureIndex=0，赋0不触发变更，默认null仍null。Clone重新构造时若当前未知index而旧纹理恰好残留，会回到null；这也是源的重建语义。

## Draw 顺序及正式场景依赖

1. fadeOut>0且alpha<=0：立即返回fully-faded，后续context/玩家/屏幕provider不调用。否则先减alpha并按Color构造语义下限clamp0。即使最后offscreen/玩家隐藏，这次fade仍生效。
2. WindowLight时调用`isRainingHere()`；否则/非雨时再查`isTimeToTurnOffLighting(location)`（源短路顺序）。命中设fadeOut=4，**本帧不再扣这新设4**，下帧才淡出。雨provider按源是当前地点雨，不擅自改传入location天气。
3. playerID非0且不是`localPlayerID`时，`getFarmerMaybeOffline(id)`返回null/hidden=true则不画；farmer.currentLocation非null且其name不同`currentLocationName`也不画；null位置仍可画。缺真实provider明确拒绝，不假远端角色存在。
4. `isOnScreen(position, trunc(float32(float32(radius*64)*4)))` 进行源半径屏幕判定。离屏不画。
5. 真实纹理必须可用。`lightingQuality`是int，除数为**整数除法截断quality/2**；quality3仍除1，不是1.5。零除数明确拒绝，避免制造不可绘Infinity。
6. `globalToLocal(position)`提供场景相机变换；局部坐标/除数作为绘制位置。`getTextureBounds(handle)`给真实width/height。原点为整数width/2、height/2截断；scale=radius/除数，rotation0，SpriteEffects.None，layerDepth=float32(.9)。

绘制plan结构 `{type:'drawLightSprite',texture,position,sourceRect,tint:{color,multiplier},rotation,origin,scale,spriteEffects,layerDepth}`；完整纹理Bounds为sourceRect。Color*lightMultiplier以tint语义交现渲染器，不伪造未经核查的MonoGame颜色乘法字节舍入。`drawLightSource`输出 `{state,draws,intents:[],reason}`，draws可能空。MapLight本类没有额外分支，不发明地图昼夜规则。

正式灯光混合/遮罩/低分辨率render target/墙体遮挡、世界灯集合注册/移除、相机/world到screen、远端角色provider、资源生命周期、Netcode网络更新未由本类实现，仍需宿主接入。本批不声称屏幕已亮起或联机同步完成。

## 唯一必要证明

一次Node纯检查通过：`PASS light-source texture/fade order/clone/int64/context/draw plan`。验证8号纹理scope、Window雨短路、新fade下一帧生效、alpha6→2→0→早退、quality3的整数除数、奇数图集原点截断、原状态不变、未知3号保留纹理、Clone重置fadeOut、默认透明黑与无color重载不透明Black、Int64最大玩家ID无丢失及远端缺失不绘、JSON往返。未操作真实世界/私有健康数据，未跑矩阵。

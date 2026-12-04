# Chunk.cs：碎片值、网络注册计划与速度

完整读取本地 `Stardew Valley/StardewValley/Chunk.cs`：**121 行 / 2522 字节**，SHA-256 `c5a6b7ed9d255832e8d12f15b7e9f72ebc128c6ddc3abaf7c724084e20e20ac1`。覆盖 **2 构造器+1 方法、4 属性、13 字段**。这份用户本地反编译参考不称开源授权，没有复制数据目录或素材。

新增 `game/ported/world/chunk.mjs`，不改冻结 Debris、台账或任何共享宿主。调查直接引用：只有已经适配的 Debris.cs 与 Game1.drawDebris；不存在可追加的独立小消费叶类型，不把 Game1 的一段绘制假报为另一个文件完成。

复用现 Debris.chunks 的 JSON 向量/字段结构、纯 state+intents 约定，不引入依赖/第二库存。Chunk 源本身没有 update/draw 方法，运动归 Debris.updateChunks、绘制归 Game1.drawDebris，因此本批不虚构更新或绘制算法。

## API 与最小消费点

- `createSourceChunk(options={}, {isLocalOnlyMultiplayer}) → {state,intents}`：省略 position 为默认构造（alpha0/scale0）；提供 `{position:{x,y},xVelocity,yVelocity,randomOffset}` 为值构造（alpha1/scale0）。position 克隆不共享调用方可变向量。isLocalOnlyMultiplayer 必须来自实际 local-only 游戏状态，不能用联网人数猜测。网络实际连接实现由宿主消费 intents。
- `sourceChunkSpeed(state)`：源平方根速度，不擅自加 elapsed 或移动位置。
- `chunkRandomOffset/chunkScale/chunkAlpha` + `setChunkRandomOffset/setChunkScale/setChunkAlpha`：三个属性的 getter/setter 可执行映射；setter 返回新快照不改输入。
- `CHUNK_NET_FIELDS`：9 注册字段，速度/scale 的 interpolate:true wait:true 元信息和 delta aggregate ticks10（local-only）/30（其他）由构造 intents 明确给出。NetFields 为注册计划，不冒充真正网络对象。

根端可在有共享窗口时只接 Debris 两处：

1. `initializeDebrisChunks` 的 `s.chunks.push({...})` 改为 `createSourceChunk({position:originMinus32,xVelocity:actualRandomX/40,yVelocity:actualRandomY/40,randomOffset:actualRandomOffset},{isLocalOnlyMultiplayer:actualBool}).state`；保留已有 recentMultiplayerRandom 抽样顺序，网络 intents 有真实宿主时另行消费。
2. `updateSourceDebris` 外推 speed 的 `Math.hypot(c.xVelocity,c.yVelocity)` 改为 `sourceChunkSpeed(c)`；不能把它当位移再加一次。

本批没有修改 Debris，避免与主端并行接线冲突。调用方不能省略实际 local-only 信息后用空函数假称 Netcode 已接。

## 全成员表

|源行|源成员|对应|
|---|---|---|
|11–12|position:NetPosition，XML position|state.position {x,y}，向量值克隆；真实外推由宿主|
|14–18|xVelocity/yVelocity，interpolated true/true|state速度及构造 interpolation intent|
|20–24|hasPassedRestingLineOnce/bounces|false/0 默认，与Debris一致|
|26|netDebrisType|state.randomOffset 后备字段|
|28–29|hitWall|false 默认|
|31–35|xSpriteSheet/ySpriteSheet|0/0 默认；XML别名同字段|
|37–41|rotation/rotationVelocity|0 默认|
|43–45|netScale/netAlpha|state.scale/alpha 默认0，scale插值元信息|
|47–58|randomOffset getter/setter|getter/setter；Int32值范围|
|60–71|scale getter/setter|getter/setter；不擅自限制成正数|
|73–84|alpha getter/setter|getter/setter；不擅自clamp0..1；NetFields属性注册意图|
|87–105|Chunk()|9 Net字段注册/owner/3字段插值、local-only10否则30；13值字段全初始化|
|107–115|Chunk(position,vx,vy,random_offset)|默认构造后覆盖position/速度/randomOffset，alpha1|
|117–120|getSpeed()|sourceChunkSpeed，sqrt(vx²+vy²)|

## 唯一必要证明与缺口

一次纯 Node 链 PASS：默认alpha0/scale0、普通聚合ticks30；值构造alpha1、local-only ticks10；3/-4速度得5；向量克隆；三个属性更新不改原输入。`node --check` PASS。无新增测试矩阵。

实际 NetPosition/NetFields 数据同步、XML读写与 GPU 绘制不在本模块；没有虚构网络授权或持久世界对象。JS Number 未为每次运算模拟C#float逐算舍入，本批只保公式/逻辑语义。状态 **adapter ready、宿主消费待根接线**，不能算真实多人已上线。

根端已将 Debris 外推速度消费到 sourceChunkSpeed，避免重复速度公式；这仅是适配器依赖接线，Debris/Chunk 实际世界宿主仍未完成。构造网络字段计划还需真实isLocalOnlyMultiplayer provider，不捏造默认值。

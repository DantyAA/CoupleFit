# WeatherDebris / CosmeticDebris：每帧粒子状态与绘制计划

完整读取本地 `../StardewValleyDecompiled/Stardew Valley/StardewValley/` 下两文件：**282行、7个显式构造器/方法**。

| 文件 | 行数/方法数 | SHA-256 |
| --- | --- | --- |
| WeatherDebris.cs | 172/4 | `84762f7a05ae6a384228c37f437b2a6ee65621c30fa3cdf8079bf473ccb7827e` |
| CosmeticDebris.cs | 110/3 | `ccf364cac9527d0e67d566e5f0b28003d2252c5b04d01f6f5d0f448b83492fe2` |

交付 `game/ported/world/weather-debris.mjs`，只修改粒子快照并输出实际renderer/light/audio计划。没有复制原游戏素材目录、图集或音频；本地反编译参考不据此声称开源授权。源两个类的小型物理/随机状态机没有现成项目模块，按实际分支适配；实际渲染优先交给现有Phaser，自有合法素材由宿主绑定。

## 全方法映射

| 文件:源行 | 成员 | 可执行适配 |
| --- | --- | --- |
| Weather:43 | WeatherDebris(Vector2,int,float rotationVelocity,float dx,float dy) | createWeatherDebris；类型0/1/2行图rect与随机intervalOffset，类型3随机雪片rect，未知int类型保留空rect；rotationVelocity源未使用，未另造旋转效果。 |
| Weather:69 | update() | updateWeatherDebris默认slow=false，复用同一完整实现。 |
| Weather:74 | update(bool slow) | 每帧wind/速度、负dy回正、屏幕wrap/fade、阵风、动画index/direction及摇摆速度分支全部适配。 |
| Weather:168 | draw(SpriteBatch) | weatherDebrisDrawPlan；屏幕坐标、原rect引用、白色、0旋转、origin0、scale3、depth1e-6。图集仅依赖声明。 |
| Cosmetic:45 | CosmeticDebris(Texture2D,Vector2,float,float,float,int,Rectangle,Color,ICue,LightSource,int,int) | createCosmeticDebris；真实texture/cue/light handle，随机id，light Identifier映射与add意图，尾队列初态。 |
| Cosmetic:72 | update(GameTime) | updateCosmeticDebris；旧位置先重定位light、重力/速度/旋转、触地反弹/音效、触地后倒计时与过期移除light。 |
| Cosmetic:106 | draw(SpriteBatch,bool,int,int,float) | cosmeticDebrisDrawPlan；按camera world→screen，origin8,8、scale4、ground depth；源localPosition/xOffset/yOffset/extraAlpha未使用，适配同样不擅加。 |

Weather字段position/sourceRect/which/animationIndex/animationTimer/direction/intervalOffset/dx/dy/blowing均保留；static globalWind显式帧输入，默认源-.25，不为每粒子复制另一个风力权威。Cosmetic私有new字段以同名lowerCamel快照保存；LightSource.Identifier映射为实际light plan的identifier。源lightTailLength>0只创建队列，从未update/enqueue/draw，模块保留空队列而不虚构发光拖尾。

## 立即可用的Phaser契约

```js
let particle=createWeatherDebris({
  position:{x:actualX,y:actualY},which:0,dx:actualDx,dy:actualDy,
  rotationVelocity:0
},{nextInt:actualSeededNextInt});
const step=updateWeatherDebris(particle,{
  elapsedMilliseconds:actualFixedStepMs,slow:false,
  globalWind:actualWind,viewport:{width:actualWidth,height:actualHeight},
  fadeToBlack:actualFade,fadeToBlackAlpha:actualFadeAlpha,season:actualSeason
},{nextInt:actualSeededNextInt,nextDouble:actualSeededNextDouble});
particle=step.state;
const draw=weatherDebrisDrawPlan(particle);
// 现有Phaser sprite消费position；which/animationIndex映射项目自有合法贴图帧。
```

`nextInt(minInclusive,maxExclusive)`须返回合法整数，`nextDouble()`在[0,1)。所有随机显式注入，拒绝无provider/越界结果，不隐式Math.random。默认constructor/update初值不等于已创建正式天气系统；宿主决定真实粒子数量、季节、时间、固定步长与回收。

`createWeatherDebris(options,p)`返回state；`updateWeatherDebris(state,frame,p)`返回 `{state,intents:[]}`；drawPlan返回纯布局/依赖对象。frame显式提供fadeToBlack、fadeToBlackAlpha、season（spring/summer/fall/winter）、实际viewport；无这些环境能力不猜当前天气。

## Weather完整规则与时基

- source运动每次调用走一步，**不是乘elapsed秒**：X+=dx+wind，Y+=dy+.5；slow时不加wind/重力位移。dy<0且非blowing每步+.01。float运算按float32落值，不将速度当CSS每秒单位。
- fade只禁wrap，不停运动/阵风/动画。非fade且alpha<=0时，X<-80从右侧出现并随机Y[0,height-64)；Y>height+16从顶部-64出现并重roll速度；Y<-64从底部出现。无额外右边界wrap。非法随机区间在实际触及该分支时明确拒绝，不改source范围。
- 重入顶部dy numerator Next(-15,10)先消费；普通/slow分母为50或随机10%取5、其他200；dx Next(-10,0)除50/200，保持随机求值顺序。
- blowing时dy每步-.01，先掷.006概率（即使dy已<-2仍消费），再判断dy<-2停止；未blowing且非slow先掷.001再判断春夏，因此秋冬也会消费该掷值但不会起阵风。
- animationTimer只扣 `ElapsedGameTime.Milliseconds`分量（总ms整数%1000），到0重设100+offset，只推进一次，**不循环补帧或保留overshoot**。direction0按index>=9选择反向或正向；>10时82%停在10并改dx/dy，否则回0；回程4弹到5、回程7再减dy。雪片也走同动画状态机但sourceRect.X不随index改。
- Phaser应在固定步update驱动这些source per-frame值；若按任意渲染帧数直接调用，实际速度会随FPS变化。帧率独立、reduced-motion或暂停属于宿主明确映射，不能在本核心悄悄乘delta并称源规则。后台/离线时不靠墙钟补粒子。

## Cosmetic碰撞、light与音频

`createCosmeticDebris(options,p)`返回 `{state,intents}`。texture须实际项目handle；sourceRect/RGBA/速度/groundY/消失时间明确输入。id使用源Random.Next()范围[0,2147483647)，真实light非null时输出addLightSource，identifier设置同id；不复制或创建原版灯光资产。

`updateCosmeticDebris(state,{elapsedMilliseconds},p)`返回 `{state,expired,intents}`：

1. 有light先输出repositionLightSource到**移动前**position，源就是一帧前位置；不擅改成新坐标。
2. yVelocity+=.3，position+=velocity，rotation+=rotationSpeed，每帧固定一步。
3. Y>=ground时Y=ground-1，yVelocity反向×.45，xVelocity×.45，rotationSpeed×.225。
4. 触地需真实getTapSoundState(cue)→`{isPlaying:boolean,name:string}`，不播放中才调用planTapSound(name,cue)→`{cue,intents}`并保存实际新cue。缺cue/provider明确拒绝；不造音效或把未播放意图当真实播放。
5. 每次碰地先disappearTimer--，一旦timer低于初始消失时间，此后每帧无论是否仍在空中都扣ElapsedGameTime.Milliseconds分量。<=0输出removeLightSource（即便初始无light也保留source查移除计划），返回expired=true。

constructor不写输入light/cue，update不改输入状态。expired后宿主必须删除粒子，不能继续update同一已过期快照重播移除/声音。音频/灯光计划需现有renderer在同帧应用，未接不能标记可听/可见。

Cosmetic draw需要实际camera.viewport x/y，position-camera；source传入额外alpha/localPosition/offset参数在override中被忽略，所以extraAlpha=0并不会使源绘制透明，此反直觉分支保留。layerDepth=(groundY+1)/10000，纹理实际引用使用项目handle，无原atlas依赖。

## 一次必要纯证明与剩余

`node /tmp/couplefit-weather-debris-proof.mjs` **PASS**：每帧wind/重力、wrap/fade、动画边界与雪片rect、输入不变；Cosmetic反弹、旧位置light、真实cue计划、落地起倒计时/过期移除、原alpha参数无效与惰性lightTail。`node --check game/ported/world/weather-debris.mjs`通过。未扩矩阵。

本批是两源7成员的可执行纯适配；正式Phaser粒子layer、自有texture帧适配、实际季节/风力/viewport/fixed-step、灯光/音效与reduced-motion仍由主端接线，未接处不标完成。未改main/台账/共享模块，不提交，健康与资源账本不触碰。

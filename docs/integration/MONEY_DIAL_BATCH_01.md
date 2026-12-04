# MoneyDial.cs 全成员执行适配

状态：adapter-only，新增 `game/ported/menus/money-dial.mjs`。只持有显示用currentValue/动画，不建立钱或健康积分账本，不对target或player Money赋值。复用已有DayTimeMoneyBox native provider接口，不另写钱包。TemporaryAnimatedSprite原图/图集不复制；既有项目暂无对应完整sprite引擎，本批显式生命周期provider，不伪装粒子已经画出。

实际源：`../StardewValleyDecompiled/Stardew Valley/StardewValley.BellsAndWhistles/MoneyDial.cs`，143行4294字节；SHA256 `e3bbe42e0953a092ef2c681cfea34295bdfd6dc665b7ed263bba76dca4c0edef`。3行为（1ctor+2方法），11字段，1常量，无属性。反编译可读不等于开源许可，源来源/授权沿项目现有边界，不打包原美术。

## 逐成员

- L10 digitHeight8→MONEY_DIAL_DIGIT_HEIGHT。
- L12 numDigits、L14 currentValue、L16 previousTargetValue、L18 animations、L20 speed、L22 soundTimer、L24 moneyMadeAccumulator、L26 moneyShineTimer、L28 playSounds →同名state；animations保存实际provider实例，不镜像物品账本。
- L30 onPlaySound →state.onPlaySoundMode(default/none/native)+WeakMap原生闭包。构造可传onPlaySound，也导出setMoneyDialSoundCallback(state,callback|null|'default')支持源public可替换回调；不序列化函数。未绑定native明确拒绝。
- L33 ShouldShakeMainMoneyBox →state.shouldShakeMainMoneyBox=true；仅发真实主钱框shakeTimer=100命令，不把它写进钱包。
- L35 ctor →createMoneyDial(numDigits,{playSound=true,onPlaySound='default'},p)。真实getPlayerMoney()返回int或null（实际无player时）；无player初始0，否则实际当前钱。previousTargetValue源初值0不自行设为初始余额，保留首draw速度重算规则。numDigits支持项目有用的0..10（含现HUD8）；更大/负数原Math.Pow转Int32越界/无意义几何明确拒绝，不声称支持任意巨大数位。
- L47 playDefaultSound →playMoneyDialDefaultSound(direction)：只direction>0返回moneyDial声音计划，减少/相等无声，不修改钱。
- L55 draw →drawMoneyDial(state,{position,target,frame},p)，完整执行下列流程。

## draw全流程与顺序

1. target与previous不同：speed=(target-currentValue)/100使用源Int32差值与截断，previous=target，soundTimer=Max(6,100/(Abs(speed)+1))整数除法。
2. moneyShineTimer>0且current==target才扣elapsed.Milliseconds分量，非TotalMilliseconds。
3. 正moneyMadeAccumulator每帧扣(Abs(speed/2)+1)×(animations存在?1:100)，到零开启numDigits×60 shine。源顺序在当前帧value推进之前。
4. ShouldShake且accumulator>2000发setMainMoneyBoxShakeTimer100计划。
5. current!=target时每draw推进speed±1；仍在target下方时累加Abs(speed)，soundTimer--；源不对称clamp/方向跨越条件原样保留，未擅自变成统一Lerp。
6. soundTimer到期，playSounds才调用default/native/null回调（native方向Math.Sign(target-current)，包括到达后的0）；无论playSounds开关，之后都重置timer且按源nextDouble<.4尝试粒子。
7. 增加方向源10..11号temporary animation，按index→x[30,190)→y[-32,48)顺序RNG、Gold；减少方向源Cursors(356,449,1,1)，位置/scale/motion的完整5次Next范围与acceleration(0,.25)、alphaFade/.scaleChange参数计划。createTemporaryAnimation必须实际提供模型，未带入原资源文件。
8. 从animations尾到头实际update；expired立即移除，否则替换返回实例并draw(localPosition:true)。未实现生命周期provider时拒绝，不永久堆空粒子。
9. 逐numDigits从10^(n-1)取digit；跳前导零但末位0必画，24px步进；真实cursor主题矩形(286,502-digit×8,5,8)、Maroon、4倍、shine整段4.3；ShippingMenu且current≥百万按真实totalGameMilliseconds的源sin相位和整数百万倍振荡。不用Date.now，不随机改真实余额。

所有Int32计数算术按源32位回绕；Math.Abs(Int32.MinValue)明确overflow。输入target是原int，不假装支持JS任意大金额；64位钱包若未来存在需项目明确投影策略。

## 宿主API

- `createMoneyDial(numDigits,options,p)->state`，p.getPlayerMoney()->int|null必须来自真实权威只读快照，不能为初始动画赠钱。
- `drawMoneyDial(state,{position:{x,y},target,frame:{elapsedMilliseconds,totalMilliseconds,isShippingMenu}},p)->{state,draws,intents}`。frame为当前实际帧，不在模块内取系统时钟；耗时Milliseconds分量Math.trunc%1000。
- `nextInt(min,max)`半开整数、`nextDouble()`[0,1)，均显式且检查返回范围；只有源分支需要时消费。
- `createTemporaryAnimation(descriptor)->actualAnimation`；`updateTemporaryAnimation(animation,frame)->{state,expired}`；`drawTemporaryAnimation(animation,{localPosition:true})->draws[]`。必须真实平台动画能力或项目等价sprite模型；source descriptor不是已经存在的图集。
- `getCursorTexture()`返回实际合法自有主题digits贴图/映射handle。纯VM包含源Rect，不保证任意自有图集布局相同，宿主需映射。
- 原生onPlaySound若返回值会成为nativeSoundCallbackResult intent供宿主审阅；Promise不被自动算作音效已经完成。default仅声音计划。

### DayTimeMoneyBox可直接替换的provider桥

`createMoneyDialHUDProviders({...p,getMoneyDialFrame,applyMoneyDialIntents})`返回：

- createMoneyDial(n)->不透明handle{presentation:state}，直接匹配现DayTimeMoneyBox构造provider。
- drawMoneyDial(handle,{position,money})->draws[]，消费相同真实money target、当前帧，替换handle中纯显示state，并把所有声音/主框震动等intents交`applyMoneyDialIntents`实际执行。

handle只保存动画，不保存/复制钱包；实际Money仍由现HUD snapshot提供。applyMoneyDialIntents不能为空实现却声称声音或shake已接；未绑定会明确拒绝。JSON恢复可能丢native声音/动画句柄，需重建真实provider绑定。

## 唯一必要证明

`node /tmp/couplefit-money-dial-proof.mjs` PASS：单条有界生命周期从真实fixture余额100显示增到500再减到10，证明方向callback/两种真实provider粒子/夹取目标、HUD桥绘三位100，实际fixture钱包一直100未写；验证default只增量音效。`node --check game/ported/menus/money-dial.mjs` PASS。无重复矩阵、无私人健康数据、未接新钱包或原美术。

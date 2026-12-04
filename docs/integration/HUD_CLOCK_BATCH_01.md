# HUDMessage / DayTimeMoneyBox 全成员适配

状态：纯adapter；仅新增 `game/ported/world/hud-message.mjs`、`game/ported/menus/day-time-money-box.mjs`。不建立时间/金钱/健康积分账本，不推进日历，不发放物品或钱。既有WorldDate/Season负责日期校验与季节索引；Item/ParsedItemData通过真实provider消费，不复制库存。优先复用现基础，MoneyDial尚无现成完整适配，显式native provider而非重复实现数字钱包。

原反编译文件可读不等于开源授权。本批不复制原美术；源Rect只是绘制计划定位，由宿主使用自有主题资源或合法图集，不宣称原贴图已经存在。

## 源元数据与统计

|源（本地StardewValley目录）|行 / 字节|SHA256|行为|
|---|---|---|---|
|StardewValley/HUDMessage.cs|244 / 9771|`2b5d7ca1aae5d34e3d4702e8a5877a986dfe19462b4ca619a14ef9b524d1e293`|9含3ctor|
|StardewValley.Menus/DayTimeMoneyBox.cs|537 / 19324|`781003d230ce91e691570defd5ed86490ba209df6c924421817785f1c77298f1`|13含ctor|

总781行29095字节、22行为（4ctor18方法）、39实例字段、9常量，无属性。

## HUDMessage 逐成员

L11 defaultTime3500与L13/15/17/19/21/23六种类型→HUD_MESSAGE_CONSTANTS。L26 message、L29 type、L32 timeLeft、L35 transparency1、L38 number=-1、L41 whatType0、L44 achievementfalse、L47 noIconfalse、L50 messageSubjectnull →同名state。

|行|源入口|执行适配|
|---|---|---|
|54|ctor(string)|createHUDMessage(message)：3500ms、透明度1、空图标。|
|62|ctor(string,int)|createHUDMessage(message,{whatType})：5250ms、achievement=true（任意图标类型均如此），未将图标类型等同实际成就授予。|
|73|ctor(string,float,bool)|createHUDMessage(message,{timeLeft,fadeIn})：真实自定义duration/初始alpha。|
|87|ForItemGained|hudMessageForItemGained：实际Item DisplayName/Name；number与type fallback；保留同一Item引用用于显示，绝不改stack。|
|99|ForCornerTextbox|hudMessageForCornerTextbox：真实parseText dialogue384，无icon5250ms。|
|111|ForAchievement|hudMessageForAchievement：真实loadString前缀+name，type1，不授予成就。|
|120|update|updateHUDMessage({elapsedMilliseconds})：扣GameTime.Milliseconds分量（Math.trunc总ms%1000），timeLeft严格<0才每帧alpha减Float32 .02并<0过期；未到期alpha+.02封顶1。不是按总ms计算fade。|
|138|draw|drawHUDMessage(state,{index,heightUsed},p)：返回新heightUsed；source index未用。无icon按dialogue测高+64，窄屏-64；普通112高/窄屏-48/outdoor小图X修正；Object实际卖价>500用特殊源框、stretch文字宽、六图标/Item pulse、number>1 tiny digits、真实textshadow alpha。|
|207|numbersEasterEgg|hudNumbersEasterEgg：按真实mailReceived只计划尚未授予的5级阈值mail/chat；最高级声音/英语6s延时消息；不实际写mail/聊天或新建奖励。|

HUDMessage provider：getItemDisplayName/getItemName、parseText/loadString、getTitleSafeArea/getUIViewport/isOutdoorMapSmallerThanViewport、measureFont、getCursorTexture/getCursorTexture2、isObjectItem/sellToStorePrice(item,-1)、drawItemInMenu(item,opts)->draws[]、getTextColor。EasterEgg必须真实getPlayerMailReceived/getLanguage并实际消费mail/chat计划，否则重复调用不算去重完成。

## DayTimeMoneyBox 逐字段

L13 width300、L15 height284 →DAY_TIME_BOX_CONSTANTS。

L17 position、L19 sourceRect(333,431,71,43)、L21 moneyDial(8)、L23 timeShakeTimer、L25 moneyShakeTimer、L27 questPulseTimer、L29 whenToPulseTimer、L31 questButton、L33 zoomOutButton、L35 zoomInButton →同名state，MoneyDial实际句柄置WeakMap，state仅digits/nativeBound描述。

L37 _hoverText、L39 _timeText、L41 _dateText、L43 _hours、L45 _padZeros、L47 _temp →移除下划线的字符串scratch状态，非另造持久文本账本；L49 _lastDayOfMonth=-1、L51 _lastDayOfMonthString、L53 _amString、L55 _pmString →同名去下划线缓存；L57 questNotificationTimer、L59 questPingTexture、L61 questPingSourceRect、L63 questPingString、L65 goldCoinCounter、L67 goldCoinTimer、L69 goldCoinString、L71 _languageCode=-1、L73 questsDirty、L75 questPingTimer →同名状态（languageCode去下划线）。外部Texture句柄保留引用，不structuredClone实际资源。

## DayTimeMoneyBox 全方法

|行|源入口|执行适配|
|---|---|---|
|77|ctor|createDayTimeMoneyBox：UI宽-300+32、Y8，源框与三个按钮，真实createMoneyDial(8)。源三按钮重复赋值无额外副作用，等价保留最终一套。|
|90|isWithinBounds|dayTimeIsWithinBounds：仅显示zoom按钮或实际visibleQuest按钮，不把全HUD当命中区域。|
|103|receiveLeftClick|receiveDayTimeLeftClick：Quest真实CanMove/无dialogue/event/farmEvent才openQuestLog计划；zoom按银行家round与5%格，.75..2；source缩小还refreshWindowSettings，放大没有；playSound参数source未用，不擅自抑声。|
|133|gotGoldCoin|dayTimeGotGoldCoin：仅显示累计counter/4000ms、本地化+文本，未改实际player Money；32位源counter溢出语义。|
|140|pingQuest|pingDayTimeQuest：只daily；Slay实际怪物纹理+七种名称Rect分支，Resource/Fishing复用ParsedItemData.GetTexture/GetSourceRect，Socialize实际cursor1.6，未知清notification；数量等于目标不画计数而画完成记号。|
|220|receiveRightClick|receiveDayTimeRightClick：只updatePosition，无右击菜单虚构。|
|225|performHoverAction|hoverDayTimeMoneyBox：updatePosition，再真实quest提示（gamepad/键位）、zoom提示；源未在离开时清_hoverText，保留。|
|255|drawMoneyBox|drawDayTimeMoneyBoxOnly：updatePosition，overrideY指定才考虑overrideX，框/数字各两次独立shake RNG；实际drawMoneyDial(handle,{position,money})，仅减moneyShakeTimer elapsed.Milliseconds。|
|266|update|updateDayTimeMoneyBox：base update计划，语言变才load AM/PM；questPing总ms扣并下界0；notification总ms扣不clamp；gold timer到期清counter；questsDirty+真实pending完成→6000ping再清dirty。|
|305|PingQuestLog|pingDayTimeQuestLog：timer6000。|
|310|DismissQuestPing|dismissDayTimeQuestPing：timer0。|
|315|draw|drawDayTimeMoneyBox：所有源clock/date/weather/needle/money/quests/coin VM，详细分支下节。|
|523|updatePosition|updateDayTimePosition：width-300，实际小outdoor map限制X，再真实makeSafe300×284；更新screen坐标/按钮，quest由ctor+220变运行+212如源。|

### draw完整分支

韩语smallFont其他dialogue；time/questPulse/whenPulse在draw按elapsed.Milliseconds分量推进（不是update总ms），whenPulse到期查真实新任务活动→1000pulse。仅day变化缓存weekday文本，语言变但同day不主动刷新该缓存，保留源行为。

日期ja/zh/mod/其他四支；时间24h语言ru/zh/pt/es/de/th/fr/tr/hu，其他12h（ja零小时0，其余12）；minute整点补0，其余源原样数字；en/it后空格AM/PM、ko直接后缀、ja前缀、mod真实formatTimeString。午夜≥2400红字，其余shouldTimePass/fade/totalms二秒相位控制半透明。季节与weather999/普通分支；timeShake/questPulse RNG仅实际分支消费，questPing双帧闪烁；source show zoom limits；money真实dial；hover按真实旧鼠标命中；clock needle含实际gameTimeInterval/realMillisecondsPerGameTenMinutes插值；notification实际纹理/数量或勾；coin泡泡全部存在。

## 根可直接消费的只读clock API

`projectDayTimeClock({calendar:{year,season,day},timeOfDay:HHMM,language,weatherIcon,amString?,pmString?,shortDayName?,modClockDateFormat?,modClockTimeFormat?},p={})`

返回 `{calendar,dateText,timeText,hours,padZeros,temp,seasonIndex,weatherIcon,shortDayName}`。复用validateGameDate与既有Season（项目秋为autumn）。输入不改、不推进时间。

中文给shortDayName即可无provider；未给需p.shortDayDisplayName(day)。en/it/ko/ja需真实AM/PM文本，mod需格式和p.formatTimeString；不默认英文替代真实本地化。

源中文minute5显示`:5`，项目现有精确分钟显示可明确适配`:05`，不能把项目格式变体记成源规则。HUD时间与dayClock仍由现有farm/calendar权威提供，未建第二计时器。

## 完整盒宿主范围

`getHUDSnapshot()`必须真实提供calendar/timeOfDay/language/weatherIcon/money、zoomButtons/desiredBaseZoomLevel、hasVisibleQuests/canMove/dialogueUp/eventUp/hasFarmEvent、gamepadControls/journalButton、elapsedMilliseconds/totalGameMilliseconds、shouldTimePass/fadeToBlack、hasNewQuestActivity/hasPendingCompletedQuests、gameTimeInterval/realMillisecondsPerGameTenMinutes、oldMouseX/oldMouseY。snapshot是只读输入，不能为显示伪造Quest或余额。绘制内Money部分复用同次snapshot，避免中途读新余额。

createMoneyDial/drawMoneyDial真实句柄与绘制，未绑定或JSON克隆丢句柄拒绝；getUIViewport/isOutdoorMapSmallerThanViewport/getMapLayerWidth/makeSafe必须实际场景边界；nextInt(min,max)返回半开区间真实rng值；measureFont/loadString/getTextColor/shortDayDisplayName/getCursorTexture/getCursorTexture16真实合法主题/本地化资源；无ParsedItem纹理的notification明确不可渲染，不把源Rect当已有素材。

点击只提供openQuestLog/setDesiredBaseZoomLevel/forceSnap/refreshWindowSettings/playSound intents，主端必须按真实权限消费。EasterEgg的mail/chat也只是计划，非正式新玩法接入。gotGoldCoin只通知显示，不能用它发钱。所有health_type仅源游戏HUD图标，不代表现实健康评分。

## 唯一必要证明

`node /tmp/couplefit-hud-clock-proof.mjs` PASS：一次合成链包含源中文日期/分钟、真实native MoneyDial输入123不改钱、Quest/5%zoom计划、通知timer与金币提示、Item质量/stack不变、源component-ms fade与112高计数/特殊框VM。两个模块syntax通过；没有矩阵、没有私人健康数据。

## 根端来源与文案边界补充

数字彩蛋的三段英文原文不随适配器内置，改为真实getNumbersEasterEggMessage('quarterMillion'|'million'|'millionDelayed')项目文案provider。阈值、mail去重与延迟通知计划保持源流程；宿主没配文案不得伪称已播报。现日期/时间正式接线范围见HUD_CLOCK_FORMAL_BATCH_01.md，未执行彩蛋/发邮件。

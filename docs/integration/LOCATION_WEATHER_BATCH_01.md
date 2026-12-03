# LocationWeather 第 01 批

完整读取本地 `Stardew Valley/StardewValley.Network/LocationWeather.cs`，实际216行，SHA-256 `5456370be8031d0a6df6544bb63f1854ac080a18f1e131dbfc4471538d2b37a0`。**1构造器+3方法=4行为成员；8属性（含NetFields），共12核查成员**。另8个Net字段均保留。来源为本地反编译目录，沿用来源审计，不称为开源授权；没有复制原天气目录/节日表/条件内容。

产物 `game/ported/world/location-weather.mjs`。先调查现有 `game/weather.mjs`、`location-context-data-host.mjs`、WeatherCondition schema、WorldDate核心，复用 `advanceGameDate/normalizeWeatherCondition`。原 weatherForDay 是项目确定性天气投影，不能代替源按明日预测/当前flags推进的状态层，因此只补这个纯层；不重写日期或条件引擎，不新增存档键。

## 稳定 API

- `createLocationWeather(fields={})`→state：weather/weatherForTomorrow=null，isRaining/isSnowing/isLightning/isDebrisWeather/isGreenRain=false，monthlyNonRainyDayCount=0。只接受8源字段，字符串允许null，计数为Int32。不会自动算天气或联网。
- `getLocationWeatherProperty(state,name)` / `setLocationWeatherProperty(state,name,value)`：支持源Pascal属性与lowerCamel字段；IsGreenRain true连带IsRaining=true，false不清掉rain，其他属性直接赋值。create状态读入不偷偷套setter（原Net字段也可以独立存在），CopyFrom显式按源setter顺序。
- `initializeDayWeather(state)`→state：Weather=WeatherForTomorrow，全部5flag清false；不改变forecast或monthly计数。
- `updateDailyLocationWeather(state,locationContextId,data,p)`→`{state,intents:[]}`。p.date为当前日历；先初始化当日，再由旧forecast映射Rain/GreenRain/Storm/Wind/Snow flags。next forecast默认Sun。真实明天日期由advanceGameDate取得；isFestivalDay(day,season,contextId)优先命中Festival并早退；否则isPassiveFestivalDay同签名命中Sun并早退；否则逐项规范化data.WeatherConditions并交checkConditions，首个true采用其Weather。没有条件命中保持Sun。
- `checkConditions(query,{location:null,player:null,targetItem:null,inputItem:null,random:p.random})`：四源空参数与传入Random明确透传，核心不额外消费随机数。真实GameStateQuery缺provider明确异常，不伪造概率/节日。random允许宿主显式传null（原可传Random对象/空，由条件宿主决定），不会自动换Math.random。
- `copyLocationWeather(other)`→state：按源Weather/各flag/GreenRain setter/forecast/monthly顺序复制；Weather仍null则按Lightning→Rain→Snow→Wind→Sun优先重建。GreenRain强制rain后，旧null Weather重建成Rain（源并无特殊GreenRain fallback），不擅自修成另一字符串。
- `getLocationWeatherNetFields()`→owner/8fields/isNetworked:false。只是字段描述，原NetFields owner/同步事件/网络writer未伪造。

## 全成员对应

| 源行 | 成员 | 实现/语义 |
|---:|---|---|
|25|NetFields get|字段描述getLocationWeatherNetFields，不提供真实Netcode|
|28|WeatherForTomorrow get/set|get/setLocationWeatherProperty|
|40|Weather get/set|同上|
|52|IsRaining get/set|同上|
|64|IsSnowing get/set|同上|
|76|IsLightning get/set|同上|
|88|IsDebrisWeather get/set|同上|
|100|IsGreenRain get/set|同上；true联动rain，false不清rain|
|116|LocationWeather()|createLocationWeather+LOCATION_WEATHER_NET_FIELDS8项|
|127|InitializeDayWeather()|initializeDayWeather；forecast变today、清flags|
|137|UpdateDailyWeather(string,LocationContextData,Random)|updateDailyLocationWeather；全部5天气分支、节日/被动节日优先、源顺序条件first match|
|182|CopyFrom(LocationWeather)|copyLocationWeather；全8字段复制与旧null weather fallback|

源字段monthlyNonRainyDayCount在本文件只有默认值/注册/CopyFrom，没有每月重置或晴天加一。本批明确不虚构该规则，宿主如需必须读真实其他来源。未知天气字符串保留，不把自定义天气强行改为Sun；其flags仍按source默认false。

## 必要证明与实际状态

唯一合成纯链PASS：春28 forecast GreenRain→当日weather与rain/green flags正确→明天夏1传给节日provider→第一个匹配条件选Storm并不访问后续条件；随机对象identity完整透传，monthly计数4不变、原state未改；CopyFrom旧null/greenRain inconsistent状态按setter强制rain再fallback Rain，关闭GreenRain仍rain。未扩测试矩阵，无私人数据。

本批 **可执行状态层已交，root可即时接正式天气宿主**；未改weather.mjs、存档/台账/共享文件，没有commit。实际节日/被动节日目录、GameStateQuery、确定性RNG/权威日更新与跨设备Netcode均为显式宿主依赖。没有将空intents当网络同步或全部天气美术已完成；健康评分、现实天气、健康记录不参与此模块。

# LocationContexts 数据及既有天气消费，第 1 批

2026-12-04。复用现 weather/calendar/过夜调用及 Season、schema helper、Point；不新建场景、地图、存储或原版天气表。来源是本地反编译项目，不是开源授权。

## 完整来源

根 `StardewValley.GameData/StardewValley.GameData.LocationContexts/` 实际 4 文件、156 行，均全文读取：

| 文件 | 行数 | SHA-256 |
| --- | ---: | --- |
| LocationContextData.cs | 88 | 87bad167288f946d258daa2b2728a98eb18274ec909bcee179fe2d9e6b16b01f |
| WeatherCondition.cs | 17 | cd3a2c39ae4a678ddb7b0c05bdc5203876fd5bf69518b3f6efbff9579b511b04 |
| PassOutMailData.cs | 30 | 7314e66e5ff5d528fba75cf9c2630f9a1aebff6939539c326ca9c1511bc1307f |
| ReviveLocation.cs | 21 | 45c2255ebe4d8365b5e9828869930c4c4e653a9242ef24092f48358632cc9c7e |

额外全文读外部依赖：`GameData.Locations/LocationMusicData.cs` 31行，SHA `52e1834bbfefe5ac0929768732595a435d5d2718ca0a4038c74ca11831edbb4c`；`StardewValley/Season.cs` 14行，SHA `8a4685dd333650ed502ecd971da34b30f8bdd1ebc7ba86f4e5ed0cfef6a97f57`。Season直接复用已存在 `ported/farming/season.mjs`，不重复定义枚举；新 `data/locations/location-music-data.mjs` 是共享依赖可供后续 Locations 复用，Id getter用 Id??Track。

## 全字段可执行schema

`game/ported/data/location-contexts/` 四模块：

- LocationContextData 17字段：SeasonOverride=null；DefaultMusic/DefaultMusicCondition=null；DefaultMusicDelayOneScreen=true；Music=[]；DayAmbience/NightAmbience=null；PlayRandomAmbientSounds=true；AllowRainTotem=true；RainTotemAffectsContext=null；WeatherConditions=[]；CopyWeatherFromLocation=null；ReviveLocations=null；MaxPassOutCost=-1；PassOutMail/PassOutLocations/CustomFields=null。保留 nullable Season、列表和自有字段，不把 null全转空数组。
- WeatherCondition 3字段 Id/Condition/Weather=null。
- PassOutMailData 5字段 Id/Condition/Mail=null、MaxPassOutCost=-1、SkipRandomSelection=false。
- ReviveLocation 4字段 Id/Condition/Location=null、Position=Point(0,0)。Point复用既有几何验证。
- LocationMusicData 3字段 Id/Track/Condition=null；Id backing及getter分开，不把源只读回退值写入存档。

## 正式消费

`game/location-context-data-host.mjs` 投影现有农场规则为 WeatherConditions：第一项 `couplefit.calendar.rain` → rain，第二项无条件 clear。条件只由自有真实日历规则判断：非冬且 day%7==6；这些 ID 是自有字段，不是原版 GameStateQuery 或天气表。

`game/weather.mjs` 已把 weatherForDay 的判断委托到此规范数据host；日期验证和 nextWeather API不变。所有现调用它的过夜浇水、草场天气等保持相同雨日，不改变农场存档。host选择规则遵循源字段说明的首个匹配；存在CopyWeatherFromLocation时明确要求真实readContextWeather，忽略本地规则。任何非空条件必须提供checkCondition并返回boolean，不能把未知条件视为false/true。空规则纯选择器默认Sun是源“默认晴天”的输出意图，自有农场显式clear词汇；没有引入原版世界天气值或天气生成引擎。

未接入：真实多地点context权威/天气复制链和循环管理、rain totem、季节覆盖实际世界、音乐选择/延迟/环境音、Revive/PassOut地点与床资格/事件/死亡损失、邮件/随机选择、昏倒费用。它们有完整schema但没有世界provider，不假称正式玩法已完成。没有修改main/farm或新增地点。

## 唯一必要验证

一次Node smoke PASS：17字段默认/null/初始化Music列表、春6雨/冬6晴、春5→次日预报雨与原规则一致、缺copy-context provider拒绝、有真实provider返回其天气。未堆矩阵或跑全套。

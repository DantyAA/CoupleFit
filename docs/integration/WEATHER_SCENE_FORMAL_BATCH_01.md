# 天气与光源正式接入

新增4源记录，累计206/1078有处理记录，不代表206文件完整接入。逐成员映射见LOCATION_WEATHER、WEATHER_DEBRIS与LIGHT_SOURCE批文档。复用现有Phaser 3.90、LocationContext/WeatherCondition、季节配色和游戏日历，不引入新引擎或存档键。来源审计不变，本地可见代码不称开源，不复制原游戏素材目录。

`weather.mjs`通过LocationWeather的每日更新投影现有每周晴雨规则和明日预报，不改变下雨浇水、冬日或健康评价。现有地图没有节日，明确传入false，不伪造节日；边界最后一日不能再推进时仅投影当日。没有联网天气权威或新天气目录。

`source-weather-scene.mjs`把WeatherDebris接到正式seasonGraphics：60Hz固定步执行源运动，80ms绘制周期内补步，单次追赶上限100ms，原秋季名映射fall；重置仅因季节/天气/视口改变。采用项目原有小花瓣/树叶/雪花形状和颜色，动画索引映射翻转宽度，不使用源cursor图集。雨继续已有轻雨绘制，减少动态效果时清空；无存储或钱包写入。

玩家实际摆放的lantern通过LightSource构造与Draw计划渲染。Phaser生成128px透明径向暖光纹理，使用现有camera与ADD混合；17点以后渐亮、20点最大，室内隐藏，移动/回收跟随建筑列表更新。自有昼夜强度及世界坐标相机映射是宿主适配，不冒充源光照缓冲。只接MapLight/无玩家归属灯笼，其他光源、远端玩家、WindowLight雨天淡出仍仅模型。CosmeticDebris仅可执行核心，未接真实碎屑/音效/拖尾。

必要验证：各agent一次纯证明；主端一次天气预报/粒子桥检查通过；一次430×932隔离浏览器正式Phaser启动、粒子位置变化、灯光image实际可见、健康合成sentinel不变且无pageerror；Vite生产构建4.30秒通过。未运行全套回归，未使用私人健康数据。新增截图是合成fixture预览，不代表全玩法/视觉成品完成。

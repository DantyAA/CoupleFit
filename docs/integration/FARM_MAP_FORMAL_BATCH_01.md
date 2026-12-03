# 当前农场地图正式接入

原MapPage与6份WorldMaps数据不重复计数，仍217/1078有记录；MapPage改为部分正式接入，6数据改为data-runtime-connected。没有新增场景、原版地图或传送。

调查并复用当前Phaser 3.90的RenderTexture/固定camera缩放和snapshot接口（本机node_modules源码），不安装新截图库。一次900×600渲染目标绘制实际主场景depth排序对象，排除HUD/屏幕粒子/叠加光层/Zone，snapshot返回后销毁目标。既有建筑、树、土地、玩家道路来自当时真实世界，不使用假预制地图。没有动主camera或任何存档；此图是打开时快照，不声称持续实时联机图。

`farm-map-view.mjs`构造项目唯一couplefit.farm region、实际主屋/池塘边界、角色tile和位置。6份schema全部消费，源MapPage消费本region/runtime area/tooltip/texture/position并按源返回图层、地标和miniPortrait marker；source FarmerRenderer不可用，使用项目现有人物头像替代，不复制源头像。getOnlineFarmers明确只有本机角色；本地伴随角色不伪称在线妻子。当前明确自有provider，不冒充完整WorldMapManager或任意地图查询器。

入口仅原菜单“农场地图”，没有新HUD常驻按钮。触摸/hover地标走源hover/leftClick流显示名称，M/Escape按源key关闭；没有warp。图层位置按实际world bounds缩放，关闭后继续当前场景。

必要验证：一次430×932实际浏览器打开/图片完成/点击真实主屋/单本机标记/M关闭通过；camera滚动和zoom、farm完整快照与合成health sentinel前后相同且无pageerror。最初浏览器脚本选中了多个summary，改为精确菜单标签后通过，没有改应用来绕过断言。截图farm-map-active.png已视觉查看，来源为隔离本机场景。Vite随本批构建。没有运行全套回归或读取私人健康数据。

正式定位管理器、动态area/condition/season选择、其他地图、网络身份、原miniPortrait渲染/手柄仍待接。当前scope是实际农场概览，不是完整世界地图完成。

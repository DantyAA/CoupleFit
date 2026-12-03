# 地图运行态正式接入

新增StardewValley.WorldMaps全目录6源（Manager、Region、Area、Position、Texture、Tooltip），累计223/1078有处理记录。6源均**部分正式接入**自有当前农场，不代表完整世界地图已完成；逐成员表见对应3批文档。

`farm-map-runtime.mjs`取代上一批固定runtime对象：实际WorldMapManager加载自有单region定义，Phaser game.loop.frame供source tick缓存；Region/Area getters评估当前条件、季节纹理、地图边界、区域、地标和位置。正常farm location与map第一layer真实tile尺寸传给Position，源TileArea/MapPixelArea与float32 ratio决定本机标记；ScrollTextZone/TrimLines/文本缓存走源模型。明确只有本机角色，不推测妻子在线。

自有900×600截图对应source map单位225×150，经原pixelZoom4恢复900×600。Root调用各getter后回写region/area/tooltip/position缓存快照；当前MapPage只读的文字/像素投影若未回写缓存仅重复纯计算，不产生世界写入。纹理源矩形不重复乘4，map pixel矩形乘4，地标由真实房屋/池塘bounds转source单位。Tooltip默认factory是真正新MapAreaTooltip，root再消费其GetPixelArea后映射MapPage的pixelArea字段，不再自造占位tooltip。

复用现有Phaser、WorldMaps schemas及所有同批模型，无新框架或存档键。条件只接受当前定义中的null；未知条件/地图/资产拒绝，未以空provider伪造世界支持。当前季节已在真实场景截图中，资产目录没有另设season后缀，所以查询season asset不存在时正确回退该截图。centerOnScreen=0明确对应当前DOM frame局部坐标，不改变游戏相机。

验证：各agent一次组合纯证明；root沿同一430×932实际地图路径检查通过（图像/主屋地标/一个本机标记/M关闭/camera、farm快照及合成health sentinel不变、无pageerror）；Tooltip切换后复核该路径通过。只读审查未发现实质缺陷。没有扩全套矩阵或真实账号数据。最终构建随本批执行。world-map截图更新为最终runtime画面并已视觉查看。

剩余：任意世界目录、动态条件与节日地理、建筑内部到外部完整语义、多人真实身份与位置广播、完整原地图UI手柄、战斗/剧情场景联动均未完成。当前仅当前农场概览，不新增场景、不传送、不影响健康减脂评分或资源。

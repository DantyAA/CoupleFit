# 本机验证记录

2026-12-02。全部测试使用合成数据；未以真实夫妻账号验证，未执行生产数据库迁移。

## 最新集成状态

- **Node 单元测试：39 项通过。** 覆盖本地存档、体型、宠物行为、账本与成员权限等现有核心范围；嵌入 PostgreSQL 不替代 Supabase JWT、线上 RLS、实时权限或多连接并发验收。
- **World 浏览器回归：WebKit 与 Chromium 两项通过，1.1 分钟。** 猫离线预解码接入后，先前 WebKit 超时已按原断言复测通过；未降低标准。
- **其余 mobile/cloud/pet-care 回归：14 项通过，26.7 秒；合计 16 项移动浏览器测试通过。** 测试名称包含 cloud 不代表真实生产 Supabase 账号、共享存档或线上权限已完成验收。
- **最新生产构建通过，1 分34秒。** 当前生产入口只展示概念页，入口脚本约 8.8KB；内部 3D 场景不包含在生产入口中，不能据此推断正式游戏加载性能。
- **默认概念页实测：不请求 3D 场景模块或模型，标识明确为概念图、非游戏截图。** iPhone WebKit 和 Android Chromium 检查了辅助技术无法访问被遮挡的游戏按钮；内置浏览器已复查能显示概念页。
- **美术仍未通过。** 实看最新 World 截图仍空旷、不够精细，默认入口继续撤下内部场景；功能测试通过不构成美术验收。
- 默认 `/game/` 现在显示“概念图 · 非游戏截图”制作方向页；旧临时场景已撤下。内部场景仅由 Vite DEV 下 `/game/?playtest=1` 开启。概念图不构成真实游戏画面或玩法验收证据。
- 最新内部资源已换为 CC0 HairSample 成人 VRM、CC0 Universal Animation Library Standard 动作、CC BY 4.0 kenchoo 橘白猫与手绘地表。独立资源样架中确认真实骨骼、纹理和动作可加载；不能据此声称主场景移动回归、最终美术或手机性能通过。

## 独立资源验证证据

- 猫：运行时改为官方 meshoptimizer ESM 离线解压派生的 `cat-runtime.glb`（417,220 bytes），原 `cat.glb`（246,128 bytes）保留。30 个 bufferView 已解码、Meshopt 扩展已移除；动画/skin/mesh/材质语义和内嵌 WebP 字节保持不变。派生文件验证 0 errors / 2 既有蒙皮警告，证据见该目录 `RUNTIME-DECODE-REPORT.json` 与 `RUNTIME-GLTF-VALIDATION.json`。该兼容处理接入后已完成上述 World 回归，仍不替代最终美术与实体手机性能验收。原模型及网站改编来源在 `assets/third-party/kenchoo-cat/`。独立 Babylon 样架实际查看近脸、行走与坐下；glTF Validator 为 0 errors / 2 warnings，警告是两个 skin 的非根网格。压缩扩展的完整正确性不能仅靠静态验证器断言。
- VRM 与 UAL：来源和固定哈希分别见 `assets/third-party/vrm-samples/SOURCES.json`、`assets/third-party/quaternius-ual/PROVENANCE.json`；UAL 保留曲线与源数据比较见该目录说明。真实动作重定向已接入内部场景，脸、衣物、头发与体型组合仍须验收。
- 手绘植被独立样架已检查透明叶片、纹理和阴影。草土混合地表已加入内部场景，整体构图、材质统一与移动端性能未完成验收。

## 历史结果的适用范围

此前 34 项 Node、旧移动浏览器及旧宠物/植被专项曾通过，它们只证明当时版本。本轮结果以上述最新 39 项 Node、16 项移动浏览器及构建记录为准。此前发现的帧率、脚滑、动作计时及包体积风险仍需专项验证，不能推断实体设备性能通过。

## 尚未验证

线上登录与共享存档、真人同时在线、断网恢复及并发冲突、生产迁移、实体 iOS/Android 设备、最终 UI 与整岛美术、完整长期内容、科学健康建议准确性。当前未达到正式产品验收。

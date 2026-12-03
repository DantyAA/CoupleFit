# 多地图开源候选评估

2026-12-03：考察 [Farming-Simulator-Cabacos](https://github.com/goncalojbsousa/Farming-Simulator-Cabacos)，目的是找到与当前 Phaser 农场兼容的地图与场景功能。本文件只记录评估，没有引入第三方代码或美术。

- 项目声明使用 Phaser 3.90、Vite 6、Tiled；与本项目的 Phaser 版本一致。其 README 描述户外地图、多个建筑室内、交互区和碰撞；这些是上游声明，尚未在本机运行验证。
- [主场景注册](https://github.com/goncalojbsousa/Farming-Simulator-Cabacos/blob/main/src/game/main.ts) 注册农场与房屋、商店等独立场景；[入口系统](https://github.com/goncalojbsousa/Farming-Simulator-Cabacos/blob/main/src/game/systems/BuildingEntranceSystem.ts) 从 Tiled 的 `Interactions` 对象层读取矩形，并在互动时休眠主场景、启动室内场景；[室内场景](https://github.com/goncalojbsousa/Farming-Simulator-Cabacos/blob/main/src/game/scenes/BuildingInteriorScene.ts) 从 `Collision` 对象层建立 Arcade Physics 静态碰撞。
- 入口系统依赖其专用角色、输入、经济、任务、时间和 UI 等服务，不能直接替换 CoupleFit 的农场主场景，否则会绕过现有的存档、健康信息和输入逻辑。可以评估移植可独立使用的地图交互部分，但必须先厘清这些依赖、生命周期、移动端触控和素材。
- 根目录 [LICENSE](https://github.com/goncalojbsousa/Farming-Simulator-Cabacos/blob/main/LICENSE) 是 MIT 文本，署名为 Phaser Studio Inc；该文本与具体项目源码及第三方素材的对应关系仍需确认。若复用符合授权的代码，须保留适用许可与版权声明；美术、声音及字体逐项核验，不能直接假设根许可证覆盖所有第三方资源。
- 单机场景休眠/启动不提供多人同步或服务端权威。切换时需要明确角色、宠物、输入和计时器的生命周期；跨地图的物品及位置持久化仍要和本项目数据模型整合。

当前通过上游源码页面核实了上述文件结构；本机 Git 克隆未成功，未运行上游代码，也未验证美术授权或导入任何文件。下一步在取得完整源码后核实固定版本及依赖，优先考察 Tiled 对象层和独立入口功能，再决定哪些可直接复用。


## 固定版本和适配进展

本机已取得上游 `79e423defc12bd99327cfcc28bf7ec0085996244` 的浅克隆，来源为上述 GitHub 仓库；未运行项目。该版本根目录 `LICENSE` 是 MIT，版权行为 `Copyright (c) 2025 Phaser Studio Inc`，`package.json` 也声明 MIT，但 README 将作者列为 Gonçalo Sousa 和 Miguel Fonseca；根许可证与个别贡献者、第三方资产的权利对应关系未单独确认。README 的素材节仅按图片、声音、地图等列出格式和数量，并称地图基于项目内 tileset 制作，未列逐项来源。对该版本按文件名检索 LICENSE、credits、attribution 及资源目录内文本文件，未发现逐项授权清单。这不足以证明素材可复用，未引入该项目任何素材或代码。

本项目新增独立 `game/tiled-region.mjs`，调用已有 Phaser 3.90 的 Tiled 地图加载、图层和按属性碰撞功能，并读取对象层中的传送区域与出生点。它不是直接复制上游入口系统，也不会自动切换场景、保存位置或更改多人状态；接入前仍需制作授权清晰的地图素材，处理场景生命周期、宠物、输入、存档与碰撞，并实际验证。

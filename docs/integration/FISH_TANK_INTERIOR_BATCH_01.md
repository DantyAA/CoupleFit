# 室内展示缸正式家具/场景批次 01

2026-12-04。本批只接物理家具和展示桥，不新增养殖核心、鱼库存、存档键或免费资源。复用peer既有 `fish-tank-rules`、`fish-tank-scene-layer`、统一 `facility-panel-mount`/`tank-view`。真正面板及命令由main/farm统一权威主端接线，叶模块不调用localStorage。

## 已完成

- `interior-fish-tanks.mjs` 提供现实际成本 `{wood:5,stone:2}`、`upgradeInteriorFishTanks`、fresh占用列表校验/派生。升级先复用原kitchen升级再schema4补fish_tank库存0；不是赠送鱼缸。
- `interior-layout`：fish_tank占地2×1、支持90度旋转和自由移动；旧schema1/2/3继续精确旧库存key集合，不因新增kind损坏。实际craft由root building-store付材料后升级，读取不写。
- 有鱼缸回收必须提供fresh `occupiedFishTankFurnitureIds`；未知占用拒绝，非空拒绝。move/rotate只改变几何，homeId/furnitureId不变，鱼留在同一farm ledger。
- `interior-controls`：装修收纳/工坊包含展示缸，直接复用既有family-aquarium美术图标和5/2成本；原材料预览、房间/门/角色/路径校验保留。
- `interior-scene`：preload现有缸/鱼资产；复用createFishTankSceneLayer渲染所有真实placed fish_tank并驱动游动；位置/镜像随家具更新，退出场景销毁。预览仍用同一缸素材，正常层仅一份缸体可见，无新粗糙UI。

## main桥接口（已与fruit agent确认）

```js
openInteriorWorld({
  loadFishFacilities:({room})=>({room,ledger}), // 同步；fresh farm.fishery
  onFishFacilityAction:({item})=>openExistingUnifiedTankPanel(item)
});
controller.renderFishFacilities({room,ledger}); // 保存转移后刷新游动鱼层
```

scene靠近后发 `interior-fish-facility-interact` `{item}`，create中唯一handler调用onFishFacilityAction，main不能再重复订阅而开两次面板。离开目标发 `interior-fish-facility-dismiss`，main可据此取消panel lifecycle。画面投影通过真实ledger.tanks按homeId+furnitureId匹配；新空缸只创建内存empty projection，不注册/写入新鱼记录。

`getFishTankOccupiedFurnitureIds()`只给装修预览建议，真正回收由root store在共享锁内从fresh farm读鱼和checkFarmFishFacilityRemoval后确认，不能信页面数组授权删除。

## 唯一必要合成链

PASS：旧layout保持schema1且无fish_tank key → 升级schema4库存0 → 用合成已制作库存1摆缸 → peer鱼核心入鱼（鱼篓-1）→ 移动/旋转后家具id与鱼槽不变 → 有鱼回收拒绝 → 取鱼（鱼篓+1）→ 空缸回收家具库存+1。这条只用合成对象，未操作真实鱼或健康数据。

正式制作收费/统一farm schema10及main面板由root/fruit agent独立实现；本批没有声称其合成链已代替浏览器点按验收。未扩大测试矩阵，未提交。旋转展示沿既有室内家具镜像/占地规则，未假称已有每方向独立绘制缸素材。鱼缸底饰/繁殖/疾病等未由本批新增或臆造。

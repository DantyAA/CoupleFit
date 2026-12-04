# 已有内容完整整合清单

2026-12-04 目标切换基线快照。实时状态以 `local-source-inventory.json` 为准；以下条目不表示已完成。暂停新增解析，按依赖逐批正式接入。

当前需核查或补齐：296 个已有处理记录的来源条目；另有 4 个未提交适配模块需核查。

## 未提交工作

- `game/ported/menus/social-page.mjs` 与 `SOCIAL_PAGE_BATCH_01.md`：核查完整性、实际社交状态与入口。
- `game/ported/menus/profile-menu.mjs`：WIP，先核查完成度，不能直接作为完整人物档案。
- `game/ported/menus/bundle.mjs`、`bundle-ingredient-description.mjs`：WIP，核查物品扣除、完成状态和奖励原子性。

## 台账范围

| 来源 | 基线状态 | 已有目标模块 |
|---|---|---|
| Stardew Valley/Ionic.Zlib/Tree.cs | partially-integrated | game/ported/terrain/tree.mjs<br>game/tree-growth-host.mjs<br>game/building-store.mjs<br>game/main.js |
| Stardew Valley/StardewValley/AnimalHouse.cs | partial-runtime-connected | game/ported/animals/animal-breeding.mjs<br>game/animal-breeding-host.mjs<br>game/farm-calendar-store.mjs |
| Stardew Valley/StardewValley/Buff.cs | partial-runtime-connected | game/ported/buffs/buff.mjs<br>game/food-buff-host.mjs<br>game/farm-calendar-store.mjs<br>game/inventory-view.mjs<br>game/main.js |
| Stardew Valley/StardewValley/Chunk.cs | adapter-not-integrated | game/ported/world/chunk.mjs |
| Stardew Valley/StardewValley/CosmeticDebris.cs | adapter-not-integrated | game/ported/world/weather-debris.mjs |
| Stardew Valley/StardewValley/CraftingRecipe.cs | partial-runtime-connected | game/ported/crafting/crafting-recipe.mjs<br>game/crafting-recipe-host.mjs<br>game/machine-runtime.mjs<br>game/cooperative-kitchen.mjs |
| Stardew Valley/StardewValley/Crop.cs | partially-integrated | game/ported/farming/crop-growth.mjs<br>game/crop-presentation.mjs<br>game/ported/farming/crop-harvest.mjs<br>game/ported/farming/crop-lifecycle.mjs |
| Stardew Valley/StardewValley/Debris.cs | adapter-not-integrated | game/ported/world/debris.mjs |
| Stardew Valley/StardewValley/FarmAnimal.cs | partially-integrated | game/ported/animals/farm-animal.mjs<br>game/farm-animal-lifecycle-host.mjs<br>game/animal-care.mjs<br>game/farm-calendar-store.mjs<br>game/grass-host.mjs |
| Stardew Valley/StardewValley/Fence.cs | partially-integrated | game/ported/terrain/fence.mjs<br>game/fence-host.mjs<br>game/fence-scene.mjs<br>game/building-store.mjs<br>game/main.js |
| Stardew Valley/StardewValley/HUDMessage.cs | partial-runtime-connected | game/ported/world/hud-message.mjs<br>game/source-notice-host.mjs<br>game/main.js |
| Stardew Valley/StardewValley/HouseRenovation.cs | adapter-not-integrated | game/home-renovation-data-host.mjs |
| Stardew Valley/StardewValley/IKeyboardSubscriber.cs | adapter-not-integrated | game/ported/input/keyboard-subscriber.mjs |
| Stardew Valley/StardewValley/ISittable.cs | adapter-not-integrated | game/ported/furniture/furniture.mjs |
| Stardew Valley/StardewValley/InputButton.cs | adapter-not-integrated | game/ported/input/input-button.mjs |
| Stardew Valley/StardewValley/Item.cs | partial-runtime-connected | game/ported/items/item-query-resolver.mjs<br>game/tree-growth-host.mjs<br>game/fruit-tree-host.mjs<br>game/ported/items/item.mjs<br>game/item-instance-bank.mjs<br>game/machine-runtime.mjs<br>game/life-workshop.mjs<br>game/farm-calendar-store.mjs<br>game/inventory-view.mjs |
| Stardew Valley/StardewValley/ItemContextTagManager.cs | partial-runtime-connected | game/ported/items/item-context-tag-manager.mjs<br>game/project-item-context-tags.mjs<br>game/machine-runtime.mjs |
| Stardew Valley/StardewValley/ItemRegistry.cs | partial-runtime-connected | game/ported/items/item-registry.mjs<br>game/project-item-registry.mjs<br>game/machine-runtime.mjs |
| Stardew Valley/StardewValley/KeyboardDispatcher.cs | adapter-not-integrated | game/ported/input/keyboard-dispatcher.mjs |
| Stardew Valley/StardewValley/LightSource.cs | partial-runtime-connected | game/ported/world/light-source.mjs<br>game/source-weather-scene.mjs<br>game/weather.mjs<br>game/main.js |
| Stardew Valley/StardewValley/MachineDataUtility.cs | partially-integrated | game/machine-runtime.mjs |
| Stardew Valley/StardewValley/MultipleMutexRequest.cs | adapter-not-integrated | game/ported/network/multiple-mutex-request.mjs |
| Stardew Valley/StardewValley/Object.cs | partially-integrated | game/machine-runtime.mjs |
| Stardew Valley/StardewValley/Options.cs | adapter-not-integrated | game/ported/options/source-options.mjs |
| Stardew Valley/StardewValley/Tool.cs | partial-runtime-connected | game/ported/tools/tool.mjs<br>game/ported/tools/charged-soil-tool.mjs<br>game/source-tool-host.mjs |
| Stardew Valley/StardewValley/Torch.cs | adapter-not-integrated | game/ported/world/torch.mjs |
| Stardew Valley/StardewValley/Utility.cs | partially-integrated | game/ported/data/wild-trees/quantity-modifier.mjs<br>game/tree-growth-host.mjs<br>game/fruit-tree-host.mjs<br>game/ported/items/furniture-sort.mjs |
| Stardew Valley/StardewValley/WeatherDebris.cs | partial-runtime-connected | game/ported/world/weather-debris.mjs<br>game/source-weather-scene.mjs<br>game/weather.mjs<br>game/main.js |
| Stardew Valley/StardewValley/WorldDate.cs | partially-integrated | game/ported/world-date.mjs<br>game/calendar.mjs<br>game/farm-calendar-store.mjs<br>game/weather.mjs<br>game/garden-rules.mjs<br>game/building-store.mjs |
| Stardew Valley/StardewValley.BellsAndWhistles/MoneyDial.cs | adapter-not-integrated | game/ported/menus/money-dial.mjs |
| Stardew Valley/StardewValley.Buffs/BuffAttributeDisplay.cs | adapter-not-integrated | game/ported/buffs/buffs-display.mjs |
| Stardew Valley/StardewValley.Buffs/BuffEffects.cs | partial-runtime-connected | game/ported/data/buffs/buff-effects.mjs<br>game/food-buff-host.mjs<br>game/farm-calendar-store.mjs<br>game/main.js |
| Stardew Valley/StardewValley.Buffs/BuffManager.cs | partial-runtime-connected | game/ported/buffs/buff-manager.mjs<br>game/food-buff-host.mjs<br>game/farm-calendar-store.mjs<br>game/inventory-view.mjs<br>game/main.js |
| Stardew Valley/StardewValley.Buildings/FishPond.cs | partial-runtime-connected | game/ported/fishing/pond-rules.mjs<br>game/ported/fishing/pond-view.mjs<br>game/ported/fishing/pond-preview.mjs<br>game/fish-facility-host.mjs<br>game/farm-calendar-store.mjs<br>game/fish-facility-scene.mjs<br>game/interior-fish-tanks.mjs |
| Stardew Valley/StardewValley.Buildings/JumpingFish.cs | partial-runtime-connected | game/ported/fishing/pond-fish-motion.mjs<br>game/ported/fishing/fish-pond-scene-layer.mjs |
| Stardew Valley/StardewValley.Buildings/PondFishSilhouette.cs | partial-runtime-connected | game/ported/fishing/pond-fish-motion.mjs<br>game/ported/fishing/fish-pond-scene-layer.mjs |
| Stardew Valley/StardewValley.Events/QuestionEvent.cs | partial-runtime-connected | game/ported/animals/animal-breeding.mjs<br>game/animal-breeding-host.mjs |
| Stardew Valley/StardewValley.Internal/ItemQueryContext.cs | adapter-not-integrated | game/ported/items/item-query-models.mjs<br>game/ported/items/domain-query-resolvers.mjs |
| Stardew Valley/StardewValley.Internal/ItemQueryResolver.cs | partially-integrated | game/ported/items/item-query-resolver.mjs<br>game/tree-growth-host.mjs<br>game/fruit-tree-host.mjs<br>game/ported/items/item-query-string.mjs<br>game/ported/items/catalog-query-resolvers.mjs<br>game/ported/items/domain-query-resolvers.mjs<br>game/ported/items/item-query-models.mjs |
| Stardew Valley/StardewValley.Internal/ItemQueryResult.cs | adapter-not-integrated | game/ported/items/item-query-models.mjs<br>game/ported/items/domain-query-resolvers.mjs |
| Stardew Valley/StardewValley.Internal/ShopBuilder.cs | partial-runtime-connected | game/ported/shops/shop-builder.mjs<br>game/shop-data-host.mjs<br>game/economy-rules.mjs |
| Stardew Valley/StardewValley.Inventories/IInventory.cs | partial-runtime-connected | game/ported/inventory/inventory.mjs<br>game/item-instance-bank.mjs<br>game/machine-runtime.mjs<br>game/life-workshop.mjs<br>game/farm-calendar-store.mjs<br>game/inventory-view.mjs |
| Stardew Valley/StardewValley.Inventories/Inventory.cs | partial-runtime-connected | game/ported/inventory/inventory.mjs<br>game/item-instance-bank.mjs<br>game/machine-runtime.mjs<br>game/life-workshop.mjs<br>game/farm-calendar-store.mjs<br>game/inventory-view.mjs |
| Stardew Valley/StardewValley.Inventories/InventoryIndex.cs | partial-runtime-connected | game/ported/inventory/inventory-index.mjs<br>game/ported/inventory/inventory.mjs<br>game/item-instance-bank.mjs |
| Stardew Valley/StardewValley.ItemTypeDefinitions/BaseItemDataDefinition.cs | partial-runtime-connected | game/ported/items/item-data-definition.mjs<br>game/project-item-registry.mjs |
| Stardew Valley/StardewValley.ItemTypeDefinitions/BigCraftableDataDefinition.cs | partial-runtime-connected | game/ported/data/big-craftables/big-craftable-data.mjs<br>game/big-craftable-data-host.mjs<br>game/life-workshop.mjs<br>game/machine-runtime.mjs |
| Stardew Valley/StardewValley.ItemTypeDefinitions/BootsDataDefinition.cs | adapter-not-integrated | game/ported/items/boots-data-definition.mjs |
| Stardew Valley/StardewValley.ItemTypeDefinitions/FlooringDataDefinition.cs | partial-runtime-connected | game/ported/items/flooring-data-definition.mjs<br>game/project-room-finish-item-provider.mjs<br>game/interior-controls.mjs |
| Stardew Valley/StardewValley.ItemTypeDefinitions/FurnitureDataDefinition.cs | partial-runtime-connected | game/ported/items/furniture-data-definition.mjs<br>game/project-furniture-item-provider.mjs<br>game/building-store.mjs<br>game/interior-controls.mjs |
| Stardew Valley/StardewValley.ItemTypeDefinitions/HatDataDefinition.cs | adapter-not-integrated | game/ported/items/hat-data-definition.mjs |
| Stardew Valley/StardewValley.ItemTypeDefinitions/IHaveItemTypeId.cs | partial-runtime-connected | game/ported/items/parsed-item-data.mjs |
| Stardew Valley/StardewValley.ItemTypeDefinitions/IItemDataDefinition.cs | partial-runtime-connected | game/ported/items/item-data-definition.mjs<br>game/project-item-registry.mjs |
| Stardew Valley/StardewValley.ItemTypeDefinitions/ItemMetadata.cs | partial-runtime-connected | game/ported/items/item-registry.mjs<br>game/project-item-registry.mjs |
| Stardew Valley/StardewValley.ItemTypeDefinitions/ObjectDataDefinition.cs | partial-runtime-connected | game/ported/items/flavored-roe.mjs<br>game/ported/items/flavored-items.mjs<br>game/machine-runtime.mjs |
| Stardew Valley/StardewValley.ItemTypeDefinitions/PantsDataDefinition.cs | adapter-not-integrated | game/ported/items/clothing-data-definition.mjs |
| Stardew Valley/StardewValley.ItemTypeDefinitions/ParsedItemData.cs | partial-runtime-connected | game/ported/items/parsed-item-data.mjs<br>game/project-item-registry.mjs |
| Stardew Valley/StardewValley.ItemTypeDefinitions/ShirtDataDefinition.cs | adapter-not-integrated | game/ported/items/clothing-data-definition.mjs |
| Stardew Valley/StardewValley.ItemTypeDefinitions/ToolDataDefinition.cs | partial-runtime-connected | game/ported/items/tool-data-definition.mjs<br>game/project-tool-item-provider.mjs<br>game/main.js<br>game/inventory-view.mjs |
| Stardew Valley/StardewValley.ItemTypeDefinitions/TrinketDataDefinition.cs | adapter-not-integrated | game/ported/items/trinket-data-definition.mjs |
| Stardew Valley/StardewValley.ItemTypeDefinitions/WallpaperDataDefinition.cs | partial-runtime-connected | game/ported/items/wallpaper-data-definition.mjs<br>game/project-room-finish-item-provider.mjs<br>game/interior-controls.mjs |
| Stardew Valley/StardewValley.ItemTypeDefinitions/WeaponDataDefinition.cs | partial-runtime-connected | game/ported/items/weapon-data-definition.mjs<br>game/weapon-data-host.mjs |
| Stardew Valley/StardewValley.Menus/AdvancedGameOptions.cs | adapter-not-integrated | game/ported/menus/advanced-game-options.mjs |
| Stardew Valley/StardewValley.Menus/BobberBar.cs | partially-adapted-gameplay | game/ported/fishing/reel-session.mjs<br>game/fishing-view.mjs<br>game/public-pond-cast-host.mjs<br>game/ported/fishing/fish-fight-profile.mjs |
| Stardew Valley/StardewValley.Menus/BuffsDisplay.cs | adapter-not-integrated | game/ported/buffs/buffs-display.mjs |
| Stardew Valley/StardewValley.Menus/ClickableAnimatedComponent.cs | adapter-not-integrated | game/ported/inventory/clickable-components.mjs |
| Stardew Valley/StardewValley.Menus/ClickableComponent.cs | partial-runtime-connected | game/ported/inventory/clickable-components.mjs<br>game/ported/inventory/inventory-menu.mjs |
| Stardew Valley/StardewValley.Menus/ClickableTextureComponent.cs | adapter-not-integrated | game/ported/inventory/clickable-components.mjs |
| Stardew Valley/StardewValley.Menus/CollectionsPage.cs | adapter-not-integrated | game/ported/menus/collections-page.mjs |
| Stardew Valley/StardewValley.Menus/ColorPicker.cs | adapter-not-integrated | game/ported/inventory/color-picker.mjs |
| Stardew Valley/StardewValley.Menus/CraftingPage.cs | partial-runtime-connected | game/ported/crafting/crafting-page.mjs<br>game/workbench-host.mjs<br>game/workbench-view.mjs<br>game/farm-calendar-store.mjs<br>game/main.js |
| Stardew Valley/StardewValley.Menus/DayTimeMoneyBox.cs | partial-runtime-connected | game/ported/menus/day-time-money-box.mjs<br>game/day-time-hud-host.mjs<br>game/main.js |
| Stardew Valley/StardewValley.Menus/DiscreteColorPicker.cs | adapter-not-integrated | game/ported/inventory/color-picker.mjs |
| Stardew Valley/StardewValley.Menus/ExitPage.cs | adapter-not-integrated | game/ported/menus/exit-page.mjs |
| Stardew Valley/StardewValley.Menus/GameMenu.cs | adapter-not-integrated | game/ported/menus/game-menu.mjs |
| Stardew Valley/StardewValley.Menus/IClickableMenu.cs | adapter-not-integrated | game/ported/menus/clickable-menu.mjs |
| Stardew Valley/StardewValley.Menus/InventoryMenu.cs | partial-runtime-connected | game/ported/inventory/inventory-menu.mjs<br>game/instance-slot-menu-host.mjs<br>game/farm-calendar-store.mjs<br>game/inventory-view.mjs<br>game/main.js |
| Stardew Valley/StardewValley.Menus/InventoryPage.cs | adapter-not-integrated | game/ported/menus/inventory-page.mjs |
| Stardew Valley/StardewValley.Menus/ItemExitBehavior.cs | adapter-not-integrated | game/ported/inventory/menu-with-inventory.mjs<br>game/ported/inventory/item-grab-menu.mjs |
| Stardew Valley/StardewValley.Menus/ItemGrabMenu.cs | partial-runtime-connected | game/ported/inventory/item-grab-menu.mjs<br>game/storage-chest-host.mjs<br>game/storage-chest-view.mjs<br>game/main.js<br>game/instance-slot-menu-host.mjs<br>game/farm-calendar-store.mjs<br>game/inventory-view.mjs |
| Stardew Valley/StardewValley.Menus/MapPage.cs | partial-runtime-connected | game/ported/world-map/map-page.mjs<br>game/farm-map-view.mjs<br>game/main.js<br>game/index.html |
| Stardew Valley/StardewValley.Menus/MenuWithInventory.cs | partial-runtime-connected | game/ported/inventory/menu-with-inventory.mjs<br>game/ported/inventory/item-grab-menu.mjs<br>game/storage-chest-view.mjs |
| Stardew Valley/StardewValley.Menus/OptionsButton.cs | partial-runtime-connected | game/ported/menus/options-button.mjs<br>game/options-controls-host.mjs<br>game/main.js |
| Stardew Valley/StardewValley.Menus/OptionsCheckbox.cs | partial-runtime-connected | game/ported/menus/options-checkbox.mjs<br>game/options-controls-host.mjs<br>game/main.js |
| Stardew Valley/StardewValley.Menus/OptionsDropDown.cs | adapter-not-integrated | game/ported/menus/options-drop-down.mjs |
| Stardew Valley/StardewValley.Menus/OptionsElement.cs | partial-runtime-connected | game/ported/menus/options-element.mjs<br>game/options-controls-host.mjs<br>game/main.js |
| Stardew Valley/StardewValley.Menus/OptionsInputListener.cs | adapter-not-integrated | game/ported/menus/options-input-listener.mjs |
| Stardew Valley/StardewValley.Menus/OptionsPage.cs | adapter-not-integrated | game/ported/menus/options-page.mjs |
| Stardew Valley/StardewValley.Menus/OptionsPlusMinus.cs | adapter-not-integrated | game/ported/menus/options-plus-minus.mjs |
| Stardew Valley/StardewValley.Menus/OptionsPlusMinusButton.cs | adapter-not-integrated | game/ported/menus/options-plus-minus-button.mjs |
| Stardew Valley/StardewValley.Menus/OptionsSlider.cs | adapter-not-integrated | game/ported/menus/options-slider.mjs |
| Stardew Valley/StardewValley.Menus/OptionsTextEntry.cs | adapter-not-integrated | game/ported/menus/options-text-entry.mjs |
| Stardew Valley/StardewValley.Menus/QuestContainerMenu.cs | partial-runtime-connected | game/ported/quests/quest-container-menu.mjs<br>game/quest-delivery-basket-host.mjs<br>game/quest-delivery-basket-view.mjs<br>game/farm-calendar-store.mjs |
| Stardew Valley/StardewValley.Menus/QuestLog.cs | partial-runtime-connected | game/ported/quests/quest-log-menu.mjs<br>game/quest-journal-navigation.mjs<br>game/quest-journal-host.mjs<br>game/quest-journal-view.mjs |
| Stardew Valley/StardewValley.Menus/SaveGameMenu.cs | adapter-not-integrated | game/ported/menus/save-game-menu.mjs |
| Stardew Valley/StardewValley.Menus/ShippingMenu.cs | adapter-not-integrated | game/ported/menus/shipping-menu.mjs |
| Stardew Valley/StardewValley.Menus/SkillsPage.cs | adapter-not-integrated | game/ported/menus/skills-page.mjs |
| Stardew Valley/StardewValley.Menus/SliderBar.cs | adapter-not-integrated | game/ported/inventory/color-picker.mjs |
| Stardew Valley/StardewValley.Menus/SpecialCurrencyDisplay.cs | adapter-not-integrated | game/ported/menus/special-currency-display.mjs |
| Stardew Valley/StardewValley.Menus/SpecialOrdersBoard.cs | adapter-not-integrated | game/ported/quests/special-orders-board.mjs |
| Stardew Valley/StardewValley.Menus/TextBox.cs | adapter-not-integrated | game/ported/menus/text-box.mjs |
| Stardew Valley/StardewValley.Menus/TextBoxEvent.cs | adapter-not-integrated | game/ported/input/keyboard-subscriber.mjs |
| Stardew Valley/StardewValley.Network/LocationWeather.cs | partial-runtime-connected | game/ported/world/location-weather.mjs<br>game/source-weather-scene.mjs<br>game/weather.mjs<br>game/main.js |
| Stardew Valley/StardewValley.Network/NetMutex.cs | adapter-not-integrated | game/ported/network/net-mutex.mjs |
| Stardew Valley/StardewValley.Objects/BedFurniture.cs | partial-runtime-connected | game/ported/objects/bed-furniture.mjs<br>game/bed-access-host.mjs<br>game/interior-layout.mjs<br>game/interior-controls.mjs |
| Stardew Valley/StardewValley.Objects/Boots.cs | adapter-not-integrated | game/ported/objects/boots.mjs |
| Stardew Valley/StardewValley.Objects/BreakableContainer.cs | adapter-not-integrated | game/ported/objects/breakable-container.mjs |
| Stardew Valley/StardewValley.Objects/Cask.cs | adapter-not-integrated | game/ported/objects/cask.mjs |
| Stardew Valley/StardewValley.Objects/Chest.cs | partial-runtime-connected | game/ported/objects/chest.mjs<br>game/storage-chest-host.mjs<br>game/storage-chest-world.mjs<br>game/storage-chest-scene.mjs<br>game/storage-chest-view.mjs<br>game/farm-calendar-store.mjs<br>game/main.js |
| Stardew Valley/StardewValley.Objects/Clothing.cs | adapter-not-integrated | game/ported/objects/clothing.mjs |
| Stardew Valley/StardewValley.Objects/ColoredObject.cs | partial-runtime-connected | game/ported/objects/colored-object.mjs<br>game/ported/items/flavored-items.mjs |
| Stardew Valley/StardewValley.Objects/CombinedRing.cs | adapter-not-integrated | game/ported/objects/combined-ring.mjs |
| Stardew Valley/StardewValley.Objects/CrabPot.cs | partial-runtime-connected | game/ported/objects/crab-pot.mjs<br>game/crab-pot-host.mjs<br>game/crab-pot-view.mjs<br>game/crab-pot-scene.mjs<br>game/farm-calendar-store.mjs<br>game/main.js |
| Stardew Valley/StardewValley.Objects/DefaultPhoneHandler.cs | adapter-not-integrated | game/ported/objects/default-phone-handler.mjs |
| Stardew Valley/StardewValley.Objects/FishTankFurniture.cs | partially-integrated | game/ported/fishing/fish-tank-rules.mjs<br>game/ported/fishing/tank-view.mjs<br>game/fish-facility-host.mjs<br>game/farm-calendar-store.mjs<br>game/fish-facility-scene.mjs<br>game/interior-fish-tanks.mjs |
| Stardew Valley/StardewValley.Objects/Furniture.cs | partial-runtime-connected | game/ported/furniture/furniture.mjs<br>game/furniture-source-host.mjs<br>game/interior-layout.mjs |
| Stardew Valley/StardewValley.Objects/Hat.cs | adapter-not-integrated | game/ported/objects/hat.mjs |
| Stardew Valley/StardewValley.Objects/IPhoneHandler.cs | adapter-not-integrated | game/ported/objects/phone-handler.mjs |
| Stardew Valley/StardewValley.Objects/IndoorPot.cs | partially-integrated | game/ported/objects/indoor-pot.mjs<br>game/indoor-pot-host.mjs<br>game/indoor-pot-controls.mjs<br>game/farm-calendar-store.mjs<br>game/interior-scene.mjs<br>game/main.js |
| Stardew Valley/StardewValley.Objects/Mannequin.cs | adapter-not-integrated | game/ported/objects/mannequin.mjs |
| Stardew Valley/StardewValley.Objects/MiniJukebox.cs | adapter-not-integrated | game/ported/objects/mini-jukebox.mjs |
| Stardew Valley/StardewValley.Objects/Phone.cs | adapter-not-integrated | game/ported/objects/phone.mjs |
| Stardew Valley/StardewValley.Objects/RandomizedPlantFurniture.cs | adapter-not-integrated | game/ported/objects/randomized-plant-furniture.mjs |
| Stardew Valley/StardewValley.Objects/Ring.cs | adapter-not-integrated | game/ported/objects/ring.mjs |
| Stardew Valley/StardewValley.Objects/Sign.cs | partial-runtime-connected | game/ported/objects/sign.mjs<br>game/world-sign-host.mjs<br>game/world-sign-scene.mjs<br>game/world-sign-view.mjs<br>game/farm-calendar-store.mjs |
| Stardew Valley/StardewValley.Objects/SpecialItem.cs | adapter-not-integrated | game/ported/objects/special-item.mjs |
| Stardew Valley/StardewValley.Objects/StorageFurniture.cs | adapter-not-integrated | game/ported/objects/storage-furniture.mjs |
| Stardew Valley/StardewValley.Objects/TV.cs | partial-runtime-connected | game/ported/objects/tv.mjs<br>game/tv-forecast-host.mjs<br>game/main.js |
| Stardew Valley/StardewValley.Objects/TankFish.cs | partial-runtime-connected | game/ported/objects/tank-fish.mjs<br>game/tank-fish-motion-host.mjs<br>game/ported/fishing/fish-tank-scene-layer.mjs |
| Stardew Valley/StardewValley.Objects/Wallpaper.cs | partial-runtime-connected | game/ported/objects/wallpaper.mjs<br>game/interior-finish-source.mjs<br>game/interior-layout.mjs<br>game/project-room-finish-item-provider.mjs |
| Stardew Valley/StardewValley.Objects/WoodChipper.cs | adapter-not-integrated | game/ported/objects/wood-chipper.mjs |
| Stardew Valley/StardewValley.Objects/Workbench.cs | partial-runtime-connected | game/ported/objects/workbench.mjs<br>game/workbench-host.mjs<br>game/workbench-catalog.mjs<br>game/workbench-view.mjs<br>game/building-store.mjs<br>game/furniture-collision.mjs<br>game/farm-calendar-store.mjs<br>game/main.js |
| Stardew Valley/StardewValley.Projectiles/BasicProjectile.cs | adapter-not-integrated | game/ported/projectiles/basic-projectile.mjs |
| Stardew Valley/StardewValley.Projectiles/Projectile.cs | adapter-not-integrated | game/ported/projectiles/projectile.mjs |
| Stardew Valley/StardewValley.Quests/CraftingQuest.cs | partial-runtime-connected | game/ported/quests/activity-quests.mjs<br>game/quest-journal-host.mjs<br>game/farm-calendar-store.mjs<br>game/quest-journal-view.mjs<br>game/main.js |
| Stardew Valley/StardewValley.Quests/DescriptionElement.cs | adapter-not-integrated | game/ported/quests/description-element.mjs |
| Stardew Valley/StardewValley.Quests/FishingQuest.cs | partial-runtime-connected | game/ported/quests/fishing-quest.mjs<br>game/quest-journal-host.mjs<br>game/farm-calendar-store.mjs<br>game/quest-journal-view.mjs |
| Stardew Valley/StardewValley.Quests/GoSomewhereQuest.cs | adapter-not-integrated | game/ported/quests/activity-quests.mjs |
| Stardew Valley/StardewValley.Quests/IQuest.cs | partial-runtime-connected | game/ported/quests/quest.mjs<br>game/quest-journal-host.mjs<br>game/farm-calendar-store.mjs<br>game/quest-journal-view.mjs<br>game/main.js |
| Stardew Valley/StardewValley.Quests/ItemDeliveryQuest.cs | partial-runtime-connected | game/ported/quests/item-delivery-quest.mjs<br>game/quest-journal-host.mjs<br>game/farm-calendar-store.mjs<br>game/quest-journal-view.mjs |
| Stardew Valley/StardewValley.Quests/ItemHarvestQuest.cs | partial-runtime-connected | game/ported/quests/activity-quests.mjs<br>game/quest-journal-host.mjs<br>game/farm-calendar-store.mjs<br>game/quest-journal-view.mjs<br>game/main.js |
| Stardew Valley/StardewValley.Quests/LostItemQuest.cs | adapter-not-integrated | game/ported/quests/lost-item-quest.mjs |
| Stardew Valley/StardewValley.Quests/NetDescriptionElementList.cs | adapter-not-integrated | game/ported/quests/description-element.mjs |
| Stardew Valley/StardewValley.Quests/NetDescriptionElementRef.cs | adapter-not-integrated | game/ported/quests/description-element.mjs |
| Stardew Valley/StardewValley.Quests/Quest.cs | partial-runtime-connected | game/ported/quests/quest.mjs<br>game/quest-journal-host.mjs<br>game/farm-calendar-store.mjs<br>game/quest-journal-view.mjs<br>game/main.js |
| Stardew Valley/StardewValley.Quests/ResourceCollectionQuest.cs | partial-runtime-connected | game/ported/quests/resource-collection-quest.mjs<br>game/quest-journal-host.mjs<br>game/farm-calendar-store.mjs<br>game/quest-journal-view.mjs |
| Stardew Valley/StardewValley.Quests/SecretLostItemQuest.cs | adapter-not-integrated | game/ported/quests/secret-lost-item-quest.mjs |
| Stardew Valley/StardewValley.Quests/SlayMonsterQuest.cs | adapter-not-integrated | game/ported/quests/slay-monster-quest.mjs |
| Stardew Valley/StardewValley.Quests/SocializeQuest.cs | adapter-not-integrated | game/ported/quests/activity-quests.mjs |
| Stardew Valley/StardewValley.SpecialOrders/SpecialOrder.cs | partial-runtime-connected | game/ported/quests/special-order.mjs<br>game/special-order-host.mjs<br>game/farm-calendar-store.mjs<br>game/special-order-view.mjs |
| Stardew Valley/StardewValley.SpecialOrders/SpecialOrderStatus.cs | partial-runtime-connected | game/ported/quests/special-order.mjs<br>game/special-order-host.mjs<br>game/farm-calendar-store.mjs<br>game/special-order-view.mjs |
| Stardew Valley/StardewValley.SpecialOrders.Objectives/CollectObjective.cs | partial-runtime-connected | game/ported/quests/order-objectives.mjs<br>game/special-order-host.mjs<br>game/farm-calendar-store.mjs<br>game/special-order-view.mjs |
| Stardew Valley/StardewValley.SpecialOrders.Objectives/DeliverObjective.cs | adapter-not-integrated | game/ported/quests/order-transfer-objectives.mjs |
| Stardew Valley/StardewValley.SpecialOrders.Objectives/DonateObjective.cs | partial-runtime-connected | game/ported/quests/order-transfer-objectives.mjs<br>game/quest-delivery-basket-host.mjs<br>game/farm-calendar-store.mjs<br>game/quest-delivery-basket-view.mjs |
| Stardew Valley/StardewValley.SpecialOrders.Objectives/FishObjective.cs | partial-runtime-connected | game/ported/quests/order-objectives.mjs<br>game/special-order-host.mjs<br>game/farm-calendar-store.mjs<br>game/special-order-view.mjs |
| Stardew Valley/StardewValley.SpecialOrders.Objectives/GiftObjective.cs | adapter-not-integrated | game/ported/quests/order-transfer-objectives.mjs |
| Stardew Valley/StardewValley.SpecialOrders.Objectives/JKScoreObjective.cs | adapter-not-integrated | game/ported/quests/order-objectives.mjs |
| Stardew Valley/StardewValley.SpecialOrders.Objectives/OrderObjective.cs | partial-runtime-connected | game/ported/quests/order-objectives.mjs<br>game/special-order-host.mjs<br>game/farm-calendar-store.mjs<br>game/special-order-view.mjs |
| Stardew Valley/StardewValley.SpecialOrders.Objectives/ReachMineFloorObjective.cs | adapter-not-integrated | game/ported/quests/order-objectives.mjs |
| Stardew Valley/StardewValley.SpecialOrders.Objectives/ShipObjective.cs | adapter-not-integrated | game/ported/quests/order-objectives.mjs |
| Stardew Valley/StardewValley.SpecialOrders.Objectives/SlayObjective.cs | adapter-not-integrated | game/ported/quests/order-objectives.mjs |
| Stardew Valley/StardewValley.SpecialOrders.Rewards/FriendshipReward.cs | adapter-not-integrated | game/ported/quests/order-rewards.mjs |
| Stardew Valley/StardewValley.SpecialOrders.Rewards/GemsReward.cs | adapter-not-integrated | game/ported/quests/order-rewards.mjs |
| Stardew Valley/StardewValley.SpecialOrders.Rewards/MailReward.cs | adapter-not-integrated | game/ported/quests/order-rewards.mjs |
| Stardew Valley/StardewValley.SpecialOrders.Rewards/MoneyReward.cs | partial-runtime-connected | game/ported/quests/order-rewards.mjs<br>game/special-order-host.mjs<br>game/farm-calendar-store.mjs<br>game/special-order-view.mjs |
| Stardew Valley/StardewValley.SpecialOrders.Rewards/ObjectReward.cs | adapter-not-integrated | game/ported/quests/order-rewards.mjs |
| Stardew Valley/StardewValley.SpecialOrders.Rewards/OrderReward.cs | adapter-not-integrated | game/ported/quests/order-rewards.mjs |
| Stardew Valley/StardewValley.SpecialOrders.Rewards/ResetEventReward.cs | adapter-not-integrated | game/ported/quests/order-rewards.mjs |
| Stardew Valley/StardewValley.TerrainFeatures/Bush.cs | partially-integrated | game/ported/terrain/bush.mjs<br>game/bush-host.mjs<br>game/indoor-pot-host.mjs<br>game/indoor-pot-controls.mjs<br>game/farm-calendar-store.mjs<br>game/interior-scene.mjs<br>game/inventory-view.mjs |
| Stardew Valley/StardewValley.TerrainFeatures/CosmeticPlant.cs | adapter-not-integrated | game/ported/world/cosmetic-plant.mjs |
| Stardew Valley/StardewValley.TerrainFeatures/Flooring.cs | partial-runtime-connected | game/ported/data/floors-and-paths/floor-path-data.mjs<br>game/floor-path-data-host.mjs<br>game/player-path-renderer.mjs |
| Stardew Valley/StardewValley.TerrainFeatures/FruitTree.cs | partially-integrated | game/ported/terrain/fruit-tree.mjs<br>game/fruit-tree-host.mjs<br>game/building-store.mjs<br>game/main.js |
| Stardew Valley/StardewValley.TerrainFeatures/GiantCrop.cs | partially-integrated | game/ported/farming/giant-crop.mjs<br>game/giant-crop-host.mjs<br>game/giant-crop-scene.mjs<br>game/farm-calendar-store.mjs<br>game/main.js |
| Stardew Valley/StardewValley.TerrainFeatures/Grass.cs | partially-integrated | game/ported/terrain/grass.mjs<br>game/grass-host.mjs<br>game/grass-farm-bridge.mjs<br>game/grass-scene.mjs<br>game/farm-calendar-store.mjs<br>game/building-store.mjs<br>game/main.js |
| Stardew Valley/StardewValley.TerrainFeatures/HoeDirt.cs | partially-integrated | game/ported/farming/crop-growth.mjs<br>game/farm-calendar-store.mjs<br>game/unified-soil.mjs<br>game/ported/farming/soil-water.mjs |
| Stardew Valley/StardewValley.TerrainFeatures/ResourceClump.cs | partially-integrated | game/ported/terrain/resource-clump.mjs<br>game/resource-clump-host.mjs<br>game/resource-clump-scene.mjs<br>game/building-store.mjs<br>game/main.js |
| Stardew Valley/StardewValley.TerrainFeatures/Tree.cs | partially-integrated | game/ported/terrain/tree.mjs<br>game/tree-growth-host.mjs<br>game/building-store.mjs<br>game/main.js |
| Stardew Valley/StardewValley.Tools/Axe.cs | partial-runtime-connected | game/ported/tools/axe.mjs<br>game/source-tool-host.mjs<br>game/building-store.mjs |
| Stardew Valley/StardewValley.Tools/ErrorTool.cs | partial-runtime-connected | game/ported/tools/error-tool.mjs<br>game/item-instance-bank.mjs<br>game/project-tool-item-provider.mjs |
| Stardew Valley/StardewValley.Tools/FishingRod.cs | partially-integrated | game/ported/fishing/reel-session.mjs<br>game/fishing-attempt.mjs<br>game/main.js<br>game/fishing-view.mjs<br>game/public-pond-cast-host.mjs<br>game/ported/fishing/fish-fight-profile.mjs |
| Stardew Valley/StardewValley.Tools/GenericTool.cs | adapter-not-integrated | game/ported/tools/generic-tool.mjs |
| Stardew Valley/StardewValley.Tools/Hoe.cs | partial-runtime-connected | game/ported/tools/hoe.mjs<br>game/ported/tools/charged-soil-tool.mjs<br>game/source-soil-tool-host.mjs<br>game/source-soil-world.mjs<br>game/farm-calendar-store.mjs<br>game/main.js |
| Stardew Valley/StardewValley.Tools/Lantern.cs | adapter-not-integrated | game/ported/tools/lantern.mjs |
| Stardew Valley/StardewValley.Tools/MilkPail.cs | partially-integrated | game/ported/animals/animal-harvest-tools.mjs |
| Stardew Valley/StardewValley.Tools/Pan.cs | adapter-not-integrated | game/ported/tools/pan.mjs |
| Stardew Valley/StardewValley.Tools/Pickaxe.cs | partial-runtime-connected | game/ported/tools/pickaxe.mjs<br>game/source-tool-host.mjs<br>game/building-store.mjs |
| Stardew Valley/StardewValley.Tools/Raft.cs | adapter-not-integrated | game/ported/tools/raft.mjs |
| Stardew Valley/StardewValley.Tools/Shears.cs | partially-integrated | game/ported/animals/animal-harvest-tools.mjs |
| Stardew Valley/StardewValley.Tools/Slingshot.cs | adapter-not-integrated | game/ported/tools/slingshot.mjs |
| Stardew Valley/StardewValley.Tools/Wand.cs | adapter-not-integrated | game/ported/tools/wand.mjs |
| Stardew Valley/StardewValley.Tools/WateringCan.cs | partial-runtime-connected | game/ported/tools/watering-can.mjs<br>game/ported/tools/charged-soil-tool.mjs<br>game/source-soil-tool-host.mjs<br>game/source-soil-world.mjs<br>game/farm-calendar-store.mjs<br>game/main.js |
| Stardew Valley/StardewValley.WorldMaps/MapArea.cs | partial-runtime-connected | game/ported/world-map/map-area.mjs<br>game/farm-map-runtime.mjs<br>game/farm-map-view.mjs<br>game/main.js |
| Stardew Valley/StardewValley.WorldMaps/MapAreaPosition.cs | partial-runtime-connected | game/ported/world-map/map-area-position.mjs<br>game/farm-map-runtime.mjs<br>game/farm-map-view.mjs<br>game/main.js |
| Stardew Valley/StardewValley.WorldMaps/MapAreaTexture.cs | partial-runtime-connected | game/ported/world-map/map-area-texture.mjs<br>game/farm-map-runtime.mjs<br>game/farm-map-view.mjs<br>game/main.js |
| Stardew Valley/StardewValley.WorldMaps/MapAreaTooltip.cs | partial-runtime-connected | game/ported/world-map/map-area-tooltip.mjs<br>game/farm-map-runtime.mjs<br>game/farm-map-view.mjs<br>game/main.js |
| Stardew Valley/StardewValley.WorldMaps/MapRegion.cs | partial-runtime-connected | game/ported/world-map/map-region.mjs<br>game/farm-map-runtime.mjs<br>game/farm-map-view.mjs<br>game/main.js |
| Stardew Valley/StardewValley.WorldMaps/WorldMapManager.cs | partial-runtime-connected | game/ported/world-map/world-map-manager.mjs<br>game/farm-map-runtime.mjs<br>game/farm-map-view.mjs<br>game/main.js |
| StardewValley.GameData/StardewValley.GameData/AudioCueData.cs | data-runtime-connected | game/ported/data/audio/audio-cue-data.mjs<br>game/audio-cue-data-host.mjs<br>game/pet-sound.mjs |
| StardewValley.GameData/StardewValley.GameData/GenericSpawnItemData.cs | data-runtime-connected | game/ported/data/wild-trees/generic-spawn-item-data.mjs<br>game/tree-growth-host.mjs<br>game/fruit-tree-host.mjs |
| StardewValley.GameData/StardewValley.GameData/GenericSpawnItemDataWithCondition.cs | data-runtime-connected | game/ported/data/wild-trees/generic-spawn-item-data.mjs<br>game/tree-growth-host.mjs<br>game/fruit-tree-host.mjs |
| StardewValley.GameData/StardewValley.GameData/ISpawnItemData.cs | data-runtime-connected | game/ported/data/wild-trees/generic-spawn-item-data.mjs<br>game/tree-growth-host.mjs<br>game/fruit-tree-host.mjs |
| StardewValley.GameData/StardewValley.GameData/IncomingPhoneCallData.cs | data-adapted | game/ported/objects/default-phone-handler.mjs |
| StardewValley.GameData/StardewValley.GameData/MannequinData.cs | data-adapted | game/ported/objects/mannequin.mjs |
| StardewValley.GameData/StardewValley.GameData/MonsterSlayerQuestData.cs | adapter-not-integrated | game/ported/quests/special-order-data.mjs |
| StardewValley.GameData/StardewValley.GameData/PlantableResult.cs | data-adapted | game/ported/farming/crop-data.mjs |
| StardewValley.GameData/StardewValley.GameData/PlantableRule.cs | adapter-not-integrated | game/ported/farming/crop-data.mjs |
| StardewValley.GameData/StardewValley.GameData/PlantableRuleContext.cs | data-adapted | game/ported/farming/crop-data.mjs |
| StardewValley.GameData/StardewValley.GameData/QuantityModifier.cs | data-runtime-connected | game/ported/data/wild-trees/quantity-modifier.mjs<br>game/tree-growth-host.mjs<br>game/fruit-tree-host.mjs |
| StardewValley.GameData/StardewValley.GameData/StatIncrement.cs | data-runtime-connected | game/ported/data/farm-animals/stat-increment.mjs<br>game/farm-animal-data-host.mjs |
| StardewValley.GameData/StardewValley.GameData/TemporaryAnimatedSpriteDefinition.cs | data-adapted | game/ported/data/machines/schema-helpers.mjs |
| StardewValley.GameData/StardewValley.GameData.BigCraftables/BigCraftableData.cs | data-runtime-connected | game/ported/data/big-craftables/big-craftable-data.mjs<br>game/big-craftable-data-host.mjs<br>game/life-workshop.mjs<br>game/machine-runtime.mjs |
| StardewValley.GameData/StardewValley.GameData.Buffs/BuffAttributesData.cs | adapter-not-integrated | game/ported/data/objects/buff-attributes-data.mjs |
| StardewValley.GameData/StardewValley.GameData.Buffs/BuffData.cs | partial-runtime-connected | game/ported/data/buffs/buff-data.mjs<br>game/food-buff-host.mjs<br>game/farm-calendar-store.mjs<br>game/main.js |
| StardewValley.GameData/StardewValley.GameData.Buildings/BuildingActionTile.cs | adapter-not-integrated | game/ported/data/buildings/building-action-tile.mjs<br>game/building-data-host.mjs |
| StardewValley.GameData/StardewValley.GameData.Buildings/BuildingChest.cs | adapter-not-integrated | game/ported/data/buildings/building-chest.mjs<br>game/building-data-host.mjs |
| StardewValley.GameData/StardewValley.GameData.Buildings/BuildingChestType.cs | adapter-not-integrated | game/ported/data/buildings/building-chest-type.mjs<br>game/building-data-host.mjs |
| StardewValley.GameData/StardewValley.GameData.Buildings/BuildingData.cs | data-runtime-connected | game/ported/data/buildings/building-data.mjs<br>game/building-data-host.mjs<br>game/building-store.mjs |
| StardewValley.GameData/StardewValley.GameData.Buildings/BuildingDrawLayer.cs | adapter-not-integrated | game/ported/data/buildings/building-draw-layer.mjs<br>game/building-data-host.mjs |
| StardewValley.GameData/StardewValley.GameData.Buildings/BuildingItemConversion.cs | adapter-not-integrated | game/ported/data/buildings/building-item-conversion.mjs<br>game/building-data-host.mjs |
| StardewValley.GameData/StardewValley.GameData.Buildings/BuildingMaterial.cs | data-runtime-connected | game/ported/data/buildings/building-material.mjs<br>game/building-data-host.mjs<br>game/building-store.mjs |
| StardewValley.GameData/StardewValley.GameData.Buildings/BuildingPlacementTile.cs | adapter-not-integrated | game/ported/data/buildings/building-placement-tile.mjs<br>game/building-data-host.mjs |
| StardewValley.GameData/StardewValley.GameData.Buildings/BuildingSkin.cs | adapter-not-integrated | game/ported/data/buildings/building-skin.mjs<br>game/building-data-host.mjs |
| StardewValley.GameData/StardewValley.GameData.Buildings/BuildingTileProperty.cs | adapter-not-integrated | game/ported/data/buildings/building-tile-property.mjs<br>game/building-data-host.mjs |
| StardewValley.GameData/StardewValley.GameData.Buildings/IndoorItemAdd.cs | adapter-not-integrated | game/ported/data/buildings/indoor-item-add.mjs<br>game/building-data-host.mjs |
| StardewValley.GameData/StardewValley.GameData.Buildings/IndoorItemMove.cs | adapter-not-integrated | game/ported/data/buildings/indoor-item-move.mjs<br>game/building-data-host.mjs |
| StardewValley.GameData/StardewValley.GameData.Crops/CropData.cs | partially-integrated | game/ported/farming/crop-data.mjs<br>game/ported/farming/current-crop-adapter.mjs |
| StardewValley.GameData/StardewValley.GameData.Crops/HarvestMethod.cs | data-adapted | game/ported/farming/crop-data.mjs<br>game/ported/farming/crop-harvest.mjs |
| StardewValley.GameData/StardewValley.GameData.FarmAnimals/AlternatePurchaseAnimals.cs | data-runtime-connected | game/ported/data/farm-animals/alternate-purchase-animals.mjs<br>game/farm-animal-data-host.mjs |
| StardewValley.GameData/StardewValley.GameData.FarmAnimals/FarmAnimalData.cs | data-runtime-connected | game/ported/data/farm-animals/farm-animal-data.mjs<br>game/farm-animal-data-host.mjs |
| StardewValley.GameData/StardewValley.GameData.FarmAnimals/FarmAnimalGender.cs | data-runtime-connected | game/ported/data/farm-animals/farm-animal-gender.mjs<br>game/farm-animal-data-host.mjs |
| StardewValley.GameData/StardewValley.GameData.FarmAnimals/FarmAnimalHarvestType.cs | data-runtime-connected | game/ported/data/farm-animals/farm-animal-harvest-type.mjs<br>game/farm-animal-data-host.mjs |
| StardewValley.GameData/StardewValley.GameData.FarmAnimals/FarmAnimalProduce.cs | data-runtime-connected | game/ported/data/farm-animals/farm-animal-produce.mjs<br>game/farm-animal-data-host.mjs |
| StardewValley.GameData/StardewValley.GameData.FarmAnimals/FarmAnimalShadowData.cs | data-runtime-connected | game/ported/data/farm-animals/farm-animal-shadow-data.mjs<br>game/farm-animal-data-host.mjs |
| StardewValley.GameData/StardewValley.GameData.FarmAnimals/FarmAnimalSkin.cs | data-runtime-connected | game/ported/data/farm-animals/farm-animal-skin.mjs<br>game/farm-animal-data-host.mjs |
| StardewValley.GameData/StardewValley.GameData.Fences/FenceData.cs | data-runtime-connected | game/ported/data/fences/fence-data.mjs<br>game/ported/terrain/fence.mjs |
| StardewValley.GameData/StardewValley.GameData.FishPonds/FishPondData.cs | data-runtime-connected | game/ported/data/fish-ponds/fish-pond-data.mjs<br>game/fish-facility-host.mjs |
| StardewValley.GameData/StardewValley.GameData.FishPonds/FishPondReward.cs | data-runtime-connected | game/ported/data/fish-ponds/fish-pond-reward.mjs<br>game/fish-facility-host.mjs |
| StardewValley.GameData/StardewValley.GameData.FloorsAndPaths/FloorPathConnectType.cs | data-runtime-connected | game/ported/data/floors-and-paths/floor-path-connect-type.mjs<br>game/floor-path-data-host.mjs<br>game/player-path-renderer.mjs |
| StardewValley.GameData/StardewValley.GameData.FloorsAndPaths/FloorPathData.cs | data-runtime-connected | game/ported/data/floors-and-paths/floor-path-data.mjs<br>game/floor-path-data-host.mjs<br>game/player-path-renderer.mjs |
| StardewValley.GameData/StardewValley.GameData.FloorsAndPaths/FloorPathShadowType.cs | data-runtime-connected | game/ported/data/floors-and-paths/floor-path-shadow-type.mjs<br>game/floor-path-data-host.mjs<br>game/player-path-renderer.mjs |
| StardewValley.GameData/StardewValley.GameData.FruitTrees/FruitTreeData.cs | data-runtime-connected | game/ported/data/fruit-trees/fruit-tree-data.mjs<br>game/ported/terrain/fruit-tree.mjs |
| StardewValley.GameData/StardewValley.GameData.FruitTrees/FruitTreeFruitData.cs | data-runtime-connected | game/ported/data/fruit-trees/fruit-tree-fruit-data.mjs<br>game/ported/terrain/fruit-tree.mjs |
| StardewValley.GameData/StardewValley.GameData.GiantCrops/GiantCropData.cs | data-runtime-connected | game/ported/data/giant-crops/giant-crop-data.mjs<br>game/ported/farming/giant-crop.mjs |
| StardewValley.GameData/StardewValley.GameData.GiantCrops/GiantCropHarvestItemData.cs | data-runtime-connected | game/ported/data/giant-crops/giant-crop-harvest-item-data.mjs<br>game/ported/farming/giant-crop.mjs |
| StardewValley.GameData/StardewValley.GameData.HomeRenovations/HomeRenovation.cs | data-runtime-connected | game/ported/data/home-renovations/home-renovation.mjs<br>game/home-renovation-data-host.mjs<br>game/house-design.mjs |
| StardewValley.GameData/StardewValley.GameData.HomeRenovations/Rect.cs | data-runtime-connected | game/ported/data/home-renovations/rect.mjs<br>game/home-renovation-data-host.mjs<br>game/house-design.mjs |
| StardewValley.GameData/StardewValley.GameData.HomeRenovations/RectGroup.cs | data-runtime-connected | game/ported/data/home-renovations/rect-group.mjs<br>game/home-renovation-data-host.mjs<br>game/house-design.mjs |
| StardewValley.GameData/StardewValley.GameData.HomeRenovations/RenovationValue.cs | data-adapted | game/ported/data/home-renovations/renovation-value.mjs<br>game/home-renovation-data-host.mjs<br>game/house-design.mjs |
| StardewValley.GameData/StardewValley.GameData.LocationContexts/LocationContextData.cs | data-runtime-connected | game/ported/data/location-contexts/location-context-data.mjs<br>game/location-context-data-host.mjs<br>game/weather.mjs |
| StardewValley.GameData/StardewValley.GameData.LocationContexts/PassOutMailData.cs | data-adapted | game/ported/data/location-contexts/pass-out-mail-data.mjs<br>game/location-context-data-host.mjs<br>game/weather.mjs |
| StardewValley.GameData/StardewValley.GameData.LocationContexts/ReviveLocation.cs | data-adapted | game/ported/data/location-contexts/revive-location.mjs<br>game/location-context-data-host.mjs<br>game/weather.mjs |
| StardewValley.GameData/StardewValley.GameData.LocationContexts/WeatherCondition.cs | data-runtime-connected | game/ported/data/location-contexts/weather-condition.mjs<br>game/location-context-data-host.mjs<br>game/weather.mjs |
| StardewValley.GameData/StardewValley.GameData.Locations/LocationMusicData.cs | data-adapted | game/ported/data/locations/location-music-data.mjs<br>game/location-context-data-host.mjs<br>game/weather.mjs |
| StardewValley.GameData/StardewValley.GameData.Machines/MachineData.cs | data-runtime-connected | game/ported/data/machines/machine-data.mjs<br>game/machine-runtime.mjs |
| StardewValley.GameData/StardewValley.GameData.Machines/MachineEffects.cs | data-runtime-connected | game/ported/data/machines/machine-effects.mjs<br>game/machine-runtime.mjs |
| StardewValley.GameData/StardewValley.GameData.Machines/MachineItemAdditionalConsumedItems.cs | data-runtime-connected | game/ported/data/machines/machine-item-additional-consumed-items.mjs<br>game/machine-runtime.mjs |
| StardewValley.GameData/StardewValley.GameData.Machines/MachineItemOutput.cs | data-runtime-connected | game/ported/data/machines/machine-item-output.mjs<br>game/machine-runtime.mjs |
| StardewValley.GameData/StardewValley.GameData.Machines/MachineLight.cs | data-runtime-connected | game/ported/data/machines/machine-light.mjs<br>game/machine-runtime.mjs |
| StardewValley.GameData/StardewValley.GameData.Machines/MachineOutputRule.cs | data-runtime-connected | game/ported/data/machines/machine-output-rule.mjs<br>game/machine-runtime.mjs |
| StardewValley.GameData/StardewValley.GameData.Machines/MachineOutputTrigger.cs | data-runtime-connected | game/ported/data/machines/machine-output-trigger.mjs<br>game/machine-runtime.mjs |
| StardewValley.GameData/StardewValley.GameData.Machines/MachineOutputTriggerRule.cs | data-runtime-connected | game/ported/data/machines/machine-output-trigger-rule.mjs<br>game/machine-runtime.mjs |
| StardewValley.GameData/StardewValley.GameData.Machines/MachineSoundData.cs | data-runtime-connected | game/ported/data/machines/machine-sound-data.mjs<br>game/machine-runtime.mjs |
| StardewValley.GameData/StardewValley.GameData.Machines/MachineTimeBlockers.cs | data-runtime-connected | game/ported/data/machines/machine-time-blockers.mjs<br>game/machine-runtime.mjs |
| StardewValley.GameData/StardewValley.GameData.Objects/ObjectBuffData.cs | adapter-not-integrated | game/ported/data/objects/object-buff-data.mjs |
| StardewValley.GameData/StardewValley.GameData.Objects/ObjectData.cs | data-runtime-connected | game/ported/data/objects/object-data.mjs<br>game/object-data-host.mjs<br>game/machine-runtime.mjs |
| StardewValley.GameData/StardewValley.GameData.Objects/ObjectGeodeDropData.cs | adapter-not-integrated | game/ported/data/objects/object-geode-drop-data.mjs |
| StardewValley.GameData/StardewValley.GameData.Shops/LimitedStockMode.cs | data-runtime-connected | game/ported/data/shops/limited-stock-mode.mjs<br>game/shop-data-host.mjs<br>game/economy-rules.mjs |
| StardewValley.GameData/StardewValley.GameData.Shops/ShopData.cs | data-runtime-connected | game/ported/data/shops/shop-data.mjs<br>game/shop-data-host.mjs<br>game/economy-rules.mjs |
| StardewValley.GameData/StardewValley.GameData.Shops/ShopDialogueData.cs | data-adapted | game/ported/data/shops/shop-dialogue-data.mjs<br>game/shop-data-host.mjs<br>game/economy-rules.mjs |
| StardewValley.GameData/StardewValley.GameData.Shops/ShopItemData.cs | data-runtime-connected | game/ported/data/shops/shop-item-data.mjs<br>game/shop-data-host.mjs<br>game/economy-rules.mjs |
| StardewValley.GameData/StardewValley.GameData.Shops/ShopOwnerData.cs | data-adapted | game/ported/data/shops/shop-owner-data.mjs<br>game/shop-data-host.mjs<br>game/economy-rules.mjs |
| StardewValley.GameData/StardewValley.GameData.Shops/ShopOwnerType.cs | data-adapted | game/ported/data/shops/shop-owner-type.mjs<br>game/shop-data-host.mjs<br>game/economy-rules.mjs |
| StardewValley.GameData/StardewValley.GameData.Shops/ShopThemeData.cs | data-adapted | game/ported/data/shops/shop-theme-data.mjs<br>game/shop-data-host.mjs<br>game/economy-rules.mjs |
| StardewValley.GameData/StardewValley.GameData.Shops/StackSizeVisibility.cs | data-adapted | game/ported/data/shops/stack-size-visibility.mjs<br>game/shop-data-host.mjs<br>game/economy-rules.mjs |
| StardewValley.GameData/StardewValley.GameData.SpecialOrders/QuestDuration.cs | data-runtime-connected | game/ported/quests/special-order-data.mjs<br>game/special-order-host.mjs |
| StardewValley.GameData/StardewValley.GameData.SpecialOrders/RandomizedElement.cs | adapter-not-integrated | game/ported/quests/special-order-data.mjs |
| StardewValley.GameData/StardewValley.GameData.SpecialOrders/RandomizedElementItem.cs | adapter-not-integrated | game/ported/quests/special-order-data.mjs |
| StardewValley.GameData/StardewValley.GameData.SpecialOrders/SpecialOrderData.cs | data-runtime-connected | game/ported/quests/special-order-data.mjs<br>game/special-order-host.mjs |
| StardewValley.GameData/StardewValley.GameData.SpecialOrders/SpecialOrderObjectiveData.cs | data-runtime-connected | game/ported/quests/special-order-data.mjs<br>game/special-order-host.mjs |
| StardewValley.GameData/StardewValley.GameData.SpecialOrders/SpecialOrderRewardData.cs | data-runtime-connected | game/ported/quests/special-order-data.mjs<br>game/special-order-host.mjs |
| StardewValley.GameData/StardewValley.GameData.Tools/ToolData.cs | data-adapted | game/ported/data/tools/tool-data.mjs<br>game/tool-data-host.mjs |
| StardewValley.GameData/StardewValley.GameData.Tools/ToolUpgradeData.cs | data-adapted | game/ported/data/tools/tool-upgrade-data.mjs<br>game/tool-data-host.mjs |
| StardewValley.GameData/StardewValley.GameData.Weapons/WeaponData.cs | data-runtime-connected | game/ported/data/weapons/weapon-data.mjs<br>game/weapon-data-host.mjs<br>game/grass-farm-bridge.mjs |
| StardewValley.GameData/StardewValley.GameData.Weapons/WeaponProjectile.cs | data-adapted | game/ported/data/weapons/weapon-projectile.mjs<br>game/weapon-data-host.mjs<br>game/grass-farm-bridge.mjs |
| StardewValley.GameData/StardewValley.GameData.WildTrees/WildTreeChopItemData.cs | data-runtime-connected | game/ported/data/wild-trees/wild-tree-chop-item-data.mjs<br>game/ported/terrain/tree.mjs |
| StardewValley.GameData/StardewValley.GameData.WildTrees/WildTreeData.cs | data-runtime-connected | game/ported/data/wild-trees/wild-tree-data.mjs<br>game/ported/terrain/tree.mjs |
| StardewValley.GameData/StardewValley.GameData.WildTrees/WildTreeGrowthStage.cs | data-runtime-connected | game/ported/data/wild-trees/wild-tree-growth-stage.mjs<br>game/ported/terrain/tree.mjs |
| StardewValley.GameData/StardewValley.GameData.WildTrees/WildTreeItemData.cs | data-runtime-connected | game/ported/data/wild-trees/wild-tree-item-data.mjs<br>game/ported/terrain/tree.mjs |
| StardewValley.GameData/StardewValley.GameData.WildTrees/WildTreeSeedDropItemData.cs | data-runtime-connected | game/ported/data/wild-trees/wild-tree-seed-drop-item-data.mjs<br>game/ported/terrain/tree.mjs |
| StardewValley.GameData/StardewValley.GameData.WildTrees/WildTreeTapItemData.cs | data-runtime-connected | game/ported/data/wild-trees/wild-tree-tap-item-data.mjs<br>game/ported/terrain/tree.mjs |
| StardewValley.GameData/StardewValley.GameData.WildTrees/WildTreeTextureData.cs | data-runtime-connected | game/ported/data/wild-trees/wild-tree-texture-data.mjs<br>game/ported/terrain/tree.mjs |
| StardewValley.GameData/StardewValley.GameData.WorldMaps/WorldMapAreaData.cs | data-runtime-connected | game/ported/data/world-maps/world-map-area-data.mjs<br>game/farm-map-view.mjs |
| StardewValley.GameData/StardewValley.GameData.WorldMaps/WorldMapAreaPositionData.cs | data-runtime-connected | game/ported/data/world-maps/world-map-area-position-data.mjs<br>game/farm-map-view.mjs |
| StardewValley.GameData/StardewValley.GameData.WorldMaps/WorldMapAreaPositionScrollTextZoneData.cs | data-runtime-connected | game/ported/data/world-maps/world-map-area-position-scroll-text-zone-data.mjs<br>game/farm-map-view.mjs |
| StardewValley.GameData/StardewValley.GameData.WorldMaps/WorldMapRegionData.cs | data-runtime-connected | game/ported/data/world-maps/world-map-region-data.mjs<br>game/farm-map-view.mjs |
| StardewValley.GameData/StardewValley.GameData.WorldMaps/WorldMapTextureData.cs | data-runtime-connected | game/ported/data/world-maps/world-map-texture-data.mjs<br>game/farm-map-view.mjs |
| StardewValley.GameData/StardewValley.GameData.WorldMaps/WorldMapTooltipData.cs | data-runtime-connected | game/ported/data/world-maps/world-map-tooltip-data.mjs<br>game/farm-map-view.mjs |

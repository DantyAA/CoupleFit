# Clickable component source batch, 2026-12-04

Full local sources read: `Menus/ClickableComponent.cs`, `ClickableTextureComponent.cs`, `ClickableAnimatedComponent.cs`. Exact bytes, lines and SHA-256 are recorded in the inventory update. These are user-provided decompiled references, not evidence of an OSS license. No original atlas/font/sprite or content catalog is copied.

Reuse investigation: the project already uses Phaser 3 interactive zones/tweens and native DOM buttons. Those remain the rendering/input hosts; adding another GUI engine would duplicate ownership and not supply the source neighbor, hover and drawing contracts. The new pure compatibility module consumes those hosts through plans/providers. No additional dependency is introduced.

| Source | Complete member mapping |
| --- | --- |
| ClickableComponent | Three constructor overloads -> `createClickableComponent` with name/label/item. Four snap constants -> `CLICKABLE_IDS`. All base fields and neighbor defaults preserved. Both containsPoint overloads -> `clickableContainsPoint`, including visible gate, integer extra-margin rectangle and free-cursor intent. snapMouseCursorToCenter -> `snapClickableCursorToCenter`. SetUpNeighbors -> `setClickableUpNeighbors`. Left/right and up/down chains -> corresponding exports, skipping null entries and resetting endpoints. |
| ClickableTextureComponent | Two constructors -> `createClickableTextureComponent`; empty source rectangle uses actual supplied texture bounds, while startingSourceRect remains the original empty rectangle. getVector2 -> `clickableTexturePosition`; both setPosition overloads -> `setClickableTexturePosition`. tryHover -> `hoverClickableTexture` with float32 +/-0.04 and source free-cursor intent, deliberately no visible gate. Both draw overloads -> `drawClickableTexture`, texture/null handling, frame/x/y offset, origin, baseScale positioning, scale, shadow flag and label/font measurement. drawItem -> `drawClickableItem`, source scale/4, alpha and 0.9 depth. |
| ClickableAnimatedComponent | Two constructors -> `createClickableAnimatedComponent`, sprite position and baseScale initialized, default drawLabel true. update -> `updateClickableAnimated` with explicit real sprite provider. tryHover -> `hoverClickableAnimated`, float32 +/-0.02, hover text/null, deliberately no visible check/cursor effect. draw -> `drawClickableAnimated` local-position plan, deliberately no visible check. Source drawLabel is stored but unused, as in source. |

Formal consumption: `InventoryMenu` constructs its actual slot components with the base constructor and uses source hit testing for position-of-click. Existing slot aliases/id geometry remain compatible. Formal chest view and bank gestures already consume InventoryMenu; texture and animated GUI plans remain adapter-only. Source free-cursor intents are not yet wired to a global desktop cursor controller. This is partial runtime integration, not a complete IClickableMenu/gamepad or original renderer port.

One bounded proof covers margins/invisible hit, null-skip neighbor chains, texture-bound fallback, frame draw/label measurement, hover float32 behavior, sprite update provider and the actual InventoryMenu slot hit path. No physical inventory, health or cloud writes occur in this module.

## Exact source evidence

ClickableComponent.cs: 159 lines; SHA-256 `eb1d6a0371a67d9467a8beb2f1a233345775a21a0bbec10c13399897fe6cb6b5`.

ClickableTextureComponent.cs: 127 lines; SHA-256 `9c62e633e23bdfa112da3411fc900c9226c9b6cfd4707ff90d5bb989cf50c999`.

ClickableAnimatedComponent.cs: 54 lines; SHA-256 `410262337d8d18b2c1a1291733a568d5f87f0cf3170973a17cd94bdda667175d`.


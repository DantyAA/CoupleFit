# SpecialCurrencyDisplay.cs complete member adapter

Full local source: `Stardew Valley/StardewValley.Menus/SpecialCurrencyDisplay.cs`, 275 lines / 8043 bytes, SHA256 `02cd2c1e7ab073b1932b479021400c432ec25d9239264e555f1924a8eb0b3eb1`. 1 constructor + 14 methods, 7 outer fields and 4 nested CurrencyDisplayType fields mapped. Local decompiled reference is not described as open source. No original art, currency catalog, translations or balances are copied.

Reuse investigation: existing MoneyDial already supplies the complete digit animation and callback-preserving copies; reuse it directly. Field IDs and values are external authority. This module is transient presentation state, not another wallet, health ledger or synchronization system. Native callback records preserve identity and must not be JSON-restored as currency ownership.

| Source lines | Member | Executable mapping |
|---|---|---|
|12-20|CurrencyDisplayType|record key/fieldId/playSound/drawSprite; actual Net field identity supplied by host|
|23-35|7 display fields|moneyDial/currentPosition/currentCurrency/registeredCurrencyDisplays/timeToLive/drawSprite/forcedOnscreenCurrencyType|
|37-43|constructor|createSpecialCurrencyDisplay: MoneyDial(3), no initial sound callback, empty registrations|
|45-58|Register|registerSpecialCurrency: existing key unregisters first; ordered real subscription intent|
|60-70|ShowCurrency|showSpecialCurrency: resolve forced record or clear forced reference; source identity retained|
|72-97|OnCurrencyChange|onSpecialCurrencyChange: gameMode3 only, first matching field, display, oldValue on dial, Int32 delta callback, TTL5|
|99-129|SetDisplayedCurrency(type)|setDisplayedSpecialCurrency record: identity/forced guard; reset callbacks, authoritative initial/current target, actual native sound/icon or source default|
|131-137|SetDisplayedCurrency(key)|same function string overload, unknown key no-op|
|139-150|Unregister|unregisterSpecialCurrency: source display guard then unsubscribe/remove record|
|152-158|Cleanup|cleanupSpecialCurrency: snapshot keys then ordered unregister|
|160-178|DefaultDrawSprite|specialCurrencyDefaultSprite: source lookup indices73/858 only via actual external icon provider; no original atlas assumed|
|180-193|DefaultPlaySound|specialCurrencyDefaultSound: walnut direction nonzero only, explicit sound intent|
|195-214|Update|updateSpecialCurrency: float seconds TTL clamp, half-second slide, force-visible branch, position0..1|
|216-219|GetUpperLeft|specialCurrencyUpperLeft: truncated source Lerp(-26,0)*4, x16|
|221-235|Draw instance|drawSpecialCurrency: hidden guard, background, previousTarget below half slide, authoritative value thereafter, MoneyDial and native/default icon|
|237-250|Draw static dial|drawSpecialCurrencyDial: wide panel when digits>3, optional real dial, icon|
|252-274|Draw static 3digits|drawStaticSpecialCurrency: source three digits/leading-zero behavior and icon, no ownership mutation|

Source edge cases deliberately retained: a change to a different registered field while another currency is forced still overwrites the current dial's oldValue and TTL; unregistering a forced/current record can leave the forced/current identity alive because the source SetDisplayedCurrency(null) guard refuses it. This is not silently normalized or described as successful currency removal. Actual field provider must remain valid until references expire. Amounts and callback deltas use Int32 semantics. Static three-digit rendering retains the last three positions for values above999.

All subscriptions, sounds, native callback results, actual texture/icon/animation operations require host consumption. Native callbacks may return explicit results; a sound result is not treated as already played or applied twice. No real Net subscription, original atlas, wallet mutation or main HUD wiring is claimed. Status: adapter-not-integrated.

One focused lifecycle passed: register/change, source forced-identity behavior, MoneyDial draw, unregister/cleanup quirk, three-digit projection and authoritative balances unchanged. Initial proof fixture's RNG incorrectly returned1; corrected to valid [0,1) input without changing product guards. Syntax passed; no expanded matrix.

# 正式收线接入鱼种差异

此批建议只将已选中的鱼种交给收线状态机。`b19ca6c28281d0fa36842a01db1fddd4de41c60b` 上，[正式主入口](../../../game/main.js) 的 `attach(state)` 已将鱼篓完整快照传给 `createFishingAttempt({snapshot,...})`。存档验证限制 `pending.fish` 为已有 `FISH` 键，正式绑定也用它核对领取资格。无需在主入口添加另一条鱼种参数。 [绑定](../../../game/fishing-attempt.mjs#L4) [鱼篓校验](../../../game/fishing-store.mjs#L37)

应用前先合入同批的 [fish-fight-profile.mjs](../../../game/ported/fishing/fish-fight-profile.mjs) 和支持构造参数 `fish` 的 [reel-session.mjs](../../../game/ported/fishing/reel-session.mjs)。核对时这两项能力还只在钓鱼工作树，`b19ca6c` 的会话构造器不会读取 `fish`。合入后，正式每次收线由同一笔待定竿的鱼种决定拉力节奏和收线速度。鱼种、咬钩时间及是否实际入账仍使用原有路径。

```diff
diff --git a/game/fishing-attempt.mjs b/game/fishing-attempt.mjs
--- a/game/fishing-attempt.mjs
+++ b/game/fishing-attempt.mjs
@@ -4,7 +4,7 @@
 export function createFishingAttempt({snapshot,wallNow,now}={}){
  const p=snapshot?.pending;
  if(!p||(!Number.isSafeInteger(snapshot.revision)||snapshot.revision<0)||!Number.isSafeInteger(p.castAt)||!Number.isSafeInteger(p.readyAt)||p.readyAt<p.castAt||typeof p.fish!=='string'||!Number.isFinite(wallNow)||!Number.isFinite(now)||now<0)throw new TypeError('A valid persisted cast is required');
- const binding={revision:snapshot.revision,...p},session=createFishingSession({biteDelayMs:Math.max(0,p.readyAt-wallNow)});
+ const binding={revision:snapshot.revision,...p},session=createFishingSession({biteDelayMs:Math.max(0,p.readyAt-wallNow),fish:p.fish});
  let invalidated=false,claimed=false;
  session.dispatch({type:'cast',now});
  const matches=current=>Boolean(current?.revision===binding.revision&&current.pending&&['fish','castAt','readyAt'].every(key=>current.pending[key]===binding[key]));
```

旧待定竿重开、墙钟与单调时间对齐、写锁等待和人工重试属于后续宿主批次。它们各自有 [独立接线建议](fishing-cast-mount.md#b-遗留待定竿只可显式收回)。

## 启动与现有验收

依赖安装后用 `npm run dev` 启动，从 `http://127.0.0.1:5173/game/` 走正式南岸入口。既有 `tests/fishing.spec.cjs` 的 `fish at the pond, collect once, and retain the catch after reload` 已覆盖这条入口的抛竿、提竿、辅助收线、单次入账及重载，可在接入后只复跑这一条。鱼种差异的规则验证已有同批 [会话用例](../../../tests/ported-fishing-session.test.cjs)。本提案仅核对源码和补丁文本，未执行应用或测试。 [现有正式验收](../../../tests/fishing.spec.cjs#L4)

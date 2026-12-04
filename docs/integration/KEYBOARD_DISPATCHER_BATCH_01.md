# KeyboardDispatcher 完整可执行适配：批次 01

完整读取本地 `Stardew Valley/StardewValley/KeyboardDispatcher.cs`：248行、4951bytes，SHA-256 `0e80caf86257c7660246cb721b9c64220588bee2985915e8937f674e175b8c17`。覆盖1构造器、9方法、8字段、1行为属性。来源为反编译项目，不称开源。输出仅 `game/ported/input/keyboard-dispatcher.mjs` 与本文，不改共享宿主/台账、不提交。

未读取系统剪贴板或安装键盘hook；所有平台/窗口/焦点/权限/订阅者都显式注入，代码只处理真实宿主传入的快照与返回计划。

## 全成员映射

| 源行/成员 | 可执行对应 |
| --- | --- |
| 12–26 八字段 | enteredText:null、commandInputs:[]、keysDown:[]、charsEntered:[]、windowId实际窗口身份、oldKeyboardState:[]、subscriberId:null、pasteResult:''。使用纯状态保存真实队列；追加queueVersion/pendingPoll仅为JS foreach语义与异步权限桥 |
| 28–49 Subscriber get/set | `getKeyboardSubscriberId` / `setKeyboardSubscriber→{state,intents}`：同一身份不变；旧Selected=false→新Selected=true有序意图。subscriberId必须是真实注册实例的唯一身份，不可复用逻辑ID冒充新对象同引用 |
| 51–63 Cleanup | `cleanupKeyboardDispatcher`：Unix/Win32NT取消window.TextInput；其他取消native CharEntered/KeyDown；windowId=null。不擅清subscriber或输入队列。额外使pending异步clipboard请求失效，防已销毁窗口继续接收粘贴 |
| 65–82 构造 | `createKeyboardDispatcher(windowId,{platform,isMainInstance})`：Unix/Win32NT只subscribe TextInput；其他平台仅main instance请求Initialize，然后注册CharEntered/KeyDown；返回真实backend意图，不假装hook已注册 |
| 84–102 Event_KeyDown | `keyboardEventKeyDown`：仅有subscriber才Back/Enter/Tab command，且所有key加入special队列。此private callback源构造器未注册，仍完整实现，不误加为Unix额外hook |
| 104–126 Event_TextInput | `keyboardEventTextInput`：无subscriber返回；Back/Enter/Tab加入command后立即返回（不加入keysDown）；其他非control UTF16 char进入chars |
| 128–131 EventInput_KeyDown | `keyboardEventInputKeyDown`：不检查subscriber，所有原key进入special队列，保留与前一方法不同的source行为 |
| 133–158 EventInput_CharEntered | `keyboardEventInputCharEntered`：无subscriber返回；control CtrlV调用原PasteThread→enteredText为空；其他control入command；非control入chars |
| 160–163 ShouldSuppress | `keyboardShouldSuppress()` false，非隐藏“输入抑制”占位stub |
| 165–171 Discard | `discardKeyboardInput`清enteredText与三个队列；oldKeyboardState/pasteResult/subscriber保留，与源一致 |
| 173–241 Poll | `pollKeyboardDispatcher` / 显式授权桥`resumeKeyboardClipboardPoll`：keyboard snapshot+OSX Command（Left/RightWindows）或其他Control；只V新按下且modifier才clipboard；更新oldKeyboardState后严格string→char→command→special，所有队列清理与回调可改变subscriber顺序保留 |
| 244–247 PasteThread | `keyboardPasteThread`只设置pasteResult=''；不“修复”为OS读取，也不创建空转thread；原STA/join无额外状态效果 |

`isSourceControlCharacter`精确C# char.IsControl的Cc codeunit范围0..31/127..159；char必须JS长度1的UTF16 codeunit（不把surrogate pair当一个C#char）。Keys接受原XNA名称或原枚举整数；`SOURCE_KEY_CODES`仅定义本流程实际Back/Enter/Tab/V/左右Control/左右Windows映射，不造新按键表。

## 与根 TextBox 的真实接线

`p.deliver(subscriberId,{method,overload,value},dispatcherState)→{state,intents}`必须实际调用注册订阅者，返回回调之后fresh dispatcher state。method保留source拼写 `RecieveTextInput/RecieveCommandInput/RecieveSpecialInput`；overload为string/char/Keys。

可直接使用现 `game/ported/menus/text-box.mjs`：string→receiveTextBoxString；char→receiveTextBoxCharacter；command→receiveTextBoxCommand；special→receiveTextBoxSpecialInput。收到TextBox的 `setKeyboardSubscriber` 意图必须调用本模块setKeyboardSubscriber并回写，Selected意图可沿setSourceTextBoxSelected执行，保留同值不重复选择保护；真实Steam键盘/取消仍由TextBox宿主负责。窗口订阅与这些队列函数连接，不另造一套UI组件。

Poll不能预先生成整批“向旧subscriber派发”命令：源每次调用后动态读取subscriber；中途改成新subscriber，后续同队列输入发送新实例；改null就break当前队列，后续队列仍清除。模块每条都通过deliver回传fresh state实现，不能在宿主丢弃返回state。

原List foreach如果回调改变正在枚举的队列且不break，会抛collection modified。队列version显式保留此行为（KEYBOARD_QUEUE_CHANGED_DURING_DISPATCH），不是安静跳过/重复输入。对其他队列的修改仍能在后续阶段处理。Discard会增加各version；若回调清subscriber则源break优先，模块也不额外抛队列变更。version是实现语义，不是新持久输入存档。

## Clipboard / 平台 / 焦点权限

```js
pollKeyboardDispatcher(state,{
  keyboardState: ['LeftWindows','V'],
  clipboardPlatform: 'OSX' /* OSX用Windows/Command键；其余用Control */,
  windowHasFocus: true, // 实际窗口焦点，不可固定true
  clipboardPermission: 'prompt' /* granted | denied | prompt */,
  clipboardText // 仅已有真实授权读结果时传string或null
}, {
  authorizeClipboardText: ({windowId,platform,permission}) => /* 实际宿主验证严格true */,
  deliver
})
```

模块绝不自行readText、访问原生剪贴板、系统焦点或键盘。没有已授权文本时，在真实粘贴快捷键+实际focus上只返回 `{completed:false,needsClipboardResult:true}` 及requestClipboardText（permissionRequired/userGesture），由浏览器/OS真实权限宿主处理。它不是用户已授予权限。resume必须显式permission granted/denied与最新windowHasFocus；只有开始/结束都focus且真实authorize严格true才接受文本。denied或失焦忽略剪贴板内容，仍更新原old键状态并处理已有队列，不吞掉普通输入。source原native同步读行为在此为显式项目权限适配，没有隐瞒。

未完成pending时本模块拒收新event并报HOST_BUFFER_REQUIRED；宿主应将新的真实事件缓存在下一输入帧，待resume后入下一Poll，避免异步浏览器权限等待将源同步本轮与后续键盘事件错序。不能直接丢弃这些事件。cleanup取消pending，后续resume明确拒绝；已销毁窗口不能新建clipboard请求。denied期间不读剪贴板，不重复追问权限。

source Poll即使无subscriber也可能读取paste快捷键；本模块不因subscriber状态伪造焦点授权，但最终按source无subscriber丢弃文本。现代产品若只允许文本框选中时请求，应在宿主额外权限策略显式收紧，不谎称源本来如此。

## 一次必要综合证明

与真实TextBox核心串联：Unix创建、真实subscriber A，排入x/y/Enter/Back/F1；CtrlV只pending而无deliver/OS读取 →显式授权resume后按paste string→x（A）→回调改B→y（B）→Enter（B）回调清subscriber，Back/special不再派发且队列清除 →两TextBox文本分别pastex/y；oldV状态更新；pending期间event要求外部缓冲；legacy CtrlV原PasteThread仍空string；Discard与cleanup正确，cleanup后的clipboard resume被拒。输出 `PASS KeyboardDispatcher authorized staged paste + real TextBox dynamic subscriber/order/stop/clear + empty PasteThread/cleanup`。语法检查通过；没有重复矩阵、系统读取或共享文件修改。

本批不宣称已经注册正式DOM/原生窗口输入、Steam系统键盘或OS剪贴板权限。真实focus、快捷键捕获、native订阅/解除、TextBox状态注册与音效由现宿主消费计划；未实现者必须明确报缺依赖，不用空函数冒充成功。

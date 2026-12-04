# TextBox.cs 完整逐成员适配

全文读取本地 `Stardew Valley/StardewValley.Menus/TextBox.cs`：279行、5761字节，SHA256 `b5df625e4f1a557c398f2eae84998d802a5de4ecf705a93fb131ea68e2a1c9eb`。1构造+8方法、10字段、10属性、3事件全部映射；没有读取原字体或纹理。来源为用户反编译参考，不称开源授权。

先调查现原生DOM输入、OptionsTextEntry provider和source-options；复用浏览器原生输入作为后续宿主，当前模块仅补指定源行为/绘制计划，不另造浏览器输入引擎，不更改身高、体重或健康表单。当前为adapter-only，实际DOM输入、焦点分发、字体/过滤器、IME/虚拟键盘与设置页尚未连接。

|源行|成员|对应|
|---|---|---|
|10–28|10字段|texture/caretTexture/font/textColor、numbersOnly=false/textLimit=-1/limitWidth=true、text空/showKeyboard=false/selected=false；caretTexture保持未使用|
|30–42|Font/TextColor/X/Y/Width/Height/PasswordBox|同名小写状态字段，真实字体几何由provider，坐标不虚造画面|
|44–66|Text getter/setter|`setSourceTextBoxText`：null为空，每次缩短UTF16一单位重新真实过滤/测量；循环替代递归，不收敛明确失败|
|71|TitleText|titleText，可供实际虚拟键盘标题|
|73–102|Selected|`setSourceTextBoxSelected`：同值不重发，选择订阅并置showKeyboard；取消时仅真实Steam active取消键盘，实际同订阅者才请求清空|
|104–108|Enter/Tab/Backspace事件|真实`getTextBoxEventHandler(id,event)`，null表示未订阅；handler(snapshot)返回state/intents；不把事件通知算库存变化|
|110–121|构造|`createSourceTextBox`：真实texture几何或宽高0；无原图默认存在|
|123–126|SelectMe|`selectSourceTextBox`|
|128–147|Update|`updateSourceTextBox`：真实鼠标矩形包含判断选择/取消，gamepad且非鼠标才showTextEntry，随后清showKeyboard|
|149–189|Draw|`drawSourceTextBox`：三段盒/无纹理dialogueBox、密码UTF16长度圆点、超宽从左裁、500ms闪烁caret、shadow或depth.99文本VM|
|191–224|RecieveTextInput(char)|`receiveTextBoxCharacter`：单UTF16字符、Unicode十进制数字过滤、旧长度限制；非游戏模式符号音效/双引号拒绝，最后走Text setter|
|226–233|RecieveTextInput(string)|`receiveTextBoxString`：numbersOnly为整段Int32 TryParse语义，限制只检查旧长度，因此单次粘贴可超textLimit；不悄改源规则|
|235–266|RecieveCommandInput|`receiveTextBoxCommand`：退格有订阅优先，默认删除UTF16末单位；Enter/Tab只实际事件，非游戏退格音效意图|
|268–270|RecieveSpecialInput|`receiveTextBoxSpecialInput`明确no-op|
|272–278|Hover|`hoverSourceTextBox`严格内部边界才free cursor请求|

## 提交与宿主契约

所有API不写持久存储。订阅切换、Steam取消、显示输入、音效均为有序意图，需实际宿主执行；不读取系统剪贴板。字体、过滤器、当前鼠标、游戏模式、gamepad及当前订阅者必须真实provider。事件回调返回新快照，不能仅修改丢弃的临时对象。构造时id是宿主唯一身份，非原游戏新增可拥有物品。原C#窗口订阅/线程不能直接视为DOM焦点。

一次必要合成链通过：宽度裁切、选择/虚拟键盘计划、Int32与源粘贴长度规则、退格、密码裁切/caret、取消订阅、输入快照不变；模块语法通过。无新全套回归，未标正式设置界面完成。

# InputButton / IKeyboardSubscriber / TextBoxEvent

全文读取三份本地源，未复制原翻译/字体/平台输入库，来源不称开源授权。复用现 source-options、OptionsInputListener、TextBox 和原生输入/provider边界。

|源（Stardew Valley内）|行/字节|SHA256|完整成员映射|
|---|---|---|---|
|StardewValley/InputButton.cs|70/1342|abf4f66a697a5a12504f78b1fb30e89417c0a9a5381d642c64dc4eaf3b0e3fc5|3字段key/mouseLeft/mouseRight；2构造→sourceKeyInputButton/sourceMouseInputButton，ToString→sourceInputButtonToString|
|StardewValley/IKeyboardSubscriber.cs|16/293|c9b178acefbba4e564c89e8477e7ece713760a6db7971142a2e6f217759b1a8d|Selected布尔属性、char/string两文字重载、command、special共4方法→KEYBOARD_SUBSCRIBER_CONTRACT/assertSourceKeyboardSubscriber|
|StardewValley.Menus/TextBoxEvent.cs|3/83|ac8cd7bfe2f24c258ead1941d2ee8913b4883c14ac4c74c0ea50189135732877|一个TextBox sender委托→bindSourceTextBoxEvent；纯适配允许回传新快照/意图供宿主消费|

InputButton完整保留左/右鼠标优先、D0–D9直接数字、其余去除Oem后真实loadString，缺翻译返回键名。数字Keys枚举需要真实getKeyName provider，不自带猜测的XNA枚举。OptionsInputListener的真实state桥在没有自定义label provider时直接复用它，仍依赖实际本地化目录。

TextBox的事件派发消费delegate，createTextBoxSubscriber消费契约并提供动态selected getter/setter与四接收器：读取当前快照→commit transient state→有序应用effects。该桥没有持久存储/网络，也未将健康输入表单改走源规则。接口/委托适配不代表实际浏览器或游戏焦点已经接上。

必要证明：三键标签/翻译fallback、接口校验、实际sender委托返回通过；TextBox原一条必要生命周期再次确认新契约接线无回归。没有新增全套测试。

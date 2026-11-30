# dsh-send-mode-toggle

**简体中文** | [English](README.en.md)

给 DeepSeek Harness（DSH）的输入框左下角加一个发送方式按钮：点一下就在 **插话发送（Steer）** 和 **排队发送（Queue）** 之间切换，不用再进设置里改。

![插话发送](docs/images/steer.png)

![排队发送](docs/images/queue.png)

## 为什么需要它

DSH 里「运行中按 Enter 是排队还是插话」是一个设置项（设置 → 会话 → 运行中按 Enter），但它藏在设置面板里。想在当前这轮对话临时换成「插话」或「排队」，要么翻设置，要么记住 `Ctrl+Enter` 的反向语义。

这个插件把这个开关搬到输入框旁边：**按钮上直接写着当前是哪种方式**，单击即可切换。

## 功能

- 按钮位于输入框下方工具行左侧，和「完全权限」「标准」等原生按钮同一行、同一套样式与主题 token。
- 文案即状态：**插话发送** / **排队发送**，鼠标悬停有完整说明。
- 单击切换，写入 DSH 原生设置 `ui-conversation.busyEnter`（`steer` / `queue`）。
- 与原生完全同源：发送按钮、Enter 键、设置面板共用这一份设置，任何一处改变，按钮与它们同步更新；刷新页面后仍然保留。
- `Ctrl+Enter`（macOS `Cmd+Enter`）始终使用与当前按钮相反的方式，保持原生行为。
- 写入期间按钮禁用并带 `aria-busy`；写入失败或设置只读时自动回退到已生效的值并提示，不会留下与实际不符的假状态。
- 点击不会抢走编辑器焦点（`mousedown` 阻止默认行为），正在打的字不中断。
- 中英双语，跟随界面语言。

## 不做什么

- 不模拟点击、不伪造发送、不查找 DOM 去触发原生按钮。
- 不会自动发送当前草稿，也不会改动已有的排队消息。
- 不新增悬浮层或界面根节点，只注册到 `conversation.input.left` 这个原生插槽。

## 安装

插件是一个标准 DSH bundle 包，用 DSH 自身的安装流程安装：

1. 把本仓库克隆或解压到本机任意目录，例如 `D:\tools\dsh-send-mode-toggle`。
2. 在 DSH 里让 agent 执行：`plugin_manager action:install_bundle target:"D:\tools\dsh-send-mode-toggle"`，或使用插件页的「安装本地插件」入口。
3. 结果里出现 `application: applied` 即已注册；客户端半刷新页面（`Ctrl+R`）后按钮出现。
4. 卸载：`plugin_manager action:remove_bundle target:"@local/dsh-send-mode-toggle"`。

包名 `@local/dsh-send-mode-toggle` 与 DSH 官方本地插件模板一致（`@local/*` 为本地作用域，不与 npm registry 冲突）。

## 行为细节

| 场景 | 按钮显示 | 普通 Enter / 发送按钮 | Ctrl/Cmd+Enter |
| --- | --- | --- | --- |
| 智能体空闲 | 当前选择 | 直接发送 | 直接发送 |
| 智能体运行中，按钮为「插话发送」 | 插话发送 | 插话（引导当前运行） | 排队 |
| 智能体运行中，按钮为「排队发送」 | 排队发送 | 排队 | 插话 |
| 会话不支持插话 | 排队发送（实际按排队） | 排队 | 排队 |

最后一行是 DSH 原生规则：不支持 steering 的会话，插话会自动降级为排队。按钮切换的是设置意图，具体投递方式由原生发送策略决定。

## 技术说明

- Client slot：`conversation.input.left`（session scope，输入卡片工具行左侧）
- 设置命名空间：`ui-conversation`
- 字段：`busyEnter`，取值 `steer` | `queue`
- 读取：`ctx.configForms.get('ui-conversation')` 的 `getSnapshot()` / `subscribe()`，用 `React.useSyncExternalStore` 订阅
- 写入：`form.set('busyEnter', next)`，返回 `false` 时视为未生效
- 注册 locale 命名空间 `send-mode-toggle`，样式表在 `ctx.effect` 中创建并在卸载时移除

## 仓库结构

```
index.js            Host 半（空实现：本插件没有 Host 侧逻辑）
client.js           Client 半：输入框左侧按钮 + 设置读写
cordis.patch.yml    注册 bundle
locale/{zh,en}.json 插件页的标题/描述/详情
docs/README.zh.md   插件详情页正文（中文）
docs/README.md      插件详情页正文（英文）
docs/images/        运行截图
icon.svg            插件图标
tests/client.test.mjs 离线测试（假 React / 假 ctx）
```

## 开发

```bash
node --check index.js
node --check client.js
node --test tests/client.test.mjs
```

测试覆盖：插槽与样式在卸载时清理、`queue ↔ steer` 双向切换与写入、写入被拒绝时回退、只读或未就绪时禁用、manifest 与 locale 文件完整性。

## 兼容性

- 需要 DSH `>= 0.2.0`（`configForms`、`slots`、`locale` 三个客户端服务均为该版本已有的公开扩展点）。
- 依赖原生设置字段 `ui-conversation.busyEnter`。若未来 DSH 改动该设置命名空间或取值，按钮会退化为「发送方式设置暂不可用」并按原生行为排队，不会破坏发送链路。

## License

MIT

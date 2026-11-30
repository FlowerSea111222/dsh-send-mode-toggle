# dsh-send-mode-toggle

[简体中文](README.md) | **English**

Adds a send-mode button to the lower-left of the DeepSeek Harness (DSH) composer: one click switches between **Steer** and **Queue**, without opening Settings.

![Steer](docs/images/steer.png)

![Queue](docs/images/queue.png)

*Screenshots are from the Chinese UI. The button label follows DSH's interface language automatically — English locales are bundled (`locale/en.json`), so an English UI shows "Steer send" / "Queue send" with matching tooltips and failure messages.*

## Why

In DSH, whether plain Enter steers a running agent or queues the message is a setting (Settings → Conversation → Enter while running) buried in a panel. To flip it for the current conversation you either open Settings or remember the inverted `Ctrl+Enter` semantics.

This plugin moves that switch next to the composer: **the button shows the current mode as its label**, and one click flips it.

## Features

- Lives in the composer's lower-left tool row, next to native chips like permission and plan, using the same height, spacing and theme tokens.
- Label is the state: **Steer** / **Queue**, with a full explanation on hover.
- One click writes the native `ui-conversation.busyEnter` setting (`steer` / `queue`).
- Single source of truth: the Send button, Enter, and the Settings panel all read the same setting, so they stay in sync — and the choice survives a page reload.
- `Ctrl+Enter` (`Cmd+Enter` on macOS) keeps its native meaning: the opposite of the current mode.
- While the write is in flight the button is disabled and marked `aria-busy`; if the write is rejected or the setting is read-only, the label falls back to the value that is actually in effect, so it never shows a state that is not real.
- Does not steal editor focus (`mousedown` is prevented), so typing is not interrupted.
- Bilingual, follows the UI language.

## What it does not do

- No click simulation, no fake submissions, no DOM spelunking to hit the native Send button.
- Never sends the draft on its own, never edits an existing queue.
- No floating layers or extra UI roots — it registers into the native `conversation.input.left` slot only.

## Install

This is a standard DSH bundle package; install it with DSH's own flow:

1. Clone or unzip this repository anywhere, e.g. `D:\tools\dsh-send-mode-toggle`.
2. In DSH, ask the agent to run: `plugin_manager action:install_bundle target:"D:\tools\dsh-send-mode-toggle"`, or use the "install local plugin" entry in the Plugins page.
3. `application: applied` means it is registered. Refresh the page (`Ctrl+R`) for the button to appear.
4. Uninstall: `plugin_manager action:remove_bundle target:"@local/dsh-send-mode-toggle"`.

The `@local/` scope matches DSH's local plugin template and never collides with the npm registry.

## Behaviour

| Situation | Button | Plain Enter / Send | Ctrl/Cmd+Enter |
| --- | --- | --- | --- |
| Agent idle | current choice | sends | sends |
| Agent running, button is Steer | Steer | steers the run | queues |
| Agent running, button is Queue | Queue | queues | steers |
| Conversation cannot steer | Queue (behaves as queue) | queues | queues |

The last row is native DSH behaviour: sessions that do not support steering fall back to queueing. The button switches intent; delivery is decided by the native submission policy.

## Technical notes

- Client slot: `conversation.input.left` (session scope, composer tool row)
- Settings namespace: `ui-conversation`
- Field: `busyEnter`, values `steer` | `queue`
- Read: `ctx.configForms.get('ui-conversation')` via `getSnapshot()` / `subscribe()`, consumed with `React.useSyncExternalStore`
- Write: `form.set('busyEnter', next)`; a `false` result counts as not applied
- Registers locale namespace `send-mode-toggle`; the style element is created in `ctx.effect` and removed on teardown

## Layout

```
index.js            Host half (empty: this plugin has no host-side logic)
client.js           Client half: composer button + settings binding
cordis.patch.yml    Bundle registration
locale/{zh,en}.json Plugin page title/description/detail
docs/README.zh.md   Plugin detail page (Chinese)
docs/README.md      Plugin detail page (English)
docs/images/        Screenshots
icon.svg            Plugin icon
tests/client.test.mjs Offline tests (fake React / fake ctx)
```

## Development

```bash
node --check index.js
node --check client.js
node --test tests/client.test.mjs
```

Covered: slot and style teardown, both switch directions with writes, rollback on rejected writes, disabled while read-only or not ready, manifest and locale integrity.

## Compatibility

- Requires DSH `>= 0.2.0` (`configForms`, `slots`, `locale` client services).
- Depends on the native `ui-conversation.busyEnter` field. If a future DSH release renames that namespace or its values, the button degrades to "Send-mode setting is unavailable" and native queueing continues — the send path is never broken.

## License

MIT

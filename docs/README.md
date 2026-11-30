# Send Mode Toggle

Adds a compact button to the lower-left of the DSH composer.

- **Steer**: while the agent is running, plain Enter and the Send button try to steer its current run.
- **Queue**: while the agent is running, plain Enter and the Send button enqueue the message.
- Click the button to switch. The native `ui-conversation.busyEnter` setting persists the choice and keeps Settings, Enter, and the Send button in sync.
- `Ctrl+Enter` (`Cmd+Enter` on macOS) always uses the opposite mode.
- When no agent is running or steering is unsupported, DSH keeps its native queue behavior.

The button changes only subsequent submissions. It never sends the current draft and never edits an existing queue.

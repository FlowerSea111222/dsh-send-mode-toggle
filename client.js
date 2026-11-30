window.__ModuleLoader__.load({
  id: '@local/dsh-send-mode-toggle',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const NS = 'send-mode-toggle'
    const SETTINGS_NAMESPACE = 'ui-conversation'
    const BUSY_ENTER_FIELD = 'busyEnter'
    const STYLE_ID = 'dsh-send-mode-toggle-style'

    const zh = {
      steer: '插话发送',
      queue: '排队发送',
      steerHint: '当前为插话发送，点击切换为排队发送。仅影响运行中的对话；Ctrl/Cmd+Enter 使用相反方式。',
      queueHint: '当前为排队发送，点击切换为插话发送。仅影响运行中的对话；Ctrl/Cmd+Enter 使用相反方式。',
      unavailable: '发送方式设置暂不可用',
      writeFailed: '设置写入失败，请重试',
      toggle: '切换发送方式',
    }
    const en = {
      steer: 'Steer',
      queue: 'Queue',
      steerHint: 'Steering is on. Click to queue messages while the agent is running. Ctrl/Cmd+Enter uses the opposite mode.',
      queueHint: 'Queueing is on. Click to steer the agent while it is running. Ctrl/Cmd+Enter uses the opposite mode.',
      unavailable: 'Send-mode setting is unavailable',
      writeFailed: 'Could not save the setting; try again',
      toggle: 'Toggle send mode',
    }

    function ModeIcon({ mode }) {
      return h('svg', {
        className: 'dsh-send-mode-toggle__icon',
        viewBox: '0 0 16 16',
        width: 14,
        height: 14,
        fill: 'none',
        'aria-hidden': true,
        focusable: 'false',
      }, mode === 'steer'
        ? h('path', {
          d: 'M9 1.75 3.5 8.5h4l-.75 5.75L12.5 7h-4l.5-5.25Z',
          stroke: 'currentColor',
          strokeWidth: 1.35,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
        })
        : h('path', {
          d: 'M3 4h10M3 8h10M3 12h6',
          stroke: 'currentColor',
          strokeWidth: 1.35,
          strokeLinecap: 'round',
        }))
    }

    function SendModeToggle({ form, subscribe, getSnapshot, t }) {
      const snapshot = React.useSyncExternalStore(subscribe, getSnapshot)
      const [pending, setPending] = React.useState(null)
      const [saving, setSaving] = React.useState(false)
      const [writeFailed, setWriteFailed] = React.useState(false)
      const accepted = snapshot.value?.busyEnter
      const ready = snapshot.status === 'ready' && (accepted === 'queue' || accepted === 'steer')
      const mode = pending ?? (ready ? accepted : 'queue')
      const disabled = !ready || !snapshot.writable || saving
      const label = t(mode)
      const hint = writeFailed ? t('writeFailed') : ready ? t(`${mode}Hint`) : t('unavailable')

      const toggle = () => {
        if (disabled) return
        const next = mode === 'steer' ? 'queue' : 'steer'
        setPending(next)
        setSaving(true)
        setWriteFailed(false)
        Promise.resolve()
          .then(() => form.set(BUSY_ENTER_FIELD, next))
          .then((acceptedWrite) => { if (!acceptedWrite) setWriteFailed(true) })
          .catch((error) => {
            setWriteFailed(true)
            console.warn('[dsh-send-mode-toggle] Failed to save busyEnter:', error)
          })
          .finally(() => {
            setPending(null)
            setSaving(false)
          })
      }

      return h('button', {
        type: 'button',
        className: 'dsh-send-mode-toggle',
        'data-mode': mode,
        'data-write-error': writeFailed ? 'true' : undefined,
        'aria-label': `${t('toggle')}：${label}`,
        'aria-busy': saving,
        title: hint,
        disabled,
        onMouseDown: (event) => { event.preventDefault() },
        onClick: toggle,
      },
      h(ModeIcon, { mode }),
      h('span', {
        className: 'dsh-send-mode-toggle__label',
        'aria-live': 'polite',
        'aria-atomic': 'true',
      }, label))
    }

    return {
      inject: ['slots', 'locale', 'configForms'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'send-mode-toggle: dictionaries')
        ctx.effect(() => {
          const style = document.createElement('style')
          style.id = STYLE_ID
          style.textContent = `
.dsh-send-mode-toggle {
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  gap: 5px;
  height: 28px;
  padding: 0 9px;
  border: 0;
  border-radius: var(--dsw-radius-sm);
  outline: none;
  background: var(--dsw-specific-selector);
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 12px;
  line-height: 20px;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color 100ms ease, color 100ms ease, opacity 100ms ease;
}
.dsh-send-mode-toggle__icon { flex: none; }
.dsh-send-mode-toggle__label { display: inline-block; }
.dsh-send-mode-toggle[data-mode='steer'] .dsh-send-mode-toggle__icon {
  color: var(--dsw-alias-state-business-primary);
}
.dsh-send-mode-toggle:focus-visible {
  outline: 2px solid var(--dsw-alias-state-business-primary);
  outline-offset: 2px;
}
.dsh-send-mode-toggle[data-write-error='true'] {
  color: var(--dsw-alias-state-error, var(--dsw-alias-label-secondary));
}
.dsh-send-mode-toggle:disabled { opacity: 0.5; cursor: default; }
@media (hover: hover) {
  .dsh-send-mode-toggle:hover:not(:disabled) {
    background: var(--dsw-alias-interactive-bg-hover-solid);
    color: var(--dsw-alias-label-primary);
  }
}
.dsh-send-mode-toggle:active:not(:disabled) { transform: translateY(1px); }
`
          document.head.appendChild(style)
          return () => { style.remove() }
        }, 'send-mode-toggle: styles')

        const form = ctx.configForms.get(SETTINGS_NAMESPACE)
        const subscribe = (listener) => form.subscribe(listener)
        const getSnapshot = () => form.getSnapshot()
        const Component = (props) => h(SendModeToggle, {
          ...props,
          form,
          subscribe,
          getSnapshot,
        })

        ctx.slots.inject('conversation.input.left', () => ctx.slots.register({
          name: 'conversation.input.left',
          id: 'send-mode-toggle',
          order: 30,
          locale: NS,
        }, Component))
      },
    }
  },
})

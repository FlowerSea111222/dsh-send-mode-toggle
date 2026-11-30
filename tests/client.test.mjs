import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import test from 'node:test'
import vm from 'node:vm'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const source = await readFile(path.join(root, 'client.js'), 'utf8')

function createReactHarness() {
  const states = []
  const subscriptions = new Map()
  let cursor = 0
  const React = {
    createElement(type, props, ...children) {
      return { type, props: props ?? {}, children }
    },
    useState(initial) {
      const index = cursor++
      if (!(index in states)) states[index] = initial
      return [states[index], (value) => {
        states[index] = typeof value === 'function' ? value(states[index]) : value
      }]
    },
    useSyncExternalStore(subscribe, getSnapshot) {
      const index = cursor++
      if (!subscriptions.has(index)) subscriptions.set(index, subscribe(() => {}))
      return getSnapshot()
    },
  }
  return {
    React,
    beginRender() { cursor = 0 },
  }
}

function textOf(node) {
  if (node === null || node === undefined || typeof node === 'boolean') return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(textOf).join('')
  return textOf(node.children)
}

async function loadPlugin() {
  let definition
  const harness = createReactHarness()
  const context = {
    window: {
      __ModuleLoader__: {
        load(value) { definition = value },
      },
    },
    console: { warn() {} },
  }
  vm.runInNewContext(source, context, { filename: 'client.js' })
  assert.equal(definition.id, '@local/dsh-send-mode-toggle')
  const plugin = definition.factory((id) => {
    assert.equal(id, 'react')
    return harness.React
  })

  let snapshot = {
    status: 'ready',
    value: { busyEnter: 'queue' },
    writable: true,
  }
  const listeners = new Set()
  const writes = []
  let writeResult = true
  const form = {
    getSnapshot() { return snapshot },
    subscribe(listener) {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
    async set(field, value) {
      writes.push({ field, value })
      if (writeResult) {
        snapshot = { ...snapshot, value: { busyEnter: value } }
        for (const listener of listeners) listener()
      }
      return writeResult
    },
  }

  let registration
  const cleanups = []
  const style = { id: '', textContent: '', remove() { this.removed = true } }
  const ctx = {
    effect(setup) { cleanups.push(setup()) },
    locale: {
      register(namespace, dictionaries) {
        assert.equal(namespace, 'send-mode-toggle')
        assert.equal(dictionaries.zh.steer, '插话发送')
        return () => {}
      },
    },
    configForms: {
      get(namespace) {
        assert.equal(namespace, 'ui-conversation')
        return form
      },
    },
    slots: {
      inject(name, register) {
        assert.equal(name, 'conversation.input.left')
        register()
      },
      register(options, component) {
        registration = { options, component }
        return () => {}
      },
    },
  }
  const document = {
    createElement(name) {
      assert.equal(name, 'style')
      return style
    },
    head: { appendChild(value) { assert.equal(value, style) } },
  }
  context.document = document
  plugin.apply(ctx)
  assert.deepEqual(Array.from(plugin.inject), ['slots', 'locale', 'configForms'])
  assert.equal(registration.options.id, 'send-mode-toggle')
  assert.equal(registration.options.locale, 'send-mode-toggle')

  const zh = JSON.parse(await readFile(path.join(root, 'locale/zh.json'), 'utf8'))
  function render() {
    harness.beginRender()
    const wrapped = registration.component({ t: (key) => zh[key] ?? key })
    return wrapped.type(wrapped.props)
  }
  return {
    render,
    form,
    writes,
    style,
    cleanups,
    setSnapshot(value) { snapshot = value },
    setWriteResult(value) { writeResult = value },
  }
}

async function settle() {
  await new Promise((resolve) => setTimeout(resolve, 0))
}

test('uses the native left composer slot and cleans up its style', async () => {
  const { render, style, cleanups } = await loadPlugin()
  assert.equal(render().type, 'button')
  assert.match(style.textContent, /--dsw-specific-selector/)
  for (const cleanup of cleanups) cleanup?.()
  assert.equal(style.removed, true)
})

test('click toggles queue to steer and writes busyEnter', async () => {
  const { render, writes } = await loadPlugin()
  let button = render()
  assert.equal(button.props['data-mode'], 'queue')
  assert.equal(textOf(button), '排队发送')
  let prevented = false
  button.props.onMouseDown({ preventDefault() { prevented = true } })
  assert.equal(prevented, true)

  button.props.onClick()
  button = render()
  assert.equal(textOf(button), '插话发送')
  assert.equal(button.props['aria-busy'], true)
  assert.equal(button.props.disabled, true)
  await settle()
  button = render()
  assert.deepEqual(writes, [{ field: 'busyEnter', value: 'steer' }])
  assert.equal(button.props['data-mode'], 'steer')
  assert.equal(button.props.disabled, false)
  assert.equal(textOf(button), '插话发送')

  button.props.onClick()
  await settle()
  button = render()
  assert.deepEqual(writes.at(-1), { field: 'busyEnter', value: 'queue' })
  assert.equal(button.props['data-mode'], 'queue')
})

test('a refused write restores the accepted mode and exposes an error state', async () => {
  const { render, setWriteResult } = await loadPlugin()
  setWriteResult(false)
  let button = render()
  button.props.onClick()
  assert.equal(render().props['data-mode'], 'steer')
  await settle()
  button = render()
  assert.equal(button.props['data-mode'], 'queue')
  assert.equal(button.props['data-write-error'], 'true')
  assert.equal(button.props.title, '设置写入失败，请重试')
})

test('an unavailable or read-only settings form disables the button', async () => {
  const { render, setSnapshot } = await loadPlugin()
  setSnapshot({ status: 'loading', value: undefined, writable: false })
  let button = render()
  assert.equal(button.props.disabled, true)
  assert.equal(button.props.title, '发送方式设置暂不可用')
  button.props.onClick()
  setSnapshot({ status: 'ready', value: { busyEnter: 'steer' }, writable: false })
  button = render()
  assert.equal(button.props.disabled, true)
  assert.equal(textOf(button), '插话发送')
})

test('manifest, patch, docs, and locale files form a complete bundle', async () => {
  const manifest = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'))
  assert.equal(manifest.name, '@local/dsh-send-mode-toggle')
  assert.equal(manifest.dsh.bundle.patch, './cordis.patch.yml')
  assert.equal(manifest.dsh.client.immediately, true)
  const zh = JSON.parse(await readFile(path.join(root, 'locale/zh.json'), 'utf8'))
  const en = JSON.parse(await readFile(path.join(root, 'locale/en.json'), 'utf8'))
  assert.deepEqual(Object.keys(zh).sort(), Object.keys(en).sort())
  for (const file of ['index.js', 'client.js', 'cordis.patch.yml', 'icon.svg', 'docs/README.zh.md']) {
    assert.ok((await readFile(path.join(root, file), 'utf8')).length > 0)
  }
  assert.match(source, /conversation\.input\.left/)
  assert.doesNotMatch(source, /document\.body|MutationObserver|querySelector|setTimeout\(/)
})

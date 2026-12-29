(() => {
  const base = new URL('.', document.currentScript.src)
  const host = window.frameElement?.flowAudioSession
  const volume = { Master: 1, BGM: 1, Ambience: 1, SFX: 1 }
  const pools = new Map(), last = new Map(), loops = new Map(), fades = new Map(), missing = new Set()
  const decodedClicks = new Map(), activeClicks = new Map()
  let clickContext
  const config = { ...window.gameAudioConfig }
  let enabled = false, generation = 0
  const debugMode = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)
    && new URLSearchParams(location.search).has('audioDebug')
  const debugKey = 'whose-ai-audio-tuning:' + location.pathname
  let tuning = {}
  if (debugMode) {
    try { tuning = JSON.parse(localStorage.getItem(debugKey) || '{}') || {} } catch {}
  }
  const history = []
  const prefabs = window.gameAudioDefaults || {}
  const cue = id => {
    const preset = prefabs[id]
    const shared = typeof preset === 'number' ? { gain: preset } : preset || {}
    const local = config[id] || {}
    const entry = {
      gain: .28, file: id + '.wav', ...shared, ...local,
      disabled: shared.disabled || local.disabled || (shared.mutedPlaceholder && !local.file)
    }
    const setting = tuning[id]
    if (setting) {
      entry.gain *= setting.gain ?? 1
      entry.disabled ||= setting.mute
      if (setting.variant > 0) entry.file = shared.candidates?.[setting.variant] || entry.file
    }
    return entry
  }
  const update = a => { a.volume = Math.min(1, Math.max(0, volume.Master * volume[a.bus] * a.gain)) }
  const stopFade = a => { cancelAnimationFrame(fades.get(a)); fades.delete(a) }
  function fade(a, target, duration, done) {
    stopFade(a)
    const initial = a.gain, start = performance.now()
    const tick = now => {
      const t = Math.min(1, (now - start) / Math.max(1, duration))
      a.gain = initial + (target - initial) * t; update(a)
      if (t < 1) fades.set(a, requestAnimationFrame(tick))
      else { fades.delete(a); done?.() }
    }
    fades.set(a, requestAnimationFrame(tick))
  }
  function make(id, file = cue(id).file) {
    const a = new Audio(new URL(file, base))
    a.preload = 'auto'
    a.preservesPitch = cue(id).preservePitch === true
    a.addEventListener('error', () => {
      missing.add(id)
      if (debugMode) console.warn('[GameAudio] media error', id, a.src, a.error)
    }, { once: true })
    return a
  }
  function prepareClick(file) {
    if (!window.AudioContext || decodedClicks.has(file)) return
    try {
      clickContext ??= new AudioContext({ latencyHint: 'interactive' })
    } catch { return }
    decodedClicks.set(file, null)
    fetch(new URL(file, base)).then(response => {
      if (!response.ok) throw new Error('Audio request failed')
      return response.arrayBuffer()
    }).then(bytes => clickContext.decodeAudioData(bytes)).then(buffer => {
      const channels = Array.from({ length: buffer.numberOfChannels }, (_, i) => buffer.getChannelData(i))
      let peak = 0
      for (const channel of channels) for (const sample of channel) peak = Math.max(peak, Math.abs(sample))
      const onset = channels.reduce((first, channel) => {
        const index = channel.findIndex(sample => Math.abs(sample) >= peak * .03)
        return index < 0 ? first : Math.min(first, index)
      }, buffer.length)
      const offset = Math.max(0, onset / buffer.sampleRate - .002)
      decodedClicks.set(file, { buffer, offset: offset < buffer.duration ? offset : 0 })
    }).catch(error => { if (debugMode) console.warn('[GameAudio] click preload failed', file, error) })
  }
  function logPlayback(id, trigger, file, details) {
    if (!debugMode) return
    console.info('[GameAudio] playing', id, file, details)
    history.unshift(`${(performance.now() / 1000).toFixed(2)}s ${id} · ${trigger}`)
    history.length = Math.min(history.length, 12)
    if (eventView) eventView.textContent = history.join('\n')
  }
  const api = {
    configure(overrides) {
      api.stop()
      for (const id of Object.keys(config)) delete config[id]
      Object.assign(config, overrides)
      pools.clear()
      missing.clear()
    },
    preload(ids) {
      for (const id of ids) {
        const entry = cue(id)
        if (entry.disabled) continue
        if (host) {
          host.preload(new URL(entry.file, base).href, Boolean(entry.instantClick), Boolean(entry.preservePitch))
          continue
        }
        if (entry.instantClick) prepareClick(entry.file)
        if (!pools.has(id)) pools.set(id, [make(id)])
      }
    },
    play(id, { gain = 1, pitch = 1, cooldown = 75, trigger = "游戏", scheduled = false, variant = null, automatic = false } = {}) {
      const blocked = !host && !enabled && !automatic ? 'gesture required' : cue(id).disabled ? 'disabled or muted' :
        missing.has(id) ? 'media error' : document.hidden ? 'page hidden' : ''
      if (blocked) {
        if (debugMode) console.warn('[GameAudio]', id, cue(id).file, blocked)
        return
      }
      const now = performance.now()
      const entry = cue(id)
      const immediate = entry.instantClick || id === "ui.click" || id === "ui.select" || id === "ui.dialogue.advance" || id === "ui.typing"
      const delay = immediate ? 0 : tuning[id]?.delay || 0
      if (!scheduled && delay > 0) {
        if (now - (last.get(id) ?? -Infinity) < cooldown) return
        last.set(id, now)
        const scene = generation
        setTimeout(() => {
          if (generation === scene) api.play(id, { gain, pitch, cooldown: 0, trigger, scheduled: true, automatic })
        }, delay)
        return
      }
      if (now - (last.get(id) ?? -Infinity) < cooldown) return
      const file = variant == null ? entry.file : prefabs[id]?.candidates?.[variant] || entry.file
      const url = new URL(file, base).href
      if (host) {
        last.set(id, now)
        const level = entry.gain * gain
        const result = host.play({
          url, level, pitch, automatic, trim: Boolean(entry.instantClick), preservePitch: Boolean(entry.preservePitch),
          volume: Math.min(1, Math.max(0, level * volume.Master * volume.SFX))
        }, details => logPlayback(id, trigger, url, details))
        if (result === false && debugMode) console.warn('[GameAudio] host cue skipped', id, trigger)
        return result
      }
      if ([...pools.values()].flat().filter(a => !a.paused && !a.ended).length + activeClicks.size >= 12) return
      api.preload([id])
      const pool = pools.get(id)
      const decoded = entry.instantClick && decodedClicks.get(file)
      if (decoded && clickContext.state === 'running') {
        const source = clickContext.createBufferSource(), output = clickContext.createGain()
        const level = entry.gain * gain
        source.buffer = decoded.buffer
        source.playbackRate.value = pitch
        output.gain.value = Math.min(1, Math.max(0, level * volume.Master * volume.SFX))
        source.connect(output).connect(clickContext.destination)
        activeClicks.set(source, { output, level })
        source.onended = () => {
          activeClicks.delete(source)
          source.disconnect()
          output.disconnect()
        }
        last.set(id, now)
        source.start(0, decoded.offset)
        logPlayback(id, trigger, url, { volume: output.gain.value, offset: decoded.offset })
        return
      }
      let a = pool.find(item => item.src === url && (item.paused || item.ended))
      if (!a) { a = make(id, file); pool.push(a) }
      last.set(id, now)
      a.bus = 'SFX'; a.gain = cue(id).gain * gain; a.playbackRate = pitch
      update(a); a.currentTime = 0
      return a.play().then(() => {
        logPlayback(id, trigger, a.currentSrc, { volume: a.volume, readyState: a.readyState })
        return true
      }).catch(error => {
        if (debugMode) console.warn('[GameAudio] play rejected', id, a.src, error)
        return false
      })
    },
    loop(bus, id, { duration = 350, gain = 1, pitch = 1 } = {}) {
      if (bus !== 'Ambience' && bus !== 'BGM') return
      const old = loops.get(bus)
      if (old) { loops.delete(bus); fade(old, 0, duration, () => old.pause()) }
      if (!id || !enabled || cue(id).disabled || missing.has(id)) return
      const a = make(id)
      a.bus = bus; a.gain = 0; a.loop = true; a.playbackRate = pitch; update(a)
      loops.set(bus, a); a.play().catch(() => {}); fade(a, cue(id).gain * gain, duration)
    },
    setVolume(bus, value) {
      if (!(bus in volume)) return
      volume[bus] = Math.min(1, Math.max(0, value))
      host?.volume(volume.Master * volume.SFX)
      for (const { output, level } of activeClicks.values())
        output.gain.value = Math.min(1, Math.max(0, level * volume.Master * volume.SFX))
      for (const a of [...pools.values()].flat().concat([...loops.values()], [...fades.keys()])) {
        if (a.bus) update(a)
      }
    },
    startTypewriter() {
      stopTypewriter()
      if (cue('ui.typing').disabled) return null
      const current = ++typingOwner
      let chars = 0, beat = 0, phrase = 0, next = -Infinity, resume = -Infinity
      const rhythm = [.06, 0, .18, .43, .09, .28]
      return {
        reveal(character) {
          if (current !== typingOwner) return
          const now = performance.now()
          if (/^[\p{L}\p{N}]/u.test(character)) {
            chars++
            if (chars < 2 || now < next || now < resume) return
            chars = 0
            next = now + 180 * (1 + rhythm[(beat++ + phrase) % rhythm.length] * .85)
            api.play('ui.typing', { variant: Math.floor(Math.random() * 3),
              pitch: .975 + Math.random() * .05, cooldown: 0, trigger: '对白逐字显示' })
          } else {
            const pause = '。！？!?；;…\n'.includes(character) ? 190 : '，、,：:—'.includes(character) ? 110 : 0
            if (!pause) return
            chars = beat = 0
            phrase = (phrase + 1) % rhythm.length
            resume = Math.max(resume, now + pause * .85)
          }
        },
        stop() { if (current === typingOwner) stopTypewriter() }
      }
    },
    stop() {
      stopTypewriter()
      host?.stop()
      for (const source of activeClicks.keys()) source.stop()
      activeClicks.clear()
      generation++
      for (const a of [...pools.values()].flat().concat([...loops.values()], [...fades.keys()])) {
        stopFade(a); a.pause()
      }
      loops.clear(); last.clear()
    }
  }
  let typingOwner = 0
  function stopTypewriter() {
    typingOwner++
    for (const clip of pools.get('ui.typing') || []) clip.pause()
  }
  window.GameAudio = api
  function unlock(event) {
    if (!event.isTrusted) return
    host?.unlock(event)
    if (clickContext && clickContext.state !== 'running') clickContext.resume().catch(() => {})
    if (enabled) return
    enabled = true
    if (window.gameAudioAmbience) api.loop('Ambience', window.gameAudioAmbience)
  }
  document.addEventListener('pointerdown', unlock, true)
  if (host) document.addEventListener('pointerup', unlock, true)
  document.addEventListener('keydown', unlock, true)
  window.addEventListener('pagehide', api.stop)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) api.stop()
    else if (enabled && window.gameAudioAmbience) api.loop('Ambience', window.gameAudioAmbience)
  })
  let panel, eventView
  function showPanel() {
    if (panel) { panel.hidden = !panel.hidden; return }
    panel = document.createElement('aside')
    panel.style.cssText = 'position:fixed;right:12px;top:40px;width:min(330px,40vw);max-height:80vh;overflow:auto;background:#172b32;color:white;padding:12px;z-index:2147483647;font:13px system-ui'
    panel.dataset.audio = 'off'
    panel.addEventListener('click', e => e.stopPropagation())
    panel.addEventListener('keydown', e => {
      if (e.key !== 'F8') e.stopPropagation()
    })
    const add = (parent, tag, label) => {
      const element = document.createElement(tag)
      element.textContent = label
      parent.append(element)
      return element
    }
    add(panel, 'strong', document.title + ' · F8')
    let save = add(panel, 'button', '保存到此浏览器')
    save.onclick = () => {
      localStorage.setItem(debugKey, JSON.stringify(tuning))
      save.textContent = '已保存'
    }
    add(panel, 'button', '恢复默认').onclick = () => {
      api.stop(); tuning = {}; pools.clear(); missing.clear(); localStorage.removeItem(debugKey)
      panel.remove(); panel = null; showPanel()
    }
    for (const [id, shared] of Object.entries(prefabs)) {
      if (shared.disabled || !shared.candidates?.length) continue
      const row = add(panel, 'div', '')
      const setting = tuning[id] ||= { gain: 1, delay: 0, variant: 0, mute: false }
      add(row, 'p', shared.label + ' · ' + id)
      const asset = add(row, 'small', cue(id).file)
      add(row, 'button', '试听').onclick = () => api.play(id, { trigger: 'F8', cooldown: 0 })
      if (shared.candidates.length > 1) add(row, 'button', '切换素材').onclick = () => {
        setting.variant = (setting.variant + 1) % shared.candidates.length
        for (const clip of pools.get(id) || []) clip.pause()
        pools.delete(id); missing.delete(id); asset.textContent = cue(id).file
        api.preload([id])
      }
      const mute = add(row, 'input', ''); mute.type = 'checkbox'; mute.checked = setting.mute
      mute.setAttribute('aria-label', id + ' 静音')
      mute.onchange = () => { setting.mute = mute.checked }
      add(row, 'span', '静音')
      for (const [key, label, max, step] of [['gain','增益倍率',2,.01],['delay','延后毫秒',500,10]]) {
        const text = add(row, 'label', label + ' ')
        const input = add(text, 'input', '')
        input.type = 'number'; input.min = 0; input.max = max; input.step = step; input.value = setting[key]
        input.style.width = '65px'
        input.onchange = () => { setting[key] = Math.min(max, Math.max(0, Number(input.value) || 0)); input.value = setting[key] }
      }
    }
    eventView = add(panel, 'pre', history.join('\n'))
    document.body.append(panel)
  }
  if (debugMode) {
    const addButton = () => {
      const button = document.createElement('button')
      button.textContent = '音效调试 · F8'
      button.dataset.audio = 'off'
      button.style.cssText = 'position:fixed;top:8px;right:12px;z-index:2147483647'
      button.onclick = event => { event.stopPropagation(); unlock(event); showPanel() }
      document.body.append(button)
    }
    if (document.body) addButton()
    else document.addEventListener('DOMContentLoaded', addButton, { once: true })
    console.info('[GameAudio] initialized', location.pathname, Object.keys(prefabs).length)
  }
  if (debugMode) document.addEventListener('keydown', event => {
    if (event.key !== 'F8' || event.repeat) return
    event.preventDefault()
    event.stopImmediatePropagation()
    showPanel()
  }, true)
  // DOM buttons use this one fallback. Specialized gameplay handlers opt out explicitly.
  document.addEventListener('click', event => {
    if (!event.isTrusted || event.button !== 0) return
    const control = event.target.closest?.('button, a[href], [role="button"]')
    if (!control || control.disabled || control.closest('[aria-disabled="true"], [data-audio="off"]')) return
    api.play(control.dataset.audio || 'ui.click', { cooldown: 0, trigger: '网页控件' })
  }, true)
  api.preload(['ui.words.appear', 'board.zoom', 'ui.click', 'ui.confirm', 'ui.notice', 'ui.select', 'ui.dialogue.advance', 'ui.typing'])
  const typing = pools.get('ui.typing')
  if (typing) for (const file of prefabs['ui.typing'].candidates.slice(1)) typing.push(make('ui.typing', file))
})()

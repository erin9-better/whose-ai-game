// The host owns playback. The chapter still resolves cues, gain and F8 settings.
export function createHostAudio() {
  let context, active, resume
  const assets = new Map()
  const pending = []
  let loading = 0

  function drain() {
    while (loading < 4 && pending.length) {
      const next = pending.shift()
      loading++
      next().finally(() => { loading--; drain() })
    }
  }
  async function loadBuffer(audio, url) {
    for (let attempt = 0; ; attempt++) {
      try {
        const response = await fetch(url, {signal: AbortSignal.timeout(60000)})
        if (!response.ok) throw Error(`Audio request failed: ${response.status}`)
        return await audio.decodeAudioData(await response.arrayBuffer())
      } catch (error) {
        if (attempt === 2) throw error
        await new Promise(resolve => setTimeout(resolve, 150 * (attempt + 1)))
      }
    }
  }

  function output() {
    if (!context && window.AudioContext) {
      try { context = new AudioContext({ latencyHint: 'interactive' }) } catch {}
    }
    return context
  }

  function prepare(url, trim, preservePitch) {
    const key = JSON.stringify([url, trim, preservePitch])
    if (assets.has(key)) return assets.get(key)
    const audio = output()
    if (!audio) return {}
    const asset = { offset: 0, speeds: new Map() }
    assets.set(key, asset)
    let ready
    asset.ready = new Promise(resolve => { ready = resolve })
    pending.push(() => loadBuffer(audio, url).then(buffer => {
      if (trim) {
        const channels = Array.from({ length: buffer.numberOfChannels }, (_, i) => buffer.getChannelData(i))
        let peak = 0
        for (const channel of channels) for (const value of channel) peak = Math.max(peak, Math.abs(value))
        const first = Math.min(...channels.map(channel => {
          const index = channel.findIndex(value => Math.abs(value) >= peak * .03)
          return index < 0 ? buffer.length : index
        }))
        asset.offset = Math.max(0, first / buffer.sampleRate - .002)
      }
      if (preservePitch) {
        for (const speed of [1.25, 1.3, 2.6])
          asset.speeds.set(speed, compressTime(audio, buffer, speed))
      }
      asset.buffer = buffer
    }).catch(error => {
      assets.delete(key)
      console.warn('[FlowAudio] preload failed', url, String(error))
    }).finally(() => ready(Boolean(asset.buffer))))
    drain()
    return asset
  }

  function session(name) {
    const voices = new Set()
    let revision = 0
    function stop() {
      revision++
      for (const voice of voices) {
        voice.source.stop()
        voices.delete(voice)
      }
    }
    const scope = {
      activate() {
        active?.stop()
        active = scope
      },
      close() {
        stop()
        if (active === scope) active = null
      },
      stop,
      unlock(event) {
        if (active !== scope || !event?.isTrusted) return
        const audio = output()
        if (!audio || audio.state === 'running') return
        const attempt = audio.resume().then(() => {
          if (resume === attempt) console.info('[FlowAudio] unlocked', name, audio.state)
        }).catch(error => console.warn('[FlowAudio] unlock failed', error))
          .finally(() => { if (resume === attempt) resume = null })
        resume = attempt
      },
      preload: prepare,
      play(cue, played) {
        const startRevision = revision, requestedAt = performance.now()
        const asset = prepare(cue.url, cue.trim, cue.preservePitch)
        const start = () => {
          if (active !== scope || revision !== startRevision || document.hidden ||
              context?.state !== 'running' || !asset.buffer || voices.size >= 12) return false
          const source = context.createBufferSource()
          const gain = context.createGain()
          const compressed = asset.speeds.get(cue.pitch)
          source.buffer = compressed ?? asset.buffer
          source.playbackRate.value = compressed ? 1 : cue.pitch
          gain.gain.value = cue.volume
          source.connect(gain).connect(context.destination)
          const voice = { source, gain, level: cue.level }
          voices.add(voice)
          source.onended = () => {
            voices.delete(voice)
            source.disconnect()
            gain.disconnect()
          }
          source.start(0, asset.offset)
          played?.({ volume: cue.volume, offset: asset.offset, host: name, context: context.state })
          return true
        }
        if (context?.state === 'running') return start()
        // Only bridge the short gap between a trusted gesture and resume completing.
        if (resume && !cue.automatic) return resume.then(() => performance.now() - requestedAt < 100 && start())
        return false
      },
      volume(multiplier) {
        for (const { gain, level } of voices) gain.gain.value = Math.min(1, Math.max(0, level * multiplier))
      },
      tones(notes) {
        if (active !== scope || context?.state !== 'running') return false
        for (const [frequency, delay] of notes) {
          const source = context.createOscillator(), gain = context.createGain()
          const start = context.currentTime + delay
          source.frequency.value = frequency
          gain.gain.setValueAtTime(0, start)
          gain.gain.linearRampToValueAtTime(.066, start + .015)
          gain.gain.exponentialRampToValueAtTime(.0001, start + .58)
          source.connect(gain).connect(context.destination)
          const voice = { source, gain, level: .066 }
          voices.add(voice)
          source.onended = () => { voices.delete(voice); source.disconnect(); gain.disconnect() }
          source.start(start)
          source.stop(start + .6)
        }
        return true
      }
    }
    return scope
  }
  window.addEventListener('pagehide', () => active?.stop())
  document.addEventListener('visibilitychange', () => { if (document.hidden) active?.stop() })
  return { session, unlock: event => active?.unlock(event) }
}

// Overlap short grains to preserve the registered zoom cue's pitch at faster speeds.
function compressTime(context, input, speed) {
  const length = Math.ceil(input.length / speed)
  const result = context.createBuffer(input.numberOfChannels, length, input.sampleRate)
  const grain = Math.round(input.sampleRate * .024)
  const hop = Math.floor(grain / 2)
  for (let channel = 0; channel < input.numberOfChannels; channel++) {
    const source = input.getChannelData(channel), destination = result.getChannelData(channel)
    for (let time = -hop; time < length; time += hop) {
      const from = Math.round(time * speed)
      for (let i = Math.max(0, -time); i < grain && time + i < length; i++) {
        const weight = .5 - .5 * Math.cos(Math.PI * i / hop)
        destination[time + i] += (source[from + i] ?? 0) * weight
      }
    }
  }
  return result
}

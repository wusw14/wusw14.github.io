// Locally synthesised stereo rain, low water movement and intermittent drips.
export async function ambience() {
  const ctx = new AudioContext()
  await ctx.resume()
  const master = ctx.createGain()
  master.gain.value = 0
  master.connect(ctx.destination)
  const wet = ctx.createGain()
  wet.connect(master)
  const duration = 14
  const data = ctx.createBuffer(2, ctx.sampleRate * duration, ctx.sampleRate)
  for (let channel=0; channel<2; channel++) {
    const samples = data.getChannelData(channel)
    let low = 0, mid = 0
    for (let i=0; i<samples.length; i++) {
      const white = Math.random()*2 - 1
      low = low*.992 + white*.008
      mid = mid*.92 + white*.08
      const t = i/samples.length * Math.PI*2
      samples[i] = (low*2.8 + mid*.44 + white*.095)*(.84+.12*Math.sin(t*3+channel)+.04*Math.cos(t*7))
    }
  }
  const bed = ctx.createBufferSource()
  bed.buffer = data
  bed.loop = true
  bed.connect(wet)
  const lapping = ctx.createBiquadFilter()
  lapping.type = 'lowpass'
  lapping.frequency.value = 320
  bed.connect(lapping).connect(master)
  bed.start()
  const timer = setInterval(() => {
    if (ctx.state !== 'running' || master.gain.value < .001 || Math.random() < .28) return
    const drop = ctx.createOscillator()
    const gain = ctx.createGain()
    const pan = ctx.createStereoPanner()
    const t = ctx.currentTime + .35*Math.random()
    const pitch = 360 + Math.random()*900
    drop.frequency.setValueAtTime(pitch,t)
    drop.frequency.exponentialRampToValueAtTime(pitch*1.7,t+.055)
    gain.gain.setValueAtTime(0,t)
    gain.gain.linearRampToValueAtTime(.011+Math.random()*.032,t+.004)
    gain.gain.exponentialRampToValueAtTime(.0001,t+.092)
    pan.pan.value = Math.random()*1.7-.85
    drop.connect(gain).connect(pan).connect(master)
    drop.start(t)
    drop.stop(t+.1)
  }, 470)
  let sleep
  return {
    set(on, raining) {
      clearTimeout(sleep)
      if (on) ctx.resume()
      wet.gain.setTargetAtTime(raining ? .92 : 0,ctx.currentTime,.35)
      master.gain.setTargetAtTime(on ? .27 : 0,ctx.currentTime,.14)
      if (!on) sleep = setTimeout(() => ctx.suspend(), 900)
    },
    dispose() { clearInterval(timer); clearTimeout(sleep); ctx.close() }
  }
}

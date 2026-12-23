import { createLandscape } from './landscape.js'
import { ambience } from './audio.js'

const byId = id => document.getElementById(id)
const overlay = byId('overlay')
const poster = byId('poster')
const motion = byId('motion')
const rain = byId('rain')
const sound = byId('sound')
const full = byId('full')
const params = new URLSearchParams(location.search)
const embedded = params.has('background')
const key=params.get('scene')==='towpath'?'towpath':'canal'
if(key==='towpath') {
  document.title='烟雨江南 · 绍兴古纤道'
  document.querySelector('.inscription > span').innerHTML='绍兴<span class="dot">·</span>古纤道'
  document.querySelector('.inscription img').hidden=true
  byId('landscape').ariaLabel='绍兴古纤道，石堤和两岸灯火倒映在运河里'
}
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
let paused = reduced.matches, raining = params.get('rain') !== 'off'
let player, audioOn = false, scene, timeout

function notify(message) {
  const notice = byId('notice')
  notice.textContent = message
  notice.classList.add('visible')
  clearTimeout(timeout)
  timeout = setTimeout(() => notice.classList.remove('visible'), 2200)
}
function setPause(value) {
  paused = value
  motion.toggleAttribute('data-paused', paused)
  motion.ariaLabel = paused ? '播放动画' : '暂停动画'
  scene?.pause(paused)
}
function syncAudio() {
  player?.set(audioOn && !document.hidden, raining)
  sound.ariaPressed = String(audioOn)
  sound.ariaLabel = audioOn ? '关闭环境音' : '开启环境音'
}
function setRain(value) {
  raining = value
  rain.ariaLabel = raining ? '停雨' : '下雨'
  rain.ariaPressed = String(raining)
  byId('listen').textContent = raining ? '听雨' : '听水'
  scene?.rain(raining)
  syncAudio()
}

if (embedded) overlay.hidden = true
function toggleUI() {
  if (embedded) return
  overlay.inert = !overlay.inert
  if (overlay.inert) notify('轻触画面恢复界面')
}
byId('hide').onclick = toggleUI
byId('landscape').onclick = () => { if (overlay.inert && !scene.view.dragged()) toggleUI() }
motion.onclick = () => setPause(!paused)
rain.onclick = () => setRain(!raining)
sound.onclick = async () => {
  sound.disabled = true
  try {
    player ??= await ambience()
    audioOn = !audioOn
    syncAudio()
  } catch { notify('当前浏览器无法播放环境音') }
  finally { sound.disabled = false }
}
if (!document.fullscreenEnabled) full.hidden = true
full.onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  } catch { notify('当前浏览器无法切换全屏') }
}
document.addEventListener('fullscreenchange', () => {
  full.ariaLabel = document.fullscreenElement ? '退出全屏' : '进入全屏'
})
document.addEventListener('keydown', event => {
  if (embedded || event.repeat || event.ctrlKey || event.altKey || event.metaKey) return
  if (event.code === 'KeyH' || (event.code === 'Escape' && overlay.inert)) toggleUI()
  if (event.code === 'KeyF' && !full.hidden) full.click()
  if (event.code === 'Space' && event.target === document.body) setPause(!paused)
})
document.addEventListener('visibilitychange', syncAudio)
window.addEventListener('pagehide', event => { if (!event.persisted) player?.dispose() })
reduced.addEventListener('change', event => setPause(event.matches))
setPause(paused)
setRain(raining)

function darkTheme() {
  if (['light','dark'].includes(params.get('theme'))) return params.get('theme')==='dark'
  try {return JSON.parse(localStorage.getItem('yun-look'))?.dark ?? matchMedia('(prefers-color-scheme: dark)').matches}
  catch {return false}
}
window.addEventListener('storage',e=>{
  if(e.key==='yun-look') scene?.theme(darkTheme())
})
scene=createLandscape(byId('landscape'),poster,paused,raining,darkTheme())
scene.select(key)
if(scene.static) rain.hidden=motion.hidden=true
scene.view.enable(!embedded)
byId('minus').onclick=()=>scene.view.zoom(.8)
byId('plus').onclick=()=>scene.view.zoom(1.25)
byId('center').onclick=()=>scene.view.reset()
if(!embedded) notify(matchMedia('(pointer: coarse)').matches?'拖动查看 · 双指缩放':'鼠标拖动 · 滚轮缩放')

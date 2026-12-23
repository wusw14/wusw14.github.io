import * as THREE from 'three'
import lighting from './lighting.glsl?raw'
import townShader from './town.glsl?raw'
import waterShader from './water.glsl?raw'
import { createView } from './explore.js'
import { farBank, backEdge, frontEdge, portraitBank, portraitBack, portraitFront } from './towpath.js'
import { fallingRain } from './rain.js'

// Calibrated against the source plate. Coordinates below use a top-left origin.
const height = 1.65
const wideBank = [
  [0,680],[116,670],[265,661],[446,642],[570,624],[827,614],
  [856,608],[860,540],[955,541],[1057,556],[1061,598],[1092,607],
  [1180,616],[1280,637],[1327,646],[1344,659],[1460,685],[1640,709],[1672,723]
]

const tallBank = [
  [0,1114],[73,1086],[162,1028],[222,1009],[318,994],[420,983],
  [425,944],[514,947],[518,982],[591,994],[652,1011],[675,1026],
  [789,1045],[911,1062]
]

function shore(x, bank) {
  const i = x >= bank.at(-1)[0] ? bank.length-1 : Math.max(1, bank.findIndex(p => p[0] >= x))
  const [a,b] = bank[i-1], [c,d] = bank[i]
  return THREE.MathUtils.lerp(b, d, (x-a)/(c-a))
}

const smooth = THREE.MathUtils.smoothstep
function distance(x, y, edge, bankDepth, portrait) {
  if (portrait) {
    const canopy = 1-smooth(y, 325, 655)
    const tree = (1-smooth(x, 220, 370)) * (1-smooth(y, 690, 825))
    const span = smooth(x,410,427)*(1-smooth(x,515,526))*(1-smooth(y,875,888))
    const sky = smooth(x,180,350)*(1-smooth(x,610,760))*(1-smooth(y,770,838))
    let z = THREE.MathUtils.lerp(bankDepth, 21, span)
    z = THREE.MathUtils.lerp(z, 55, sky)
    z = THREE.MathUtils.lerp(z, 7.6, Math.max(tree, canopy))
    return z
  }
  const sky = 1 - smooth(y, 255, 310)
  const central = smooth(x, 530, 745) * (1 - smooth(x, 1180, 1330))
  const tree = (1 - smooth(x, 490, 750)) * (1 - smooth(y, 150, 320))
  const span = smooth(x, 845, 862) * (1 - smooth(x, 1056, 1073)) * (1 - smooth(y, 407, 427))
  const hull = smooth(x, 1310, 1390) * smooth(y, 495, 550)
  let z = THREE.MathUtils.lerp(bankDepth, 15.6, span)
  z = THREE.MathUtils.lerp(z, 52, central * sky)
  z = THREE.MathUtils.lerp(z, 5.6, tree)
  z = THREE.MathUtils.lerp(z, 9.3, hull)
  return THREE.MathUtils.lerp(z, bankDepth, smooth(y, edge - 24, edge))
}

// The towpath needs a second strip of land surrounded by two water surfaces.
// The outer vertices of adjacent meshes always share the same position.
function boundaries(x,layout) {
  const edge=shore(x,layout.bank)
  if (!layout.towpath) return [0,edge,layout.H]
  const back=layout.portrait?portraitBack:backEdge
  if (x < back[0][0]) return [0,edge,edge,edge,layout.H]
  const top=Math.max(edge,shore(x,back))
  return [0,edge,top,Math.max(top,shore(x,layout.portrait?portraitFront:frontEdge)),layout.H]
}

function makeGrid(strip, layout) {
  const { W, H, focal, horizon, portrait, towpath } = layout
  const water = strip % 2 === 1
  const nx = Math.ceil(W / 4)
  const ny = towpath ? [82,40,55,82][strip] : water ? 90 : 132
  const positions = [], coords = [], indices = []
  const borders = Array.from({length:nx+1},(_,i)=>boundaries(W*i/nx,layout))
  const depth = y=>focal*height/(y-horizon)
  for (let j=0; j<=ny; j++) {
    for (let i=0; i<=nx; i++) {
      const x = W * i / nx
      const top = borders[i][strip], bottom = borders[i][strip+1]
      const y = top + (bottom-top)*j/ny
      let z
      if (water) z=depth(y)
      else if (!towpath) z=distance(x,y,bottom,depth(bottom),portrait)
      else if (strip===0) {
        // Trees stand along the bank. Only the sky recedes beyond them.
        const skyline=portrait ? 530+235*smooth(x,90,290) : 170+190*smooth(x,145,530)
        z=THREE.MathUtils.lerp(70,depth(bottom),smooth(y,skyline-130,skyline))
      } else {
        // The slab spans the two waterlines, the pier face stays vertical.
        z=THREE.MathUtils.lerp(depth(top),depth(bottom),smooth(j/ny,0,.36))
      }
      const inside=Math.min(y-top,bottom-y)
      const margin=water ? (strip===1 && towpath ? inside : y-top) : (strip===2 ? -inside : y-bottom)
      positions.push((x-W/2)*z/focal, height + (horizon-y)*z/focal, -z)
      coords.push(x*z, y*z, z, margin*z)
      if (i<nx && j<ny) {
        const a = j*(nx+1)+i, b=a+nx+1
        indices.push(a,b,a+1,b,b+1,a+1)
      }
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('plate', new THREE.Float32BufferAttribute(coords, 4))
  geometry.setIndex(indices)
  return geometry
}

const vertexShader = `
  attribute vec4 plate;
  varying vec4 vPlate;
  varying vec3 vWorld;
  uniform float time;
  uniform bool tall;
  uniform bool towpath;
  void main() {
    vPlate = plate;
    vec3 p = position;
    #ifdef CANAL
      float openWater = smoothstep(0., 45., plate.w/plate.z);
      p.y += openWater * (.004*sin(p.z*6. + p.x*1.2 + time*1.7)
                        + .002*sin(p.z*10. - p.x*3. - time*2.1));
    #else
      vec2 px = plate.xy / plate.z;
      float willow = (1.-smoothstep(490.,575.,px.x)) * (1.-smoothstep(225.,340.,px.y));
      if (tall) willow = (1.-smoothstep(720.,815.,px.y)) * (1.-smoothstep(450.,720.,px.x)*smoothstep(315.,560.,px.y));
      if (towpath) {
        vec2 branch = tall ? (px-vec2(94.,815.))/vec2(47.,132.) : (px-vec2(205.,468.))/vec2(61.,154.);
        willow = .48*(1.-smoothstep(.35,1.,length(branch)));
      }
      willow *= smoothstep(0.,16.,-plate.w/plate.z);
      float breeze = sin(time*1.32 + px.x*.025 + px.y*.006) + .45*sin(time*2.3 - px.x*.013);
      p.x += .013*willow*breeze*smoothstep(0.,180.,px.y);
      float boat = smoothstep(1302.,1345.,px.x)*smoothstep(495.,540.,px.y)*smoothstep(0.,18.,-plate.w/plate.z);
      if (tall) boat = smoothstep(645.,670.,px.x)*(1.-smoothstep(846.,876.,px.x))*smoothstep(922.,962.,px.y)*smoothstep(0.,15.,-plate.w/plate.z);
      if (!towpath) p.y += .009*boat*sin(time*1.4 + px.x*.003);
    #endif
    vWorld = p;
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
  }
`

function noiseMap() {
  const bytes = new Uint8Array(256 * 256 * 4)
  for (let i = 0; i < bytes.length; i++) bytes[i] = Math.random() * 256
  const map = new THREE.DataTexture(bytes, 256, 256)
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.minFilter = map.magFilter = THREE.LinearFilter
  map.needsUpdate = true
  return map
}

// Each pair shares the annotated shoreline coordinates, in day / moon order.
const sources = {
  canal: {
    wide: ['./shaoxing-day.jpg','./shaoxing-moon.jpg'],
    tall: ['./portrait-day.jpg','./portrait-moon.jpg']
  },
  towpath: {
    wide: ['./towpath.jpg','./towpath-moon.jpg'],
    tall: ['./towpath-tall.jpg','./towpath-tall-moon.jpg']
  }
}

export function isLandscape(key) {
  return key==='canal' || key==='towpath'
}

// Keep only the current scene and orientation on the GPU.
export function createLandscape(root, poster, initialPause, initialRain, dark=false) {
  const media=matchMedia(root.querySelector('source').media)
  let pair
  function update() {
    const key=root.dataset.scene
    if(!isLandscape(key)) return
    pair=sources[key][media.matches?'tall':'wide']
    if (context) loadTheme(pair,Number(dark))
    else poster.src=pair[Number(dark)]
  }
  media.addEventListener('change',update)
  const select=key=>{
    if(!isLandscape(key) || key===root.dataset.scene) return
    root.dataset.scene=key
    update()
  }
  function theme(value) {
    if (dark===value) return
    dark=value
    update()
  }
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'low-power' })
  if (!context) {
    const view=createView(root,({left,top,spanX,zoom})=>{
      const k=root.clientWidth/spanX
      poster.style.cssText='width:'+poster.naturalWidth*k+'px;height:'+poster.naturalHeight*k+'px;left:'+(-left*k)+'px;top:'+(-top*k)+'px'
      showZoom(root,zoom)
    },()=>{})
    let previous
    poster.addEventListener('load',()=>{
      if (previous===pair) return view.resize()
      previous=pair
      view.scene({W:poster.naturalWidth,H:poster.naturalHeight,
        portrait:poster.naturalHeight>poster.naturalWidth,towpath:root.dataset.scene==='towpath'})
    })
    new ResizeObserver(view.resize).observe(root)
    return {static:true,select,view,pause(){},theme,rain(){}}
  }
  const renderer = new THREE.WebGLRenderer({ canvas, context })
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(44, 1, .1, 90)
  let layout, targetDusk=Number(dark)
  const rings = Array.from({length: 4}, () => new THREE.Vector3(0,0,-100))
  const uniforms = {
    daylight: { value: null }, moonlight: { value: null }, noiseMap: { value: noiseMap() },
    plateSize:{value:new THREE.Vector2()}, tall: { value: false }, towpath: {value:false}, dusk: { value: Number(dark) },
    time: { value: 0 }, rain: { value: Number(initialRain) }, rings: { value: rings }
  }
  const surfaces = [false,true,false,true].map(water => {
    const material = new THREE.ShaderMaterial({
      vertexShader, fragmentShader: lighting + (water ? waterShader : townShader),
      defines: water ? { CANAL: 1 } : {}, uniforms, side: THREE.DoubleSide
    })
    const mesh = new THREE.Mesh(new THREE.BufferGeometry(), material)
    mesh.visible=false
    scene.add(mesh)
    return mesh
  })
  scene.add(fallingRain(uniforms))
  root.append(canvas)
  let paused = initialPause, wet = initialRain, lost = false
  let request = 0, last = 0, nextRing = 0
  const look = new THREE.Vector2(), pointer = new THREE.Vector2()
  function draw() {
    if (!layout || !root.clientWidth || !root.clientHeight) return
    const t = uniforms.time.value
    const sway = layout.portrait ? .45 : 1
    camera.position.set(sway * (.042 * look.x + .014*Math.sin(t*.24)),
      height + sway * (.016*look.y + .006*Math.sin(t*.61)), -.036*sway*Math.sin(t*.19))
    renderer.render(scene, camera)
  }

  const view=createView(root,({left,top,spanX,spanY,zoom})=>{
    const {W,H,horizon}=layout
    camera.setViewOffset(W,H,left,top+H/2-horizon,spanX,spanY)
    showZoom(root,zoom)
    draw()
  },splash)
  function resize() {
    const w=root.clientWidth, h=root.clientHeight
    if(!w || !h || !layout) return
    renderer.setPixelRatio(Math.min(window.devicePixelRatio,2,Math.sqrt(3200000/(w*h))))
    renderer.setSize(w,h,false)
    view.resize()
  }

  // Only load the second exposure on demand. Keep the visible frame until
  // the requested image is ready, even on a rapid theme change or rotation.
  let textures=[], activePair, revision=0
  function loadTheme(requested, index) {
    const id=++revision
    if (requested===activePair && textures[index]) {
      setExposure(index)
      return
    }
    const image=layout ? new Image() : poster
    image.onload=()=>{
      image.onload=null
      if (revision!==id) return
      const texture=new THREE.Texture(image)
      texture.needsUpdate=true
      const changed=activePair!==requested
      if (changed) {
        textures.forEach(old=>old.dispose())
        textures=[]
        activePair=requested
      }
      textures[index]=texture
      uniforms.daylight.value=textures[0] ?? texture
      uniforms.moonlight.value=textures[1] ?? texture
      if (changed) {
        targetDusk=uniforms.dusk.value=index
        usePlate(texture.image)
      } else setExposure(index)
    }
    image.src=requested[index]
  }
  function setExposure(index) {
    targetDusk=index
    if (paused) { uniforms.dusk.value=index; draw() }
  }
  function usePlate(image) {
    const towpath = root.dataset.scene==='towpath'
    const portrait = image.naturalHeight > image.naturalWidth
    layout = {
      portrait, towpath, W: image.naturalWidth, H: image.naturalHeight,
      focal: portrait ? 1140 : 1190, horizon: towpath ? (portrait?807:436) : (portrait?895:485),
      bank: towpath ? (portrait?portraitBank:farBank) : (portrait?tallBank:wideBank)
    }
    camera.fov = THREE.MathUtils.radToDeg(2*Math.atan(layout.H/2/layout.focal))
    uniforms.tall.value = portrait
    uniforms.towpath.value = towpath
    uniforms.plateSize.value.set(layout.W,layout.H)
    surfaces.forEach((mesh,i) => {
      mesh.geometry.dispose()
      mesh.visible=towpath || i<2
      mesh.geometry=mesh.visible?makeGrid(i,layout):new THREE.BufferGeometry()
    })
    rings.forEach(r => r.z = -100)
    canvas.hidden=false
    view.scene(layout)
    resize()
    schedule()
  }

  function tick(now) {
    request = requestAnimationFrame(tick)
    const elapsed = now - last
    const frame = 1000/30
    if (elapsed < frame - .5) return
    const advanced = frame * Math.floor((elapsed + .5) / frame)
    last += advanced
    const dt = Math.min(.1, advanced/1000)
    uniforms.time.value += dt
    uniforms.dusk.value = THREE.MathUtils.damp(uniforms.dusk.value, targetDusk, 7, dt)
    uniforms.rain.value = THREE.MathUtils.damp(uniforms.rain.value, wet ? 1 : 0, 3, dt)
    look.lerp(pointer, 1 - Math.exp(-dt * 2.7))
    draw()
  }
  function schedule() {
    cancelAnimationFrame(request)
    if (layout && !paused && !lost && !document.hidden) {
      last = performance.now()
      request = requestAnimationFrame(tick)
    }
  }
  const observer = new ResizeObserver(resize)
  observer.observe(root)
  document.addEventListener('visibilitychange', schedule)
  canvas.addEventListener('webglcontextlost', e => {
    e.preventDefault()
    lost = canvas.hidden = true
    schedule()
  })
  canvas.addEventListener('webglcontextrestored', () => {
    lost = canvas.hidden = false
    resize()
    schedule()
  })
  canvas.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return
    pointer.set(e.offsetX/root.clientWidth*2-1, 1-e.offsetY/root.clientHeight*2)
  })
  canvas.addEventListener('pointerleave', () => pointer.set(0, 0))
  const ray = new THREE.Raycaster(), waterPlane = new THREE.Plane(new THREE.Vector3(0,1,0))
  function splash({x,y}) {
    if(paused || !layout) return
    ray.setFromCamera(new THREE.Vector2(2*x/root.clientWidth-1, 1-2*y/root.clientHeight),camera)
    const p=ray.ray.intersectPlane(waterPlane,new THREE.Vector3())
    if(!p) return
    const {W,focal,horizon}=layout
    const px=W/2-focal*p.x/p.z, py=horizon-focal*height/p.z
    const edges=boundaries(px,layout)
    if(!edges.some((edge,i)=>i%2===1 && py>=edge && py<=edges[i+1])) return
    rings[nextRing].set(p.x, p.z, uniforms.time.value)
    nextRing = (nextRing + 1) % rings.length
  }
  canvas.hidden=true
  return {
    select, view, theme,
    pause(value) {
      paused = value
      if (paused && uniforms.dusk.value !== targetDusk) {
        uniforms.dusk.value = targetDusk
        draw()
      }
      schedule()
    },
    rain(value) {
      wet = value
      if (paused) { uniforms.rain.value = wet ? 1 : 0; draw() }
    }
  }
}

function showZoom(root,zoom) {
  const label=root.parentElement.querySelector('[data-zoom]')
  const value=Math.round(zoom*100)+'%'
  if(label && label.textContent!==value) label.textContent=value
}

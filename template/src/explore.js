// Coordinates here refer to the original projection, not device pixels. Keeping
// this state separate from the animation clock allows navigation while paused.
export function createView(root, onChange, onTap) {
  let zoom = 1, x = 0, y = 0, enabled = false, moved = false
  let width, height, scale, spanX, spanY, limitX, limitY, portrait, towpath
  const touches = new Map()
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))
  const measure = () => {
    const [a,b] = touches.values()
    if (!b) return a
    return {x:(a.x+b.x)/2, y:(a.y+b.y)/2, distance:Math.hypot(a.x-b.x, a.y-b.y)}
  }
  function refresh() {
    if (!width || !root.clientWidth || !root.clientHeight) return
    const w=root.clientWidth, h=root.clientHeight
    // Reserve a small overscan for wind and the camera's natural motion.
    const base=Math.max(w/width,h/height)
    const guard=portrait ? .027 : .019
    scale=base*zoom/(1-2*guard)
    // Portrait headers reserve space under the social links. The full-screen
    // viewer and embeds always use their normal cover scale.
    const phoneHeader=portrait && !enabled && root.id==='scenery' && w<=540
    const moonY=towpath ? 635 : 571
    const moonScreenY=h-205
    if (phoneHeader) scale=Math.max(scale,moonScreenY/(moonY-height*guard))
    spanX=w/scale
    spanY=h/scale
    limitX=Math.max(0,width*(.5-guard)-spanX/2)
    limitY=Math.max(0,height*(.5-guard)-spanY/2)
    x=clamp(x,-limitX,limitX)
    y=clamp(y,-limitY,limitY)
    const startX=towpath ? .10 : .14
    // Keep the moon and the stonework in the same crop, even in a wide banner.
    const centerY=(height-spanY)/2
    const startY=phoneHeader ? clamp(moonY-moonScreenY/scale,centerY-limitY,centerY+limitY)
      : portrait ? centerY : Math.min(centerY+.04*limitY,towpath?220:132)
    onChange({
      left:(width-spanX)/2+(enabled?x:startX*limitX),
      top:enabled ? centerY+y : startY,
      spanX, spanY, zoom, enabled
    })
  }
  function adjust(factor, point={x:root.clientWidth/2,y:root.clientHeight/2}, previous=point) {
    if(!enabled || !scale) return
    const next=clamp(zoom*factor,1,4)
    const ratio=zoom/next
    // Keep the world point under the cursor (or the pinch midpoint) stationary.
    x+=(previous.x-point.x+(point.x-root.clientWidth/2)*(1-ratio))/scale
    y+=(previous.y-point.y+(point.y-root.clientHeight/2)*(1-ratio))/scale
    zoom=next
    refresh()
  }
  function reset(value=1) {
    zoom=value
    x=y=0
    refresh()
  }
  function point(event) {
    const box=root.getBoundingClientRect()
    return {x:event.clientX-box.left,y:event.clientY-box.top}
  }
  let origin
  root.addEventListener('pointerdown',event=>{
    if(event.button!==0 || touches.size>=2) return
    if(!enabled) {onTap(point(event));return}
    if(!touches.size) {origin=point(event);moved=false}
    else moved=true
    touches.set(event.pointerId,point(event))
    root.setPointerCapture(event.pointerId)
    root.classList.add('grabbing')
  })
  root.addEventListener('pointermove',event=>{
    if(!touches.has(event.pointerId)) return
    const before=measure(), now=point(event)
    if(!moved && Math.hypot(now.x-origin.x,now.y-origin.y)<4) return
    moved=true
    touches.set(event.pointerId,now)
    const after=measure()
    adjust(before.distance?after.distance/before.distance:1,after,before)
  })
  function release(event) {
    if(!touches.delete(event.pointerId)) return
    if(!touches.size) {
      root.classList.remove('grabbing')
      if(!moved && event.type==='pointerup') onTap(point(event))
    }
  }
  for(const type of ['pointerup','pointercancel','lostpointercapture']) root.addEventListener(type,release)
  root.addEventListener('wheel',event=>{
    if(!enabled) return
    event.preventDefault()
    const unit=[1,16,root.clientHeight][event.deltaMode] || 1
    adjust(Math.exp(-clamp(event.deltaY*unit,-360,360)*.0017),point(event))
  },{passive:false})
  root.addEventListener('dblclick',event=>{
    if(enabled) zoom>1.5 ? reset() : adjust(2,point(event))
  })
  window.addEventListener('keydown',e=>{
    if(!enabled || !scale || e.ctrlKey || e.altKey || e.metaKey) return
    const step=60/scale
    switch(e.key){
      case 'ArrowLeft':x-=step;break
      case 'ArrowRight':x+=step;break
      case 'ArrowUp':y-=step;break
      case 'ArrowDown':y+=step;break
      case '+':case '=':adjust(1.25);break
      case '-':adjust(.8);break
      case '0':reset();break
      default:return
    }
    e.preventDefault()
    refresh()
  })
  return {
    scene(layout) {
      width=layout.W; height=layout.H; portrait=layout.portrait; towpath=layout.towpath
      x=y=0
      refresh()
    },
    resize: refresh,
    enable(value) {
      enabled=value
      touches.clear()
      root.classList.remove('grabbing')
      root.classList.toggle('explore',enabled)
      reset(enabled?1.16:1)
    },
    zoom:adjust,
    reset:()=>reset(),
    dragged:()=>moved
  }
}

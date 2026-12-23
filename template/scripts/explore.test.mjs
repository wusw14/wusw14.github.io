import test from 'node:test'
import assert from 'node:assert/strict'
import {createView} from '../src/explore.js'

test('cursor zoom stays anchored and drag stays inside the projection', t=>{
  const listeners={}
  const root={
    clientWidth:1280,clientHeight:720,
    getBoundingClientRect:()=>({left:0,top:0}),
    addEventListener:(type,handler)=>listeners[type]=handler,
    classList:{remove(){},toggle(){},add(){}},setPointerCapture(){}
  }
  globalThis.window={addEventListener:()=>{}}
  t.after(()=>{delete globalThis.window})
  let frame, taps=0
  const view=createView(root,state=>{frame=state},()=>taps++)
  view.scene({W:1672,H:941})
  const event={clientX:820,clientY:330,button:0,pointerId:1,deltaY:-210,preventDefault(){}}
  listeners.wheel(event)
  assert.equal(frame.zoom,1)
  view.enable(true)
  const anchor=()=>frame.left+frame.spanX*event.clientX/root.clientWidth
  const initial=anchor()
  listeners.wheel(event)
  assert(frame.zoom>1.16)
  assert(Math.abs(anchor()-initial)<1e-6)
  view.zoom(100)
  assert.equal(frame.zoom,4)
  listeners.pointerdown(event)
  for(const coordinate of [-10000,10000]){
    listeners.pointermove({...event,clientX:coordinate,clientY:coordinate})
    assert(frame.left>0 && frame.top>0)
    assert(frame.left+frame.spanX<1672 && frame.top+frame.spanY<941)
  }
  listeners.pointerup({...event,type:'pointerup'})
  assert.equal(taps,0)
  view.enable(false)
  assert.equal(frame.zoom,1)
})

test('home banners keep the moon inside the crop and below mobile profile links', t=>{
  globalThis.window={addEventListener(){}}
  t.after(()=>{delete globalThis.window})
  for (const [clientWidth,clientHeight] of [[360,500],[390,472],[1280,444],[1920,565]]) {
    const portrait=clientWidth<=540
    const root={id:'scenery',clientWidth,clientHeight,addEventListener(){}}
    for (const towpath of [false,true]) {
      let frame
      const view=createView(root,state=>{frame=state},()=>{})
      const [W,H,moonY]=portrait ? (towpath?[941,1672,635]:[911,1726,571])
        : (towpath?[1670,941,283]:[1672,941,194])
      view.scene({W,H,portrait,towpath})
      assert(frame.top>0 && frame.top+frame.spanY<H)
      assert(frame.top+24<moonY && moonY+24<frame.top+frame.spanY)
      if (portrait) assert((moonY-frame.top)*clientHeight/frame.spanY>clientHeight-237+20)
    }
  }
})

import React from 'react'

// Alpha texture of the five labels. Outside the capsule the UV mapping is identity.
const fragment = `
precision highp float;
uniform sampler2D labels;
uniform vec2 size, center, halfBox;
uniform vec3 ink;
uniform float lift, ratio;
float sampleMask(vec2 p){
  return texture2D(labels, p / size).a;
}
void main(){
  vec2 p = vec2(gl_FragCoord.x, size.y * ratio - gl_FragCoord.y) / ratio;
  vec2 q = p - center;
  float r = min(halfBox.x,halfBox.y);
  vec2 v = q - clamp(q,vec2(r)-halfBox,halfBox-vec2(r));
  float d = r-length(v);
  vec3 mask;
  if (d < 0. || lift < .001) {
    mask=vec3(sampleMask(p));
  } else {
    vec2 n=v/max(length(v),.001);
    float cap=smoothstep(.12,.95,abs(n.x));
    float edge=1.-smoothstep(0.,r*.33,d);
    float lens=edge*edge*lift;
    vec2 src=center+q/(1.+.19*lift);
    vec2 bend=n*vec2(1.,.62)*r*lens*mix(.018,.40,cap);
    vec2 split=bend*.082*cap;
    mask=vec3(sampleMask(src-bend-split),sampleMask(src-bend),sampleMask(src-bend+split));
  }
  float a=max(mask.r,max(mask.g,mask.b));
  gl_FragColor=vec4(ink*mask,a);
}`
function optics(canvas,root,buttons){
 const gl=canvas.getContext('webgl',{alpha:true,antialias:false,depth:false,premultipliedAlpha:true})
 if(!gl)return
 const program=gl.createProgram()
 function attach(type,source){
  const shader=gl.createShader(type)
  gl.shaderSource(shader,source)
  gl.compileShader(shader)
  gl.attachShader(program,shader)
  gl.deleteShader(shader)
 }
 attach(gl.VERTEX_SHADER,'attribute vec2 pos;void main(){gl_Position=vec4(pos,0.,1.);}')
 attach(gl.FRAGMENT_SHADER,fragment)
 gl.linkProgram(program)
 if(!gl.getProgramParameter(program,gl.LINK_STATUS)){gl.deleteProgram(program);return}
 const buffer=gl.createBuffer(),texture=gl.createTexture()
 gl.useProgram(program)
 gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
 gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW)
 const pos=gl.getAttribLocation(program,'pos')
 gl.enableVertexAttribArray(pos)
 gl.vertexAttribPointer(pos,2,gl.FLOAT,false,0,0)
 gl.bindTexture(gl.TEXTURE_2D,texture)
 for(const key of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,key,gl.CLAMP_TO_EDGE)
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
 const loc=k=>gl.getUniformLocation(program,k)
 const center=loc('center'),half=loc('halfBox'),lift=loc('lift')
 return {
  refresh(){
   const box=root.getBoundingClientRect(),scale=Math.min(devicePixelRatio,2)
   const source=document.createElement('canvas')
   canvas.width=source.width=Math.round(box.width*scale)
   canvas.height=source.height=Math.round(box.height*scale)
   const ctx=source.getContext('2d')
   ctx.scale(scale,scale)
   for(const button of buttons){
    const svg=button.querySelector('svg'),label=button.lastElementChild
    const a=svg.getBoundingClientRect(),b=label.getBoundingClientRect(),style=getComputedStyle(label)
    ctx.save()
    ctx.translate(a.x-box.x,a.y-box.y)
    ctx.scale(a.width/24,a.height/24)
    ctx.lineWidth=parseFloat(getComputedStyle(svg).strokeWidth)
    ctx.lineJoin=ctx.lineCap='round'
    ctx.stroke(new Path2D(svg.querySelector('path').getAttribute('d')))
    ctx.restore()
    ctx.font=style.fontWeight+' '+style.fontSize+' '+style.fontFamily
    ctx.textAlign='center'
    ctx.textBaseline='middle'
    ctx.fillText(label.textContent,b.x-box.x+b.width/2,b.y-box.y+b.height/2+.5,b.width)
   }
   gl.viewport(0,0,canvas.width,canvas.height)
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source)
   gl.uniform2f(loc('size'),canvas.width/scale,canvas.height/scale)
   gl.uniform1f(loc('ratio'),scale)
   const rgb=getComputedStyle(buttons[0]).color.match(/[\d.]+/g)
   gl.uniform3f(loc('ink'),rgb[0]/255,rgb[1]/255,rgb[2]/255)
  },
  draw(x,y,w,h,t){
   if(gl.isContextLost())return false
   gl.uniform2f(center,x,y)
   gl.uniform2f(half,w/2,h/2)
   gl.uniform1f(lift,t)
   gl.drawArrays(gl.TRIANGLES,0,3)
   return true
  },
  dispose(){gl.deleteTexture(texture);gl.deleteBuffer(buffer);gl.deleteProgram(program)}
 }
}

// Exact damped oscillator integration. A new target retains the current velocity.
function advance(state,target,frequency,damping,dt){
 const k=frequency*damping,w=Math.sqrt(frequency*frequency-k*k)
 const a=state.x-target,b=(state.v+k*a)/w
 const decay=Math.exp(-k*dt),sin=Math.sin(w*dt),cos=Math.cos(w*dt)
 const delta=decay*(a*cos+b*sin)
 state.x=target+delta
 state.v=decay*w*(b*cos-a*sin)-k*delta
 if(Math.abs(delta)<.0006 && Math.abs(state.v)<.012){state.x=target;state.v=0}
}
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b))
function install(root,index){
 const buttons=Array.from(root.querySelectorAll('button')) as HTMLButtonElement[]
 const canvas=root.querySelector('canvas'),pill=root.querySelector('i')
 const surface=root.querySelector('.dock-surface'),rim=pill.firstElementChild,fill=pill.lastElementChild
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 const x={x:index,v:0},lift={x:0,v:0}
 // A separate horizontal spring carries the release through the destination.
 const sway={x:0,v:0}
 let impulse=0,viewport=0,previousLift=-1
 let warmFrame=0
 let selected=index,goal=index,frame=0,last=0,until=0,gesture=null,ignoreClick=0
 let start=0,step=1,y=0,height=0,box,dirty=true,renderer
 function measure(){
  box=root.getBoundingClientRect()
  const a=buttons[0].getBoundingClientRect(),b=buttons[1].getBoundingClientRect()
  start=a.left-box.left+a.width/2
  step=b.left-a.left
  y=a.top-box.top+a.height/2
  height=a.height
  viewport=innerWidth
  pill.style.width=step*1.105+'px'
  pill.style.height=height+'px'
  dirty=true
 }
 // Prepare the texture after layout, before the next navigation event.
 function prepare(){
  if(!renderer || warmFrame || reduced.matches)return
  warmFrame=requestAnimationFrame(()=>{
   warmFrame=0
   if(!dirty || !box.width)return
   renderer.refresh()
   dirty=false
   if(!frame && !lift.x)renderer.draw(start+step*selected,y,step,height,0)
  })
 }
 function paint(){
  const t=clamp((lift.x-.025)/.975,0,1),stretch=Math.min(.045,Math.abs(x.v)*.002)*t
  const w=step*(1.105+.25*lift.x+stretch),h=height*(1+.35*lift.x-stretch*.45)
  const cx=clamp(start+step*(x.x+sway.x),w/2-box.left+1,viewport-box.left-w/2-1)
  pill.style.transform='translate3d('+(cx-w/2)+'px,'+(y-h/2)+'px,0) scale('+w/(step*1.105)+','+h/height+')'
  if(t!==previousLift){
   previousLift=t
   surface.style.transform='scale('+(1+.032*t)+','+(1+.055*t)+')'
   rim.style.opacity=String(t)
   fill.style.opacity=String(1-t)
  }
  let drawn=false
  if(t>.026 && renderer){
   if(dirty){renderer.refresh();dirty=false}
   drawn=renderer.draw(cx,y,w,h,t)
  }
  root.toggleAttribute('data-optical',drawn)
 }
 function tick(now){
  frame=0
  const dt=Math.max(0,Math.min(.064,(now-last)/1000))
  if(!dt){frame=requestAnimationFrame(tick);return}
  last=now
  const drag=gesture?.drag
  advance(x,goal,drag ? 52 : 21,drag ? .975 : .91,dt)
  const open=gesture?.open || now<until || Math.abs(goal-x.x)>.19
  if(!open && impulse){
   sway.v+=impulse
   impulse=0
  }
  advance(sway,0,drag ? 42 : 10.8,drag ? .93 : .49,dt)
  if(Math.abs(sway.x)*step<.08 && Math.abs(sway.v)*step<1)sway.x=sway.v=0
  advance(lift,open?1:0,open ? 39 : 29,open ? .82 : .94,dt)
  paint()
  if(x.v || sway.v || lift.v || now<until)frame=requestAnimationFrame(tick)
 }
 function wake(){
  if(reduced.matches){
   cancelAnimationFrame(frame);frame=0;until=0
   sway.x=sway.v=impulse=0;x.x=goal;x.v=lift.v=lift.x=0;paint();return
  }
  if(!frame){last=performance.now();frame=requestAnimationFrame(tick)}
 }
 function select(i){
  if(i===selected)return
  const travel=i-selected
  // Bound the overshoot for long jumps, preserving direction across interruptions.
  impulse=Math.sign(travel)*Math.min(2.42,1.08+.45*Math.abs(travel))
  selected=goal=i
  until=performance.now()+178
  wake()
 }
 const at=e=>clamp((e.clientX-box.left-start)/step,0,buttons.length-1)
 function down(e){
  if(gesture || e.button!==0 || !e.isPrimary)return
  const button=e.target.closest('button')
  if(!button)return
  x.x+=sway.x;x.v+=sway.v
  sway.x=sway.v=impulse=0
  ignoreClick=0
  const i=buttons.indexOf(button)
  gesture={id:e.pointerId,from:e.clientX,open:i===selected,drag:false,button}
  if(e.isTrusted)button.setPointerCapture(e.pointerId)
  if(gesture.open){goal=selected;wake()}
  else gesture.timer=setTimeout(()=>{
   gesture.open=true;goal=i;wake()
  },110)
 }
 function move(e){
  if(gesture?.id!==e.pointerId)return
  if(!gesture.drag && Math.abs(e.clientX-gesture.from)<4)return
  clearTimeout(gesture.timer)
  gesture.drag=gesture.open=true
  goal=at(e);wake()
 }
 function finish(e){
  if(!gesture || (e.pointerId!=null && gesture.id!==e.pointerId))return
  const g=gesture
  clearTimeout(g.timer);gesture=null
  goal=selected
  if(g.drag && e.type==='pointerup'){
   ignoreClick=performance.now()+450
   const dest=Math.round(at(e))
   if(dest!==selected)buttons[dest].click()
   until=0
   const velocity=x.v+(dest-x.x)*3
   if(Math.abs(velocity)>.15)impulse=clamp(velocity*.65,-1.85,1.85)
  }
  wake()
 }
 function click(e){
  if(e.detail && performance.now()<ignoreClick){e.stopPropagation();e.preventDefault()}
 }
 function resize(){measure();prepare();paint()}
 function lost(e){e.preventDefault();root.removeAttribute('data-optical')}
 function restore(){renderer=optics(canvas,root,buttons);dirty=true;prepare();paint()}
 const observer=new ResizeObserver(resize)
 const theme=new MutationObserver(()=>{dirty=true;prepare();paint()})
 const host=root.closest('.tracker-v2')
 if(host)theme.observe(host,{attributes:true,attributeFilter:['class']})
 measure();paint()
 renderer=optics(canvas,root,buttons)
 observer.observe(root)
 const abort=new AbortController()
 const on=(el,key,fn,capture=false)=>el.addEventListener(key,fn,{signal:abort.signal,capture})
 on(root,'pointerdown',down);on(root,'pointermove',move)
 for(const key of ['pointerup','pointercancel','lostpointercapture'])on(root,key,finish)
 on(window,'blur',finish);on(root.parentElement,'click',click,true)
 on(canvas,'webglcontextlost',lost);on(canvas,'webglcontextrestored',restore)
 on(reduced,'change',wake)
 return {select,dispose(){
  cancelAnimationFrame(warmFrame)
  abort.abort();observer.disconnect();theme.disconnect()
  cancelAnimationFrame(frame);clearTimeout(gesture?.timer);renderer?.dispose()
 }}
}
export function Dock({items,value,onValueChange}){
 const ref=React.useRef(null),engine=React.useRef(null)
 const index=Math.max(0,items.findIndex(i=>i.value===value))
 React.useLayoutEffect(()=>{
  const instance=engine.current=install(ref.current,index)
  return ()=>instance.dispose()
 },[])
 React.useLayoutEffect(()=>engine.current.select(index),[index])
 return <div ref={ref} className="main-navigation dock" role="radiogroup" aria-label="Разделы" aria-orientation="horizontal">
  <div className="dock-surface" aria-hidden="true"/><i aria-hidden="true"><b/><b/></i><canvas aria-hidden="true"/>
  {items.map(({label,icon,value:key},i)=><button type="button" key={key} role="radio" aria-label={label} aria-checked={i===index} tabIndex={i===index?0:-1}
   onClick={()=>{if(index!==i)onValueChange(key)}}
   onKeyDown={e=>{
    const j=({ArrowRight:i+1,ArrowLeft:i-1,Home:0,End:items.length-1})[e.key]
    if(j==null)return
    e.preventDefault()
    const next=(j+items.length)%items.length
    ref.current.querySelectorAll('button')[next].focus()
    onValueChange(items[next].value)
   }}>{icon}<span>{label}</span></button>)}
 </div>
}

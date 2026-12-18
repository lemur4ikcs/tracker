import React from 'react'

// Alpha texture of the visible labels. Outside the capsule the UV mapping is identity.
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
  // Most fragments belong to untouched labels outside the lens.
  if (abs(q.x)>halfBox.x || abs(q.y)>halfBox.y || lift<.001) {
    float a=sampleMask(p);
    gl_FragColor=vec4(ink*a,a);
    return;
  }
  float r = min(halfBox.x,halfBox.y);
  vec2 v = q - clamp(q,vec2(r)-halfBox,halfBox-vec2(r));
  float radial = length(v);
  float d = r-radial;
  vec3 mask;
  if (d < 0.) {
    mask=vec3(sampleMask(p));
  } else {
    vec2 n=v/max(radial,.001);
    float cap=smoothstep(.12,.95,abs(n.x));
    float edge=1.-smoothstep(0.,r*.33,d);
    float lens=edge*edge*lift;
    vec2 src=center+q/(1.+.15*lift);
    vec2 bend=n*vec2(1.,.55)*r*lens*mix(.012,.36,cap);
    // A hard change in sample position at the rim cuts through glyphs
    // and repeats their edges. Join the stationary pixels continuously.
    #ifdef BOTTOM_DOCK
    float inside=smoothstep(0.,r*.72,d);
    src=mix(p,src,inside);
    bend*=inside;
    #endif
    vec2 split=bend*.068*cap;
    mask=cap < .001 || edge < .001 ? vec3(sampleMask(src-bend)) : vec3(sampleMask(src-bend-split),sampleMask(src-bend),sampleMask(src-bend+split));
  }
  float a=max(mask.r,max(mask.g,mask.b));
  gl_FragColor=vec4(ink*mask,a);
}`
// Keep at most one pair of secondary lenses warm across route changes.
// The pooled shader owns only its canvas. It never retains React or a page.
const spareLenses: {canvas:HTMLCanvasElement,renderer:ReturnType<typeof optics>}[]=[]
function optics(canvas){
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
 attach(gl.FRAGMENT_SHADER,canvas.parentElement?.classList.contains('dock')
  ? '#define BOTTOM_DOCK\n'+fragment : fragment)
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
  valid:()=>!gl.isContextLost(),
  refresh(root,buttons){
   const box=root.getBoundingClientRect(),scale=Math.min(devicePixelRatio,2)
   const source=document.createElement('canvas')
   source.width=Math.round(box.width*scale)
   source.height=Math.round(box.height*scale)
   if(canvas.width!==source.width)canvas.width=source.width
   if(canvas.height!==source.height)canvas.height=source.height
   const ctx=source.getContext('2d')
   ctx.scale(scale,scale)
   for(const button of buttons){
    const svg=button.querySelector('svg'),label=button.lastElementChild
    const b=label.getBoundingClientRect(),style=getComputedStyle(label)
    if(svg?.querySelector('path')){
     const a=svg.getBoundingClientRect()
     ctx.save()
     ctx.translate(a.x-box.x,a.y-box.y)
     ctx.scale(a.width/24,a.height/24)
     ctx.lineWidth=parseFloat(getComputedStyle(svg).strokeWidth)
     ctx.lineJoin=ctx.lineCap='round'
     ctx.stroke(new Path2D(svg.querySelector('path').getAttribute('d')))
     ctx.restore()
    }
    ctx.font=style.fontWeight+' '+style.fontSize+' '+style.fontFamily
    if('letterSpacing' in ctx)ctx.letterSpacing=style.letterSpacing==='normal'?'0px':style.letterSpacing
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
  dispose(){gl.deleteTexture(texture);gl.deleteBuffer(buffer);gl.deleteProgram(program)
   if(!canvas.closest('.dock'))gl.getExtension('WEBGL_lose_context')?.loseContext()
  }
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
// Medians of 17 taps, mirrored into the direction of travel. Every pair
// is [trailing, leading] in percent of resting width at 30 Hz, starting
// at frame 9. The 4-step route uses the longest observed (3-step) curve.
const edges=[
 [-0.15,2.44, 4.65,1.44, 6.58,0.73, 6.99,0.25, 6.91,0.02, 6.20,-0.32, 5.31,-0.33, 4.31,-0.57, 3.38,-0.67, 2.28,-0.67, 1.71,-0.64, 1.03,-0.61, 0.36,-0.51, 0.07,-0.49, -0.01,-0.49, -0.23,-0.54, -0.05,-0.66, -0.05,-0.66, -0.04,-0.67, -0.05,-0.64, -0.02,-0.11, 0,0],
 [2.18,1.83, 8.40,1.64, 12.83,0.98, 13.51,0.69, 13.36,0.42, 11.79,0.40, 10.50,0.40, 8.46,0.15, 6.33,-0.30, 4.50,-0.25, 2.59,-0.08, 1.82,0.09, 1.03,0.25, 0.62,0.25, 0.45,0.25, 0.22,0.06, 0.22,-0.01, 0.27,-0.01, 0.34,-0.02, 0.41,-0.02, -0.08,-0.02, 0,0],
 [2.35,1.62, 9.46,2.30, 14.99,1.61, 17.66,1.00, 17.78,0.25, 16.42,-0.03, 13.85,-0.09, 11.30,-0.25, 9.13,-0.27, 6.33,-0.27, 4.13,0.02, 2.39,0.25, 1.23,0.42, 0.57,0.42, 0.12,0.30, -0.15,0.08, -0.07,0.05, -0.07,-0.18, -0.00,-0.26, 0.09,-0.26, -0.05,-0.26, 0,0]
]
// Cubic interpolation in elapsed time, independent of display refresh rate.
function edgeAt(row,side,time){
 const frame=Math.floor(time),u=time-frame
 const at=i=>row[2*clamp(i,0,row.length/2-1)+side]
 const a=at(frame-1),b=at(frame),c=at(frame+1),d=at(frame+2)
 return (b+.5*u*(c-a+u*(2*a-5*b+4*c-d+u*(3*(b-c)+d-a))))/100
}
// Both axes and the optical envelope share a 30 Hz timeline.
// Position in tab intervals, width and height in resting-lens units.
// Estimates from the adjacent and multi-tab runs, sampled every 1/30 s.
const restingWidth=1.13
const slide=[0,.112,.302,.493,.666,.797,.892,.958,.99,1]
const farSlide=[0,.151,.325,.504,.687,.819,.916,.961,.989,1]
const reach=[0,.052,.113,.155,.171,.179,.182,.168,.126,.069,.008,-.06]
const farReach=[0,.076,.172,.224,.248,.251,.231,.182,.114,.039,-.049,-.118]
// Refraction peaks as the leading edge crosses the next icon.
const refraction=[0,.09,.55,.88,.98,1,.91,.77,.43,.17,.085,.032,0]
const farRefraction=[0,.15,.33,.62,.94,1,.94,.71,.41,.19,.12,.08,.04,0]
// Scale only expansion above the resting size, preserving the measured rebound.
const expansion=.8
const horizontalGain=.25*expansion
const verticalGain=.35*expansion
const opening=[0,.044,.156,.356,.644,.808,.86,.835,.704,.484,.269,.108,.032,.006,0]
const farOpening=[0,.04,.104,.235,.432,.604,.695,.702,.587,.401,.224,.097,.03,.006,0]
// The dark capsule stays taller after the glass has faded. Ratios relative
// to resting height, beginning at frame 7, shared with the compositor.
const heightReturn=[0,.012,.038,.071,.103,.117,.11,.096,.082,.069,.056,.043,.031,.021,.012,.006,.002,0]
const residualHeight=f=>profile(heightReturn,Math.max(0,f-7))
function profile(values:number[],time:number){
 const i=Math.floor(time),u=time-i
 const at=j=>values[clamp(j,0,values.length-1)]
 const a=at(i),b=at(i+1)
 const slope=j=>{
  const l=at(j)-at(j-1),r=at(j+1)-at(j)
  return l*r>0 ? 2*l*r/(l+r) : 0
 }
 return a+(b-a)*u*u*(3-2*u)+u*(1-u)*((1-u)*slope(i)-u*slope(i+1))
}
// Traverse the original 75 ms run-up at 1.2x, then blend back to 1x
// without a velocity step. The release curve runs at its recorded speed.
function motionClock(ms){
 const t=ms*1.2
 if(t<=75)return t*(.2+.8*(t/75)**2*(1-t/150))
 const u=clamp((ms-62.5)/40,0,1)
 return 45+ms-62.5+8*(u-u*u*u+.5*u*u*u*u)
}
function install(root,index){
 const buttons=Array.from(root.querySelectorAll('button')) as HTMLButtonElement[]
 const secondary=root.classList.contains('section-dock')
 const spare=secondary?spareLenses.pop():null
 const canvas=secondary ? spare?.canvas||document.createElement('canvas') : root.querySelector('canvas')
 if(secondary){
  canvas.setAttribute('aria-hidden','true')
  canvas.style.opacity='0'
  root.appendChild(canvas)
 }
 const pill=root.querySelector('i')
 const rim=pill.firstElementChild,fill=pill.lastElementChild
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 const x={x:index,v:0},lift={x:0,v:0}
 const widthMemory={x:0,v:0}
 const heightMemory={x:0,v:0}
 let travel=0,elapsed=0,offset=0,narrow=0,viewport=0,previousLift=-1
 let tail=null,ramp=75,tap=false
 function cancelTail(){
  if(!tail)return
  tail.cancel()
  tail=null
 }
 function interrupt(){
  if(tap)heightMemory.x+=residualHeight(elapsed*30)
  tap=false
  const returning=tail && tail.playState==='running'
  if(returning){
   // Only read layout on a new touch, never in the animation loop.
   const rect=pill.getBoundingClientRect()
   x.x=(rect.left+rect.width/2-box.left-start)/step
   widthMemory.x=rect.width/step-restingWidth
   heightMemory.x=rect.height/height-1
  }
  cancelTail()
  x.x+=offset
  widthMemory.x+=narrow
  travel=offset=narrow=elapsed=0
  if(returning)paint()
 }
 function settle(dt){
  elapsed+=dt
  const phase=elapsed*30-9

  if(tap)narrow=restingWidth*profile(Math.abs(travel)>1.5 ? farReach : reach,elapsed*30)-horizontalGain*lift.x
  if(!travel || phase<=-3)return
  if(phase>=21){travel=offset=narrow=0;return}
  const distance=Math.min(3,Math.abs(travel))
  const row=edges[Math.max(0,Math.round(distance)-1)]
  const strength=Math.min(distance,1)
  if(tap){
   // Join the measured edge paths while the lens is still travelling.
   // The time mapping reaches the original curve with matching velocity.
   const u=clamp((phase+3)/5,0,1),blend=u*u*(3-2*u)
   const time=phase<2 ? u*u*(1+u) : phase
   const rear=edgeAt(row,0,time)*strength,front=edgeAt(row,1,time)*strength
   offset=blend*(goal-x.x+Math.sign(travel)*restingWidth*(rear+front)/2)
   // Keep the full width through arrival, then join the rebound without a step.
   const join=clamp(phase/2,0,1),mix=join*join*(3-2*join)
   narrow+=mix*(restingWidth*(front-rear)-horizontalGain*lift.x-narrow)
   return
  }
  const back=edgeAt(row,0,Math.max(0,phase))*strength
  const front=edgeAt(row,1,Math.max(0,phase))*strength
  const u=clamp(1+phase/3,0,1),blend=u*u*(3-2*u)
  // Reconstruct the centre and width from the two measured boundaries.
  offset=blend*(goal-x.x+Math.sign(travel)*restingWidth*(back+front)/2)
  narrow=blend*(restingWidth*(front-back)-horizontalGain*lift.x)
 }
 let optical=false,warmFrame=0
 let selected=index,goal=index,frame=0,last=0,until=0,gesture=null,ignoreClick=0
 let start=0,step=1,y=0,height=0,box,dirty=true,renderer
 function measure(){
  box=root.getBoundingClientRect()
  const a=buttons[0].getBoundingClientRect(),b=buttons[1].getBoundingClientRect()
  // A dialog measures at 92% during entry. Keep the lens in local coordinates.
  const sx=secondary && box.width ? root.offsetWidth/box.width : 1
  const sy=secondary && box.height ? root.offsetHeight/box.height : 1
  start=(a.left-box.left+a.width/2)*sx
  step=(b.left-a.left)*sx
  y=(a.top-box.top+a.height/2)*sy
  height=a.height*sy
  viewport=innerWidth
  pill.style.width=step*restingWidth+'px'
  pill.style.height=height+'px'
  dirty=true
 }
 // Prepare the texture after layout, before the next navigation event.
 function prepare(){
  if(!renderer || warmFrame || reduced.matches)return
  warmFrame=requestAnimationFrame(()=>{
   warmFrame=0
   if(!dirty || !box.width)return
   renderer.refresh(root,buttons)
   dirty=false
   if(!frame && !lift.x)renderer.draw(start+step*selected,y,step*(restingWidth+horizontalGain),height*(1+verticalGain),1)
  })
 }
 function paint(){
  if(!height || !step)return
  const t=clamp((lift.x-.025)/.975,0,1)
  // The leading edge already refracts text before the lens reaches full height.
  const clarity=tap ? profile(Math.abs(travel)>1.5 ? farRefraction : refraction,elapsed*30) : t
  const stretch=tap ? 0 : Math.min(.045,Math.abs(x.v)*.002)*t*expansion
  const extra=heightMemory.x+(tap ? residualHeight(elapsed*30) : 0)
  const w=step*(restingWidth+horizontalGain*lift.x+stretch+narrow+widthMemory.x),h=height*(1+verticalGain*lift.x-stretch*.45+extra)
  const cx=clamp(start+step*(x.x+offset),w/2-box.left+1,viewport-box.left-w/2-1)
  pill.style.transform='translate3d('+(cx-w/2)+'px,'+(y-h/2)+'px,0) scale('+w/(step*restingWidth)+','+h/height+')'
  if(t!==previousLift){
   previousLift=t
   rim.style.opacity=String(.48*t)
   fill.style.opacity=String(1-Math.min(1,t*1.22))
  }
  let drawn=false
  if(clarity>.026 && renderer){
   if(dirty){renderer.refresh(root,buttons);dirty=false}
   drawn=renderer.draw(cx,y,w,h,clarity)
  }
  // Fade back to native text as the glass settles, including on interruption.
  if(drawn || optical){
   const alpha=drawn ? Math.min(1,clarity/.16) : 0
   if(alpha<1 || !optical || buttons[0].style.opacity!=='0'){
    // Keep one layer opaque so two half-transparent glyphs never dim the ink.
    canvas.style.opacity=String(Math.min(1,2*alpha))
    for(const button of buttons)button.style.opacity=String(Math.min(1,2*(1-alpha)))
   }
  }
  if(drawn!==optical){
   optical=drawn
  }
 }
 // The compositor handles both axes once the optical effect has faded.
 function handoff(){
  if(travel && elapsed>=.3 && elapsed<.98 && !reduced.matches && pill.animate){
   const row=edges[Math.max(0,Math.round(Math.min(3,Math.abs(travel)))-1)]
   const strength=Math.min(1,Math.abs(travel))
   const frames=[{transform:pill.style.transform}]
   const duration=1-elapsed
   const count=Math.ceil(duration*120)
   for(let j=1;j<=count;j++){
    const phase=(elapsed+duration*j/count)*30-9
    const a=edgeAt(row,0,phase)*strength,b=edgeAt(row,1,phase)*strength
    const scale=1+b-a
    const left=start+step*goal+step*restingWidth*(Math.sign(travel)*(a+b)-scale)/2
    const sy=1+(tap ? residualHeight(phase+9) : 0)
    frames.push({transform:'translate3d('+left+'px,'+(y-height*sy/2)+'px,0) scale('+scale+','+sy+')'})
   }
   tail=pill.animate(frames,{duration:duration*1000,easing:'linear'})
   tap=false
   heightMemory.x=heightMemory.v=0
   x.x=goal
   x.v=lift.x=lift.v=widthMemory.x=widthMemory.v=travel=offset=narrow=0
   paint()
   const activeTail=tail
   activeTail.onfinish=()=>{
    if(tail!==activeTail)return
    tail=null
   }
  }
 }
 function tick(now){
  frame=0
  // Integrate using elapsed frame time on both 60 and 120 Hz screens.
  const interval=now-last
  if(interval<=0){frame=requestAnimationFrame(tick);return}
  // A section can mount while its dialog is animating. Its sampled tap
  // is time-based, so dropped frames must not prolong the slide.
  const ms=secondary && tap ? interval : Math.min(interval,ramp===0 ? 16.67 : 34)
  // The tap samples include their own ease-in. Do not slow them a second time.
  const dt=(tap ? ms : motionClock(ramp+ms)-motionClock(ramp))/1000
  ramp+=ms
  if(until>last)until+=interval-dt*1000
  last=now
  const drag=gesture?.drag
  // Taps already have measured position and lift curves. Only integrate
  // the drag springs when their results will actually be displayed.
  advance(widthMemory,0,32,.96,dt)
  if(heightMemory.x || heightMemory.v)advance(heightMemory,0,30,.96,dt)
  if(tap){
   const f=(elapsed+dt)*30
   const far=Math.abs(travel)>1.5
   const path=far ? farSlide : slide, liftPath=far ? farOpening : opening
   const pos=profile(path,f)
   const previousX=x.x
   x.x=goal-travel*(1-pos)
   x.v=(x.x-previousX)/dt
   const height=profile(liftPath,f)
   lift.v=(height-lift.x)/dt
   lift.x=height
  }else{
   advance(x,goal,drag ? 52 : 21,drag ? .975 : .91,dt)
   const open=gesture?.open || now<until || Math.abs(goal-x.x)>.19
   // Split a late frame at the release time so a stalled render cannot
   // stretch the measured tail or skip the expansion.
   const held=open ? dt : clamp((until-now)/1000+dt,0,dt)
   if(held)advance(lift,1,39,.82,held)
   if(dt>held)advance(lift,0,29,.94,dt-held)
  }
  settle(dt)
  paint()
  if(travel && !gesture?.open && elapsed>=.33 && (!tap || elapsed*30>=opening.length-1))handoff()
  if(tap && !travel)tap=false
  if(x.v || travel || widthMemory.v || heightMemory.v || lift.v || now<until)frame=requestAnimationFrame(tick)
 }
 function wake(){
  if(reduced.matches){
   heightMemory.x=heightMemory.v=0
   tap=false;cancelTail();cancelAnimationFrame(frame);frame=0;until=0
   travel=offset=narrow=widthMemory.x=widthMemory.v=0;x.x=goal;x.v=lift.v=lift.x=0;paint();return
  }
  if(!frame){ramp=gesture?.drag ? 103 : 0;last=performance.now();frame=requestAnimationFrame(tick)}
 }
 function request(i,commit){
  if(i===selected)return
  select(i)
  // Start the lens immediately, but let React yield while preparing the page.
  // Only the engine knows the newest selection during an interrupted render.
  React.startTransition(commit)
 }
 function select(i){
  if(i===selected)return
  if(secondary)activate()
  interrupt()
  travel=i-x.x
  tap=!gesture && Math.abs(travel)>.85 && Math.abs(lift.x)<.035 && Math.abs(x.v)<.1
  selected=goal=i
  until=performance.now()+178
  wake()
 }
 const at=e=>clamp((e.clientX-box.left-start)/step,0,buttons.length-1)
 const surface=root.querySelector('.dock-surface')
 let expanded=false,releasePending=false,releaseTimer=0
 function resetSurface(){
  clearTimeout(releaseTimer)
  expanded=releasePending=false
  surface.removeAttribute('data-pressed')
 }
 function pressSurface(){
  if(reduced.matches)return
  clearTimeout(releaseTimer)
  releasePending=false
  surface.setAttribute('data-pressed','')
 }
 function surfaceExpanded(e){
  if(e.target!==surface || e.propertyName!=='transform' || !surface.hasAttribute('data-pressed'))return
  expanded=true
  if(releasePending)resetSurface()
 }
 function releaseSurface(cancelled=false){
  if(cancelled || expanded || reduced.matches)return resetSurface()
  // Navigation may delay the first paint. Complete the visible expansion
  // before returning, even when pointerup arrives before that first paint.
  releasePending=true
  releaseTimer=window.setTimeout(resetSurface,450)
 }
 function down(e){
  if(gesture || e.button!==0 || !e.isPrimary)return
  const button=e.target.closest('button')
  if(!button)return
  if(secondary){measure();activate()}
  pressSurface()
  ignoreClick=0
  const i=buttons.indexOf(button)
  gesture={id:e.pointerId,from:e.clientX,open:i===selected,drag:false,button}
  if(e.isTrusted)button.setPointerCapture(e.pointerId)
  if(gesture.open){interrupt();goal=selected;wake()}
  else gesture.timer=setTimeout(()=>{
   interrupt();gesture.open=true;goal=i;wake()
  },110)
 }
 function move(e){
  if(gesture?.id!==e.pointerId)return
  if(!gesture.drag && Math.abs(e.clientX-gesture.from)<4)return
  clearTimeout(gesture.timer)
  if(!gesture.open)interrupt()
  gesture.drag=gesture.open=true
  goal=at(e);wake()
 }
 function finish(e){
  if(!gesture || (e.pointerId!=null && gesture.id!==e.pointerId))return
  const g=gesture
  releaseSurface(e.type!=='pointerup')
  clearTimeout(g.timer);gesture=null
  // A short tap is committed by click. Keep the current motion until then.
  if(!g.open)return
  goal=selected
  if(g.drag && e.type==='pointerup'){
   ignoreClick=performance.now()+450
   const dest=Math.round(at(e))
   if(dest!==selected)buttons[dest].click()
   tap=false;until=0
   const velocity=x.v+(dest-x.x)*3
   // Release from the current finger location, including residual momentum.
   travel=clamp(dest-x.x+velocity*.045,-1,1)
   elapsed=.075
  }
  wake()
 }
 function click(e){
  if(e.detail && performance.now()<ignoreClick){e.stopPropagation();e.preventDefault();return}
  if(!e.detail && !root.matches(':active') && !surface.hasAttribute('data-pressed')){
   pressSurface();releaseSurface()
  }
 }
 function resize(){cancelTail();measure();prepare();paint()}
 function lost(e){
  e.preventDefault();optical=false;canvas.style.opacity='0'
  for(const button of buttons)button.style.removeProperty('opacity')
 }
 function restore(){renderer=optics(canvas);dirty=true;prepare();paint()}
 const observer=new ResizeObserver(resize)
 const theme=new MutationObserver(()=>{
  const next=host?.classList.contains('apple-dark')
  if(next===dark)return
  dark=next
  dirty=true;prepare();paint()
 })
 const host=root.closest('.tracker-v2')
 let dark=host?.classList.contains('apple-dark')
 if(host)theme.observe(host,{attributes:true,attributeFilter:['class']})
 measure();paint()
 // Secondary panels mount on navigation. Keep their native pill and touch
 // handlers live while the page paints, then warm the refraction texture.
 let warmOptics=0
 function activate(){
  if(reduced.matches || renderer)return
  renderer=optics(canvas)
  prepare()
 }
 if(secondary){
  if(spare?.renderer?.valid())renderer=spare.renderer
  // Avoid compiling a new context for a tab that is just being passed through.
  if(!renderer)warmOptics=window.setTimeout(activate,300)
 }else renderer=optics(canvas)
 observer.observe(root)
 const abort=new AbortController()
 const on=(el,key,fn,capture=false)=>el.addEventListener(key,fn,{signal:abort.signal,capture})
 on(surface,'transitionend',surfaceExpanded)
 on(reduced,'change',resetSurface)
 on(root,'pointerdown',down);on(root,'pointermove',move)
 for(const key of ['pointerup','pointercancel','lostpointercapture'])on(root,key,finish)
 on(window,'blur',finish);on(root.parentElement,'click',click,true)
 on(canvas,'webglcontextlost',lost);on(canvas,'webglcontextrestored',restore)
 on(reduced,'change',wake)
 return {request,select,refresh:resize,dispose(){
  resetSurface()
  cancelTail()
  cancelAnimationFrame(warmFrame);clearTimeout(warmOptics)
  abort.abort();observer.disconnect();theme.disconnect()
  cancelAnimationFrame(frame);clearTimeout(gesture?.timer)
  if(secondary)canvas.remove()
  if(secondary && renderer?.valid() && spareLenses.length<2)spareLenses.push({canvas,renderer})
  else renderer?.dispose()
 }}
}
export const Dock=React.memo(function Dock({items,value,onValueChange,group,name}){
 const ref=React.useRef(null),engine=React.useRef(null)
 const index=Math.max(0,items.findIndex(i=>i.value===value))
 React.useLayoutEffect(()=>{
  const instance=engine.current=install(ref.current,index)
  return ()=>instance.dispose()
 },[])
 React.useLayoutEffect(()=>engine.current.select(index),[index])
 const labels=items.map(i=>i.label).join('|')
 React.useLayoutEffect(()=>{if(group)engine.current.refresh()},[labels,group])
 return <div ref={ref} className={group?'section-dock '+group:'main-navigation dock'}
  style={group?{'--cells':items.length}:undefined} data-empty={value==null||undefined}
  role="radiogroup" aria-label={name||'Разделы'} aria-orientation="horizontal">
  <div className="dock-surface" aria-hidden="true"/><i aria-hidden="true"><b/><b/></i>{!group&&<canvas aria-hidden="true"/>}
  {items.map(({label,icon,value:key,disabled},i)=><button type="button" key={key} role="radio" disabled={disabled} aria-label={String(label)} aria-checked={key===value} tabIndex={i===index?0:-1}
   onClick={()=>value==null && i===index ? onValueChange(key) : engine.current.request(i,()=>onValueChange(key))}
   onKeyDown={e=>{
    const j=({ArrowRight:i+1,ArrowLeft:i-1,Home:0,End:items.length-1})[e.key]
    if(j==null)return
    e.preventDefault()
    const next=(j+items.length)%items.length
    ref.current.querySelectorAll('button')[next].focus()
    engine.current.request(next,()=>onValueChange(items[next].value))
   }}>{icon}<span>{label}</span></button>)}
 </div>
})

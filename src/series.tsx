import React from 'react'
import {flushSync} from 'react-dom'

type Phase='prep'|'hang'|'pause'|'rest'|'done'|'idle'
type Stage={phase:Phase,seconds:number,set:number,rep:number}
export function sequence(prep:number,hang:number,pause:number,rest:number,reps:number,sets:number){
 const rows:Stage[]=[]
 function add(phase:Phase,seconds:number,set:number,rep:number){
  if(seconds>0)rows.push({phase,seconds,set,rep})
 }
 add('prep',prep,1,1)
 for(let s=1;s<=sets;s++){
  for(let r=1;r<=reps;r++){
   add('hang',hang,s,r)
   if(r<reps)add('pause',pause,s,r)
  }
  if(s<sets)add('rest',rest,s,reps)
 }
 return rows
}

// Audio and rAF use a single performance.now() deadline. Schedule ahead on
// the audio thread, compensating for device latency when the API exposes it.
function signals(){
 let ctx:AudioContext|undefined,epoch=0
 const active=new Set<OscillatorNode>()
 function stop(){
  epoch++
  for(const node of active){try{node.stop();node.disconnect()}catch{}}
  active.clear()
 }
 function unlock(){
  try{
   const Audio=window.AudioContext||(window as any).webkitAudioContext
   if(!ctx||ctx.state==='closed')ctx=new Audio({latencyHint:'interactive'})
   if(ctx?.state!=='running')ctx?.resume().catch(()=>{})
  }catch{}
 }
 function cue(phase:Phase|'tick',at:number){
  const c=ctx,token=epoch
  if(!c)return
  function play(){
   if(!c||token!==epoch||c.state!=='running')return
   const now=performance.now()
   if(at<now-100)return
   const stamp=c.getOutputTimestamp?.()
   const target=stamp?.performanceTime && stamp.contextTime && now-stamp.performanceTime<150
    ?stamp.contextTime+(at-stamp.performanceTime)/1000
    :c.currentTime+(at-now)/1000-(c.outputLatency||0)-(c.baseLatency||0)
   const start=Math.max(c.currentTime,target)
   function note(hz:number,duration:number,kind:OscillatorType,level:number,delay=0){
    const t=start+delay, osc=c!.createOscillator(), gain=c!.createGain()
    osc.type=kind
    osc.frequency.setValueAtTime(hz,t)
    gain.gain.setValueAtTime(.001,t)
    gain.gain.exponentialRampToValueAtTime(level,t+.008)
    gain.gain.exponentialRampToValueAtTime(.001,t+duration)
    osc.connect(gain);gain.connect(c!.destination)
    osc.onended=()=>{active.delete(osc);osc.disconnect();gain.disconnect()}
    active.add(osc);osc.start(t);osc.stop(t+duration)
   }
   if(phase==='done'){
    note(659,.14,'triangle',.24);note(880,.14,'triangle',.24,.16);note(1174,.32,'triangle',.28,.32)
   }else if(phase==='hang')note(1046,.22,'triangle',.28)
   else if(phase==='pause')note(523,.16,'sine',.22)
   else if(phase==='rest')note(440,.25,'sine',.22)
   else if(phase==='tick')note(660,.07,'sine',.16)
   else note(660,.1,'sine',.18)
  }
  try{
   if(c.state==='running')play()
   else c.resume().then(play).catch(()=>{})
  }catch{}
 }
 return {cue,stop,unlock}
}

export function useSeries(clock:any,arc:any,paint:any,plan:Stage[],sound:boolean){
 const [audio]=React.useState(signals)
 const [state,setState]=React.useState({index:-1,running:false})
 const run=React.useRef({rows:[] as Stage[],index:-1,until:0,left:0,running:false,frame:0,wake:0,sound})
 const r=run.current
 const duration=()=>1000*(r.rows[r.index]?.seconds||0)
 // The visible ring follows the display. Without a ring, wake just
 // before each digit change and keep the original audio deadline.
 function schedule(ms:number){
  const remaining=ms-(Math.ceil(ms/1000)-1)*1000
  if(!arc.current && remaining>35){
   r.wake=window.setTimeout(()=>{r.wake=0;if(r.running)r.frame=requestAnimationFrame(tick)},remaining-24)
  }else r.frame=requestAnimationFrame(tick)
 }
 function show(ms:number){
  if(arc.current)paint(arc.current,ms,duration())
  if(Math.ceil(ms/1000)!==Math.ceil(clock.read()/1000))clock.write(ms)
 }
 function notify(){
  clock.write(r.left)
  setState({index:r.index,running:r.running})
 }
 function queue(){
  if(!r.sound||!r.running)return
  const now=performance.now()
  for(let i=3;i>0;i--){
   const at=r.until-i*1000
   if(at>now+25&&duration()>i*1000)audio.cue('tick',at)
  }
  audio.cue(r.rows[r.index+1]?.phase??'done',r.until)
 }
 function tick(){
  if(!r.running)return
  const now=performance.now()
  if(now>=r.until){
   // Carry frame overshoot across boundaries, including background wakeups.
   do{r.index++;r.until+=duration()}while(r.index<r.rows.length&&r.until<=now)
   r.running=r.index<r.rows.length
   r.left=Math.max(0,r.until-now)
   queue()
   flushSync(notify)
  }
  if(r.running){show(r.until-now);schedule(r.until-now)}
 }
 function halt(){
  clearTimeout(r.wake);r.wake=0;cancelAnimationFrame(r.frame);audio.stop()
  if(r.running)r.left=Math.max(0,r.until-performance.now())
  r.running=false
 }
 const reset=React.useCallback(()=>{
  halt();r.index=-1;r.rows=[];r.left=0;notify()
 },[])
 function start(){
  if(r.running){halt();notify();return}
  const fresh=r.index<0||r.index>=r.rows.length
  if(r.sound)audio.unlock()
  if(fresh){
   audio.stop();r.rows=plan;r.index=0;r.left=duration()
   if(!r.rows.length)return
  }
  const now=performance.now()
  r.running=true;r.until=now+r.left
  if(fresh&&r.sound)audio.cue(r.rows[0].phase,now)
  queue();notify();r.frame=requestAnimationFrame(tick)
 }
 function next(){
  if(r.index<0||r.index>=r.rows.length)return
  const resume=r.running
  halt();r.index++;r.left=duration();r.running=resume&&r.left>0
  if(r.sound)audio.unlock()
  const now=performance.now()
  r.until=now+r.left
  if(r.sound)audio.cue(r.rows[r.index]?.phase??'done',now)
  notify()
  if(r.running){queue();r.frame=requestAnimationFrame(tick)}
 }
 function toggle(){
  audio.stop();r.sound=!r.sound
  if(r.sound){audio.unlock();audio.cue('prep',performance.now());queue()}
 }
 React.useLayoutEffect(()=>()=>halt(),[])
 React.useLayoutEffect(()=>{
  if(r.index<0)paint(arc.current,1,1)
  else paint(arc.current,r.running?r.until-performance.now():r.left,duration())
  // Re-entering the timer cancels the low-frequency background wakeup.
  if(arc.current && r.running && r.wake){
   clearTimeout(r.wake)
   r.wake=0
   cancelAnimationFrame(r.frame)
   r.frame=requestAnimationFrame(tick)
  }
 })
 const rows=state.index<0?plan:r.rows
 const stage=rows[state.index]
 const configuration=React.useMemo(()=>[
   ...['hang','pause','rest'].map(k=>rows.find(s=>s.phase===k)?.seconds||0),
   rows.filter(s=>s.set===1&&s.phase==='hang').length,rows.at(-1)?.set??1
 ],[rows])
 return {...state,rows,configuration,start,reset,next,toggle,phase:state.index<0?'idle':stage?.phase??'done',
  set:state.index<0?1:stage?.set??rows.at(-1)?.set??1,rep:state.index<0?1:stage?.rep??rows.at(-1)?.rep??1}
}

const names={prep:'Подготовка',hang:'Вис',pause:'Пауза',rest:'Отдых'}
const fmt=(n:number)=>Math.floor(n/60)+':'+String(n%60).padStart(2,'0')
const Segments=React.memo(function Segments({rows,index}:any){
 return <>{rows.map((s,i)=><span key={i} style={{flex:s.seconds+' 0 0px'}} title={names[s.phase]+' · '+fmt(s.seconds)} data-kind={s.phase} data-current={i===index} data-past={i<index}/>)}</>
})
export function SeriesStrip({series,clock}:any){
 const {rows,index}=series
 const seconds=Math.ceil(React.useSyncExternalStore(clock.subscribe,clock.read) as number/1000)
 const total=rows.reduce((n,s)=>n+s.seconds,0)
 const current=rows[index]
 const left=index<0?total:rows.slice(index+1).reduce((n,s)=>n+s.seconds,seconds)
 const passed=total-left
 const percent=total?100*passed/total:0
 return <section className="series" aria-label="Вся серия">
  <header><h2>Вся серия</h2><span>Всего {fmt(total)}</span></header>
  <div className="interval-strip" role="progressbar" aria-label="Прошло в серии" aria-valuemin={0} aria-valuemax={total} aria-valuenow={passed} aria-valuetext={fmt(passed)+' из '+fmt(total)}>
    <Segments rows={rows} index={index}/>
    <i style={{left:percent+'%'}}/>
  </div>
  <footer><b>{current?names[current.phase]+' · '+fmt(seconds):index<0?'Этапов · '+rows.length:'Завершено'}</b><span>Осталось {fmt(left)}</span></footer>
 </section>
}


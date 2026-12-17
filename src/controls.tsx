import { Popover, PopoverTrigger, PopoverContent, PopoverTitle, PopoverDescription, PopoverClose } from "@ui-sdk/react/popover"
import { Select as WeekSelect, SelectContent, SelectItem, SelectList, SelectTrigger } from "@ui-sdk/react/select"
import { GlassPopupAnchor, GlassPopupSurface, useGlassPopup } from "./components/liquid-glass/glass-popup"
import React from 'react'
import { flushSync } from 'react-dom'
import { GlassSwap } from './components/liquid-glass/glass-layer'
import {SeriesStrip} from './series'
export {sequence,useSeries} from './series'
export { Home, Navigation, Session } from "./routes"
export { Studio, Compact, emptyStudio } from './studio'
const quietOptics={cursorLight:false,rim:0,rimWidth:0.1,light:0,reflection:0,caustic:0,borderAlpha:0}
const completionOptics={...quietOptics,colorSpeed:1.4 * 1.3}
const resetOptics={...quietOptics,colorSpeed:1.3}
const checkOn={...completionOptics,colorSpeed:completionOptics.colorSpeed*1.5}
const checkOff={...resetOptics,colorSpeed:resetOptics.colorSpeed*1.5}
function GlassButton({asChild,size='md',icon,iconPosition,children,pull=true,tempo,material,className='',type='button',...props}:any){
 const [popping,pop]=React.useState(false)
 const attrs={...props,'data-glass-host':'','data-glass-tempo':tempo,className:'quiet-key size-'+size+' '+className+(popping?' animate-springPop':'')}
 const status=!!props['data-status']
 const check=className.includes('check-control')
 const feedback=status || check
 const completed=feedback && props['aria-pressed']===true
 if(status){
  attrs.onClickCapture=()=>{if(!matchMedia('(prefers-reduced-motion: reduce)').matches)pop(true)}
  attrs.onAnimationEnd=e=>{if(e.animationName==='springPop')pop(false)}
 }
 const content=label=><><GlassLayer material={material}
   optics={check?(completed?checkOn:checkOff):status?(completed?completionOptics:resetOptics):quietOptics}
   blur={0} pull={status || pull}/>{icon&&<GlassSwap>{icon}</GlassSwap>}<GlassSwap>{label}</GlassSwap></>
 return asChild?React.cloneElement(children,attrs,content(children.props.children)):<button {...attrs} type={type}>{content(children)}</button>
}
import { GlassTabs } from './components/liquid-glass/glass-tabs'
import { GlassInput } from './components/liquid-glass/glass-input'
import { GlassSelect } from './components/liquid-glass/glass-select'
import { GlassLayer } from './components/liquid-glass/glass-layer'
import { GlassDialog, GlassDialogClose, GlassDialogContent, GlassDialogFooter, GlassDialogTitle } from './components/liquid-glass/glass-dialog'
import { ARRIVE, GlassToaster, toast } from './components/liquid-glass/glass-toast'
import { GATHER, gatherPage } from './components/liquid-glass/glass-gather'

import { stepSpring } from './components/liquid-glass/engine'

// Sample the same springs as GlassLens. Playback only composites a pill and its rim.
function themeMotion(dx: number, ratio: number) {
  const slide = { x: 0, v: 0 }, swell = { x: 0, v: 0 }
  const frames: Keyframe[] = [], rim: Keyframe[] = []
  for (let i=0; i<=48; i++) {
    if (i) {
      stepSpring(slide,1,{omega:23,zeta:.8},1/120)
      stepSpring(swell,slide.x<.94?1:0,{omega:24,zeta:.76},1/120)
    }
    const remaining = i===48 ? 0 : 1-slide.x
    const p = i===48 ? 0 : swell.x
    const x = (1+(ratio-1)*remaining)*(1+.08*p)
    frames.push({transform:`translate3d(${dx*remaining}px,0,0) scale(${x},${1+.18*p})`})
    rim.push({opacity:Math.min(1,Math.max(0,p))})
  }
  return {frames,rim}
}

type TrackerProps = Record<string, any>
const compactClass = /^(?:w|h)-(?:7|8|9|10|12)$/

const glyphs: Record<string, string> = {
  calendar: 'M6 3v3m8-3v3M4 8h12M5 5h10a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z',
  builder: 'M3 5h14m-14 5h14m-14 5h14M7 3v4m6 1v4m-5 1v4',
  summary: 'M6 5h9M6 10h9M6 15h6M3 5h.01M3 10h.01M3 15h.01',
  in_progress: 'M5 4h10a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1Zm2 4h6m-6 4h4',
  done: 'm4 10 4 4 8-8',
  skipped: 'M5 10h10',
  rescheduled: 'M10 5a5 5 0 1 1-4.9 6m-.6-6v4h4',
}

function ControlIcon({ name }: { name: string }) {
  return <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.45"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={glyphs[name]} />
  </svg>
}


export function Button({ className = '', children, icon, variant, destructive, size, tint, ...props }: TrackerProps) {
  const status = props['data-status']
  const actionIcon = status && glyphs[status] ? status
    : className.includes('builder-shortcut') ? 'builder'
    : className.includes('summary-shortcut') ? 'summary' : null
  const controlIcon = icon ?? (actionIcon ? <ControlIcon name={actionIcon} /> : undefined)
  const iconOnly = !!controlIcon && !React.Children.toArray(children).some(child => child != null)
  const pressed = props['aria-pressed'] === true
  const diameter = className.includes('week-add-button') ? 'sm' : size ?? 'md'
  const filled = variant === 'filled' || pressed || className.includes('apple-btn-primary')
  const theme = destructive ? 'tracker-control-danger'
    : pressed && className.includes('check-control') ? 'tracker-control-success'
    : filled ? 'tracker-control-primary' : 'tracker-control-quiet'
  const ownClasses = className.split(/\s+/).filter((part: string) =>
    !compactClass.test(part) && !/^(?:apple-btn-|active:scale|hover:bg-white)/.test(part)).join(' ')
  const sharedClass = `tracker-control ${theme} ${iconOnly ? 'tracker-control-icon' : ''} ${ownClasses}`
  if (props['aria-controls']?.startsWith('exercise-details-')) {
    return <GlassButton {...props} material="tinted" tempo="quick" size="sm"
      className={`tracker-list-button note-toggle ${sharedClass}`}>
      <span className="note-toggle-content">{icon}{children}</span>
    </GlassButton>
  }
  if (props['aria-expanded'] !== undefined) {
    return <GlassListButton {...props} icon={icon} className={sharedClass}>{children}</GlassListButton>
  }
  return (
    <GlassButton {...props} icon={controlIcon} iconPosition="start" size={diameter} material="tinted"
      pull tempo="quick"
      className={sharedClass}>
      {children}
    </GlassButton>
  )
}

function GlassListButton({ icon, children, className, type = 'button', ...props }: TrackerProps) {
  const [engaged, setEngaged] = React.useState(false)
  return (
    <button {...props} type={type} data-glass-host="" className={`tracker-list-button ${className}`}
      onPointerEnter={() => setEngaged(true)} onPointerLeave={() => setEngaged(false)}
      onFocus={() => setEngaged(true)} onBlur={() => setEngaged(false)}>
      {engaged && !props.disabled && <GlassLayer optics={quietOptics} material="tinted" pull={false} />}
      {icon}{children}
    </button>
  )
}

const workoutGlyphs:Record<string,string> = {
  w1:'M13.8 2.4 4.2 13h6.9l-1 8.6L20 10.1h-7.3z',
  w2:'M3 20.5h18L15 3.8H8.9L3 20.5Z M9 4l6 16.5 M11.8 8.2l.8-.3 M14 13l1-.4 M7.6 16l.9-.3',
  w3:'M3 10.8 10.8 4a1.8 1.8 0 0 1 2.4 0l7.8 6.8M5 9.5V19a1.5 1.5 0 0 0 1.5 1.5H10v-6h4v6h3.5A1.5 1.5 0 0 0 19 19V9.5',
  w4:'M6 4h1.5A1.5 1.5 0 0 1 9 5.5v13A1.5 1.5 0 0 1 7.5 20H6a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1ZM15 5.5A1.5 1.5 0 0 1 16.5 4H18a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-1.5a1.5 1.5 0 0 1-1.5-1.5ZM9 12h6M2 9v6m20-6v6'
}
function workoutIcon(id:string) {
  return <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d={workoutGlyphs[id] ?? 'M4 20 9 5l4 7 3-4 5 12Z'}/>
  </svg>
}

// Paint a single rim and composite its opacity instead of interpolating
// several blurred shadows for every display refresh.
function pressRim(cell:Element|null|undefined,duration:number,offset:number,easing:string){
 if(!cell)return
 const frames=[{opacity:0},{opacity:1,offset},{opacity:0}]
 if(typeof KeyframeEffect!=='undefined' && 'pseudoElement' in KeyframeEffect.prototype){
  cell.animate(frames,{duration,easing,pseudoElement:'::after'})
 }else{
  const shadow=getComputedStyle(cell,'::after').boxShadow
  cell.animate([{boxShadow:'none'},{boxShadow:shadow,offset},{boxShadow:'none'}],{duration,easing})
 }
}

export function Tabs({ items, value, onValueChange, className = '', size, ...props }: TrackerProps) {
  const scope = React.useRef<HTMLDivElement>(null)
  const previous = React.useRef<HTMLElement | null>(null)
  const [preview,setPreview] = React.useState<string|null>(null)
  const isTheme = className === 'theme-picker'
  const startBox = React.useRef<DOMRect | null>(null)
  const isTimer = className === 'timer-modes'
  const needsPreview = (className === 'wellbeing-control' || isTimer) && value == null
  const clearTimer = React.useRef(0)
  const pendingPointer = React.useRef<AbortController | null>(null)
  React.useEffect(() => () => {
    window.clearTimeout(clearTimer.current)
    pendingPointer.current?.abort()
  }, [])
  const optionAt = (target: EventTarget) => {
    const radio = (target as Element).closest('[role=radio]')
    const radios = scope.current?.querySelectorAll('[role=radio]')
    return radios && radio ? items[Array.from(radios).indexOf(radio)]?.value : null
  }
  // Give GlassLens a target before its native pointerdown. Only a click commits.
  const firstPress = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!event.isPrimary || event.button !== 0) return
    const next = optionAt(event.target)
    if (!next) return
    if (isTimer && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      // Keep the option geometry stable for GlassLens while the label responds.
      const cell = (event.target as Element).closest('[role=radio]')
      cell?.querySelector('span:last-child')?.animate([
        {scale:'1'}, {scale:'.94',offset:.2}, {scale:'1.06',offset:.56}, {scale:'1'}
      ],{duration:310,easing:'ease-out'})
      pressRim(cell,340,.27,'ease-out')
    }
    if (!needsPreview) return
    window.clearTimeout(clearTimer.current)
    flushSync(() => setPreview(next))
    const rail = scope.current?.firstElementChild
    const motion = !matchMedia('(prefers-reduced-motion: reduce)').matches
    if (motion && !isTimer) {
      const cell = rail?.querySelector('[role=radio][aria-checked=true]')
      const easing='cubic-bezier(.25,.68,.32,1)'
      cell?.animate([{scale:'.95'},{scale:'1.105',offset:.38},{scale:'1'}],{duration:380,easing})
      pressRim(cell,380,.38,easing)
    }
    if (motion && !parseFloat(rail?.querySelector('canvas')?.style.width || '0')) {
      rail?.querySelector('[data-glass-highlight]')?.animate([
        {transform:'scale(.64,.82)',opacity:0},
        {transform:'scale(1.055,1.025)',opacity:1,offset:.7},
        {transform:'scale(1)',opacity:1}
      ],{duration:215,easing:'cubic-bezier(.22,.75,.25,1)'})
    }
    const finish = (end: PointerEvent) => {
      if (end.pointerId !== event.pointerId) return
      window.removeEventListener('pointerup',finish,true)
      window.removeEventListener('pointercancel',finish,true)
      if (end.type === 'pointercancel') setPreview(null)
      else clearTimer.current = window.setTimeout(() => setPreview(null),350)
    }
    pendingPointer.current?.abort()
    const {signal} = pendingPointer.current = new AbortController()
    window.addEventListener('pointerup',finish,{capture:true,signal})
    window.addEventListener('pointercancel',finish,{capture:true,signal})
  }
  React.useLayoutEffect(() => {
    const rail = scope.current?.firstElementChild
    const selected = rail?.querySelector<HTMLElement>('[role=radio][aria-checked=true]')
    const old = previous.current
    previous.current = selected ?? null
    if (!selected || !old || old === selected || !old.isConnected) return
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      startBox.current = null
      return
    }
    if (!isTheme && rail?.querySelector('canvas[data-lens-ready]')) return

    const highlight = selected.querySelector<HTMLElement>('[data-glass-highlight]')
    const oldBox = startBox.current ?? old.getBoundingClientRect()
    startBox.current = null
    const box = selected.getBoundingClientRect()
    const distance = oldBox.left + oldBox.width / 2 - box.left - box.width / 2
    const ratio = box.width ? oldBox.width / box.width : 1
    if (!highlight?.animate || Math.abs(distance) < 1) return
    if (isTheme) {
      const {frames,rim} = themeMotion(distance,ratio)
      const travel = highlight.animate(frames,400)
      const shine = highlight.firstElementChild?.animate(rim,400)
      return () => { travel.cancel(); shine?.cancel() }
    }
    const overshoot = -Math.sign(distance) * 1.5
    const travel = highlight.animate([
      { backgroundColor: 'transparent', transform: `translateX(${distance}px) scaleX(${ratio})` },
      { backgroundColor: 'transparent', transform: `translateX(${overshoot}px) scaleX(1.02)`, offset: .77 },
      { transform: 'none' },
    ], { duration: 215, easing: 'cubic-bezier(.22,.75,.25,1)' })
    return () => travel.cancel()
  }, [value])

  function selectTab(next: string) {
    if (isTheme && next !== value && !startBox.current) {
      const current = scope.current?.querySelector<HTMLElement>('[data-glass-highlight]')
      if (current?.getAnimations().length) startBox.current = current.getBoundingClientRect()
    }
    onValueChange(next)
  }
  function themePress(e: React.PointerEvent<HTMLDivElement>) {
    const pill = scope.current?.querySelector<HTMLElement>('[data-glass-highlight]')
    if (!pill || !e.isPrimary || e.button !== 0) return
    const radios = Array.from(scope.current!.querySelectorAll<HTMLElement>('[role=radio]'))
    const boxes = radios.map(el=>el.getBoundingClientRect())
    const centers = boxes.map(b=>b.left+b.width/2)
    const origin = centers[items.findIndex((item:TrackerProps)=>item.value===value)]
    const down = e.clientX
    let dragging = false
    const move = (event: PointerEvent) => {
      if(event.pointerId !== e.pointerId || (!dragging && Math.abs(event.clientX-down)<5)) return
      dragging = true
      pill.getAnimations().forEach(a=>a.cancel())
      const x = Math.max(centers[0],Math.min(centers[1],event.clientX))
      pill.style.transform = `translate3d(${x-origin}px,0,0) scale(1.08,1.18)`
    }
    const finish = (event: PointerEvent) => {
      if(event.pointerId !== e.pointerId) return
      window.removeEventListener('pointermove',move)
      window.removeEventListener('pointerup',finish,true)
      window.removeEventListener('pointercancel',finish,true)
      if(!dragging) return
      const box = pill.getBoundingClientRect()
      pill.style.transform = ''
      if(event.type==='pointercancel') return
      const index = event.clientX < (centers[0]+centers[1])/2 ? 0 : 1
      if(items[index].value !== value) {
        startBox.current = box
        radios[index].click()
      }
    }
    pendingPointer.current?.abort()
    const {signal} = pendingPointer.current = new AbortController()
    window.addEventListener('pointermove',move,{passive:true,signal})
    window.addEventListener('pointerup',finish,{capture:true,signal})
    window.addEventListener('pointercancel',finish,{capture:true,signal})
  }
  return <div ref={scope} className="tracker-tab-scope"
    onPointerDownCapture={isTheme ? themePress : needsPreview || isTimer ? firstPress : undefined}
    onClickCapture={needsPreview && preview ? event => {
      if (optionAt(event.target) === preview) onValueChange(preview)
      setPreview(null)
    } : undefined}>
    <GlassTabs orientation={props.orientation} options={items.map(({ value, label, icon, disabled, mark, tone }: TrackerProps) => ({ value, label, icon:className==='workout-picker' ? (mark?<span className='workout-mark' data-tone={tone}>{mark}</span>:workoutIcon(value)) : icon, disabled }))}
      value={value ?? preview} onValueChange={preview ? next=>{setPreview(null);onValueChange(next)} : isTheme ? selectTab : onValueChange} size={size ?? 'md'}
      aria-label={props['aria-label']} highlightClassName="tracker-tab-highlight"
      className={`tracker-glass-tabs ${className}`} />
  </div>
}

export function Input({ icon, trailing, className = '', value, type, ...props }: TrackerProps) {
  const isDate = type === 'date'
  const start = isDate && !value ? <span className="tracker-date-content" aria-hidden="true">
    <ControlIcon name="calendar" />
    <span>Дата</span>
  </span> : icon
  return (
    <GlassInput {...props} value={value == null ? undefined : String(value)} type={type}
      material="tinted" start={start} end={trailing} clearable={type === 'search'}
      clearLabel="Очистить поиск" inputClassName={`tracker-input-native ${isDate && !value ? 'tracker-date-empty' : ''}`}
      className={`tracker-glass-input ${className}`} />
  )
}

export function Select({ items, value, onValueChange, className = '', size, ...props }: TrackerProps) {
  const name = props['aria-label'] ?? 'Тип упражнения'
  return <GlassSelect label={<span className="sr-only">{name}</span>} options={items}
    value={value ?? null} onValueChange={next => { if (next !== null) onValueChange?.(next) }}
    disabled={props.disabled} name={props.name} tempo="quick" className={`tracker-glass-select ${className}`} />
}

export function TextAreaShell({className = '', children}: TrackerProps) {
  return <div data-glass-host="" className={`tracker-textarea-host ${className}`}>
    <GlassLayer optics={quietOptics} material="tinted" swell={false} pull={false} />
    {children}
  </div>
}

export function Details({ open, children, id }: TrackerProps) {
  const [present, setPresent] = React.useState(false)
  React.useEffect(() => {
    if (open) {
      setPresent(true)
      return
    }
    if (!present) return
    const finish = window.setTimeout(() => setPresent(false), 160)
    return () => window.clearTimeout(finish)
  }, [open,present])
  return <div id={id} className={`apple-accordion tracker-details ${open ? 'open' : ''}`}>
    {open || present ? children : <div inert />}
  </div>
}

export const Settings = Object.assign(function Settings({open,onOpenChange,children}: TrackerProps) {
  React.useLayoutEffect(() => {
    if (!open) return
    document.body.classList.add("settings-visible")
    return () => document.body.classList.remove("settings-visible")
  }, [open])
  return <GlassDialog open={open} onOpenChange={onOpenChange}>
    <GlassDialogContent data-glass-frost="" className="tracker-settings-pane">
      {children}
      <GlassDialogFooter><GlassDialogClose>Закрыть</GlassDialogClose></GlassDialogFooter>
    </GlassDialogContent>
  </GlassDialog>
}, {
  Header: ({children}: TrackerProps) => <>{children}</>,
  Title: GlassDialogTitle,
  Close: () => null,
  Body: ({children,className}: TrackerProps) => {
    const [account,theme,backup]=React.Children.toArray(children)
    return <div className={`tracker-settings-scroll ${className ?? ''}`}>
      <section className="preference-block"><h3>Профиль</h3>{account}</section>
      <section className="preference-block">{theme}</section>
      <details className="preference-block"><summary>Управление данными</summary><small>Экспорт и восстановление недель, тренировок, черновика и таймеров.</small>{backup}</details>
    </div>
  },
})

export function Notifications() {
  return <GlassToaster side="top" align="center" title="Уведомления" labels={{less:"Свернуть",clear:"Очистить"}} />
}

export function animateWeekCreation(button: HTMLButtonElement) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

  // Capture the tap before React inserts the trash button or replaces the picker.
  const { left, top, width, height } = button.getBoundingClientRect()
  const point = { x: left + width / 2, y: top + height / 2 }
  requestAnimationFrame(() => {
    const radius = Math.hypot(Math.max(point.x, innerWidth - point.x),
      Math.max(point.y, innerHeight - point.y))
    const span = Math.max(GATHER.span, radius * 1.35 / GATHER.reach)
    if (gatherPage(point, { haze: ARRIVE.haze, span })) return

    // A clipped, expanding ring for browsers without WebGL.
    document.querySelector('.week-wave')?.remove()
    const wave = document.createElement('div')
    wave.className = 'week-wave'
    wave.setAttribute('aria-hidden', 'true')
    wave.style.cssText = 'position:fixed;inset:0;overflow:hidden;pointer-events:none;z-index:9999'
    const ring = wave.appendChild(document.createElement('div'))
    const r = radius * 1.15
    ring.style.cssText = `position:absolute;left:${point.x-r}px;top:${point.y-r}px;width:${2*r}px;height:${2*r}px;border-radius:50%;box-shadow:inset 0 0 28px #bbdcff42,inset 0 0 3px #fff6,0 0 20px #abcfff22`
    document.body.append(wave)
    const ripple = ring.animate([{transform:'scale(.02)',opacity:0},
      {opacity:1,offset:.12},{opacity:.6,offset:.75},{transform:'scale(1)',opacity:0}],
      {duration:680,easing:'cubic-bezier(.2,.48,.42,1)',fill:'both'})
    ripple.onfinish = ripple.oncancel = () => wave.remove()

    button.querySelector('svg')?.animate(
      [{ scale: '0.86' }, { scale: '1.17', offset: 0.58 }, { scale: '1' }],
      { duration: 260, easing: 'cubic-bezier(.2,.7,.3,1)' },
    )
  })
}

export function notify(message: string) { toast(message) }

function exerciseVideoTarget(address: string) {
  const ua = navigator.userAgent
  const ios = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  const androidChrome = /Android/i.test(ua) && /Chrome\//.test(ua) && !/; wv\)/.test(ua)
  if (!ios && !androidChrome) return address
  let video: URL
  try { video = new URL(address) } catch { return address }
  if (!/^(?:(?:www|m)\.)?youtube\.com$|^(?:www\.)?youtu\.be$/.test(video.hostname)
      || video.username || video.password || video.port) return address
  const id = video.hostname.endsWith('youtu.be') ? video.pathname.slice(1)
    : video.pathname === '/watch' ? video.searchParams.get('v')
    : video.pathname.match(/^\/(?:shorts|embed|live)\/([\w-]+)\/?$/)?.[1]
  if (!id || !/^[\w-]{11}$/.test(id)) return address
  const params = new URLSearchParams(video.search)
  params.delete('v')
  if (params.has('start') && !params.has('t')) params.set('t', params.get('start')!)
  const query = params.size ? '?' + params : ''
  // Use a real Universal Link on iOS, preserving the user's tap.
  if (ios) return 'https://youtu.be/' + id + query + video.hash
  if (video.hash) return address
  const path = 'www.youtube.com/watch?v=' + id + (query ? '&' + params : '')
  return 'intent://' + path + '#Intent;scheme=https;package=com.google.android.youtube;S.browser_fallback_url=' +
    encodeURIComponent('https://' + path) + ';end'
}

export function LinkButton({children,className,href,...props}: TrackerProps) {
  const raw = String(href ?? '').trim()
  const url = /^(?:(?:www|m|music)\.)?(?:youtube\.com|youtu\.be)\//i.test(raw) ? 'https://' + raw : raw
  const valid = /^https?:\/\/[^/\s]+/i.test(url)
  const pending = React.useRef<number | undefined>(undefined)
  const cancel = React.useCallback(() => {
    window.clearTimeout(pending.current)
    document.removeEventListener('visibilitychange', cancel)
  }, [])
  React.useEffect(() => cancel, [cancel])
  function openVideo(event: React.MouseEvent<HTMLAnchorElement>) {
    if (!valid) {
      event.preventDefault()
      toast('Проверьте ссылку на видео в конструкторе')
      return
    }
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
    const address = url
    cancel()
    document.addEventListener('visibilitychange', cancel, {once:true})
    pending.current = window.setTimeout(() => {
      cancel()
      if (document.hidden || !document.hasFocus()) return
      toast('Видео не открылось?', {action: {label:'Скопировать ссылку', onAction: async () => {
        try {
          await navigator.clipboard.writeText(address)
          toast('Ссылка скопирована')
        } catch {
          toast('Скопируйте ссылку вручную', {description: <input aria-label="Ссылка на видео" readOnly value={address} onFocus={e => e.currentTarget.select()} style={{width:'100%',userSelect:'text',fontSize:16}} />, duration:15000})
        }
      }}})
    }, 1800)
  }
  return <GlassButton asChild size="sm" material="tinted" className="tracker-control tracker-control-quiet tracker-video-link" tempo="quick">
    <a {...props} href={valid ? exerciseVideoTarget(url) : '#'} target={window.self === window.top ? '_self' : '_blank'}
       onClick={openVideo} className={className}>{children}</a>
  </GlassButton>
}

export function Journal({children,week,stats,open}: TrackerProps) {
  const [page,setPage] = React.useState('log')
  const [picker,metrics,log,charts] = React.Children.toArray(children)
  return <div className="journal-view animate-viewEnter" data-page={page}>
    <div className="log-head"><h1>Дневник</h1>{picker}</div>
    <div className="log-switch"><Tabs aria-label="Раздел дневника" items={[{value:'log',label:'Записи'},{value:'charts',label:'Прогресс'}]} value={page} onValueChange={setPage}/></div>
    <div className="history-split">
     <div className="journal-body">{page==='log'?log:<>{metrics}{charts}</>}</div>
     <aside className="journal-plan"><h2>Неделя {week.number}</h2>
         <div className="week-activity" aria-label="Тренировки выбранной недели">
     {week.workouts.map((t:any)=>{
       const progress=stats(t)
       return <button key={t.id} onClick={()=>open(t.id)} title={t.title}>
        <span>{t.shortTitle||t.title}</span><b>{t.status==='skipped'?'Пропущено':t.status==='rescheduled'?'Перенесено':progress.percent+'%'}</b>
        <progress value={progress.percent} max={100} aria-label={t.title}/>
       </button>
     })}
    </div>
     </aside>
    </div>
  </div>
}

function LogRow({entry:e}: TrackerProps) {
  const info = [e.progress,e.pullResults,e.feeling>0 && 'Усталость '+e.feeling+'/5',e.skin>0 && 'Пальцы '+e.skin+'/5']
  for (const [field,title,unit] of [['weight','Вес',' кг'],['edge','Планка',' мм'],['reps','Повторы','']]) {
    if (e[field]!=null && e[field]!=='') info.push(title+' '+e[field]+unit)
  }
  return <div className="log-row">
    <strong>{e.exerciseName}</strong>
    {e.text && <p>{e.text}</p>}
    {info.some(Boolean) && <div className="log-stats">{info.filter(Boolean).map((text,index)=><span key={index}>{text}</span>)}</div>}
  </div>
}

export function Logbook({entries,query,search,week,visit}: TrackerProps) {
  const [scope,setScope] = React.useState('week')
  const groups = new Map<string,TrackerProps[]>()
  for (const e of entries) {
    if (scope==='week' && e.weekNumber!==week) continue
    if (scope==='notes' && !e.text?.trim()) continue
    const key = JSON.stringify([e.weekId,e.workoutId])
    if (!groups.has(key)) groups.set(key,[])
    groups.get(key)!.push(e)
  }
  const filtered = !!query.trim() || scope!=='week'
  return <section className="journal-panel journal-notes log-book">
    <div className="log-title"><h2>История</h2><span role="status">{groups.size}</span>
     {filtered&&<button className="clear-log" onClick={()=>{setScope('week');search('')}}>Сбросить</button>}</div>
    <Input size="lg" type="search" className="journal-search" aria-label="Поиск по дневнику" placeholder="Поиск по дневнику" value={query} onValueChange={search}/>
    <div className="log-filters" role="group" aria-label="Фильтр записей">
      {Object.entries({week:'Неделя '+week,all:'Все',notes:'С заметками'}).map(([id,label])=>
        <GlassButton type="button" key={id} material="tinted" size="sm" tempo="quick" aria-pressed={scope===id} onClick={()=>setScope(id)}>{label}</GlassButton>)}
    </div>
    {!groups.size && <div className="log-empty">
      <strong>{filtered?'Нет подходящих записей':'Здесь появятся тренировки'}</strong>
      {filtered?<button onClick={()=>{setScope('week');search('')}}>Сбросить фильтры</button>:<p>Отметь упражнение или добавь заметку. Дневник обновится автоматически.</p>}
    </div>}
    {[...groups].map(([key,rows],index)=>{
      const e=rows[0]
      const summary=rows.find(item=>item.id.startsWith('wn-'))
      const exercises=rows.filter(item=>item!==summary).reverse()
      return <details className="log-session" key={key+scope+!!query.trim()} open={index===0||!!query.trim()}>
        <summary><span><small>Неделя {e.weekNumber}{e.date && ' · '+e.date.split('-').reverse().join('.')}</small>
          <strong>{e.workoutTitle}</strong></span>
          {summary?.progress && <span className="log-state">{summary.progress}</span>}
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="m3 6 5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.6"/></svg>
        </summary>
        {summary && (summary.text || summary.skin>0 || summary.feeling>0) && <LogRow entry={{...summary,progress:null}}/>}
        {exercises.map(item=><LogRow key={item.id} entry={item}/>)}
        <button className="log-open" onClick={()=>visit(e.weekId,e.workoutId)}>Открыть тренировку <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h10m-5-5 5 5-5 5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg></button>
      </details>
    })}
  </section>
}

export function DeleteWeek({number,onDelete}: {number:number; onDelete:()=>void}) {
  return <DeleteControl number={number} onDelete={onDelete}/>
}

export function DeleteControl({number,onDelete,preset,plan}: {number:number|string; onDelete:()=>void; preset?:string; plan?:string}) {
  const subject = plan!==undefined ? 'шаблон «'+plan+'»' : preset === undefined ? 'неделю '+number : 'пресет «'+preset+'»'
  const popup = useGlassPopup({tempo:'quick'})
  const confirmed = React.useRef<string|number|null>(null)
  return <Popover modal="trap-focus" onOpenChangeComplete={open=>{
    if (open || confirmed.current === null) return
    const target = confirmed.current
    confirmed.current = null
    if (target === number) onDelete()
  }}>
    <PopoverTrigger data-glass-host="" className="week-trash tracker-control tracker-control-icon relative grid place-items-center cursor-pointer"
      aria-label={'Удалить '+subject} title={plan!==undefined?"Удалить шаблон":preset===undefined?'Удалить неделю':'Удалить пресет'}>
      <GlassPopupAnchor popup={popup}/>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path className="trash-lid" style={{transformOrigin:'5px 6px'}} d="M4 6h16M9 6V3h6v3"/>
        <path d="M6 6l1 14a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-14M10 10v7m4-7v7"/>
      </svg>
    </PopoverTrigger>
    <PopoverContent data-glass-popup="" data-glass-skip="" align="center" sideOffset={12} collisionPadding={12}
      className="week-confirm rounded-3xl outline-none">
      <GlassPopupSurface popup={popup}/>
      <div data-glass-list="">
        <PopoverTitle data-glass-item="">Удалить {subject}?</PopoverTitle>
        <PopoverDescription data-glass-item="" style={{'--glass-i':1} as React.CSSProperties}>
          {plan!==undefined ? 'Тренировки в неделях сохранятся.' : preset === undefined ? 'Все тренировки, результаты и заметки этой недели исчезнут из трекера и дневника. Отменить удаление нельзя.' : 'Пресет исчезнет из списка. Текущие интервалы и отсчёт сохранятся.'}
        </PopoverDescription>
        <div className="week-confirm-actions" data-glass-item="" style={{'--glass-i':2} as React.CSSProperties}>
          <PopoverClose data-glass-pick="">Отмена</PopoverClose>
          <PopoverClose data-glass-pick="" onClick={()=>{confirmed.current=number}}>Удалить</PopoverClose>
        </div>
      </div>
    </PopoverContent>
  </Popover>
}

export function AddMark({selected=false}){
 return <b className="add-mark" data-glass-host="" aria-hidden="true"><GlassLayer material="tinted" optics={quietOptics} pull={false}/><GlassSwap>{selected?'✓':'＋'}</GlassSwap></b>
}

export function WeekButton({number,weeks,choose,children,label}: TrackerProps) {
  const popup = useGlassPopup({tempo:'quick'})
  return <WeekSelect value={String(number)} onValueChange={(value: unknown)=>{
    const index = weeks.findIndex((week:TrackerProps)=>String(week.number)===value)
    if(index>=0) choose(index)
  }}>
    <SelectTrigger data-glass-host="" data-glass-fill="" data-long-week={number >= 100 ? "" : undefined} className={label?"load-picker tracker-control":"week-index tracker-control cursor-pointer"}
      aria-label={label||'Неделя '+number+'. Выбрать неделю'} title={label||'Выбрать неделю'}>
      <GlassPopupAnchor popup={popup}/>
      {children}
    </SelectTrigger>
    <SelectContent data-glass-popup="" data-glass-skip="" align="center" sideOffset={12}
      className={`week-menu rounded-3xl p-1.5 outline-none${label?' load-menu':''}`}>
      <GlassPopupSurface popup={popup}/>
      <SelectList className="overflow-y-auto rounded-[18px] outline-none" aria-label={label||"Выбрать неделю"}>
        {weeks.map((week:TrackerProps,index:number)=>
          <SelectItem key={week.id} value={String(week.number)}
            style={{'--glass-i':Math.min(index,4)} as React.CSSProperties}
            className="flex items-center cursor-pointer rounded-2xl px-3.5 font-medium outline-none select-none">
            {week.label??('Неделя '+week.number)}
          </SelectItem>)}
      </SelectList>
    </SelectContent>
  </WeekSelect>
}

const timerGlyphs:Record<string,string> = {
  sound:'M3 9h4l5-4v14l-5-4H3z M16 8a6 6 0 0 1 0 8 M19 5a10 10 0 0 1 0 14',
  muted:'M3 9h4l5-4v14l-5-4H3z M16 9l6 6m0-6-6 6',
  start:'M7 5.5Q7 4 8.5 5L19 11q1.5 1 0 2L8.5 19Q7 20 7 18.5Z',
  stop:'M8 5v14M16 5v14', reset:'M4 10a8 8 0 1 1 1 6M4 4v6h6',
  skip:'M5 5l11 7-11 7zM19 5v14', plus:'M5 12h14M12 5v14', minus:'M5 12h14',
  clock:'M12 5a8 8 0 1 0 .01 0M10 2h4M12 9v4l3-2',
  grip:'M3 7h18M6 4v6m4-6v6m4-6v6m4-6v6M7 13l2 3v4m8-7-2 3v4',
  rest:'M4 6h13v6a6 6 0 0 1-6 6h-1a6 6 0 0 1-6-6zM17 7h2a3 3 0 1 1 0 6h-2M4 21h14',
  repeat:'M17 3l4 4-4 4M21 7H8a5 5 0 0 0-5 5m4 9-4-4 4-4m-4 4h13a5 5 0 0 0 5-5',
  sets:'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
  save:'M6 4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17l-6-4-6 4Z'
}
function TimerIcon({name}:{name:string}) {
  return <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill={name==='start'?'currentColor':'none'} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={timerGlyphs[name]}/></svg>
}
const IntervalRow = React.memo(function IntervalRow({item}:TrackerProps) {
  const [name,icon,value,change,min,max,unit,step]=item
  const [draft,setDraft]=React.useState<string|null>(null)
  const clamp=(n:number)=>Math.min(max,Math.max(min,Math.round(n)))
  return <div className="interval-row">
    <span><TimerIcon name={icon}/>{name}</span>
    <div className="interval-step">
      <GlassButton type="button" material="tinted" tempo="quick" size="sm" pull={false} aria-label={'Уменьшить — '+name} disabled={value<=min} onClick={()=>change(clamp(value-step))}><TimerIcon name="minus"/></GlassButton>
      <label><input aria-label={name} type="text" inputMode="numeric" value={draft??String(value)}
        onFocus={e=>e.target.select()} onChange={e=>{
          const raw=e.target.value.replace(/\D/g,'').slice(0,3)
          setDraft(raw)
          if(raw) change(clamp(Number(raw)))
        }} onBlur={()=>setDraft(null)} onKeyDown={e=>{if(e.key==='Enter') e.currentTarget.blur()}}/>
        {unit&&<span>с</span>}</label>
      <GlassButton type="button" material="tinted" tempo="quick" size="sm" pull={false} aria-label={'Увеличить — '+name} disabled={value>=max} onClick={()=>change(clamp(value+step))}><TimerIcon name="plus"/></GlassButton>
    </div>
  </div>
}, (a,b) => a.item.length === b.item.length && a.item.every((val:unknown,i:number) => val === b.item[i]))
const dialTicks=Array.from({length:60},(_,i)=><path key={i} d={i%5?'M120 5v2.5':'M120 3v6'} transform={'rotate('+i*6+' 120 120)'} opacity={i%5?.28:.65}/>)
// Keep the once-per-second update local to the digits, including the mini timer.
export function makeClock() {
  let ms=5000
  const listeners=new Set<()=>void>()
  return {read:()=>ms, subscribe:(fn:()=>void)=>{listeners.add(fn);return ()=>{listeners.delete(fn)}},
    write:(v:number)=>{if(ms!==v){ms=v;listeners.forEach(fn=>fn())}}}
}
export function ClockText({clock,format}:TrackerProps) {
  return format(React.useSyncExternalStore(clock.subscribe,clock.read))
}
function DialReading({clock,format,phase,prep,running,idle,label}:TrackerProps) {
  const time=React.useSyncExternalStore(clock.subscribe,clock.read)
  const digits=phase==='idle'?String(prep):format(time)
  const seconds=Number(digits)
  const unit=seconds%100>=11&&seconds%100<=14?'секунд':seconds%10===1?'секунда':[2,3,4].includes(seconds%10)?'секунды':'секунд'
  return <div className="chrono-read"><strong>{!running&&!idle?'На паузе':label}</strong>
    <div role="timer" className={digits.includes(':')?'long-time':''}>{digits}</div>
    <span>{digits.includes(':')?'мин : сек':unit}</span>
  </div>
}
export function TimerView({series,phase,label,running,sound,toggleSound,start,next,reset,arc,circ,clock,format,set,rep,settings,mode,choose,saved,save,remove,name,rename}:TrackerProps) {
  const [focus,setFocus]=React.useState(false)
  const [pane,showPane]=React.useState('setup')
  const [prep,...values]=settings.map((s:any[])=>s[2])
  const [hang,pause,rest,reps,sets]=series.index<0?values:series.configuration

  const idle=phase==='idle'||phase==='done'
  const title=mode==='repeaters'?'Серийные висы':mode==='maxhang'?'Тяжёлые висы':saved[mode]?.name ?? 'Свои интервалы'
  return <div className="timer-view chronos animate-viewEnter" data-phase={phase} data-focus={focus}>
    <section className="clock-face">
      <header><div><h1>Таймер</h1><p>{title}</p></div>
        <Button className="focus-toggle" aria-pressed={focus} onClick={()=>{setFocus(!focus);window.scrollTo(0,0)}}>{focus?'Настроить':'Фокус'}</Button>
        <Button className="sound-key" aria-pressed={sound} title={sound?'Выключить звук':'Включить звук'} onClick={toggleSound} icon={<TimerIcon name={sound?'sound':'muted'}/>}/>
      </header>
      <div className="chrono-dial">
        <svg viewBox="0 0 240 240" aria-hidden="true">
          <g stroke="currentColor" strokeLinecap="round" strokeWidth="1.1">{dialTicks}</g>
          <g transform="rotate(-90 120 120)" fill="none" strokeWidth="3.6">
            <circle cx="120" cy="120" r="104" stroke="var(--tracker-line)"/>
            <circle cx="120" cy="120" r="104" stroke="var(--phase)" strokeLinecap="round" strokeDasharray={circ} ref={arc} className="timer-arc"/>
          </g>
        </svg>
        <DialReading {...{clock,format,phase,prep,running,idle,label}}/>
      </div>
      <div className="clock-count"><span>{reps>1?'Серия':'Подход'} <b>{set}</b> / {sets}</span>
        {reps>1&&<span>Вис <b>{rep}</b> / {reps}</span>}</div>
      <div className="phase-preview">
        <span>Работа <b>{hang} с</b></span>
        {reps>1&&<span>Пауза <b>{pause} с</b></span>}
        {sets>1&&<span>Отдых <b>{rest} с</b></span>}
      </div>
      <SeriesStrip series={series} clock={clock}/>
      <div className="clock-keys">
        <Button aria-label="Сбросить таймер" title="Сбросить" onClick={reset} icon={<TimerIcon name="reset"/>}/>
        <Button className="run-key" onClick={start} icon={<TimerIcon name={running?'stop':'start'}/>}>{running?'Пауза':idle?'Старт':'Продолжить'}</Button>
        <Button aria-label="Пропустить этап" title="Следующая фаза" disabled={idle} onClick={next} icon={<TimerIcon name="skip"/>}/>
      </div>
    </section>
    <div className="clock-desk" data-pane={pane}>
    <Tabs className="shelf-tabs" aria-label="Управление таймером" value={pane} onValueChange={showPane} items={[{value:'setup',label:'Интервалы'},{value:'saved',label:'Мои пресеты'}]}/>
    <div className="clock-mode">
      <Tabs aria-label="Режим таймера" className="timer-modes" value={typeof mode==='string'?mode:null} onValueChange={choose}
        items={[{value:'repeaters',label:'Серийные висы'},{value:'maxhang',label:'Тяжёлые висы'}]}/>
    </div>
    <section className="interval-panel">
      {!idle&&<p className="tip">Изменения интервалов применятся при следующем запуске.</p>}
      <div className="interval-groups">{[[0,1,2,3],[4,5]].map((ids,index)=><div key={index}><h3>{index?'Повторы':'Время'}</h3>{ids.map(id=><IntervalRow key={id} item={settings[id]}/>)}</div>)}</div>
    </section>
    <form className="clock-save" onSubmit={save}>
      <Input aria-label="Название пресета" placeholder="Название пресета" maxLength={60} value={name} onValueChange={rename} required/>
      <Button type="button" onClick={ev=>{save(ev);showPane("saved")}} disabled={!name.trim()} icon={<TimerIcon name="save"/>}>Сохранить</Button>
    </form>
    {saved.length>0&&<section className="saved-timers" aria-label="Сохранённые пресеты">
      <h2>Сохранённые интервалы</h2>
      {saved.map((v:any,i:number)=><div className="saved-timer" key={i+':'+v.name}>
        <Button type="button" className="preset-load" aria-pressed={mode===i} onClick={()=>choose(i)}>
          <span>{v.name}<small>{v.sets} × {v.reps} · {v.hang} с / {v.pause} с</small></span>
        </Button>
        <DeleteControl number={i} preset={v.name} onDelete={()=>remove(v)}/>
      </div>)}
    </section>}
    {!saved.length&&pane==='saved'&&<p className="tip">Выбери интервалы, введи название и сохрани свой первый пресет.</p>}
    </div>
  </div>
}

// A palette change only updates the shell and the selector. The workout subtree
// keeps its element identity, including every controlled input and its focus.
const Palette = React.createContext<{value:string, change:(next:string)=>void} | null>(null)
export function ThemeRoot({initial, save, children}: TrackerProps) {
  const [value,setValue] = React.useState(initial)
  React.useInsertionEffect(() => {
    document.documentElement.dataset.theme = value
  }, [value])
  const change = (next:string) => {
    if (next === value) return
    setValue(next)
    save(next)
  }
  return <Palette.Provider value={{value, change}}>
    <div data-theme={value} className={'tracker-v2 min-h-screen apple-'+value}>{children}</div>
  </Palette.Provider>
}
export function ThemePicker(props:TrackerProps) {
  const palette = React.useContext(Palette)!
  return <Tabs {...props} className="theme-picker" value={palette.value} onValueChange={palette.change}/>
}

// Validate the nested data before changing any of the user's saved weeks.
export function validBackup(file:TrackerProps) {
  const validText = (value:unknown) => value == null || typeof value === 'string'
  const distinct = (list:any[]) => Array.isArray(list) && list.every(x=>typeof x?.id==='string' && x.id) &&
    new Set(list.map(x=>x.id)).size === list.length
  const validCount = (v:unknown, max:number) => v == null || (typeof v==='number' && Number.isInteger(v) && v>=1 && v<=max)
  const workouts = (rows:any[]) => distinct(rows) && rows.every(row =>
    typeof row.title==='string' && validText(row.description) && validText(row.icon) &&
    (row.groups==null || Array.isArray(row.groups) && row.groups.every(g=>typeof g==='string')) &&
    validText(row.note) && validText(row.shortTitle) &&
    distinct(row.exercises) && row.exercises.every((exercise:any)=>
      typeof exercise.name==='string' && validText(exercise.note) && validText(exercise.description) &&
      validText(exercise.group) && validText(exercise.instruction) && validText(exercise.videoUrl) &&
      validCount(exercise.sets,12) && validCount(exercise.series,8) &&
      (exercise.checks == null || Array.isArray(exercise.checks)) &&
      (exercise.metrics == null || Array.isArray(exercise.metrics)) &&
      (exercise.pullSets == null || (Array.isArray(exercise.pullSets) && exercise.pullSets.every((set:any)=>set && typeof set==='object')))
    ))
  const st=file?.studio
  if(st!=null && (!Array.isArray(st.plans)||!Array.isArray(st.library)||
    (st.plans.length&&!workouts(st.plans))||!distinct(st.library)||
    !workouts([{id:'catalog',title:'',exercises:st.library}])||
    (st.drafts!=null&&!workouts(st.drafts))||
    (st.programs!=null&&(!distinct(st.programs)||!st.programs.every(p=>typeof p.title==='string' && Array.isArray(p.rows)&&p.rows.length>0&&p.rows.every(row=>Array.isArray(row)&&row.every(id=>typeof id==='string')))))||
    (st.exerciseDraft!=null&&typeof st.exerciseDraft.name!=='string')||
    (st.draft!=null&&!workouts([st.draft]))))return false
  return distinct(file?.weeks) && file.weeks.length>0 &&
    file.weeks.every((week:any)=>Number.isInteger(week.number) && week.number>0 && workouts(week.workouts)) &&
    new Set(file.weeks.map((week:any)=>week.number)).size===file.weeks.length &&
    (file.template == null || workouts(file.template))
}

export function useReturnPosition(page:string,key:string){
  const last=React.useRef({key:'',y:0})
  React.useEffect(()=>{
    if(page!=='workouts')return
    if(last.current.key===key)window.scrollTo({top:last.current.y,behavior:'instant'})
    const remember=()=>{last.current={key,y:window.scrollY}}
    remember()
    window.addEventListener('scroll',remember,{passive:true})
    return ()=>window.removeEventListener('scroll',remember)
  },[page,key])
}

export function Jump({rows,status}:TrackerProps){
 const [active,toggle]=React.useState(false)
 const [query,search]=React.useState('')
 const matches=rows.map((entry,i)=>({entry,i})).filter(({entry})=>entry.name.toLowerCase().includes(query.trim().toLowerCase()))
 const next=rows.findIndex(e=>!['skipped','rescheduled'].includes(e.status)&&(!e.checks?.length||!e.checks.every(Boolean)))
 function jump(i:number){
   toggle(false);search('')
   requestAnimationFrame(()=>{
    const row=document.querySelectorAll<HTMLButtonElement>('.compact .reveal')[i]
    row?.focus({preventScroll:true})
    row?.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
   })
 }
 if(rows.length<6)return null
 return <div className="jump">
  <div><button onClick={()=>toggle(!active)} aria-expanded={active}>{active?'Закрыть поиск':'Найти упражнение'}</button>
  {status!=='done'&&next>=0&&<button onClick={()=>jump(next)}>К следующему ↓</button>}</div>
  {active&&<section className="animate-viewEnter">
   <input type="search" autoFocus aria-label="Поиск упражнения" placeholder="Например, висы" value={query} onChange={ev=>search(ev.target.value)} onKeyDown={ev=>{if(ev.key==='Escape')toggle(false);if(ev.key==='Enter'&&matches.length)jump(matches[0].i)}}/>
   {matches.map(({entry,i})=><button key={entry.id} onClick={()=>jump(i)}>{i+1}. {entry.name}</button>)}
   {!matches.length&&<p role="status">Ничего не найдено</p>}
  </section>}
 </div>
}

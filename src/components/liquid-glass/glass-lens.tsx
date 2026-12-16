'use client'

// GlassLens — the sliding glass lens of a segmented control / tab bar. Bring your own
// options (Radix Tabs, a radiogroup, anything) and put the lens first in the container:
//
//   <div role="radiogroup" data-glass-host className="relative isolate …">
//     <GlassLens value={value} />
//     {options.map(o => (
//       <button role="radio" aria-checked={o === value} …>
//         {o === value && <span data-glass-highlight className="absolute inset-0 rounded-full bg-white" />}
//         <span className="relative z-20">{o}</span>
//       </button>
//     ))}
//   </div>
//
// Contract: options carry role="radio" or role="tab"; the selected option contains the
// flat highlight element marked `data-glass-highlight`. Its background colour is the
// lens colour and its corners are the lens's corners: `rounded-full` travels as a pill,
// `rounded-lg` as a rounded rectangle, and the corners grow with the lens as it swells.
// When the selection changes the lens leaves the old highlight, swells into clear glass
// that bends and magnifies the options it passes, then settles into the flat highlight
// again. A label reads in the selected colour wherever the lens covers it and in its own
// colour everywhere else: the colour is cut to the lens's shape, it does not fade. (Under
// clear glass that holds only where the selected colour reads on the track at least as well
// as the label's own; a dark label on a white pill over a dark track keeps its own.) Press and hold opens the glass where the press lands: on the selected option the
// lens opens in place; on another, glass grows out of the press while the highlight fades,
// and settles there when the press is let go (a quick click still travels). Drag it and
// release to select. While the lens is visible the container carries:
//   data-glass-moving     — hide the flat highlight:  [[data-glass-moving]_&]:opacity-0
//   data-glass-traveling  — paint the selected label as unselected, so it reads under clear glass
// Without WebGL2 or with reduced motion the highlight simply jumps. COPY VERBATIM. MIT.

import { useEffect, useLayoutEffect, useRef } from 'react'

import { drawAround } from './dom-snapshot'
import { GlassStyles } from './glass-layer'
import { SPRINGS, clamp, getGlassEngine, lerp, stepSpring, surfaceColorOf, type GlassView, type Rgb, type Spring } from './engine'

/** One option is designed 80 units tall; the optics are scaled to the slider's 120-unit lens. */
const OPTION_UNITS = 80
const OPTICS = (OPTION_UNITS * 1.35) / 120
/** The lens swells while it travels: width +8 %, height +18 %. */
const TRAVEL_W = 0.08
const TRAVEL_H = 0.18
const SLIDE_SPRING = { omega: 23, zeta: 0.8 }
const PRESS_SPRING = { omega: 24, zeta: 0.76 }
/** A press on another option is held this long (ms) before glass appears under it; a quicker click sends the lens travelling. */
const HOLD = 85
/** The click that chooses comes right after the press is let go: this long (ms) without one, and the glass that appeared goes out. */
const GRACE = 65

/** An option's centre and size; `r` = its corner radius in px, null for a pill. */
type Box = { x: number; y: number; w: number; h: number; r: number | null }

/** The corner radius of `el` in px (`rounded-lg`, `50%`) on a w × h box. */
function cornerOf(el: Element, w: number, h: number) {
  const v = getComputedStyle(el).borderTopLeftRadius
  return v.endsWith('%') ? (Math.min(w, h) * parseFloat(v)) / 100 : parseFloat(v) || 0
}

const svgCache = new WeakMap<Element, Map<string, HTMLImageElement>>()

function drawSvg(ctx: CanvasRenderingContext2D, el: SVGSVGElement, color: string, x: number, y: number, w: number, h: number, redraw: () => void) {
  let byColor = svgCache.get(el)
  if (!byColor) svgCache.set(el, (byColor = new Map()))
  let img = byColor.get(color)
  if (!img) {
    const clone = el.cloneNode(true) as SVGSVGElement
    clone.removeAttribute('class')
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
    clone.setAttribute('width', String(w))
    clone.setAttribute('height', String(h))
    clone.style.color = color
    img = new Image()
    img.onload = redraw
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(clone))}`
    byColor.set(color, img)
  }
  if (img.complete && img.naturalWidth) ctx.drawImage(img, x, y, w, h)
}

const visible = (c: string) => !!c && c !== 'transparent' && !/rgba\(.*,\s*0\)$/.test(c) && !/\/\s*0\)$/.test(c)

/**
 * Paints the container into `back` (everything beneath the lens) and the labels into `front` in
 * the selected colour. `through` is the colour a label has beneath the clear lens.
 */
function paintOptions(
  back: CanvasRenderingContext2D,
  front: CanvasRenderingContext2D,
  root: HTMLElement,
  selectedColor: string,
  through: (own: string) => string,
  redraw: () => void,
) {
  const o = root.getBoundingClientRect()
  let lang: string | undefined
  try {
    lang = Intl.getCanonicalLocales(document.documentElement.lang)[0]
  } catch {
    // Not a language tag: the default locale's rules apply.
  }
  const workout = root.classList.contains('workout-picker')
  const walk = (el: Element, accent?: string) => {
    // Each workout has its own accent, even before a press commits the selection.
    if (workout && el.matches('[role="radio"]')) {
      const icon = el.querySelector('svg')
      if (icon) accent = getComputedStyle(icon).color
    }
    if (el instanceof HTMLCanvasElement || el.hasAttribute('data-glass-highlight')) return
    const st = getComputedStyle(el)
    if (st.display === 'none' || st.visibility === 'hidden') return
    const r = el.getBoundingClientRect()
    const x = r.left - o.left
    const y = r.top - o.top
    if (el instanceof SVGSVGElement) {
      if (r.width < 1 || r.height < 1) return
      drawSvg(back, el, accent ?? through(st.color), x, y, r.width, r.height, redraw)
      drawSvg(front, el, accent ?? selectedColor, x, y, r.width, r.height, redraw)
      return
    }
    if (st.display !== 'contents' && r.width > 1 && r.height > 1) {
      const radius = Math.min(parseFloat(st.borderTopLeftRadius) || 0, r.width / 2, r.height / 2)
      if (visible(st.backgroundColor)) {
        back.beginPath()
        back.roundRect(x, y, r.width, r.height, radius)
        back.fillStyle = st.backgroundColor
        back.fill()
      }
      const bw = parseFloat(st.borderTopWidth) || 0
      if (bw > 0 && st.borderTopStyle !== 'none' && visible(st.borderTopColor)) {
        back.beginPath()
        back.roundRect(x + bw / 2, y + bw / 2, r.width - bw, r.height - bw, Math.max(0, radius - bw / 2))
        back.lineWidth = bw
        back.strokeStyle = st.borderTopColor
        back.stroke()
      }
    }
    for (const n of el.childNodes) {
      if (n instanceof Element) walk(n, accent)
      else if (n.nodeType === Node.TEXT_NODE && n.textContent?.trim()) {
        const range = document.createRange()
        range.selectNodeContents(n)
        // Match browser line breaks instead of painting a single clipped string.
        const raw = n.textContent
        const lines: {text: string; box: DOMRect}[] = []
        if (range.getClientRects().length <= 1) {
          lines.push({text: raw.trim(), box: range.getBoundingClientRect()})
        } else {
          for (const word of raw.matchAll(/\S+/gu)) {
            const start = word.index!
            range.setStart(n, start)
            range.setEnd(n, start + word[0].length)
            const box = range.getBoundingClientRect()
            const last = lines[lines.length - 1]
            if (last && Math.abs(last.box.top - box.top) < 1) last.text += ' ' + word[0]
            else lines.push({text: word[0], box})
          }
        }
        for (const [ctx, color] of [
          [back, accent ?? through(st.color)],
          [front, accent ?? selectedColor],
        ] as const) {
          ctx.font = `${st.fontStyle} ${st.fontWeight} ${st.fontSize} ${st.fontFamily}`
          ctx.letterSpacing = st.letterSpacing === 'normal' ? '0px' : st.letterSpacing
          ctx.textAlign = 'left'
          ctx.textBaseline = 'alphabetic'
          ctx.fillStyle = color
          for (const {text: line, box: m} of lines) {
            if (m.width < 1) continue
            const text = st.textTransform === 'uppercase' ? line.toLocaleUpperCase(lang) : st.textTransform === 'lowercase' ? line.toLocaleLowerCase(lang) : line
            const mt = ctx.measureText(text)
            ctx.fillText(text, m.left - o.left, m.top - o.top + (m.height - mt.fontBoundingBoxAscent - mt.fontBoundingBoxDescent) / 2 + mt.fontBoundingBoxAscent)
          }
        }
      }
    }
  }
  walk(root)
}

export type GlassLensProps = {
  /** The selected value (any change slides the lens). `null` = nothing selected. */
  value: string | number | null
  /** Drag axis. Omit to follow `aria-orientation` / `data-orientation` on the container, or the options' layout. */
  orientation?: 'horizontal' | 'vertical'
  disabled?: boolean
}

export function GlassLens({ value, orientation, disabled = false }: GlassLensProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const syncRef = useRef<((slide: boolean) => void) | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const root = canvas?.parentElement
    const ctx = canvas?.getContext('2d')
    const engine = disabled ? null : getGlassEngine()
    if (!canvas || !root || !ctx || !engine) return
    // Mobile navigation only. Derive expansion from the same spring as refraction.
    const dock = orientation === 'horizontal' && root.classList.contains('main-navigation')
    const slideSpring = dock ? { omega: 26, zeta: .81 } : SLIDE_SPRING
    const liftSpring = dock ? { omega: 36, zeta: .81 } : PRESS_SPRING
    const settleSpring = { omega: 24, zeta: .57 }
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')

    let target: Box | null = null
    let active = false
    let vertical = false
    let pressed = false
    /** The one pointer a press follows: a second finger on the options changes nothing. */
    let finger = -1
    /** Whether the selection last changed by a key (an arrow): the lens is there at once then, as a key is pressed often. */
    let byKey = false
    /** Drag coordinates along the container; after `appear()`, the cross-axis coordinate stays where the press landed. */
    let dragX: number | null = null
    let dragY: number | null = null
    /** Glass that appeared under a press on another option, apart from the selection: nothing is chosen yet. */
    let apart = false
    /** That glass going out again: the press ended and chose nothing. */
    let leaving = false
    let holdTimer = 0
    let graceTimer = 0
    /** The selected highlight, faded out while the glass is apart from it. */
    let fade: Animation | null = null
    let color: Rgb = [0, 0, 0]
    let surface: Rgb = [1, 1, 1]
    let selectedColor = 'white'
    /** The track the options sit on, as the clear lens shows it. */
    let track: Rgb = [1, 1, 1]
    const luminance = (c: readonly number[]) => {
      const [r, g, b] = c.map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    /** How well a colour reads on the track: its contrast with it, 1 to 21. */
    const reads = (css: string) => {
      const c = engine.resolveColor(css)
      const a = luminance([0, 1, 2].map((i) => lerp(track[i], c[i], c[3])))
      const b = luminance(track)
      return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
    }
    // Beneath the clear lens a label takes the selected colour too, so the colour changes at the
    // lens's edge. Not where the label would be lost on the track: there it keeps its own.
    const through = (own: string) => (reads(selectedColor) >= reads(own) ? selectedColor : own)
    const mx: Spring = { x: 0, v: 0 }
    const my: Spring = { x: 0, v: 0 }
    const mw: Spring = { x: 0, v: 0 }
    const mh: Spring = { x: 0, v: 0 }
    /** Corner radius (px) of a rounded-rectangle lens; it travels with the size. */
    const mr: Spring = { x: 0, v: 0 }
    const press: Spring = { x: 0, v: 0 }
    /** The size of glass that appears apart from the selection: it grows out of the press, 0 to 1. */
    const bud: Spring = { x: 1, v: 0 }
    const place = (b: Box) => {
      mx.x = b.x
      my.x = b.y
      mw.x = b.w
      mh.x = b.h
      mr.x = b.r ?? Math.min(b.w, b.h) / 2
      mx.v = my.v = mw.v = mh.v = mr.v = 0
    }
    const options = () => {
      const a = root.getBoundingClientRect()
      return [...root.querySelectorAll<HTMLElement>('[role="radio"], [role="tab"]')].map((el) => {
        const b = el.getBoundingClientRect()
        return { el, x: b.left - a.left + b.width / 2, y: b.top - a.top + b.height / 2, w: b.width, h: b.height }
      })
    }
    const isColumn = (list: ReturnType<typeof options>) =>
      list.length >= 2 &&
      Math.min(...list.map((o) => o.x + o.w / 2)) > Math.max(...list.map((o) => o.x - o.w / 2)) &&
      Math.max(...list.map((o) => o.y)) - Math.min(...list.map((o) => o.y)) > 0.5
    const syncOrientation = () => {
      if (orientation === 'vertical' || orientation === 'horizontal') vertical = orientation === 'vertical'
      else {
        const attr = root.getAttribute('aria-orientation') ?? root.getAttribute('data-orientation')
        vertical = attr === 'vertical' || attr === 'horizontal' ? attr === 'vertical' : isColumn(options())
      }
      root.style.touchAction = vertical ? 'pan-x' : 'pan-y'
    }
    const clampGoal = (x: number, y: number, all: ReturnType<typeof options>, near: ReturnType<typeof options>[number], r: number | null): Box => {
      if (vertical) {
        const ys = all.map((o) => o.y)
        return { x: near.x, y: clamp(y, Math.min(...ys), Math.max(...ys)), w: near.w, h: near.h, r }
      }
      const xs = all.map((o) => o.x)
      return { x: clamp(x, Math.min(...xs), Math.max(...xs)), y: near.y, w: near.w, h: near.h, r }
    }
    const nearest = (x: number, y: number, list = options()) => {
      const col = vertical && isColumn(list)
      let best: ReturnType<typeof options>[number] | null = null
      let d = Infinity
      for (const o of list) {
        const dd = vertical
          ? Math.abs(o.y - y) + (col ? 0 : Math.max(0, Math.abs(o.x - x) - o.w / 2) * 4)
          : Math.abs(o.x - x) + Math.abs(o.y - y) * 4
        if (dd < d) {
          d = dd
          best = o
        }
      }
      return best
    }
    // Change only the two layers that cross-fade, not inherited styles on the full rail.
    let mixed: HTMLElement | null = null
    function releaseMix(mix = 1) {
      if (mix === 1 && !mixed) return
      const next = mix < 1 ? root!.querySelector<HTMLElement>('[data-glass-highlight]') : null
      if (mixed && mixed !== next) mixed.style.removeProperty('--tab-glass-mix')
      mixed = next
      if (next) {
        next.style.setProperty('--tab-glass-mix',String(mix))
        canvas!.style.setProperty('--tab-glass-mix',String(mix))
      } else canvas!.style.removeProperty('--tab-glass-mix')
    }
    let colorTimer = 0
    const stop = () => {
      delete canvas.dataset.lensReady
      paintedState = ''
      active = false
      press.x = press.v = 0
      apart = leaving = false
      bud.x = 1
      bud.v = 0
      fade?.cancel()
      fade = null
      if (target) place(target)
      releaseMix()
      delete root.dataset.glassMoving
      if (dock) root.style.removeProperty('--lift')
      delete root.dataset.glassTraveling
      view.dirty = true
      clearTimeout(colorTimer)
      colorTimer = window.setTimeout(() => {
        const el = root.querySelector('[data-glass-highlight]')?.parentElement
        if (!active && el) selectedColor = getComputedStyle(el).color
      }, 400)
    }
    const start = () => {
      if (active || !target) return
      clearTimeout(colorTimer)
      place(target)
      active = true
    }

    // The moving lens samples the same label textures until the rail changes.
    const cacheLabels = root.matches('.workout-picker,.main-navigation,.timer-modes,.wellbeing-control')
    let paintedState = ''
    const view: GlassView = {
      canvas,
      ctx,
      dirty: false,
      visible: false,
      step: (dt, still) => {
        if (!active || !target) return false
        if (still) {
          stop()
          return false
        }
        let goal: Box = target
        const dragging = dragX !== null || dragY !== null
        if (dragging) {
          const all = options()
          const px = dragX ?? mx.x
          const py = dragY ?? my.x
          const near = nearest(px, py, all)
          if (near && all.length) goal = clampGoal(px, py, all, near, target.r)
        } else if (apart) goal = { x: mx.x, y: my.x, w: mw.x, h: mh.x, r: target.r } // Let go, it stays where it appeared.
        const spring = dragging ? SPRINGS.drag : slideSpring
        const a = stepSpring(mx, goal.x, spring, dt)
        const b = stepSpring(my, goal.y, spring, dt)
        const c = stepSpring(mw, goal.w, spring, dt)
        const d = stepSpring(mh, goal.h, spring, dt)
        const f = goal.r !== null && stepSpring(mr, goal.r, spring, dt)
        // The lens stays clear until it is within 6 % of an option's size along its axis from its target.
        const traveling = !dragging && Math.hypot(mx.x - goal.x, my.x - goal.y) > (vertical ? target.h : target.w) * 0.06
        // Glass apart from the selection stays clear, on its way out too.
        const open = pressed || traveling || apart
        root.toggleAttribute('data-glass-traveling', open && !leaving && 'glassMoving' in root.dataset)
        const e = stepSpring(press, open ? 1 : 0, dock && !open ? settleSpring : liftSpring, dt)
        const g = stepSpring(bud, leaving ? 0 : 1, PRESS_SPRING, dt)
        if (leaving && bud.x < 0.02) {
          stop()
          return false
        }
        const moving = a || b || c || d || e || f || g
        // The lens has landed, and stays for as long as its light does: handed back to the flat
        // highlight sooner, the rest of the light would go out in one frame.
        if (!moving && !pressed && !apart && !engine.lit(view)) stop()
        return moving
      },
      lens: (refresh) => {
        if (refresh) paintedState = ''
        if (!active || !target) return null
        // Glass that appears apart from the selection grows out of the press, whole and already
        // clear: the open lens, scaled about its centre.
        const s = clamp(bud.x, 0, 1.15)
        if (s < 0.02) return null
        const p = clamp(press.x, -0.12, 1.15)
        const pc = clamp(press.x)
        // Composite only on release, using the existing optics. No independent clock.
        const releasing = !pressed && !apart && !leaving && dragX === null && dragY === null &&
          root.hasAttribute('data-glass-moving') && !root.hasAttribute('data-glass-traveling') && (press.v <= 0 || pc < .01)
        // Hand off to the resting pill before the first undershoot. The signed
        // spring continues to deform it, without flashing the lens back on.
        const mix = dock && !pressed && !apart && !leaving && !root.hasAttribute('data-glass-traveling')
          ? clamp((pc - .08) / .52)
          : releasing ? clamp((pc - .01) / .49) : 1
        releaseMix(mix)
        const padX = dock ? 26 : 16
        // Room for the larger of the lens and its target: it may travel between sizes.
        const tall = Math.max(target.h, mh.x)
        const padTop = Math.round(tall * 0.3 + 6)
        const padBottom = Math.round(tall * 1.1 + 8)
        const box = root.getBoundingClientRect()
        // The optics follow the lens's own height, so they scale as it changes size.
        const unit = (mh.x / OPTION_UNITS) * s
        if (dock) root.style.setProperty('--lift', String(Math.round(p * s * 1000) / 1000))
        const swell = 1 + (dock ? .36 : TRAVEL_H) * p
        const hx = (mw.x / 2) * (dock ? 1.09 + .265 * p : 1 + TRAVEL_W * p) * s
        const hy = (mh.x / 2) * swell * s
        const bevel = lerp(OPTION_UNITS * 0.42, 62 * OPTICS, pc)
        const pill = target.r === null
        // The highlight's corners, growing with the glass; a pill stays a pill.
        const labelKey = cacheLabels ? [padTop, selectedColor, 'glassMoving' in root.dataset,
          'glassTraveling' in root.dataset].join('|') : ''
        const radius = pill ? 999 : Math.min(mr.x * swell * s, hx, hy)
        return {
          left: -padX,
          top: -padTop,
          width: root.offsetWidth + 2 * padX,
          height: root.offsetHeight + padTop + padBottom,
          unit,
          cx: padX + mx.x,
          cy: padTop + my.x,
          hx,
          hy,
          radius,
          bodyX: 0,
          // Shading deeper than a square corner would meet in diagonal seams: the bevel stays
          // within the corner, and the bend keeps the depth it has on a pill.
          bevel: pill ? bevel : Math.min(bevel, (radius / unit) * 1.2),
          band: pill ? undefined : bevel * 0.35,
          shadow: 0,
          shadowSoftness: 34 * OPTICS * lerp(0.6, 1, pc),
          shadowOffset: 22 * OPTICS * lerp(0.5, 1, pc),
          strength: pc,
          color,
          surface: track,
          edgeClear: 0,
          refraction: {
            reusePaint: cacheLabels && paintedState === labelKey,
            paint: (back, front) => {
              paintedState = labelKey
              back.translate(padX, padTop)
              front.translate(padX, padTop)
              paintOptions(back, front, root, selectedColor, through, () => {
                paintedState = ''
                view.dirty = true
                engine.wake()
              })
            },
            capsuleOptics: dock,
            refract: lerp(6, dock ? 23 : 37, pc) * OPTICS * lerp(0.06, 1, pc),
            magnify: (dock ? .19 : .12) * pc,
            dispersion: dock ? .13 * pc : 0,
            blurCenter: 0,
            blurEdge: 0,
            frost: 0,
          },
          tune: { rim: 0.45, fresnel: 0.35, reflection: 0, inner: 0, caustic: 0.25, mirror: dock ? .08 : .3, mirrorDim: 0 },
          cursorLight: false,
          pointerLight: false,
          // What the lens's rim mirrors while it travels (clear): the page around the options.
          reflection: {
            height: tall,
            paint: (around, reach) => {
              drawAround(around, document.body, { left: box.left - padX, top: box.top - padTop, width: root.offsetWidth + 2 * padX, height: root.offsetHeight + padTop + padBottom }, reach, {
                skip: (el) => el === canvas || el.hasAttribute('data-glass-skip'),
                onStale: () => {
                  view.dirty = true
                  engine.wake()
                },
              })
            },
          },
          screenX: box.left + mx.x,
          screenY: box.top + my.x,
        }
      },
      // The flat highlight hides only once the lens has drawn its first frame.
      drawn: () => {
        if (!active || 'glassMoving' in root.dataset) return
        root.dataset.glassMoving = ''
        root.dataset.glassTraveling = ''
      },
      lost: () => {
        syncRef.current = null
        delete canvas.dataset.lensReady
        clearTimeout(holdTimer)
        clearTimeout(graceTimer)
        pressed = false
        finger = -1
        dragX = dragY = null
        stop()
      },
    }

    const measure = (): Box | null => {
      const hl = root.querySelector<HTMLElement>('[data-glass-highlight]')
      const el = hl?.parentElement
      if (!hl || !el) return null
      const a = root.getBoundingClientRect()
      const b = el.getBoundingClientRect()
      if (b.width < 2 || b.height < 2) return null
      const c = engine.resolveColor(getComputedStyle(hl).backgroundColor)
      color = [c[0], c[1], c[2]]
      const s = engine.resolveColor(surfaceColorOf(root.parentElement))
      surface = [s[0], s[1], s[2]]
      const t = engine.resolveColor(getComputedStyle(root, dock ? '::before' : null).backgroundColor)
      track = [lerp(s[0], t[0], t[3]), lerp(s[1], t[1], t[3]), lerp(s[2], t[2], t[3])]
      if (dock) color = color.map((channel, i) => lerp(track[i], channel, c[3])) as [number, number, number]
      const st = getComputedStyle(el)
      if (!active) selectedColor = st.color
      // The corners the highlight shows: its own, or its option's when the option clips it.
      let r = cornerOf(hl, b.width, b.height)
      if (st.overflowX !== 'visible' || st.overflowY !== 'visible') r = Math.max(r, cornerOf(el, b.width, b.height))
      const w = b.width
      const h = b.height
      return { x: b.left - a.left + w / 2, y: b.top - a.top + h / 2, w, h, r: r >= Math.min(w, h) / 2 - 0.5 ? null : r }
    }
    const sync = (slide: boolean) => {
      const keepColor = selectedColor
      const old = target
      const next = measure()
      const same =
        !!next &&
        !!old &&
        Math.abs(next.x - old.x) < 0.5 &&
        Math.abs(next.y - old.y) < 0.5 &&
        Math.abs(next.w - old.w) < 0.5 &&
        Math.abs(next.h - old.h) < 0.5 &&
        next.r === old.r
      if (same) return
      // Glass that appeared under the press is the selection's lens from here on: it settles.
      if (apart) {
        apart = leaving = false
        clearTimeout(graceTimer)
        fade?.cancel()
        fade = null
      }
      if (!slide || byKey || !next || !old || !view.visible || reduced.matches) {
        target = next
        if (active && !pressed) stop()
        return
      }
      // Claim only transitions that the renderer actually takes on.
      canvas.dataset.lensReady = ''
      selectedColor = keepColor
      start()
      target = next
      engine.wake()
    }
    const invalidateLabels = () => { paintedState = '' }
    const labelObserver = new MutationObserver(invalidateLabels)
    if (cacheLabels) {
      labelObserver.observe(root, {subtree:true,childList:true,characterData:true,attributes:true,
        attributeFilter:['aria-checked','class','d','src','disabled']})
      labelObserver.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']})
      document.fonts?.addEventListener('loadingdone',invalidateLabels)
    }
    syncRef.current = sync
    sync(false)

    // Press, drag, release. The pointer is not captured: a tap still clicks the option.
    let downX = 0
    let downY = 0
    let moved = false
    const localX = (e: PointerEvent) => e.clientX - root.getBoundingClientRect().left
    const localY = (e: PointerEvent) => e.clientY - root.getBoundingClientRect().top
    // Glass appears under a press held on another option: it grows out of the press, already
    // clear, while the selected highlight fades. Nothing is chosen until the press is let go.
    const appear = () => {
      holdTimer = 0
      if (!pressed || active || !target || !view.visible) return
      const all = options()
      if (!all.length) return
      const x = dragX ?? downX
      const y = dragY ?? downY
      const near = nearest(x, y, all)
      if (!near) return
      place(clampGoal(x, y, all, near, target.r))
      bud.x = bud.v = 0
      press.x = 1
      press.v = 0
      apart = active = true
      dragX = x
      dragY = y
      // 140 ms: the highlight is gone, and on the way out back, before the glass has grown or gone.
      const hl = root.querySelector('[data-glass-highlight]')
      fade = hl?.animate([{ opacity: getComputedStyle(hl).opacity }, { opacity: 0 }], { duration: 95, easing: 'ease-out', fill: 'both' }) ?? null
      engine.wake()
    }
    // The press chose nothing: the glass goes back into the point it grew from, and the highlight returns.
    const leave = () => {
      graceTimer = 0
      if (!apart || pressed) return
      leaving = true
      fade?.reverse()
      engine.wake()
    }
    const onMove = (e: PointerEvent) => {
      if (e.pointerId !== finger) return
      const x = localX(e)
      const y = localY(e)
      if (!moved && Math.abs(vertical ? y - downY : x - downX) < 4) return
      moved = true
      if (vertical) dragY = y
      else dragX = x
      // Dragged before it was held long enough: the glass appears now.
      if (holdTimer) {
        clearTimeout(holdTimer)
        appear()
      }
      engine.wake()
    }
    const onUp = (e: PointerEvent) => {
      if (e.pointerId !== finger) return
      finger = -1
      removeEventListener('pointermove', onMove)
      removeEventListener('pointerup', onUp)
      removeEventListener('pointercancel', onUp)
      clearTimeout(holdTimer)
      holdTimer = 0
      pressed = false
      if (moved && (dragX !== null || dragY !== null) && e.type === 'pointerup') {
        const near = nearest(dragX ?? mx.x, dragY ?? my.x)
        if (near && !near.el.querySelector('[data-glass-highlight]')) {
          near.el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0 }))
          near.el.click()
        } else apart = false // Dragged back over the selected option, the glass settles on it like any dragged lens.
      }
      // Let go where it appeared: the click that follows chooses the option. A press that is
      // cancelled, or one no click follows, chooses nothing.
      if (apart) {
        if (e.type === 'pointercancel') leave()
        else graceTimer = window.setTimeout(leave, GRACE)
      }
      dragX = dragY = null
      engine.wake()
    }
    const onDown = (e: PointerEvent) => {
      byKey = false
      if (e.button !== 0 || finger !== -1 || reduced.matches || !target || !view.visible) return
      const option = e.target instanceof Element ? e.target.closest('[role="radio"], [role="tab"]') : null
      if (!option) return
      clearTimeout(holdTimer)
      clearTimeout(graceTimer)
      // A new press ends glass that was on its way out.
      if (leaving) stop()
      syncOrientation()
      pressed = true
      finger = e.pointerId
      moved = false
      const bounds = root.getBoundingClientRect()
      downX = e.clientX - bounds.left
      downY = e.clientY - bounds.top
      // The glass opens where the press lands. On the selected option the lens opens in place,
      // at once. On another, a quick click sends the lens travelling as ever; held (HOLD) or
      // dragged, the press has glass appear under it.
      const other = !active && !option.querySelector('[data-glass-highlight]') && !option.matches(':disabled, [aria-disabled="true"], [data-disabled]')
      if (other) holdTimer = window.setTimeout(appear, HOLD)
      else start()
      addEventListener('pointermove', onMove)
      addEventListener('pointerup', onUp)
      addEventListener('pointercancel', onUp)
      engine.wake()
    }
    const onKey = () => {
      byKey = true
    }
    const onDragStart = (e: DragEvent) => {
      if (finger !== -1) e.preventDefault()
    }
    root.addEventListener('pointerdown', onDown)
    root.addEventListener('keydown', onKey, { capture: true })
    root.addEventListener('dragstart', onDragStart)
    const touchAction = root.style.touchAction
    syncOrientation()
    const mo = new MutationObserver(() => syncOrientation())
    mo.observe(root, { attributes: true, attributeFilter: ['aria-orientation', 'data-orientation'] })
    const io = new IntersectionObserver(([entry]) => {
      view.visible = entry.isIntersecting
      if (view.visible && active) engine.wake()
    })
    io.observe(root)
    const ro = new ResizeObserver(() => {
      invalidateLabels()
      syncOrientation()
      if (!active) sync(false)
      else if (target) {
        const resized = measure()
        if (resized) { target = resized; view.dirty = true; engine.wake() }
      }
    })
    ro.observe(root)
    engine.add(view)

    return () => {
      clearTimeout(colorTimer)
      delete canvas.dataset.lensReady
      engine.remove(view)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      io.disconnect()
      ro.disconnect()
      mo.disconnect()
      labelObserver.disconnect()
      document.fonts?.removeEventListener('loadingdone',invalidateLabels)
      root.removeEventListener('pointerdown', onDown)
      root.removeEventListener('keydown', onKey, { capture: true })
      root.removeEventListener('dragstart', onDragStart)
      removeEventListener('pointermove', onMove)
      removeEventListener('pointerup', onUp)
      removeEventListener('pointercancel', onUp)
      clearTimeout(holdTimer)
      clearTimeout(graceTimer)
      fade?.cancel()
      root.style.touchAction = touchAction
      syncRef.current = null
      releaseMix()
      delete root.dataset.glassMoving
      if (dock) root.style.removeProperty('--lift')
      delete root.dataset.glassTraveling
    }
  }, [disabled, orientation])

  // Retarget before resize notifications can replace the previous box.
  // The parent checks this commit's claim before starting its fallback.
  useLayoutEffect(() => {
    if (canvasRef.current) delete canvasRef.current.dataset.lensReady
    syncRef.current?.(true)
  }, [value])

  return (
    <>
      <GlassStyles />
      <canvas
        ref={canvasRef}
        aria-hidden
        style={{ position: 'absolute', zIndex: 30, maxWidth: 'none', pointerEvents: 'none', width: 0, height: 0 }}
      />
    </>
  )
}

export default GlassLens

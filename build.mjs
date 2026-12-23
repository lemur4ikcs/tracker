import { build } from 'esbuild';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { Script } from 'node:vm';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';

await mkdir('docs', { recursive: true });
const runtime = {
  react: 'react',
  'react-dom': 'dom',
  'react/jsx-runtime': 'jsx',
};
const controlsBundle = await build({
  entryPoints: ['src/controls.tsx'],
  write: false,
  globalName: 'TrackerGlassControls',
  bundle: true,
  format: 'iife',
  jsx: 'automatic',
  minify: true,
  legalComments: 'eof',
  define: { 'process.env.NODE_ENV': '"production"' },
  plugins: [{
    name: 'tracker-react-runtime',
    setup(bundle) {
      // Tracker owns its document. In WebKit, asking a sandboxed document
      // for its embedder's frameElement throws and prevents UI styles mounting.
      bundle.onLoad({ filter: /@ui-sdk\/core\/dist\/foundation\/platform\/style\.js$/ }, async ({path}) => {
        const code = await readFile(path, 'utf8');
        const walk = 'at = at.defaultView?.frameElement?.ownerDocument';
        assert.ok(code.includes(walk), 'Review UI SDK nonce lookup on upgrade');
        return {contents: code.replace(walk, 'at = null'), loader: 'js'};
      });
      bundle.onResolve({ filter: /^(react|react-dom|react\/jsx-runtime)$/ }, ({ path }) =>
        ({ path, namespace: 'tracker-react-runtime' }));
      bundle.onLoad({ filter: /.*/, namespace: 'tracker-react-runtime' }, ({ path }) =>
        ({ contents: `module.exports = window.__trackerGlassRuntime.${runtime[path]};` }));
    },
  }],
});
const kitStyles = execFileSync('./node_modules/.bin/tailwindcss', ['-i','src/kit.css','--minify'], {encoding:'utf8'});
const trackerStyles = await readFile('src/tracker-theme.css','utf8') + await readFile('src/routes.css','utf8');
const inlineControls = controlsBundle.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
await writeFile('docs/liquid-glass-license.txt', await readFile('src/components/liquid-glass-LICENSE'));

let html = await readFile('src/tracker.html', 'utf8');
html = html.replaceAll("html:has(#app > .apple-dark)", "html[data-theme=dark]").replaceAll("html:has(#app > .apple-light)", "html[data-theme=light]");
function swap(from, to) {
  assert.equal(html.split(from).length, 2, `Could not uniquely find ${from.slice(0, 100)}`);
  html = html.replace(from, () => to);
}
function changeBlock(start, end, replacement) {
  const first = html.indexOf(start);
  const last = html.indexOf(end, first + start.length);
  assert.ok(first > 0 && last > first, start);
  html = html.slice(0, first) + replacement + html.slice(last);
}
swap('<title>Трекер</title>', `<title>Tracker · New Liquid Glass</title><style>${kitStyles}</style>`);
swap('</style><body><div id="app">', `</style><style>${trackerStyles}</style><body><div id="app">`);
swap('localStorage.setItem("vertical-custom-timers",JSON.stringify(U)),Le(U)', 'try{localStorage.setItem("vertical-custom-timers",JSON.stringify(U))}catch{qt("Не удалось сохранить пресет");return}Le(U)');
changeBlock('d==="timer"&&f.default.createElement("div",{className:"timer-view', 'd==="progress"&&f.default.createElement("div",{className:"journal-view', `
d==="timer"&&f.default.createElement(NG.TimerView,{
  phase:K,label:Xr.label,running:he,sound:He,series,toggleSound:()=>{series.toggle();Za(!He)},
  start:lm,next:series.next,reset:Gv,arc:timerArc,circ:trackerTimerCircumference,
  clock:qa,format:sm,set:ut,rep:ko,mode:N,choose:To,saved:$,save:Y,name:me,rename:Ie,
  remove:item=>{
    const index=$.indexOf(item);
    if(index<0)return;
    const remaining=$.filter((_,j)=>j!==index);
    try { localStorage.setItem("vertical-custom-timers",JSON.stringify(remaining)) }
    catch { qt("Не удалось удалить пресет");return }
    Le(remaining);
    if(typeof N==="number"&&N>=index)Q(N===index?null:N-1)
  },
  settings:[["Подготовка","clock",X,le,1,30,true,1],["Вис","grip",ce,fe,1,120,true,1],
    ["Пауза","stop",Ve,pa,0,60,true,1],["Отдых","rest",ge,Te,5,600,true,5],
    ["Висов в серии","repeat",T,P,1,12,false,1],["Серий","sets",oe,Ae,1,10,false,1]]
}),`);
swap('sm(qa)', 'f.default.createElement(NG.ClockText,{clock:qa,format:sm})');
changeBlock('function jI({value:', 'function Re(', `
function jI({value,onValueChange}) {
  return f.default.createElement("div",{className:"nav-slot"},
    f.default.createElement(NG.Tabs, {items:XI,value,onValueChange,className:"main-navigation","aria-label":"Разделы"}));
}
function tm({items,activeId,onChange,className=""}) {
  const section = items[0]?.kind === "workout" || items[0]?.id?.startsWith("w") ? "workout" : "options";
  const scroller = f.default.useRef(null);
  f.default.useEffect(() => {
    const rail = scroller.current;
    const active = rail?.querySelector("[role=radio][aria-checked=true]");
    if (rail && active && rail.scrollWidth > rail.clientWidth) {
      const railBox = rail.getBoundingClientRect();
      const itemBox = active.getBoundingClientRect();
      const shift = itemBox.left < railBox.left ? itemBox.left-railBox.left : Math.max(0,itemBox.right-railBox.right);
      if (shift) rail.scrollBy({left:shift,behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});
    }
  },[activeId,section]);
  return f.default.createElement("div",{ref:scroller,className:"segment-scroll "+className,"data-section":section,"data-tab-count":items.length},
    f.default.createElement(NG.Tabs,{items:items.map(item=>({...item,value:item.id,label:item.content})),value:activeId,onValueChange:onChange,
      className:section==="workout"?"workout-picker":"", "aria-label":section==="workout"?"Виды тренировок":"Выбор показателя",size:"md"}));
}
`);
swap('return f.default.createElement(st, {\n    ...props, icon, title, size:', 'return f.default.createElement(NG.Button, {\n    ...props, icon, title, size:');
swap('return createControl(xI, {\n    ...props, icon, size:', 'return createControl(NG.Input, {\n    ...props, icon, size:');
swap('return createControl(JL, {\n    ...props, size:', 'return createControl(NG.Select, {\n    ...props, size:');
swap('return createControl(YL, {className:"journal-note"', 'return createControl(NG.TextAreaShell, {className:"journal-note"');
changeBlock('function VideoLink({', 'function YI(', `
function VideoLink(props) { return createControl(NG.LinkButton, props); }
`);
swap('return f.default.createElement(YL,{variant:"regular",interactive:a,className:"journal-panel "+e,...t})', 'return f.default.createElement("section",{className:"journal-panel "+e,...t})');
swap('f.default.createElement(YL,{className:"command-material","aria-hidden":true}),','');
swap('f.default.createElement("button",{type:"button",className:"brand-icon tracker-home flex items-center justify-center"', 'f.default.createElement(Re,{type:"button",className:"tracker-home flex items-center justify-center"');
swap('className:`min-h-screen transition-colors duration-300','className:`tracker-v2 min-h-screen transition-colors duration-300');
swap('[ne,O]=(0,f.useState)(null),','');
swap('qt=v=>{O(v),setTimeout(()=>O(B=>B===v?null:B),3e3)};', 'qt=NG.notify;');
changeBlock('f.default.createElement("div",{role:"status",className:"tracker-notice"}', 'f.default.createElement("div",{className:"glass-backdrop","aria-hidden":"true"})', 'f.default.createElement(NG.Notifications),');
changeBlock('Wv=(0,f.useMemo)(()=>Qa.workouts.map(', ',Jv=()=>', `
  Wv=Qa.workouts.map(workout=>({id:workout.id,planId:workout.planId,kind:"workout",mark:workout.icon,tone:workout.tone,content:workout.shortTitle||workout.title}))`);
swap('const base = {weekNumber:week.number,workoutTitle:', 'const base = {weekId:week.id,workoutId:workout.id,weekNumber:week.number,workoutTitle:');
swap('[entry.text,entry.exerciseName,entry.workoutTitle,', '[entry.date,entry.date?.split("-").reverse().join("."),"Неделя "+entry.weekNumber,entry.text,entry.exerciseName,entry.workoutTitle,');
swap('f.default.createElement("div",{className:"journal-view animate-viewEnter"}', 'f.default.createElement(NG.Journal,null');
changeBlock('f.default.createElement(Ma,{className:"journal-notes rounded-', 'f.default.createElement("div",{className:"journal-charts"}', `
  f.default.createElement(NG.Logbook,{entries:nm,query:W,search:G,week:Qa.number,
    visit:(weekId,workoutId)=>{
      const index=n.findIndex(week=>week.id===weekId);
      if(index<0)return;
      i(index);m(workoutId);c("workouts")
    }}),`);
swap('f.default.createElement(JL,{"aria-label":', 'f.default.createElement(NG.Select,{"aria-label":');
changeBlock('f.default.createElement("div",{className:"exercise-heading-actions flex',',!wholeExercise&&','null)')
swap('f.default.createElement("div",{className:`apple-accordion ${F?"open":""}`},', 'f.default.createElement(NG.Details,{open:F,id:"exercise-details-"+v.id},');
swap('"aria-expanded":U,onClick:()=>E(U?null:v.id)', '"aria-expanded":U,"aria-controls":"builder-details-"+v.id,onClick:()=>E(U?null:v.id)');
swap('f.default.createElement("div",{className:`apple-accordion ${U?"open":""}`},', 'f.default.createElement(NG.Details,{open:U,id:"builder-details-"+v.id},');
html = html.replaceAll('f.default.createElement(st,', 'f.default.createElement(NG.Button,');
swap('[t,l]=(0,f.useState)(a.themeRevision===1', 'paletteRef=(0,f.useRef)(a.themeRevision===1');
swap('(0,f.useEffect)(()=>{let saved=false;try{localStorage.setItem(Pv,JSON.stringify({theme:t,', 'const saveTracker=()=>{let saved=false;try{localStorage.setItem(Pv,JSON.stringify({theme:paletteRef.current,');
swap('},[t,o,n,u]);let Qa=', '};(0,f.useLayoutEffect)(saveTracker,[o,n,u]);let Qa=');
swap('JSON.stringify({theme:t,template:o', 'JSON.stringify({theme:paletteRef.current,template:o');
swap('f.default.createElement("div",{"data-theme":t,className:`tracker-v2 min-h-screen transition-colors duration-300 ${t==="dark"?"apple-dark":"apple-light"}`}', 'f.default.createElement(NG.ThemeRoot,{initial:paletteRef.current,save:next=>{paletteRef.current=next;saveTracker()}}');
swap('f.default.createElement(ed,{"data-stable-labels":"","aria-label":"Оформление"', 'f.default.createElement(NG.ThemePicker,{"data-stable-labels":"","aria-label":"Оформление"');
swap('],value:t,onValueChange:l})),', ']})),');
html = html.replaceAll('f.default.createElement(ed,', 'f.default.createElement(NG.Tabs,');
html = html.replaceAll('f.default.createElement(s2,', 'f.default.createElement(NG.Settings,');
html = html.replaceAll('f.default.createElement(s2.', 'f.default.createElement(NG.Settings.');
// Match the limits shown in the builder before constructing any check arrays.
swap('sets:Math.max(1,Number(q.target.value)||1)', 'sets:Math.min(12,Math.max(1,Math.round(Number(q.target.value)||1)))');
swap('series:Math.max(1,Number(q.target.value)||1)', 'series:Math.min(8,Math.max(1,Math.round(Number(q.target.value)||1)))');
swap('value:v.sets||3,onChange:q=>Yl','value:v.sets||(v.type==="repeater"?5:3),onChange:q=>Yl');
swap('F&&Array.isArray(F.weeks)&&F.weeks.length>0?(F=normalizeHomeLabels(F)', 'NG.validBackup(F)?(F=normalizeHomeLabels(F)');
swap('i(0),m(F.weeks[0]?.workouts[0]?.id||"w1")', 'i(Number.isInteger(F.activeWeekIndex)&&F.weeks[F.activeWeekIndex]?F.activeWeekIndex:0),m((F.weeks[F.activeWeekIndex]||F.weeks[0]).workouts[0].id)');
// Weeks are updated immutably. Search can reuse the formatted entries for unchanged weeks.
swap('function collectJournalEntries(weeks, search) {', `const journalWeeks = new WeakMap();
function collectJournalEntries(weeks, search) {
  const entries = [];
  for (const week of weeks) {
    let rows = journalWeeks.get(week);
    if (!rows) {
      rows = formatJournalWeek([week]);
      journalWeeks.set(week,rows);
    }
    for (const row of rows) entries.push(row);
  }
  return filterJournalEntries(entries,search);
}
function formatJournalWeek(weeks) {`);
swap('  const term = search.trim().toLowerCase();', `  return entries;
}
function filterJournalEntries(entries, search) {
  const term = search.trim().toLowerCase();`);
swap('om=(0,f.useMemo)(()=>{let v=0,B=0,U=0;', 'om=(0,f.useMemo)(()=>{if(d!=="progress")return null;let v=0,B=0,U=0;');
swap('},[n]),Vr=k===','},[n,d]),Vr=k===');
swap('Qv=(0,f.useMemo)(()=>n.map(v=>', 'Qv=(0,f.useMemo)(()=>d!=="progress"?[]:n.map(v=>');
swap('}),[n,k,Vr]),nm=(0,f.useMemo)(()=>collectJournalEntries(n,W),[n,W])','}),[n,k,Vr,d]),nm=(0,f.useMemo)(()=>d==="progress"?collectJournalEntries(n,W):[],[n,W,d])');
// Keep unchanged exercise panels mounted without re-rendering every glass control.
// The edit callbacks only depend on the active week, workout and timer presets.
const rowStart = 'Ze?.exercises.map((entry,B)=>{';
const rowEnd = '})),Ze&&f.default.createElement(Ma,{id:"workout-summary"';
const rowSource = html.slice(html.indexOf(rowStart)+rowStart.length,html.indexOf(rowEnd));
assert.ok(rowSource.startsWith('const v=Ze.status'));
const rowBody = rowSource.replace('Ze.status','status').replace('q=Xv(Ze.id,v.name),F=!!b[v.id],','');
changeBlock(rowStart,rowEnd,`Ze?.exercises.map((entry,B)=>{
  return f.default.createElement(ExerciseRow,{key:entry.id,entry,B,status:Ze.status,
    q:Xv(Ze.id,entry.name),nd,F:true,actions:rowActions,
    w:typeof w==="string"&&w.startsWith(entry.id+"-")?w:null})`);
swap('Wv=Qa.workouts.map(workout=>', 'rowActions=f.default.useMemo(()=>({sd,Do,S,Vv}),[u,Ze?.id,To]),Wv=Qa.workouts.map(workout=>');
swap('function _v(){', `const ExerciseRow=f.default.memo(function ExerciseRow({entry,B,status,q,nd,F,w,actions}){
  const {sd,Do,S,Vv}=actions;
  ${rowBody}
});
function _v(){`);
swap('(0,Fv.createRoot)(document.querySelector("#app")).render(f.default.createElement(_v,null));})();', `
window.__trackerGlassRuntime = {react:ll(), dom:Id(), jsx:Bb()};
${inlineControls}
const NG = TrackerGlassControls;
(0,Fv.createRoot)(document.querySelector("#app")).render(f.default.createElement(_v,null));
})();
`);
for (const [, js] of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) new Script(js);
html=html.replaceAll('localStorage.getItem(', 'window.vault.getItem(').replaceAll('localStorage.setItem(', 'window.vault.setItem(')
swap('f.default.createElement("div",{className:"settings-theme"}',`f.default.createElement("button",{className:"apple-btn-glass w-full rounded-2xl py-3",onClick:()=>{L(false);setTimeout(window.vault.profile,350)}},"Аккаунт и синхронизация"),f.default.createElement("div",{className:"settings-theme"}`)
swap('let v=JSON.stringify({theme:paletteRef.current,template:o','let v=JSON.stringify({timers:$,themeRevision:1,theme:paletteRef.current,template:o')
swap('NG.validBackup(F)?(F=normalizeHomeLabels(F)', 'NG.validBackup(F)&&window.vault.check(F)?(F=normalizeHomeLabels(F)')
swap('let F=JSON.parse(q.target.result);','let F=JSON.parse(q.target.result);if(NG.validBackup(F)&&window.vault.check(F)){window.vault.restore(F);return}')
swap('(0,Fv.createRoot)(document.querySelector("#app")).render(f.default.createElement(_v,null));',`window.vault.start(NG.validBackup,()=>{const root=(0,Fv.createRoot)(document.querySelector("#app"));root.render(f.default.createElement(_v,null));});`)
swap('<body>', '<body><script src="./cloud.js"></script>')
const cloudConfig = JSON.parse(await readFile('src/cloud-config.json', 'utf8'))
const supabaseOrigin = cloudConfig.url ? new URL(cloudConfig.url).origin : ''
const supabaseWs = supabaseOrigin ? supabaseOrigin.replace(/^http/, 'ws') : ''
const connectSrc = ["'self'", supabaseOrigin, supabaseWs].filter(Boolean).join(' ')
const csp = `default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; media-src 'self' data: blob:; connect-src ${connectSrc}; object-src 'none'; base-uri 'self'; form-action 'self'`
swap('</title>', `</title><meta http-equiv="Content-Security-Policy" content="${csp}"><link rel="manifest" href="./app.webmanifest"><link rel="apple-touch-icon" href="./180.png"><meta name="theme-color" content="#090909"><meta name="apple-mobile-web-app-capable" content="yes">`)
swap("const saveTracker=()=>",`window.applyTracker=data=>{s(data.weeks);r(data.template||Us);i(data.weeks[data.activeWeekIndex]?data.activeWeekIndex:0);Le(data.timers||[]);if(data.theme!==paletteRef.current)location.reload()};const saveTracker=()=>`)
// Adapt the bundled legacy tracker at stable, asserted anchors.
swap('template:Us,weeks:v.length?v:[od(Us,1)]','template:Us,studio:{...NG.emptyStudio(),blankWeeks:!v.length},weeks:v.length?v:[od([],1)]')
swap('B=od(o,v);','B=od([],v);')
swap('workouts[0].id)', 'workouts[0]?.id||"w1")')
swap('[d,c]=(0,f.useState)("workouts")','[d,cRaw]=(0,f.useState)("home"),navStack=f.default.useRef([]),c=next=>{if(next!==d)navStack.current=[...navStack.current.slice(-14),d];cRaw(next)},[rootVisit,resetRoot]=f.default.useState(0),studioMenu=f.default.useRef(false),createWorkout=()=>{studioMenu.current="create";c("studio")},openStudio=area=>{setStudio(prev=>({...prev,lastArea:area,lastMode:area==="programs"?"program":"list",programId:null}));c("studio")},[studio,setStudio]=f.default.useState(()=>a.studio||NG.emptyStudio())')
swap('window.applyTracker=data=>{','window.applyTracker=data=>{setStudio(data.studio||NG.emptyStudio());')
html=html.replaceAll('template:o,weeks:n,activeWeekIndex:u','studio,template:o,weeks:n,activeWeekIndex:u')
swap('saved=true}catch{}window.dispatchEvent','saved=true}catch{qt("Не удалось сохранить изменения")}window.dispatchEvent')
swap('(saveTracker,[o,n,u])','(saveTracker,[o,n,u,studio])')
swap('На главную — Тренировки",onClick:()=>{c("workouts")','Главная",onClick:()=>{c("home")')
swap('className:"brand-title font-semibold','onClick:()=>c("home"),className:"brand-title font-semibold')
swap('d==="builder"?null:d','["home","studio","builder"].includes(d)?null:d')
swap('onClick:()=>c("builder")','onClick:()=>c("studio")')
swap('d==="workouts"&&f.default.createElement("div",{className:"workout-view',`
d==="home"&&f.default.createElement(NG.Home,{create:createWorkout,openStudio,weeks:n,picker:weekPicker(),week:Qa,stats:td,studio,go:c,open:id=>{m(id);c("workouts")}}),
d==="studio"&&f.default.createElement(NG.Studio,{rootVisit:studioMenu.current,data:studio,set:setStudio,standard:o,week:Qa,weeks:n,
 updateWeek:(id,workouts)=>s(prev=>prev.map(w=>w.id===id?{...w,workouts}:w)),
 instantiate:plan=>od([structuredClone(plan)],Qa.number).workouts[0],
 apply:(start,changes,mode="replace")=>{
  const recorded=e=>e.checks?.some(Boolean)||e.note||e.weight||e.edge||e.reps||e.pullSets?.some(x=>Object.values(x).some(Boolean))||["skipped","rescheduled"].includes(e.status)
  const started=w=>w.status==="done"||!!w.note?.trim()||w.exercises?.some(recorded)
  const updated=n.slice()
  for(const [offset,plans] of changes.entries()){
   const idx=start+offset
   while(updated.length<=idx)updated.push(od([],updated.at(-1).number+1))
   const target=updated[idx]
   if(!plans.length)continue
   const workouts=mode==="replace"?target.workouts.filter(started):target.workouts.slice()
   for(const plan of plans){
    if(workouts.some(t=>t.id===plan.id||t.planId===plan.id))continue
    const item={...od([structuredClone(plan)],target.number).workouts[0],planId:plan.id,icon:plan.icon,tone:plan.tone,description:plan.description,groups:plan.groups,summaryMode:plan.summaryMode}
    if(workouts.some(t=>t.id===item.id))item.id="w-"+ld()
    workouts.push(item)
   }
   updated[idx]={...target,workouts}
  }
  while(updated.length<=start)updated.push(od([],updated.at(-1).number+1))
  s(updated);i(start);m(updated[start].workouts[0]?.id||"w1");c("workouts")
 },stats:td,open:id=>{m(id);c("workouts")},picker:weekPicker(),go:c,add:plan=>{
 const item=od([structuredClone(plan)],Qa.number).workouts[0];
 item.tone=plan.tone;item.groups=plan.groups;item.icon=plan.icon;item.description=plan.description;item.planId=plan.id;item.summaryMode=plan.summaryMode;
 if(Qa.workouts.some(t=>t.id===plan.id))item.id="w-"+ld();
 s(prev=>prev.map(t=>t.id===Qa.id?{...t,workouts:[...t.workouts,item]}:t));m(item.id);c("workouts")
}}),
d==="workouts"&&f.default.createElement("div",{className:"workout-view`)
swap('Ze.title),Ze.optional','Ze.title),Ze.description&&f.default.createElement("small",null,Ze.description),Ze.optional')
swap('f.default.createElement(ExerciseRow,{key:entry.id,entry,B','f.default.createElement(NG.Compact,{Row:ExerciseRow,key:Qa.id+Ze.id+entry.id,group:Ze.exercises[B-1]?.group!==entry.group?entry.group:null,entry,B')
swap('Vv(v.timerPreset||','Vv(v.seconds?v:v.timerPreset||')
swap('Vv=v=>{To(v||"maxhang"),c("timer")}',`Vv=v=>{
 if(typeof v==="object"){To("maxhang");Q(null);fe(v.seconds);pa(v.pauseSec??3);Te(v.breakSec||60);P(v.type==="repeater"?v.sets:1);Ae(v.type==="repeater"?v.series:v.sets)}
 else To(v||"maxhang");c("timer")
}`)
swap('["Серий","sets",oe,Ae,1,10','["Серий","sets",oe,Ae,1,12')
swap('},[activeId,section]);','},[activeId,section,items.map(t=>t.id).join("|")]);')
// Keep the original lens and its controls. Make all four destinations visible.
swap(' (localStorage)"','"')
swap('const XI = [',`const XI = [
 {value:"home",label:"Главная",icon:f.default.createElement("svg",{width:20,height:20,viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeWidth:1.75,strokeLinejoin:"round","aria-hidden":true},f.default.createElement("path",{d:"M3 10 12 3l9 7v10H15v-7H9v7H3Z"}))},`)
swap('["home","studio","builder"].includes(d)?null:d','["studio","builder"].includes(d)?null:d')
swap('onClick:()=>c("home"),className:"brand-title','className:"brand-title')
swap('f.default.createElement("button",{className:"apple-btn-glass w-full rounded-2xl py-3",onClick:()=>{L(false);setTimeout(window.vault.profile,350)}}', 'f.default.createElement(NG.Button,{className:"account-entry",onClick:()=>{L(false);setTimeout(window.vault.profile,350)}}')
swap('f.default.createElement("section",{className:"apple-track rounded-2xl p-4 space-y-3"},f.default.createElement("h3",{className:"font-semibold"},"\\u0420\\u0435\\u0433\\u0438\\u0441\\u0442\\u0440\\u0430\\u0446\\u0438\\u044F")', 'false&&f.default.createElement("section",null,null')
swap('f.default.createElement(NG.Journal,null,','f.default.createElement(NG.Journal,{week:Qa,stats:td,open:id=>{m(id);c("workouts")}},')
swap('className:"exercise-list"},Ze?.exercises.map', 'className:"exercise-list"},f.default.createElement(NG.Jump,{rows:Ze.exercises,status:Ze.status}),Ze?.exercises.map')

swap('window.scrollTo({top:0,behavior:"instant"})},[d]);let[b,S]', 'window.scrollTo({top:0,behavior:"instant"})},[d]);f.default.useEffect(()=>{studioMenu.current=false;if(d!=="progress")G("")},[d,rootVisit]);NG.useReturnPosition(d,n[u]?.id+"-"+p);let[b,S]')
swap('{id:"done",label:"\\u0412\\u044B\\u043F\\u043E\\u043B\\u043D\\u0435\\u043D\\u043E"}', '{id:"done",label:"\\u0417\\u0430\\u0432\\u0435\\u0440\\u0448\\u0438\\u0442\\u044C"}')
swap('f.default.createElement("div",{className:"space-y-2"},f.default.createElement("div",{className:"flex items-center gap-2 text-xs apple-text-secondary font-medium"},f.default.createElement(Cs,', 'NG.showFeeling(Ze)&&f.default.createElement("div",{className:"space-y-2"},f.default.createElement("div",{className:"flex items-center gap-2 text-xs apple-text-secondary font-medium"},f.default.createElement(Cs,')
swap('f.default.createElement("div",{className:"space-y-2"},f.default.createElement("div",{className:"flex items-center gap-2 text-xs apple-text-secondary font-medium"},f.default.createElement(Ss,', 'NG.showSkin(Ze)&&f.default.createElement("div",{className:"space-y-2"},f.default.createElement("div",{className:"flex items-center gap-2 text-xs apple-text-secondary font-medium"},f.default.createElement(Ss,')
// The model, timers and original row editors stay mounted in the tracker runtime.
changeBlock('f.default.createElement("header",{className:"site-header"}','f.default.createElement("main",{"data-lightweight-glass"',`
f.default.createElement(NG.Navigation,{view:d,go:c,settings:()=>L(true),
 canBack:d!=="home"||navStack.current.length>0,
 onBack:()=>{
  const inStudioSub=d==="studio"&&(studio.programId||["edit","library","preview","standalone"].includes(studio.lastMode))
  if(inStudioSub){studioMenu.current=true;resetRoot(x=>x+1);return}
  const prev=navStack.current.pop()
  cRaw(prev&&prev!==d?prev:"home")
  window.scrollTo({top:0,behavior:"instant"})
 },
 reset:()=>{
  if(d==="builder"||d==="studio"){studioMenu.current=true;c("studio");resetRoot(x=>x+1)}
  else if(d!=="home"){G("");resetRoot(x=>x+1)}
 }}),`)
const element='f.default.createElement('
const cut=(start,end)=>{
 const i=html.indexOf(start,html.indexOf('d==="workouts"&&'+element))
 const j=html.indexOf(end,i+start.length)
 assert.ok(i>=0&&j>i,start)
 return html.slice(i,j)
}
const choices=cut(element+'tm,{items:Wv', '),'+element+'"div",{key:`${Qa.id}-${Ze.id}`')
const dateRow=cut(element+'"div",{className:"tracker-date-row"',','+element+'NG.Button,{className:"summary-shortcut"')
const statuses=cut(element+'"div",{className:"status-row',','+element+'"div",{className:"h-1.5 rounded-full overflow-hidden apple-track"')
changeBlock('d==="workouts"&&'+element,element+'"div",{className:"exercise-list"',`
d==="workouts"&&!Ze&&f.default.createElement("div",{className:"studio stack"},weekPicker(),f.default.createElement("h1",null,"Неделя без тренировок"),f.default.createElement("div",{className:"empty-week-card stack"},f.default.createElement("p",null,"Выбери тренировки для этой недели, создай свою или собери программу."),f.default.createElement("div",{className:"empty-week-actions stack"},f.default.createElement(NG.Button,{variant:"filled",onClick:()=>openStudio("week")},"Выбрать тренировки"),f.default.createElement(NG.Button,{onClick:createWorkout},"Создать свою тренировку"),f.default.createElement(NG.Button,{onClick:()=>openStudio("programs")},"Составить программу")))),d==="workouts"&&Ze&&f.default.createElement(NG.Session,{week:Qa,item:Ze,stats:Hs,picker:weekPicker(),tabs:${choices},go:c},`)
swap('id:"workout-summary",className:"rounded-[24px] p-5 sm:p-6 space-y-4"},','id:"workout-summary",className:"session-summary space-y-4"},'+dateRow+','+statuses+',')
swap('f.default.createElement("main",{"data-lightweight-glass"', 'f.default.createElement("main",{key:rootVisit,"data-lightweight-glass"')
for(const [,js] of html.matchAll(/<script>([\s\S]*?)<\/script>/g))new Script(js)
await build({entryPoints:['src/cloud.js'],bundle:true,minify:true,outfile:'docs/cloud.js',target:'es2020'})
await writeFile('docs/index.html',html)
const {createHash}=await import('node:crypto')
const files=['index.html','cloud.js','app.webmanifest','180.png','192.png','512.png']
let hash=createHash('sha256')
for(const name of files)hash.update(await readFile('docs/'+name))
await writeFile('docs/sw.js',(await readFile('src/sw.js','utf8')).replace('VERSION',hash.digest('hex').slice(0,16)).replace('FILES',JSON.stringify(files)))

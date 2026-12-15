// A previous production worker may have returned the old app shell under /dev/.
window.vault={start(){
 document.body.textContent='Обновляем тестовую версию…'
 navigator.serviceWorker.addEventListener('controllerchange',()=>location.reload(),{once:true})
 navigator.serviceWorker.getRegistration('../').then(r=>r?.update())
 setTimeout(()=>document.body.textContent='Закрой все вкладки трекера и открой /tracker/dev/ снова.',8000)
}}

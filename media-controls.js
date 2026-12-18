const escape=value=>String(value ?? '').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const icon=kind=>`<svg viewBox="0 0 20 20" aria-hidden="true">${kind==='play'?'<path d="m7 4 9 6-9 6Z"/>':kind==='pause'?'<path d="M6 4v12m8-12v12"/>':kind==='previous'?'<path d="M5 4v12m10-12-8 6 8 6Z"/>':'<path d="M15 4v12M5 4l8 6-8 6Z"/>'}</svg>`;
export function installMediaControls({host,desktop,onError=()=>{}}) {
  if(!host || !desktop?.mediaState){if(host)host.hidden=true;return;}
  let state={sessions:[]},selected='',stamp='',userSelected=false;
  async function control(action,value){try{const next=await desktop.controlMedia({sessionId:selected,action,...(action==='volume'?{value}:{})});if(next.error)onError(next.error);else render(next);}catch{onError('The media app could not perform that action.');}}
  function render(next){
    state=next;const sessions=state.sessions || [];host.hidden=!sessions.length;if(!sessions.length){host.replaceChildren();stamp='';return;}
    if(!sessions.some(session=>session.id===selected))userSelected=false;
    if(!userSelected)selected=(sessions.find(session=>session.playing)||sessions[0]).id;
    const session=sessions.find(session=>session.id===selected),signature=JSON.stringify([sessions,selected]);if(signature===stamp)return;
    if(host.contains(document.activeElement)&&document.activeElement.matches('input[type=range]'))return;stamp=signature;
    host.innerHTML=`<div class="media-track"><span title="${escape(session.title)}">${escape(session.title)}</span>${sessions.length>1?`<select aria-label="Media source">${sessions.map(item=>`<option value="${escape(item.id)}" ${item.id===selected?'selected':''}>${escape(item.source)}: ${escape(item.title)}</option>`).join('')}</select>`:`<small>${escape([session.source,session.artist].filter(Boolean).join(' · '))}</small>`}</div><div class="media-actions"><button type="button" data-media="previous" aria-label="Previous track" ${session.canPrevious?'':'disabled'}>${icon('previous')}</button><button type="button" data-media="${session.playing?'pause':'play'}" aria-label="${session.playing?'Pause':'Play'}" ${session.playing?!session.canPause?'disabled':'':!session.canPlay?'disabled':''}>${icon(session.playing?'pause':'play')}</button><button type="button" data-media="next" aria-label="Next track" ${session.canNext?'':'disabled'}>${icon('next')}</button><label class="media-volume" ${session.volume===null?'hidden':''}><span>Volume</span><input type="range" min="0" max="100" value="${session.volume ?? 0}" aria-label="${escape(session.source)} volume" title="${escape(session.source)} volume"></label></div>`;
  }
  host.addEventListener('click',event=>{const button=event.target.closest('[data-media]');if(button&&!button.disabled)control(button.dataset.media);});
  host.addEventListener('change',event=>{if(event.target.matches('select')){selected=event.target.value;userSelected=true;stamp='';render(state);}if(event.target.matches('input[type=range]'))control('volume',Number(event.target.value));});
  desktop.onMediaChanged(render);render(desktop.mediaState());
}

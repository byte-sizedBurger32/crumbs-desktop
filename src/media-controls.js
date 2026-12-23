const escape=value=>String(value ?? '').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const icon=kind=>`<svg viewBox="0 0 20 20" aria-hidden="true">${kind==='play'?'<path d="m7 4 9 6-9 6Z"/>':kind==='pause'?'<path d="M6 4v12m8-12v12"/>':kind==='previous'?'<path d="M5 4v12m10-12-8 6 8 6Z"/>':'<path d="M15 4v12M5 4l8 6-8 6Z"/>'}</svg>`;
export function installMediaControls({host,desktop,onError=()=>{}}) {
  if(!host || !desktop?.mediaState){if(host)host.hidden=true;return;}
  let state={sessions:[],systemVolume:null},selected='',stamp='',userSelected=false,pending=null,inFlight=false,submitted=null,dragging=false;
  host.innerHTML='<div class="media-track" hidden></div><div class="media-actions" hidden></div><label class="media-volume" hidden><span>System volume<output aria-hidden="true"></output></span><input type="range" min="0" max="100" step="1" aria-label="System volume"></label>';
  const track=host.querySelector('.media-track'),actions=host.querySelector('.media-actions'),volumeBox=host.querySelector('.media-volume'),slider=volumeBox.querySelector('input'),levelText=volumeBox.querySelector('output');
  function paint(volume){
    if(!volume)return;
    slider.value=volume.level;const text=`${volume.level}%${volume.muted?' · Muted':''}`;
    levelText.textContent=text;slider.title=`System volume · ${text}`;slider.setAttribute('aria-valuetext',text);
  }
  async function pump(){
    if(inFlight || pending===null)return;
    const value=pending;pending=null;submitted=value;inFlight=true;
    try{const next=await desktop.controlMedia({action:'volume',value});if(next.error)throw Error(next.error);render(next);}
    catch(error){onError(error.message || 'Windows system volume could not be updated.');}
    finally{inFlight=false;if(pending!==null)pump();else if(!dragging)paint(state.systemVolume);}
  }
  function changeVolume(){
    const value=Number(slider.value);
    if((pending===value)||(inFlight && pending===null && submitted===value))return;
    if(!inFlight && pending===null && state.systemVolume?.level===value && !state.systemVolume.muted)return;
    paint({level:value,muted:value===0 && !!state.systemVolume?.muted});pending=value;pump();
  }
  async function control(action){try{const next=await desktop.controlMedia({sessionId:selected,action});if(next.error)onError(next.error);else render(next);}catch{onError('The media app could not perform that action.');}}
  function render(next){
    // A control reply can arrive after a newer Windows update. Never roll the
    // slider back to that older snapshot.
    const previous=state.systemVolume,incoming=next.systemVolume;
    if(previous && incoming && Number.isFinite(previous.revision) && Number.isFinite(incoming.revision) && incoming.revision<previous.revision)next={...next,systemVolume:previous};
    state=next;const sessions=state.sessions || [],volume=state.systemVolume;
    host.hidden=!sessions.length&&!volume;volumeBox.hidden=!volume;track.hidden=actions.hidden=!sessions.length;
    if(!inFlight && pending===null && !dragging)paint(volume);
    if(!sessions.some(session=>session.id===selected))userSelected=false;
    if(!userSelected)selected=(sessions.find(session=>session.playing)||sessions[0])?.id || '';
    const signature=JSON.stringify([sessions,selected]);if(signature===stamp)return;stamp=signature;
    const session=sessions.find(session=>session.id===selected);if(!session){track.replaceChildren();actions.replaceChildren();return;}
    track.innerHTML=`<span title="${escape(session.title)}">${escape(session.title)}</span>${sessions.length>1?`<select aria-label="Media source">${sessions.map(item=>`<option value="${escape(item.id)}" ${item.id===selected?'selected':''}>${escape(item.source)}: ${escape(item.title)}</option>`).join('')}</select>`:`<small>${escape([session.source,session.artist].filter(Boolean).join(' · '))}</small>`}`;
    actions.innerHTML=`<button type="button" data-media="previous" aria-label="Previous track" ${session.canPrevious?'':'disabled'}>${icon('previous')}</button><button type="button" data-media="${session.playing?'pause':'play'}" aria-label="${session.playing?'Pause':'Play'}" ${session.playing?!session.canPause?'disabled':'':!session.canPlay?'disabled':''}>${icon(session.playing?'pause':'play')}</button><button type="button" data-media="next" aria-label="Next track" ${session.canNext?'':'disabled'}>${icon('next')}</button>`;
  }
  host.addEventListener('click',event=>{const button=event.target.closest('[data-media]');if(button&&!button.disabled)control(button.dataset.media);});
  host.addEventListener('change',event=>{if(event.target.matches('select')){selected=event.target.value;userSelected=true;stamp='';render(state);}});
  slider.addEventListener('input',changeVolume);slider.addEventListener('change',changeVolume);
  slider.addEventListener('pointerdown',()=>{dragging=true;});
  const finish=()=>{if(!dragging)return;dragging=false;if(!inFlight && pending===null)paint(state.systemVolume);};
  document.addEventListener('pointerup',finish);document.addEventListener('pointercancel',finish);window.addEventListener('blur',finish);
  desktop.onMediaChanged(render);render(desktop.mediaState());
}

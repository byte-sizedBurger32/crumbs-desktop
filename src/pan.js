import {SKINS,GRID,PIXEL_SCALE,BLINK_MS,BLINK_EVERY_MS} from './pan-skins.js';
import {LABELS,PATTERN_LABELS} from './pan-templates.js';
const bubble=document.querySelector('#bubble'),character=document.querySelector('#character'),edge=document.querySelector('#edge'),reduced=matchMedia('(prefers-reduced-motion: reduce)');
let state=null,menu=false,menuText='',choosing=false,briefPanel='',drawn='',blinkTimer,press=null,leaveTimer,silhouette=[],sentShape='';
const THOUGHTS_LABEL='PAN’s Thoughts';
const element=(tag,text,props={})=>Object.assign(document.createElement(tag),{textContent:text,...props});
const button=(text,onclick,className='')=>element('button',text,{type:'button',onclick,className});
const source=(file,skin=SKINS[state.skin])=>skin.folder+file;

// Whole device pixels per artwork pixel, so the art stays crisp at 125% and 150% scaling and never outgrows its space.
function size() {
  const scale=Math.max(1,Math.floor(PIXEL_SCALE*devicePixelRatio))/devicePixelRatio;
  character.style.width=`${GRID.width*scale}px`;character.style.height=`${GRID.height*scale}px`;
  document.body.style.setProperty('--character-height',`${GRID.height*scale}px`);document.body.style.setProperty('--pixel',`${scale}px`);
  outline();
}
function show(file){const url=source(file);if(character.dataset.file===url)return;character.dataset.file=url;character.src=url;}
function measure() {
  const canvas=document.createElement('canvas');canvas.width=GRID.width;canvas.height=GRID.height;
  const context=canvas.getContext('2d',{willReadFrequently:true});context.imageSmoothingEnabled=false;context.drawImage(character,0,0,GRID.width,GRID.height);
  // One solid span per row, so gaps such as the space between PAN's legs can still be grabbed.
  let pixels;try{pixels=context.getImageData(0,0,GRID.width,GRID.height).data;}catch{pixels=null;}
  silhouette=[];
  for(let row=0;row<GRID.height;row++){
    let first=pixels?-1:0,last=pixels?-1:GRID.width-1;
    if(pixels)for(let column=0;column<GRID.width;column++)if(pixels[(row*GRID.width+column)*4+3]){if(first<0)first=column;last=column;}
    if(first>=0)silhouette.push({row,first,last});
  }
  outline();
}
function outline() {
  const rect=(left,top,right,bottom)=>{const x=Math.max(0,Math.floor(left)),y=Math.max(0,Math.floor(top));return {x,y,width:Math.min(innerWidth,Math.ceil(right))-x,height:Math.min(innerHeight,Math.ceil(bottom))-y};};
  const box=character.getBoundingClientRect(),unit=box.width/GRID.width,rects=silhouette.map(({row,first,last})=>rect(box.left+first*unit,box.top+row*unit,box.left+(last+1)*unit,box.top+(row+1)*unit));
  // The holiday decoration rests outside the bubble, so it needs its own area; it measures zero when it is not displayed.
  if(!bubble.hidden)for(const part of [bubble,edge]){const area=part.getBoundingClientRect();rects.push(rect(area.left,area.top,area.right,area.bottom));}
  const visible=rects.filter(({width,height})=>width>0&&height>0),stamp=JSON.stringify(visible);
  if(visible.length&&stamp!==sentShape){sentShape=stamp;window.pan.shape(visible);}
}
character.addEventListener('load',measure);
function scheduleBlink() {
  clearTimeout(blinkTimer);const pose=SKINS[state.skin].poses[state.pose];if(!pose.blink||reduced.matches)return;
  const [low,high]=BLINK_EVERY_MS;
  blinkTimer=setTimeout(()=>{show(pose.blink);blinkTimer=setTimeout(()=>{show(pose.image);scheduleBlink();},BLINK_MS);},low+Math.random()*(high-low));
}
function send(action,value){window.pan.action(state.bubble.id,action,value);}
function showBriefPanel(panel,focus){
  briefPanel=panel;
  drawBubble();
  bubble.querySelector(focus)?.focus({preventScroll:true});
}
function drawBrief({heading,rows,recap}) {
  const parts=[element('h1',heading)],actions=element('div','',{className:'actions'});
  if(rows.length){
    const list=document.createElement('ul');
    for(const row of rows){const line=document.createElement('li'),item=element('div','',{className:'item'});item.append(element('span',row.title),element('small',row.detail));line.append(item);list.append(line);}
    parts.push(list);actions.append(button(LABELS.seeAll,()=>send('see-all'),'primary'));
  }
  if(recap)parts.push(element('p',recap,{className:'recap'}));
  actions.append(button(THOUGHTS_LABEL,()=>showBriefPanel('thought','.brief-back'),'thought-open'));
  actions.append(button(LABELS.gotIt,()=>send('got-it')));parts.push(actions);return parts;
}
// Gold numerals from one strip of 0 to 9; pan.css moves the strip to each digit.
const numerals=year=>[...String(year || '')].map(digit=>{const mark=document.createElement('span');mark.style.setProperty('--digit',digit);return mark;});
const CARD_ART={christmas:['christmas/tree','christmas/gift'],newyear:['newyear/hat','newyear/toast'],newyearsday:['newyear/firework','newyear/firework']};
function briefPanelActions(){
  const actions=element('div','',{className:'actions'});
  actions.append(button('Back to brief',()=>showBriefPanel('','.thought-open'),'brief-back'),button(LABELS.gotIt,()=>send('got-it'),'primary'));
  return actions;
}
function drawGreeting({title,joke,season,year}) {
  const text=[element('h1',title),element('p',joke,{className:'greeting-message'})];
  const card=element('div','',{className:'greeting-card'+(year?' new-years-day':'')}),words=document.createElement('div'),art=element('div','',{className:'greeting-art'});
  art.setAttribute('aria-hidden','true');art.append(...CARD_ART[year?'newyearsday':season].map(file=>element('img','',{src:`assets/${file}.png`,className:file.split('/')[1],alt:'',draggable:false})));
  if(year){const marks=element('div','',{className:'year'});marks.append(...numerals(year));art.append(marks);}
  words.append(...text);card.append(words,art);return [card,briefPanelActions()];
}
function drawBubble() {
  const current=state.bubble,parts=[];
  if(current?.kind==='brief'&&briefPanel==='thought'){
    if(current.festive)parts.push(...drawGreeting(current.festive));
    else parts.push(element('h1',THOUGHTS_LABEL),element('p',current.thought,{className:'greeting-message'}),briefPanelActions());
  }
  else if(current?.kind==='brief')parts.push(...drawBrief(current));
  else if(current?.kind==='resolution'){
    const actions=element('div','',{className:'actions'});
    actions.append(button(LABELS.open,()=>send('open'),'primary'),button('Dismiss',()=>send('dismiss')));
    parts.push(element('h1',current.heading),element('p','What progress have you made on your resolution?'),element('p',current.detail,{className:'resolution-detail'}),actions);
  }
  else if(current?.kind==='pattern'){
    const actions=element('div','',{className:'actions choices'});actions.append(...current.choices.map((choice,index)=>button(PATTERN_LABELS[choice],()=>send(choice),index?'':'primary')));
    parts.push(element('h1',current.heading),element('p',current.detail),...(current.error?[element('p',current.error,{id:'error'})]:[]),actions);
  }
  else if(current){
    parts.push(element('h1',current.heading));if(current.detail)parts.push(element('p',current.detail));
    if(current.rows){
      const list=document.createElement('ul');
      current.rows.forEach((row,index)=>{
        const line=document.createElement('li'),item=button('',()=>send('open-row',index),'item');item.append(element('span',row.title),element('small',row.detail));line.append(item);
        const label=row.dismiss?'Dismiss':LABELS.done,done=button(label,()=>send('done-row',index));done.setAttribute('aria-label',`${label}: ${row.title}`);line.append(done);list.append(line);
      });parts.push(list);if(current.more)parts.push(element('p',current.more));
    }
    if(current.error)parts.push(element('p',current.error,{id:'error'}));
    const actions=element('div','',{className:'actions'});
    if(choosing)actions.append(...Object.entries(LABELS.snoozes).map(([choice,label])=>button(label,()=>send('snooze',choice))),button('‹',()=>{choosing=false;drawBubble();},'back'));
    else{
      actions.append(button(LABELS.open,()=>send('open'),'primary'));if(!current.rows)actions.append(button(current.dismiss?'Dismiss':LABELS.done,()=>send('done')));
      actions.append(button(LABELS.later,()=>send('later')),button(LABELS.snooze,()=>{choosing=true;drawBubble();}));
    }
    if(choosing)actions.querySelector('.back').setAttribute('aria-label','Back');
    parts.push(actions);
  }else if(menu){
    const actions=element('div','',{className:'actions'}),run=command=>()=>{menu=false;drawBubble();window.pan.command(command);};
    actions.append(button(LABELS.openCrumbs,run('open'),'primary'),button(LABELS.brief,run('brief')),button(LABELS.hide,run('hide')));parts.push(...(menuText?[element('h1',menuText)]:[]),actions);
  }
  bubble.replaceChildren(...parts);bubble.hidden=!parts.length;bubble.scrollTop=0;outline();
}
// Leave time to cross the gap between PAN and its menu.
document.documentElement.addEventListener('mouseenter',()=>clearTimeout(leaveTimer));
document.documentElement.addEventListener('mouseleave',()=>{clearTimeout(leaveTimer);leaveTimer=setTimeout(()=>{if(menu&&!press){menu=false;drawBubble();}},1500);});
character.addEventListener('pointerdown',event=>{
  if(event.button!==0)return;
  press={x:event.screenX,y:event.screenY,moved:false};character.setPointerCapture(event.pointerId);window.pan.drag('start');
});
character.addEventListener('pointermove',event=>{
  if(!press)return;if(Math.hypot(event.screenX-press.x,event.screenY-press.y)>4)press.moved=true;if(press.moved)window.pan.drag('move');
});
function release(event) {
  if(!press)return;const {moved}=press;press=null;window.pan.drag('end');
  if(!moved&&event.type==='pointerup'&&!state.bubble)toggleMenu();
}
async function toggleMenu() {
  if(menu){menu=false;drawBubble();return;}
  menuText=await window.pan.menuText().catch(()=>'');
  if(!state.bubble){menu=true;drawBubble();}
}
character.addEventListener('pointerup',release);character.addEventListener('pointercancel',release);
window.pan.onState(next=>{
  const previous=state;state=next;
  document.documentElement.dataset.theme=next.theme==='dark'?'dark':'light';document.body.dataset.vertical=next.vertical;document.body.dataset.horizontal=next.horizontal;document.body.dataset.season=next.season || '';document.body.classList.toggle('new-years-day',!!next.newYearsDay);
  if(previous?.newYearsDay!==next.newYearsDay)edge.querySelector('.year').replaceChildren(...numerals(next.newYearsDay));
  size();
  if(previous?.pose!==next.pose||previous?.skin!==next.skin){show(SKINS[next.skin].poses[next.pose].image);document.body.dataset.pose=next.pose;scheduleBlink();}
  const stamp=JSON.stringify(next.bubble);
  if(stamp!==drawn){drawn=stamp;choosing=false;if(previous?.bubble?.id!==next.bubble?.id)briefPanel='';if(next.bubble)menu=false;drawBubble();}
  // Confirm after drawing. Frames can pause while a window is first shown, so a short timer backs them up.
  if(next.bubble){const {id}=next.bubble,confirm=()=>window.pan.shown(id);requestAnimationFrame(confirm);setTimeout(confirm,250);}
});
reduced.addEventListener('change',()=>{if(!state)return;show(SKINS[state.skin].poses[state.pose].image);scheduleBlink();});
addEventListener('resize',size);
// Moving to a monitor with different scaling changes the pixel ratio without resizing the page.
function watchScaling(){matchMedia(`(resolution: ${devicePixelRatio}dppx)`).addEventListener('change',()=>{size();watchScaling();},{once:true});}
watchScaling();
window.pan.ready();

import {existsSync,mkdirSync,readFileSync,renameSync,writeFileSync} from 'node:fs';
import path from 'node:path';
import {findPatterns,isPaused} from '../src/pan-patterns.js';
import {displayTitle} from '../src/pan-privacy.js';
import {patternText,droppedText,PATTERN_QUESTION,DROPPED_DETAIL} from '../src/pan-templates.js';
import {dateKey,addDays} from '../src/calendar.js';

const DROPPED_MS=10000,TITLE_LIMIT=60;
/**
 * Asks about at most one pattern a day. reminders.js calls show() only when no reminder or brief is
 * on screen. One question a day is its own limit: the hourly limit on reminders must not silence it. The file holds task identifiers and times only.
 */
export function createPatterns({file,store,activity,pan,openTask,refresh,gap=15000}) {
  let state={version:1,lastDay:'',answered:{}},notBefore=Infinity,timer,current=null,dropped=null,stamp='',id='',sequence=0,error='';
  if(existsSync(file))try{
    const saved=JSON.parse(readFileSync(file,'utf8'));
    if(saved?.version!==1||typeof saved.lastDay!=='string'||!saved.answered||typeof saved.answered!=='object'||Array.isArray(saved.answered))throw Error();
    state=saved;
  }catch{} // Worst case: one question is asked again early.
  function persist() {
    const now=Date.now();for(const [task,at] of Object.entries(state.answered)){if(at>now)state.answered[task]=now;else if(!isPaused(at,now))delete state.answered[task];}
    try{mkdirSync(path.dirname(file),{recursive:true});writeFileSync(file+'.tmp',JSON.stringify(state),'utf8');renameSync(file+'.tmp',file);}catch{}
  }
  /** Leaves a quiet moment after Crumbs starts or the brief closes. */
  function settle(delay=gap){notBefore=Date.now()+delay;clearTimeout(timer);timer=setTimeout(refresh,delay+50);timer.unref?.();}
  function newDay(){state.lastDay='';}
  function choose(data,now) {
    const found=findPatterns(data,activity.events(),now).filter(({task})=>!isPaused(state.answered[task.id],now));
    const same=current&&found.find(({task})=>task.id===current);if(same)return same;
    current=null;
    // Yesterday's answer still counts if the local date moved back a day.
    const day=dateKey(new Date(now));
    if(now<notBefore||state.lastDay===day||state.lastDay===addDays(day,1))return null;
    return found[0] || null;
  }
  function show({quiet,fullScreen}) {
    if(quiet||fullScreen||!pan.available())return false;
    const data=store.read().data;if(!data)return false;
    const now=Date.now(),day=dateKey(new Date(now));let view;
    if(dropped){
      if(!data.tasks.find(task=>task.id===dropped.id)?.archived){dropped=null;return show({quiet,fullScreen});}
      view={kind:'pattern',heading:droppedText(dropped.title),detail:DROPPED_DETAIL,choices:['undo','ok']};
    }else{
      const pattern=choose(data,now);if(!pattern)return false;
      current=pattern.task.id;view={kind:'pattern',heading:patternText(pattern.rule,displayTitle(pattern.task,TITLE_LIMIT),pattern.count),detail:PATTERN_QUESTION,choices:['break','reschedule','drop','keep']};
    }
    if(error)view.error=error;
    const next=JSON.stringify([day,current,view]);if(next===stamp&&pan.showing()===id)return true;
    stamp=next;id=`pattern:${++sequence}`;
    const asking=!dropped;
    pan.present({id,...view},()=>{if(asking&&state.lastDay!==day){state.lastDay=day;persist();}});
    return true;
  }
  const answer=task=>{state.answered[task]=Date.now();current=null;persist();};
  function handle(clicked,action) {
    if(!id||clicked!==id)return false;
    error='';
    const setArchived=(task,archived)=>store.mutate(data=>{const item=data.tasks.find(item=>item.id===task);if(!item)throw Error('That task is no longer in Crumbs.');if(archived)item.archived=true;else delete item.archived;});
    try{
      if(dropped){
        const {id:task,timer:closing}=dropped;
        if(action==='undo')setArchived(task,false);
        if(['undo','ok'].includes(action)){clearTimeout(closing);dropped=null;}
      }else if(current){
        const task=current;
        if(action==='drop'){
          const title=displayTitle(store.read().data.tasks.find(item=>item.id===task),TITLE_LIMIT);
          // Set first: saving refreshes PAN, which should already know what to say.
          dropped={id:task,title};try{setArchived(task,true);}catch(failure){dropped=null;throw failure;}
          dropped.timer=setTimeout(()=>{dropped=null;refresh();},DROPPED_MS);dropped.timer.unref?.();answer(task);
        }else if(action==='keep')answer(task);
        else if(['break','reschedule'].includes(action)){answer(task);openTask(task,action);}
      }
    }catch(failure){error=failure.message || 'That did not work. Try again.';}
    refresh();return true;
  }
  return {show,handle,settle,newDay,stop:()=>{clearTimeout(timer);clearTimeout(dropped?.timer);}};
}

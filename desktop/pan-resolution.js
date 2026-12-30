import {dateKey} from '../src/calendar.js';
import {NEW_YEAR_RESOLUTION_TITLE,newYearResolutionId} from '../src/new-year-resolution.js';
import {noteParts} from '../src/note-images.js';
import {stripStyleTags} from '../src/notes.js';
import {isSensitive,looksSecret} from '../src/pan-privacy.js';

const EXCERPT_LENGTH=180;
const OPEN_NOTE='Open the sticky note to read your resolution.';

function resolutionDetail(note) {
  const parts=note.plainText ? [{kind:'text',text:note.body}] : noteParts(note.body);
  const source=parts.filter(part=>part.kind==='text').map(part=>part.text).join(' ');
  const text=(note.plainText ? source : stripStyleTags(source)
    .replace(/<br\s*\/?>/gi,' ')
    .replace(/^[ \t]*(?:#{1,3}|-(?: \[[ x]\])?)(?=[ \t]|$)/gm,'')
    .replace(/\[([^\[\]\n]+)\]\(https?:\/\/[^\s)]+\)/g,'$1')
    .replace(/\*{1,3}([^*\n]+)\*{1,3}|`([^`\n]+)`/g,(_match,emphasis,code)=>emphasis??code))
    .replace(/[\u0000-\u001f\u007f]+/g,' ').replace(/\s+/g,' ').trim();
  const hasText=!!text&&(note.plainText||!/^[*`|:_#\s-]+$/.test(text));
  if(!hasText)return '';
  if(note.private||isSensitive(note,'body')||looksSecret(note.body)||looksSecret(text))return OPEN_NOTE;
  const characters=[...text];
  return characters.length>EXCERPT_LENGTH ? characters.slice(0,EXCERPT_LENGTH-1).join('')+'…' : text;
}

export function createResolutionReminder({pan,openNote,refresh,readLastDay,saveDay,canShow,now=()=>new Date()}) {
  const shownDays=new Map();
  let current=null,sequence=0;

  function show(data,{quiet,fullScreen}) {
    const date=now();
    const month=date.getMonth();
    const checkInDay=month===0 ? date.getDay()===0 : date.getDate()===new Date(date.getFullYear(),month+1,0).getDate();
    if(!checkInDay||quiet||fullScreen||!canShow()||!pan.available()){current=null;return false;}
    const year=date.getFullYear(),day=dateKey(date),noteId=newYearResolutionId(date);
    const note=data?.notes?.find(item=>item.id===noteId&&item.quick===true),detail=note&&resolutionDetail(note);
    if(!detail){current=null;return false;}

    const lastDay=shownDays.get(year)||readLastDay(year);
    const due=!lastDay||day>lastDay;
    const onScreen=current?.noteId===noteId&&current.day===day&&pan.showing()===current.id;
    if(!onScreen&&!due)return false;
    if(onScreen&&current.detail===detail)return true;

    const id=`resolution:${++sequence}`;
    current={id,noteId,detail,day};
    pan.present({id,kind:'resolution',heading:NEW_YEAR_RESOLUTION_TITLE,detail},()=>{
      // Count the check-in after PAN confirms that the card was shown.
      if(!due||current?.id!==id||dateKey(now())!==day)return;
      shownDays.set(year,day);
      try{saveDay(day);}catch{} // The in-memory day still prevents repeats until restart.
    });
    return true;
  }

  function handle(id,action) {
    if(current?.id!==id)return false;
    if(action==='open'||action==='dismiss'){
      const {noteId}=current;
      current=null;
      refresh();
      if(action==='open')openNote(noteId);
    }
    return true;
  }

  function hide(){
    if(current&&pan.showing()===current.id)pan.clear();
    current=null;
  }

  return {show,handle,hide};
}

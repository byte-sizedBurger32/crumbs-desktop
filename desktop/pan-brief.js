import {briefView,briefDue,menuText} from '../src/pan-brief.js';
import {dateKey} from '../src/calendar.js';
import {BRIEF_WAITS} from '../src/pan-templates.js';

/**
 * Decides when the morning brief is on screen. Reminders always come first: the scheduler in
 * reminders.js calls show() only when it has no reminder to display, so there is one bubble at a time.
 */
export function createBrief({store,activity,pan,getSettings,saveDay,openList,refresh,onClose=()=>{}}) {
  let wanted=null,stamp='',id='',sequence=0;
  const usesPan=()=>getSettings().notificationStyle==='pan',onScreen=()=>!!id&&pan.showing()===id;
  function close(){wanted=null;stamp='';id='';onClose();refresh();}
  /** Once per launch, shortly after Crumbs is ready. */
  function launch() {
    const settings=getSettings();
    if(!usesPan()||settings.panBrief===false||!briefDue(settings.panBriefDay,Date.now()))return;
    wanted ||= 'launch';refresh();
  }
  /** "Show brief". Returns a sentence when it has to wait. */
  function reopen() {
    if(!usesPan())return BRIEF_WAITS.style;
    if(!pan.available())return BRIEF_WAITS.unavailable;
    wanted='asked';refresh();
    return onScreen()?'':pan.isFullScreen()?BRIEF_WAITS.fullScreen:BRIEF_WAITS.reminder;
  }
  /** Draws or updates the brief. Returns false when there is nothing to show now. */
  function show({quiet,fullScreen}) {
    if(wanted==='launch'&&getSettings().panBrief===false)wanted=null;
    // Quiet hours hold the automatic brief, but not one the user just asked for.
    if(!wanted||fullScreen||quiet&&wanted==='launch'||!pan.available())return false;
    const data=store.read().data;if(!data)return false;
    const now=Date.now(),day=dateKey(new Date(now)),view=briefView(data,activity.events(),now),next=JSON.stringify([day,view]);
    if(next===stamp&&onScreen())return true;
    stamp=next;id=`brief:${++sequence}`;
    // Only a brief that was really drawn uses up the day.
    pan.present({id,...view},()=>{if(getSettings().panBriefDay!==day)saveDay(day);});
    return true;
  }
  /** Returns true when the click belonged to the brief. */
  function handle(clicked,action) {
    if(!id||clicked!==id)return false;
    if(action==='see-all'){close();openList();}else if(action==='got-it')close();
    return true;
  }
  const greeting=()=>{const data=store.read().data;return data?menuText(data,Date.now()):'';};
  return {launch,reopen,show,handle,greeting};
}

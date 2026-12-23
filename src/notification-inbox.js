const escape=value=>String(value ?? '').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
export function installNotificationInbox({desktop,button,panel,onOpenTask,onError=()=>{}}) {
  if(!desktop){button.hidden=true;return;}
  let settings,stamp='',known=new Set(),initialized=false;
  const deliveryLabel=item=>item.channel==='pan'&&item.delivery==='sent'?'Shown by PAN':item.delivery==='failed'?'Windows notification failed':item.delivery==='pending'?'Sending to Windows…':item.delivery==='cancelled'?'Reminder cancelled':'Sent to Windows';
  function close(){panel.hidden=true;button.setAttribute('aria-expanded','false');}
  function render(next){
    settings=next;const items=settings.notificationStatus?.items || [];button.hidden=false;button.classList.toggle('has-unread',items.some(item=>item.deliveredAt>(settings.notificationsSeenAt||0)));
    if(initialized&&items.some(item=>!known.has(item.id))){panel.hidden=false;button.setAttribute('aria-expanded','true');}known=new Set(items.map(item=>item.id));initialized=true;
    const nextStamp=JSON.stringify([items,settings.notificationStatus?.error]);if(nextStamp===stamp)return;stamp=nextStamp;
    panel.innerHTML=`<header><h2>Notifications</h2><button type="button" class="icon-button" data-close-notifications aria-label="Close notifications"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m5 5 10 10m0-10L5 15"/></svg></button></header>${settings.notificationStatus?.error?`<p class="notification-error" role="status">${escape(settings.notificationStatus.error)}</p>`:''}${items.length?items.map(item=>`<button type="button" class="notification-row" data-notification-task="${escape(item.taskId)}" data-notification-id="${escape(item.id)}"><span>${escape(item.title)}</span>${item.kind==='overdue'?'<small>Done or reschedule?</small>':item.kind==='schedule'?'<small>Schedule reminder</small>':''}<small class="notification-delivery" data-delivery="${escape(item.delivery || 'sent')}" title="${escape(item.deliveryError)}">${deliveryLabel(item)}</small><time datetime="${new Date(item.deliveredAt).toISOString()}">${escape(new Date(item.deliveredAt).toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}))}</time></button>`).join(''):'<p class="quiet">No reminders yet.</p>'}`;
    panel.querySelector('.notification-row')?.classList.add('most-recent');
  }
  async function open(){
    render(desktop.bootstrap().settings);panel.hidden=false;button.setAttribute('aria-expanded','true');
    const seen=Math.max(0,...(settings.notificationStatus?.items || []).map(item=>item.deliveredAt));
    if(seen>(settings.notificationsSeenAt||0)){const result=await desktop.configure({notificationsSeenAt:seen});if(result.error)onError(result.error);else render(result.settings);}
  }
  button.onclick=()=>panel.hidden?open():close();
  panel.addEventListener('click',event=>{if(event.target.closest('[data-close-notifications]'))close();const row=event.target.closest('[data-notification-task]');if(row){const item=settings.notificationStatus?.items.find(item=>item.id===row.dataset.notificationId);close();onOpenTask(row.dataset.notificationTask,item || {});}});
  document.addEventListener('pointerdown',event=>{if(!panel.contains(event.target)&&!button.contains(event.target))close();});
  document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!panel.hidden){event.preventDefault();event.stopImmediatePropagation();close();button.focus();}},true);
  desktop.onSettingsChanged(render);desktop.onCommand(command=>{if(command.taskId||command.scheduleId||command.noteId)close();if(command.showNotifications)open();});render(desktop.bootstrap().settings);
}

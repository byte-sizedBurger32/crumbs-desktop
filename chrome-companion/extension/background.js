const menu = 'clip-to-crumbs';
const selectionKey = tabId => 'selection:'+tabId;
const draftKey = tabId => 'capture:'+tabId;

chrome.runtime.onInstalled.addListener(()=>{
  chrome.contextMenus.create({id:menu,title:'Save to Crumbs',contexts:['selection'],
    documentUrlPatterns:['http://*/*','https://*/*']});
});

chrome.tabs.onRemoved.addListener(tabId=>chrome.storage.session.remove([selectionKey(tabId),draftKey(tabId)]));

async function openSelection(info,tab) {
  const text = info.selectionText || '';
  const pageUrl = info.pageUrl || tab.url || '';
  const key = draftKey(tab.id);
  const draft = (await chrome.storage.session.get(key))[key];
  if (!draft?.request || draft.pageUrl !== pageUrl) {
    const oversized = new TextEncoder().encode(text).length > 16384;
    await chrome.storage.session.remove(key);
    await chrome.storage.session.set({[selectionKey(tab.id)]:{
      pageUrl,url:info.frameUrl || pageUrl,text:oversized ? '' : text,oversized
    }});
  }
  await chrome.action.openPopup({windowId:tab.windowId});
}

chrome.contextMenus.onClicked.addListener((info,tab)=>{
  if (info.menuItemId === menu && Number.isInteger(tab?.id)) openSelection(info,tab).catch(()=>{});
});

chrome.runtime.onMessage.addListener((message,sender,reply)=>{
  if (sender.url!==chrome.runtime.getURL('capture.html') || message?.type!=='save-capture' || !Number.isInteger(message.tabId)) return;
  (async()=>{
    const key=draftKey(message.tabId);
    const stored=(await chrome.storage.session.get(key))[key];
    if (!stored?.request || stored.request.id!==message.id) return {status:'rejected'};
    const result=await chrome.runtime.sendNativeMessage('com.crumbs.capture',stored.request);
    if (result?.status==='saved') await chrome.storage.session.remove([key,selectionKey(message.tabId)]);
    return result;
  })().then(reply,()=>reply({status:'unavailable'}));
  return true;
});

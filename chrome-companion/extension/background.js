const menu = 'clip-to-crumbs';
const previews = new Map();

async function openPreview(capture) {
  const token = crypto.randomUUID();
  previews.set(token,capture);
  setTimeout(()=>previews.delete(token),15000);
  try {
    await chrome.windows.create({url:chrome.runtime.getURL('capture.html#'+token),type:'popup',width:480,height:600});
  } catch {previews.delete(token);}
}

chrome.runtime.onInstalled.addListener(()=>{
  chrome.contextMenus.create({id:menu,title:'Save to Crumbs',contexts:['selection'],
    documentUrlPatterns:['http://*/*','https://*/*']});
});

chrome.action.onClicked.addListener(tab=>{
  openPreview({type:'page-reminder',title:tab.title || 'Web page',
    url:tab.url || ''});
});

chrome.contextMenus.onClicked.addListener(info=>{
  if (info.menuItemId !== menu) return;
  const text = info.selectionText || '';
  const url = info.frameUrl || info.pageUrl || '';
  const oversized = new TextEncoder().encode(text).length > 16384;
  openPreview({type:'clipped-note',oversized,text:oversized ? '' : text,url});
});

chrome.runtime.onMessage.addListener((message,sender,reply)=>{
  if (message?.type !== 'capture-preview' ||
      sender.url !== chrome.runtime.getURL('capture.html#'+message.token)) return;
  const capture = previews.get(message.token);
  previews.delete(message.token);
  reply(capture || null);
});

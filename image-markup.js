export function installImageMarkup({getImage,onSave,onError}) {
  const dialog = document.createElement('dialog');dialog.className = 'markup-editor';
  dialog.innerHTML = '<header><strong>Annotate screenshot</strong><button type="button" data-close aria-label="Close annotation editor">Close</button></header><div class="markup-tools"><button type="button" data-tool="pen" aria-pressed="true">Draw</button><button type="button" data-tool="highlight" aria-pressed="false">Highlight</button><button type="button" data-tool="text" aria-pressed="false">Text</button><span class="markup-colors"></span><button type="button" data-undo>Undo stroke</button><button type="button" data-clear>Clear marks</button></div><label class="markup-label" hidden>Text label<input maxlength="500" placeholder="Type a label, then click the image"></label><div class="markup-surface"><canvas aria-label="Screenshot annotation canvas"></canvas></div><footer><span>Original screenshot is kept.</span><button type="button" data-save>Save annotations</button></footer>';
  document.body.append(dialog);
  const canvas = dialog.querySelector('canvas'),context = canvas.getContext('2d'),label = dialog.querySelector('.markup-label');
  const colors = ['#b94c35','#d49b28','#357d99','#302d29'];let color = colors[0],tool = 'pen',marks = [],history = [],original,imageId,baseline,drawing;
  dialog.querySelector('.markup-colors').innerHTML = colors.map((value,i)=>`<button type="button" data-color="${value}" class="markup-color color-${i}" aria-label="${['Red','Amber','Blue','Charcoal'][i]} ink" aria-pressed="${i===0}"></button>`).join('');
  function render() {
    context.clearRect(0,0,canvas.width,canvas.height);if (original) context.drawImage(original,0,0,canvas.width,canvas.height);
    for (const mark of marks) {
      context.save();context.strokeStyle = mark.color;context.fillStyle = mark.color;context.lineCap = 'round';context.lineJoin = 'round';
      if (mark.tool === 'text') {context.font = `600 ${mark.size*canvas.width}px "Segoe UI",sans-serif`;context.textBaseline = 'top';context.fillText(mark.text,mark.x*canvas.width,mark.y*canvas.height);}
      else {
        context.globalAlpha = mark.tool === 'highlight' ? .28 : 1;context.lineWidth = mark.size*canvas.width;
        context.beginPath();mark.points.forEach(([x,y],index)=>{if (!index) context.moveTo(x*canvas.width,y*canvas.height);else context.lineTo(x*canvas.width,y*canvas.height);});
        if (mark.points.length===1) {const [x,y]=mark.points[0];context.lineTo(x*canvas.width+.1,y*canvas.height+.1);}context.stroke();
      }
      context.restore();
    }
    dialog.querySelector('[data-undo]').disabled = !history.length;
  }
  function point(event) {const r=canvas.getBoundingClientRect();return [Math.max(0,Math.min(1,(event.clientX-r.left)/r.width)),Math.max(0,Math.min(1,(event.clientY-r.top)/r.height))];}
  canvas.addEventListener('pointerdown',event=>{
    if (event.button!==0 || marks.length>=500) return;event.preventDefault();
    const [x,y]=point(event);
    if (tool==='text' && !label.querySelector('input').value.trim()) {label.querySelector('input').focus();return;}
    history.push(structuredClone(marks));
    if (tool==='text') marks.push({tool,color,x,y,size:.028,text:label.querySelector('input').value.trim()});
    else {drawing={tool,color,size:tool==='highlight' ? .023 : .003,points:[[x,y]]};marks.push(drawing);canvas.setPointerCapture(event.pointerId);}
    render();
  });
  canvas.addEventListener('pointermove',event=>{if (!drawing || drawing.points.length>=5000) return;drawing.points.push(point(event));render();});
  for (const type of ['pointerup','pointercancel','lostpointercapture']) canvas.addEventListener(type,()=>{drawing=null;});
  dialog.addEventListener('click',async event=>{
    const button=event.target.closest('button');if (!button) return;
    if (button.dataset.tool) {tool=button.dataset.tool;label.hidden=tool!=='text';for (const b of dialog.querySelectorAll('[data-tool]')) b.setAttribute('aria-pressed',String(b===button));}
    if (button.dataset.color) {color=button.dataset.color;for (const b of dialog.querySelectorAll('[data-color]')) b.setAttribute('aria-pressed',String(b===button));}
    if (button.hasAttribute('data-close')) dialog.close();
    if (button.hasAttribute('data-undo') && history.length) {marks=history.pop();render();}
    if (button.hasAttribute('data-clear')) {history.push(structuredClone(marks));marks=[];render();}
    if (button.hasAttribute('data-save')) {
      try {await onSave(imageId,{annotations:structuredClone(marks),annotatedDataUrl:marks.length ? canvas.toDataURL('image/png') : undefined},baseline);dialog.close();}
      catch(error) {onError?.(error.message);}
    }
  });
  dialog.addEventListener('cancel',event=>event.stopPropagation());
  return async id=>{
    const image=getImage(id);if (!image) return;
    imageId=id;baseline=JSON.stringify(image);marks=structuredClone(image.annotations || []);history=[];drawing=null;
    original=new Image();original.src=image.dataUrl;await original.decode();
    const scale=Math.min(1,1600/original.naturalWidth,1600/original.naturalHeight);canvas.width=Math.max(1,Math.round(original.naturalWidth*scale));canvas.height=Math.max(1,Math.round(original.naturalHeight*scale));
    label.querySelector('input').value='';render();dialog.showModal();
  };
}

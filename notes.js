import {noteParts} from './note-images.js';
const escape = value => String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
function inline(text,start) {
  const pattern = /`([^`]+)`|\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|\*\*([^*]+)\*\*|\*([^*]+)\*|<u>([^<]+)<\/u>|(https?:\/\/[^\s<>]+)/g;
  let result = '', cursor = 0;
  for (const match of text.matchAll(pattern)) {
    if (match.index > cursor) result += `<span data-text-start="${start+cursor}">${escape(text.slice(cursor,match.index))}</span>`;
    if (match[1] !== undefined) result += `<code data-text-start="${start+match.index+1}">${escape(match[1])}</code>`;
    else if(match[2]!==undefined) result += `<a data-text-start="${start+match.index+1}" href="${escape(match[3])}" target="_blank" rel="noopener noreferrer">${escape(match[2])}</a>`;
    else if(match[7]!==undefined){const url=match[7].replace(/[.,!?;:]+$/,'');result+=`<a data-text-start="${start+match.index}" href="${escape(url)}" target="_blank" rel="noopener noreferrer">${escape(url)}</a>${escape(match[7].slice(url.length))}`;}
    else {const tag=match[4]!==undefined?'strong':match[5]!==undefined?'em':'u',text=match[4]??match[5]??match[6],prefix=tag==='strong'?2:tag==='em'?1:3;result+=`<${tag}>${inline(text,start+match.index+prefix)}</${tag}>`;}
    cursor = match.index+match[0].length;
  }
  if (cursor < text.length) result += `<span data-text-start="${start+cursor}">${escape(text.slice(cursor))}</span>`;
  return result;
}
export function renderNote(body,attachments=[]) {
  let offset = 0, result = '', inList = false;
  const lines=body.split('\n');
  for (let index=0;index<lines.length;index++) {
    const line=lines[index];
    if(/^\s*\|.*\|\s*$/.test(line)&&/^\s*\|(?:\s*:?-{3,}:?\s*\|)+\s*$/.test(lines[index+1] || '')){
      if(inList){result+='</ul>';inList=false;}
      const row=(text,base,tag)=>`<tr>${[...text.matchAll(/\|([^|]*)(?=\|)/g)].map(cell=>{const raw=cell[1],trim=raw.length-raw.trimStart().length;return `<${tag}>${inline(raw.trim(),base+cell.index+1+trim)}</${tag}>`;}).join('')}</tr>`;
      result+='<div class="note-table-scroll"><table><thead>'+row(line,offset,'th')+'</thead><tbody>';offset+=line.length+1+lines[index+1].length+1;index+=2;
      while(index<lines.length&&/^\s*\|.*\|\s*$/.test(lines[index])){result+=row(lines[index],offset,'td');offset+=lines[index].length+1;index++;}
      result+='</tbody></table></div>';index--;continue;
    }
    const parts=noteParts(line),hasImage=parts.some(part=>part.kind==='image');
    const heading = line.match(/^(#{1,3}) /), checkbox = /^- \[[ x]\] /.test(line), list = /^- /.test(line) && !checkbox && !hasImage;
    if (!list && inList) {result += '</ul>'; inList = false;}
    if (hasImage) {
      result+=parts.map(part=>{
        if(part.kind==='text')return part.text ? `<p>${inline(part.text,offset+part.start)}</p>` : '';
        const image=attachments.find(image=>image.id===part.id);
        return image ? `<figure data-source-start="${offset+part.start}" data-source-end="${offset+part.end}"><img src="${escape(image.annotatedDataUrl || image.dataUrl)}" alt="${escape(image.name)}" width="${part.width}" draggable="false"></figure>` : '<p>Screenshot removed</p>';
      }).join('');
    }
    else if (heading) { const level = heading[1].length+1; result += `<h${level}>${inline(line.slice(heading[0].length),offset+heading[0].length)}</h${level}>`; }
    else if (checkbox) result += `<p class="preview-checkbox"><input type="checkbox" data-preview-check="${offset+3}" aria-label="${escape(line.slice(6))}" ${line[3] === 'x' ? 'checked' : ''}>${inline(line.slice(6),offset+6)}</p>`;
    else if (list) {if (!inList) {result += '<ul>'; inList = true;} result += `<li>${inline(line.slice(2),offset+2)}</li>`;}
    else result += `<p>${line ? inline(line,offset) : '<br>'}</p>`;
    offset += line.length+1;
  }
  return result+(inList ? '</ul>' : '');
}

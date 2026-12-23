import {noteParts} from './note-images.js';
// Each color has one stored name; note-document.css gives it a light and a dark shade.
export const NOTE_COLORS={default:'#2b2a28',red:'#b3372b',orange:'#a85a0c',green:'#3b7332',blue:'#23699a',purple:'#7c4a9e'};
const colorNames=Object.keys(NOTE_COLORS).join('|');
export const hasInlineFormatting=text=>new RegExp(`\\*\\*.+?\\*\\*|\\*[^*\\n]+\\*|</?u>|<span data-(?:font="(?:system|serif|mono)"|color="(?:${colorNames})"|size="(?:small|large|huge)")>`).test(text);
export const stripStyleTags=text=>text.replace(new RegExp(`</?u>|<span data-(?:font="(?:system|serif|mono)"|color="(?:${colorNames})"|size="(?:small|large|huge)")>|</span>`,'g'),'');
const escape = value => String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
function inline(text,start,state={styles:[]}) {
  const opening=style=>style==='underline'?'<u>':style.startsWith('color:')?`<span data-color="${style.slice(6)}">`:style.startsWith('size:')?`<span data-size="${style.slice(5)}">`:`<span data-font="${style}">`,closing=style=>style==='underline'?'</u>':'</span>';
  function closeStyle(kind){const index=kind==='underline'?state.styles.lastIndexOf('underline'):state.styles.findLastIndex(style=>style!=='underline');if(index<0)return '';return state.styles.splice(index).reverse().map(closing).join('');}
  const pattern = /`(?<code>[^`]+)`|\[(?<label>[^\]]+)\]\((?<href>https?:\/\/[^\s)]+)\)|\*\*\*(?<both>.+?)\*\*\*|\*\*(?<bold>.+?)\*\*|\*(?<italic>[^*]+)\*|(?<underlineOpen><u>)|(?<underlineClose><\/u>)|<span data-font="(?<font>system|serif|mono)">|<span data-color="(?<color>default|red|orange|green|blue|purple)">|<span data-size="(?<size>small|large|huge)">|(?<fontClose><\/span>)|(?<linebreak><br\s*\/?>)|(?<pipe>\\\|)|(?<url>https?:\/\/[^\s<>]+)/g;
  let result = state.styles.map(opening).join(''), cursor = 0;
  for (const match of text.matchAll(pattern)) {
    if (match.index > cursor) result += `<span data-text-start="${start+cursor}">${escape(text.slice(cursor,match.index))}</span>`;
    const token=match.groups,at=start+match.index;
    if(token.code!==undefined)result+=`<code data-text-start="${at+1}">${escape(token.code)}</code>`;
    else if(token.label!==undefined)result+=`<a data-text-start="${at+1}" href="${escape(token.href)}" target="_blank" rel="noopener noreferrer">${escape(token.label)}</a>`;
    else if(token.url!==undefined){const url=token.url.replace(/[.,!?;:]+$/,'');result+=`<a data-text-start="${at}" href="${escape(url)}" target="_blank" rel="noopener noreferrer">${escape(url)}</a>${escape(token.url.slice(url.length))}`;}
    else if(token.underlineOpen!==undefined){state.styles.push('underline');result+='<u>';}
    else if(token.underlineClose!==undefined)result+=closeStyle('underline');
    else if(token.font!==undefined){state.styles.push(token.font);result+=opening(token.font);}
    else if(token.color!==undefined){state.styles.push('color:'+token.color);result+=opening('color:'+token.color);}
    else if(token.size!==undefined){state.styles.push('size:'+token.size);result+=opening('size:'+token.size);}
    else if(token.fontClose!==undefined)result+=closeStyle('font');
    else if(token.linebreak!==undefined)result+='<br>';
    else if(token.pipe!==undefined)result+=`<span data-text-start="${at+1}">|</span>`;
    else if(token.both!==undefined)result+=`<strong><em>${inline(token.both,at+3)}</em></strong>`;
    else {const tag=token.bold!==undefined?'strong':'em',value=token.bold??token.italic;result+=`<${tag}>${inline(value,at+(tag==='strong'?2:tag==='em'?1:3))}</${tag}>`;}
    cursor = match.index+match[0].length;
  }
  if (cursor < text.length) result += `<span data-text-start="${start+cursor}">${escape(text.slice(cursor))}</span>`;
  return result+[...state.styles].reverse().map(closing).join('');
}
export function renderNote(body,attachments=[]) {
  let offset = 0, result = '', inList = false;const styles={styles:[]};const formatted=(text,start)=>inline(text,start,styles);
  const lines=body.split('\n');
  for (let index=0;index<lines.length;index++) {
    const line=lines[index];
    if(/^\s*\|.*\|\s*$/.test(line)&&/^\s*\|(?:\s*:?-{3,}:?\s*\|)+\s*$/.test(lines[index+1] || '')){
      if(inList){result+='</ul>';inList=false;}
      const row=(text,base,tag)=>`<tr>${[...text.matchAll(/\|((?:\\.|[^|])*)(?=\|)/g)].map(cell=>{const raw=cell[1],trim=raw.length-raw.trimStart().length,start=base+cell.index+1+trim;const content=noteParts(raw.trim()).map(part=>{if(part.kind==='text')return formatted(part.text,start+part.start);const image=attachments.find(image=>image.id===part.id);return image?`<figure data-source-start="${start+part.start}" data-source-end="${start+part.end}"><img src="${escape(image.annotatedDataUrl||image.dataUrl)}" alt="${escape(image.name)}" width="${part.width}" draggable="false"></figure>`:'Screenshot removed';}).join('');return `<${tag}>${content}</${tag}>`;}).join('')}</tr>`;
      result+='<div class="note-table-scroll"><table><thead>'+row(line,offset,'th')+'</thead><tbody>';offset+=line.length+1+lines[index+1].length+1;index+=2;
      while(index<lines.length&&/^\s*\|.*\|\s*$/.test(lines[index])){result+=row(lines[index],offset,'td');offset+=lines[index].length+1;index++;}
      result+='</tbody></table></div>';index--;continue;
    }
    const parts=noteParts(line),hasImage=parts.some(part=>part.kind==='image');
    const heading = line.match(/^(#{1,3}) /), checkbox = /^- \[[ x]\] /.test(line), list = /^- /.test(line) && !checkbox && !hasImage;
    if (!list && inList) {result += '</ul>'; inList = false;}
    if (hasImage) {
      result+=parts.map(part=>{
        if(part.kind==='text')return part.text ? `<p>${formatted(part.text,offset+part.start)}</p>` : '';
        const image=attachments.find(image=>image.id===part.id);
        return image ? `<figure data-source-start="${offset+part.start}" data-source-end="${offset+part.end}"><img src="${escape(image.annotatedDataUrl || image.dataUrl)}" alt="${escape(image.name)}" width="${part.width}" draggable="false"></figure>` : '<p>Screenshot removed</p>';
      }).join('');
    }
    else if (heading) { const level = heading[1].length+1; result += `<h${level}>${formatted(line.slice(heading[0].length),offset+heading[0].length)}</h${level}>`; }
    else if (checkbox) result += `<p class="preview-checkbox"><input type="checkbox" data-preview-check="${offset+3}" aria-label="${escape(line.slice(6))}" ${line[3] === 'x' ? 'checked' : ''}>${formatted(line.slice(6),offset+6)}</p>`;
    else if (list) {if (!inList) {result += '<ul>'; inList = true;} result += `<li>${formatted(line.slice(2),offset+2)}</li>`;}
    else result += `<p>${line ? formatted(line,offset) : '<br>'}</p>`;
    offset += line.length+1;
  }
  return result+(inList ? '</ul>' : '');
}

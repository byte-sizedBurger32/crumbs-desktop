const escape = value => String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
function inline(text,start) {
  const pattern = /`([^`]+)`|\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g;
  let result = '', cursor = 0;
  for (const match of text.matchAll(pattern)) {
    if (match.index > cursor) result += `<span data-text-start="${start+cursor}">${escape(text.slice(cursor,match.index))}</span>`;
    if (match[1] !== undefined) result += `<code data-text-start="${start+match.index+1}">${escape(match[1])}</code>`;
    else result += `<a data-text-start="${start+match.index+1}" href="${escape(match[3])}" target="_blank" rel="noopener noreferrer">${escape(match[2])}</a>`;
    cursor = match.index+match[0].length;
  }
  if (cursor < text.length) result += `<span data-text-start="${start+cursor}">${escape(text.slice(cursor))}</span>`;
  return result;
}
export function renderNote(body,attachments=[]) {
  let offset = 0, result = '', inList = false;
  for (const line of body.split('\n')) {
    const heading = line.match(/^(#{1,3}) /), checkbox = /^- \[[ x]\] /.test(line), list = /^- /.test(line) && !checkbox;
    const placement = /^!\[([^\]\n]*)\]\(crumbs-image:([A-Za-z0-9-]+)\)(?:\{width=(\d+)\})?$/.exec(line);
    if (!list && inList) {result += '</ul>'; inList = false;}
    if (placement) {const image=attachments.find(image=>image.id===placement[2]);result+=image ? `<figure><img src="${escape(image.annotatedDataUrl || image.dataUrl)}" alt="${escape(image.name)}" width="${Math.max(120,Math.min(1200,Number(placement[3])||480))}"></figure>` : '<p>Screenshot removed</p>';}
    else if (heading) { const level = heading[1].length+1; result += `<h${level}>${inline(line.slice(heading[0].length),offset+heading[0].length)}</h${level}>`; }
    else if (checkbox) result += `<p class="preview-checkbox"><input type="checkbox" data-preview-check="${offset+3}" aria-label="${escape(line.slice(6))}" ${line[3] === 'x' ? 'checked' : ''}>${inline(line.slice(6),offset+6)}</p>`;
    else if (list) {if (!inList) {result += '<ul>'; inList = true;} result += `<li>${inline(line.slice(2),offset+2)}</li>`;}
    else result += `<p>${line ? inline(line,offset) : '<br>'}</p>`;
    offset += line.length+1;
  }
  return result+(inList ? '</ul>' : '');
}

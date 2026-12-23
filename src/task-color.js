export const TASK_COLORS = ['red','orange','yellow','green','blue','purple'];
const label = color=>color ? color[0].toUpperCase()+color.slice(1) : 'No color';
export const validColor = color=>color===undefined || color==='' || TASK_COLORS.includes(color);
export const colorAttribute = task=>TASK_COLORS.includes(task.color) ? ` data-color="${task.color}"` : '';
export function colorPickerHTML(name,selected='',attributes='') {
  return `<fieldset class="color-picker"><legend>Color</legend><div>${['',...TASK_COLORS].map(color=>`<label title="${label(color)}"><input type="radio" name="${name}" value="${color}" aria-label="${label(color)}" ${attributes} ${color===(selected || '') ? 'checked' : ''}><span data-color="${color || 'none'}" aria-hidden="true"></span></label>`).join('')}</div></fieldset>`;
}
export const pickedColor = (scope,name)=>scope.querySelector(`input[name="${name}"]:checked`)?.value || '';
export function clearColor(scope,name) {const none=scope.querySelector(`input[name="${name}"][value=""]`);if(none)none.checked=true;}

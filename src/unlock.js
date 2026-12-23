const input = document.querySelector('#unlock-passphrase'),status = document.querySelector('#unlock-status'),button = document.querySelector('button');
document.querySelector('#unlock-form').onsubmit = async event=>{
  event.preventDefault();if (button.disabled) return;
  button.disabled = true;status.textContent = '';button.textContent = 'Unlocking…';
  const result = await window.crumbsDesktop.unlock(input.value).catch(()=>({error:'Crumbs could not be unlocked.'}));
  if (result.error) {status.textContent = result.error;button.disabled = false;button.textContent = 'Unlock';input.select();}
};

/** Local profile editor. Profile data is read only through the injected repository. */
export function createBodyProfileDialog({profiles, weightLinks, readLatestWeight, onChange = () => {}, onLinkChange = () => {}, onClose = () => {}, document: doc = globalThis.document} = {}) {
  if (!profiles || typeof profiles.load !== 'function' || typeof profiles.save !== 'function') throw new TypeError('profiles repository required');
  if (!doc?.body || typeof onChange !== 'function' || typeof onClose !== 'function') throw new TypeError('document and onChange required');
  const dialog = doc.createElement('dialog');
  dialog.className = 'body-profile-dialog';
  dialog.setAttribute('aria-labelledby', 'body-profile-title');
  dialog.innerHTML = `<style>
    .body-profile-dialog {box-sizing:border-box;width:min(92vw, 32rem);max-height:88dvh;overflow:auto;border:2px solid #d9b28d;border-radius:22px;padding:1.2rem;background:#fff9ef;color:#594335;box-shadow:0 12px 35px #402b2066;font:16px/1.5 system-ui,sans-serif}
    .body-profile-dialog::backdrop {background:#2b211bb0}.body-profile-dialog h2 {margin:0;font-size:1.3rem}.body-profile-dialog p {margin:.5rem 0;font-size:.87rem}.body-profile-dialog .heading {display:flex;align-items:center;justify-content:space-between;gap:1rem}.body-profile-dialog button {cursor:pointer;border:1px solid #bf9672;border-radius:12px;background:#f7dfc2;color:#593d2e;padding:.55rem .8rem;font:inherit}.body-profile-dialog button:focus-visible,.body-profile-dialog input:focus-visible,.body-profile-dialog select:focus-visible {outline:3px solid #9a6238;outline-offset:2px}.body-profile-dialog fieldset {border:1px solid #e3cbb2;border-radius:14px;margin:.8rem 0;padding:.7rem}.body-profile-dialog legend {font-weight:700}.body-profile-dialog .fields {display:grid;grid-template-columns:1fr 1fr;gap:.6rem}.body-profile-dialog label {display:grid;gap:.2rem;font-size:.9rem}.body-profile-dialog input,.body-profile-dialog select {box-sizing:border-box;width:100%;min-width:0;border:1px solid #c9aa8f;border-radius:9px;background:white;padding:.5rem;font:inherit}.body-profile-dialog .buttons {display:flex;gap:.5rem;margin-top:.65rem}.body-profile-dialog .feedback {min-height:1.3em;margin:.3rem 0 0;color:#8f342a}.body-profile-dialog .success {color:#426b47}
  </style><div class="heading"><h2 id="body-profile-title">人物体型资料</h2><button type="button" data-close aria-label="关闭人物体型资料">关闭</button></div>
  <p>仅保存在这台设备，不会跨设备同步。体型是根据身高和体重生成的视觉近似，不代表真实身体，也不用于健康诊断。</p>
  <p>身高或体重留空时使用默认体型；清空后需点击保存。</p><p data-load-error role="alert" hidden></p>
  <form data-role="self" novalidate><fieldset><legend>我的资料</legend><div class="fields"><label>身高（厘米）<input name="heightCm" inputmode="decimal" autocomplete="off" placeholder="可留空"></label><label>体重（公斤）<input name="weightKg" inputmode="decimal" autocomplete="off" placeholder="可留空"></label></div><div class="buttons"><button type="submit">保存我的资料</button><button type="button" data-clear>清空</button></div><p class="feedback" aria-live="polite"></p></fieldset></form>
  <form data-role="partner" novalidate><fieldset><legend>伴侣的资料</legend><div class="fields"><label>身高（厘米）<input name="heightCm" inputmode="decimal" autocomplete="off" placeholder="可留空"></label><label>体重（公斤）<input name="weightKg" inputmode="decimal" autocomplete="off" placeholder="可留空"></label></div><div class="buttons"><button type="submit">保存伴侣资料</button><button type="button" data-clear>清空</button></div><p class="feedback" aria-live="polite"></p></fieldset></form>`;
  doc.body.append(dialog);
  const forms = [...dialog.querySelectorAll('form')];
  if(weightLinks){
    const note=doc.createElement('p');note.textContent='体重来源可选本机健康记录（斤换算为公斤），请明确选择对应人物。关联后使用最新有效记录，无记录时为默认体型；手动体重仍保留。云端记录尚未接入。';dialog.insertBefore(note,forms[0]);
  }
  const loadError = dialog.querySelector('[data-load-error]');
  const displayError = error => typeof error?.message === 'string' ? error.message : '操作失败，请稍后重试。';
  function close() { if (dialog.open) dialog.close(); }
  dialog.querySelector('[data-close]').addEventListener('click', close);
  dialog.addEventListener('close', () => onClose());
  for (const form of forms) {
    const feedback = form.querySelector('.feedback');
    if(weightLinks){
      const field=doc.createElement('label');field.textContent='体重来源';
      const select=doc.createElement('select');select.name='weightSource';
      for(const [value,label] of [['manual','手动填写'],['male','本机健康记录：男方'],['female','本机健康记录：女方']]){const option=doc.createElement('option');option.value=value;option.textContent=label;select.append(option)}
      const button=doc.createElement('button');button.type='button';button.textContent='保存体重来源';
      const status=doc.createElement('p');status.className='feedback success';status.setAttribute('aria-live','polite');
      let statusGeneration=0;
      const showSource=async source=>{const generation=++statusGeneration;status.classList.add('success');if(source==='manual'){status.textContent='当前使用手动填写的体重。';return}status.textContent='正在读取本机健康记录…';try{const latest=await readLatestWeight(source);if(generation===statusGeneration&&dialog.isConnected)status.textContent=latest?`当前使用 ${latest.date} 的本机体重 ${latest.weightKg} 公斤。`:'没有有效的本机体重记录，当前使用默认体型。'}catch(error){if(generation===statusGeneration&&dialog.isConnected){status.classList.remove('success');status.textContent=displayError(error)}}};
      button.addEventListener('click',()=>{try{const links=weightLinks.set(form.dataset.role,select.value);onLinkChange(links);showSource(select.value)}catch(error){statusGeneration++;status.classList.remove('success');status.textContent=displayError(error)}});
      form.showWeightSource=showSource;
      field.append(select);form.querySelector('fieldset').append(field,button,status);
    }
    form.querySelector('[data-clear]').addEventListener('click', () => {
      for (const input of form.querySelectorAll('input')) input.value = '';
      feedback.classList.remove('success'); feedback.textContent = '已清空输入，请点击保存。';
    });
    form.addEventListener('submit', event => {
      event.preventDefault();
      const values = {};
      for (const input of form.querySelectorAll('input')) {
        const raw = input.value.trim();
        if (raw && !/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(raw)) {
          feedback.classList.remove('success'); feedback.textContent = '请输入有效数字，或留空。'; input.focus(); return;
        }
        values[input.name] = raw ? Number(raw) : null;
      }
      let state;
      try { state = profiles.save(form.dataset.role, values); }
      catch (error) { feedback.classList.remove('success'); feedback.textContent = displayError(error); return; }
      feedback.classList.add('success'); feedback.textContent = '已保存在本机。';
      onChange(state, form.dataset.role);
    });
  }
  function open() {
    if (dialog.open) return;
    let state;
    try { state = profiles.load(); loadError.hidden = true; loadError.textContent = ''; }
    catch (error) { loadError.hidden = false; loadError.textContent = displayError(error); }
    for (const form of forms) {
      form.querySelector('fieldset').disabled = !state;
      form.querySelector('.feedback').textContent = '';
      if (state) for (const input of form.querySelectorAll('input')) input.value = state[form.dataset.role][input.name] ?? '';
      if(weightLinks){const select=form.querySelector('[name=weightSource]');try{select.value=weightLinks.load()[form.dataset.role];select.disabled=false;select.parentElement.nextElementSibling.disabled=false;form.showWeightSource(select.value)}catch(error){select.disabled=true;select.parentElement.nextElementSibling.disabled=true;loadError.hidden=false;loadError.textContent=displayError(error)}}
    }
    dialog.showModal();
  }
  return Object.freeze({open, close, destroy() { close(); dialog.remove(); }});
}

/** Convenience entry point for scene controls; each closed dialog is removed. */
export function openBodyProfileDialog({repository, weightLinks, readLatestWeight, onChange, onLinkChange, onClose = () => {}, document: doc = globalThis.document} = {}) {
  let editor;
  editor = createBodyProfileDialog({profiles: repository, weightLinks, readLatestWeight, onChange, onLinkChange, document: doc, onClose: () => { editor.destroy(); onClose(); }});
  try { editor.open(); } catch (error) { editor.destroy(); throw error; }
  return editor;
}

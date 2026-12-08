/** Shared disclosure styling; click particles reuse the existing MIT Motion layer. */
export function analysisDisclosure(label,context){
 const summary=document.createElement('summary');summary.className='assessment-help';
 summary.innerHTML='<svg class="analysis-paw" viewBox="0 0 32 32" aria-hidden="true"><g fill="currentColor"><ellipse cx="6.8" cy="12.5" rx="3.1" ry="4.1" transform="rotate(-24 6.8 12.5)"/><ellipse cx="12.7" cy="7.7" rx="3" ry="4" transform="rotate(-8 12.7 7.7)"/><ellipse cx="20.1" cy="7.7" rx="3" ry="4" transform="rotate(8 20.1 7.7)"/><ellipse cx="26" cy="12.5" rx="3.1" ry="4.1" transform="rotate(24 26 12.5)"/><path d="M8 24c0-3 3-4 4-6 2-4 6-4 8 0 1 2 4 3 4 6 0 4-5 4-8 2-3 2-8 2-8-2Z"/></g></svg>';
 const text=document.createElement('span'),chevron=document.createElement('span');chevron.className='analysis-chevron';chevron.setAttribute('aria-hidden','true');chevron.textContent='⌄';
 const update=()=>{const open=summary.parentElement?.open;text.textContent=(open?'收起':'看看')+label;summary.setAttribute('aria-label',text.textContent+'：'+context);};
 summary.append(text,chevron);update();queueMicrotask(()=>summary.parentElement?.addEventListener('toggle',update));return summary;
}

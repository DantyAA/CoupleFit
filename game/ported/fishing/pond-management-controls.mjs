const isCount = value => Number.isSafeInteger(value) && value >= 0;
const isId = value => typeof value === 'string' && value.trim().length > 0;

/**
 * Mount element within the existing pond panel. The host supplies saved projections,
 * checks permissions and expected revisions, and returns the saved readback per action.
 * Call close when the pond panel closes and create a new instance for another pond.
 */
export function createPondManagementControls({
  pondId, onConfirmUpgrade, onCollectProduce, onContribute, onClearPond, onSaved, onPendingChange, document = globalThis.document,
} = {}) {
  if (!isId(pondId) || ![onConfirmUpgrade, onCollectProduce].every(action => typeof action === 'function')) {
    throw new TypeError('Pond identity and both management callbacks are required');
  }
  const element = document.createElement('div');
  element.className = 'fish-pond-management';
  function createAction(label) {
    const group = document.createElement('div');
    const detail = document.createElement('p');
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    group.append(detail, button);
    element.append(group);
    return {group, detail, button};
  }
  const upgrade = createAction('确认扩容');
  const collect = createAction('领取产物');
  const give=createAction('交付1份请求物品');
  const clear=createAction('清塘并收回全部成鱼');clear.button.dataset.pondManagementAction='clearPond';
  const status = document.createElement('p');
  status.setAttribute('role', 'status');
  element.append(status);

  let snapshot = null;
  let pending = null;
  let blocked = false;
  let version = 0;
  let closed = false;

  function matchesPond(view) {
    return view?.pondId === pondId && isCount(view.pondRevision) && isCount(view.facilityRevision);
  }

  function currentSection(key) {
    const section = snapshot?.[key];
    if (section?.pondId !== pondId || !isCount(section.revision) || !isCount(section.inventoryRevision)) return null;
    if (key === 'habitat' && section.pondRevision !== snapshot.pondRevision) return null;
    return section;
  }

  function nextUpgrade() {
    const habitat = currentSection('habitat');
    const quote = habitat?.nextRequest;
    return quote?.request?.pondId === pondId ? {habitat, quote} : null;
  }

  function nextProduce() {
    const production = currentSection('production');
    const item = production?.pending;
    return isId(item?.itemId) && isCount(item.quantity) && item.quantity > 0 ? production : null;
  }

  function refresh() {
    const next = nextUpgrade();
    const production = currentSection('production');
    const ready = nextProduce();
    const clearing=currentSection('clearing');clear.group.hidden=typeof onClearPond!=='function'||!clearing;clear.button.disabled=blocked||Boolean(pending)||clearing?.canClear!==true;clear.detail.textContent='清除鱼种、扩容与请求，成鱼回鱼篓，待领产物保留；已交请求材料不返还。';
    const contribution=currentSection('contribution');give.group.hidden=typeof onContribute!=='function'||!contribution?.request;give.button.disabled=blocked||Boolean(pending)||contribution?.canContribute!==true;if(contribution?.request)give.detail.textContent=`${contribution.itemName}已交 ${contribution.delivered}/${contribution.required} 份；本次交付1份。`;
    upgrade.group.hidden = !next;
    collect.group.hidden = !production;
    if (next) {
      const {habitat, quote} = next;
      const {capacity, minAdults, itemId, quantity} = quote.request;
      upgrade.detail.textContent = `扩容至 ${capacity} 格，需要 ${minAdults} 条成鱼（现有 ${quote.adults} 条）和 ${quantity} 份${habitat.itemName || itemId}（已拥有 ${quote.owned} 份）。`;
    }
    collect.detail.textContent = ready
      ? `待领取 ${ready.pending.itemName || ready.pending.itemId} × ${ready.pending.quantity}`
      : '暂无待领产物。';
    upgrade.button.disabled = blocked || Boolean(pending) || next?.quote.canConfirm !== true;
    collect.button.hidden = !ready;
    collect.button.disabled = blocked || Boolean(pending) || ready?.canCollect !== true;
    element.hidden = closed || (!next && !production && !contribution?.request && !clearing && !status.textContent);
  }

  function render(saved) {
    if (closed) return;
    version++;
    snapshot = matchesPond(saved) ? saved : null;
    status.textContent = '';
    refresh();
  }

  async function submit(key, section, command, action) {
    if (closed || blocked || pending || !section) return;
    const controller = new AbortController();
    const submittedVersion = version;
    const {pondRevision, facilityRevision} = snapshot;
    pending = controller;
    onPendingChange?.(true);
    status.textContent = '';
    refresh();

    try {
      const saved = await action({
        pondId,
        expectedPondRevision: pondRevision,
        expectedFacilityRevision: facilityRevision,
        expectedRevision: section.revision,
        expectedInventoryRevision: section.inventoryRevision,
        signal: controller.signal,
        command,
      });
      if (closed || submittedVersion !== version) return;
      if (!matchesPond(saved) || saved.pondRevision < pondRevision || saved.facilityRevision < facilityRevision
          || saved[key]?.pondId !== pondId || !isCount(saved[key].revision) || saved[key].revision <= section.revision) {
        throw new Error('无法确认操作已保存，请重新打开鱼塘核对。');
      }
      if (onSaved) onSaved(saved);
      else render(saved);
      status.textContent = key === 'habitat' ? '已扩容。' : key==='clearing'?'已清塘，成鱼已回鱼篓。':key==='contribution'?'已交付请求物品。':'已领取产物。';
    } catch (error) {
      if (!closed && submittedVersion === version) status.textContent = error?.message || '无法确认操作已保存。';
    } finally {
      pending = null;
      onPendingChange?.(false);
      if (!closed) refresh();
    }
  }

  upgrade.button.addEventListener('click', () => {
    const next = nextUpgrade();
    if (next?.quote.canConfirm === true) {
      submit('habitat', next.habitat, {type: 'confirmUpgrade', request: {...next.quote.request}}, onConfirmUpgrade);
    }
  });
  clear.button.addEventListener('click',()=>{const section=currentSection('clearing');if(section?.canClear)submit('clearing',section,{type:'clearPond'},onClearPond);});
  give.button.addEventListener('click',()=>{const section=currentSection('contribution');if(section?.canContribute)submit('contribution',section,{type:'contribute'},onContribute);});
  collect.button.addEventListener('click', () => {
    const production = nextProduce();
    if (production?.canCollect === true) submit('production', production, {type: 'collect'}, onCollectProduce);
  });

  function close() {
    closed = true;
    pending?.abort();
    snapshot = null;
    status.textContent = '';
    refresh();
  }
  function setBlocked(value) {
    blocked = value;
    if (blocked) status.textContent = '';
    if (!closed) refresh();
  }
  refresh();
  return {element, render, close, setBlocked};
}

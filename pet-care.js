/* Local companion care. Shared food/XP remain in the legacy wallet until ledger migration. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CoupleFitPetCare = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const actions = {
    pat: { label: '摸摸头', affinity: 3, mood: 5, cleanliness: 0 },
    bath: { label: '洗泡泡浴', affinity: 2, mood: 3, cleanliness: 12 },
    play: { label: '一起玩耍', affinity: 3, mood: 7, cleanliness: 0 },
    feed: { label: '享用餐点', affinity: 2, mood: 4, cleanliness: 0 },
    rest: { label: '安心休息', affinity: 2, mood: 5, cleanliness: 0 }
  };
  const clamp = (value, fallback) => Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : fallback;
  function normalize(raw, name, code) {
    const data = raw && typeof raw === 'object' ? raw : {};
    const seed = String(code || '').split('').reduce((a, c) => a + c.charCodeAt(0), 0);
    return { ...data, name: typeof data.name === 'string' && data.name.trim() ? data.name.trim().slice(0, 12) : name,
      personality: typeof data.personality === 'string' ? data.personality : ['温柔好奇', '活泼亲人', '安静细心'][seed % 3],
      preference: typeof data.preference === 'string' ? data.preference : ['午后花园', '海风与散步', '安静的故事时间'][seed % 3],
      affinity: clamp(data.affinity, 0), mood: clamp(data.mood, 65), cleanliness: clamp(data.cleanliness, 70),
      careDays: data.careDays && typeof data.careDays === 'object' && !Array.isArray(data.careDays) ? { ...data.careDays } : {},
      // Keep upstream first/last dates separate from the care-story array.
      companionMemories: data.companionMemories && typeof data.companionMemories === 'object' && !Array.isArray(data.companionMemories) ? { ...data.companionMemories } : data.memories && typeof data.memories === 'object' && !Array.isArray(data.memories) ? { ...data.memories } : {},
      memories: Array.isArray(data.memories) ? data.memories.filter(m => m && typeof m.text === 'string' && typeof m.day === 'string').slice(0, 16) : [] };
  }
  function care(raw, action, day) {
    if (!actions[action]) throw new Error('Unknown care action');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new Error('Invalid care date');
    const pet = normalize(raw, '奶糖', '');
    const done = Array.isArray(pet.careDays[day]) ? pet.careDays[day] : [];
    if (done.includes(action)) return { pet, gained: false, action: actions[action].label };
    const rule = actions[action];
    pet.affinity = clamp(pet.affinity + rule.affinity, 0);
    pet.mood = clamp(pet.mood + rule.mood, 65);
    pet.cleanliness = clamp(pet.cleanliness + rule.cleanliness, 70);
    pet.careDays[day] = [...done, action];
    pet.memories.unshift({ day, action, text: pet.name + '和你' + rule.label });
    pet.memories = pet.memories.slice(0, 16);
    return { pet, gained: true, action: rule.label };
  }
  function bond(affinity) { return affinity >= 75 ? '心有灵犀' : affinity >= 40 ? '亲密伙伴' : affinity >= 15 ? '慢慢熟悉' : '初次相伴'; }
  return { normalize, care, bond, actions };
});

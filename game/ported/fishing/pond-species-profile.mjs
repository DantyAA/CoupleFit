import {FISH} from '../../fishing-store.mjs';

export class PondSpeciesProfileError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'PondSpeciesProfileError';
    this.code = code;
  }
}

function fail(code, message) {
  throw new PondSpeciesProfileError(code, message);
}

const isId = value => typeof value === 'string' && value.length > 0 && value.trim() === value;
const isFish = value => isId(value) && Object.hasOwn(FISH, value);

function identifierSet(values, code, message) {
  if (!Array.isArray(values)) fail(code, message);
  const entries = new Set();
  for (const value of values) {
    if (!isId(value) || entries.has(value)) fail(code, message);
    entries.add(value);
  }
  return entries;
}

/** Select a profile for one verified fish species and its host-owned aquaculture tags.
 * Higher precedence wins. Ties at the winning precedence do not depend on array order.
 * productionItemIds is an allowlist for the host's existing, separately registered rules.
 */
export function selectPondSpeciesProfile({species, tags = [], profiles = []} = {}) {
  if (species !== null && !isFish(species)) fail('UNKNOWN_SPECIES', '鱼种不在当前鱼类目录中。');
  const available = identifierSet(tags, 'INVALID_TAGS', '鱼塘养殖标签无效或重复。');
  if (!Array.isArray(profiles)) fail('INVALID_PROFILE', '鱼种配置列表无效。');

  const ids = new Set();
  let chosen = null;
  let tied = false;
  for (const profile of profiles) {
    if (!isId(profile?.id) || !isFish(profile.species) || !Number.isSafeInteger(profile.precedence))
      fail('INVALID_PROFILE', '鱼种配置的编号、鱼种或优先级无效。');
    if (ids.has(profile.id)) fail('DUPLICATE_PROFILE', '鱼种配置的编号不能重复。');
    ids.add(profile.id);
    identifierSet(profile.requiredTags, 'INVALID_PROFILE', '鱼种配置所需的养殖标签无效或重复。');
    identifierSet(profile.productionItemIds, 'INVALID_PROFILE', '鱼种配置的产物编号无效或重复。');

    if (profile.species !== species || !profile.requiredTags.every(tag => available.has(tag))) continue;
    if (!chosen || profile.precedence > chosen.precedence) {
      chosen = profile;
      tied = false;
    } else if (profile.precedence === chosen.precedence) {
      tied = true;
    }
  }
  if (tied) fail('AMBIGUOUS_PROFILE', '多个符合条件的鱼种配置的优先级相同。');
  if (!chosen) return null;

  const {id, requiredTags, precedence, productionItemIds} = chosen;
  return Object.freeze({id, species, precedence,
    requiredTags:Object.freeze([...requiredTags]), productionItemIds:Object.freeze([...productionItemIds])});
}

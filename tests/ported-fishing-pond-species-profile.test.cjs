const {test} = require('node:test');
const assert = require('node:assert/strict');

let selectPondSpeciesProfile;
test.before(async () => {
  ({selectPondSpeciesProfile} = await import('../game/ported/fishing/pond-species-profile.mjs'));
});

const species = 'silverMinnow';
const fallback = {id:'ordinary',species,requiredTags:[],precedence:0,productionItemIds:[]};
const clearWater = {...fallback,id:'clear',requiredTags:['clear-water'],precedence:2};
const aerated = {...fallback,id:'aerated',requiredTags:['aerated'],precedence:2};
const spawning = {...fallback,id:'spawning',requiredTags:['clear-water','aerated'],precedence:3,productionItemIds:['pond_roe']};

test('selects the highest eligible exact species profile regardless of config order', () => {
  const tags = ['clear-water','aerated'];
  const profiles = [clearWater,aerated,spawning,fallback];
  const selected = selectPondSpeciesProfile({species,tags,profiles});
  assert.deepEqual(selected,spawning);
  assert.deepEqual(selectPondSpeciesProfile({species,tags,profiles:[...profiles].reverse()}),selected);
  assert.ok(Object.isFrozen(selected) && Object.isFrozen(selected.productionItemIds));
  assert.notEqual(selected.productionItemIds,spawning.productionItemIds);
  assert.equal(selectPondSpeciesProfile({species,tags:['clear-water'],profiles}).id,'clear');
  assert.equal(selectPondSpeciesProfile({species,profiles}).id,'ordinary');
  assert.equal(selectPondSpeciesProfile({species:'goldenCarp',tags,profiles}),null);
  assert.equal(selectPondSpeciesProfile({species:null,tags,profiles}),null);
});

test('rejects ambiguous winners, duplicate identities and invalid species or tags', () => {
  for (const profiles of [[clearWater,aerated],[aerated,clearWater]]) {
    assert.throws(() => selectPondSpeciesProfile({species,tags:['clear-water','aerated'],profiles}),
      {code:'AMBIGUOUS_PROFILE'});
  }
  assert.throws(() => selectPondSpeciesProfile({species,profiles:[fallback,{...fallback,species:'goldenCarp'}]}),
    {code:'DUPLICATE_PROFILE'});
  assert.throws(() => selectPondSpeciesProfile({species:'constructor',profiles:[fallback]}),{code:'UNKNOWN_SPECIES'});
  assert.throws(() => selectPondSpeciesProfile({species,tags:['clear-water','clear-water'],profiles:[fallback]}),
    {code:'INVALID_TAGS'});
  assert.throws(() => selectPondSpeciesProfile({species,profiles:[{...fallback,requiredTags:['']}] }),
    {code:'INVALID_PROFILE'});
});

test('a profile can allow existing registered roe rules without choosing produce itself', async () => {
  const {pondProductionRulesFor} = await import('../game/ported/fishing/pond-production-data.mjs');
  const {createPondProduction, advancePondProduction} = await import('../game/ported/fishing/pond-production.mjs');
  const pond = {id:'garden-pond',revision:1,species,adults:2};
  const state = createPondProduction({pondId:pond.id});
  const calendar = {year:1,season:'spring',day:1};
  const options = {calendar,expectedRevision:0,expectedPondRevision:1};
  function produce(catalog, tags) {
    const profile = selectPondSpeciesProfile({species:pond.species,tags,profiles:[fallback,spawning]});
    const rules = pondProductionRulesFor(catalog).filter(rule =>
      rule.species === pond.species && profile?.productionItemIds.includes(rule.itemId));
    return advancePondProduction({state,pond,catalog,rules,rollForDay:() => 0},options).pending;
  }
  const catalog = {pond_roe:{name:'鱼卵'}};
  assert.equal(produce(catalog,['clear-water']),null);
  assert.equal(produce({},['clear-water','aerated']),null);
  assert.deepEqual(produce(catalog,['clear-water','aerated']),{itemId:'pond_roe',quantity:1,producedDay:0});
});

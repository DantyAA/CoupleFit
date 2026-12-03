import {createPetGrowthClient, PetGrowthError} from './pet-growth-client.mjs';

const CAT_SPECIES = '1f431';

/**
 * The account owner supplies the current verified member and advances its
 * generation before notifying subscribers of a session or membership change.
 */
export function createAccountPetSource({client, account} = {}) {
  if (typeof account?.current !== 'function' || typeof account.subscribe !== 'function') {
    throw new TypeError('An account provider with current and subscribe is required');
  }
  const growth = createPetGrowthClient({client});

  function currentAccount() {
    const current = account.current();
    if (current === null) return null;
    const {userId, generation} = current ?? {};
    if (typeof userId !== 'string' || !Number.isSafeInteger(generation)) {
      throw new TypeError('Invalid account snapshot');
    }
    return {userId: userId.toLowerCase(), generation};
  }

  return Object.freeze({
    subscribe(listener) {
      if (typeof listener !== 'function') throw new TypeError('An invalidation listener is required');
      return account.subscribe(() => listener());
    },
    async read() {
      const before = currentAccount();
      if (!before) return {status: 'signed-out'};

      let snapshot;
      try {
        snapshot = await growth.read({expectedUserId: before.userId});
      } finally {
        const after = currentAccount();
        if (after?.userId !== before.userId || after?.generation !== before.generation) {
          throw new PetGrowthError('ACCOUNT_CHANGED', '当前账号已改变，请重新读取。');
        }
      }

      const cat = snapshot.pets.find(pet => pet.species === CAT_SPECIES);
      if (!cat) return {status: 'empty'};
      const {name, level, xp, stage, scarf, keepsake} = cat;
      return {status: 'ready', profile: {name, level, xp, stage, scarf, keepsake}};
    },
  });
}

export const PET_OUTING_PREFERENCE_KEY = 'couplefit-pet-outing-preference-v1';
export const PET_OUTING_DESTINATIONS = Object.freeze(['pond-walk', 'kitchen-walk', 'garden-walk']);

/** The preference changes display order when the room opens. It never starts a trip. */
export function createPetOutingPreference({storage = globalThis.localStorage} = {}) {
  return Object.freeze({
    read() {
      const value = storage.getItem(PET_OUTING_PREFERENCE_KEY);
      return PET_OUTING_DESTINATIONS.includes(value) ? value : '';
    },
    write(value) {
      if (value === '') {
        storage.removeItem(PET_OUTING_PREFERENCE_KEY);
        return;
      }
      if (!PET_OUTING_DESTINATIONS.includes(value)) throw new TypeError('无效的出游地点。');
      storage.setItem(PET_OUTING_PREFERENCE_KEY, value);
    },
  });
}

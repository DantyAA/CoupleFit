/**
 * Geometry for the local expanded farm. The scene uses these bounds; this
 * does not grant building rights, persist homes, or implement multiplayer.
 * Existing coordinates never move. The new areas reuse the existing ground.
 *
 * The extension uses separate, non-overlapping rectangles so an implementation
 * can stream or decorate each area independently. Coordinates are world pixels.
 */
const rect = (x, y, width, height) => Object.freeze({x, y, width, height});
export const EXISTING_FARM_BOUNDS = rect(0, 0, 2400, 1800);
export const PLANNED_FARM_BOUNDS = rect(0, 0, 3600, 2400);
export const PLANNED_FARM_SECTIONS = Object.freeze([
  Object.freeze({id: 'existing', bounds: EXISTING_FARM_BOUNDS, status: 'existing'}),
  Object.freeze({id: 'east', bounds: rect(2400, 0, 1200, 1800), status: 'local-ground'}),
  Object.freeze({id: 'south', bounds: rect(0, 1800, 3600, 600), status: 'local-ground'})
]);

/** Right/bottom edges are exclusive, matching Phaser world and grid bounds. */
export function containsWorldPoint(bounds, x, y) {
  return Boolean(bounds && Number.isFinite(x) && Number.isFinite(y) &&
    Number.isFinite(bounds.x) && Number.isFinite(bounds.y) &&
    Number.isFinite(bounds.width) && bounds.width > 0 &&
    Number.isFinite(bounds.height) && bounds.height > 0 &&
    x >= bounds.x && y >= bounds.y && x < bounds.x + bounds.width && y < bounds.y + bounds.height);
}

/** Return the planned section at a position, or null outside the plan. */
export function plannedFarmSectionAt(x, y) {
  return PLANNED_FARM_SECTIONS.find(section => containsWorldPoint(section.bounds, x, y)) ?? null;
}

/** A rectangle must fit completely inside a single section; touching the
 * boundary is allowed geometrically but does not authorize construction.
 * This geometric check alone never authorizes placement: the caller must also
 * check ownership, collision, costs, world revision and server authorization. */
export function plannedSectionContainsFootprint(sectionId, footprint) {
  const section = PLANNED_FARM_SECTIONS.find(entry => entry.id === sectionId);
  if (!section || !footprint || !Number.isFinite(footprint.x) || !Number.isFinite(footprint.y) ||
      !Number.isFinite(footprint.width) || footprint.width <= 0 ||
      !Number.isFinite(footprint.height) || footprint.height <= 0) return false;
  const b = section.bounds;
  return footprint.x >= b.x && footprint.y >= b.y &&
    footprint.x + footprint.width <= b.x + b.width && footprint.y + footprint.height <= b.y + b.height;
}

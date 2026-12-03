/**
 * Exploration map inventory and transition planning. This module does not
 * render scenes, create portals, change saves, or authorize remote actions.
 * Only meadow has a scene today; planned connections deliberately have no
 * fabricated positions, dimensions, or spawn points.
 */
import {EXPLORATION_AREAS, EXPLORATION_NODES, validateExploration} from './exploration-rules.mjs';
import {PLANNED_FARM_BOUNDS} from './world-expansion.mjs';

const freezePoint = (x, y) => Object.freeze({x, y});
export const REGION_LAYOUTS = Object.freeze({
  meadow: Object.freeze({
    scene: 'farm', status: 'playable', width: PLANNED_FARM_BOUNDS.width, height: PLANNED_FARM_BOUNDS.height,
    initialSpawn: freezePoint(620, 600),
    // Existing scene uses these locations for proximity checks, not map markers.
    nodes: Object.freeze({
      meadow_wood: freezePoint(315, 780), meadow_stones: freezePoint(1020, 920),
      meadow_fiber: freezePoint(730, 1040), meadow_berries: freezePoint(1150, 1200)
    })
  }),
  ...Object.fromEntries(Object.keys(EXPLORATION_AREAS).filter(id => id !== 'meadow')
    .map(id => [id, Object.freeze({scene: null, status: 'planned', width: null, height: null, initialSpawn: null, nodes: Object.freeze({})})]))
});

/** Existing progression prerequisites, expressed as undirected planned routes. */
export const REGION_CONNECTIONS = Object.freeze(Object.entries(EXPLORATION_AREAS)
  .filter(([, area]) => area.requires)
  .map(([id, area]) => Object.freeze({from: area.requires, to: id, status: 'planned', fromPortal: null, toPortal: null})));

/** Return an immutable descriptive snapshot; callers must not use this as save authority. */
export function describeRegion(id) {
  if (!Object.hasOwn(REGION_LAYOUTS, id)) throw new RangeError('未知探索区域');
  const layout = REGION_LAYOUTS[id];
  return Object.freeze({id, name: EXPLORATION_AREAS[id].name, ...layout,
    routes: Object.freeze(REGION_CONNECTIONS.filter(route => route.from === id || route.to === id)),
    unplacedNodes: Object.freeze(Object.entries(EXPLORATION_NODES)
      .filter(([nodeId, node]) => node.area === id && !Object.hasOwn(layout.nodes, nodeId))
      .map(([nodeId]) => nodeId))});
}

/**
 * Report whether a physical transition can be attempted. A future host must
 * additionally verify proximity, collision-safe arrival, actor state and save
 * persistence before using the exploration command. No planned route can be
 * traversed until both maps and real portal coordinates have been integrated.
 */
export function regionTransitionStatus(state, destination) {
  validateExploration(state);
  if (!Object.hasOwn(REGION_LAYOUTS, destination)) return Object.freeze({allowed: false, reason: 'unknown-area'});
  if (state.area === destination) return Object.freeze({allowed: false, reason: 'already-here'});
  const route = REGION_CONNECTIONS.find(edge =>
    (edge.from === state.area && edge.to === destination) || (edge.to === state.area && edge.from === destination));
  if (!route) return Object.freeze({allowed: false, reason: 'not-adjacent'});
  if (REGION_LAYOUTS[state.area].status !== 'playable' || REGION_LAYOUTS[destination].status !== 'playable' ||
      route.status !== 'playable' || !route.fromPortal || !route.toPortal)
    return Object.freeze({allowed: false, reason: 'scene-not-ready'});
  if (!state.unlocked[destination]) return Object.freeze({allowed: false, reason: 'area-locked'});
  return Object.freeze({allowed: true, reason: 'ready', route});
}

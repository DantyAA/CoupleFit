import {totalDays} from '../world-date.mjs';
import {advancePondProduction, createPondProduction, PondProductionError} from './pond-production.mjs';

function fail(code, message) {
  throw new PondProductionError(code, message);
}

function ordinal(calendar) {
  try {
    return totalDays(calendar);
  } catch {
    fail('INVALID_DAY', '鱼塘产物需要有效的农场日期。');
  }
}

/**
 * Call inside the farm's locked advanceDay and fold the returned records into that save.
 * Each entry contains an existing pond projection, explicit authorization, its saved
 * production state, and host-approved rules (filter a species profile before calling).
 * {initialize: true, state: null} starts an empty baseline and does not produce on that day.
 * Unauthorized ponds and states already advanced to nextCalendar do not produce a proposal.
 */
export function advancePondProductionBatch({
  entries, previousCalendar, nextCalendar, catalog, rollForDay,
} = {}) {
  if (ordinal(nextCalendar) - ordinal(previousCalendar) !== 1) {
    fail('INVALID_DAY', '鱼塘产物只能与下一游戏日一起推进。');
  }
  if (!Array.isArray(entries)) fail('INVALID_POND', '无法确认当前鱼塘清单。');
  if (!catalog || typeof catalog !== 'object' || Array.isArray(catalog)) {
    fail('INVALID_RULES', '无法确认鱼塘产物目录。');
  }
  if (typeof rollForDay !== 'function') fail('INVALID_ROLL', '需要稳定的每日鱼塘随机值。');

  const seen = new Set();
  for (const entry of entries) {
    const id = entry?.pond?.id;
    if (typeof id !== 'string' || !id.trim()) fail('INVALID_POND', '无法确认鱼塘编号。');
    if (seen.has(id)) fail('DUPLICATE_POND', '同一次日切不能重复计算同一鱼塘。');
    seen.add(id);
    if (entry.state != null && entry.state.pondId !== id) {
      fail('POND_SCOPE_MISMATCH', '产物待领记录属于另一座鱼塘。');
    }
    if (typeof entry.authorized !== 'boolean') fail('NOT_AUTHORIZED', '无法确认鱼塘日切权限。');
    if (!entry.authorized) continue;
    if (entry.initialize === true) {
      if (entry.state !== null) fail('INVALID_PRODUCTION', '已有鱼塘产物记录不能初始化。');
    } else {
      if (entry.state == null || (entry.initialize !== undefined && entry.initialize !== false)) {
        fail('INVALID_PRODUCTION', '缺少已保存的鱼塘产物记录。');
      }
      if (!Array.isArray(entry.rules)) fail('INVALID_RULES', '无法确认此鱼塘的产物规则。');
    }
  }

  const proposals = [];
  for (const {pond, authorized, state, rules, initialize} of entries) {
    if (!authorized) continue;
    const current = initialize ? createPondProduction({pondId: pond.id}) : state;
    const next = advancePondProduction({state: current, pond, catalog, rules: initialize ? [] : rules, rollForDay}, {
      calendar: nextCalendar, expectedRevision: current.revision, expectedPondRevision: pond.revision,
    });
    if (next !== current) proposals.push({pondId: pond.id, state: next});
  }
  return proposals;
}

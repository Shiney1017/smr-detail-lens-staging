// Recommendation rules for Detail Lens v2.
// Owner rules encoded here:
//  - Any shampoo / stain / pet hair job => Gold or higher, never Silver.
//  - Clay bar included in Gold and Platinum, not Silver (see catalog INCLUDED).
'use strict';

const TIER_RANK = { silver: 1, gold: 2, platinum: 3 };

// condition = { petHair: 'none'|'light'|'heavy', stains: 'none'|'some'|'heavy', odor: bool, sand: bool,
//               lastDetail: 'recent'|'months'|'year'|'never', scope: 'full'|'interior'|'exterior' }
function recommend(condition = {}) {
  const reasons = [];
  let minTier = 'silver';
  const raise = (tier, why) => { if (TIER_RANK[tier] > TIER_RANK[minTier]) minTier = tier; if (why) reasons.push(why); };

  const pet = condition.petHair && condition.petHair !== 'none';
  const stains = condition.stains && condition.stains !== 'none';
  if (pet) raise('gold', 'Pet hair needs a deep clean, so Gold or higher.');
  if (stains) raise('gold', 'Stains or spills need shampoo and extraction, so Gold or higher.');
  if (condition.sand) raise('gold', 'Sand works into carpets and needs shampoo, so Gold or higher.');
  if (condition.odor) raise('gold', 'Odors need a deep interior clean, so Gold or higher.');

  const heavyCount = [condition.petHair === 'heavy', condition.stains === 'heavy', !!condition.odor].filter(Boolean).length;
  if (heavyCount >= 2 || (condition.odor && (condition.petHair === 'heavy' || condition.stains === 'heavy'))) {
    raise('platinum', 'Heavy pet hair, stains or odors together call for Platinum.');
  }
  if (minTier === 'silver' && (condition.lastDetail === 'year' || condition.lastDetail === 'never')) {
    raise('gold', 'It has been a long time since the last detail, so Gold is the better reset.');
  }
  if (minTier === 'silver') reasons.push('Light upkeep: Silver is a good refresh.');

  const scope = ['interior', 'exterior'].includes(condition.scope) ? condition.scope : 'full';
  const prefix = { full: 'full', interior: 'int', exterior: 'ext' }[scope];
  return { tier: minTier, serviceKey: prefix + '-' + minTier, scope, reasons, shampooNeeded: minTier !== 'silver' && !!(pet || stains || condition.sand || condition.odor) };
}

// Guard used by tests and UI: a Silver recommendation must never be returned when shampoo/stain/pet hair applies.
function violatesSilverRule(condition, result) {
  const needsShampoo = (condition.petHair && condition.petHair !== 'none') || (condition.stains && condition.stains !== 'none');
  return !!needsShampoo && result.tier === 'silver';
}

module.exports = { recommend, violatesSilverRule, TIER_RANK };

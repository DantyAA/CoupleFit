import {FISH} from '../../fishing-store.mjs';

const BASELINE = Object.freeze({pull:.15,surge:.12,frequency:2*Math.PI/2.2,phase:0,retrieve:.37});

// CoupleFit's own pulse rhythms. Difficulty adjusts the effort of the same core duel.
const RHYTHMS = {
  silverMinnow: {period:1.9,surge:.075,phase:.2,retrieve:.018},
  goldenCarp: {period:2.85,surge:.131,phase:-.4,retrieve:-.006},
  moonGoby: {period:1.47,surge:.142,phase:.9,retrieve:-.011},
  reedPerch: {period:1.8,surge:.114,phase:1.7,retrieve:.004},
  blossomDace: {period:2.35,surge:.101,phase:-.95,retrieve:.012},
  starlightEel: {period:3.3,surge:.177,phase:1.45,retrieve:-.018}
};

export function fishFightProfile(fish) {
  if (fish === undefined) return BASELINE;
  if (typeof fish !== 'string' || !Object.hasOwn(FISH,fish) || !Object.hasOwn(RHYTHMS,fish)) {
    throw new TypeError('Unknown fishing species');
  }
  const difficultyOffset = FISH[fish].difficulty - 2;
  const {period,surge,phase,retrieve} = RHYTHMS[fish];
  return {
    pull:BASELINE.pull + difficultyOffset * .019,
    surge,
    frequency:2 * Math.PI / period,
    phase,
    retrieve:BASELINE.retrieve - difficultyOffset * .012 + retrieve
  };
}

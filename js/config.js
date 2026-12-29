/* Treasure Digger: names, prices, layout numbers. Change the look and labels here. */
(function (root) {
const TD = root.TD = root.TD || {};
TD.CONFIG = {
  title: 'TREASURE DIGGER',
  currency: '$', startBalance: 1000,
  bets: [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000], startBet: 1,
  bigWin: 15, megaWin: 40,             // win banners, in × bet
  speeds: [1, 1.8, 3], rushSpeed: 4.5, // turbo levels, and the speed after pressing Spin during a round

  cols: 6, rows: 3,
  gems: {                              // power → art
    1:  { art: 'gem1', name: 'Ruby Orb',     color: 0xff4a3a },
    3:  { art: 'gem2', name: 'Emerald',      color: 0x3dff6a },
    6:  { art: 'gem3', name: 'Fire Crystal', color: 0xff8a2a },
    9:  { art: 'gem4', name: 'Jade Ring',    color: 0x6affa0 },
    12: { art: 'gem5', name: 'Amber Drop',   color: 0xffc23a },
  },
  relics: {                            // id → art. v = prize in × bet, cost = power needed to wake it
    scarab:   { art: 'relic1', name: 'Scarab',          v: 0.4, cost: 2 },
    mask:     { art: 'relic2', name: 'Jade Mask',       v: 1.8, cost: 6 },
    eagle:    { art: 'relic3', name: 'Golden Eagle',    v: 6,   cost: 12 },
    cup:      { art: 'relic4', name: 'Golden Cup',      v: 22,  cost: 24, vault: true },
    cauldron: { art: 'relic5', name: 'Bronze Cauldron', v: 60,  cost: 60, vault: true },
  },
  features: {                          // scatters → bonus
    3: { id: 'trail',  name: 'Jungle Trail',  rounds: 9,  atk: 1, tre: 0, price: 60,  desc: '9 rounds, +1 gem',                      tint: 0xb6ffd0, glow: 0x7dff9a },
    4: { id: 'temple', name: 'Hidden Temple', rounds: 11, atk: 1, tre: 1, price: 70,  desc: '11 rounds, +1 gem, +1 relic',            tint: 0x9fdcff, glow: 0x7fd8ff },
    5: { id: 'tomb',   name: 'Golden Tomb',   rounds: 13, atk: 2, tre: 2, price: 100, desc: '13 rounds, +2 gems, +2 relics',          tint: 0xffa860, glow: 0xffd060 },
    6: { id: 'city',   name: 'Lost City',     rounds: 16, atk: 3, tre: 3, price: 320, desc: '16 rounds, +3 gems, +3 relics, box 1 always open', tint: 0xffa0ff, glow: 0xd08cff, autoBox: true },
  },
  scatterCache: 2, maxBox: 15, maxWin: 5000,
  odds: { 3: 280.19, 4: 933.97, 5: 4202.86, 6: 8172.22 },   // scatters → a natural bonus once in this many base spins
  baseMaxWin: 4767.4,                                       // shown in the rules, from the official rules PDF
};
if (typeof module !== 'undefined') module.exports = TD;
})(typeof window !== 'undefined' ? window : globalThis);

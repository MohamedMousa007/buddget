// Invented later prices for the "Prices updated" screen. Not researched, not sourced: the dollar 6% dearer, gold 8%
// dearer, and inflation above the plan's range. Said plainly on the About tab.
import { SNAPSHOT } from './data/snapshot.js'

const up = (x, f) => (x == null ? x : Math.round(x * f * 100) / 100)

export const LATER_PRICES = {
  ...SNAPSHOT,
  id: 'EG-2026-12-15-invented',
  asOf: '2026-12-15',
  fx: { ...SNAPSHOT.fx, USD: { ...SNAPSHOT.fx.USD, perUnit: up(SNAPSHOT.fx.USD.perUnit, 1.06), buy: up(SNAPSHOT.fx.USD.buy, 1.06), sell: up(SNAPSHOT.fx.USD.sell, 1.06), asOf: '2026-12-15', src: 'Invented for this demonstration' } },
  gold: {
    ...SNAPSHOT.gold, perGram24k: up(SNAPSHOT.gold.perGram24k, 1.08), asOf: '2026-12-15', src: 'Invented for this demonstration',
    local21k: { ...SNAPSHOT.gold.local21k, price: up(SNAPSHOT.gold.local21k.price, 1.08), asOf: '2026-12-15', src: 'Invented for this demonstration' },
  },
  inflation: { ...SNAPSHOT.inflation, latest: 0.145, asOf: '2026-12-10', src: 'Invented for this demonstration' },
}

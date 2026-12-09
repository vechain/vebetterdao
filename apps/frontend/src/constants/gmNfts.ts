/**
 * Maximum GM NFT level currently reachable in the UI.
 * Levels 9 (Neptune) and 10 (Galaxy) are temporarily soft-locked on-chain
 * pending a future supply-cap governance proposal.
 */
export const GM_SOFT_LOCK_MAX_LEVEL = 8

/**
 * Formats a GM NFT reward weight for UI display with at most 1 decimal place,
 * omitting trailing ".0" (e.g. 0 -> "0", 1 -> "1", 9.53 -> "9.5", 148.75 -> "148.8").
 * Raw multiplier values remain exact for on-chain reward calculations.
 */
export const formatGmRewardWeight = (multiplier?: number | string): string => {
  const numeric = Number(multiplier ?? 0)
  if (!Number.isFinite(numeric)) return "0"
  return Number(numeric.toFixed(1)).toString()
}

export const gmNfts = [
  {
    level: "1",
    name: "Earth",
    image: "/assets/images/nft-levels/0.webp",
    multiplier: 0,
    b3trToUpgrade: 0,
  },
  {
    level: "2",
    name: "Moon",
    image: "/assets/images/nft-levels/1.webp",
    multiplier: 1,
    b3trToUpgrade: 5_000,
  },
  {
    level: "3",
    name: "Mercury",
    image: "/assets/images/nft-levels/2.webp",
    multiplier: 3.7,
    b3trToUpgrade: 12_500,
  },
  {
    level: "4",
    name: "Venus",
    image: "/assets/images/nft-levels/3.webp",
    multiplier: 9.53,
    b3trToUpgrade: 25_000,
  },
  {
    level: "5",
    name: "Mars",
    image: "/assets/images/nft-levels/4.webp",
    multiplier: 22.13,
    b3trToUpgrade: 50_000,
  },
  {
    level: "6",
    name: "Jupiter",
    image: "/assets/images/nft-levels/5.webp",
    multiplier: 43.9,
    b3trToUpgrade: 80_000,
  },
  {
    level: "7",
    name: "Saturn",
    image: "/assets/images/nft-levels/6.webp",
    multiplier: 82.1,
    b3trToUpgrade: 130_000,
  },
  {
    level: "8",
    name: "Uranus",
    image: "/assets/images/nft-levels/7.webp",
    multiplier: 148.75,
    b3trToUpgrade: 210_000,
  },
  {
    level: "9",
    name: "Neptune",
    image: "/assets/images/nft-levels/8.webp",
    multiplier: 10,
    b3trToUpgrade: 1_000_000_000,
  },
  {
    level: "10",
    name: "Galaxy",
    image: "/assets/images/nft-levels/9.webp",
    multiplier: 25,
    b3trToUpgrade: 1_000_000_000,
  },
]

/**
 * Maps the XNode level to the GM starting level.
 * Free node-based GM upgrades have been removed by governance, so all node levels map to 1 (Earth).
 */
export const xNodeToGMstartingLevel: Record<number, number> = {
  1: 1,
  2: 1,
  3: 1,
  4: 1,
  5: 1,
  6: 1,
  7: 1,
}

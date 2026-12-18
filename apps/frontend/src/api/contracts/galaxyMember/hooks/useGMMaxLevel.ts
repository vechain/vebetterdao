import { getConfig } from "@repo/config"
import { GalaxyMember__factory } from "@vechain/vebetterdao-contracts/factories/GalaxyMember__factory"
import { useCallClause, getCallClauseQueryKey } from "@vechain/vechain-kit"

import { GM_SOFT_LOCK_MAX_LEVEL } from "@/constants/gmNfts"

const address = getConfig().galaxyMemberContractAddress
const abi = GalaxyMember__factory.abi
const method = "MAX_LEVEL" as const
export const getGMMaxLevelQueryKey = () => getCallClauseQueryKey({ abi, address, method })
/**
 * Hook to get the max reachable level of the GM NFT (capped at GM_SOFT_LOCK_MAX_LEVEL).
 * @returns The max reachable level of the GM NFT.
 */
export const useGMMaxLevel = () => {
  return useCallClause({
    abi,
    address,
    method,
    args: [],
    queryOptions: {
      select: data => Math.min(Number(data[0]), GM_SOFT_LOCK_MAX_LEVEL),
    },
  })
}

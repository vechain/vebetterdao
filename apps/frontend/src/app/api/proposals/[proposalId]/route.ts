import { getConfig } from "@repo/config"
import { B3TRGovernor__factory } from "@vechain/vebetterdao-contracts/factories/governance/B3TRGovernor__factory"
import { GrantsManager__factory } from "@vechain/vebetterdao-contracts/factories/GrantsManager__factory"
import { executeMultipleClausesCall } from "@vechain/vechain-kit/utils"
import { NextRequest, NextResponse } from "next/server"
import { formatEther } from "viem"

import { decodeEventLog } from "@/api/contracts/governance/getEvents"
import { ProposalMetadata } from "@/api/contracts/governance/types"
import { fetchClient } from "@/api/indexer/api"
import { getIpfsMetadata } from "@/api/ipfs/hooks/useIpfsMetadata"
import { ProposalState, ProposalType } from "@/hooks/proposals/grants/types"
import { blockNumberToDate } from "@/utils/date"
import { getNodeJsThorClient } from "@/utils/getNodeJsThorClient"
import { toIPFSURL } from "@/utils/ipfs"

const abi = B3TRGovernor__factory.abi

// Also served at /proposals/{id}.md and at /proposals/{id} for `Accept: text/markdown`
// (same for /grants, see rewrites in next.config.js), so the same URL can return HTML or markdown.
const headers = { "Cache-Control": "private, no-store", Vary: "Accept" }

// Token amounts (18 decimals) as plain numbers, rounded for readability
const toAmount = (wei: bigint | string | number) => Number(Number(formatEther(BigInt(wei))).toFixed(2))
const fmt = (amount: number) => amount.toLocaleString("en-US", { maximumFractionDigits: 2 })

type Props = {
  params: Promise<{ proposalId: string }>
}

export async function GET(request: NextRequest, { params }: Props) {
  const { proposalId } = await params
  if (!/^\d+$/.test(proposalId)) return NextResponse.json({ error: "Invalid proposal id" }, { status: 400 })

  try {
    const config = getConfig()
    const address = config.b3trGovernorAddress as `0x${string}`
    const thor = await getNodeJsThorClient()
    const contract = thor.contracts.load(address, abi)
    const eventTopics = contract.getEventAbi("ProposalCreated")?.encodeFilterTopicsNoNull({ proposalId })
    const [rawProposalEvent] = await thor.logs.filterRawEventLogs({
      options: { limit: 1 },
      criteriaSet: [{ address, topic0: eventTopics?.[0], topic1: eventTopics?.[1] }],
    })
    if (!rawProposalEvent) return NextResponse.json({ error: "Proposal not found" }, { status: 404 })

    const event = decodeEventLog(rawProposalEvent, abi)
    if (event.decodedData.eventName !== "ProposalCreated") {
      return NextResponse.json({ error: "Proposal not found" }, { status: 404 })
    }
    const { proposer, description, roundIdVoteStart } = event.decodedData.args

    const id = BigInt(proposalId)
    const [
      metadata,
      [governorState, snapshot, deadline, type, depositThreshold, deposited, totalVotes],
      bestBlock,
      results,
    ] = await Promise.all([
      getIpfsMetadata<ProposalMetadata & { projectName?: string }>(toIPFSURL(description)).catch(() => undefined),
      executeMultipleClausesCall({
        thor,
        calls: [
          { abi, address, functionName: "state" as const, args: [id] },
          { abi, address, functionName: "proposalSnapshot" as const, args: [id] },
          { abi, address, functionName: "proposalDeadline" as const, args: [id] },
          { abi, address, functionName: "proposalType" as const, args: [id] },
          { abi, address, functionName: "proposalDepositThreshold" as const, args: [id] },
          { abi, address, functionName: "getProposalDeposits" as const, args: [id] },
          { abi, address, functionName: "proposalTotalVotes" as const, args: [id] },
        ],
      }),
      thor.blocks.getBestBlockCompressed(),
      fetchClient.GET("/api/v1/b3tr/proposals/{proposalId}/results", { params: { path: { proposalId } } }),
    ])

    const isGrant = type === ProposalType.Grant
    // Until the voting round starts the contract only estimates the snapshot/deadline blocks,
    // and the quorum (a share of VOT3 supply at the snapshot) does not exist yet.
    const bestBlockNumber = BigInt(bestBlock?.number ?? 0)
    const votingStarted = snapshot <= bestBlockNumber
    // Real timestamp for a block that exists (block times drift from 10s when blocks are skipped);
    // a future block can only be projected from its number.
    const blockDate = async (blockNumber: bigint) => {
      const block = blockNumber <= bestBlockNumber ? await thor.blocks.getBlockCompressed(Number(blockNumber)) : null
      return block ? new Date(block.timestamp * 1000) : blockNumberToDate(blockNumber, bestBlock)
    }
    const [quorumRequired, grantState, votingStart, votingEnd] = await Promise.all([
      votingStarted
        ? executeMultipleClausesCall({
            thor,
            calls: [{ abi, address, functionName: "quorumByProposalType" as const, args: [snapshot, type] }],
          }).then(([quorum]) => quorum)
        : undefined,
      // Grants have extra states (InDevelopment, Completed) tracked by the GrantsManager
      isGrant
        ? executeMultipleClausesCall({
            thor,
            calls: [
              {
                abi: GrantsManager__factory.abi,
                address: config.grantsManagerContractAddress as `0x${string}`,
                functionName: "grantState" as const,
                args: [id],
              },
            ],
          }).then(([state]) => state)
        : undefined,
      blockDate(snapshot),
      blockDate(deadline),
    ])

    const totalPower = (results.data ?? []).reduce((acc, item) => acc + Number(item.totalPower ?? 0), 0)
    const votes = (results.data ?? []).map(item => ({
      support: item.support,
      voters: item.voters,
      // VOT3 cast vs the voting power it counts for (they differ under quadratic voting)
      vot3: toAmount(item.totalWeight ?? 0),
      power: toAmount(item.totalPower ?? 0),
      percentage: totalPower > 0 ? Number(((Number(item.totalPower ?? 0) / totalPower) * 100).toFixed(2)) : 0,
    }))

    const proposal = {
      id: proposalId,
      url: `${config.basePath}/${isGrant ? "grants" : "proposals"}/${proposalId}`,
      type: ProposalType[type],
      title: metadata?.title || metadata?.projectName || "Proposal",
      state: ProposalState[grantState ?? governorState],
      proposer,
      createdAt: new Date(rawProposalEvent.meta.blockTimestamp * 1000).toISOString(),
      votingRoundId: roundIdVoteStart.toString(),
      votingStart: votingStart.toISOString(),
      votingEnd: votingEnd.toISOString(),
      votingStartEstimated: !votingStarted,
      votingEndEstimated: deadline > bestBlockNumber,
      deposit: {
        threshold: toAmount(depositThreshold),
        deposited: toAmount(deposited),
        reached: deposited >= depositThreshold,
      },
      quorum:
        quorumRequired === undefined
          ? null
          : {
              required: toAmount(quorumRequired),
              cast: toAmount(totalVotes),
              reached: totalVotes >= quorumRequired,
            },
      votes,
      shortDescription: metadata?.shortDescription ?? "",
      markdownDescription: metadata?.markdownDescription ?? "",
    }

    if (request.nextUrl.searchParams.get("format") === "json") return NextResponse.json(proposal, { headers })

    const { deposit, quorum } = proposal
    const markdown = [
      `# ${proposal.title}`,
      "",
      `- URL: ${proposal.url}`,
      `- Type: ${proposal.type}`,
      `- State: ${proposal.state}`,
      `- Proposer: ${proposal.proposer}`,
      `- Created: ${proposal.createdAt}`,
      `- Deposit: ${fmt(deposit.deposited)} of ${fmt(deposit.threshold)} VOT3 required (${deposit.reached ? "reached" : "not reached"})`,
      `- Voting round: ${proposal.votingRoundId}`,
      `- Voting start: ${proposal.votingStart}${proposal.votingStartEstimated ? " (estimated)" : ""}`,
      `- Voting end: ${proposal.votingEnd}${proposal.votingEndEstimated ? " (estimated)" : ""}`,
      quorum
        ? `- Quorum: ${fmt(quorum.cast)} VOT3 cast of ${fmt(quorum.required)} required (${quorum.reached ? "reached" : "not reached"})`
        : "- Quorum: set when voting starts",
      ...votes.map(
        v =>
          `- Votes ${v.support}: ${v.percentage}% of voting power (${v.voters} voters, ${fmt(v.vot3)} VOT3 cast, ${fmt(v.power)} voting power)`,
      ),
      "",
      "## Summary",
      "",
      proposal.shortDescription,
      "",
      "## Description",
      "",
      proposal.markdownDescription,
      "",
    ].join("\n")

    return new NextResponse(markdown, { headers: { ...headers, "Content-Type": "text/markdown; charset=utf-8" } })
  } catch (error) {
    console.error("Error fetching proposal:", error)
    return NextResponse.json({ error: "Failed to fetch proposal" }, { status: 502 })
  }
}

import { getConfig } from "@repo/config"
import { B3TRGovernor__factory } from "@vechain/vebetterdao-contracts/factories/governance/B3TRGovernor__factory"
import { executeMultipleClausesCall } from "@vechain/vechain-kit/utils"
import { NextRequest, NextResponse } from "next/server"

import { decodeEventLog } from "@/api/contracts/governance/getEvents"
import { ProposalMetadata } from "@/api/contracts/governance/types"
import { fetchClient } from "@/api/indexer/api"
import { getIpfsMetadata } from "@/api/ipfs/hooks/useIpfsMetadata"
import { ProposalState } from "@/hooks/proposals/grants/types"
import { blockNumberToDate } from "@/utils/date"
import { getNodeJsThorClient } from "@/utils/getNodeJsThorClient"
import { toIPFSURL } from "@/utils/ipfs"

const abi = B3TRGovernor__factory.abi

// Also served at /proposals/{id}.md and at /proposals/{id} for `Accept: text/markdown`
// (see rewrites in next.config.js), so the same URL can return HTML or markdown.
const headers = { "Cache-Control": "private, no-store", Vary: "Accept" }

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
    const [metadata, [state, snapshot, deadline], bestBlock, results] = await Promise.all([
      getIpfsMetadata<ProposalMetadata>(toIPFSURL(description)).catch(() => undefined),
      executeMultipleClausesCall({
        thor,
        calls: [
          { abi, address, functionName: "state" as const, args: [id] },
          { abi, address, functionName: "proposalSnapshot" as const, args: [id] },
          { abi, address, functionName: "proposalDeadline" as const, args: [id] },
        ],
      }),
      thor.blocks.getBestBlockCompressed(),
      fetchClient.GET("/api/v1/b3tr/proposals/{proposalId}/results", { params: { path: { proposalId } } }),
    ])

    const totalPower = (results.data ?? []).reduce((acc, item) => acc + Number(item.totalPower ?? 0), 0)
    const votes = (results.data ?? []).map(item => ({
      support: item.support,
      voters: item.voters,
      percentage: totalPower > 0 ? Number(((Number(item.totalPower ?? 0) / totalPower) * 100).toFixed(2)) : 0,
    }))

    const proposal = {
      id: proposalId,
      url: `${config.basePath}/proposals/${proposalId}`,
      title: metadata?.title ?? "Proposal",
      state: ProposalState[state],
      proposer,
      createdAt: new Date(rawProposalEvent.meta.blockTimestamp * 1000).toISOString(),
      votingRoundId: roundIdVoteStart.toString(),
      // Estimated from block numbers when the voting round has not started yet
      votingStart: blockNumberToDate(snapshot, bestBlock).toISOString(),
      votingEnd: blockNumberToDate(deadline, bestBlock).toISOString(),
      votes,
      shortDescription: metadata?.shortDescription ?? "",
      markdownDescription: metadata?.markdownDescription ?? "",
    }

    if (request.nextUrl.searchParams.get("format") === "json") return NextResponse.json(proposal, { headers })

    const markdown = [
      `# ${proposal.title}`,
      "",
      `- URL: ${proposal.url}`,
      `- State: ${proposal.state}`,
      `- Proposer: ${proposal.proposer}`,
      `- Created: ${proposal.createdAt}`,
      `- Voting round: ${proposal.votingRoundId}`,
      `- Voting start: ${proposal.votingStart}`,
      `- Voting end: ${proposal.votingEnd}`,
      ...votes.map(v => `- Votes ${v.support}: ${v.percentage}% of voting power (${v.voters} voters)`),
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

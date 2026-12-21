import { Button, Card, HStack, Stack, VStack, Text, Heading, useDisclosure, Spinner } from "@chakra-ui/react"
import NextLink from "next/link"
import { useTranslation } from "react-i18next"

import { DetachGMToXNodeModal } from "@/app/apps/components/DetachGMToXNodeModal"

import { useGetUserGMs, UserGM } from "../../../../api/contracts/galaxyMember/hooks/useGetUserGMs"
import { useGetUserNodes } from "../../../../api/contracts/xNodes/useGetUserNodes"

import { GalaxyLevelsCard } from "./components/GalaxyLevelsCard"
import { GmNFTPageHeader } from "./components/GmNFTPageHeader"
import { GmNoNFTEmptyState } from "./components/GmNoNFTEmptyState"
import { GmPoolAmountCard } from "./components/GmPoolAmountCard"
import { GmUpgradesActivityList } from "./components/GmUpgradesActivityList"
import { NodeRow } from "./components/NodeRow"

const getActiveGM = (userGMs: UserGM[] | undefined): UserGM | undefined =>
  userGMs?.find(g => g.isSelected) ?? userGMs?.[0]

export const GmNFTPageContent = () => {
  const { t } = useTranslation()
  const { data: userNodesInfo, isLoading: isUserNodesLoading } = useGetUserNodes()
  const { data: userGMs, isLoading: isUserGMsLoading } = useGetUserGMs()

  const {
    open: isDetachGMToXNodeModalOpen,
    onOpen: onDetachGMToXNodeModalOpen,
    onClose: onDetachGMToXNodeModalClose,
  } = useDisclosure()

  if (isUserNodesLoading || isUserGMsLoading)
    return (
      <VStack align="center" justify="center" flex="1">
        <Spinner size={"lg"} />
      </VStack>
    )

  const gm = getActiveGM(userGMs)
  if (!gm) return <GmNoNFTEmptyState />

  const userNodes = userNodesInfo?.nodesManagedByUser ?? []
  const nodesAttachedToGMs = userNodes.filter(node => node.isGmAttached)
  const attachedNode = nodesAttachedToGMs.find(node => node.gmAttachedTokenId.toString() === gm.tokenId)
  const hasMoreNodes = userNodes.length > (attachedNode ? 1 : 0)

  return (
    <VStack align="stretch" flex="1" gap="4">
      <GmNFTPageHeader gm={gm} />
      <Stack direction={["column", "column", "column", "row"]} gap="4" align="stretch">
        <VStack flex={{ base: "none", md: 3 }} align="stretch" gap="4" minW="0">
          <GmPoolAmountCard />

          <GmUpgradesActivityList />
        </VStack>
        <VStack flex={{ base: "none", md: 1.5 }} align="stretch" gap="4" minW="0">
          {attachedNode && (
            <Card.Root variant="primary" maxH={"fit-content"}>
              <Card.Header>
                <HStack justify="space-between" align="start">
                  <VStack align="stretch" gap={1} flex={1}>
                    <HStack gap={2} justify="space-between">
                      <Heading textStyle="lg">{t("Node upgrades")}</Heading>
                    </HStack>
                    <Text textStyle="xs" color="text.subtle">
                      {t(
                        "Free node GM upgrades have been removed. You can detach an attached node at any time without affecting your paid B3TR upgrade progress.",
                      )}
                    </Text>
                  </VStack>
                </HStack>
              </Card.Header>
              <Card.Body>
                <VStack align={"stretch"} gap="3">
                  <NodeRow
                    node={attachedNode}
                    gmId={gm.tokenId}
                    currentGMLevel={gm.tokenLevel}
                    isAttachedToCurrentGM={true}
                    isAttachedToOtherGM={false}
                    hasAttachedNode={true}
                    onAttach={() => {}}
                    onDetach={onDetachGMToXNodeModalOpen}
                  />
                </VStack>
              </Card.Body>
              <Card.Footer>
                {hasMoreNodes && (
                  <Button mt={4} variant="secondary" size="sm" asChild width="full">
                    <NextLink href="/nodes">{t("View all nodes")}</NextLink>
                  </Button>
                )}
              </Card.Footer>
            </Card.Root>
          )}
          <GalaxyLevelsCard />
        </VStack>
      </Stack>
      <DetachGMToXNodeModal
        gmId={gm.tokenId}
        gmLevel={gm.tokenLevel}
        xNodeId={gm.nodeIdAttached ?? ""}
        isOpen={isDetachGMToXNodeModalOpen}
        onClose={() => {
          onDetachGMToXNodeModalClose()
        }}
      />
    </VStack>
  )
}

import { Heading, VStack, Text, HStack, Icon, Box, Button, Link } from "@chakra-ui/react"
import { Sparks } from "iconoir-react"
import { useRouter } from "next/navigation"
import { useTranslation } from "react-i18next"

import { BaseModal } from "@/components/BaseModal"

const GM_RESTRUCTURING_DOCS_URL = "https://docs.vebetterdao.org/vebetter/voter-rewards"

type Props = {
  isOpen: boolean
  onClose: () => void
}

export const GmRestructuringModal = ({ isOpen, onClose }: Props) => {
  const { t } = useTranslation()
  const router = useRouter()

  return (
    <BaseModal isOpen={isOpen} onClose={onClose} showCloseButton>
      <VStack align="stretch" gap={5}>
        <HStack gap={2}>
          <Icon as={Sparks} boxSize={6} color="text.default" />
          <Heading size="2xl" fontWeight="bold">
            {t("GM NFT Restructuring")}
          </Heading>
        </HStack>

        <Text textStyle="md" color="text.subtle">
          {t(
            "Following the passed governance proposal, Galaxy Member NFT reward weights, upgrade costs, and node rules have been restructured - making upgrading your GM NFT an exciting investment again.",
          )}
        </Text>

        <VStack gap={2} w="full">
          <HighlightRow
            label={t("Progressive Reward Weights")}
            description={t(
              "Weights now scale progressively so every next tier is 8% more efficient than the one before it.",
            )}
            variant="green"
          />
          <HighlightRow
            label={t("Lower Higher-Tier Costs")}
            description={t(
              "Upgrade costs are lowered for Jupiter (80K), Saturn (130K), and Uranus (210K B3TR). Neptune and Galaxy are temporarily paused pending a future supply-cap proposal.",
            )}
            variant="green"
          />
          <HighlightRow
            label={t("Free Node Upgrades Removed")}
            description={t(
              "Free node-based GM upgrades have been removed. All paid B3TR donations and leftover upgrade credits are preserved, and attached nodes can be detached anytime.",
            )}
            variant="green"
          />
        </VStack>

        <Text textStyle="xs" color="text.subtle">
          {t("See the complete tier breakdown and updated parameters in the")}{" "}
          <Link
            href={GM_RESTRUCTURING_DOCS_URL}
            target="_blank"
            rel="noopener noreferrer"
            color={{ base: "blue.600", _dark: "blue.400" }}
            textDecoration="underline"
            textUnderlineOffset="3px">
            {t("VeBetter Documentation")}
          </Link>
        </Text>

        <Button
          variant="primary"
          size={{ base: "sm", md: "md" }}
          onClick={() => {
            onClose()
            router.push("/galaxy-member")
          }}>
          {t("Buy Galaxy Member NFT")}
        </Button>
      </VStack>
    </BaseModal>
  )
}

const HighlightRow = ({
  label,
  description,
  variant,
}: {
  label: string
  description?: string
  variant: "green" | "blue" | "orange"
}) => (
  <Box bg={`${variant}.subtle`} borderRadius="lg" p={3} w="full">
    <HStack justify="space-between" align="start">
      <VStack align="start" gap={0}>
        <Text textStyle="sm" fontWeight="bold" color={`${variant}.fg`}>
          {label}
        </Text>
        {description && (
          <Text textStyle="xs" color={`${variant}.fg`} opacity={0.8}>
            {description}
          </Text>
        )}
      </VStack>
    </HStack>
  </Box>
)

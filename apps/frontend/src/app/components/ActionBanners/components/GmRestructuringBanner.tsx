import { Button } from "@chakra-ui/react"
import { useState } from "react"
import { useTranslation } from "react-i18next"

import { BannerStorageKey, GenericBanner } from "@/app/components/Banners/GenericBanner"

import { GmRestructuringModal } from "../modals/GmRestructuringModal"

export const GmRestructuringBanner = () => {
  const { t } = useTranslation()
  const [isModalOpen, setIsModalOpen] = useState(false)

  return (
    <>
      <GenericBanner
        title={t("GM NFTs Just Got a Major Upgrade!")}
        illustration="/assets/3d-illustrations/rocket.webp"
        description={t(
          "New progressive reward weights, lower Jupiter–Uranus upgrade costs, and investment parity across all tiers.",
        )}
        storageKey={BannerStorageKey.SHOW_GM_RESTRUCTURING}
        cta={
          <Button size={{ base: "sm", md: "md" }} variant="primary" onClick={() => setIsModalOpen(true)}>
            {t("Learn more")}
          </Button>
        }
      />
      <GmRestructuringModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} />
    </>
  )
}

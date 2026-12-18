import { Button, HStack, Heading, IconButton, Image, Input, Text, VStack } from "@chakra-ui/react"
import { UilDraggabledots, UilTrash, UilUpload } from "@iconscout/react-unicons"
import { Reorder, useDragControls } from "framer-motion"
import { ChangeEvent, useCallback, useRef, useState } from "react"
import { Controller, UseFormReturn } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { toaster } from "@/components/ui/toaster"
import { blobToBase64 } from "@/utils/BlobUtils"
import { imageListCompression } from "@/utils/imageListCompression"
import { convertUriToUrl } from "@/utils/uri"

import { IMAGE_REQUIREMENTS, SCREENSHOT_UPLOAD_GUIDELINES } from "../../../../../../../constants/XAppsMedia"
import { validateImage } from "../../../../../../../utils/ImageValidation"
import { EditAppForm } from "../EditAppPageContent"

type Props = {
  form: UseFormReturn<EditAppForm, any, EditAppForm>
}
export const EditScreenshots = ({ form }: Props) => {
  const { t } = useTranslation()
  const inputFile = useRef<HTMLInputElement>(null)
  const screenshots = form.watch("screenshots")
  const [loadingScreenshot, setLoadingScreenshot] = useState(false)
  const [invalidFormat, setInvalidFormat] = useState(false)
  const [invalidMessage, setInvalidMessage] = useState("Invalid image format")
  const accept = IMAGE_REQUIREMENTS.screenshot.mimeType
  const handleUpload = useCallback(() => {
    inputFile.current?.click()
  }, [])
  const handleImageUpload = useCallback(
    async (e: ChangeEvent<HTMLInputElement>) => {
      try {
        setLoadingScreenshot(true)
        const files = Array.from(e.target.files || [])
        // Validate each file
        for (const file of files) {
          const validation = await validateImage(file, "screenshot")
          setInvalidFormat(!validation.isValid)
          if (!validation.isValid) {
            setInvalidMessage(validation.error ?? "Invalid image format")
            setLoadingScreenshot(false)
            return
          }
        }
        const compressedFiles = await imageListCompression(files)
        const base64Files = await Promise.all(compressedFiles.map(blobToBase64))
        form.setValue("screenshots", [...screenshots, ...base64Files])
        setInvalidFormat(false)
      } catch (error) {
        toaster.error({
          title: "Error",
          description: "An error occurred while uploading the images",
          duration: 5000,
          closable: true,
        })
        console.error(error)
        setInvalidFormat(true)
        setInvalidMessage("Error uploading images")
      } finally {
        setLoadingScreenshot(false)
      }
    },
    [form, screenshots],
  )

  const reorderScreenshots = useCallback(
    (screenshots: string[]) => {
      form.setValue("screenshots", screenshots)
    },
    [form],
  )

  return (
    <VStack align="stretch" gap={6}>
      <HStack justify={"space-between"} flexWrap={"wrap"}>
        <VStack align="flex-start" gap={1}>
          <Heading size="2xl">{t("Edit screenshots")}</Heading>
          <Text textStyle="sm" color={invalidFormat ? "red" : "gray"}>
            {invalidFormat ? invalidMessage : t(SCREENSHOT_UPLOAD_GUIDELINES)}
          </Text>
        </VStack>
        <Button variant="primary" onClick={handleUpload} loading={loadingScreenshot}>
          <UilUpload size="16px" />
          {t("Upload")}
        </Button>
        <Controller
          name="screenshots"
          render={() => (
            <Input type="file" ref={inputFile} display="none" multiple accept={accept} onChange={handleImageUpload} />
          )}
          control={form.control}
        />
      </HStack>
      {screenshots.length === 0 && <Text color="text.subtle">{t("No screenshot added yet")}</Text>}
      <Reorder.Group
        axis="x"
        values={screenshots}
        onReorder={reorderScreenshots}
        layoutScroll
        as="div"
        style={{
          gap: "8px",
          alignItems: "center",
          overflowX: "auto",
          whiteSpace: "nowrap",
        }}>
        {screenshots.map((screenshot, index) => (
          <DraggableScreenshot
            key={screenshot}
            screenshot={screenshot}
            index={index}
            screenshots={screenshots}
            form={form}
          />
        ))}
      </Reorder.Group>
    </VStack>
  )
}
const DraggableScreenshot = ({
  screenshot,
  index,
  screenshots,
  form,
}: {
  screenshot: string
  index: number
  screenshots: string[]
  form: UseFormReturn<EditAppForm, any, EditAppForm>
}) => {
  const dragControls = useDragControls()

  return (
    <Reorder.Item
      value={screenshot}
      as="div"
      style={{
        display: "inline-block",
        width: "auto",
        height: "400px",
        margin: "0 8px",
        position: "relative",
        maxWidth: "80vw",
      }}
      dragListener={false}
      dragControls={dragControls}>
      <HStack
        bg="rgba(0, 0, 0, 0.2)"
        width="100%"
        height="50px"
        position="absolute"
        top={0}
        justifyContent="space-between"
        padding="8px"
        style={{ touchAction: "none" }}>
        <IconButton
          rounded="full"
          color="white"
          bgColor="transparent"
          _hover={{ bgColor: "gray.600" }}
          aria-label="Drag screenshot"
          onPointerDown={event => dragControls.start(event)}>
          <UilDraggabledots size="24px" />
        </IconButton>
        <IconButton
          rounded="full"
          color="#D23F63"
          bgColor="#FCEEF1"
          _hover={{ bgColor: "#FCEEF1DD" }}
          aria-label="Delete screenshot"
          onClick={() => {
            form.setValue(
              "screenshots",
              screenshots.filter((_, i) => i !== index),
            )
          }}>
          <UilTrash size="24px" />
        </IconButton>
      </HStack>
      <Image
        src={convertUriToUrl(screenshot)}
        alt={`Screenshot ${index + 1}`}
        h="full"
        objectFit="contain"
        draggable="false"
      />
    </Reorder.Item>
  )
}

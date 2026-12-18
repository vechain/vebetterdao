"use client"
import JSZip from "jszip"
import { useCallback, useState } from "react"

import { IMAGE_REQUIREMENTS } from "@/constants/XAppsMedia"
import { base64ToBlob } from "@/utils/BlobUtils"
import { uploadBlobToIPFS } from "@/utils/ipfs"

import { XAppMetadata } from "../../api/contracts/xApps/getXAppMetadata"

export type UseUploadAppMetadataReturnValue = {
  metadataUploading: boolean
  metadataUploadError: Error | undefined
  onMetadataUpload: (metadata: XAppMetadata, transformImages?: boolean) => Promise<string | undefined>
}

const processImage = (base64Data: string, imageType: keyof typeof IMAGE_REQUIREMENTS, fileName: string) => {
  const config = IMAGE_REQUIREMENTS[imageType]
  const blob = base64ToBlob(base64Data.split(",")[1] ?? "", config.mimeType)
  return {
    blob,
    path: `${fileName}.${config.extension}`,
  }
}

/**
 * Collects the newly uploaded images (base64 data URLs) that must be zipped and uploaded to IPFS.
 * Images already hosted (ipfs://, https://) are kept as-is, so an image that fails to load in the
 * edit form is never re-uploaded as empty and lost.
 * @returns files to put in the 'media' folder of the zip, and a function building the final metadata from the zip CID
 */
export const prepareAppMedia = (metadata: XAppMetadata) => {
  const files: { path: string; blob: Blob }[] = []
  const addImage = (value: string, imageType: keyof typeof IMAGE_REQUIREMENTS, fileName: string) => {
    if (!value?.startsWith("data:")) return () => value
    const { blob, path } = processImage(value, imageType, fileName)
    files.push({ path, blob })
    return (imagesCid: string) => `ipfs://${imagesCid}/media/${path}`
  }

  const logo = addImage(metadata.logo, "logo", "logo")
  const banner = addImage(metadata.banner, "banner", "banner")
  const veWorldBanner = addImage(metadata.ve_world.banner, "ve_world_banner", "ve_world_banner")
  const veWorldFeaturedImage = addImage(
    metadata.ve_world.featured_image,
    "ve_world_featured_image",
    "ve_world_featured_image",
  )
  const screenshots = metadata.screenshots
    .filter(Boolean)
    .map((screenshot, i) => addImage(screenshot, "screenshot", `screenshot${i + 1}`))

  const withMediaCid = (imagesCid: string): XAppMetadata => ({
    ...metadata,
    logo: logo(imagesCid),
    banner: banner(imagesCid),
    screenshots: screenshots.map(screenshot => screenshot(imagesCid)),
    ve_world: {
      banner: veWorldBanner(imagesCid),
      featured_image: veWorldFeaturedImage(imagesCid),
    },
  })

  return { files, withMediaCid }
}

/**
 * Uploads app metadata to IPFS
 * @returns metadataUploading, metadataUploadError, onMetadataUpload
 */
export const useUploadAppMetadata = (): UseUploadAppMetadataReturnValue => {
  const [metadataUploading, setMetadataUploading] = useState(false)
  const [metadataUploadError, setMetadataUploadError] = useState<Error>()
  const onMetadataUpload = useCallback(async (metadata: XAppMetadata, transformImages = true) => {
    try {
      setMetadataUploading(true)
      if (transformImages) {
        const { files, withMediaCid } = prepareAppMedia(metadata)
        let imagesCid = ""
        if (files.length > 0) {
          const zip = new JSZip()
          // Create a 'media' folder inside the zip
          const mediaFolder = zip.folder("media") as JSZip
          // Add the new images (converted from base64 to Blob) to the 'media' folder
          files.forEach(({ path, blob }) => mediaFolder.file(path, blob))

          // Generate zip Blob
          const zipBlob = await zip.generateAsync({ type: "blob" })

          // Upload zip to IPFS
          imagesCid = await uploadBlobToIPFS(zipBlob, "media.zip")
        }

        // Prepare metadata object with updated URLs pointing inside the 'media' folder
        const updatedMetadata = withMediaCid(imagesCid)

        // Generate metadata Blob
        const metadataBlob = new Blob([JSON.stringify(updatedMetadata)], { type: "application/json" })
        return await uploadBlobToIPFS(metadataBlob, "metadata.json")
      } else {
        const metadataBlob = new Blob([JSON.stringify(metadata)], { type: "application/json" })
        const metadataUri = await uploadBlobToIPFS(metadataBlob, "metadata.json")
        return metadataUri
      }
    } catch (error) {
      console.error("Error uploading metadata", error)
      setMetadataUploadError(error as Error)
      return undefined
    } finally {
      setMetadataUploading(false)
    }
  }, [])

  return { onMetadataUpload, metadataUploading, metadataUploadError }
}

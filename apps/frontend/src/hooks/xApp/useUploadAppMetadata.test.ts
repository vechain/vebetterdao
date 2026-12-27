import { describe, expect, it, vi } from "vitest"

vi.mock("@/utils/ipfs", () => ({ uploadBlobToIPFS: vi.fn() }))

import { XAppMetadata } from "../../api/contracts/xApps/getXAppMetadata"

import { prepareAppMedia } from "./useUploadAppMetadata"

const PNG_DATA_URL =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="

const metadata = (overrides: Partial<XAppMetadata>): XAppMetadata => ({
  name: "App",
  description: "An app description",
  external_url: "https://app.example",
  logo: "",
  banner: "",
  screenshots: [],
  social_urls: [],
  app_urls: [],
  tweets: [],
  ve_world: { banner: "", featured_image: "" },
  categories: [],
  ...overrides,
})

describe("prepareAppMedia", () => {
  it("keeps already hosted images and only uploads new ones", () => {
    const { files, withMediaCid } = prepareAppMedia(
      metadata({
        logo: "ipfs://bafyold/media/logo.png",
        banner: PNG_DATA_URL,
        screenshots: ["ipfs://bafyold/media/screenshot1.png", PNG_DATA_URL],
        ve_world: { banner: "https://cdn.example/banner.png", featured_image: PNG_DATA_URL },
      }),
    )

    expect(files.map(f => f.path)).toEqual(["banner.png", "ve_world_featured_image.png", "screenshot2.png"])
    expect(withMediaCid("bafynew")).toMatchObject({
      logo: "ipfs://bafyold/media/logo.png",
      banner: "ipfs://bafynew/media/banner.png",
      screenshots: ["ipfs://bafyold/media/screenshot1.png", "ipfs://bafynew/media/screenshot2.png"],
      ve_world: {
        banner: "https://cdn.example/banner.png",
        featured_image: "ipfs://bafynew/media/ve_world_featured_image.png",
      },
    })
  })

  it("uploads nothing when no image changed", () => {
    const original = metadata({
      logo: "ipfs://bafyold/media/logo.png",
      banner: "ipfs://bafyold/media/banner.png",
      screenshots: ["ipfs://bafyold/media/screenshot1.png"],
    })
    const { files, withMediaCid } = prepareAppMedia(original)

    expect(files).toEqual([])
    expect(withMediaCid("")).toEqual(original)
  })

  it("drops empty screenshots and keeps empty images empty", () => {
    const { files, withMediaCid } = prepareAppMedia(metadata({ screenshots: ["", PNG_DATA_URL] }))

    expect(files.map(f => f.path)).toEqual(["screenshot1.png"])
    expect(withMediaCid("bafynew")).toMatchObject({
      logo: "",
      banner: "",
      screenshots: ["ipfs://bafynew/media/screenshot1.png"],
    })
  })
})

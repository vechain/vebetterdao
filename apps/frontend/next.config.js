/** @type {import('next').NextConfig} */

const { join } = require("node:path")

// Global self polyfill for environments where it's not defined
if (typeof self === "undefined") {
  global.self = global
}

const nextConfig = {
  output: "standalone",
  outputFileTracingRoot: join(__dirname, "../.."),
  experimental: {
    optimizePackageImports: [
      "@vechain/vebetterdao-contracts",
      "@vechain/dapp-kit-react",
      "@vechain/vechain-kit",
      // "@chakra-ui/react", // Adding this breaks the vechain-kit building process
      "react-icons",
      "react-icons/bs",
      "react-icons/fa",
      "react-icons/fa6",
      "react-icons/md",
      "react-icons/io",
      "react-icons/io5",
      "iconoir-react",
      "react-hook-form",
    ],
  },
  turbopack: {
    root: join(__dirname, "../.."),
    resolveAlias: {
      "@stripe/stripe-js": "./privy-stubs/stripe-js.js",
    },
    rules: {
      "*.svg": {
        loaders: ["@svgr/webpack"],
        as: "*.js",
      },
    },
  },
  compress: true,
  transpilePackages: ["express", "ts-node", "@vechain/vebetterdao-contracts"],
  // Disable type checking and linting during build to save memory
  // These checks are run in separate CI jobs
  typescript: {
    ignoreBuildErrors: true,
  },
  webpack(config) {
    config.module.rules.push({
      test: /\.svg$/,
      use: [
        {
          loader: "@svgr/webpack",
          options: {
            typescript: true,
            ext: "tsx",
          },
        },
      ],
    })
    return config
  },
  rewrites: () => [
    { source: "/allocations", destination: "/allocations/vote" },
    // Machine-readable proposal: explicit .md suffix, or the page URL with `Accept: text/markdown`
    { source: "/:kind(proposals|grants)/:proposalId(\\d+).md", destination: "/api/proposals/:proposalId" },
    {
      source: "/:kind(proposals|grants)/:proposalId(\\d+)",
      has: [{ type: "header", key: "accept", value: "(.*)text/markdown(.*)" }],
      destination: "/api/proposals/:proposalId",
    },
  ],
}

const withBundleAnalyzer = require("@next/bundle-analyzer")({
  enabled: process.env.ANALYZE === "true",
})

module.exports = withBundleAnalyzer(nextConfig)

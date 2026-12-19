// FILE: next.config.mjs
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const projectRoot = path.dirname(fileURLToPath(import.meta.url))

// ─── Demo mode (NEXT_PUBLIC_DEMO_MODE=true) ─────────────────────────
// Policy, RFI, and Invoice are production-integrated and always use real backend.
// Voucher, Payment, OutgoingPayment, Shipment remain demo-capable pending integration.
const DEMO_MODE = process.env.NEXT_PUBLIC_DEMO_MODE === 'true'
const DEMO_API_MODULES = [
  'voucher',
  'payment',
  'outgoingPayment',
  'shipment',
]

/** @type {import('next').NextConfig} */
const nextConfig = {
  // App Router is default in Next.js 14
  experimental: {
    typedRoutes: false,
  },
  // Always inline an explicit 'true' / 'false' so the bundler can fold demo-only
  // branches away at build time (an unset variable would not be inlined).
  env: {
    NEXT_PUBLIC_DEMO_MODE: DEMO_MODE ? 'true' : 'false',
  },
  webpack: (config, { webpack }) => {
    if (DEMO_MODE) {
      const demoImport = new RegExp(`^@/lib/api/(${DEMO_API_MODULES.join('|')})$`)
      config.plugins.push(
        new webpack.NormalModuleReplacementPlugin(demoImport, (resource) => {
          const name = resource.request.replace('@/lib/api/', '')
          resource.request = path.join(projectRoot, 'lib', 'demo', 'api', `${name}.ts`)
        })
      )
    }
    return config
  },
  // Output standalone for Docker/server deployment
  // output: 'standalone',
}

export default nextConfig
// FILE: app/dashboard/vessels/page.tsx
import type { Metadata } from 'next'
import { VesselListClient } from '@/components/vessels/VesselListClient'

export const metadata: Metadata = { title: 'Vessel Master | PPMI Flow' }

export default function VesselsPage() {
  return (
    <div className="page-container [contain:inline-size]">
      <VesselListClient />
    </div>
  )
}

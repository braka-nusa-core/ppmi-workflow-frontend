// FILE: app/dashboard/vessels/[id]/page.tsx
import type { Metadata } from 'next'
import { VesselDetailClient } from '@/components/vessels/VesselDetailClient'

export const metadata: Metadata = { title: 'Vessel Detail | PPMI Flow' }

export default function VesselDetailPage({ params }: { params: { id: string } }) {
  return (
    <div className="page-container">
      <VesselDetailClient id={params.id} />
    </div>
  )
}

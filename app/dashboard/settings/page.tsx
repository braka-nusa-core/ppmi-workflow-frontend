import type { Metadata } from 'next'
import { SettingsClient } from '@/components/settings/SettingsClient'

export const metadata: Metadata = { title: 'Settings | PPMI Flow' }

export default function SettingsPage() {
  return <SettingsClient />
}

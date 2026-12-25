'use client'

import { Printer } from 'lucide-react'
import { Button } from '@/components/ui/Button'

/** Opens the browser print dialog; the print stylesheet (app/globals.css) prints only the `.print-sheet` paper. */
export function PrintButton({ label = 'Print' }: { label?: string }) {
  return (
    <Button type="button" variant="secondary" size="sm" icon={<Printer size={13} />} onClick={() => window.print()}>
      {label}
    </Button>
  )
}

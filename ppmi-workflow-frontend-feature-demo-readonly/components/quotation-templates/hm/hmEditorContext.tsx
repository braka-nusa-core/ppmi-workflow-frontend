// FILE: components/quotation-templates/hm/hmEditorContext.tsx
// The TemplateWorkspace renders <Editor template form />; the H&M editor additionally needs the client chosen in the
// context panel (to offer that client's vessels). The page provides it here.
'use client'
import { createContext, useContext } from 'react'

export interface HmClientPick { seq: number; name: string; contactPerson: string | null }
export interface HmEditorEnv { clientId: string; /** the latest client the user picked (To / Attn auto-fill) */ pick: HmClientPick | null }
export const HmEditorContext = createContext<HmEditorEnv>({ clientId: '', pick: null })
export const useHmEditorEnv = () => useContext(HmEditorContext)

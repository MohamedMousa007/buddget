// The eight demonstration people at their three stages (s0 as written, s1 after the told card, s2 after the recorded
// answers), as the frozen intake produced them: read from golden.json, so S1 needs no intake code.
import type { Loose, Profile } from '../types'
import { loadGolden } from './golden'

const golden = loadGolden()

export interface Persona { id: string; name: string }
export const PERSONAS: Persona[] = golden.personas

const profileOf = (id: string, stage: string): Profile => {
  const c = golden.cases.find((x) => x.id === `persona:${id}:${stage}:blank`)
  if (!c) throw new Error(`no golden profile for ${id} ${stage}`)
  return structuredClone(c.profile)
}

export const stages = (persona: Persona): { s0: Profile; s1: Profile; s2: Profile } => ({ s0: profileOf(persona.id, 's0'), s1: profileOf(persona.id, 's1'), s2: profileOf(persona.id, 's2') })

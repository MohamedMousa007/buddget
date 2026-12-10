import { describe, expect, it } from 'vitest'
import { OWNER_ONLY, isPermission } from './permissions'
import { SYSTEM_ROLE_DEFAULTS } from './systemRoles'

describe('SYSTEM_ROLE_DEFAULTS', () => {
  it('names only real, grantable permissions, each once', () => {
    for (const [key, perms] of Object.entries(SYSTEM_ROLE_DEFAULTS)) {
      expect(perms.every(isPermission), key).toBe(true)
      expect(perms.some((p) => OWNER_ONLY.includes(p)), key).toBe(false)
      expect(new Set(perms).size, key).toBe(perms.length)
    }
  })

  it('seeds roles.manage and notify.routing into no system role (Q5: the owner hands them out)', () => {
    for (const perms of Object.values(SYSTEM_ROLE_DEFAULTS)) {
      expect(perms).not.toContain('roles.manage')
      expect(perms).not.toContain('notify.routing')
    }
  })

  it('has no entry for the owner', () => {
    expect(SYSTEM_ROLE_DEFAULTS.owner).toBeUndefined()
  })
})

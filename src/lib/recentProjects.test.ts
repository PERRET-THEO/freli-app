import { afterEach, describe, expect, it, vi } from 'vitest'
import { getRecentProjects, pushRecentProject, removeRecentProject } from '../lib/recentProjects'

describe('recentProjects', () => {
  afterEach(() => {
    localStorage.clear()
  })

  it('stores newest project first and caps at five', () => {
    for (let i = 1; i <= 6; i += 1) {
      pushRecentProject(`id-${i}`, `Client ${i}`)
    }
    const recents = getRecentProjects()
    expect(recents).toHaveLength(5)
    expect(recents[0]).toMatchObject({ id: 'id-6', name: 'Client 6' })
    expect(recents.map((item) => item.id)).not.toContain('id-1')
  })

  it('dedupes by moving an existing project to the front', () => {
    pushRecentProject('a', 'Alpha')
    pushRecentProject('b', 'Beta')
    pushRecentProject('a', 'Alpha updated')
    const recents = getRecentProjects()
    expect(recents[0]).toMatchObject({ id: 'a', name: 'Alpha updated' })
    expect(recents.filter((item) => item.id === 'a')).toHaveLength(1)
  })

  it('retire un projet supprimé de la liste et prévient la barre latérale', () => {
    pushRecentProject('a', 'Alpha')
    pushRecentProject('b', 'Beta')
    const listener = vi.fn()
    window.addEventListener('freli:recents-updated', listener)

    removeRecentProject('a')

    window.removeEventListener('freli:recents-updated', listener)
    expect(getRecentProjects().map((item) => item.id)).toEqual(['b'])
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it('ne fait rien pour un projet absent de la liste', () => {
    pushRecentProject('a', 'Alpha')
    const listener = vi.fn()
    window.addEventListener('freli:recents-updated', listener)

    removeRecentProject('inconnu')

    window.removeEventListener('freli:recents-updated', listener)
    expect(getRecentProjects().map((item) => item.id)).toEqual(['a'])
    expect(listener).not.toHaveBeenCalled()
  })
})

import { describe, expect, it } from 'vitest'
import { deleteProject, type ProjectDeleteClient } from './deleteProject'

type FakeResult = { data: { id: string }[] | null; error: { message: string; code?: string } | null }

const FK_ERROR = {
  message: 'update or delete on table "projects" violates foreign key constraint on table "checklist_items"',
  code: '23503',
}

/**
 * Faux client Supabase : chaque table renvoie, dans l'ordre, les résultats fournis
 * (le dernier est réutilisé), et chaque suppression est enregistrée avec son filtre.
 */
function fakeClient(results: Record<string, FakeResult[]>) {
  const calls: { table: string; column: string; value: string }[] = []
  const client: ProjectDeleteClient = {
    from(table: string) {
      return {
        delete: () => ({
          eq: (column: string, value: string) => ({
            select: async () => {
              calls.push({ table, column, value })
              const queue = results[table] ?? [{ data: [], error: null }]
              return queue.length > 1 ? queue.shift()! : queue[0]
            },
          }),
        }),
      }
    },
  }
  return { client, calls }
}

describe('deleteProject', () => {
  it('réussit quand la base confirme la suppression du projet', async () => {
    const { client } = fakeClient({ projects: [{ data: [{ id: 'p1' }], error: null }] })

    await expect(deleteProject(client, 'p1')).resolves.toEqual({ ok: true })
  })

  it('ne touche qu’à la table projects quand la base supprime la checklist en cascade', async () => {
    const { client, calls } = fakeClient({ projects: [{ data: [{ id: 'p1' }], error: null }] })

    await deleteProject(client, 'p1')

    expect(calls.map((c) => c.table)).toEqual(['projects'])
  })

  it('sans cascade : supprime la checklist du projet puis réessaie (projet avec étapes)', async () => {
    const { client, calls } = fakeClient({
      projects: [
        { data: null, error: FK_ERROR },
        { data: [{ id: 'p1' }], error: null },
      ],
      checklist_items: [{ data: [{ id: 'i1' }, { id: 'i2' }], error: null }],
    })

    const result = await deleteProject(client, 'p1')

    expect(result).toEqual({ ok: true })
    expect(calls).toEqual([
      { table: 'projects', column: 'id', value: 'p1' },
      { table: 'checklist_items', column: 'project_id', value: 'p1' },
      { table: 'projects', column: 'id', value: 'p1' },
    ])
  })

  it('sans cascade : échoue sans réessayer si la checklist ne peut pas être supprimée', async () => {
    const { client, calls } = fakeClient({
      projects: [{ data: null, error: FK_ERROR }],
      checklist_items: [{ data: null, error: { message: 'permission denied', code: '42501' } }],
    })

    const result = await deleteProject(client, 'p1')

    expect(result.ok).toBe(false)
    expect(calls.map((c) => c.table)).toEqual(['projects', 'checklist_items'])
  })

  it('ne supprime pas la checklist pour une erreur qui n’est pas une contrainte de clé étrangère', async () => {
    const { client, calls } = fakeClient({
      projects: [{ data: null, error: { message: 'network error' } }],
    })

    const result = await deleteProject(client, 'p1')

    expect(result.ok).toBe(false)
    expect(calls.map((c) => c.table)).toEqual(['projects'])
  })

  it('échoue quand la seconde tentative échoue encore', async () => {
    const { client } = fakeClient({
      projects: [{ data: null, error: FK_ERROR }],
      checklist_items: [{ data: [{ id: 'i1' }], error: null }],
    })

    const result = await deleteProject(client, 'p1')

    expect(result.ok).toBe(false)
  })

  it("échoue quand aucune ligne n'a été supprimée (droits insuffisants ou projet introuvable)", async () => {
    const { client } = fakeClient({ projects: [{ data: [], error: null }] })

    const result = await deleteProject(client, 'p1')

    expect(result.ok).toBe(false)
  })

  it("donne un message lisible en cas d'échec, sans le détail technique", async () => {
    const { client } = fakeClient({
      projects: [{ data: null, error: FK_ERROR }],
      checklist_items: [{ data: null, error: FK_ERROR }],
    })

    const result = await deleteProject(client, 'p1')

    expect(result).toEqual({
      ok: false,
      message: expect.stringMatching(/^Impossible de supprimer ce projet/),
    })
    expect(JSON.stringify(result)).not.toContain('foreign key')
  })
})

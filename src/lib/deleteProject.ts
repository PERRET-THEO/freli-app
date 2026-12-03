/**
 * Suppression d'un projet côté pro.
 *
 * - On tente d'abord de supprimer le projet seul : si la base supprime la checklist en cascade, aucun risque
 *   de laisser un projet vidé de sa checklist quand la suppression échoue.
 * - Si la base refuse parce que des étapes de checklist pointent encore vers le projet (clé étrangère, 23503),
 *   on supprime ces étapes puis on réessaie (comportement d'avant, qui ne dépend pas de la cascade).
 * - Supabase ne renvoie pas d'erreur quand la RLS filtre la ligne : `.select('id')` permet de vérifier
 *   qu'une ligne a réellement été supprimée.
 */

type DeleteResult = {
  data: { id: string }[] | null
  error: { message: string; code?: string } | null
}

/** Sous-ensemble du client Supabase utilisé ici (permet de tester sans réseau). */
export type ProjectDeleteClient = {
  from(table: string): {
    delete(): {
      eq(
        column: string,
        value: string,
      ): {
        select(columns: string): PromiseLike<DeleteResult>
      }
    }
  }
}

export type DeleteProjectResult = { ok: true } | { ok: false; message: string }

/** Code Postgres : violation de clé étrangère. */
const FOREIGN_KEY_VIOLATION = '23503'

const FAILURE_MESSAGE =
  'Impossible de supprimer ce projet. Réessayez, ou contactez le support si le problème persiste.'

export async function deleteProject(
  client: ProjectDeleteClient,
  projectId: string,
): Promise<DeleteProjectResult> {
  const removeProject = () => client.from('projects').delete().eq('id', projectId).select('id')

  let { data, error } = await removeProject()

  if (error?.code === FOREIGN_KEY_VIOLATION) {
    const checklist = await client.from('checklist_items').delete().eq('project_id', projectId).select('id')
    if (checklist.error) return { ok: false, message: FAILURE_MESSAGE }
    ;({ data, error } = await removeProject())
  }

  if (error || !data || data.length === 0) {
    return { ok: false, message: FAILURE_MESSAGE }
  }

  return { ok: true }
}

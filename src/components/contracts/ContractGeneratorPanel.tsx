import { useEffect, useState } from 'react'
import { Button, CollapsibleCard, useConfirm } from '../ui'
import { GeneratedDocumentEditor } from './GeneratedDocumentEditor'
import { ContractGenerationSkeleton } from './ContractGenerationSkeleton'
import { ContractDocumentList } from './ContractDocumentList'
import { ContractProjectIntakeSummary } from './ContractProjectIntakeSummary'
import {
  deleteGeneratedDocument,
  fetchProjectGeneratedDocuments,
  generateContractDraft,
  type GeneratedDocumentRecord,
} from '../../lib/generatedDocuments'
import {
  fetchContractProjectContext,
  type ContractProjectContext,
} from '../../lib/contractProjectContext'
import { createDocumentSignedUrl } from '../../lib/documentSignedUrl'
import { openUrlInNewTab } from '../../lib/openUrlInNewTab'

type ContractGeneratorPanelProps = {
  projectId: string
  aiContractsEnabled: boolean
  checklistContext?: string[]
  initialDocuments?: GeneratedDocumentRecord[]
  initialProjectContext?: ContractProjectContext | null
  /** Path storage ou URL du contrat signé (checklist signature). */
  signedChecklistPath?: string | null
}

type GenerationPhase = 'idle' | 'thinking' | 'error'

async function openSignedPath(path: string): Promise<void> {
  if (path.startsWith('http')) {
    window.open(path, '_blank', 'noopener,noreferrer')
    return
  }
  await openUrlInNewTab(() => createDocumentSignedUrl(path), {
    loadingMessage: 'Ouverture du contrat signé…',
  })
}

export function ContractGeneratorPanel({
  projectId,
  aiContractsEnabled,
  checklistContext = [],
  initialDocuments,
  initialProjectContext,
  signedChecklistPath = null,
}: ContractGeneratorPanelProps) {
  const [documents, setDocuments] = useState<GeneratedDocumentRecord[]>(initialDocuments ?? [])
  const [loaded, setLoaded] = useState(Boolean(initialDocuments))
  const [brief, setBrief] = useState('')
  const [generationPhase, setGenerationPhase] = useState<GenerationPhase>('idle')
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [projectContext, setProjectContext] = useState<ContractProjectContext | null>(
    initialProjectContext ?? null,
  )
  const [activeDocumentId, setActiveDocumentId] = useState<string | null>(
    () => initialDocuments?.[0]?.id ?? null,
  )
  const [showAiDisclaimer, setShowAiDisclaimer] = useState(false)
  const [openingSigned, setOpeningSigned] = useState(false)

  const load = async (seedDocs?: GeneratedDocumentRecord[]) => {
    try {
      const docs = seedDocs ?? (await fetchProjectGeneratedDocuments(projectId))
      setDocuments(docs)
      setActiveDocumentId((cur) => {
        if (cur && docs.some((d) => d.id === cur)) return cur
        return docs[0]?.id ?? null
      })
    } catch {
      // table absente ou erreur réseau : section vide
    } finally {
      setLoaded(true)
    }
  }

  useEffect(() => {
    if (initialProjectContext) {
      setProjectContext(initialProjectContext)
    } else {
      void fetchContractProjectContext(projectId).then(setProjectContext)
    }
    void load(initialDocuments)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId, initialDocuments, initialProjectContext])

  const { confirm, confirmDialog } = useConfirm()
  if (!aiContractsEnabled && documents.length === 0 && !signedChecklistPath) return null
  if (!loaded) return null

  const handleGenerate = async () => {
    if (!brief.trim()) return
    setGenerationPhase('thinking')
    setErrorMsg(null)
    try {
      const { documentId } = await generateContractDraft(projectId, brief.trim(), checklistContext)
      setBrief('')
      await load()
      setActiveDocumentId(documentId)
      setGenerationPhase('idle')
    } catch (reason) {
      setGenerationPhase('error')
      setErrorMsg(reason instanceof Error ? reason.message : 'Génération impossible.')
    }
  }

  const handleDelete = async (documentId: string) => {
    const ok = await confirm({
      title: 'Supprimer ce brouillon ?',
      message: 'Le brouillon de contrat sera supprimé. Le contrat déjà signé, s’il existe, est conservé.',
      confirmLabel: 'Supprimer',
      tone: 'danger',
    })
    if (!ok) return
    try {
      await deleteGeneratedDocument(documentId)
      await load()
    } catch (reason) {
      setErrorMsg(reason instanceof Error ? reason.message : 'Suppression impossible.')
    }
  }

  const activeDocument = documents.find((d) => d.id === activeDocumentId) ?? null
  const activeIsDraft = activeDocument?.status === 'draft'
  const signedGenerated = documents.find((d) => Boolean(d.signed_storage_path)) ?? null
  const signedPath = signedGenerated?.signed_storage_path || signedChecklistPath || null
  const hasSignedContract = Boolean(signedPath)

  const intakeForm = (
    <div>
      {projectContext ? <ContractProjectIntakeSummary context={projectContext} /> : null}

      <textarea
        value={brief}
        onChange={(e) => setBrief(e.target.value)}
        rows={3}
        placeholder="Ex. : Prestation de conseil marketing digital, 3 mois, 2000 €/mois, paiement à 30 jours, clause de confidentialité standard."
        className="mt-3 w-full rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--white)] px-4 py-3 text-sm font-body text-[var(--ink)] outline-none transition focus:border-[var(--accent)]"
        aria-label="Brief de la prestation"
      />
      <Button
        className="mt-2"
        onClick={() => void handleGenerate()}
        disabled={generationPhase === 'thinking' || !brief.trim()}
      >
        {generationPhase === 'thinking' ? 'Génération…' : 'Générer le brouillon'}
      </Button>
      <p className="mt-2 text-xs font-body text-[var(--ink-muted)]">
        Première version éditable — jamais envoyée automatiquement au client.
      </p>
      <button
        type="button"
        onClick={() => setShowAiDisclaimer((v) => !v)}
        className="mt-1 text-xs font-body text-[var(--accent)] underline-offset-2 hover:underline"
      >
        {showAiDisclaimer ? 'Masquer' : 'En savoir plus sur l’assistance IA'}
      </button>
      {showAiDisclaimer ? (
        <p className="mt-1 text-xs font-body text-[var(--ink-muted)]">
          Contenu assisté par IA — vous restez responsable du document envoyé au client.
        </p>
      ) : null}

      {generationPhase === 'thinking' ? <ContractGenerationSkeleton /> : null}
      {generationPhase === 'error' && errorMsg ? (
        <div className="mt-3 rounded-[var(--radius-sm)] border border-[color:color-mix(in_srgb,var(--amber)_40%,transparent)] bg-[color:color-mix(in_srgb,var(--amber-soft)_30%,transparent)] p-3">
          <p className="text-sm font-body text-[var(--danger)]">{errorMsg}</p>
          <Button
            variant="secondary"
            className="mt-2"
            onClick={() => {
              setGenerationPhase('idle')
              setErrorMsg(null)
            }}
          >
            Réessayer
          </Button>
        </div>
      ) : null}
    </div>
  )

  const documentsBlock =
    documents.length > 0 ? (
      <div className={activeIsDraft ? 'mt-0' : 'mt-5'}>
        <ContractDocumentList
          documents={documents}
          activeId={activeDocumentId}
          onSelect={setActiveDocumentId}
        />
        {activeDocument ? (
          <div className="w-full min-w-0">
            <GeneratedDocumentEditor
              key={activeDocument.id}
              document={activeDocument}
              projectContext={projectContext}
              onFinalized={() => load()}
              onPdfCreated={() => load()}
              onDeleted={() => handleDelete(activeDocument.id)}
              signatureConfirmLabel="Sauvegarder la position de signature"
            />
          </div>
        ) : null}
      </div>
    ) : null

  if (hasSignedContract) {
    // Replié par défaut : la checklist propose déjà « Voir le contrat signé ».
    return (
      <CollapsibleCard
        id="project-contract"
        title="Contrat signé"
        summary="Un contrat a déjà été signé pour ce projet."
        className="w-full min-w-0"
      >
        <Button
          variant="secondary"
          className="mt-4 !py-2.5"
          disabled={openingSigned || !signedPath}
          onClick={() => {
            if (!signedPath) return
            setOpeningSigned(true)
            void openSignedPath(signedPath).finally(() => setOpeningSigned(false))
          }}
        >
          {openingSigned ? 'Ouverture…' : 'Voir le contrat signé'}
        </Button>
        {aiContractsEnabled ? (
          <details className="mt-5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] p-3">
            <summary className="cursor-pointer text-sm font-body font-medium text-[var(--ink)]">
              Créer un autre brouillon
            </summary>
            <div className="mt-3">{intakeForm}</div>
            {documentsBlock}
          </details>
        ) : documentsBlock}
        {errorMsg && generationPhase !== 'error' ? (
          <p className="mt-2 text-sm font-body text-[var(--danger)]">{errorMsg}</p>
        ) : null}
      </CollapsibleCard>
    )
  }

  const draftCount = documents.filter((doc) => doc.status === 'draft').length
  const contractSummary = !aiContractsEnabled
    ? 'Module désactivé dans les paramètres'
    : documents.length === 0
      ? 'Aucun contrat pour ce projet'
      : draftCount > 0
        ? `${draftCount} brouillon${draftCount > 1 ? 's' : ''} en cours`
        : `${documents.length} document${documents.length > 1 ? 's' : ''} généré${documents.length > 1 ? 's' : ''}`

  return (
    <>
      {confirmDialog}
      <CollapsibleCard
        id="project-contract"
        title="Générer un contrat"
        summary={contractSummary}
        className={`w-full min-w-0 ${
          activeIsDraft ? 'pb-[calc(7.5rem+var(--mobile-nav-height,3.75rem))] md:pb-0' : ''
        }`}
      >
        <p className="mt-2 text-sm font-body text-[var(--ink-muted)]">
          Décrivez la prestation : l&apos;IA rédige un brouillon à partir de votre projet, vos modèles
          et votre bibliothèque de clauses.
        </p>

        {!aiContractsEnabled ? (
          <p className="mt-3 text-xs font-body text-[var(--ink-muted)]">
            Module désactivé — activez « Génération de contrats » dans Paramètres → Intelligence
            artificielle.
          </p>
        ) : null}

        {aiContractsEnabled && activeIsDraft ? (
          <>
            <div className="mt-4">{documentsBlock}</div>
            <details className="mt-5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] p-3">
              <summary className="cursor-pointer text-sm font-body font-medium text-[var(--ink)]">
                Créer un autre brouillon
              </summary>
              <div className="mt-3">{intakeForm}</div>
            </details>
          </>
        ) : null}

        {aiContractsEnabled && !activeIsDraft ? (
          <>
            <div className="mt-4">{intakeForm}</div>
            {documentsBlock}
          </>
        ) : null}

        {errorMsg && generationPhase !== 'error' ? (
          <p className="mt-2 text-sm font-body text-[var(--danger)]">{errorMsg}</p>
        ) : null}
      </CollapsibleCard>
    </>
  )
}

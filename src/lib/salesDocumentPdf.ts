import {
  degrees,
  PDFDocument,
  popGraphicsState,
  pushGraphicsState,
  rgb,
  setCharacterSpacing,
  StandardFonts,
  type PDFFont,
  type PDFPage,
  type RGB,
} from 'pdf-lib'
import {
  buildLegalMentions,
  formatDateFr,
  formatMoney,
  formatQuantity,
  formatVatRate,
  isBusinessParty,
  KIND_LABELS,
  legalFormForDocuments,
  lineTotalHt,
  type PartySnapshot,
  type SalesDocumentKind,
  type SalesTotals,
} from './salesDocuments'

export type SalesPdfLine = {
  description: string
  quantity: number
  unit: string | null
  unit_price_ht: number
  vat_rate: number
  discount_percent: number
}

export type SalesPdfInput = {
  kind: SalesDocumentKind
  number: string | null
  isDraft: boolean
  title: string | null
  issueDate: string | null
  validUntil: string | null
  dueDate: string | null
  serviceDate: string | null
  notes: string | null
  paymentTerms: string | null
  vatExempt: boolean
  vatExemptionReason: string | null
  issuer: PartySnapshot
  client: PartySnapshot | null
  lines: SalesPdfLine[]
  totals: SalesTotals
  sourceNumber: string | null
  /** Paramètres figés (instantané) ou courants pour un brouillon. */
  iban: string | null
  bic: string | null
  paymentInstructions: string | null
  latePenaltyRate: string | null
  footerNote: string | null
  brandColor: string | null
  /** URL du logo de l'agence (instantané ou fiche agence). */
  logoUrl?: string | null
  /** Logo déjà converti en PNG (ou JPEG) — voir loadLogoForPdf. */
  logoPng?: Uint8Array | null
}


/*
 * Mise en page : un document imprimé, pas un écran. Papier blanc, filets fins,
 * une seule touche de couleur de marque (le filet d'en-tête et les montants dus),
 * hiérarchie portée par la typographie plutôt que par des encadrés colorés.
 */
const A4: [number, number] = [595.28, 841.89]
const PAGE_W = A4[0]
const PAGE_H = A4[1]
const MARGIN = 48
const CONTENT_W = PAGE_W - MARGIN * 2
const RIGHT = PAGE_W - MARGIN
const TOP = PAGE_H - MARGIN
/** Limite basse du contenu : le pied de page occupe la zone en dessous. */
const BOTTOM = 66

// Encres (contraste sur blanc : INK 18:1, TEXT2 8:1, MUTED 5,4:1).
const INK = rgb(0.067, 0.075, 0.098)
const TEXT2 = rgb(0.29, 0.31, 0.36)
const MUTED = rgb(0.4, 0.42, 0.47)
const HAIRLINE = rgb(0.86, 0.87, 0.89)
const FRAME = rgb(0.76, 0.77, 0.8)
/** Ambre foncé (≈ --amber-ink) pour signaler un brouillon. */
const DRAFT = rgb(0.6, 0.36, 0)

function parseHexColor(hex: string | null | undefined): RGB {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex?.trim() ?? '')
  if (!m) return rgb(0.357, 0.431, 0.961) // --accent
  const n = parseInt(m[1], 16)
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255)
}

function channel(v: number): number {
  return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
}

/** Contraste WCAG d'une couleur sur papier blanc. */
export function contrastOnWhite(c: RGB): number {
  const l = 0.2126 * channel(c.red) + 0.7152 * channel(c.green) + 0.0722 * channel(c.blue)
  return 1.05 / (l + 0.05)
}

/**
 * Couleur de marque utilisée pour du texte en grand corps gras (≥ 14 pt) :
 * gardée telle quelle si elle atteint 3:1 (WCAG, grand texte), sinon assombrie
 * juste assez. Une marque jaune pâle reste ainsi lisible à l'impression.
 */
export function readableAccent(c: RGB, min = 3): RGB {
  let out = c
  for (let i = 0; i < 24 && contrastOnWhite(out) < min; i++) {
    out = rgb(out.red * 0.9, out.green * 0.9, out.blue * 0.9)
  }
  return out
}

/**
 * Les polices standard PDF n'encodent que WinAnsi : on normalise les espaces
 * insécables (Intl fr-FR) et on remplace les caractères non encodables.
 */
export function sanitizePdfText(font: PDFFont, text: string): string {
  const normalized = text
    .replace(/[\u00a0\u202f\u2007\u2009]/g, ' ')
    .replace(/[\u2010-\u2012]/g, '-')
    .replace(/\t/g, '    ')
  let out = ''
  for (const ch of normalized) {
    if (ch === '\n' || ch === '\r') {
      out += ch
      continue
    }
    try {
      font.encodeText(ch)
      out += ch
    } catch {
      out += '?'
    }
  }
  return out
}

function wrapText(font: PDFFont, text: string, size: number, maxWidth: number): string[] {
  const result: string[] = []
  for (const paragraph of text.split(/\r?\n/)) {
    const words = paragraph.split(/ +/)
    let current = ''
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word
      if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
        current = candidate
        continue
      }
      if (current) result.push(current)
      // Mot plus long que la largeur : coupe caractère par caractère.
      let chunk = ''
      for (const ch of word) {
        if (font.widthOfTextAtSize(chunk + ch, size) > maxWidth && chunk) {
          result.push(chunk)
          chunk = ch
        } else {
          chunk += ch
        }
      }
      current = chunk
    }
    result.push(current)
  }
  return result
}

function joinParts(parts: Array<string | null | undefined>, sep = ' '): string {
  return parts.map((p) => p?.trim()).filter(Boolean).join(sep)
}

function partyLines(party: PartySnapshot | null, kind: 'issuer' | 'client'): string[] {
  if (!party) return ['Client supprimé']
  const lines: string[] = []
  if (kind === 'issuer') {
    const form = legalFormForDocuments(party.legal_form)
    lines.push(joinParts([party.name, form ? `(${form})` : null]))
  } else {
    const person = joinParts([party.first_name, party.last_name])
    if (party.company_name?.trim()) {
      lines.push(party.company_name.trim())
      if (person) lines.push(`À l'attention de ${person}`)
    } else if (person) {
      lines.push(person)
    }
  }
  if (party.address_street) lines.push(party.address_street)
  const city = joinParts([party.address_postal_code, party.address_city])
  if (city) lines.push(city)
  if (kind === 'client' && party.address_country && !/^france$/i.test(party.address_country)) {
    lines.push(party.address_country)
  }
  if (party.siret) lines.push(`SIRET : ${party.siret}`)
  else if (party.siren) lines.push(`SIREN : ${party.siren}`)
  if (party.vat_number) lines.push(`TVA intracom. : ${party.vat_number}`)
  if (party.contact_email || party.email) lines.push(String(party.contact_email ?? party.email))
  if (party.contact_phone || party.phone) lines.push(String(party.contact_phone ?? party.phone))
  return lines.filter(Boolean)
}

function issuerLegalFooter(issuer: PartySnapshot): string {
  return joinParts(
    [
      issuer.name,
      legalFormForDocuments(issuer.legal_form),
      issuer.share_capital ? `au capital de ${issuer.share_capital}` : null,
      issuer.rcs_city ? `RCS ${issuer.rcs_city}` : null,
      issuer.siret ? `SIRET ${issuer.siret}` : null,
      issuer.vat_number ? `TVA ${issuer.vat_number}` : null,
    ],
    ' · ',
  )
}

type Ctx = {
  doc: PDFDocument
  page: PDFPage
  y: number
  font: PDFFont
  bold: PDFFont
  /** Couleur de marque brute (filets). */
  accent: RGB
  /** Couleur de marque lisible en texte de grand corps. */
  accentText: RGB
  input: SalesPdfInput
}

type TextOpts = {
  size?: number
  bold?: boolean
  color?: RGB
  align?: 'left' | 'right' | 'center'
  /** Espacement des lettres (pt), pour les petites capitales. */
  tracking?: number
}

function measure(ctx: Ctx, value: string, size: number, bold = false, tracking = 0): number {
  const font = bold ? ctx.bold : ctx.font
  const clean = sanitizePdfText(font, value)
  return font.widthOfTextAtSize(clean, size) + tracking * Math.max(0, [...clean].length - 1)
}

function text(ctx: Ctx, value: string, x: number, y: number, opts: TextOpts = {}) {
  const font = opts.bold ? ctx.bold : ctx.font
  const size = opts.size ?? 9
  const tracking = opts.tracking ?? 0
  const clean = sanitizePdfText(font, value)
  const w = font.widthOfTextAtSize(clean, size) + tracking * Math.max(0, [...clean].length - 1)
  const dx = opts.align === 'right' ? w : opts.align === 'center' ? w / 2 : 0
  if (tracking) ctx.page.pushOperators(pushGraphicsState(), setCharacterSpacing(tracking))
  ctx.page.drawText(clean, { x: x - dx, y, size, font, color: opts.color ?? INK })
  if (tracking) ctx.page.pushOperators(popGraphicsState())
}

/** Rectangle à coins arrondis (y = bord bas). */
function roundedRect(
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  opts: { color?: RGB; borderColor?: RGB; borderWidth?: number },
) {
  const rr = Math.min(r, w / 2, h / 2)
  const path = [
    `M ${rr} 0`,
    `H ${w - rr}`,
    `Q ${w} 0 ${w} ${rr}`,
    `V ${h - rr}`,
    `Q ${w} ${h} ${w - rr} ${h}`,
    `H ${rr}`,
    `Q 0 ${h} 0 ${h - rr}`,
    `V ${rr}`,
    `Q 0 0 ${rr} 0`,
    'Z',
  ].join(' ')
  ctx.page.drawSvgPath(path, {
    x,
    y: y + h,
    color: opts.color,
    borderColor: opts.borderColor,
    borderWidth: opts.borderWidth,
  })
}

function hline(ctx: Ctx, y: number, color: RGB = HAIRLINE, thickness = 0.5, x1 = MARGIN, x2 = RIGHT) {
  ctx.page.drawLine({ start: { x: x1, y }, end: { x: x2, y }, thickness, color })
}

/** Petit intitulé en capitales espacées. */
function label(ctx: Ctx, value: string, x: number, y: number, opts: { color?: RGB; align?: 'left' | 'right' } = {}) {
  text(ctx, value.toUpperCase(), x, y, { size: 6.8, bold: true, color: opts.color ?? MUTED, align: opts.align, tracking: 0.6 })
}

function drawWatermark(ctx: Ctx) {
  if (!ctx.input.isDraft) return
  const word = 'BROUILLON'
  const size = 96
  const angle = (35 * Math.PI) / 180
  const w = ctx.bold.widthOfTextAtSize(word, size)
  const capH = size * 0.72
  // Point d'origine choisi pour que le centre du mot tombe au centre de la page.
  const x = PAGE_W / 2 - (w / 2) * Math.cos(angle) + (capH / 2) * Math.sin(angle)
  const y = PAGE_H / 2 - (w / 2) * Math.sin(angle) - (capH / 2) * Math.cos(angle)
  ctx.page.drawText(word, { x, y, size, font: ctx.bold, color: INK, opacity: 0.055, rotate: degrees(35) })
}

/** En-tête compact des pages suivantes : émetteur, document et numéro. */
function drawContinuationHeader(ctx: Ctx) {
  const kind = KIND_LABELS[ctx.input.kind].singular
  const ref = ctx.input.number ?? 'brouillon'
  text(ctx, ctx.input.issuer.name ?? '', MARGIN, TOP - 8, { bold: true, size: 9 })
  text(ctx, `${kind} ${ref}`, RIGHT, TOP - 8, { size: 9, color: TEXT2, align: 'right' })
  hline(ctx, TOP - 18)
  ctx.y = TOP - 44
}

function newPage(ctx: Ctx) {
  ctx.page = ctx.doc.addPage(A4)
  drawWatermark(ctx)
  drawContinuationHeader(ctx)
}

function ensureSpace(ctx: Ctx, needed: number, onNewPage?: () => void) {
  if (ctx.y - needed < BOTTOM) {
    newPage(ctx)
    onNewPage?.()
  }
}

/** Bords droits des colonnes (montants alignés à droite). */
type Cols = { desc: number; descW: number; qtyW: number; qty: number; price: number; vat: number | null; total: number }

function tableColumns(vatExempt: boolean): Cols {
  const total = RIGHT
  const vat = vatExempt ? null : total - 74
  const price = vat === null ? total - 76 : vat - 42
  const qty = price - 78
  const descW = qty - 58 - MARGIN
  return { desc: MARGIN, descW, qtyW: 50, qty, price, vat, total }
}

function drawTableHeader(ctx: Ctx, cols: Cols) {
  const y = ctx.y
  label(ctx, 'Désignation', cols.desc, y)
  label(ctx, 'Qté', cols.qty, y, { align: 'right' })
  label(ctx, 'Prix unit. HT', cols.price, y, { align: 'right' })
  if (cols.vat !== null) label(ctx, 'TVA', cols.vat, y, { align: 'right' })
  label(ctx, 'Total HT', cols.total, y, { align: 'right' })
  hline(ctx, y - 8, INK, 0.75)
  ctx.y = y - 8 - 18
}

type Logo = { image: Awaited<ReturnType<PDFDocument['embedPng']>>; w: number; h: number }

async function embedLogo(doc: PDFDocument, bytes: Uint8Array | null | undefined): Promise<Logo | null> {
  if (!bytes || bytes.byteLength < 8) return null
  try {
    const isPng = bytes[0] === 0x89 && bytes[1] === 0x50
    const isJpg = bytes[0] === 0xff && bytes[1] === 0xd8
    if (!isPng && !isJpg) return null
    const image = isPng ? await doc.embedPng(bytes) : await doc.embedJpg(bytes)
    const maxW = 150
    const maxH = 48
    const scale = Math.min(maxW / image.width, maxH / image.height, 1)
    return { image, w: image.width * scale, h: image.height * scale }
  } catch {
    return null
  }
}

export async function buildSalesDocumentPdf(input: SalesPdfInput): Promise<Uint8Array> {
  const doc = await PDFDocument.create()
  const kindLabel = KIND_LABELS[input.kind]
  doc.setTitle(input.number ? `${kindLabel.singular} ${input.number}` : `${kindLabel.singular} (brouillon)`)
  doc.setAuthor(input.issuer.name ?? 'Freli')
  doc.setCreator('Freli')
  doc.setProducer('Freli')
  doc.setLanguage('fr-FR')

  const font = await doc.embedFont(StandardFonts.Helvetica)
  const bold = await doc.embedFont(StandardFonts.HelveticaBold)
  const accent = parseHexColor(input.brandColor)
  const ctx: Ctx = {
    doc,
    page: doc.addPage(A4),
    y: TOP,
    font,
    bold,
    accent,
    accentText: readableAccent(accent),
    input,
  }
  drawWatermark(ctx)
  const logo = await embedLogo(doc, input.logoPng)

  // ---------------------------------------------------------------- En-tête
  const top = TOP
  const issuerLines = partyLines(input.issuer, 'issuer')
  const issuerName = issuerLines[0] || 'Votre entreprise'
  let headerBottom: number
  if (logo) {
    ctx.page.drawImage(logo.image, { x: MARGIN, y: top - logo.h, width: logo.w, height: logo.h })
    headerBottom = top - logo.h
    // Logo plutôt carré (pictogramme) : le nom de l'agence l'accompagne.
    if (logo.w / logo.h < 2) {
      const nameX = MARGIN + logo.w + 12
      const nameLines = wrapText(bold, sanitizePdfText(bold, issuerName), 13, 230)
      const lead = 16
      const blockH = (nameLines.length - 1) * lead
      const startY = top - logo.h / 2 + blockH / 2 - 4.5
      nameLines.forEach((l, i) => text(ctx, l, nameX, startY - i * lead, { bold: true, size: 13 }))
      headerBottom = Math.min(headerBottom, startY - blockH - 5)
    }
  } else {
    const nameLines = wrapText(bold, sanitizePdfText(bold, issuerName), 16, 280)
    nameLines.forEach((l, i) => text(ctx, l, MARGIN, top - 15 - i * 19, { bold: true, size: 16, color: ctx.accentText }))
    headerBottom = top - 15 - (nameLines.length - 1) * 19 - 5
  }

  text(ctx, kindLabel.singular, RIGHT, top - 21, { bold: true, size: 24, align: 'right' })
  const reference = input.number ? `N° ${input.number}` : 'Brouillon — non numéroté'
  text(ctx, reference, RIGHT, top - 38, {
    size: 10,
    bold: input.isDraft,
    color: input.isDraft ? DRAFT : TEXT2,
    align: 'right',
  })
  headerBottom = Math.min(headerBottom, top - 42)
  ctx.y = headerBottom - 16
  ctx.page.drawRectangle({ x: MARGIN, y: ctx.y - 1.6, width: CONTENT_W, height: 1.6, color: accent })
  ctx.y -= 25

  // ---------------------------------------------------------- Émetteur / client
  const gutter = 32
  const colW = (CONTENT_W - gutter) / 2
  const clientX = MARGIN + colW + gutter
  const clientLines = partyLines(input.client, 'client')
  label(ctx, 'Émetteur', MARGIN, ctx.y)
  label(ctx, input.kind === 'quote' ? 'Destinataire' : input.kind === 'credit_note' ? 'Client' : 'Facturé à', clientX, ctx.y)
  const drawParty = (lines: string[], x: number): number => {
    let y = ctx.y - 18
    lines.forEach((line, i) => {
      const first = i === 0
      const size = first ? 10.5 : 8.8
      const f = first ? bold : font
      for (const w of wrapText(f, sanitizePdfText(f, line), size, colW)) {
        text(ctx, w, x, y, { size, bold: first, color: first ? INK : TEXT2 })
        y -= first ? 14 : 12.2
      }
      if (first) y -= 2
    })
    return y
  }
  const yIssuer = drawParty([issuerName, ...issuerLines.slice(1)], MARGIN)
  const yClient = drawParty(clientLines, clientX)
  ctx.y = Math.min(yIssuer, yClient) - 6

  // ------------------------------------------------- Bandeau dates / montant dû
  const meta: Array<[string, string]> = []
  const issueLabel = input.kind === 'quote' ? 'Date du devis' : 'Date d’émission'
  meta.push([issueLabel, input.isDraft && input.kind !== 'quote' ? 'À la finalisation' : formatDateFr(input.issueDate)])
  if (input.kind === 'quote' && input.validUntil) meta.push(['Valable jusqu’au', formatDateFr(input.validUntil)])
  if (input.kind === 'invoice' && input.dueDate) meta.push(['Échéance', formatDateFr(input.dueDate)])
  if (input.kind === 'invoice' && input.serviceDate) meta.push(['Prestation', input.serviceDate])
  if (input.kind === 'invoice' && input.sourceNumber) meta.push(['Réf. devis', input.sourceNumber])
  if (input.kind === 'credit_note' && input.sourceNumber) meta.push(['Facture d’origine', input.sourceNumber])
  const amountLabel =
    input.kind === 'quote' ? (input.vatExempt ? 'Montant' : 'Montant TTC') : input.kind === 'credit_note' ? 'Montant de l’avoir' : 'Montant dû'
  const amount = formatMoney(input.totals.totalTtc)

  const metaWrap = (v: string, width: number) => wrapText(bold, sanitizePdfText(bold, v), 9.5, width - 14)
  // Une valeur qui ne tient pas sur 2 lignes (ex. « Prestation » détaillée) quitte le bandeau
  // et s'affiche en entier, sur toute la largeur, juste en dessous : rien n'est tronqué.
  let stripMeta = meta
  for (;;) {
    const width = CONTENT_W / (stripMeta.length + 1)
    const tooLong = stripMeta.filter(([, v]) => metaWrap(v, width).length > 2)
    if (tooLong.length === 0) break
    stripMeta = stripMeta.filter((entry) => !tooLong.includes(entry))
  }
  const longMeta = meta.filter((entry) => !stripMeta.includes(entry))

  const cellW = CONTENT_W / (stripMeta.length + 1)
  const stripTop = ctx.y
  hline(ctx, stripTop)
  let metaLines = 1
  stripMeta.forEach(([k, v], i) => {
    const x = MARGIN + i * cellW
    label(ctx, k, x, stripTop - 17)
    const lines = metaWrap(v, cellW)
    lines.forEach((l, li) => text(ctx, l, x, stripTop - 32 - li * 12, { bold: true, size: 9.5 }))
    metaLines = Math.max(metaLines, lines.length)
  })
  label(ctx, amountLabel, RIGHT, stripTop - 17, { align: 'right' })
  let amountSize = 14
  while (amountSize > 10 && measure(ctx, amount, amountSize, true) > cellW - 6) amountSize -= 0.5
  text(ctx, amount, RIGHT, stripTop - 33, { bold: true, size: amountSize, color: ctx.accentText, align: 'right' })
  let stripBottom = stripTop - 32 - (metaLines - 1) * 12 - 13
  hline(ctx, stripBottom)
  for (const [k, v] of longMeta) {
    const rowTop = stripBottom
    label(ctx, k, MARGIN, rowTop - 17)
    const lines = metaWrap(v, CONTENT_W + 14)
    lines.forEach((l, li) => text(ctx, l, MARGIN, rowTop - 32 - li * 12, { bold: true, size: 9.5 }))
    stripBottom = rowTop - 32 - (lines.length - 1) * 12 - 13
    hline(ctx, stripBottom)
  }
  ctx.y = stripBottom - 26

  // ------------------------------------------------------------------- Objet
  if (input.title?.trim()) {
    label(ctx, 'Objet', MARGIN, ctx.y)
    const lines = wrapText(bold, sanitizePdfText(bold, input.title.trim()), 12, CONTENT_W)
    lines.forEach((l, i) => text(ctx, l, MARGIN, ctx.y - 18 - i * 16, { size: 12, bold: true }))
    ctx.y -= 18 + (lines.length - 1) * 16 + 27
  }

  // ---------------------------------------- Totaux (calculés avant le tableau)
  const totalsRows: Array<[string, string]> = [['Total HT', formatMoney(input.totals.subtotalHt)]]
  if (input.vatExempt) {
    totalsRows.push(['TVA', 'Non applicable'])
  } else {
    for (const row of input.totals.breakdown) {
      totalsRows.push([`TVA ${formatVatRate(row.rate)} sur ${formatMoney(row.base)}`, formatMoney(row.vat)])
    }
  }
  const ttcLabel =
    input.kind === 'credit_note' ? 'Montant de l’avoir TTC' : input.vatExempt ? 'Total net à payer' : 'Total TTC'

  const totalsW = 226
  const totalsX = RIGHT - totalsW
  const ROW = 17
  const totalsH = totalsRows.length * ROW + 30

  // Règlement (factures) ou conditions de paiement (devis), à gauche des totaux.
  const sideW = totalsX - MARGIN - 36
  const bank: Array<[string, string]> = []
  const sideText: string[] = []
  let sideTitle: string | null = null
  const termsInSide = input.kind === 'quote' && Boolean(input.paymentTerms?.trim())
  if (input.kind === 'invoice') {
    if (input.iban) bank.push(['IBAN', input.iban])
    if (input.bic) bank.push(['BIC', input.bic])
    if (input.paymentInstructions?.trim()) sideText.push(input.paymentInstructions.trim())
    if (bank.length || sideText.length) sideTitle = 'Règlement par virement'
  } else if (termsInSide) {
    sideTitle = 'Conditions de paiement'
    sideText.push(input.paymentTerms!.trim())
  }
  const sideWrapped = sideText.flatMap((l) => wrapText(font, sanitizePdfText(font, l), 8.8, sideW))
  const sideH = sideTitle ? 17 + bank.length * 13.5 + sideWrapped.length * 12.2 : 0
  const totalsBlockH = Math.max(totalsH, sideH) + 4

  // --------------------------------------------------------------- Tableau
  const cols = tableColumns(input.vatExempt)
  ensureSpace(ctx, 70)
  drawTableHeader(ctx, cols)
  const LEAD = 13
  let tableBottom = ctx.y + 18
  input.lines.forEach((line, index) => {
    const descLines = wrapText(font, sanitizePdfText(font, line.description), 9.5, cols.descW)
    const hasDiscount = line.discount_percent > 0
    const qtyNum = formatQuantity(line.quantity)
    const unit = line.unit?.trim()
    const qtyFull = unit ? `${qtyNum} ${unit}` : qtyNum
    const qtyLines = unit && measure(ctx, qtyFull, 9.5) > cols.qtyW ? [qtyNum, unit] : [qtyFull]
    const leftH = (descLines.length - 1) * LEAD + (hasDiscount ? 12 : 0)
    const body = Math.max(leftH, (qtyLines.length - 1) * 12)
    // La dernière ligne reste avec les totaux : jamais de totaux seuls en haut d'une page.
    const isLast = index === input.lines.length - 1
    ensureSpace(ctx, body + 14 + (isLast ? 22 + totalsBlockH : 0), () => drawTableHeader(ctx, cols))
    const y = ctx.y
    descLines.forEach((l, i) => text(ctx, l, cols.desc, y - i * LEAD, { size: 9.5 }))
    if (hasDiscount) {
      text(ctx, `Remise ${formatVatRate(line.discount_percent)} appliquée`, cols.desc, y - (descLines.length - 1) * LEAD - 12, {
        size: 8,
        color: TEXT2,
      })
    }
    qtyLines.forEach((q, i) => text(ctx, q, cols.qty, y - i * 12, { size: 9.5, align: 'right', color: TEXT2 }))
    text(ctx, formatMoney(line.unit_price_ht), cols.price, y, { size: 9.5, align: 'right', color: TEXT2 })
    if (cols.vat !== null) {
      text(ctx, formatVatRate(line.vat_rate), cols.vat, y, { size: 9.5, align: 'right', color: TEXT2 })
    }
    text(ctx, formatMoney(lineTotalHt(line)), cols.total, y, { size: 9.5, align: 'right' })
    const sep = y - body - 11
    hline(ctx, sep)
    tableBottom = sep
    ctx.y = sep - 18
  })
  if (input.lines.length === 0) {
    text(ctx, 'Aucune ligne.', cols.desc, ctx.y, { size: 9, color: TEXT2 })
    tableBottom = ctx.y - 11
    hline(ctx, tableBottom)
  }
  ctx.y = tableBottom - 22

  // ------------------------------------------------- Totaux (+ règlement à gauche)
  ensureSpace(ctx, totalsBlockH)
  const blockTop = ctx.y

  if (sideTitle) {
    label(ctx, sideTitle, MARGIN, blockTop)
    let sy = blockTop - 17
    for (const [k, v] of bank) {
      text(ctx, k, MARGIN, sy, { size: 8, bold: true, color: TEXT2 })
      text(ctx, v, MARGIN + 30, sy, { size: 9 })
      sy -= 13.5
    }
    if (bank.length && sideWrapped.length) sy -= 2
    for (const l of sideWrapped) {
      text(ctx, l, MARGIN, sy, { size: 8.8, color: TEXT2 })
      sy -= 12.2
    }
  }

  let ty = blockTop
  for (const [k, v] of totalsRows) {
    text(ctx, k, totalsX, ty, { size: 9, color: TEXT2 })
    text(ctx, v, RIGHT, ty, { size: 9.5, align: 'right' })
    ty -= ROW
  }
  const ruleY = ty + ROW - 9
  hline(ctx, ruleY, INK, 0.75, totalsX, RIGHT)
  const totalY = ruleY - 21
  text(ctx, ttcLabel, totalsX, totalY, { bold: true, size: 10.5 })
  text(ctx, formatMoney(input.totals.totalTtc), RIGHT, totalY - 0.5, {
    bold: true,
    size: 15,
    color: ctx.accentText,
    align: 'right',
  })

  ctx.y = Math.min(totalY - 8, blockTop - sideH) - 26

  // ------------------------------------------ Notes, mentions légales, accord
  const isQuote = input.kind === 'quote'
  const SIGN_W = 236
  const SIGN_H = 86
  // Devis : le « Bon pour accord » se place à droite, les notes et mentions à gauche.
  const textW = isQuote ? CONTENT_W - SIGN_W - 28 : CONTENT_W
  const section = (heading: string, body: string, size: number, color: RGB, leading: number) => {
    const lines = wrapText(font, sanitizePdfText(font, body), size, textW)
    ensureSpace(ctx, 15 + Math.min(lines.length, 3) * leading)
    label(ctx, heading, MARGIN, ctx.y)
    ctx.y -= 15
    for (const l of lines) {
      ensureSpace(ctx, leading)
      text(ctx, l, MARGIN, ctx.y, { size, color })
      ctx.y -= leading
    }
    ctx.y -= 12
  }

  let signBottom: { page: PDFPage; y: number } | null = null
  if (isQuote) {
    ensureSpace(ctx, SIGN_H)
    const x = RIGHT - SIGN_W
    const boxTop = ctx.y + 8
    roundedRect(ctx, x, boxTop - SIGN_H, SIGN_W, SIGN_H, 4, { borderColor: FRAME, borderWidth: 0.75 })
    text(ctx, 'Bon pour accord', x + 14, boxTop - 20, { bold: true, size: 9.5 })
    const signatory =
      joinParts([input.client?.first_name, input.client?.last_name]) || input.client?.company_name?.trim() || ''
    if (signatory) text(ctx, signatory, x + 14, boxTop - 33, { size: 8.5, color: TEXT2 })
    text(ctx, 'Date, signature et mention « Lu et approuvé »', x + 14, boxTop - SIGN_H + 13, { size: 7.4, color: MUTED })
    signBottom = { page: ctx.page, y: boxTop - SIGN_H - 12 }
  }

  if (input.notes?.trim()) section('Notes', input.notes.trim(), 9, INK, 13)

  const terms = input.paymentTerms?.trim()
  const mentions = buildLegalMentions({
    kind: input.kind,
    vatExempt: input.vatExempt,
    vatExemptionReason: input.vatExemptionReason,
    dueDate: input.dueDate,
    validUntil: input.validUntil,
    paymentTerms: input.paymentTerms,
    latePenaltyRate: input.latePenaltyRate,
    clientIsBusiness: isBusinessParty(input.client),
    sourceNumber: input.sourceNumber,
  }).filter((m) => !(termsInSide && m === terms))
  if (mentions.length) section('Conditions et mentions légales', mentions.join('\n'), 7.8, TEXT2, 11)
  if (input.footerNote?.trim()) section('Informations', input.footerNote.trim(), 7.8, TEXT2, 11)
  if (signBottom && signBottom.page === ctx.page) ctx.y = Math.min(ctx.y, signBottom.y)

  // ------------------------------------------------- Pied de page (chaque page)
  const pages = doc.getPages()
  const legal = issuerLegalFooter(input.issuer)
  const contact = joinParts(
    [input.issuer.contact_email ?? input.issuer.email, input.issuer.contact_phone ?? input.issuer.phone],
    ' · ',
  )
  pages.forEach((page, i) => {
    ctx.page = page
    hline(ctx, 52)
    const footerLines = wrapText(font, sanitizePdfText(font, legal), 7, CONTENT_W - 70)
    footerLines.slice(0, 2).forEach((l, idx) => text(ctx, l, MARGIN, 40 - idx * 9, { size: 7, color: MUTED }))
    if (contact && footerLines.length < 2) text(ctx, contact, MARGIN, 31, { size: 7, color: MUTED })
    text(ctx, `Page ${i + 1}/${pages.length}`, RIGHT, 40, { size: 7, color: MUTED, align: 'right' })
  })

  return doc.save()
}

export function downloadPdf(bytes: Uint8Array, fileName: string) {
  const blob = new Blob([bytes.slice().buffer as ArrayBuffer], { type: 'application/pdf' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/**
 * Prépare l'entrée PDF : instantanés figés pour un document finalisé,
 * données courantes (agence, client, paramètres) pour un brouillon.
 */
export function pdfInputFromDocument(input: {
  document: {
    kind: SalesDocumentKind
    status: string
    number: string | null
    title: string | null
    issue_date: string | null
    valid_until: string | null
    due_date: string | null
    service_date: string | null
    notes: string | null
    payment_terms: string | null
    vat_exempt: boolean
    vat_exemption_reason: string | null
    issuer_snapshot: PartySnapshot | null
    client_snapshot: PartySnapshot | null
  }
  lines: SalesPdfLine[]
  totals: SalesTotals
  sourceNumber: string | null
  currentIssuer: PartySnapshot | null
  currentClient: PartySnapshot | null
  settings: {
    iban: string | null
    bic: string | null
    payment_instructions: string | null
    late_penalty_rate: string | null
    footer_note: string | null
  } | null
}): SalesPdfInput {
  const d = input.document
  const isDraft = d.status === 'draft'
  const issuer = (isDraft ? input.currentIssuer : d.issuer_snapshot ?? input.currentIssuer) ?? {}
  const client = isDraft ? input.currentClient : d.client_snapshot ?? input.currentClient
  const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v : null)
  return {
    kind: d.kind,
    number: d.number,
    isDraft,
    title: d.title,
    issueDate: d.issue_date,
    validUntil: d.valid_until,
    dueDate: d.due_date,
    serviceDate: d.service_date,
    notes: d.notes,
    paymentTerms: d.payment_terms,
    vatExempt: d.vat_exempt,
    vatExemptionReason: d.vat_exemption_reason,
    issuer,
    client,
    lines: input.lines,
    totals: input.totals,
    sourceNumber: input.sourceNumber,
    iban: isDraft ? input.settings?.iban ?? null : str(issuer.iban),
    bic: isDraft ? input.settings?.bic ?? null : str(issuer.bic),
    paymentInstructions: isDraft
      ? input.settings?.payment_instructions ?? null
      : str(issuer.payment_instructions),
    latePenaltyRate: isDraft
      ? input.settings?.late_penalty_rate ?? null
      : str(issuer.late_penalty_rate),
    footerNote: isDraft ? input.settings?.footer_note ?? null : str(issuer.footer_note),
    brandColor: str(issuer.brand_color),
    logoUrl: str(issuer.logo_url),
  }
}

/**
 * Charge le logo (PNG, JPEG, GIF, WebP, SVG…) et le convertit en PNG via un
 * canvas, car le format PDF n'intègre que le PNG et le JPEG. Navigateur
 * uniquement ; renvoie null en cas d'échec (le PDF affiche alors le nom).
 */
export async function loadLogoForPdf(url: string | null | undefined, timeoutMs = 4000): Promise<Uint8Array | null> {
  if (!url || typeof document === 'undefined' || typeof Image === 'undefined') return null
  try {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    const loaded = new Promise<void>((resolve, reject) => {
      img.onload = () => resolve()
      img.onerror = () => reject(new Error('logo'))
      window.setTimeout(() => reject(new Error('timeout')), timeoutMs)
    })
    img.src = url
    await loaded
    const natW = img.naturalWidth || 300
    const natH = img.naturalHeight || 120
    // Résolution suffisante pour l'impression (≈ 3× la taille affichée).
    const scale = Math.min(1, 600 / Math.max(natW, natH * 2.8))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(natW * scale))
    canvas.height = Math.max(1, Math.round(natH * scale))
    const c2d = canvas.getContext('2d')
    if (!c2d) return null
    c2d.drawImage(img, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
    if (!blob) return null
    return new Uint8Array(await blob.arrayBuffer())
  } catch {
    return null
  }
}

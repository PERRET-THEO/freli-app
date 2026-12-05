import { Field, Input, Select } from '../ui'
import { LEGAL_FORM_OPTIONS } from '../../lib/agencyLegal'
import { CompanySearchAutocomplete } from '../company/CompanySearchAutocomplete'
import type { CompanyLookupResult } from '../../lib/companyLookup'

type AgencyLegalProfilePanelProps = {
  legalForm: string
  addressStreet: string
  addressPostalCode: string
  addressCity: string
  siret: string
  siren: string
  shareCapital: string
  vatNumber: string
  rcsCity: string
  siretError?: string | null
  onLegalFormChange: (value: string) => void
  onAddressStreetChange: (value: string) => void
  onAddressPostalCodeChange: (value: string) => void
  onAddressCityChange: (value: string) => void
  onSiretChange: (value: string) => void
  onShareCapitalChange: (value: string) => void
  onVatNumberChange: (value: string) => void
  onRcsCityChange: (value: string) => void
  onCompanySelect: (company: CompanyLookupResult) => void
}

export function AgencyLegalProfilePanel({
  legalForm,
  addressStreet,
  addressPostalCode,
  addressCity,
  siret,
  siren,
  shareCapital,
  vatNumber,
  rcsCity,
  siretError = null,
  onLegalFormChange,
  onAddressStreetChange,
  onAddressPostalCodeChange,
  onAddressCityChange,
  onSiretChange,
  onShareCapitalChange,
  onVatNumberChange,
  onRcsCityChange,
  onCompanySelect,
}: AgencyLegalProfilePanelProps) {
  // Un auto-entrepreneur n'a ni capital social ni immatriculation au RCS.
  const isSoleTrader = legalForm === 'Auto-entrepreneur'
  return (
    <div className="space-y-4">
      <CompanySearchAutocomplete
        label="Rechercher mon entreprise"
        placeholder="Nom de votre entreprise ou SIRET/SIREN"
        onSelect={onCompanySelect}
        showRefresh
        currentSiren={siren.trim() || null}
      />

      <Field label="Forme juridique">
        {({ invalid, ...control }) => (
          <Select
            {...control}
            invalid={invalid}
            value={legalForm}
            onChange={(e) => onLegalFormChange(e.target.value)}
          >
            <option value="">— Sélectionner —</option>
            {LEGAL_FORM_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </Select>
        )}
      </Field>

      <Field label="Adresse">
        {({ invalid, ...control }) => (
          <Input
            {...control}
            invalid={invalid}
            autoComplete="street-address"
            placeholder="Rue et numéro"
            value={addressStreet}
            onChange={(e) => onAddressStreetChange(e.target.value)}
          />
        )}
      </Field>
      <div className="grid gap-3 sm:grid-cols-[minmax(0,10rem)_1fr]">
        <Field label="Code postal">
          {({ invalid, ...control }) => (
            <Input
              {...control}
              invalid={invalid}
              autoComplete="postal-code"
              inputMode="numeric"
              value={addressPostalCode}
              onChange={(e) => onAddressPostalCodeChange(e.target.value)}
            />
          )}
        </Field>
        <Field label="Ville">
          {({ invalid, ...control }) => (
            <Input
              {...control}
              invalid={invalid}
              autoComplete="address-level2"
              value={addressCity}
              onChange={(e) => onAddressCityChange(e.target.value)}
            />
          )}
        </Field>
      </div>
      <Field className="sm:max-w-xs" label="SIRET" hint="14 chiffres." error={siretError}>
        {({ invalid, ...control }) => (
          <Input
            {...control}
            invalid={invalid}
            inputMode="numeric"
            value={siret}
            autoComplete="off"
            onChange={(e) => onSiretChange(e.target.value)}
          />
        )}
      </Field>
      <div className={`grid gap-3 ${isSoleTrader ? '' : 'sm:grid-cols-2'}`}>
        {isSoleTrader ? null : (
        <Field label="Capital social" optional>
          {({ invalid, ...control }) => (
            <Input
              {...control}
              invalid={invalid}
              placeholder="Ex. 1 000 €"
              value={shareCapital}
              onChange={(e) => onShareCapitalChange(e.target.value)}
            />
          )}
        </Field>
        )}
        <Field label="N° de TVA intracommunautaire" optional>
          {({ invalid, ...control }) => (
            <Input
              {...control}
              invalid={invalid}
              placeholder="Ex. FR12345678901"
              value={vatNumber}
              onChange={(e) => onVatNumberChange(e.target.value)}
            />
          )}
        </Field>
      </div>
      {isSoleTrader ? null : (
      <Field label="Ville d’immatriculation (RCS)" optional>
        {({ invalid, ...control }) => (
          <Input
            {...control}
            invalid={invalid}
            placeholder="Ex. Paris"
            value={rcsCity}
            onChange={(e) => onRcsCityChange(e.target.value)}
          />
        )}
      </Field>
      )}
    </div>
  )
}

"use client";

import type { ProductProvenance } from "@/cms/types/product";
import { TextField, TextAreaField, CheckboxField } from "./fields";

interface Props {
  value: ProductProvenance;
  onChange: (patch: Partial<ProductProvenance>) => void;
}

export default function ProvenanceSection({ value, onChange }: Props) {
  return (
    <>
      <div className="pcms-form-grid">
        <TextField label="Origine" value={value.origin} onChange={(v) => onChange({ origin: v })} />
        <TextField label="Lieu de récolte" value={value.harvestLocation} onChange={(v) => onChange({ harvestLocation: v })} />
        <TextField label="Zone" value={value.zone} onChange={(v) => onChange({ zone: v })} />
        <TextField label="Altitude" value={value.altitude} onChange={(v) => onChange({ altitude: v })} />
        <TextField label="Commune" value={value.commune} onChange={(v) => onChange({ commune: v })} />
        <TextField label="Pays" value={value.country} onChange={(v) => onChange({ country: v })} />
        <TextField label="Classification UNESCO" value={value.unescoClassification} onChange={(v) => onChange({ unescoClassification: v })} />
      </div>
      <div className="pcms-form-grid">
        <CheckboxField label="Espèce endémique" checked={value.endemicSpecies} onChange={(v) => onChange({ endemicSpecies: v })} />
      </div>
      <TextAreaField label="Description de provenance" value={value.provenanceDescription} onChange={(v) => onChange({ provenanceDescription: v })} />
    </>
  );
}

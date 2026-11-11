"use client";

import type { ProductDetails } from "@/cms/types/product";
import { TextField, SelectField, CheckboxField, NumberField } from "./fields";

interface Props {
  value: ProductDetails;
  onChange: (patch: Partial<ProductDetails>) => void;
}

export default function ProduitSection({ value, onChange }: Props) {
  return (
    <>
      <div className="pcms-form-grid">
        <SelectField
          label="Famille"
          value={value.family}
          onChange={(v) => onChange({ family: v })}
          options={[
            { value: "coffret", label: "Coffret de miel" },
            { value: "miel", label: "Miel" },
            { value: "edition-limitee", label: "Édition limitée" },
            { value: "collection-privee", label: "Collection privée" },
            { value: "autre", label: "Autre / futur produit" },
          ]}
        />
        <TextField label="Essence" value={value.essence} onChange={(v) => onChange({ essence: v })} />
        <TextField label="Nom scientifique" value={value.scientificName} onChange={(v) => onChange({ scientificName: v })} />
        <TextField label="Millésime" value={value.vintage} onChange={(v) => onChange({ vintage: v })} placeholder="2025" />
        <TextField label="Production annuelle" value={value.annualProduction} onChange={(v) => onChange({ annualProduction: v })} />
      </div>
      <div className="pcms-form-grid">
        <CheckboxField label="Récolte millésimée" checked={value.vintageHarvest} onChange={(v) => onChange({ vintageHarvest: v })} />
        <CheckboxField label="Édition limitée" checked={value.limitedEdition} onChange={(v) => onChange({ limitedEdition: v })} />
      </div>
      {value.limitedEdition && (
        <div className="pcms-form-grid">
          <NumberField label="Nombre d'exemplaires" value={value.editionSize} onChange={(v) => onChange({ editionSize: v })} />
          <NumberField label="Numéro dans la série" value={value.serialNumber} onChange={(v) => onChange({ serialNumber: v })} />
        </div>
      )}
    </>
  );
}

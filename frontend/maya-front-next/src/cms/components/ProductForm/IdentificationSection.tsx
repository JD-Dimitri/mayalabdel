"use client";

import type { ProductIdentification } from "@/cms/types/product";
import { TextField, SelectField } from "./fields";

interface Props {
  value: ProductIdentification;
  onChange: (patch: Partial<ProductIdentification>) => void;
}

export default function IdentificationSection({ value, onChange }: Props) {
  return (
    <div className="pcms-form-grid">
      <TextField label="Type de produit" value={value.productType} onChange={(v) => onChange({ productType: v })} placeholder="Coffret, Miel, Édition limitée…" />
      <TextField label="Nom commercial" value={value.commercialName} onChange={(v) => onChange({ commercialName: v })} />
      <TextField label="Référence interne" value={value.internalReference} onChange={(v) => onChange({ internalReference: v })} />
      <TextField label="Numéro du produit" value={value.productNumber} onChange={(v) => onChange({ productNumber: v })} />
      <TextField label="Code d'accès" value={value.accessCode} onChange={(v) => onChange({ accessCode: v })} />
      <SelectField
        label="Statut"
        value={value.status}
        onChange={(v) => onChange({ status: v })}
        options={[
          { value: "published", label: "Publié" },
          { value: "draft", label: "Brouillon" },
          { value: "archived", label: "Archivé" },
        ]}
      />
    </div>
  );
}

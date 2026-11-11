"use client";

import type { ProductSettings } from "@/cms/types/product";
import { CheckboxField } from "./fields";

interface Props {
  value: ProductSettings;
  onChange: (patch: Partial<ProductSettings>) => void;
}

export default function ParametresSection({ value, onChange }: Props) {
  return (
    <div className="pcms-form-grid">
      <CheckboxField label="Visible" checked={value.visible} onChange={(v) => onChange({ visible: v })} />
      <CheckboxField label="Privé" checked={value.private} onChange={(v) => onChange({ private: v })} />
      <CheckboxField label="Authentification requise" checked={value.authenticationRequired} onChange={(v) => onChange({ authenticationRequired: v })} />
    </div>
  );
}

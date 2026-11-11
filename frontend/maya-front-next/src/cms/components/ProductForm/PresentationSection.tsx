"use client";

import type { ProductPresentation } from "@/cms/types/product";
import { TextAreaField } from "./fields";

interface Props {
  value: ProductPresentation;
  onChange: (patch: Partial<ProductPresentation>) => void;
}

export default function PresentationSection({ value, onChange }: Props) {
  return (
    <>
      <TextAreaField label="Résumé" value={value.summary} onChange={(v) => onChange({ summary: v })} />
      <TextAreaField label="Présentation détaillée" value={value.detailedPresentation} onChange={(v) => onChange({ detailedPresentation: v })} />
      <TextAreaField label="Notes" value={value.notes} onChange={(v) => onChange({ notes: v })} />
      <TextAreaField label="Conseils" value={value.advice} onChange={(v) => onChange({ advice: v })} />
    </>
  );
}

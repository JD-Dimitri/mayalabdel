"use client";

import type {
  AnalysisParameter,
  AnalysisParameterStatus,
  AnalysisReportMetadata,
  DocumentAuthenticityStatus,
  ProductAnalysis,
} from "@/cms/types/product";
import { createStandardParameters } from "@/cms/data/analysisParameters";
import { CheckboxField, SelectField, TextAreaField, TextField } from "./fields";
import { serif } from "./formStyles";

interface Props {
  value: ProductAnalysis;
  onChange: (value: ProductAnalysis) => void;
}

const REPORT_FIELDS: Array<{ key: keyof AnalysisReportMetadata; label: string }> = [
  { key: "sampleNumber", label: "Numéro d’échantillon" },
  { key: "reportNumber", label: "Numéro de rapport" },
  { key: "clientReference", label: "Référence client" },
  { key: "receivedAt", label: "Date de réception" },
  { key: "analysisStartedAt", label: "Début des analyses" },
  { key: "issuedAt", label: "Date d’émission" },
  { key: "laboratory", label: "Laboratoire" },
  { key: "accreditation", label: "Accréditation" },
  { key: "signatory", label: "Signataire" },
  { key: "sampleWeight", label: "Poids de l’échantillon" },
  { key: "transportMode", label: "Mode de transport" },
];

const AUTHENTICITY_OPTIONS: Array<{ value: DocumentAuthenticityStatus; label: string }> = [
  { value: "authentic", label: "Authentique — rapport accrédité vérifié" },
  { value: "declared_fake", label: "Document déclaré factice" },
  { value: "draft", label: "Rapport préliminaire / provisoire" },
  { value: "to_verify", label: "Origine à vérifier" },
  { value: "unknown", label: "Non renseigné" },
];

const PARAMETER_STATUS_OPTIONS: Array<{ value: AnalysisParameterStatus; label: string }> = [
  { value: "confirmed", label: "Confirmé" },
  { value: "to_verify", label: "À vérifier" },
  { value: "not_measured", label: "Non mesuré" },
];

const EMPTY_PARAMETER = (): AnalysisParameter => ({
  key: `custom-${crypto.randomUUID()}`,
  label: "",
  value: "",
  uncertainty: "",
  unit: "",
  guideValue: "",
  method: "",
  compliant: null,
  status: "to_verify",
  note: "",
});

function ParameterInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="pcms-analysis-cell" style={serif}>
      <span className="pcms-analysis-mobile-label">{label}</span>
      <input
        type="text"
        className="pcms-analysis-input"
        value={value}
        aria-label={label}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

function ParameterRow({
  parameter,
  index,
  onChange,
  onRemove,
}: {
  parameter: AnalysisParameter;
  index: number;
  onChange: (patch: Partial<AnalysisParameter>) => void;
  onRemove: () => void;
}) {
  return (
    <div className="pcms-analysis-row">
      <ParameterInput label={`Libellé du paramètre ${index + 1}`} value={parameter.label} onChange={(label) => onChange({ label })} />
      <ParameterInput label={`Valeur du paramètre ${index + 1}`} value={parameter.value} onChange={(value) => onChange({ value })} />
      <ParameterInput label={`Incertitude du paramètre ${index + 1}`} value={parameter.uncertainty} onChange={(uncertainty) => onChange({ uncertainty })} />
      <ParameterInput label={`Unité du paramètre ${index + 1}`} value={parameter.unit} onChange={(unit) => onChange({ unit })} />
      <ParameterInput label={`Valeur guide du paramètre ${index + 1}`} value={parameter.guideValue} onChange={(guideValue) => onChange({ guideValue })} />
      <ParameterInput label={`Méthode du paramètre ${index + 1}`} value={parameter.method} onChange={(method) => onChange({ method })} />
      <label className="pcms-analysis-cell" style={serif}>
        <span className="pcms-analysis-mobile-label">Conformité</span>
        <select
          className="pcms-analysis-select"
          value={parameter.compliant === null ? "" : String(parameter.compliant)}
          aria-label={`Conformité du paramètre ${index + 1}`}
          onChange={(event) => onChange({
            compliant: event.target.value === "" ? null : event.target.value === "true",
          })}
        >
          <option value="">Non renseignée</option>
          <option value="true">Conforme</option>
          <option value="false">Non conforme</option>
        </select>
      </label>
      <label className="pcms-analysis-cell" style={serif}>
        <span className="pcms-analysis-mobile-label">Statut</span>
        <select
          className="pcms-analysis-select"
          value={parameter.status}
          aria-label={`Statut du paramètre ${index + 1}`}
          onChange={(event) => onChange({ status: event.target.value as AnalysisParameterStatus })}
        >
          {PARAMETER_STATUS_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </select>
      </label>
      <ParameterInput label={`Note du paramètre ${index + 1}`} value={parameter.note} onChange={(note) => onChange({ note })} />
      <div className="pcms-analysis-remove-cell">
        <button type="button" className="pcms-btn pcms-btn-danger" style={serif} onClick={onRemove}>
          Supprimer
        </button>
      </div>
    </div>
  );
}

export default function AnalysesSection({ value, onChange }: Props) {
  function updateReportMetadata(patch: Partial<AnalysisReportMetadata>) {
    onChange({ ...value, reportMetadata: { ...value.reportMetadata, ...patch } });
  }

  function updateParameter(index: number, patch: Partial<AnalysisParameter>) {
    onChange({
      ...value,
      parameters: value.parameters.map((parameter, currentIndex) =>
        currentIndex === index ? { ...parameter, ...patch } : parameter
      ),
    });
  }

  function loadStandardParameters() {
    if (value.parameters.length > 0) {
      const confirmed = window.confirm(
        "Des paramètres existent déjà. Voulez-vous les remplacer par les paramètres standards ?"
      );
      if (!confirmed) return;
    }
    onChange({ ...value, parameters: createStandardParameters() });
  }

  return (
    <div className="pcms-analysis-section">
      <div className="pcms-form-grid">
        <SelectField
          label="Statut d’authenticité du document"
          value={value.documentAuthenticityStatus}
          options={AUTHENTICITY_OPTIONS}
          onChange={(documentAuthenticityStatus) => onChange({ ...value, documentAuthenticityStatus })}
        />
      </div>

      <div className="pcms-analysis-subsection">
        <p className="pcms-analysis-subtitle" style={serif}>Métadonnées du rapport</p>
        <div className="pcms-form-grid">
          {REPORT_FIELDS.map((field) => (
            <TextField
              key={field.key}
              label={field.label}
              value={value.reportMetadata[field.key]}
              onChange={(fieldValue) => updateReportMetadata({ [field.key]: fieldValue })}
            />
          ))}
        </div>
      </div>

      <div className="pcms-analysis-subsection">
        <div className="pcms-analysis-toolbar">
          <div>
            <p className="pcms-analysis-subtitle" style={serif}>Paramètres d’analyse ({value.parameters.length})</p>
            <p className="pcms-hint" style={serif}>La conformité est saisie manuellement ; elle n’est jamais calculée depuis la valeur guide.</p>
          </div>
          <div className="pcms-actions">
            <button type="button" className="pcms-btn" style={serif} onClick={loadStandardParameters}>
              Charger les paramètres standards
            </button>
            <button type="button" className="pcms-btn pcms-btn-primary" style={serif} onClick={() => onChange({ ...value, parameters: [...value.parameters, EMPTY_PARAMETER()] })}>
              + Ajouter une ligne
            </button>
          </div>
        </div>

        {value.parameters.length === 0 ? (
          <p className="pcms-analysis-empty" style={serif}>Aucun paramètre. Chargez le jeu standard ou ajoutez une ligne manuellement.</p>
        ) : (
          <div className="pcms-analysis-table-wrap" tabIndex={0} aria-label="Tableau défilable des paramètres d’analyse">
            <div className="pcms-analysis-table">
              <div className="pcms-analysis-head" aria-hidden="true">
                <span>Libellé</span><span>Valeur</span><span>Incertitude</span><span>Unité</span>
                <span>Valeur guide</span><span>Méthode</span><span>Conformité</span><span>Statut</span>
                <span>Note</span><span>Action</span>
              </div>
              {value.parameters.map((parameter, index) => (
                <ParameterRow
                  key={parameter.key}
                  parameter={parameter}
                  index={index}
                  onChange={(patch) => updateParameter(index, patch)}
                  onRemove={() => onChange({ ...value, parameters: value.parameters.filter((_, currentIndex) => currentIndex !== index) })}
                />
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="pcms-analysis-subsection">
        <p className="pcms-analysis-subtitle" style={serif}>Analyse pollinique</p>
        <div className="pcms-form-grid">
          <CheckboxField
            label="Analyse pollinique disponible"
            checked={value.pollenAnalysis.available}
            onChange={(available) => onChange({ ...value, pollenAnalysis: { ...value.pollenAnalysis, available } })}
          />
          <TextField label="Espèce dominante" value={value.pollenAnalysis.dominantSpecies} onChange={(dominantSpecies) => onChange({ ...value, pollenAnalysis: { ...value.pollenAnalysis, dominantSpecies } })} />
          <TextField label="Pourcentage de pollen dominant" value={value.pollenAnalysis.dominantPollenPercentage} onChange={(dominantPollenPercentage) => onChange({ ...value, pollenAnalysis: { ...value.pollenAnalysis, dominantPollenPercentage } })} />
          <TextField label="Méthode" value={value.pollenAnalysis.method} onChange={(method) => onChange({ ...value, pollenAnalysis: { ...value.pollenAnalysis, method } })} placeholder="PTH04" />
        </div>
        <TextAreaField label="Note sur l’analyse pollinique" value={value.pollenAnalysis.note} onChange={(note) => onChange({ ...value, pollenAnalysis: { ...value.pollenAnalysis, note } })} />
      </div>

      <div className="pcms-analysis-subsection">
        <TextAreaField label="Notes de traçabilité" value={value.traceabilityNotes} onChange={(traceabilityNotes) => onChange({ ...value, traceabilityNotes })} />
      </div>
    </div>
  );
}

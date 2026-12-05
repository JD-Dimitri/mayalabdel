import { NextResponse } from "next/server";
import { verifyDocToken, readPdfFile, pdfFileExists } from "@/lib/eurofinsDocs";

// Seul point d'accès aux octets du PDF — le fichier réel vit dans
// private/eurofins-docs/ (hors public/, jamais servi statiquement). Le
// token (paramètre k) est signé HMAC et expire après 10 minutes, généré
// uniquement après une validation de code réussie (voir
// validateAndConsumeClientCode/validateAndConsumeProspectCode). Sans token
// valide, aucun moyen d'obtenir le document.
export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const token = searchParams.get("k");
  if (!token) {
    return NextResponse.json({ error: "Accès refusé." }, { status: 400 });
  }

  const verification = verifyDocToken(token);
  if (!verification.ok || !pdfFileExists(verification.fileName)) {
    return NextResponse.json({ error: "Lien invalide ou expiré." }, { status: 403 });
  }

  const buffer = readPdfFile(verification.fileName);
  return new NextResponse(buffer, {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      // Téléchargement seulement si le jeton a été émis pour cela (label "dl").
      "Content-Disposition": `${verification.label === "dl" && searchParams.get("dl") === "1" ? "attachment" : "inline"}; filename="analyse-eurofins.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}

import { CONGO_SECTORS, CONTENT_LANGUAGES, LOCAL_EXPRESSIONS } from "@/lib/congo-ai-context";

// gemini-2.0-flash-lite was shut down on 2026-06-01.
export const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
export const GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;

const LANGUAGE_RULES: Record<string, string> = {
  french: "Écris en français clair, tel qu'on le parle à Brazzaville.",
  french_congolese: "Écris en français familier de Brazzaville, chaleureux, avec une ou deux expressions locales au plus.",
  lingala: "Écris en lingala simple et courant ; garde en français les mots que l'on dit en français.",
  kituba: "Écris en kituba simple et courant ; garde en français les mots que l'on dit en français.",
};

/** Only known ids are accepted: nothing typed by the client reaches the system prompt. */
export function buildLocalSystemPrompt(options: {
  sector?: string;
  language?: string;
  channelType?: string;
  characterLimit?: number;
}) {
  const sector = CONGO_SECTORS.find((s) => s.id === options.sector);
  const language = CONTENT_LANGUAGES.find((l) => l.id === options.language)?.id ?? "french";
  const expressions = LOCAL_EXPRESSIONS[language];
  return [
    "Tu écris des publications pour de petites entreprises du Congo (Brazzaville, Pointe-Noire).",
    LANGUAGE_RULES[language],
    expressions && `Expressions possibles, à employer avec parcimonie : ${expressions.join(", ")}.`,
    sector && `Activité de l'entreprise : ${sector.label}.`,
    "Les prix sont en FCFA et le paiement Mobile Money (MTN, Airtel) est courant ; les clients commandent souvent par WhatsApp.",
    "N'invente jamais un prix, un numéro, une adresse ou une date : mets [prix], [numéro WhatsApp], [adresse] ou [date] à compléter.",
    options.channelType && `Réseau visé : ${options.channelType}. Adapte le ton, la longueur et les hashtags.`,
    options.characterLimit && `Reste sous ${options.characterLimit} caractères.`,
    "Réponds uniquement avec le texte de la publication, sans guillemets, titre, explication ni markdown.",
  ]
    .filter(Boolean)
    .join("\n");
}

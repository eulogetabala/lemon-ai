// Safe to import from the browser (no database access).

// ─── Credit Packs ─────────────────────────────────────────────────────────────

export type CreditPack = {
  id: string;
  name: string;
  fcfa: number;
  credits: number;
  description: string;
  popular?: boolean;
};

export const CREDIT_PACKS: CreditPack[] = [
  {
    id: "starter",
    name: "Pack Starter",
    fcfa: 1000,
    credits: 5,
    description: "Idéal pour tester",
  },
  {
    id: "standard",
    name: "Pack Standard",
    fcfa: 2000,
    credits: 12,
    description: "Pour une activité régulière",
    popular: true,
  },
  {
    id: "pro",
    name: "Pack Pro",
    fcfa: 5000,
    credits: 35,
    description: "Pour les créateurs actifs",
  },
  {
    id: "business",
    name: "Pack Business",
    fcfa: 10000,
    credits: 80,
    description: "Pour une présence maximale",
  },
];

// ─── Formatting ───────────────────────────────────────────────────────────────

export function formatFCFA(amount: number): string {
  return new Intl.NumberFormat("fr-CG", {
    style: "currency",
    currency: "XAF",
    maximumFractionDigits: 0,
  }).format(amount);
}

/**
 * Landing copy. Only describe what the product does today:
 * automatic publishing exists for LinkedIn, Facebook, Instagram and X
 * (see lib/publish-post-runner.ts).
 */
import { ChannelTypeEnum } from "@/constants/channels";
import { PLAN_CONFIGS } from "@/lib/plan-limits";

export const NAV = [
  { label: "Comment ça marche", href: "#adapter" },
  { label: "Outils", href: "#outils" },
  { label: "Veille", href: "#veille" },
  { label: "Tarifs", href: "#tarifs" },
  { label: "Questions", href: "#questions" },
];

export const LIVE_CHANNELS = [
  { type: ChannelTypeEnum.LINKEDIN, name: "LinkedIn" },
  { type: ChannelTypeEnum.FACEBOOK, name: "Facebook" },
  { type: ChannelTypeEnum.INSTAGRAM, name: "Instagram" },
  { type: ChannelTypeEnum.TWITTER, name: "X" },
];

export const UPCOMING_CHANNELS = ["Threads", "Bluesky", "YouTube", "TikTok"];

export const DRAFT =
  "nouveaux pagnes arrivés à la boutique samedi, venez tôt, les premiers motifs partent vite";

export const VERSIONS = [
  {
    type: ChannelTypeEnum.LINKEDIN,
    name: "LinkedIn",
    limit: 3000,
    text: "Samedi, une nouvelle sélection de pagnes arrive à la boutique.\n\nNous avons choisi chaque motif un par un, pour les tenues de cérémonie comme pour le quotidien.\n\nLes premiers arrivés auront le plus grand choix.",
  },
  {
    type: ChannelTypeEnum.FACEBOOK,
    name: "Facebook",
    limit: 63206,
    text: "Les nouveaux pagnes sont là samedi ! 🎉\nPassez tôt à la boutique : les plus beaux motifs ne restent pas longtemps. Qui vient ?",
  },
  {
    type: ChannelTypeEnum.INSTAGRAM,
    name: "Instagram",
    limit: 2200,
    text: "Nouveaux motifs, samedi en boutique ✨\nLequel repartira avec vous ?\n\n#Pagne #ModeAfricaine #Brazzaville",
  },
  {
    type: ChannelTypeEnum.TWITTER,
    name: "X",
    limit: 280,
    text: "Samedi : arrivage de pagnes à la boutique. Venez tôt, les premiers motifs partent vite.",
  },
];

export const WATCH = [
  { name: "Maison Lumière", network: "Instagram", rate: 6.8 },
  { name: "Votre marque", network: "Instagram", rate: 5.1, mine: true },
  { name: "Atelier Kivu", network: "Facebook", rate: 3.4 },
  { name: "Comptoir 242", network: "LinkedIn", rate: 2.2 },
];

export const PLANS = (["free", "pro", "team"] as const).map((id) => {
  const plan = PLAN_CONFIGS[id];
  return {
    id,
    name: plan.name,
    monthly: plan.monthlyPriceFCFA ?? 0,
    yearly: plan.yearlyPriceFCFA ?? 0,
    tagline: plan.description,
  };
});

export const PLAN_POINTS: Record<"free" | "pro" | "team", string[]> = {
  free: [
    "1 compte connecté",
    "10 publications programmées par mois",
    "1 concurrent suivi",
    "Analytiques de base",
    "1 espace de travail",
  ],
  pro: [
    "Comptes connectés illimités",
    "Publications programmées illimitées",
    "Assistant d’écriture et idées par IA",
    "Veille concurrentielle illimitée",
    "5 espaces de travail",
  ],
  team: [
    "Tout le plan Pro",
    "Membres avec rôles : administrateur, éditeur, lecteur",
    "Espaces de travail illimités",
    "Support dédié",
  ],
};

export const FAQ = [
  {
    q: "Sur quels réseaux KORAPULSE publie-t-il automatiquement ?",
    a: "Sur LinkedIn, Facebook (pages), Instagram (comptes professionnels) et X. La publication automatique n’est pas encore disponible pour Threads, Bluesky, YouTube et TikTok.",
  },
  {
    q: "Puis-je joindre des images ?",
    a: "Oui. X accepte jusqu’à quatre images par publication. LinkedIn, Facebook et Instagram en acceptent une pour le moment. La vidéo n’est pas encore prise en charge à la publication.",
  },
  {
    q: "L’IA publie-t-elle à ma place sans me demander ?",
    a: "Non. L’assistant rédige, reformule, raccourcit ou développe un texte dans l’éditeur. Vous relisez, puis vous choisissez la date. Seul ce que vous avez programmé part.",
  },
  {
    q: "Comment payer un abonnement ?",
    a: "Les prix sont en FCFA et le paiement passe par Sebpay, avec Mobile Money. L’abonnement annuel revient 20 % moins cher que le mensuel.",
  },
  {
    q: "Que se passe-t-il si une publication échoue ?",
    a: "Elle est rangée dans l’onglet « Échecs » de votre planning avec le message renvoyé par le réseau. Vous la corrigez et la reprogrammez.",
  },
];

// Types de secteurs congolais
export const CONGO_SECTORS = [
  { id: "restaurant", label: "Restaurant / Maquis / Cuisine", emoji: "🍽️" },
  { id: "moto_taxi", label: "Moto-taxi / Transport", emoji: "🏍️" },
  { id: "friperie", label: "Friperie / Vêtements", emoji: "👕" },
  { id: "musique", label: "Musique / Artiste", emoji: "🎵" },
  { id: "telecom", label: "Téléphonie / Accessoires", emoji: "📱" },
  { id: "beaute", label: "Coiffure / Beauté / Salon", emoji: "💇" },
  { id: "commerce", label: "Commerce général / Boutique", emoji: "🏪" },
  { id: "immobilier", label: "Immobilier / Location", emoji: "🏠" },
  { id: "education", label: "Formation / École / Cours", emoji: "📚" },
  { id: "sante", label: "Santé / Pharmacie / Clinique", emoji: "🏥" },
  { id: "evenement", label: "Événements / Fêtes", emoji: "🎉" },
  { id: "agriculture", label: "Agriculture / Produits locaux", emoji: "🌿" },
] as const;

// Langues disponibles
export const CONTENT_LANGUAGES = [
  { id: "french", label: "Français" },
  { id: "lingala", label: "Lingala" },
  { id: "kituba", label: "Kituba" },
  { id: "french_congolese", label: "Français congolais (argot)" },
] as const;

// Heures d'or Brazzaville/Kinshasa par plateforme (UTC+1)
export const CONGO_OPTIMAL_HOURS: Record<
  string,
  { morning?: string; noon?: string; evening: string; note: string }
> = {
  INSTAGRAM: {
    morning: "07h-08h",
    evening: "19h-21h",
    note: "Pics le soir après le travail",
  },
  FACEBOOK: {
    morning: "08h-09h",
    noon: "12h-13h",
    evening: "19h-22h",
    note: "3 pics par jour",
  },
  TIKTOK: {
    evening: "18h-23h",
    note: "Soirée = meilleure portée organique",
  },
  TWITTER: {
    morning: "07h-09h",
    evening: "20h-22h",
    note: "Matin pour news, soir pour engagement",
  },
  LINKEDIN: {
    morning: "08h-10h",
    noon: "12h-13h",
    evening: "17h-18h",
    note: "Heures bureau Brazzaville",
  },
  YOUTUBE: {
    evening: "19h-22h",
    note: "Après le dîner = pic de visionnage",
  },
  THREADS: {
    evening: "18h-21h",
    note: "Aligné sur Instagram",
  },
};

// Templates par secteur (3 par secteur)
export const SECTOR_TEMPLATES: Record<
  string,
  Array<{ title: string; prompt: string; tags: string[] }>
> = {
  restaurant: [
    {
      title: "Plat du jour",
      prompt:
        "Annonce le plat du jour de façon appétissante avec le prix en FCFA",
      tags: ["#BrazzoFood", "#MangerCongoLais", "#PlatDuJour"],
    },
    {
      title: "Promo week-end",
      prompt:
        "Offre spéciale week-end au restaurant, crée l'envie de venir",
      tags: ["#WeekEndBrazza", "#BonPlan", "#RestaurantBrazzaville"],
    },
    {
      title: "Témoignage client",
      prompt:
        "Post engageant demandant l'avis des clients sur l'expérience restaurant",
      tags: ["#AvisClient", "#MerciAVous", "#CuisineCongo"],
    },
  ],
  musique: [
    {
      title: "Sortie musicale",
      prompt: "Annonce la sortie d'un nouveau morceau/clip, crée le buzz",
      tags: ["#MusiqueCongoLaise", "#NouveautéMusique", "#Afrobeat"],
    },
    {
      title: "Teaser concert",
      prompt:
        "Teaser pour un concert ou événement musical à Brazzaville ou Kinshasa",
      tags: ["#ConcertBrazza", "#SoiréeMusicale", "#LiveMusic"],
    },
    {
      title: "Behind the scenes",
      prompt:
        "Post en coulisses du studio d'enregistrement, montre l'authenticité",
      tags: ["#StudioLife", "#Artiste", "#MusiqueAfricaine"],
    },
  ],
  friperie: [
    {
      title: "Nouvelles arrivées",
      prompt:
        "Annonce l'arrivée de nouveaux articles en friperie avec enthousiasme",
      tags: ["#FriperieCongoLaise", "#SecondMain", "#ModeBrazza"],
    },
    {
      title: "Promo flash",
      prompt: "Vente flash limitée dans le temps, crée l'urgence d'acheter",
      tags: ["#PromoFlash", "#BonneAffaire", "#Shopping"],
    },
    {
      title: "Look du jour",
      prompt:
        "Présentation d'une tenue complète avec le prix total en FCFA",
      tags: ["#LookDuJour", "#Styling", "#FashionCongo"],
    },
  ],
  moto_taxi: [
    {
      title: "Disponibilité",
      prompt:
        "Post de disponibilité pour les courses moto-taxi, zones couvertes",
      tags: ["#MotoTaxiBrazza", "#Transport", "#DeplacementRapide"],
    },
    {
      title: "Promo trajet",
      prompt: "Tarif spécial pour un trajet ou une zone de Brazzaville",
      tags: ["#PrixAbordable", "#MotoTaxi", "#Brazzaville"],
    },
    {
      title: "Sécurité",
      prompt:
        "Post rassurant sur la sécurité et le professionnalisme du service",
      tags: ["#SecuriteRoute", "#MotoTaxiPro", "#TransportSur"],
    },
  ],
  beaute: [
    {
      title: "Résultat coiffure",
      prompt:
        "Partage un résultat de coiffure avant/après, donne envie de prendre RDV",
      tags: ["#CoiffureBrazza", "#BeauteAfricaine", "#NaturalHair"],
    },
    {
      title: "Promo soin",
      prompt:
        "Promotion sur un soin beauté ou coiffure pour la semaine",
      tags: ["#PromoBeaute", "#Soin", "#SalonBeaute"],
    },
    {
      title: "Prise de RDV",
      prompt:
        "Invite les clients à prendre rendez-vous avec les disponibilités de la semaine",
      tags: ["#PriseDeRDV", "#Coiffure", "#SalonBrazza"],
    },
  ],
  commerce: [
    {
      title: "Produit phare",
      prompt:
        "Mets en avant le produit vedette du moment avec prix en FCFA",
      tags: ["#CommerceCongo", "#VenteLocale", "#BonneAffaire"],
    },
    {
      title: "Réassort",
      prompt: "Annonce le retour en stock d'un article populaire",
      tags: ["#EnStock", "#Disponible", "#Commerce"],
    },
    {
      title: "Contact commande",
      prompt:
        "Post encourageant les commandes avec numéro WhatsApp/téléphone",
      tags: ["#CommandeEnLigne", "#Livraison", "#ContactNous"],
    },
  ],
  telecom: [
    {
      title: "Accessoire phare",
      prompt:
        "Présente un accessoire téléphonie avec ses caractéristiques et prix FCFA",
      tags: ["#Téléphonie", "#Accessoires", "#TechCongo"],
    },
    {
      title: "Réparation express",
      prompt:
        "Service de réparation téléphone rapide, rassure sur la qualité",
      tags: ["#RéparationTel", "#Express", "#ServiceTech"],
    },
    {
      title: "Promo réseau",
      prompt:
        "Promo sur recharges ou forfaits MTN/Airtel disponibles en boutique",
      tags: ["#MTNcongo", "#Airtel", "#Recharge"],
    },
  ],
  immobilier: [
    {
      title: "Bien disponible",
      prompt:
        "Annonce un bien immobilier disponible à la location ou à la vente à Brazzaville",
      tags: ["#ImmobilierCongo", "#LocationBrazza", "#BienImmobilier"],
    },
    {
      title: "Conseils logement",
      prompt:
        "Partage un conseil pratique pour trouver un bon logement à Brazzaville",
      tags: ["#ConseilLogement", "#Immobilier", "#Brazzaville"],
    },
    {
      title: "Témoignage locataire",
      prompt:
        "Post de témoignage d'un client satisfait de son logement ou de l'agence",
      tags: ["#AvisClient", "#ImmobilierCongoLais", "#Satisfaction"],
    },
  ],
  education: [
    {
      title: "Nouvelle formation",
      prompt:
        "Annonce le lancement d'une nouvelle formation ou cours avec dates et tarifs FCFA",
      tags: ["#FormationCongo", "#Éducation", "#ApprendreEnsemble"],
    },
    {
      title: "Résultat étudiant",
      prompt:
        "Partage le succès d'un étudiant ou d'une promotion, inspire les futurs apprenants",
      tags: ["#Réussite", "#Fierté", "#Formation"],
    },
    {
      title: "Inscription ouverte",
      prompt:
        "Post d'appel à inscription pour une école ou formation, avec informations pratiques",
      tags: ["#InscriptionOuverte", "#Formation", "#École"],
    },
  ],
  sante: [
    {
      title: "Conseil santé",
      prompt:
        "Partage un conseil de santé simple et pratique adapté au contexte congolais",
      tags: ["#SantéCongo", "#ConseilSanté", "#BienÊtre"],
    },
    {
      title: "Service disponible",
      prompt:
        "Présente les services de la clinique/pharmacie disponibles cette semaine",
      tags: ["#SantéBrazza", "#Clinique", "#Pharmacie"],
    },
    {
      title: "Sensibilisation",
      prompt:
        "Post de sensibilisation sur une maladie ou problème de santé fréquent au Congo",
      tags: ["#Sensibilisation", "#SantéPublique", "#Congo"],
    },
  ],
  evenement: [
    {
      title: "Annonce événement",
      prompt:
        "Annonce un événement festif ou culturel à Brazzaville/Kinshasa avec tous les détails",
      tags: ["#ÉvénementCongo", "#SoiréeBrazza", "#FêteCongo"],
    },
    {
      title: "Compte à rebours",
      prompt:
        "Post de compte à rebours pour un événement imminent, crée l'excitation",
      tags: ["#Bientôt", "#CompteARebours", "#Événement"],
    },
    {
      title: "Après l'événement",
      prompt:
        "Post de remerciements après un événement réussi avec retour sur les moments forts",
      tags: ["#MerciÀTous", "#EventRecap", "#Brazzaville"],
    },
  ],
  agriculture: [
    {
      title: "Produit local",
      prompt:
        "Présente un produit agricole local frais disponible avec prix en FCFA",
      tags: ["#ProduitLocal", "#AgricultureCongo", "#FraisduJour"],
    },
    {
      title: "Marché hebdomadaire",
      prompt:
        "Annonce les produits disponibles au marché cette semaine",
      tags: ["#MarchéCongo", "#ProduitsLocaux", "#FraisDuMarché"],
    },
    {
      title: "Conseil agricole",
      prompt:
        "Partage un conseil pratique pour améliorer les cultures adaptées au Congo",
      tags: ["#ConseilAgri", "#AgricultureDurable", "#Congo"],
    },
  ],
};

// Expressions/mots locaux à intégrer selon la langue
export const LOCAL_EXPRESSIONS: Record<string, string[]> = {
  lingala: [
    "Mbote!",
    "Tokokanisa!",
    "Ezali malamu!",
    "Boyei malamu",
    "Nakosalisa yo",
  ],
  kituba: ["Yimbila!", "Kieto", "Bonjour tout le monde"],
  french_congolese: [
    "Frère",
    "Chef",
    "Ça dépasse",
    "C'est chaud",
    "On est ensemble",
    "Na biso",
    "Ya",
    "Djo",
  ],
};

// Jours fériés et événements Congo
export const CONGO_EVENTS = [
  { date: "01-01", name: "Jour de l'An", emoji: "🎊" },
  { date: "05-01", name: "Fête du Travail", emoji: "👷" },
  { date: "06-05", name: "Fête Nationale de la Jeunesse", emoji: "🇨🇬" },
  { date: "08-15", name: "Fête Nationale du Congo", emoji: "🇨🇬" },
  { date: "11-01", name: "Toussaint", emoji: "🙏" },
  { date: "12-25", name: "Noël", emoji: "🎄" },
];

export function getUpcomingCongoEvents(
  daysAhead = 14
): typeof CONGO_EVENTS {
  const now = new Date();
  const year = now.getFullYear();
  return CONGO_EVENTS.filter((evt) => {
    const [month, day] = evt.date.split("-").map(Number);
    const evtDate = new Date(year, month - 1, day);
    const diff =
      (evtDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24);
    return diff >= 0 && diff <= daysAhead;
  });
}

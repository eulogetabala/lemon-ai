import type { Metadata } from "next";

export const metadata: Metadata = { title: "Politique de confidentialité | KORAPULSE" };

export default function PrivacyPage() {
  return (
    <>
      <h1>Politique de confidentialité</h1>
      <p>Dernière mise à jour : 29 décembre 2026.</p>
      <p>
        KORAPULSE est un service de gestion et de programmation de publications sur les réseaux sociaux, édité par
        CODE GENESIS (SA), 1880, rue Okaye Ndolo, Nkombo, Brazzaville. Contact : <a href="mailto:connect18@gmail.com">connect18@gmail.com</a>.
      </p>

      <h2>Données que nous traitons</h2>
      <ul>
        <li>Votre compte : nom, adresse e-mail et informations de connexion.</li>
        <li>
          Les réseaux sociaux que vous connectez : identifiant, nom, photo de profil, jetons d’accès (enregistrés
          chiffrés) et statistiques que le réseau nous communique.
        </li>
        <li>Vos contenus : textes, images, idées, dates de programmation et liens des publications.</li>
        <li>
          La veille concurrentielle : les informations publiques des comptes professionnels que vous choisissez de
          suivre (nombre d’abonnés, publications, mentions « J’aime » et commentaires).
        </li>
        <li>Les paiements : forfait, montant, référence de transaction et, s’il est saisi, numéro de téléphone.</li>
      </ul>

      <h2>Pourquoi nous les utilisons</h2>
      <p>
        Uniquement pour faire fonctionner le service : publier en votre nom aux dates choisies, afficher vos
        statistiques, gérer votre forfait, vous prévenir d’un échec et assurer la sécurité du compte. Nous ne vendons
        pas vos données et nous ne les utilisons pas à des fins publicitaires.
      </p>

      <h2>Données issues de Facebook et d’Instagram</h2>
      <p>
        Les autorisations accordées à Meta servent seulement aux fonctions que vous utilisez : lister vos Pages,
        publier sur celles que vous choisissez, lire leurs statistiques et consulter les données publiques de comptes
        professionnels Instagram que vous ajoutez à la veille.
      </p>

      <h2>Prestataires</h2>
      <p>
        Nous faisons appel à Vercel (hébergement), Supabase (base de données et images), Clerk (comptes et connexion),
        Inngest (programmation des publications) et SebPay (paiements). Lorsque vous utilisez l’assistant de
        rédaction, votre demande est transmise à Google (Gemini). Les e-mails d’alerte, lorsqu’ils sont activés,
        passent par Resend. Ces prestataires peuvent traiter les données hors de la République du Congo. Les images
        que vous ajoutez à une publication sont accessibles à toute personne qui en connaît l’adresse.
      </p>

      <h2>Durée de conservation</h2>
      <p>
        Vos données sont conservées tant que votre compte existe. La déconnexion d’un réseau efface ses jetons
        d’accès. Après une demande de suppression, les données sont effacées sous 30 jours, sauf celles que la loi
        oblige à conserver, comme les justificatifs de paiement.
      </p>

      <h2>Vos droits</h2>
      <p>
        Vous pouvez demander l’accès, la correction ou la <a href="/suppression-des-donnees">suppression</a> de vos
        données en écrivant à <a href="mailto:connect18@gmail.com">connect18@gmail.com</a>.
      </p>

      <h2>Cookies</h2>
      <p>Le site utilise les cookies nécessaires à la connexion et à la sécurité.</p>

      <h2 lang="en">Summary in English</h2>
      <p lang="en">
        KORAPULSE, published by CODE GENESIS, uses account data and Facebook/Instagram data only to publish content and show
        statistics at the user’s request. We never sell this data or use it for advertising. Access tokens are stored
        encrypted. To request deletion, see the <a href="/suppression-des-donnees">data deletion instructions</a>.
      </p>
    </>
  );
}

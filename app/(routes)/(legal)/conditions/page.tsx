import type { Metadata } from "next";

export const metadata: Metadata = { title: "Conditions d’utilisation | KORAPULSE" };

export default function TermsPage() {
  return (
    <>
      <h1>Conditions d’utilisation</h1>
      <p>Dernière mise à jour : 29 décembre 2026.</p>
      <p>
        KORAPULSE est édité par la société CODE GENESIS (<a href="mailto:connect18@gmail.com">connect18@gmail.com</a>). En créant un
        compte, vous acceptez ces conditions.
      </p>

      <h2>Le service</h2>
      <p>
        KORAPULSE permet de préparer, programmer et publier des contenus sur vos réseaux sociaux et de suivre leurs
        résultats. La publication dépend aussi des réseaux concernés : ils peuvent refuser un contenu, limiter un accès
        ou modifier leur fonctionnement.
      </p>

      <h2>Votre responsabilité</h2>
      <ul>
        <li>Connecter uniquement des comptes que vous avez le droit de gérer.</li>
        <li>Publier des contenus dont vous détenez les droits et qui respectent la loi et les règles de chaque réseau.</li>
        <li>Relire les textes proposés par l’assistant avant de les publier.</li>
        <li>Garder vos accès confidentiels.</li>
      </ul>
      <p>Nous pouvons suspendre un compte utilisé pour des contenus illicites, du spam ou une atteinte au service.</p>

      <h2>Forfaits et paiements</h2>
      <p>
        Les prix sont indiqués en francs CFA avant le paiement, effectué par SebPay. Un forfait est payé pour un mois
        ou un an et n’est pas renouvelé automatiquement. Pour toute réclamation ou demande de remboursement,
        écrivez-nous.
      </p>

      <h2>Disponibilité et responsabilité</h2>
      <p>
        Nous faisons de notre mieux pour assurer le service, sans pouvoir garantir qu’il soit toujours disponible ni
        que chaque publication parte à la seconde prévue. Dans les limites permises par la loi, nous ne répondons pas
        des pertes indirectes.
      </p>

      <h2>Fin et modifications</h2>
      <p>
        Vous pouvez cesser d’utiliser le service et demander la{" "}
        <a href="/suppression-des-donnees">suppression de vos données</a> à tout moment. Nous pouvons faire évoluer ces
        conditions ; la date ci-dessus indique la version en vigueur. Elles sont régies par le droit de la République
        du Congo.
      </p>
    </>
  );
}

import type { Metadata } from "next";

export const metadata: Metadata = { title: "Suppression des données | KORAPULSE" };

export default function DataDeletionPage() {
  return (
    <>
      <h1>Suppression de vos données</h1>

      <h2>Retirer un réseau social</h2>
      <p>
        Dans KORAPULSE, ouvrez Paramètres puis déconnectez le compte : ses jetons d’accès sont effacés. Vous pouvez
        aussi retirer KORAPULSE depuis Facebook, dans Paramètres, « Intégrations professionnelles ».
      </p>

      <h2>Supprimer toutes vos données</h2>
      <p>
        Écrivez à <a href="mailto:connect18@gmail.com?subject=Suppression%20de%20mes%20donn%C3%A9es">connect18@gmail.com</a>{" "}
        depuis l’adresse de votre compte, avec l’objet « Suppression de mes données ». Nous effaçons votre compte, les
        réseaux connectés, vos publications, vos images et vos données de veille sous 30 jours, puis nous vous le
        confirmons. Les justificatifs de paiement que la loi impose de garder sont conservés le temps requis.
      </p>

      <h2 lang="en">Data deletion instructions</h2>
      <p lang="en">
        To disconnect a social account, open Settings in KORAPULSE and disconnect it. To delete all your data, email{" "}
        <a href="mailto:connect18@gmail.com?subject=Data%20deletion%20request">connect18@gmail.com</a> from your account
        address with the subject “Data deletion request”. Your account, connected networks, posts, images and
        competitor data are deleted within 30 days and we confirm by email. Payment records required by law are kept
        for the required period.
      </p>
    </>
  );
}

import Link from "next/link";

export default function LegalLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="min-h-screen bg-white text-neutral-900">
      <header className="mx-auto max-w-3xl px-5 pt-8">
        <Link href="/" className="text-lg font-extrabold">KORAPULSE</Link>
      </header>
      <main className="mx-auto max-w-3xl px-5 py-10 leading-relaxed [&_a]:underline [&_h1]:mb-2 [&_h1]:text-3xl [&_h1]:font-extrabold [&_h2]:mt-8 [&_h2]:mb-2 [&_h2]:text-xl [&_h2]:font-bold [&_li]:mt-1 [&_p]:mt-3 [&_ul]:mt-3 [&_ul]:list-disc [&_ul]:pl-6">
        {children}
      </main>
      <footer className="mx-auto flex max-w-3xl flex-wrap gap-5 border-t px-5 py-6 text-sm">
        <Link href="/confidentialite">Confidentialité</Link>
        <Link href="/conditions">Conditions d’utilisation</Link>
        <Link href="/suppression-des-donnees">Suppression des données</Link>
        <a href="mailto:connect18@gmail.com">connect18@gmail.com</a>
      </footer>
    </div>
  );
}

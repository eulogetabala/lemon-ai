import { HugeiconsIcon } from "@hugeicons/react";
import { getChannelIcon } from "@/constants/channels";
import { DRAFT, VERSIONS } from "./content";

/** One draft at the top, four strings, one version at the end of each. */
export default function Adapt() {
  return (
    <section className="kp-adapt" id="adapter">
      <h2>Une idée, quatre façons de la dire.</h2>
      <p className="kp-adapt-lead">
        Jetez la phrase comme elle vient. L’assistant la reformule, la raccourcit ou la
        développe pour chaque réseau, en respectant sa limite de caractères.
      </p>
      <figure className="kp-draft">
        <figcaption>Votre brouillon</figcaption>
        <blockquote>{DRAFT}</blockquote>
      </figure>

      <svg className="kp-fan" viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden>
        {[125, 375, 625, 875].map((x) => (
          <path key={x} d={`M500 0 C 500 60, ${x} 40, ${x} 100`} />
        ))}
      </svg>

      <ul className="kp-versions" aria-label="Exemple de versions par réseau">
        {VERSIONS.map((v) => (
          <li key={v.name} className="kp-version">
            <header>
              <HugeiconsIcon icon={getChannelIcon(v.type)} />
              <h3>{v.name}</h3>
            </header>
            <p>{v.text}</p>
            <footer>
              <b>{v.text.length}</b> sur {v.limit.toLocaleString("fr-FR")} caractères
            </footer>
          </li>
        ))}
      </ul>
    </section>
  );
}

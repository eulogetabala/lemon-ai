"use client";

import { useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { getChannelIcon } from "@/constants/channels";
import { VERSIONS } from "./content";

const NOTES = [
  { text: "Portrait d’une cliente", column: "Non classées", x: 6, y: 10, r: -6 },
  { text: "Les couleurs de la saison", column: "Non classées", x: 52, y: 4, r: 5 },
  { text: "Vidéo de l’arrivage", column: "À faire", x: 28, y: 40, r: -2 },
  { text: "Guide d’entretien du wax", column: "En cours", x: 58, y: 56, r: 7 },
  { text: "Merci aux 100 premiers", column: "Terminées", x: 8, y: 66, r: 3 },
];

const DAYS = Array.from({ length: 28 }, (_, i) => i + 1);
const PLANNED = [2, 4, 9, 11, 16, 18, 23, 25, 27];

/**
 * Product tour as a deck of full-width cards that stack while scrolling.
 * The mock screens use the labels of the real app.
 */
export default function ToolsDeck() {
  const [network, setNetwork] = useState(2);
  const version = VERSIONS[network];

  return (
    <section className="kp-tools" id="outils">
      <h2>Tout l’atelier au même endroit.</h2>

      <div className="kp-deck">
        <article className="kp-card kp-card-peach">
          <div className="kp-card-text">
            <h3>Boîte à idées</h3>
            <p>
              Notez tout, puis rangez en colonnes. En panne ? Décrivez votre activité et
              votre public, l’IA propose trois sujets.
            </p>
            <p className="kp-hint">Attrapez une note et déplacez-la.</p>
          </div>
          <ul className="kp-board">
            {NOTES.map((n) => (
              <li
                key={n.text}
                className="kp-sticky"
                style={{ left: `${n.x}%`, top: `${n.y}%`, rotate: `${n.r}deg` }}
              >
                <b>{n.text}</b>
                <small>{n.column}</small>
              </li>
            ))}
          </ul>
        </article>

        <article className="kp-card kp-card-ink">
          <div className="kp-card-text">
            <h3>Calendrier</h3>
            <p>
              Le mois d’un coup d’œil, ou en liste. Les publications en file, les
              brouillons, les publiées et les échecs ont chacun leur place.
            </p>
          </div>
          <ol className="kp-month">
            {DAYS.map((day) => (
              <li key={day} data-on={PLANNED.includes(day) || undefined}>
                {day}
              </li>
            ))}
          </ol>
        </article>

        <article className="kp-card kp-card-mist">
          <div className="kp-card-text">
            <h3>Aperçu par réseau</h3>
            <p>Voyez la publication telle qu’elle apparaîtra avant de la programmer.</p>
            <div className="kp-picker" role="group" aria-label="Réseau de l’aperçu">
              {VERSIONS.map((v, i) => (
                <button
                  key={v.name}
                  type="button"
                  aria-pressed={network === i}
                  aria-label={v.name}
                  onClick={() => setNetwork(i)}
                >
                  <HugeiconsIcon icon={getChannelIcon(v.type)} />
                </button>
              ))}
            </div>
          </div>
          <div className="kp-phone">
            <div className="kp-post" key={version.name}>
              <header>
                <i />
                <span>
                  <b>Votre boutique</b>
                  <small>Aperçu {version.name}</small>
                </span>
              </header>
              <p>{version.text}</p>
              <svg viewBox="0 0 120 80" preserveAspectRatio="xMidYMid slice" aria-hidden>
                {[0, 1, 2, 3, 4, 5].map((i) => (
                  <g key={i} transform={`translate(${(i % 3) * 40 + 20} ${i < 3 ? 20 : 60})`}>
                    <circle r="19" fill="var(--ink)" />
                    <circle r="13" fill="var(--braise)" />
                    <circle r="6" fill="var(--peche)" />
                  </g>
                ))}
              </svg>
            </div>
          </div>
        </article>

        <article className="kp-card kp-card-braise">
          <div className="kp-card-text">
            <h3>Analytiques</h3>
            <p>Audience, interactions et taux d’engagement, mois par mois.</p>
          </div>
          <figure className="kp-curve">
            <figcaption>Interactions, données d’exemple</figcaption>
            <svg viewBox="0 0 400 200" preserveAspectRatio="none" aria-hidden>
              <path d="M0 176 C 50 170, 60 130, 110 138 S 180 160, 220 110 S 300 96, 330 60 S 380 34, 400 16" />
            </svg>
            <p>
              <span>Janvier</span>
              <span>Juin</span>
            </p>
          </figure>
        </article>

        <article className="kp-card kp-card-white">
          <div className="kp-card-text">
            <h3>Équipe et espaces</h3>
            <p>
              Un espace par marque ou par client. Avec le plan Équipe, chacun reçoit le
              rôle qui lui convient.
            </p>
          </div>
          <ul className="kp-orbit">
            {[
              ["Grâce", "Administrateur"],
              ["Merveille", "Éditeur"],
              ["Prince", "Lecteur"],
            ].map(([name, role]) => (
              <li key={name}>
                <i>{name[0]}</i>
                <b>{name}</b>
                <small>{role}</small>
              </li>
            ))}
          </ul>
        </article>
      </div>
    </section>
  );
}

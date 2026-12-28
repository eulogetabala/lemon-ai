"use client";

import { useState } from "react";
import { WATCH } from "./content";

/** Competitors as blips: the closer to the centre, the higher the engagement. */
const ANGLES = [-40, 215, 70, 150];
const MAX = 8;

export default function Radar() {
  const [active, setActive] = useState(0);

  return (
    <section className="kp-watch" id="veille">
      <div>
        <h2>Gardez un œil sur le voisin.</h2>
        <p>
          Ajoutez les pages que vous suivez sur Facebook, Instagram et LinkedIn.
          KORAPULSE relève leurs publications et leur engagement, et vous exportez le
          rapport en PDF ou en PowerPoint.
        </p>
        <p className="kp-watch-key">
          Données d’exemple. Plus un point est près du centre, plus l’engagement est fort.
        </p>
        <ul>
          {WATCH.map((w, i) => (
            <li key={w.name}>
              <button
                type="button"
                aria-pressed={active === i}
                onClick={() => setActive(i)}
                onPointerEnter={() => setActive(i)}
              >
                <span>
                  <b>{w.name}</b> {w.network}
                </span>
                <strong>{w.rate.toLocaleString("fr-FR")} %</strong>
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div className="kp-radar" aria-hidden>
        <svg viewBox="-200 -200 400 400">
          {[50, 100, 150, 198].map((r) => (
            <circle key={r} r={r} className="kp-ring" />
          ))}
          <g className="kp-sweep">
            <path d="M0 0 L198 0 A198 198 0 0 0 171.5 -99 Z" />
            <line x2="198" />
          </g>
          {WATCH.map((w, i) => {
            const r = (1 - w.rate / MAX) * 190 + 20;
            const a = (ANGLES[i] * Math.PI) / 180;
            return (
              <g
                key={w.name}
                transform={`translate(${Math.cos(a) * r} ${Math.sin(a) * r})`}
                className="kp-blip"
                data-active={active === i || undefined}
                data-mine={w.mine || undefined}
              >
                <circle r="9" />
                <text y="-18">{w.name}</text>
              </g>
            );
          })}
        </svg>
      </div>
    </section>
  );
}

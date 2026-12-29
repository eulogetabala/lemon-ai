"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { useAuth, UserButton } from "@clerk/nextjs";
import { HugeiconsIcon } from "@hugeicons/react";
import { Check, Menu, Plus, X } from "lucide-react";
import Logo from "@/components/logo";
import { getChannelIcon } from "@/constants/channels";
import Hero from "./_components/hero";
import StringsStage from "./_components/strings-stage";
import Adapt from "./_components/adapt";
import ToolsDeck from "./_components/tools-deck";
import Radar from "./_components/radar";
import { useLandingMotion } from "./_components/use-landing-motion";
import {
  FAQ,
  LIVE_CHANNELS,
  NAV,
  PLANS,
  PLAN_POINTS,
  UPCOMING_CHANNELS,
} from "./_components/content";

const fcfa = (n: number) => n.toLocaleString("fr-FR");

export default function LandingPage() {
  const root = useRef<HTMLDivElement>(null);
  const { isSignedIn } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [yearly, setYearly] = useState(false);
  useLandingMotion(root);

  const cta = isSignedIn ? "/dashboard" : "/sign-up";
  const ctaLabel = isSignedIn ? "Ouvrir mon tableau de bord" : "Créer un compte gratuit";

  return (
    <div ref={root}>
      <header className="kp-nav">
        <Link href="/" aria-label="KORAPULSE, accueil">
          <Logo theme="light" />
        </Link>
        <nav aria-label="Sections">
          {NAV.map((item) => (
            <a key={item.href} href={item.href}>
              {item.label}
            </a>
          ))}
        </nav>
        <div className="kp-nav-actions">
          {isSignedIn ? (
            <UserButton />
          ) : (
            <Link href="/sign-in" className="kp-nav-signin">
              Se connecter
            </Link>
          )}
          <Link href={cta} className="kp-btn kp-btn-small">
            {isSignedIn ? "Tableau de bord" : "Essayer"}
          </Link>
          <button
            type="button"
            className="kp-burger"
            aria-expanded={menuOpen}
            aria-label={menuOpen ? "Fermer le menu" : "Ouvrir le menu"}
            onClick={() => setMenuOpen((v) => !v)}
          >
            {menuOpen ? <X /> : <Menu />}
          </button>
        </div>
        {menuOpen && (
          <div className="kp-menu">
            {NAV.map((item) => (
              <a key={item.href} href={item.href} onClick={() => setMenuOpen(false)}>
                {item.label}
              </a>
            ))}
            {!isSignedIn && <Link href="/sign-in">Se connecter</Link>}
          </div>
        )}
      </header>

      <main>
        <Hero href={cta} label={ctaLabel} />

        <section className="kp-week" aria-labelledby="kp-week-title">
          <h2 id="kp-week-title">La semaine, corde par corde.</h2>
          <StringsStage />
        </section>

        <Adapt />
        <ToolsDeck />
        <Radar />

        <section className="kp-channels" aria-labelledby="kp-channels-title">
          <h2 id="kp-channels-title">Ce qui se publie aujourd’hui</h2>
          <div className="kp-ribbons" aria-hidden>
            <div className="kp-ribbon">
              <p className="kp-marquee-row">
                {[...LIVE_CHANNELS, ...LIVE_CHANNELS, ...LIVE_CHANNELS].map((c, i) => (
                  <span key={i}>
                    <HugeiconsIcon icon={getChannelIcon(c.type)} />
                    {c.name}
                  </span>
                ))}
              </p>
            </div>
            <div className="kp-ribbon kp-ribbon-soon">
              <p className="kp-marquee-row">
                {Array.from({ length: 4 }, () => UPCOMING_CHANNELS)
                  .flat()
                  .map((name, i) => (
                    <span key={i}>{name} pas encore</span>
                  ))}
              </p>
            </div>
          </div>
          <p className="kp-channels-note">
            Publication automatique sur {LIVE_CHANNELS.map((c) => c.name).join(", ")}. Pas
            encore sur {UPCOMING_CHANNELS.join(", ")}.
          </p>
        </section>

        <section className="kp-pricing" id="tarifs">
          <div className="kp-pricing-head">
            <h2>Des prix en FCFA, payables par Mobile Money.</h2>
            <div className="kp-switch" role="group" aria-label="Période de facturation">
              <button type="button" aria-pressed={!yearly} onClick={() => setYearly(false)}>
                Au mois
              </button>
              <button type="button" aria-pressed={yearly} onClick={() => setYearly(true)}>
                À l’année, −20 %
              </button>
            </div>
          </div>
          <div className="kp-plans">
            {PLANS.map((plan) => (
              <article key={plan.id} className="kp-plan" data-featured={plan.id === "pro" || undefined}>
                <div className="kp-stub">
                  <h3>{plan.name}</h3>
                  <p className="kp-price">
                    <strong>{fcfa(yearly ? plan.yearly : plan.monthly)}</strong>
                    <span>FCFA par mois{yearly && plan.monthly > 0 ? ", facturé à l’année" : ""}</span>
                  </p>
                </div>
                <p>{plan.tagline}</p>
                <ul>
                  {PLAN_POINTS[plan.id].map((point) => (
                    <li key={point}>
                      <Check aria-hidden />
                      {point}
                    </li>
                  ))}
                </ul>
                <Link
                  href={isSignedIn ? "/billing" : "/sign-up"}
                  className={plan.id === "pro" ? "kp-btn" : "kp-btn kp-btn-line"}
                >
                  {plan.id === "free" ? "Commencer gratuitement" : `Choisir ${plan.name}`}
                </Link>
              </article>
            ))}
          </div>
        </section>

        <section className="kp-faq" id="questions">
          <h2>Avant de vous lancer</h2>
          <div>
            {FAQ.map((item) => (
              <details key={item.q} name="faq">
                <summary>
                  {item.q}
                  <Plus aria-hidden />
                </summary>
                <p>{item.a}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="kp-final">
          <h2>Lundi, programmez. Le reste de la semaine, travaillez.</h2>
          <Link href={cta} className="kp-btn kp-btn-accent">
            {ctaLabel}
          </Link>
          <p className="kp-wordmark" aria-hidden>
            {[..."KORAPULSE"].map((letter, i) => (
              <span key={i}>{letter}</span>
            ))}
          </p>
        </section>
      </main>

      <footer className="kp-footer">
        <Logo theme="dark" />
        <nav aria-label="Pied de page">
          {NAV.map((item) => (
            <a key={item.href} href={item.href}>
              {item.label}
            </a>
          ))}
          <Link href="/sign-in">Se connecter</Link>
          <Link href="/confidentialite">Confidentialité</Link>
          <Link href="/conditions">Conditions</Link>
          <Link href="/suppression-des-donnees">Suppression des données</Link>
        </nav>
        <p>© {new Date().getFullYear()} KORAPULSE, un produit de CODE GENESIS</p>
      </footer>
    </div>
  );
}

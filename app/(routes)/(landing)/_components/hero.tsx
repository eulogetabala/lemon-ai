"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { HugeiconsIcon } from "@hugeicons/react";
import { getChannelIcon } from "@/constants/channels";
import { LIVE_CHANNELS } from "./content";

const POSTS = [
  { text: "Les nouveaux pagnes sont en boutique.", when: "lundi à 09:00" },
  { text: "Samedi, venez choisir votre motif.", when: "mardi à 12:00" },
  { text: "Nouveaux motifs ✨", when: "jeudi à 19:00" },
  { text: "Arrivage ce week-end.", when: "vendredi à 18:00" },
];

/**
 * A shop owner and her phone. One by one, scheduled posts leave the phone along
 * a string and go online. Positions are percentages of the picture itself.
 */
export default function Hero({ href, label }: { href: string; label: string }) {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.from(".kp-hero-img", { scale: 1.14, duration: 2.4, ease: "power3.out" });
        gsap.from(".kp-hero h1 span", {
          "--wdth": 50,
          yPercent: 40,
          opacity: 0,
          duration: 1.3,
          stagger: 0.12,
          ease: "expo.out",
        });
        gsap.from(".kp-hero-sub, .kp-hero-actions", {
          y: 24,
          opacity: 0,
          delay: 0.5,
          duration: 0.8,
          stagger: 0.1,
        });

        const cards = gsap.utils.toArray<HTMLElement>(".kp-flying");
        gsap.set(cards, { autoAlpha: 0 });
        const loop = gsap.timeline({ repeat: -1, delay: 1.4 });
        cards.forEach((card) => {
          const status = card.querySelectorAll("small");
          loop
            .set(status[0], { display: "block" })
            .set(status[1], { display: "none" })
            .fromTo(
              ".kp-thread path",
              { strokeDashoffset: 1 },
              { strokeDashoffset: 0, duration: 0.6, ease: "power2.inOut" },
            )
            .fromTo(
              card,
              { autoAlpha: 0, scale: 0.6, y: 30 },
              { autoAlpha: 1, scale: 1, y: 0, duration: 0.6, ease: "back.out(1.7)" },
              "-=0.15",
            )
            .set(status[0], { display: "none" }, "+=0.9")
            .set(status[1], { display: "block" })
            .fromTo(card, { scale: 1.07 }, { scale: 1, duration: 0.4, immediateRender: false })
            .to(card, { autoAlpha: 0, y: -50, duration: 0.45, ease: "power2.in" }, "+=1.3")
            .to(".kp-thread path", { strokeDashoffset: -1, duration: 0.45 }, "<");
        });

        // The picture trails behind as the page scrolls away.
        gsap.to(".kp-hero-art", {
          yPercent: 12,
          ease: "none",
          scrollTrigger: {
            trigger: root.current,
            start: "top top+=72",
            end: "bottom top",
            scrub: true,
          },
        });
      });
      return () => mm.revert();
    },
    { scope: root },
  );

  return (
    <section className="kp-hero" ref={root}>
      <div className="kp-hero-view">
        <div className="kp-hero-art">
          <Image
            className="kp-hero-img"
            src="/images/landing-hero.jpg"
            alt="Illustration d’une commerçante qui consulte son téléphone dans sa boutique de pagnes"
            fill
            preload
            sizes="(max-width: 899px) 200vw, 100vw"
          />
          <svg className="kp-thread" viewBox="0 0 1536 1024" aria-hidden>
            <path pathLength={1} d="M 960 590 C 900 540, 880 720, 790 690" />
          </svg>
          <ul aria-label="Exemples de publications programmées">
            {LIVE_CHANNELS.map((channel, i) => (
              <li key={channel.name} className="kp-flying">
                <header>
                  <HugeiconsIcon icon={getChannelIcon(channel.type)} />
                  <b>{channel.name}</b>
                </header>
                <p>{POSTS[i].text}</p>
                <small>Programmée {POSTS[i].when}</small>
                <small>Publiée {POSTS[i].when}</small>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="kp-hero-copy">
        <h1>
          <span>Préparez lundi.</span>
          <span>Publiez toute</span>
          <span>la semaine.</span>
        </h1>
        <p className="kp-hero-sub">
          Vos publications LinkedIn, Facebook, Instagram et X, en ligne à l’heure choisie.
        </p>
        <div className="kp-hero-actions">
          <Link href={href} className="kp-btn kp-btn-accent">
            {label}
          </Link>
        </div>
      </div>
    </section>
  );
}

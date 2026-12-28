"use client";

import type { RefObject } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { Draggable } from "gsap/Draggable";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(ScrollTrigger, Draggable, useGSAP);

export function useLandingMotion(root: RefObject<HTMLDivElement | null>) {
  useGSAP(
    () => {
      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        // Network names run along the two crossed ribbons.
        gsap.utils.toArray<HTMLElement>(".kp-marquee-row").forEach((row, i) => {
          gsap.fromTo(
            row,
            { xPercent: i % 2 ? -30 : 0 },
            {
              xPercent: i % 2 ? 0 : -30,
              ease: "none",
              scrollTrigger: {
                trigger: ".kp-ribbons",
                start: "top bottom",
                end: "bottom top",
                scrub: 0.6,
              },
            },
          );
        });

        gsap.from(".kp-curve path", {
          clipPath: "inset(-10% 100% -10% 0)",
          ease: "none",
          scrollTrigger: {
            trigger: ".kp-curve",
            start: "top bottom",
            end: "top 65%",
            scrub: true,
          },
        });

        gsap.from(".kp-plan", {
          y: 90,
          rotate: (i) => [-7, 4, 8][i],
          duration: 1,
          stagger: 0.12,
          ease: "back.out(1.4)",
          clearProps: "transform",
          scrollTrigger: { trigger: ".kp-plans", start: "top 80%" },
        });

        gsap.from(".kp-wordmark span", {
          yPercent: 100,
          stagger: 0.05,
          ease: "back.out(2)",
          scrollTrigger: {
            trigger: ".kp-wordmark",
            start: "top bottom",
            end: "bottom bottom",
            scrub: 0.5,
          },
        });
      });

      // Idea notes can be picked up and moved (mouse only, so touch still scrolls).
      mm.add("(pointer: fine)", () => {
        const notes = Draggable.create(".kp-sticky", { bounds: ".kp-board" });
        return () => notes.forEach((note) => note.kill());
      });

      // One idea travels down four strings into four versions.
      const adapt = (pin: boolean) => {
        const deal = gsap.timeline({
          scrollTrigger: {
            trigger: ".kp-adapt",
            start: pin ? "top top" : "top 70%",
            end: pin ? "+=1200" : "center 40%",
            pin,
            scrub: 0.5,
          },
        });
        deal
          .from(".kp-fan", { clipPath: "inset(0 0 100% 0)", ease: "none" })
          .from(".kp-version", {
            y: 70,
            opacity: 0,
            rotate: (i) => [-8, -3, 3, 8][i],
            stagger: 0.25,
          })
          .to({}, { duration: 0.4 });
      };
      const motion = "(prefers-reduced-motion: no-preference)";
      mm.add(`(min-width: 960px) and (min-height: 800px) and ${motion}`, () => adapt(true));
      mm.add(`(min-width: 960px) and (max-height: 799px) and ${motion}`, () => adapt(false));

      // Earlier tool cards recede as the next one lands on the deck.
      mm.add(`(min-width: 960px) and (min-height: 640px) and ${motion}`, () => {
        const cards = gsap.utils.toArray<HTMLElement>(".kp-card");
        cards.slice(0, -1).forEach((card, i) => {
          gsap.to(card, {
            scale: 1 - (cards.length - 1 - i) * 0.025,
            ease: "none",
            scrollTrigger: {
              trigger: cards[i + 1],
              start: "top bottom",
              end: "top 25%",
              scrub: true,
            },
          });
        });
      });

      return () => mm.revert();
    },
    { scope: root },
  );
}

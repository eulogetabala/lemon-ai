"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Pause, Play, Volume2, VolumeX } from "lucide-react";
import { ChannelTypeEnum, getChannelIcon } from "@/constants/channels";

/**
 * The hero instrument: each network that publishes automatically is a string,
 * each scheduled post is a note on it. The playhead crosses the week and every
 * note it reaches is "published". Visitors can also pluck the strings.
 */

const STRINGS = [
  { type: ChannelTypeEnum.LINKEDIN, name: "LinkedIn", hz: 220 },
  { type: ChannelTypeEnum.FACEBOOK, name: "Facebook", hz: 293.66 },
  { type: ChannelTypeEnum.INSTAGRAM, name: "Instagram", hz: 329.63 },
  { type: ChannelTypeEnum.TWITTER, name: "X", hz: 440 },
];

/** x = position in the week, 0 (Monday) → 1 (Friday evening). */
const NOTES = [
  { s: 0, x: 0.1, when: "lun. 09:00", title: "Coulisses de l’atelier" },
  { s: 2, x: 0.24, when: "lun. 19:00", title: "Nouvelle collection" },
  { s: 3, x: 0.38, when: "mar. 20:00", title: "Fil : 3 conseils" },
  { s: 1, x: 0.5, when: "mer. 12:00", title: "Offre du jour" },
  { s: 0, x: 0.64, when: "jeu. 08:30", title: "Étude de cas" },
  { s: 2, x: 0.76, when: "jeu. 19:30", title: "Avant / après" },
  { s: 1, x: 0.9, when: "ven. 18:00", title: "Programme du week-end" },
];

const DAYS = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi"];
const LOOP_SECONDS = 16;
const W = 1000;
const ROW = 88;

const REDUCED = "(prefers-reduced-motion: reduce)";
const subscribeMotion = (onChange: () => void) => {
  const query = window.matchMedia(REDUCED);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
};

type Vibration = { amp: number; at: number; t: number };

export default function StringsStage() {
  const stageRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const headRef = useRef<HTMLDivElement>(null);
  const pathRefs = useRef<(SVGPathElement | null)[]>([]);
  const noteRefs = useRef<(HTMLLIElement | null)[]>([]);
  const audioRef = useRef<AudioContext | null>(null);
  const soundRef = useRef(false);
  const playingRef = useRef(true);

  const [sound, setSound] = useState(false);
  const [playing, setPlaying] = useState(true);
  const reduced = useSyncExternalStore(
    subscribeMotion,
    () => window.matchMedia(REDUCED).matches,
    () => false,
  );

  useEffect(() => {
    soundRef.current = sound;
    playingRef.current = playing;
  }, [sound, playing]);

  useEffect(() => {
    const stage = stageRef.current;
    const track = trackRef.current;
    if (!stage || !track) return;
    if (reduced) return;

    const vib: Vibration[] = STRINGS.map(() => ({ amp: 0, at: 0.5, t: 0 }));
    let head = 0;
    let last = performance.now();
    let frame = 0;
    let visible = true;

    const tone = (hz: number, level: number) => {
      const ctx = audioRef.current;
      if (!ctx || !soundRef.current) return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.value = hz;
      gain.gain.setValueAtTime(level, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 1.1);
      osc.connect(gain).connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 1.15);
    };

    const pluck = (s: number, at: number, amp: number) => {
      vib[s] = { amp, at: Math.min(0.96, Math.max(0.04, at)), t: 0 };
      tone(STRINGS[s].hz, 0.05 + Math.min(Math.abs(amp), 30) / 600);
    };

    const offsetAt = (v: Vibration, x: number) => {
      const envelope = x < v.at ? x / v.at : (1 - x) / (1 - v.at);
      return v.amp * Math.cos(v.t * 38) * envelope;
    };

    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!visible) return;

      if (playingRef.current) {
        const next = head + dt / LOOP_SECONDS;
        NOTES.forEach((n, i) => {
          if (head < n.x && next >= n.x) {
            pluck(n.s, n.x, 18);
            noteRefs.current[i]?.setAttribute("data-sent", "true");
          }
        });
        head = next;
        if (head >= 1.04) {
          head = 0;
          noteRefs.current.forEach((el) => el?.removeAttribute("data-sent"));
        }
      }
      if (headRef.current) {
        headRef.current.style.transform = `translateX(${Math.min(head, 1) * track.clientWidth}px)`;
      }

      vib.forEach((v, s) => {
        v.t += dt;
        v.amp *= Math.exp(-dt * 2.6);
        if (Math.abs(v.amp) < 0.15) v.amp = 0;
        const mid = ROW / 2;
        const bend = v.amp * Math.cos(v.t * 38);
        // A quadratic curve peaks at half its control offset, hence bend * 2.
        pathRefs.current[s]?.setAttribute(
          "d",
          `M0 ${mid} Q ${v.at * W} ${mid + bend * 2} ${W} ${mid}`,
        );
      });

      NOTES.forEach((n, i) => {
        const el = noteRefs.current[i];
        if (el) el.style.setProperty("--dy", `${offsetAt(vib[n.s], n.x)}px`);
      });
    };
    frame = requestAnimationFrame(tick);

    // Crossing a string with the pointer plucks it.
    let prev: { x: number; y: number } | null = null;
    const onMove = (e: PointerEvent) => {
      const box = track.getBoundingClientRect();
      const point = { x: e.clientX - box.left, y: e.clientY - box.top };
      if (prev) {
        STRINGS.forEach((_, s) => {
          const line = s * ROW + ROW / 2;
          if ((prev!.y - line) * (point.y - line) < 0) {
            const speed = point.y - prev!.y;
            pluck(
              s,
              point.x / box.width,
              Math.sign(speed) * Math.min(30, 8 + Math.abs(speed)),
            );
          }
        });
      }
      prev = point;
    };
    const onLeave = () => {
      prev = null;
    };
    const onDown = (e: PointerEvent) => {
      const box = track.getBoundingClientRect();
      const s = Math.floor((e.clientY - box.top) / ROW);
      if (STRINGS[s]) pluck(s, (e.clientX - box.left) / box.width, 24);
    };
    track.addEventListener("pointermove", onMove);
    track.addEventListener("pointerleave", onLeave);
    track.addEventListener("pointerdown", onDown);

    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
    });
    io.observe(stage);

    return () => {
      cancelAnimationFrame(frame);
      io.disconnect();
      track.removeEventListener("pointermove", onMove);
      track.removeEventListener("pointerleave", onLeave);
      track.removeEventListener("pointerdown", onDown);
      audioRef.current?.close();
      audioRef.current = null;
    };
  }, [reduced]);

  const toggleSound = () => {
    if (!audioRef.current) audioRef.current = new AudioContext();
    audioRef.current.resume();
    setSound((v) => !v);
  };

  return (
    <div className="kp-stage" ref={stageRef}>
      <div className="kp-stage-bar">
        <p>
          Exemple d’une semaine programmée
          {!reduced && <span>. Effleurez les cordes.</span>}
        </p>
        {!reduced && (
          <div className="kp-stage-controls">
            <button type="button" onClick={() => setPlaying((v) => !v)}>
              {playing ? <Pause /> : <Play />}
              <span>{playing ? "Pause" : "Lecture"}</span>
            </button>
            <button type="button" onClick={toggleSound} aria-pressed={sound}>
              {sound ? <Volume2 /> : <VolumeX />}
              <span>{sound ? "Son activé" : "Activer le son"}</span>
            </button>
          </div>
        )}
      </div>

      <div className="kp-stage-grid">
        <div className="kp-stage-days" aria-hidden>
          {DAYS.map((day) => (
            <span key={day}>
              <b>{day}</b>
              <abbr>{day.slice(0, 3)}</abbr>
            </span>
          ))}
        </div>

        <ul className="kp-stage-names" aria-label="Réseaux">
          {STRINGS.map((s) => (
            <li key={s.name}>
              <HugeiconsIcon icon={getChannelIcon(s.type)} />
              <span>{s.name}</span>
            </li>
          ))}
        </ul>

        <div className="kp-track" ref={trackRef}>
          {STRINGS.map((s, i) => (
            <svg
              key={s.name}
              viewBox={`0 0 ${W} ${ROW}`}
              preserveAspectRatio="none"
              aria-hidden
              style={{ top: i * ROW }}
            >
              <path
                ref={(el) => {
                  pathRefs.current[i] = el;
                }}
                d={`M0 ${ROW / 2} L ${W} ${ROW / 2}`}
                style={{ strokeWidth: 3.4 - i * 0.6 }}
              />
            </svg>
          ))}
          {!reduced && <div className="kp-head" ref={headRef} aria-hidden />}
          <ul aria-label="Publications de l’exemple">
            {NOTES.map((n, i) => (
              <li
                key={n.title}
                ref={(el) => {
                  noteRefs.current[i] = el;
                }}
                className="kp-note"
                style={{ left: `${n.x * 100}%`, top: n.s * ROW + ROW / 2 }}
              >
                <b>{n.title}</b>
                <small>
                  {n.when}
                  <em>publié</em>
                </small>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import {
  addDays,
  differenceInMinutes,
  endOfWeek,
  format,
  isSameDay,
  isToday,
  startOfWeek,
} from "date-fns";
import { fr } from "date-fns/locale";
import { HugeiconsIcon } from "@hugeicons/react";
import { AlertTriangle, ArrowUpRight, Lightbulb, PenLine, Plus, ScanSearch } from "lucide-react";
import { getChannelIcon } from "@/constants/channels";
import { getUpcomingCongoEvents } from "@/lib/congo-ai-context";
import { normalizeSocialPostText } from "@/lib/rich-text";
import { cn } from "@/lib/utils";
import type { ConnectedAccountType } from "@/types/channel.type";
import type { PostType } from "@/types/post.type";

const DISPLAY = "font-[family-name:var(--kp-display)] font-extrabold";

const STATUS = {
  published: { label: "publiées", dot: "bg-ink text-white", stroke: "stroke-ink" },
  queue: { label: "programmées", dot: "bg-lemon text-ink", stroke: "stroke-lemon" },
  draft: { label: "brouillons", dot: "bg-mist text-mute ring-1 ring-hairline", stroke: "stroke-sage" },
  failed: { label: "en échec", dot: "bg-destructive text-white", stroke: "stroke-destructive" },
} as const;
type Status = keyof typeof STATUS;
const statusOf = (post: PostType): Status =>
  post.status in STATUS ? (post.status as Status) : "draft";

const text = (post: PostType) => normalizeSocialPostText(post.content || "") || "Sans texte";

function until(date: Date, now: Date) {
  const minutes = Math.max(0, differenceInMinutes(date, now));
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  if (days) return `${days} j ${hours} h`;
  if (hours) return `${hours} h ${String(minutes % 60).padStart(2, "0")}`;
  return `${minutes} min`;
}

export default function HomeRecap({
  name,
  accounts,
  posts,
  onCreate,
}: {
  name?: string | null;
  accounts: ConnectedAccountType[];
  posts: PostType[];
  onCreate: (date?: Date, draft?: string) => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(timer);
  }, []);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        // An empty week has no ring, no bead and no wave: animate only what exists.
        const has = (selector: string) => Boolean(root.current?.querySelector(selector));
        gsap.from("[data-tile]", { y: 30, opacity: 0, duration: 0.7, stagger: 0.09, ease: "power3.out", clearProps: "all" });
        gsap.utils.toArray<HTMLElement>("[data-count]").forEach((el) => {
          const value = Number(el.dataset.count);
          const counter = { n: 0 };
          gsap.to(counter, {
            n: value,
            duration: 1.3,
            delay: 0.3,
            ease: "power2.out",
            onUpdate: () => {
              el.textContent = String(Math.round(counter.n));
            },
          });
        });
        if (has("[data-arc]")) gsap.from("[data-arc]", { strokeDasharray: "0 100", duration: 1.2, delay: 0.35, stagger: 0.12, ease: "power2.inOut" });
        if (has("[data-bead]")) gsap.from("[data-bead]", { scale: 0, duration: 0.5, delay: 0.6, stagger: 0.07, ease: "back.out(2.5)", clearProps: "transform" });
        if (has("[data-wave]")) gsap.fromTo("[data-wave]", { strokeDashoffset: 1 }, { strokeDashoffset: -1, duration: 3.2, repeat: -1, ease: "none" });
      });
      return () => mm.revert();
    },
    { scope: root },
  );

  const monday = startOfWeek(now, { weekStartsOn: 1 });
  const sunday = endOfWeek(now, { weekStartsOn: 1 });
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const week = posts.filter((p) => {
    const d = new Date(p.scheduled_at);
    return d >= monday && d <= sunday;
  });
  const count = (status: Status) => week.filter((p) => statusOf(p) === status).length;
  const upcoming = posts
    .filter((p) => p.status === "queue" && new Date(p.scheduled_at) >= now)
    .sort((a, b) => +new Date(a.scheduled_at) - +new Date(b.scheduled_at));
  const next = upcoming[0];
  const failed = posts.filter((p) => p.status === "failed");
  const accountOf = (post: PostType) => accounts.find((a) => a.id === post.user_channel_id);
  const iconOf = (post: PostType) => {
    const type = accountOf(post)?.type ?? (post.user_channels?.channel_types?.type?.toUpperCase() as ConnectedAccountType["type"]);
    return getChannelIcon(type);
  };

  const moments = getUpcomingCongoEvents(45, now).slice(0, 3);

  // Ring segments, as percentages of this week's posts.
  const arcs = (Object.keys(STATUS) as Status[]).reduce<{ status: Status; size: number; start: number }[]>(
    (list, status) => {
      const size = week.length ? (count(status) / week.length) * 100 : 0;
      const last = list.at(-1);
      return [...list, { status, size, start: last ? last.start + last.size : 0 }];
    },
    [],
  );

  return (
    <div ref={root} className="flex flex-col gap-4 pb-10">
      <header className="mb-2">
        <h1 className="text-3xl font-extrabold sm:text-4xl">Bonjour{name ? ` ${name}` : ""}</h1>
        <p className="mt-1 text-mute first-letter:capitalize">{format(now, "EEEE d MMMM", { locale: fr })}</p>
      </header>

      <div className="grid gap-4 lg:grid-cols-12">
        {/* Next publication */}
        <section data-tile className="relative flex min-h-72 flex-col overflow-hidden rounded-[2rem] bg-ink p-6 text-white sm:p-8 lg:col-span-7">
          <svg aria-hidden viewBox="0 0 800 80" preserveAspectRatio="none" className="pointer-events-none absolute inset-x-0 top-24 h-20 w-full">
            <path d="M0 40 H470 C500 40 505 8 525 8 S555 72 575 72 S600 24 620 40 H800" fill="none" className="stroke-white/10" strokeWidth="2" />
            <path data-wave pathLength={1} d="M0 40 H470 C500 40 505 8 525 8 S555 72 575 72 S600 24 620 40 H800" fill="none" className="stroke-lemon" strokeWidth="3" strokeLinecap="round" style={{ strokeDasharray: "0.18 1.82", strokeDashoffset: -0.4 }} />
          </svg>
          {next ? (
            <>
              <p className="relative text-white/60">Prochaine publication dans</p>
              <p className={cn(DISPLAY, "relative text-6xl tabular-nums sm:text-7xl")}>
                {until(new Date(next.scheduled_at), now)}
              </p>
              <Link href="/schedule" className="relative mt-auto flex items-center gap-4 rounded-2xl bg-white p-4 text-ink transition-transform hover:-translate-y-1">
                <span className="grid size-12 shrink-0 place-items-center rounded-full bg-lemon">
                  {iconOf(next) && <HugeiconsIcon icon={iconOf(next)!} className="size-6" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-2 font-medium">{text(next)}</span>
                  <span className="text-sm text-mute">
                    {format(new Date(next.scheduled_at), "EEEE d 'à' HH:mm", { locale: fr })}
                    {accountOf(next)?.handle ? `, ${accountOf(next)!.handle}` : ""}
                  </span>
                </span>
                <ArrowUpRight className="size-5 shrink-0" />
              </Link>
            </>
          ) : (
            <>
              <p className={cn(DISPLAY, "relative max-w-md text-4xl")}>Rien ne part pour l’instant.</p>
              <p className="relative mt-3 max-w-sm text-white/60">Programmez une publication, son compte à rebours s’affichera ici.</p>
              <button type="button" onClick={() => onCreate()} className="relative mt-auto self-start rounded-full bg-lemon px-6 py-3 font-semibold text-ink">
                Programmer une publication
              </button>
            </>
          )}
        </section>

        {/* Week summary ring */}
        <section data-tile className="flex flex-wrap items-center justify-center gap-6 rounded-[2rem] bg-white p-6 sm:p-8 lg:col-span-5">
          <div className="relative size-44 shrink-0">
            <svg viewBox="0 0 40 40" className="size-full -rotate-90" aria-hidden>
              <circle cx="20" cy="20" r="16" fill="none" className="stroke-mist" strokeWidth="6" />
              {arcs.filter((a) => a.size > 0).map((a) => (
                <circle key={a.status} data-arc cx="20" cy="20" r="16" fill="none" pathLength={100} strokeWidth="6" className={STATUS[a.status].stroke} strokeDasharray={`${a.size} 100`} strokeDashoffset={-a.start} />
              ))}
            </svg>
            <div className="absolute inset-0 grid place-content-center text-center">
              <span data-count={week.length} className={cn(DISPLAY, "text-5xl leading-none tabular-nums")}>{week.length}</span>
              <span className="text-sm text-mute">cette semaine</span>
            </div>
          </div>
          <ul className="min-w-40 flex-1 space-y-3">
            {(Object.keys(STATUS) as Status[]).map((status) => (
              <li key={status} className="flex items-center gap-3">
                <span className={cn("size-3 rounded-full", STATUS[status].dot)} />
                <span className="flex-1">{STATUS[status].label.replace(/^./, (c) => c.toUpperCase())}</span>
                <b data-count={count(status)} className="text-lg tabular-nums">{count(status)}</b>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* Rhythm of the week: one column per day, one bead per post */}
      <section data-tile aria-labelledby="rhythm" className="rounded-[2rem] bg-white p-5 sm:p-8">
        <div className="mb-5 flex flex-wrap items-baseline justify-between gap-3">
          <h2 id="rhythm" className="text-xl font-bold">Le rythme de la semaine</h2>
          <Link href="/schedule" className="text-sm font-semibold underline decoration-lemon decoration-2 underline-offset-4">
            Ouvrir le calendrier
          </Link>
        </div>
        <ol className="grid grid-cols-7 gap-1.5 sm:gap-3">
          {days.map((day) => {
            const list = week
              .filter((p) => isSameDay(new Date(p.scheduled_at), day))
              .sort((a, b) => +new Date(a.scheduled_at) - +new Date(b.scheduled_at));
            const today = isToday(day);
            return (
              <li key={day.toISOString()} className={cn("flex min-h-56 flex-col items-center gap-2 rounded-full py-3", today ? "bg-lemon/15" : "bg-mist/60")}>
                <span className={cn("text-center text-xs capitalize sm:text-sm", today ? "font-bold text-ink" : "text-mute")}>
                  {format(day, "EEE", { locale: fr })}
                  <b className={cn(DISPLAY, "block text-lg text-ink sm:text-2xl")}>{format(day, "d")}</b>
                </span>
                <ul className="flex flex-1 flex-col items-center justify-end gap-1.5">
                  {list.slice(0, 3).map((post) => {
                    const icon = iconOf(post);
                    const label = `${format(new Date(post.scheduled_at), "HH:mm")}, ${text(post)}`;
                    return (
                      <li key={post.id} data-bead>
                        <Link href="/schedule" title={label} aria-label={label} className={cn("grid size-8 place-items-center rounded-full transition-transform hover:scale-125 sm:size-11", STATUS[statusOf(post)].dot)}>
                          {icon && <HugeiconsIcon icon={icon} className="size-5" />}
                        </Link>
                      </li>
                    );
                  })}
                  {list.length > 3 && <li className="text-xs font-semibold">+{list.length - 3}</li>}
                </ul>
                <button type="button" onClick={() => onCreate(day)} aria-label={`Programmer le ${format(day, "d MMMM", { locale: fr })}`} className="grid size-8 place-items-center rounded-full border border-dashed border-mute/40 text-mute transition-colors hover:border-ink hover:bg-ink hover:text-white sm:size-11">
                  <Plus className="size-4" />
                </button>
              </li>
            );
          })}
        </ol>
      </section>

      {moments.length > 0 && (
        <section data-tile aria-labelledby="moments" className="rounded-[2rem] bg-ink p-5 text-white sm:p-8">
          <h2 id="moments" className="text-xl font-bold">Les moments à saisir</h2>
          <p className="mt-1 text-sm text-white/60">Préparez-les avant vos concurrents : le brouillon est déjà écrit.</p>
          <ul className="mt-5 grid gap-3 md:grid-cols-3">
            {moments.map((moment) => (
              <li key={`${moment.name}-${moment.date.toISOString()}`}>
                <button
                  type="button"
                  onClick={() => onCreate(moment.date, moment.draft)}
                  className="group flex size-full flex-col items-start rounded-3xl bg-white p-5 text-left text-ink transition-transform hover:-translate-y-1"
                >
                  <span aria-hidden className="text-3xl">{moment.emoji}</span>
                  <span className={cn(DISPLAY, "mt-3 text-3xl leading-none")}>
                    {moment.inDays === 0 ? "Aujourd’hui" : moment.inDays === 1 ? "Demain" : `J-${moment.inDays}`}
                  </span>
                  <span className="mt-2 font-semibold">{moment.name}</span>
                  <span className="text-sm text-mute">{format(moment.date, "EEEE do MMMM", { locale: fr })}</span>
                  <span className="mt-4 text-sm font-semibold underline decoration-lemon decoration-2 underline-offset-4">Préparer ma publication</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="grid gap-4 lg:grid-cols-12">
        {/* Accounts */}
        <section data-tile aria-labelledby="accounts" className="rounded-[2rem] bg-white p-6 lg:col-span-4">
          <h2 id="accounts" className="text-lg font-bold">Vos comptes</h2>
          <ul className="mt-4 space-y-3">
            {accounts.map((account) => {
              const mine = week.filter((p) => p.user_channel_id === account.id).length;
              const max = Math.max(1, ...accounts.map((a) => week.filter((p) => p.user_channel_id === a.id).length));
              return (
                <li key={account.id} className="flex items-center gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-full bg-ink text-white">
                    <HugeiconsIcon icon={getChannelIcon(account.type)!} className="size-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{account.handle ?? account.name}</span>
                    <span className="mt-1.5 block h-1.5 rounded-full bg-mist">
                      <span className="block h-full rounded-full bg-lemon transition-[width] duration-700" style={{ width: `${(mine / max) * 100}%` }} />
                    </span>
                  </span>
                  <b className="tabular-nums" title="Publications cette semaine">{mine}</b>
                </li>
              );
            })}
          </ul>
        </section>

        {/* Failures, or all clear */}
        <section data-tile aria-labelledby="alerts" className={cn("rounded-[2rem] p-6 lg:col-span-4", failed.length ? "bg-[#ffe2d5]" : "bg-white")}>
          <h2 id="alerts" className="flex items-center gap-2 text-lg font-bold">
            {failed.length > 0 && <AlertTriangle className="size-5 text-destructive" />}
            {failed.length ? `À corriger : ${failed.length}` : "Rien à corriger"}
          </h2>
          {failed.length ? (
            <ul className="mt-3 space-y-2">
              {failed.slice(0, 3).map((post) => (
                <li key={post.id}>
                  <Link href={`/schedule/history/${post.id}`} className="flex items-center gap-3 rounded-2xl bg-white p-3 transition-transform hover:translate-x-1">
                    <span className="min-w-0 flex-1 truncate text-sm">{text(post)}</span>
                    <ArrowUpRight className="size-4 shrink-0" />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-mute">Aucune publication en échec.</p>
          )}
        </section>

        {/* Shortcuts */}
        <nav data-tile aria-label="Raccourcis" className="flex flex-col gap-2 lg:col-span-4">
          <button type="button" onClick={() => onCreate()} className="group flex flex-1 items-center gap-4 rounded-3xl bg-lemon px-5 py-4 text-left font-semibold">
            <PenLine className="size-5 transition-transform group-hover:-rotate-12" /> Écrire une publication
          </button>
          <Link href="/ideas" className="group flex flex-1 items-center gap-4 rounded-3xl bg-white px-5 py-4 font-semibold">
            <Lightbulb className="size-5 text-lemon transition-transform group-hover:scale-125" /> Noter une idée
          </Link>
          <Link href="/competitor-watch" className="group flex flex-1 items-center gap-4 rounded-3xl bg-white px-5 py-4 font-semibold">
            <ScanSearch className="size-5 text-lemon transition-transform group-hover:scale-125" /> Surveiller un concurrent
          </Link>
        </nav>
      </div>
    </div>
  );
}

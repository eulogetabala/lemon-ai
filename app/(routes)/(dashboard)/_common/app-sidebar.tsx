"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth, useUser } from "@clerk/nextjs";
import { useQuery } from "@tanstack/react-query";
import { Sidebar, SidebarContent, SidebarTrigger, useSidebar } from "@/components/ui/sidebar";
import Logo from "@/components/logo";
import ChannelAvatar from "@/components/channel-avatar";
import WorkspaceSwitcher from "@/components/workspace-switcher";
import { getPlanFromClerkHas } from "@/lib/plan-limits";
import { cn } from "@/lib/utils";
import type { ConnectedAccountType } from "@/types/channel.type";
import { NAV_ITEMS } from "./nav";

const AppSidebar = () => {
  const pathname = usePathname();
  const { state, isMobile } = useSidebar();
  // The mobile drawer is always shown expanded.
  const isCollapsed = state === "collapsed" && !isMobile;
  const { has } = useAuth();
  const { user } = useUser();
  const isFree = Boolean(user) && getPlanFromClerkHas(has, user?.publicMetadata) === "free";

  const { data } = useQuery({
    queryKey: ["channels"],
    queryFn: async () => {
      const res = await fetch("/api/channel");
      if (!res.ok) throw new Error("Erreur de chargement des canaux");
      return res.json();
    },
  });
  const accounts = (data?.accounts ?? []) as ConnectedAccountType[];

  return (
    <Sidebar collapsible="icon" className="h-svh border-none text-white">
      <SidebarContent className={cn("gap-5 py-5", isCollapsed ? "px-2" : "px-3")}>
        <div className={cn("flex items-center", isCollapsed ? "flex-col gap-3" : "justify-between px-1")}>
          <Link href="/dashboard" aria-label="Accueil">
            <Logo hideName={isCollapsed} theme="dark" />
          </Link>
          <SidebarTrigger className="hidden text-white/60 hover:bg-white/10 hover:text-white md:flex" />
        </div>

        <WorkspaceSwitcher isCollapsed={isCollapsed} />

        <nav aria-label="Navigation principale">
          <ul className="flex flex-col gap-0.5">
            {NAV_ITEMS.map((item) => {
              const active = pathname.startsWith(item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    title={isCollapsed ? item.name : undefined}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex h-10 items-center gap-3 rounded-full px-3 text-[0.9375rem] transition-colors",
                      isCollapsed && "justify-center px-0",
                      active
                        ? "bg-white font-semibold text-ink"
                        : "text-white/70 hover:bg-white/10 hover:text-white",
                    )}
                  >
                    <item.icon className={cn("size-4 shrink-0", active && "text-lemon")} />
                    {!isCollapsed && item.name}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        {accounts.length > 0 && (
          <div className="border-t border-white/10 pt-4">
            {!isCollapsed && <p className="px-3 pb-2 text-xs text-white/50">Comptes connectés</p>}
            <ul className={cn("flex flex-col gap-1", isCollapsed && "items-center")}>
              {accounts.map((account) => (
                <li key={account.id}>
                  <Link
                    href="/settings"
                    title={account.handle ?? account.name ?? undefined}
                    className="flex items-center gap-2.5 rounded-full px-2 py-1 hover:bg-white/10"
                  >
                    <ChannelAvatar
                      type={account.type}
                      color={account.color}
                      profileImage={account.profile_image}
                      size="sm"
                    />
                    {!isCollapsed && (
                      <span className="truncate text-sm text-white/80">
                        {account.handle ?? account.name}
                      </span>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}

        {isFree && !isCollapsed && (
          <div className="mt-auto rounded-2xl bg-lemon p-4 text-ink">
            <p className="font-semibold">Plan gratuit</p>
            <p className="mt-1 text-sm">1 compte et 10 publications par mois.</p>
            <Link
              href="/billing"
              className="mt-3 inline-block rounded-full bg-ink px-4 py-2 text-sm font-semibold text-white"
            >
              Voir les offres
            </Link>
          </div>
        )}
      </SidebarContent>
    </Sidebar>
  );
};

export default AppSidebar;

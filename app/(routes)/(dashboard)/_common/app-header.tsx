"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { UserButton } from "@clerk/nextjs";
import { Search } from "lucide-react";
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { SidebarTrigger } from "@/components/ui/sidebar";
import FailureBell from "./failure-bell";
import { NAV_ITEMS } from "./nav";

export default function AppHeader() {
  const router = useRouter();
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen((open) => !open);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const go = (href: string) => {
    setSearchOpen(false);
    router.push(href);
  };

  return (
    <header className="flex h-16 shrink-0 items-center gap-3 border-b border-hairline bg-white px-4 sm:px-8">
      <SidebarTrigger className="md:hidden" />
      <button
        type="button"
        onClick={() => setSearchOpen(true)}
        className="flex h-10 w-full max-w-sm items-center gap-2 rounded-full bg-mist px-4 text-sm text-mute hover:text-ink"
      >
        <Search className="size-4 shrink-0" />
        <span className="truncate">Aller à une page</span>
        <kbd className="ml-auto hidden font-sans text-xs sm:block">⌘ K</kbd>
      </button>

      <div className="ml-auto flex items-center gap-3">
        <FailureBell />
        <UserButton />
      </div>

      <CommandDialog open={searchOpen} onOpenChange={setSearchOpen}>
        <Command>
          <CommandInput placeholder="Nom de la page" />
          <CommandList>
            <CommandEmpty>Aucune page de ce nom.</CommandEmpty>
            <CommandGroup>
              {NAV_ITEMS.map((item) => (
                <CommandItem key={item.href} onSelect={() => go(item.href)}>
                  <item.icon />
                  {item.name}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </CommandDialog>
    </header>
  );
}

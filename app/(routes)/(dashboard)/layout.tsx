import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import AppSidebar from "./_common/app-sidebar";
import AppHeader from "./_common/app-header";
import DuePostsPoller from "@/components/schedule/due-posts-poller";
import "./app-theme.css";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <SidebarProvider className="kp-app">
      <AppSidebar />
      <SidebarInset className="border-none bg-paper">
        <div className="flex h-screen flex-col overflow-hidden bg-paper">
          <AppHeader />
          <main className="relative flex-1 overflow-y-auto px-4 py-6 sm:px-8 scrollbar-thin">
            <DuePostsPoller />
            <div className="mx-auto max-w-[1280px]">{children}</div>
          </main>
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}

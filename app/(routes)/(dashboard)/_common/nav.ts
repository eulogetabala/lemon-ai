import {
  BarChart3,
  Calendar,
  FileText,
  HelpCircle,
  Images,
  LayoutDashboard,
  Lightbulb,
  ScanSearch,
  Settings,
  Users,
} from "lucide-react";

export const NAV_ITEMS = [
  { name: "Accueil", href: "/dashboard", icon: LayoutDashboard },
  { name: "Publications", href: "/publications", icon: Images },
  { name: "Calendrier", href: "/schedule", icon: Calendar },
  { name: "Idées", href: "/ideas", icon: Lightbulb },
  { name: "Analytiques", href: "/analytics", icon: BarChart3 },
  { name: "Veille", href: "/competitor-watch", icon: ScanSearch },
  { name: "Rapports", href: "/reports", icon: FileText },
  { name: "Équipe", href: "/team", icon: Users },
  { name: "Paramètres", href: "/settings", icon: Settings },
  { name: "Aide", href: "/support", icon: HelpCircle },
];

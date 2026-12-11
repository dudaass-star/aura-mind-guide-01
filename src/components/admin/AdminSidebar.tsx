import { NavLink, useLocation } from "react-router-dom";
import {
  LayoutDashboard,
  TrendingUp,
  Users,
  CalendarDays,
  MessageSquare,
  FileText,
  Mail,
  LifeBuoy,
  BookOpen,
  AlertTriangle,
  Headphones,
  Server,
  Settings,
  HeartHandshake,
  Sparkles,
} from "lucide-react";

import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { SheetTitle } from "@/components/ui/sheet";

type Item = { title: string; url: string; icon: React.ComponentType<{ className?: string }> };

const groups: { label: string; items: Item[] }[] = [
  {
    label: "Atendimento",
    items: [
      { title: "Recuperação de checkout", url: "/admin/mensagens?tab=recuperacao", icon: MessageSquare },
      { title: "Suporte por e-mail", url: "/admin/suporte", icon: LifeBuoy },
      { title: "Conhecimento do suporte", url: "/admin/suporte/conhecimento", icon: BookOpen },
      { title: "Perguntas sem cobertura", url: "/admin/suporte/gaps", icon: AlertTriangle },
    ],
  },
  {
    label: "Negócio",
    items: [
      { title: "Indicadores", url: "/admin/engajamento", icon: LayoutDashboard },
      { title: "Previsão", url: "/admin/previsao", icon: TrendingUp },
      { title: "Clientes", url: "/admin/usuarios", icon: Users },
      { title: "Degustação", url: "/admin/degustacao", icon: Sparkles },
      { title: "Sessões", url: "/admin/sessoes", icon: CalendarDays },
      { title: "Movimento", url: "/admin/movimento", icon: HeartHandshake },
    ],
  },
  {
    label: "Comunicação",
    items: [
      { title: "Conversas com a Aura", url: "/admin/mensagens", icon: MessageSquare },
      { title: "Templates WhatsApp", url: "/admin/templates", icon: FileText },
      { title: "Modelos de e-mail", url: "/admin/emails", icon: Mail },
    ],
  },
  { label: "Conteúdo", items: [{ title: "Meditações", url: "/admin/meditacoes", icon: Headphones }] },
  {
    label: "Sistema",
    items: [
      { title: "Instâncias", url: "/admin/instancias", icon: Server },
      { title: "Configurações", url: "/admin/configuracoes", icon: Settings },
    ],
  },
];

export function AdminSidebar() {
  const { isMobile } = useSidebar();
  const { pathname, search } = useLocation();
  const recovery = new URLSearchParams(search).get("tab") === "recuperacao";
  const isActive = (url: string) => {
    if (url === "/admin/mensagens?tab=recuperacao") return pathname === "/admin/mensagens" && recovery;
    if (url === "/admin/mensagens") return pathname === url && !recovery;
    return pathname === url;
  };

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="px-3 py-3">
        {isMobile && <SheetTitle className="sr-only">Menu administrativo</SheetTitle>}
        <NavLink to="/admin/engajamento" className="flex items-center gap-2 font-semibold">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-primary text-primary-foreground text-xs font-bold">
            A
          </span>
          <span className="group-data-[collapsible=icon]:hidden">Aura · Admin</span>
        </NavLink>
      </SidebarHeader>
      <SidebarContent>
        {groups.map((g) => (
          <SidebarGroup key={g.label}>
            <SidebarGroupLabel>{g.label}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {g.items.map((item) => (
                  <SidebarMenuItem key={item.url}>
                    <SidebarMenuButton
                      asChild
                      isActive={isActive(item.url)}
                      tooltip={item.title}
                    >
                      <NavLink to={item.url} aria-current={isActive(item.url) ? "page" : false}>
                        <item.icon className="h-4 w-4" />
                        <span>{item.title}</span>
                      </NavLink>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>
    </Sidebar>
  );
}
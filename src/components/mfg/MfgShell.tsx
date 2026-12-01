"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  LogOut, ArrowLeft, LayoutDashboard, BookOpen, Truck, Package, ShoppingCart, Briefcase, FileBarChart, Landmark, Boxes, Building2,
  Menu, X, ArrowLeftRight, Users, Settings, MessageSquare, Database, Calculator, Factory, Send, Plus, CalendarRange, ShieldCheck, Gauge, CalendarCheck, BarChart3,
} from "lucide-react";
import { useSession } from "@/lib/session";
import { supabase } from "@/lib/supabase";
import { rolesText } from "@/lib/mfgTeams";
import { useUnreadMessages } from "@/lib/useUnreadMessages";
import GlobalSearch from "../GlobalSearch";
import CompanySwitcher from "../CompanySwitcher";

// The Manufacturing ERP's own navigation. Only screens that exist are listed; planning, quality and
// maintenance screens join this list as their phases arrive.
const NAV = [
  { href: "/mfg", label: "Dashboard", icon: LayoutDashboard },
  { href: "/mfg/master", label: "Master Data", icon: Database },
  { href: "/mfg/costing", label: "Costing", icon: Calculator },
  { href: "/mfg/planning", label: "Planning", icon: CalendarRange },
  { href: "/mfg/purchasing", label: "Purchasing", icon: Truck },
  { href: "/mfg/inventory", label: "Inventory", icon: Package },
  { href: "/mfg/production", label: "Production", icon: Factory },
  { href: "/mfg/shopfloor", label: "Shop Floor", icon: Gauge },
  { href: "/mfg/quality", label: "Quality", icon: ShieldCheck },
  { href: "/mfg/shipping", label: "Shipping", icon: Send },
  { href: "/mfg/sales", label: "Sales", icon: ShoppingCart },
  { href: "/mfg/finance", label: "Finance", icon: BookOpen },
  { href: "/mfg/period", label: "Period End", icon: CalendarCheck },
  { href: "/mfg/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/mfg/banking", label: "Banking", icon: Landmark },
  { href: "/mfg/fixed-assets", label: "Fixed Assets", icon: Boxes },
  { href: "/mfg/payroll", label: "Payroll", icon: Briefcase },
  { href: "/mfg/reports", label: "Reports", icon: FileBarChart },
  { href: "/mfg/settings", label: "Settings", icon: Settings },
  { href: "/messages", label: "Messages", icon: MessageSquare },
];
const COMPANIES_NAV = { href: "/companies", label: "My Companies", icon: Building2 };
const TEACHER_NAV = { href: "/mfg/teams", label: "Team companies", icon: Users };

export type FrameProps = {
  children: React.ReactNode;
  pathname: string;
  fullName: string;
  role: string;
  tenantName: string;
  isTeacher: boolean;
  otherViewers: { userId: string; name: string }[];
  searchSlot: React.ReactNode;
  companySlot: React.ReactNode;
  onSignOut: () => void;
  onAllCompanies: () => void;
  /** "Team: Accountant, Purchasing officer" in a team company; nothing in a solo company */
  roleNote?: string | null;
  /** the menu to draw; the Manufacturing menu when not given (the Standard ERP passes its own) */
  items?: { href: string; label: string; icon: React.ComponentType<{ size?: number }> }[];
  /** the line under "JJ and Co." in the sidebar */
  product?: string;
  /** the icon in the blue square next to the name; a factory when not given */
  logo?: React.ReactNode;
};

/**
 * The Manufacturing workspace frame: a navy sidebar, a light top bar (search, company, you) and a light page.
 * The `mfg-light` class switches every shared component to the light theme (see globals.css); the Standard ERP
 * never gets it. This part only draws; MfgShell below feeds it from the session.
 */
export function MfgFrame({ children, pathname, fullName, role, tenantName, isTeacher, otherViewers, searchSlot, companySlot, onSignOut, onAllCompanies, roleNote, items: menu, product = "Manufacturing ERP", logo }: FrameProps) {
  // Banking and Payroll are not part of the team practice sets (wages go through a voucher), so a team member does not see them
  const items = menu ?? (isTeacher ? [...NAV, TEACHER_NAV] : [...NAV, COMPANIES_NAV]).filter((i) => !(roleNote && (i.href === "/mfg/banking" || i.href === "/mfg/payroll")));
  const { userId: meId } = useSession();
  const unread = useUnreadMessages(meId);
  // On a phone or tablet the menu is a drawer. It is open only for the page it was opened on, so choosing a page closes it; Escape closes it too.
  const [openFor, setOpenFor] = useState<string | null>(null);
  const open = openFor === pathname;
  const setOpen = (v: boolean) => setOpenFor(v ? pathname : null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  const initials = fullName ? fullName.split(/\s+/).slice(0, 2).map((p: string) => p[0]?.toUpperCase()).join("") : "?";

  return (
    <div className="mfg-light min-h-screen flex">
      {open && <div className="fixed inset-0 z-30 bg-black/50 lg:hidden" onClick={() => setOpen(false)} aria-hidden />}
      <aside id="app-menu" className={`fixed inset-y-0 left-0 z-40 w-[260px] max-w-[85vw] shrink-0 bg-[#2B2220] flex flex-col h-[100dvh] transition-transform duration-200 lg:sticky lg:top-0 lg:z-auto lg:w-[236px] lg:translate-x-0 ${open ? "translate-x-0" : "-translate-x-full"}`}>
        <button type="button" onClick={() => setOpen(false)} className="absolute right-2 top-2 rounded-lg p-2 text-[#D9CBBE] hover:text-white lg:hidden" aria-label="Close menu"><X size={20} /></button>
        <div className="px-5 pt-6 pb-5 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#0E7C86] flex items-center justify-center shrink-0 shadow-[0_6px_16px_rgba(14, 124, 134,0.45)]">{logo ?? <Factory size={22} color="#fff" />}</div>
          <div className="leading-tight min-w-0">
            <div className="text-[18px] font-bold text-white truncate">JJ and Co.</div>
            <div className="text-[11.5px] text-[#B5A494]">{product}</div>
          </div>
        </div>

        <div className="px-4 pb-3 lg:hidden">
          <div className="rounded-lg bg-white p-2 text-[13px]">
            {isTeacher ? (
              <div className="flex items-center gap-2"><button onClick={onAllCompanies} className="shrink-0 text-[12px] font-semibold text-[#0E7C86]">All</button><span className="truncate font-semibold text-ink">{tenantName}</span></div>
            ) : companySlot}
          </div>
        </div>

        <nav className="flex-1 px-3 py-1 flex flex-col gap-1 overflow-y-auto" aria-label={`${product} menu`}>
          {items.map((item) => {
            const Icon = item.icon;
            const active = item.href === "/mfg" ? pathname === "/mfg" : pathname === item.href || pathname.startsWith(item.href + "/");
            return (
              <Link key={item.href} href={item.href}
                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-[14px] font-semibold transition-colors ${active ? "bg-[#0E7C86] text-white shadow-[0_4px_12px_rgba(14, 124, 134,0.4)]" : "text-[#D9CBBE] hover:bg-[rgba(255,255,255,0.07)] hover:text-white"}`}>
                <Icon size={18} /> {item.label}
                {item.href === "/messages" && unread > 0 && <span className="ml-auto min-w-[20px] h-5 px-1.5 rounded-full bg-[#FF6B7A] text-white text-[11px] font-bold flex items-center justify-center">{unread}</span>}
              </Link>
            );
          })}
        </nav>

        <div className="px-4 pt-3 pb-4 border-t border-[rgba(255,255,255,0.08)]">
          <div className="text-[12px] text-[#B5A494] leading-snug mb-3">Smarter operations.<br />Higher productivity.</div>
          <Link href="/choose" className="flex items-center gap-2 text-[12.5px] font-semibold text-[#D9CBBE] hover:text-white mb-2" title="Choose a different ERP"><ArrowLeftRight size={14} /> Switch ERP</Link>
          <button onClick={onSignOut} className="flex items-center gap-2 text-[12.5px] font-semibold text-[#D9CBBE] hover:text-white"><LogOut size={14} /> Sign out</button>
        </div>
      </aside>

      <div className="flex-1 min-w-0">
        <header className="sticky top-0 z-20 px-3 sm:px-7 py-2.5 sm:py-3 bg-white border-b border-hairline flex items-center gap-2 sm:gap-4">
          <button type="button" onClick={() => setOpen(true)} className="shrink-0 rounded-lg border border-hairline p-2 text-[#2B2118] lg:hidden" aria-label="Open menu" aria-controls="app-menu" aria-expanded={open}><Menu size={20} /></button>
          <div className="flex-1 min-w-0 sm:min-w-[190px]">{searchSlot}</div>
          <div className="flex items-center gap-4 shrink-0">
            {otherViewers.length > 0 && (
              <div className="hidden xl:flex items-center gap-1.5" title={`Also here: ${otherViewers.map((v) => v.name).join(", ")}`}>
                <div className="flex -space-x-2">
                  {otherViewers.slice(0, 3).map((v) => (
                    <div key={v.userId} className="w-7 h-7 rounded-full bg-[#0E7C86] text-white text-[10px] font-bold flex items-center justify-center border-2 border-white">
                      {v.name.split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("") || "?"}
                    </div>
                  ))}
                </div>
                <span className="text-[11.5px] text-[#75685A]">{otherViewers.length === 1 ? "also here" : `+${otherViewers.length} also here`}</span>
              </div>
            )}
            <div className="hidden lg:flex items-center gap-2.5 border border-hairline rounded-lg px-3 py-1.5 min-w-[230px] max-w-[300px] bg-white">
              <Building2 size={17} className="text-[#75685A] shrink-0" />
              <div className="flex-1 min-w-0">
                {isTeacher ? (
                  <div className="flex items-center gap-2">
                    <button onClick={onAllCompanies} className="text-[12px] font-semibold text-[#0E7C86] flex items-center gap-1 shrink-0" title="Back to all companies"><ArrowLeft size={12} /> All</button>
                    <span className="text-[13px] font-semibold truncate text-ink">{tenantName}</span>
                  </div>
                ) : companySlot}
              </div>
            </div>
            {!isTeacher && !menu && <Link href="/mfg-setup?new=1" className="hidden lg:flex items-center gap-1 text-[12.5px] font-semibold text-[#0E7C86] hover:underline"><Plus size={13} /> New company</Link>}
            <div className="flex items-center gap-2.5 sm:pl-4 sm:border-l border-hairline">
              <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#0E7C86] to-[#E58A3A] text-white text-[12.5px] font-bold flex items-center justify-center shrink-0">{initials}</div>
              <div className="hidden sm:block leading-tight">
                <div className="text-[13.5px] font-semibold text-ink truncate max-w-[150px]">{fullName}</div>
                <div className="text-[12px] text-[#75685A] capitalize">{role}</div>
                {roleNote && <div className="text-[11px] font-semibold text-[#0E7C86] truncate max-w-[190px]" title={roleNote}>{roleNote}</div>}
              </div>
            </div>
          </div>
        </header>
        <main className="max-w-[1280px] px-3 sm:px-7 py-4 sm:py-6 flex flex-col gap-4 sm:gap-5">{children}</main>
      </div>
    </div>
  );
}

export default function MfgShell({ children, otherViewers }: { children: React.ReactNode; otherViewers: { userId: string; name: string }[] }) {
  const { profile, tenants, effectiveTenantId, setViewTenantId, signOut } = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const [roleNote, setRoleNote] = useState<string | null>(null);
  const isStudent = profile?.role === "student";
  useEffect(() => {
    if (!isStudent || !effectiveTenantId) return;
    let live = true;
    supabase.rpc("mfg_my_roles").then((r) => {
      const row = (r.data as { is_team: boolean; roles: string[] }[] | null)?.[0];
      if (live) setRoleNote(row?.is_team ? `Team: ${rolesText(row.roles)}` : null);
    });
    return () => { live = false; };
  }, [isStudent, effectiveTenantId]);
  if (!profile) return null;
  return (
    <MfgFrame pathname={pathname} fullName={profile.full_name ?? ""} role={profile.role} isTeacher={profile.role === "teacher"}
      tenantName={tenants.find((t) => t.id === effectiveTenantId)?.name ?? "—"} otherViewers={otherViewers} roleNote={roleNote}
      searchSlot={<GlobalSearch />} companySlot={<CompanySwitcher edition="MANUFACTURING" />} onSignOut={() => signOut()}
      onAllCompanies={() => { setViewTenantId(null); router.push("/teacher"); }}>
      {children}
    </MfgFrame>
  );
}

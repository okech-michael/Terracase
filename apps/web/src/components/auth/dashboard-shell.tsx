"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  Archive,
  ArrowUpRight,
  Bell,
  Bot,
  BriefcaseBusiness,
  ChartNoAxesCombined,
  ChevronDown,
  ClipboardList,
  FilePlus2,
  FileText,
  FolderKanban,
  Gavel,
  House,
  Landmark,
  Menu,
  Settings,
  Shield,
  Users,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { ApiError, type UserRole } from "@/lib/api";
import { useAuth } from "./auth-provider";

type NavItem = {
  label: string;
  href: string;
  icon: typeof House;
};

type DashboardArtwork = {
  image: string;
  alt: string;
  title: string;
  creator: string;
  source: string;
  license: string;
  licenseUrl: string;
  layout: "left" | "right";
  guidance: string;
};

const dashboardArtwork: Record<UserRole, DashboardArtwork> = {
  complainant: {
    image: "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/43/Kenya_High_Court.JPG/1920px-Kenya_High_Court.JPG",
    alt: "The Kenya High Court building in Nairobi",
    title: "Kenya High Court, Nairobi",
    creator: "Wing",
    source: "https://commons.wikimedia.org/wiki/File:Kenya_High_Court.JPG",
    license: "CC BY-SA 3.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0/",
    layout: "left",
    guidance: "Find constitutional references and general complaint-intake guidance, then follow your complaint through the portal.",
  },
  registry_officer: {
    image: "https://upload.wikimedia.org/wikipedia/commons/b/ba/Scales_of_Justice_statue%2C_Middlesbrough_%28geograph_4031236%29.jpg",
    alt: "Scales of Justice statue outside the court centre in Middlesbrough, United Kingdom",
    title: "Scales of Justice statue · illustrative",
    creator: "Oliver Dixon",
    source: "https://commons.wikimedia.org/wiki/File:Scales_of_Justice_statue,_Middlesbrough_(geograph_4031236).jpg",
    license: "CC BY-SA 2.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/2.0/",
    layout: "right",
    guidance: "Explore constitutional references and prepare editable administrative drafts. All complaint decisions remain with authorised officers.",
  },
  investigator: {
    image: "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/73/Litigation_and_Civil_Trial_Practice_Law_Books_in_Law_School_Library_%2829955442088%29.jpg/960px-Litigation_and_Civil_Trial_Practice_Law_Books_in_Law_School_Library_%2829955442088%29.jpg",
    alt: "Legal research books on a law library shelf in Minnesota, United States",
    title: "Legal research library · illustrative",
    creator: "Tony Webster",
    source: "https://commons.wikimedia.org/wiki/File:Litigation_and_Civil_Trial_Practice_Law_Books_in_Law_School_Library_(29955442088).jpg",
    license: "CC BY 2.0",
    licenseUrl: "https://creativecommons.org/licenses/by/2.0/",
    layout: "left",
    guidance: "Use general constitutional references and shape workflow drafts for human review; Lawly does not assess evidence or decide cases.",
  },
  adr_officer: {
    image: "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5d/1_singapore_international_mediation_centre_maxwell_chambers_2015.jpg/960px-1_singapore_international_mediation_centre_maxwell_chambers_2015.jpg",
    alt: "A mediation room at Maxwell Chambers in Singapore",
    title: "Mediation room, Singapore · illustrative",
    creator: "Chensiyuan",
    source: "https://commons.wikimedia.org/wiki/File:1_singapore_international_mediation_centre_maxwell_chambers_2015.jpg",
    license: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    layout: "right",
    guidance: "Explore constitutional references and general process guidance. Lawly does not recommend or decide referral outcomes.",
  },
  admin: {
    image: "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f3/Interior_of_Courtroom_600_-_Palace_of_Justice_-_Where_Nuremberg_Trials_Were_Held_-_Nuremberg-Nurnberg_-_Germany_-_01.jpg/960px-Interior_of_Courtroom_600_-_Palace_of_Justice_-_Where_Nuremberg_Trials_Were_Held_-_Nuremberg-Nurnberg_-_Germany_-_01.jpg",
    alt: "Courtroom 600 in the Palace of Justice in Nuremberg, Germany",
    title: "Courtroom 600, Nuremberg · illustrative",
    creator: "Adam Jones, Ph.D.",
    source: "https://commons.wikimedia.org/wiki/File:Interior_of_Courtroom_600_-_Palace_of_Justice_-_Where_Nuremberg_Trials_Were_Held_-_Nuremberg-Nurnberg_-_Germany_-_01.jpg",
    license: "CC BY-SA 3.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0/",
    layout: "left",
    guidance: "Use Lawly for role-aware references and editable workflow drafts. Confirm AI provider configuration in the Administration dashboard.",
  },
  advocate: {
    image: "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/cf/Interior_in_Constitutional_Court%2C_Judicial_Yuan_20090706.jpg/960px-Interior_in_Constitutional_Court%2C_Judicial_Yuan_20090706.jpg",
    alt: "Interior of the Constitutional Court in the Judicial Yuan building in Taipei, Taiwan",
    title: "Constitutional Court, Taipei · illustrative",
    creator: "Jiang",
    source: "https://commons.wikimedia.org/wiki/File:Interior_in_Constitutional_Court,_Judicial_Yuan_20090706.jpg",
    license: "CC BY-SA 3.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0/",
    layout: "right",
    guidance: "Review general constitutional references and process information. Lawly is not legal advice and does not access or decide your case.",
  },
  huduma_staff: {
    image: "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/16/Ghalib_Law_Library_Books_on_the_shelve.jpg/960px-Ghalib_Law_Library_Books_on_the_shelve.jpg",
    alt: "Law books on the shelves at Ghalib Law Library in Ilorin, Nigeria",
    title: "Law library, Ilorin · illustrative",
    creator: "Iliaswiki23",
    source: "https://commons.wikimedia.org/wiki/File:Ghalib_Law_Library_Books_on_the_shelve.jpg",
    license: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    layout: "left",
    guidance: "Explore general constitutional references and complaint-intake guidance. Assisted intake is not connected to this workspace.",
  },
};

const commonItems: NavItem[] = [
  { label: "Work queue", href: "/workflows", icon: ClipboardList },
  { label: "Lawly assistant", href: "/lawly", icon: Bot },
  { label: "Notifications", href: "/notifications", icon: Bell },
];

const navigation: Record<UserRole, NavItem[]> = {
  complainant: [
    { label: "Overview", href: "/complainant/dashboard", icon: House },
    { label: "My complaints", href: "/complainant/complaints", icon: FileText },
    { label: "Submit complaint", href: "/complainant/complaints/new", icon: FilePlus2 },
    ...commonItems,
  ],
  huduma_staff: [
    { label: "Overview", href: "/huduma/dashboard", icon: House },
    { label: "Reports", href: "/reports", icon: ChartNoAxesCombined },
    ...commonItems,
  ],
  registry_officer: [
    { label: "Overview", href: "/registry/dashboard", icon: House },
    { label: "Complaint queue", href: "/registry/complaints", icon: ClipboardList },
    { label: "Registered cases", href: "/registry/cases", icon: FolderKanban },
    { label: "Reports", href: "/reports", icon: ChartNoAxesCombined },
    { label: "Finance", href: "/finance", icon: Landmark },
    ...commonItems,
  ],
  investigator: [
    { label: "Overview", href: "/investigator/dashboard", icon: House },
    { label: "Assigned cases", href: "/investigator/cases", icon: BriefcaseBusiness },
    ...commonItems,
  ],
  adr_officer: [
    { label: "Overview", href: "/adr/dashboard", icon: House },
    { label: "ADR referrals", href: "/adr/referrals", icon: Gavel },
    { label: "Finance", href: "/finance", icon: Landmark },
    ...commonItems,
  ],
  admin: [
    { label: "Overview", href: "/admin/dashboard", icon: House },
    { label: "User management", href: "/admin/users", icon: Users },
    { label: "Complaint categories", href: "/admin/categories", icon: Archive },
    { label: "Audit log", href: "/admin/audit-logs", icon: Shield },
    { label: "Background jobs", href: "/admin/jobs", icon: Activity },
    { label: "System status", href: "/admin/system", icon: Settings },
    { label: "Reports", href: "/reports", icon: ChartNoAxesCombined },
    { label: "Finance", href: "/finance", icon: Landmark },
    ...commonItems,
  ],
  advocate: [
    { label: "Overview", href: "/advocate/dashboard", icon: House },
    { label: "Authorised cases", href: "/advocate/cases", icon: BriefcaseBusiness },
    ...commonItems,
  ],
};

const roleLabels: Record<UserRole, string> = {
  complainant: "Complainant portal",
  huduma_staff: "Huduma staff",
  registry_officer: "Registry workspace",
  investigator: "Investigation workspace",
  adr_officer: "ADR workspace",
  admin: "Administration",
  advocate: "Advocate portal",
};

export function DashboardShell({
  title,
  roleLabel,
  children,
}: {
  title: string;
  roleLabel?: string;
  children: React.ReactNode;
}) {
  const { user, logout, authorizedRequest } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const [unreadCount, setUnreadCount] = useState<number | null>(null);
  const role = user?.role ?? "complainant";
  const items = navigation[role];
  const label = roleLabel ?? roleLabels[role];
  const artwork = dashboardArtwork[role];
  const isDashboardHome = pathname.endsWith("/dashboard");

  useEffect(() => {
    let active = true;
    authorizedRequest<Array<{ id: string }>>("/api/v1/notifications?unread_only=true")
      .then((items) => {
        if (active) setUnreadCount(items.length);
      })
      .catch(() => {
        if (active) setUnreadCount(null);
      });
    return () => {
      active = false;
    };
  }, [authorizedRequest]);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  async function signOut() {
    setLogoutError("");
    try {
      await logout();
      router.replace("/login");
    } catch (caught) {
      setLogoutError(
        caught instanceof ApiError
          ? `You were signed out locally, but the server could not revoke the session: ${caught.message}`
          : "You were signed out locally, but the server could not confirm session revocation.",
      );
    }
  }

  return (
    <div
      className={`workspace workspace-with-law-background lawly-background-${artwork.layout}`}
      style={{
        backgroundImage: `linear-gradient(145deg, rgba(240, 248, 252, 0.68), rgba(247, 250, 252, 0.82)), url("${artwork.image}")`,
      }}
    >
      {menuOpen && (
        <button
          className="workspace-backdrop"
          aria-label="Close navigation"
          onClick={() => setMenuOpen(false)}
        />
      )}
      <aside className={`workspace-sidebar${menuOpen ? " is-open" : ""}`}>
        <Link className="brand-lockup" href={items[0].href} aria-label="TerraCase home">
          <span className="brand-mark" aria-hidden="true">T</span>
          <span>
            <strong>TerraCase</strong>
            <small>Advocates Complaints Commission</small>
          </span>
        </Link>
        <div className="workspace-nav-label">{label}</div>
        <nav className="workspace-nav" aria-label="Workspace navigation">
          {items.map(({ href, label: itemLabel, icon: Icon }) => {
            const active = pathname === href || (href !== items[0].href && pathname.startsWith(`${href}/`));
            return (
              <Link
                className={`workspace-nav-link${active ? " is-active" : ""}`}
                href={href}
                key={href}
                aria-current={active ? "page" : undefined}
              >
                <Icon size={18} strokeWidth={1.8} aria-hidden="true" />
                <span>{itemLabel}</span>
                {href === "/notifications" && unreadCount !== null && unreadCount > 0 && (
                  <span className="nav-count" aria-label={`${unreadCount} unread`}>
                    {unreadCount > 99 ? "99+" : unreadCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
        <div className="sidebar-foot">
          <span className="institution-seal" aria-hidden="true"><Shield size={16} /></span>
          <span><strong>Confidential workspace</strong><small>Access is role restricted</small></span>
        </div>
      </aside>

      <div className="workspace-frame">
        <header className="workspace-topbar">
          <button
            type="button"
            className="icon-button mobile-menu-button"
            aria-label={menuOpen ? "Close navigation" : "Open navigation"}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
          <div className="topbar-context">
            <span className="topbar-overline">TerraCase</span>
            <span className="topbar-divider">/</span>
            <span>{label}</span>
          </div>
          <div className="topbar-actions">
            <Link
              className="icon-button notification-button"
              href="/notifications"
              aria-label={unreadCount === null ? "Notifications (count unavailable)" : `Notifications, ${unreadCount} unread`}
              title={unreadCount === null ? "Unread count unavailable" : `${unreadCount} unread`}
            >
              <Bell size={19} strokeWidth={1.8} />
              {unreadCount !== null && unreadCount > 0 && <span className="notification-dot" />}
            </Link>
            <div className="profile-wrap">
              <button
                className="profile-button"
                type="button"
                aria-expanded={profileOpen}
                onClick={() => setProfileOpen((open) => !open)}
              >
                <span className="profile-avatar" aria-hidden="true">
                  {(user?.name ?? "U").split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase()}
                </span>
                <span className="profile-copy">
                  <strong>{user?.name ?? "Account"}</strong>
                  <small>{user?.email}</small>
                </span>
                <ChevronDown size={16} aria-hidden="true" />
              </button>
              {profileOpen && (
                <div className="profile-menu" role="menu">
                  <div className="profile-menu-user">
                    <strong>{user?.name}</strong>
                    <span>{user?.email}</span>
                  </div>
                  <button type="button" role="menuitem" onClick={signOut}>Sign out</button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="workspace-content">
          <div className="page-titlebar">
            <div>
              <p className="eyebrow">{label}</p>
              <h1>{title}</h1>
            </div>
          </div>
          {isDashboardHome && (
            <section className="lawly-dashboard-launch" aria-labelledby="lawly-dashboard-title">
              <div className="lawly-dashboard-copy">
                <p className="lawly-dashboard-kicker"><Bot size={14} aria-hidden="true" /> Lawly AI assistant</p>
                <h2 id="lawly-dashboard-title">Guidance for your next step</h2>
                <p>{artwork.guidance}</p>
                <small className="lawly-dashboard-disclaimer">
                  Advisory only · Provider responses require server-side AI configuration.
                </small>
                <Link className="button button-primary lawly-dashboard-action" href="/lawly">
                  Open Lawly <ArrowUpRight size={15} />
                </Link>
              </div>
            </section>
          )}
          {logoutError && <p className="alert alert-error" role="alert">{logoutError}</p>}
          {children}
        </main>
        <footer className="workspace-image-credit" aria-label={`Background image: ${artwork.alt}`}>
          Background photo:{" "}
          <a href={artwork.source} target="_blank" rel="noreferrer">
            {artwork.title} · {artwork.creator} · cropped
          </a>
          {" · "}
          <a href={artwork.licenseUrl} target="_blank" rel="noreferrer">{artwork.license}</a>
        </footer>
      </div>
    </div>
  );
}

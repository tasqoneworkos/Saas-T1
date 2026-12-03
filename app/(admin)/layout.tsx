"use client";

import React, { useEffect, useState, useMemo } from "react";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  FolderKanban,
  Search,
  MessageSquare,
  Zap,
  Users,
  Activity,
  Settings,
  BarChart3,
  FileText,
  Video,
  Shield,
  Sparkles,
  LifeBuoy,
  User,
} from "lucide-react";
import {
  DashboardSidebar,
  type NavGroup,
  type UserProfileInfo,
} from "@/components/navigation/DashboardSidebar";
import { DashboardHeader } from "@/components/navigation/DashboardHeader";

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [profile, setProfile] = useState<UserProfileInfo | null>(null);
  const [isLoadingProfile, setIsLoadingProfile] = useState(true);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  // Hydrate collapsed state from localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem("tasq_admin_sidebar_collapsed");
      if (saved !== null) {
        setCollapsed(saved === "true");
      }
    } catch {
      // Ignore
    }
  }, []);

  const handleToggleCollapse = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("tasq_admin_sidebar_collapsed", String(next));
      } catch {
        // Ignore
      }
      return next;
    });
  };

  useEffect(() => {
    async function loadProfile() {
      try {
        const [profRes, orgRes] = await Promise.all([
          fetch("/api/v1/user/profile").catch(() => null),
          fetch("/api/v1/org/settings").catch(() => null),
        ]);

        const profJson = profRes && profRes.ok ? await profRes.json() : null;
        const orgJson = orgRes && orgRes.ok ? await orgRes.json() : null;
        const p = profJson?.success ? profJson.data : null;
        const orgName = orgJson?.success ? orgJson.data?.name : undefined;

        if (p) {
          setProfile({
            id: p.id,
            fullName: p.fullName || "Admin User",
            email: p.email || "",
            position: p.position || null,
            phoneNumber: p.phoneNumber || null,
            orgName: orgName || "Organization",
            role: "admin",
            avatarUrl: p.avatarUrl,
            employeeCode: p.employeeCode,
          });
        }
      } catch {
        // Non-blocking
      } finally {
        setIsLoadingProfile(false);
      }
    }
    loadProfile();
  }, []);

  // Real-time synchronization of personal profile details (Name & Position)
  useEffect(() => {
    const handleProfileUpdated = (e: any) => {
      const updated = e.detail || e.data?.profile;
      if (updated) {
        setProfile((prev) =>
          prev
            ? {
                ...prev,
                fullName: updated.fullName || prev.fullName,
                position:
                  updated.position !== undefined
                    ? updated.position
                    : prev.position,
                phoneNumber:
                  updated.phoneNumber !== undefined
                    ? updated.phoneNumber
                    : prev.phoneNumber,
                avatarUrl:
                  updated.avatarUrl !== undefined
                    ? updated.avatarUrl
                    : prev.avatarUrl,
              }
            : null
        );
      }
    };

    window.addEventListener("tasq:profile_updated", handleProfileUpdated);

    let bc: BroadcastChannel | null = null;
    try {
      if (typeof window !== "undefined" && "BroadcastChannel" in window) {
        bc = new BroadcastChannel("tasq-profile-channel");
        bc.onmessage = (event) => {
          if (event.data?.profile) {
            handleProfileUpdated({ detail: event.data.profile });
          }
        };
      }
    } catch {}

    return () => {
      window.removeEventListener("tasq:profile_updated", handleProfileUpdated);
      if (bc) bc.close();
    };
  }, []);

  // Categorized Navigation
  const navGroups: NavGroup[] = useMemo(
    () => [
      {
        title: "Workspace",
        items: [
          {
            name: "Dashboard",
            href: "/admin/dashboard",
            icon: LayoutDashboard,
            badge: null,
          },
          {
            name: "Projects",
            href: "/admin/projects",
            icon: FolderKanban,
            badge: null,
          },
          {
            name: "Team Chat",
            href: "/admin/chat",
            icon: MessageSquare,
            badge: null,
          },
          {
            name: "Docs & Wiki",
            href: "/admin/docs",
            icon: FileText,
            badge: null,
          },
          {
            name: "Huddles & Clips",
            href: "/admin/media",
            icon: Video,
            badge: null,
          },
          {
            name: "Enterprise Security",
            href: "/admin/security",
            icon: Shield,
            badge: null,
          },
          {
            name: "Search & TQL",
            href: "/admin/search",
            icon: Search,
            badge: null,
          },
          {
            name: "AI Copilot",
            href: "/admin/ai",
            icon: Sparkles,
            badge: null,
          },
          {
            name: "Service Desk",
            href: "/admin/service-desk",
            icon: LifeBuoy,
            badge: null,
          },
          {
            name: "Reports & KPIs",
            href: "/admin/reports",
            icon: BarChart3,
            badge: null,
          },
          {
            name: "Automation & API",
            href: "/admin/automation",
            icon: Zap,
            badge: null,
          },
        ],
      },
      {
        title: "Management",
        items: [
          {
            name: "Team & Access",
            href: "/admin/team",
            icon: Users,
            badge: null,
          },
          {
            name: "Activity Log",
            href: "/admin/activity",
            icon: Activity,
            badge: null,
          },
        ],
      },
      {
        title: "System",
        items: [
          {
            name: "Analytics",
            href: "/admin/analytics-debug",
            icon: BarChart3,
            badge: "Beta",
            badgeColor:
              "bg-indigo-100 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300",
          },
          {
            name: "Settings & Profile",
            href: "/admin/settings",
            icon: Settings,
            badge: null,
          },
          {
            name: "My Profile",
            href: "/admin/profile",
            icon: User,
            badge: null,
          },
        ],
      },
    ],
    []
  );

  // Dynamic Breadcrumb computation
  const breadcrumbs = useMemo(() => {
    const org = profile?.orgName || "Workspace";
    if (pathname?.includes("/admin/team")) {
      return [
        { label: org, href: "/admin/dashboard" },
        { label: "Admin", href: "/admin/dashboard" },
        { label: "Team & Access" },
      ];
    }
    if (pathname?.includes("/admin/activity")) {
      return [
        { label: org, href: "/admin/dashboard" },
        { label: "Admin", href: "/admin/dashboard" },
        { label: "Activity Log" },
      ];
    }
    if (pathname?.includes("/admin/analytics-debug")) {
      return [
        { label: org, href: "/admin/dashboard" },
        { label: "Admin", href: "/admin/dashboard" },
        { label: "Analytics" },
      ];
    }
    if (pathname?.includes("/admin/settings")) {
      return [
        { label: org, href: "/admin/dashboard" },
        { label: "Admin", href: "/admin/dashboard" },
        { label: "Settings" },
      ];
    }
    if (pathname?.includes("/admin/profile")) {
      return [
        { label: org, href: "/admin/dashboard" },
        { label: "Admin", href: "/admin/dashboard" },
        { label: "My Profile" },
      ];
    }
    return [
      { label: org, href: "/admin/dashboard" },
      { label: "Admin", href: "/admin/dashboard" },
      { label: "Dashboard" },
    ];
  }, [pathname, profile?.orgName]);

  const initials = profile?.fullName
    ? profile.fullName
        .split(" ")
        .map((n) => n[0])
        .join("")
        .slice(0, 2)
        .toUpperCase()
    : "AD";

  return (
    <div className="flex min-h-screen bg-slate-50/70 dark:bg-slate-950">
      {/* ── Redesigned Modern Sidebar ── */}
      <DashboardSidebar
        role="admin"
        user={profile}
        isLoadingUser={isLoadingProfile}
        navGroups={navGroups}
        isMobileOpen={isMobileOpen}
        onMobileClose={() => setIsMobileOpen(false)}
        collapsed={collapsed}
        onToggleCollapse={handleToggleCollapse}
        homeHref="/admin/dashboard"
      />

      {/* ── Main Interface Content ── */}
      <div className="flex min-w-0 flex-1 flex-col transition-all duration-300">
        {/* Modern Sticky Glassmorphic Header */}
        <DashboardHeader
          onOpenMobileMenu={() => setIsMobileOpen(true)}
          breadcrumbs={breadcrumbs}
          isRealtimeConnected={true}
          userInitials={initials}
          userId={profile?.id}
        />

        {/* Page Container with Ambient Lighting */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto w-full max-w-7xl">{children}</div>
        </main>
      </div>
    </div>
  );
}

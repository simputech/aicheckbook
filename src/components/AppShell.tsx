"use client";
import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { OnboardingScreen } from "@/components/OnboardingScreen";
import type { User } from "@supabase/supabase-js";

interface Account {
  id: string;
  name: string;
  type: string;
}

interface Props {
  user: User;
  accounts: Account[];
  isNew?: boolean;
  children: React.ReactNode;
}

export function AppShell({ user, accounts, isNew = false, children }: Props) {
  const pathname = usePathname();
  const [activeAccountId, setActiveAccountId] = useState(accounts[0]?.id ?? "");

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    window.location.href = "/login";
  }

  const tabs = [
    { href: "/", label: "Chat", icon: "💬" },
    { href: "/register", label: "Register", icon: "📋" },
    { href: "/insights", label: "Insights", icon: "📊" },
    { href: "/account", label: "You", icon: "👤" },
  ];

  return (
    <div style={styles.shell}>
      {/* Top bar */}
      <header style={styles.topBar}>
        <span style={styles.brand}>AI Checkbook</span>

        {/* Account switcher */}
        {accounts.length > 0 && (
          <select
            value={activeAccountId}
            onChange={(e) => setActiveAccountId(e.target.value)}
            style={styles.accountSelect}
            aria-label="Switch account"
          >
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        )}

        <button onClick={handleSignOut} style={styles.signOutBtn} aria-label="Sign out">
          Sign out
        </button>
      </header>

      {/* Onboarding overlay for brand-new users */}
      {isNew && <OnboardingScreen />}

      {/* Main content area */}
      <main style={styles.main}>{children}</main>

      {/* Mobile tab bar */}
      <nav style={styles.tabBar} aria-label="Main navigation">
        {tabs.map((tab) => {
          const active = pathname === tab.href;
          return (
            <Link
              key={tab.href}
              href={tab.href}
              style={{ ...styles.tabItem, ...(active ? styles.tabItemActive : {}) }}
              aria-current={active ? "page" : undefined}
            >
              <span style={styles.tabIcon}>{tab.icon}</span>
              <span style={styles.tabLabel}>{tab.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  shell: {
    display: "flex",
    flexDirection: "column",
    minHeight: "100vh",
  },
  topBar: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
    padding: "12px 20px",
    background: "var(--panel)",
    borderBottom: "1px solid var(--rule)",
    position: "sticky",
    top: 0,
    zIndex: 10,
  },
  brand: {
    fontFamily: "var(--font-serif)",
    fontSize: "18px",
    fontWeight: 600,
    color: "var(--ink)",
    flex: 1,
  },
  accountSelect: {
    border: "1px solid var(--rule)",
    borderRadius: "var(--radius-sm)",
    padding: "6px 10px",
    background: "var(--paper)",
    color: "var(--ink)",
    fontSize: "14px",
    cursor: "pointer",
  },
  signOutBtn: {
    background: "none",
    border: "1px solid var(--rule)",
    borderRadius: "var(--radius-sm)",
    padding: "6px 12px",
    fontSize: "13px",
    color: "var(--ink-soft)",
    cursor: "pointer",
  },
  main: {
    flex: 1,
    overflow: "auto",
  },
  tabBar: {
    display: "flex",
    borderTop: "1px solid var(--rule)",
    background: "var(--panel)",
    position: "sticky",
    bottom: 0,
  },
  tabItem: {
    flex: 1,
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    padding: "10px 4px 8px",
    textDecoration: "none",
    color: "var(--ink-soft)",
    fontSize: "11px",
    gap: "2px",
  },
  tabItemActive: {
    color: "var(--ink)",
    fontWeight: 600,
  },
  tabIcon: { fontSize: "20px", lineHeight: 1 },
  tabLabel: { fontFamily: "var(--font-sans)" },
};

'use client';

import { useEffect, useRef, useState } from 'react';
import { Bell, Search, Sparkles, Activity, Menu, WifiOff, AlertTriangle, CheckCircle2, Settings, LogIn, Smartphone } from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/auth-context';
import { useUIStore } from '@/stores/ui-store';
import { fetchWithTimeout, getApiUrl } from '@/lib/runtime-config';

type HealthState = 'checking' | 'online' | 'degraded' | 'offline';

export function Header() {
  const router = useRouter();
  const { user, token } = useAuth();
  const { toggleSidebar } = useUIStore();
  const [searchQuery, setSearchQuery] = useState('');
  const [healthState, setHealthState] = useState<HealthState>('checking');
  const [notifOpen, setNotifOpen] = useState(false);
  const [pendingApprovals, setPendingApprovals] = useState(0);
  const [isNative, setIsNative] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setIsNative(Capacitor.isNativePlatform());
  }, []);

  const initials = user?.name
    ? user.name
        .split(/\s+/)
        .map((p) => p[0])
        .join('')
        .substring(0, 2)
        .toUpperCase()
    : 'LU';

  useEffect(() => {
    let active = true;
    const checkStatus = async () => {
      try {
        const apiUrl = getApiUrl();
        const res = await fetchWithTimeout(`${apiUrl}/api/health`, {}, 2000).catch(() => null);
        if (!active) return;
        if (!res || !res.ok) {
          setHealthState('offline');
          setPendingApprovals(0);
          return;
        }
        const data = await res.json().catch(() => null);
        if (!active) return;
        setHealthState(data?.status === 'healthy' ? 'online' : 'degraded');

        const appRes = await fetchWithTimeout(`${apiUrl}/api/v1/approvals?status=PENDING`, {}, 2000).catch(() => null);
        if (active && appRes?.ok) {
          const appData = await appRes.json().catch(() => null);
          if (Array.isArray(appData?.data)) {
            setPendingApprovals(appData.data.length);
          }
        }
      } catch {
        if (active) setHealthState('offline');
      }
    };

    checkStatus();
    const interval = setInterval(checkStatus, 15000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
      if (e.key === 'Escape') {
        setNotifOpen(false);
      }
    };
    const onClickOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('mousedown', onClickOutside);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('mousedown', onClickOutside);
    };
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) {
      router.push('/templates');
      return;
    }
    router.push(`/templates?q=${encodeURIComponent(q)}`);
  };

  return (
    <header className="pt-[env(safe-area-inset-top,0px)] border-b border-[#262a31] bg-[#0b0d0f] sticky top-0 z-30 shrink-0">
      <div className="h-14 sm:h-16 flex items-center justify-between px-3 sm:px-6 gap-2">
        {/* Mobile Hamburger Menu + Search */}
        <div className="flex items-center gap-2 sm:gap-4 flex-1 min-w-0">
          <button
            onClick={toggleSidebar}
            className="p-2 rounded-lg text-slate-300 hover:text-white bg-zinc-800/50 md:hidden shrink-0 border border-zinc-700/50 active:scale-95 transition-transform"
            aria-label="Toggle navigation menu"
          >
            <Menu className="w-5 h-5" />
          </button>

          <form onSubmit={handleSearchSubmit} className="relative w-full max-w-[180px] xs:max-w-xs sm:max-w-sm md:max-w-md">
            <Search className="w-4 h-4 absolute left-2.5 sm:left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search templates..."
              aria-label="Search templates"
              className="w-full bg-[#13161a] border border-[#262a31] rounded-lg pl-8 sm:pl-9 pr-2 sm:pr-14 py-1.5 text-xs text-slate-200 placeholder-slate-400 focus:outline-none focus:border-teal-600 transition-colors"
            />
            <kbd className="hidden md:inline-block absolute right-2.5 top-1/2 -translate-y-1/2 px-1.5 py-0.5 text-[10px] font-mono bg-zinc-800 text-slate-400 rounded border border-zinc-700">
              Ctrl+K
            </kbd>
          </form>
        </div>

        {/* Header Actions */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <Link
            href="/workflows/new"
            className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg bg-gradient-to-r from-teal-600 to-emerald-700 text-xs font-semibold text-white shadow-md shadow-teal-600/20 hover:opacity-95 transition-opacity active:scale-95"
            aria-label="Create new workflow"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">New Workflow</span>
          </Link>

          {/* Live System Health Badge */}
          <Link
            href="/settings"
            className={`hidden lg:flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-medium ${
              healthState === 'online'
                ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
                : healthState === 'degraded'
                ? 'bg-amber-500/10 border-amber-500/20 text-amber-400'
                : isNative
                ? 'bg-teal-600/10 border-teal-600/20 text-teal-300'
                : 'bg-rose-500/10 border-rose-500/20 text-rose-400'
            }`}
            title="Click to configure API Server URL"
          >
            {healthState === 'online' ? (
              <Activity className="w-3.5 h-3.5 animate-pulse" />
            ) : healthState === 'degraded' ? (
              <AlertTriangle className="w-3.5 h-3.5" />
            ) : isNative ? (
              <Smartphone className="w-3.5 h-3.5" />
            ) : (
              <WifiOff className="w-3.5 h-3.5" />
            )}
            <span>
              {healthState === 'online'
                ? 'Online'
                : healthState === 'degraded'
                ? 'Degraded'
                : healthState === 'checking'
                ? 'Checking...'
                : isNative
                ? 'Standalone'
                : 'Offline'}
            </span>
          </Link>

          {/* Notifications dropdown */}
          <div className="relative" ref={notifRef}>
            <button
              onClick={() => setNotifOpen((prev) => !prev)}
              className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-zinc-800/60 transition-colors relative"
              aria-label="Notifications"
            >
              <Bell className="w-4 h-4" />
              {(pendingApprovals > 0 || (!isNative && healthState === 'offline')) && (
                <span
                  className={`w-2 h-2 rounded-full absolute top-1.5 right-1.5 ring-2 ring-[#0b0d0f] ${
                    pendingApprovals > 0 ? 'bg-amber-400' : 'bg-rose-500'
                  }`}
                />
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 mt-2 w-72 bg-[#13161a] border border-[#262a31] rounded-xl shadow-2xl p-3 z-50 space-y-2.5 text-xs">
                <div className="flex items-center justify-between pb-2 border-b border-[#262a31]">
                  <span className="font-semibold text-white">System Status</span>
                  <span
                    className={`text-[10px] font-mono uppercase ${
                      healthState === 'online'
                        ? 'text-emerald-400'
                        : healthState === 'degraded'
                        ? 'text-amber-400'
                        : isNative
                        ? 'text-teal-300'
                        : 'text-rose-400'
                    }`}
                  >
                    {healthState === 'offline' && isNative ? 'standalone' : healthState}
                  </span>
                </div>

                {healthState === 'offline' ? (
                  isNative ? (
                    <div className="space-y-1.5 text-[11px] text-slate-300 leading-relaxed">
                      <p className="text-emerald-300 font-medium">Standalone Phone Mode active</p>
                      <p>
                        Direct Phone Alerts &amp; Standalone Phone AI work on-device with no laptop or backend server. Set a PC/Cloud URL in Settings only for server-backed Workflows &amp; Vault.
                      </p>
                    </div>
                  ) : (
                    <p className="text-slate-300 leading-relaxed text-[11px]">
                      Backend API is unreachable. Running in local preview mode. Start the API server or set your server URL in Settings.
                    </p>
                  )
                ) : healthState === 'online' ? (
                  <div className="flex items-center gap-2 text-emerald-300 text-[11px]">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>API, database, and queue are online.</span>
                  </div>
                ) : (
                  <p className="text-amber-300 text-[11px]">
                    API responded, but PostgreSQL or Redis may not be connected.
                  </p>
                )}

                {pendingApprovals > 0 && (
                  <Link
                    href="/executions"
                    onClick={() => setNotifOpen(false)}
                    className="block p-2 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-300 hover:bg-amber-500/20 transition-colors"
                  >
                    {pendingApprovals} pending approval request(s) waiting review →
                  </Link>
                )}

                <div className="pt-2 border-t border-[#262a31] flex items-center justify-between gap-2">
                  <Link
                    href="/settings"
                    onClick={() => setNotifOpen(false)}
                    className="inline-flex items-center gap-1 text-[11px] text-teal-400 hover:text-teal-300"
                  >
                    <Settings className="w-3 h-3" />
                    <span>Settings</span>
                  </Link>
                  {!token && (
                    <Link
                      href="/login"
                      onClick={() => setNotifOpen(false)}
                      className="inline-flex items-center gap-1 text-[11px] text-slate-300 hover:text-white"
                    >
                      <LogIn className="w-3 h-3" />
                      <span>Sign In</span>
                    </Link>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* User avatar */}
          <Link
            href={token ? '/settings' : '/login'}
            className="flex items-center gap-2 pl-1 hover:opacity-90 transition-opacity"
            title={token ? user?.email || 'Account Settings' : 'Sign In / Local Preview Mode'}
          >
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-teal-700/30 border border-teal-600/40 text-teal-300 text-xs font-semibold flex items-center justify-center">
              {initials}
            </div>
            <div className="hidden xl:block text-left text-xs">
              <p className="font-medium text-slate-200 leading-tight">{user?.name || 'Local User'}</p>
              <p className="text-[10px] text-slate-400 leading-tight">
                {user?.email || 'local@autopilot.ai'}
              </p>
            </div>
          </Link>
        </div>
      </div>
    </header>
  );
}

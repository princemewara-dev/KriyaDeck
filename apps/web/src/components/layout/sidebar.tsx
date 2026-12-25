'use client';

import { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  GitBranch,
  PlayCircle,
  KeyRound,
  Blocks,
  Bot,
  Layers,
  Settings,
  Cpu,
  ChevronRight,
  Sparkles,
  X,
  Smartphone,
} from 'lucide-react';

import { useAuth } from '@/context/auth-context';
import { useUIStore } from '@/stores/ui-store';
import { fetchWithTimeout, getApiUrl } from '@/lib/runtime-config';

const navigation = [
  { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { name: 'Phone Alerts', href: '/telegram', icon: Smartphone },
  { name: 'AI Agents', href: '/ai-agent', icon: Bot },
  { name: 'Templates', href: '/templates', icon: Layers },
  { name: 'Workflows', href: '/workflows', icon: GitBranch },
  { name: 'Settings', href: '/settings', icon: Settings },
  { name: 'Testing Lab', href: '/demo', icon: Sparkles },
  { name: 'Executions', href: '/executions', icon: PlayCircle },
  { name: 'Integrations', href: '/integrations', icon: Blocks },
  { name: 'Credentials', href: '/credentials', icon: KeyRound },
];

export function Sidebar() {
  const pathname = usePathname();
  const { activeWorkspace } = useAuth();
  const { sidebarOpen, setSidebarOpen } = useUIStore();
  const [apiHost, setApiHost] = useState('Local Mode');
  const [isOnline, setIsOnline] = useState(false);
  const [isNative, setIsNative] = useState(false);

  useEffect(() => {
    setIsNative(Capacitor.isNativePlatform());
  }, []);

  useEffect(() => {
    let active = true;
    const check = async () => {
      const apiUrl = getApiUrl();
      try {
        const parsed = new URL(apiUrl);
        if (active) setApiHost(parsed.host);
      } catch {
        if (active) setApiHost(apiUrl);
      }
      const res = await fetchWithTimeout(`${apiUrl}/api/health`, {}, 2000).catch(() => null);
      if (active) setIsOnline(Boolean(res?.ok));
    };
    check();
    const interval = setInterval(check, 15000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [pathname]);

  const handleLinkClick = () => {
    if (window.innerWidth < 768) {
      setSidebarOpen(false);
    }
  };

  return (
    <>
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 md:hidden transition-opacity"
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed md:static inset-y-0 left-0 z-50 w-64 bg-[#0d1322] border-r border-[#262a31] flex flex-col shrink-0 pt-[env(safe-area-inset-top,0px)] pb-[env(safe-area-inset-bottom,0px)] transform transition-transform duration-200 ease-in-out ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
        }`}
      >
        <div className="h-16 flex items-center justify-between px-6 border-b border-[#262a31]">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-teal-600 to-emerald-600 flex items-center justify-center shadow-lg shadow-teal-600/25">
              <Cpu className="w-5 h-5 text-white" />
            </div>
            <div>
              <span className="font-bold tracking-tight text-white flex items-center gap-1.5 text-base">
                KriyaDeck <span className="text-xs px-1.5 py-0.5 rounded bg-teal-600/20 text-teal-400 font-mono">AI</span>
              </span>
              <span className="text-[10px] text-slate-400 block -mt-0.5">Self-Hosted Engine</span>
            </div>
          </div>

          <button
            onClick={() => setSidebarOpen(false)}
            className="md:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-zinc-800 transition-colors"
            aria-label="Close sidebar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 py-4 px-3 space-y-1 overflow-y-auto">
          <div className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Platform
          </div>
          {navigation.map((item) => {
            const isActive = pathname === item.href || (item.href !== '/dashboard' && pathname?.startsWith(item.href));
            const Icon = item.icon;
            return (
              <Link
                key={item.name}
                href={item.href}
                onClick={handleLinkClick}
                className={`flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-teal-700/15 text-teal-400 border border-teal-600/30'
                    : 'text-slate-300 hover:bg-zinc-800/60 hover:text-white'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Icon className={`w-4 h-4 ${isActive ? 'text-teal-400' : 'text-slate-400'}`} />
                  <span>{item.name}</span>
                </div>
                {isActive && <ChevronRight className="w-3.5 h-3.5 text-teal-400" />}
              </Link>
            );
          })}
        </div>

        <Link
          href="/settings"
          onClick={handleLinkClick}
          className="p-4 border-t border-[#262a31] bg-[#0a0f1d]/50 hover:bg-zinc-900/60 transition-colors block"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                isOnline ? 'bg-emerald-500 animate-pulse' : isNative ? 'bg-teal-400' : 'bg-rose-500'
              }`}
            />
            <div className="text-xs truncate">
              <p className="font-medium text-slate-200 truncate">
                {activeWorkspace?.name || 'My Workspace'}
              </p>
              <p className="text-[10px] text-slate-400 truncate">
                {isOnline ? `Connected · ${apiHost}` : isNative ? 'Standalone Phone Mode' : `Offline · ${apiHost}`}
              </p>
            </div>
          </div>
        </Link>
      </aside>
    </>
  );
}

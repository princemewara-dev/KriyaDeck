import type { Metadata, Viewport } from 'next';
import './globals.css';
import { Sidebar } from '@/components/layout/sidebar';
import { Header } from '@/components/layout/header';
import { AuthProvider } from '@/context/auth-context';

export const metadata: Metadata = {
  title: 'KriyaDeck - Standalone AI Automation Studio',
  description: 'AI-First Visual Workflow Automation & Autonomous Multi-Agent Orchestration',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className="h-[100dvh] bg-background text-foreground flex antialiased overflow-hidden">
        <AuthProvider>
          <Sidebar />
          <div className="flex-1 flex flex-col min-w-0 overflow-hidden w-full">
            <Header />
            <main className="flex-1 overflow-y-auto p-3 sm:p-6 md:p-8">
              {children}
            </main>
          </div>
        </AuthProvider>
      </body>
    </html>
  );
}

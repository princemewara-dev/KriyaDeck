'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  KeyRound,
  Plus,
  Trash2,
  Lock,
  ShieldCheck,
  AlertTriangle,
} from 'lucide-react';
import { useAuth } from '@/context/auth-context';
import { fetchWithTimeout, getApiUrl, getAuthHeaders } from '@/lib/runtime-config';

interface CredentialItem {
  id: string;
  name: string;
  type: string;
  maskedSecret: string;
  createdAt: string;
}

export default function CredentialsPage() {
  const { activeWorkspace } = useAuth();
  const [credentials, setCredentials] = useState<CredentialItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [offlineError, setOfflineError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const [name, setName] = useState('');
  const [type, setType] = useState('groq');
  const [apiKey, setApiKey] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchCredentials = async () => {
    setOfflineError(null);
    const apiUrl = getApiUrl();
    try {
      const res = await fetchWithTimeout(
        `${apiUrl}/api/v1/credentials`,
        { headers: getAuthHeaders(activeWorkspace?.id) },
        2500
      );

      if (!res.ok) {
        const errData = await res.json().catch(() => null);
        throw new Error(errData?.error || `HTTP ${res.status}`);
      }
      const data = await res.json();
      if (data?.success && Array.isArray(data.data)) {
        setCredentials(data.data);
      } else {
        setCredentials([]);
      }
    } catch {
      setOfflineError(`Backend API (${apiUrl}) is unreachable. Real secrets can only be encrypted and saved when the backend server is online.`);
      setCredentials([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCredentials();
  }, [activeWorkspace]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !apiKey.trim()) return;
    setSubmitting(true);
    setFormError(null);

    const apiUrl = getApiUrl();
    try {
      const res = await fetchWithTimeout(
        `${apiUrl}/api/v1/credentials`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...getAuthHeaders(activeWorkspace?.id),
          },
          body: JSON.stringify({
            name: name.trim(),
            type,
            data: { apiKey: apiKey.trim() },
          }),
        },
        3000
      );

      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success || !data?.data) {
        throw new Error(data?.error || `Server rejected request (HTTP ${res.status})`);
      }

      setCredentials((prev) => [data.data, ...prev.filter((c) => c.id !== data.data.id)]);
      setIsModalOpen(false);
      setName('');
      setApiKey('');
      setOfflineError(null);
    } catch (err: any) {
      setFormError(
        `Could not save encrypted credential to ${apiUrl}. Secret was NOT stored in plain text or discarded silently. (${err?.message || 'Backend offline'})`
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to remove this credential?')) return;
    const apiUrl = getApiUrl();
    try {
      const res = await fetchWithTimeout(
        `${apiUrl}/api/v1/credentials/${id}`,
        { method: 'DELETE', headers: getAuthHeaders(activeWorkspace?.id) },
        2500
      );
      if (!res.ok) throw new Error('Delete failed');
      setCredentials((prev) => prev.filter((c) => c.id !== id));
    } catch {
      setOfflineError('Could not delete credential — backend server is unreachable.');
    }
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-semibold mb-2">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>AES-256-GCM Vault</span>
          </div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Credentials Vault</h1>
          <p className="text-xs text-slate-400 mt-1">
            Encrypted at rest on your backend server with authenticated tags. Never stored in browser localStorage.
          </p>
        </div>

        <button
          onClick={() => {
            setFormError(null);
            setIsModalOpen(true);
          }}
          className="self-start sm:self-auto whitespace-nowrap shrink-0 flex items-center gap-2 px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-600 text-white text-xs font-semibold shadow-lg shadow-teal-700/30 transition-all"
        >
          <Plus className="w-4 h-4" />
          <span>Add Credential</span>
        </button>
      </div>

      {offlineError && (
        <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-300 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
            <span>{offlineError}</span>
          </div>
          <Link href="/settings" className="font-semibold text-amber-200 hover:underline shrink-0">
            Configure API URL →
          </Link>
        </div>
      )}

      {loading ? (
        <div className="p-12 text-center text-xs text-slate-400">Loading credentials vault...</div>
      ) : credentials.length === 0 ? (
        <div className="bg-[#13161a] border border-[#262a31] rounded-2xl p-10 sm:p-12 text-center">
          <div className="w-12 h-12 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center mx-auto mb-3 text-emerald-400">
            <Lock className="w-6 h-6" />
          </div>
          <h3 className="text-sm font-semibold text-white">No Credentials Stored</h3>
          <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
            Store keys for Groq (free tier), OpenRouter, Gemini, OpenAI, Anthropic, Slack, Gmail, LinkedIn, or PostgreSQL.
            Local Ollama needs no API key!
          </p>
          <button
            onClick={() => {
              setFormError(null);
              setIsModalOpen(true);
            }}
            className="mt-6 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-600 text-white text-xs font-semibold"
          >
            <Plus className="w-4 h-4" />
            <span>Create First Credential</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {credentials.map((c) => (
            <div
              key={c.id}
              className="bg-[#13161a] border border-[#262a31] rounded-xl p-5 flex flex-col justify-between shadow-sm"
            >
              <div>
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center">
                      <KeyRound className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="text-sm font-semibold text-white">{c.name}</h4>
                      <span className="text-[10px] font-mono text-slate-400 uppercase">{c.type}</span>
                    </div>
                  </div>

                  <button
                    onClick={() => handleDelete(c.id)}
                    className="p-1.5 rounded hover:bg-rose-950/60 text-slate-500 hover:text-rose-400 transition-colors"
                    aria-label={`Delete ${c.name}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="mt-4 p-2.5 rounded-lg bg-[#0b0d0f] border border-[#262a31] font-mono text-xs text-slate-300 flex items-center justify-between">
                  <span>{c.maskedSecret || '••••••••'}</span>
                  <Lock className="w-3.5 h-3.5 text-emerald-400" />
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-zinc-800 text-[10px] text-slate-500 flex items-center justify-between">
                <span>AES-256-GCM Encrypted</span>
                <span>{new Date(c.createdAt).toLocaleDateString()}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {isModalOpen && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4 overflow-y-auto">
          <div className="bg-[#13161a] border border-[#262a31] rounded-2xl w-full max-w-md p-5 sm:p-6 shadow-2xl space-y-4 sm:space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-emerald-400" />
                <span>Store Secret Credential</span>
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-white text-xs"
              >
                Cancel
              </button>
            </div>

            {formError && (
              <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs">
                {formError}
              </div>
            )}

            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Credential Name
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Groq Free API Key"
                  className="w-full bg-[#0b0d0f] border border-[#262a31] rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-teal-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Type</label>
                <select
                  value={type}
                  onChange={(e) => setType(e.target.value)}
                  className="w-full bg-[#0b0d0f] border border-[#262a31] rounded-lg px-3 py-2 text-xs text-slate-200"
                >
                  <option value="groq">Groq API Key (Free Tier)</option>
                  <option value="openrouter">OpenRouter API Key (Free Models)</option>
                  <option value="gemini">Google Gemini Key (Free Tier)</option>
                  <option value="openai">OpenAI API Key</option>
                  <option value="anthropic">Anthropic API Key</option>
                  <option value="slack">Slack Bot Token</option>
                  <option value="telegram">Telegram Bot Token</option>
                  <option value="gmail">Gmail OAuth / App Password</option>
                  <option value="linkedin">LinkedIn OAuth Token</option>
                  <option value="postgres">PostgreSQL Connection URL</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Secret Key / Token
                </label>
                <input
                  type="password"
                  required
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder="Paste API key or token"
                  className="w-full bg-[#0b0d0f] border border-[#262a31] rounded-lg px-3 py-2 text-xs text-slate-200 font-mono focus:outline-none focus:border-teal-600"
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-lg shadow-emerald-600/20 transition-all disabled:opacity-50"
                >
                  {submitting ? 'Encrypting & Saving...' : 'Save Encrypted to Vault'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

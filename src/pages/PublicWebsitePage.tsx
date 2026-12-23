import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Globe, Lock } from 'lucide-react';
import { PublicWebsiteBundle } from '../types/website';
import { PublicWebsiteRenderer } from '../components/website/PublicWebsiteRenderer';
import { verifyNoPrivateDataLeakage } from '../services/websitePublicProjector';

/**
 * Deployment Mode B — Unauthenticated Public Institutional Website Route (#/site).
 * Consumes ONLY the strictly approved, sanitized PublicWebsiteBundle from:
 * 1) Server endpoint GET /api/public/website (when hosted on Mode B Node/Express server)
 * 2) Local sanitized public snapshot (`biddalok_public_website_snapshot`) when running offline/local.
 * NEVER reads private ERP tables, student records, or authenticated state directly.
 */
export const PublicWebsitePage: React.FC = () => {
  const navigate = useNavigate();
  const [bundle, setBundle] = useState<PublicWebsiteBundle | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;

    const loadApprovedPublicBundle = async () => {
      try {
        // 1. Try Mode B server public endpoint first (if running behind Express server)
        try {
          const res = await fetch('/api/public/website', {
            headers: { Accept: 'application/json' },
          });
          if (res.ok) {
            const data = (await res.json()) as PublicWebsiteBundle;
            if (data?.schemaVersion === '1.0' && verifyNoPrivateDataLeakage(data).safe) {
              if (active) {
                setBundle(data);
                setIsLoading(false);
              }
              return;
            }
          }
        } catch {
          // Offline or client-only mode: fall through to local approved public snapshot
        }

        // 2. Fallback to locally published sanitized snapshot (written only on explicit Publish)
        const raw = localStorage.getItem('biddalok_public_website_snapshot');
        if (raw) {
          const parsed = JSON.parse(raw) as PublicWebsiteBundle;
          if (parsed?.schemaVersion === '1.0' && verifyNoPrivateDataLeakage(parsed).safe) {
            if (active) setBundle(parsed);
          }
        }
      } catch {
        // ignore invalid snapshot
      } finally {
        if (active) setIsLoading(false);
      }
    };

    loadApprovedPublicBundle();
    return () => {
      active = false;
    };
  }, []);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-600 text-sm">
        প্রাতিষ্ঠানিক ওয়েবসাইট লোড হচ্ছে...
      </div>
    );
  }

  if (!bundle) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-6 text-center space-y-3">
          <div className="w-11 h-11 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center mx-auto">
            <Globe className="w-5 h-5" />
          </div>
          <h1 className="text-base font-bold text-slate-900">
            পাবলিক ওয়েবসাইট এখনো প্রকাশিত হয়নি
          </h1>
          <p className="text-xs text-slate-500 leading-relaxed">
            প্রতিষ্ঠান অ্যাডমিন ‘ওয়েবসাইট ম্যানেজমেন্ট’ মডিউল থেকে অনুমোদিত তথ্য প্রকাশ (Publish) করলে এখানে ওয়েবসাইটটি প্রদর্শিত হবে।
          </p>
          <button
            type="button"
            onClick={() => navigate('/login')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 cursor-pointer"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>অ্যাডমিন লগইন</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <PublicWebsiteRenderer
      bundle={bundle}
      mode="public"
      onRequestAdminLogin={() => navigate('/login')}
    />
  );
};

export default PublicWebsitePage;

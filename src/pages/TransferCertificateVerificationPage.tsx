/**
 * Privacy-Preserving Public Transfer Certificate (TC) Verification Portal.
 * Accessible without login via HashRouter: /#/verify/tc and /#/verify/tc/:token
 *
 * Strictly exposes ONLY minimum institution-approved validity metadata:
 * - Validity status (valid / revoked / superseded / not found)
 * - Issuing institution name & EIIN
 * - TC Number & Issue Date
 * - Student Name (Bn), Class & Session
 *
 * NEVER exposes date of birth, private address, parent mobile, financials, NID, signatures, or notes.
 */

import React, { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  ShieldCheck,
  ShieldX,
  ShieldAlert,
  Search,
  School,
  ArrowLeft,
  Info,
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { PublicTcVerificationRecord } from '../types/withdrawal';
import { verifyTransferCertificatePublic } from '../services/withdrawalService';
import { formatDateLongBn } from '../services/withdrawalResolvers';
import { toBengaliNumber } from '../utils/bengaliUtils';

export const TransferCertificateVerificationPage: React.FC = () => {
  const { token: routeToken } = useParams<{ token?: string }>();
  const [searchParams] = useSearchParams();
  const initialToken = routeToken || searchParams.get('token') || '';

  const { institution } = useAppStore();
  const [inputToken, setInputToken] = useState(initialToken);
  const [activeToken, setActiveToken] = useState(initialToken);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [source, setSource] = useState<'online_server' | 'local_offline' | 'unavailable'>(
    'unavailable'
  );
  const [record, setRecord] = useState<PublicTcVerificationRecord | null>(null);

  useEffect(() => {
    let mounted = true;
    const clean = activeToken.trim();
    if (!clean) {
      setRecord(null);
      setSearched(false);
      return;
    }

    setLoading(true);
    setSearched(true);

    verifyTransferCertificatePublic(clean)
      .then((res) => {
        if (!mounted) return;
        setSource(res.source);
        setRecord(res.found && res.record ? res.record : null);
      })
      .catch(() => {
        if (!mounted) return;
        setSource('unavailable');
        setRecord(null);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [activeToken]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setActiveToken(inputToken.trim());
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-between text-slate-800">
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-3xl mx-auto px-4 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-emerald-700 text-white flex items-center justify-center">
              <School className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-bold text-slate-900 text-base leading-tight">
                {institution?.nameBn || institution?.name || 'বিদ্যালোক ডিজিটাল সনদ যাচাই'}
              </h1>
              <p className="text-xs text-slate-500">
                বিদ্যালয় পরিত্যাগপত্র (Transfer Certificate) যাচাই পোর্টাল
              </p>
            </div>
          </div>

          <Link
            to="/"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            মূল পাতা
          </Link>
        </div>
      </header>

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 py-8 space-y-5">
        <form
          onSubmit={handleSubmit}
          className="bg-white border border-slate-200 rounded-xl p-5 space-y-3"
        >
          <label className="block text-sm font-bold text-slate-900">
            সনদ যাচাই কোড (Verification Token) প্রবেশ করান
          </label>
          <p className="text-xs text-slate-500">
            বিদ্যালয় পরিত্যাগপত্রের QR কোড স্ক্যান করে অথবা সনদের গোপন যাচাই টোকেন লিখে সনদের
            সত্যতা যাচাই করুন। ব্যক্তিগত গোপনীয়তা রক্ষার্থে সীমিত তথ্য প্রদর্শিত হয়।
          </p>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={inputToken}
                onChange={(e) => setInputToken(e.target.value)}
                placeholder="যেমন: BDLK-2026-..."
                className="w-full pl-9 pr-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-700"
              />
            </div>
            <button
              type="submit"
              disabled={loading || !inputToken.trim()}
              className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
            >
              {loading ? 'যাচাই হচ্ছে...' : 'যাচাই করুন'}
            </button>
          </div>
        </form>

        {searched && !loading && (
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            {!record ? (
              <div className="flex items-start gap-3 text-rose-800">
                <ShieldX className="w-6 h-6 shrink-0 text-rose-600 mt-0.5" />
                <div>
                  <div className="text-sm font-bold">কোনো বৈধ সনদ পাওয়া যায়নি</div>
                  <p className="text-xs text-slate-600 mt-1">
                    প্রদত্ত যাচাই কোডের সাথে কোনো ইস্যুকৃত বিদ্যালয় পরিত্যাগপত্রের মিল পাওয়া যায়নি।
                    {source === 'local_offline' &&
                      ' (বর্তমানে স্থানীয় অফলাইন ডাটাবেস থেকে যাচাই করা হয়েছে; অনলাইন সার্ভার সংযুক্ত না থাকলে কেবল এই ডিভাইসে ইস্যুকৃত সনদ যাচাইযোগ্য।)'}
                  </p>
                </div>
              </div>
            ) : (
              <>
                <div
                  className={`flex items-start gap-3 p-3.5 rounded-lg border ${
                    record.status === 'valid'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : record.status === 'revoked'
                        ? 'bg-rose-50 border-rose-200 text-rose-900'
                        : 'bg-amber-50 border-amber-200 text-amber-900'
                  }`}
                >
                  {record.status === 'valid' ? (
                    <ShieldCheck className="w-6 h-6 shrink-0 text-emerald-700" />
                  ) : record.status === 'revoked' ? (
                    <ShieldX className="w-6 h-6 shrink-0 text-rose-700" />
                  ) : (
                    <ShieldAlert className="w-6 h-6 shrink-0 text-amber-700" />
                  )}
                  <div>
                    <div className="text-sm font-bold">
                      {record.status === 'valid'
                        ? 'বৈধ বিদ্যালয় পরিত্যাগপত্র (Verified Transfer Certificate)'
                        : record.status === 'revoked'
                          ? 'এই সনদটি প্রতিষ্ঠান কর্তৃক বাতিল (REVOKED) করা হয়েছে'
                          : 'এই সনদটি সংশোধিত নতুন সংস্করণ দ্বারা প্রতিস্থাপিত হয়েছে'}
                    </div>
                    <div className="text-xs opacity-85 mt-0.5">
                      {record.institutionNameBn}
                      {record.institutionEiin
                        ? ` • ইআইআইএন (EIIN): ${toBengaliNumber(record.institutionEiin)}`
                        : ''}
                    </div>
                  </div>
                </div>

                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-1">
                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                    <dt className="text-slate-500">টিসি নম্বর (TC Number)</dt>
                    <dd className="font-mono font-bold text-slate-900 mt-0.5">{record.tcNumber}</dd>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                    <dt className="text-slate-500">ইস্যুর তারিখ</dt>
                    <dd className="font-semibold text-slate-900 mt-0.5">
                      {formatDateLongBn(record.issueDate)}
                    </dd>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                    <dt className="text-slate-500">শিক্ষার্থীর নাম</dt>
                    <dd className="font-semibold text-slate-900 mt-0.5">{record.studentNameBn}</dd>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                    <dt className="text-slate-500">শ্রেণি ও শিক্ষাবর্ষ</dt>
                    <dd className="font-semibold text-slate-900 mt-0.5">
                      {record.classNameBn} ({toBengaliNumber(record.sessionName)})
                    </dd>
                  </div>
                </dl>

                <div className="flex items-center gap-1.5 text-[11px] text-slate-500 pt-1">
                  <Info className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    যাচাইয়ের উৎস:{' '}
                    {source === 'online_server' ? 'প্রাতিষ্ঠানিক সার্ভার' : 'স্থানীয় অফলাইন সংরক্ষণাগার'}
                  </span>
                </div>
              </>
            )}
          </div>
        )}
      </main>

      <footer className="py-4 text-center text-[11px] text-slate-500 border-t border-slate-200 bg-white">
        Prepared by Biddalok – Education Management System
      </footer>
    </div>
  );
};

export default TransferCertificateVerificationPage;

import React from 'react';
import { Institution } from '../../types';
import { toBengaliNumber } from '../../utils/bengaliUtils';
import { Building2, Award } from 'lucide-react';

interface CommitteeLetterheadProps {
  institution: Institution | null | undefined;
  subTitle?: string;
  subTitleBadge?: string;
  memoNo?: string;
  date?: string;
  className?: string;
  showGovtApprovedHeader?: boolean;
}

/**
 * Official Institution Letterhead (প্রতিষ্ঠানের অফিশিয়াল প্যাড)
 * Standardized for all Committee documents, notices, office orders, and resolutions.
 * Fully relationally mapped from the Institution database model.
 */
export const CommitteeLetterhead: React.FC<CommitteeLetterheadProps> = ({
  institution,
  subTitle,
  subTitleBadge,
  memoNo,
  date,
  className = '',
  showGovtApprovedHeader = true
}) => {
  const nameBn = institution?.nameBn || institution?.name || 'বিদ্যালয়ের নাম';
  const nameEn = institution?.name || '';
  const address = institution?.addressBn || institution?.address || '';
  const eiin = institution?.eiin ? toBengaliNumber(institution.eiin) : '';
  const schoolCode = institution?.schoolCode ? toBengaliNumber(institution.schoolCode) : '';
  const mpoCode = institution?.mpoCode ? toBengaliNumber(institution.mpoCode) : '';
  const estYear = institution?.establishedYear || institution?.established 
    ? toBengaliNumber(institution.establishedYear || institution.established) 
    : '';
  const mobile = institution?.mobile || '';
  const email = institution?.email || '';
  const website = institution?.website || '';
  const logo = institution?.logoUrl || institution?.logo;

  return (
    <div className={`w-full font-['Noto_Serif_Bengali'] ${className}`}>
      
      {/* Top Govt/Board Approved Caption */}
      {showGovtApprovedHeader && (
        <div className="text-center text-[10px] font-bold tracking-wider text-slate-500 uppercase pb-1">
          গণপ্রজাতন্ত্রী বাংলাদেশ সরকার ও মাধ্যমিক ও উচ্চ শিক্ষা অধিদপ্তর অনুমোদিত
        </div>
      )}

      {/* Main Letterhead Layout: Logo on Left/Center, Info in Center */}
      <div className="flex items-center justify-between gap-4 pb-3">
        
        {/* Left: Official Logo */}
        <div className="shrink-0 w-20 h-20 sm:w-24 sm:h-24 flex items-center justify-center">
          {logo ? (
            <img 
              src={logo} 
              alt={nameBn} 
              className="w-full h-full object-contain filter drop-shadow-xs"
              crossOrigin="anonymous"
            />
          ) : (
            <div className="w-18 h-18 sm:w-20 sm:h-20 rounded-full border-2 border-emerald-800 bg-emerald-50 text-emerald-800 flex flex-col items-center justify-center p-1 text-center shadow-xs">
              <Building2 className="w-8 h-8 text-emerald-700 mb-0.5" />
              <span className="text-[8px] font-black leading-tight text-emerald-950">প্রতিষ্ঠিত</span>
              {estYear && <span className="text-[9px] font-bold text-emerald-900">{estYear}</span>}
            </div>
          )}
        </div>

        {/* Center: Institution Details */}
        <div className="flex-1 text-center space-y-1">
          {/* Bengali Name (Primary High-Prestige) */}
          <h1 className="text-2xl sm:text-3xl font-black text-slate-950 tracking-tight leading-tight">
            {nameBn}
          </h1>

          {/* English Name (Secondary) */}
          {nameEn && nameEn !== nameBn && (
            <h2 className="text-xs sm:text-sm font-bold text-slate-700 tracking-wider uppercase font-sans">
              {nameEn}
            </h2>
          )}

          {/* Address */}
          {address && (
            <p className="text-xs text-slate-800 font-medium leading-snug">
              {address}
            </p>
          )}

          {/* EIIN, School Code, MPO, Established Year */}
          <div className="flex items-center justify-center flex-wrap gap-x-3 gap-y-0.5 text-[11px] font-bold text-slate-700 pt-0.5">
            {eiin && <span>ইআইআইএন (EIIN): {eiin}</span>}
            {schoolCode && <span>• বিদ্যালয় কোড: {schoolCode}</span>}
            {mpoCode && <span>• এমপিও কোড: {mpoCode}</span>}
            {estYear && <span>• স্থাপিত: {estYear} খ্রি.</span>}
          </div>

          {/* Contacts: Mobile, Email, Web */}
          {(mobile || email || website) && (
            <div className="flex items-center justify-center flex-wrap gap-x-3 gap-y-0.5 text-[10px] text-slate-600 font-sans">
              {mobile && <span>মোবাইল: <strong className="font-mono text-slate-800">{mobile}</strong></span>}
              {email && <span>ইমেইল: <strong className="text-slate-800">{email}</strong></span>}
              {website && <span>ওয়েবসাইট: <strong className="text-slate-800">{website}</strong></span>}
            </div>
          )}
        </div>

        {/* Right Balance Box (Symmetric alignment for seal or memo QR) */}
        <div className="shrink-0 w-20 sm:w-24 hidden sm:flex flex-col items-center justify-center text-center opacity-80">
          <div className="w-14 h-14 rounded-xl border border-dashed border-slate-300 flex flex-col items-center justify-center text-slate-400 p-1">
            <Award className="w-5 h-5 text-slate-400 mb-0.5" />
            <span className="text-[8px] font-bold text-slate-500">অফিসিয়াল নথি</span>
          </div>
        </div>

      </div>

      {/* Official Double Border Pad Divider */}
      <div className="w-full">
        <div className="border-b-2 border-slate-900 w-full" />
        <div className="border-b border-slate-500 w-full mt-[2px]" />
      </div>

      {/* Optional Memo No & Date Bar */}
      {(memoNo || date) && (
        <div className="flex items-center justify-between text-xs font-bold text-slate-800 pt-2 pb-1 border-b border-slate-200">
          <div>
            {memoNo ? (
              <span>স্মারক নং: <span className="font-mono text-slate-900">{memoNo}</span></span>
            ) : <span />}
          </div>
          <div>
            {date ? (
              <span>তারিখ: <span className="font-mono text-slate-900">{date}</span> খ্রি.</span>
            ) : <span />}
          </div>
        </div>
      )}

      {/* Optional Document Title Banner */}
      {subTitle && (
        <div className="text-center my-4 space-y-1">
          {subTitleBadge && (
            <span className="inline-block px-3.5 py-0.5 rounded-full border border-slate-700 bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-800">
              {subTitleBadge}
            </span>
          )}
          <h2 className="text-base sm:text-lg font-black text-slate-950 underline underline-offset-4 tracking-wide">
            {subTitle}
          </h2>
        </div>
      )}

    </div>
  );
};

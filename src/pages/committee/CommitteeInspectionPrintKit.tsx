import React, { useState } from 'react';
import { 
  Printer, ArrowLeft, Download, Loader2 
} from 'lucide-react';
import { SubCommittee, ManagingCommitteeInfo, Institution } from '../../types';
import { toBengaliNumber } from '../../utils/bengaliUtils';
import { SUB_COMMITTEE_CATEGORIES } from '../../data/defaultCommitteeData';
import { CommitteeLetterhead } from '../../components/committee/CommitteeLetterhead';
import { exportCommitteeDocumentPdf } from '../../utils/committeePdfExporter';

interface CommitteeInspectionPrintKitProps {
  committee: ManagingCommitteeInfo;
  subCommittees: SubCommittee[];
  institution?: Institution | null;
  onBack: () => void;
  initialTemplate?: 'office_order' | 'wall_chart' | 'board_gazette';
  initialSubCommitteeId?: string;
}

export const CommitteeInspectionPrintKit: React.FC<CommitteeInspectionPrintKitProps> = ({
  committee,
  subCommittees = [],
  institution,
  onBack,
  initialTemplate = 'office_order',
  initialSubCommitteeId
}) => {
  const [selectedTemplate, setSelectedTemplate] = useState<'office_order' | 'wall_chart' | 'board_gazette'>(initialTemplate);
  const [selectedSubCommId, setSelectedSubCommId] = useState<string>(
    initialSubCommitteeId || (subCommittees[0]?.id || '')
  );
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  const selectedSubCommittee = subCommittees.find(s => s.id === selectedSubCommId) || subCommittees[0];

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPdf = async () => {
    setIsExportingPdf(true);
    try {
      const el = document.getElementById('printable-inspection-canvas');
      let filename = 'কমিটি_অফিস_আদেশ.pdf';
      const year = committee.year || new Date().getFullYear();
      if (selectedTemplate === 'wall_chart') {
        filename = `কমিটি_তালিকা_ও_পরিদর্শন_চার্ট_${year}.pdf`;
      } else if (selectedTemplate === 'board_gazette') {
        filename = `বোর্ড_অনুমোদিত_পরিচালনা_পর্ষদ_${year}.pdf`;
      } else if (selectedSubCommittee) {
        filename = `অফিস_আদেশ_${selectedSubCommittee.nameBn.replace(/\s+/g, '_')}_${selectedSubCommittee.academicYear}.pdf`;
      }
      await exportCommitteeDocumentPdf(el, { filename, orientation: 'portrait' });
    } finally {
      setIsExportingPdf(false);
    }
  };

  const todayBn = new Date().toLocaleDateString('bn-BD', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });

  const president = committee.members?.find(m => m.role === 'president');
  const headmasterName = institution?.headmasterNameBn || institution?.headmasterName || 'প্রধান শিক্ষক';
  const headmasterSignature = institution?.headmasterSignature;

  return (
    <div className="space-y-6 font-['Noto_Serif_Bengali']">
      
      {/* Control Bar (Hidden when printing) */}
      <div className="print:hidden bg-white p-4 rounded-3xl border border-slate-200/90 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="px-4 py-2 text-xs font-bold text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-xl flex items-center gap-2 transition-all cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>কমিটি ড্যাশবোর্ডে ফিরে যান</span>
          </button>
          
          <div className="h-4 w-px bg-slate-200" />

          {/* Template Selector Tabs */}
          <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl text-xs">
            <button
              type="button"
              onClick={() => setSelectedTemplate('office_order')}
              className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                selectedTemplate === 'office_order' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              উপ-কমিটি অফিস আদেশ
            </button>
            <button
              type="button"
              onClick={() => setSelectedTemplate('wall_chart')}
              className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                selectedTemplate === 'wall_chart' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              পরিদর্শন ফাইল ও ওয়াল চার্ট (A4)
            </button>
            <button
              type="button"
              onClick={() => setSelectedTemplate('board_gazette')}
              className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                selectedTemplate === 'board_gazette' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              বোর্ড কমিটি পূর্ণাঙ্গ শিট
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {/* Sub-Committee Selector if Office Order is selected */}
          {selectedTemplate === 'office_order' && subCommittees.length > 0 && (
            <div className="flex items-center gap-1.5 bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-200 text-xs">
              <span className="font-bold text-slate-500">উপ-কমিটি:</span>
              <select
                value={selectedSubCommId}
                onChange={e => setSelectedSubCommId(e.target.value)}
                className="bg-transparent font-bold text-slate-800 focus:outline-none cursor-pointer max-w-[200px]"
              >
                {subCommittees.map(sc => (
                  <option key={sc.id} value={sc.id}>{sc.nameBn}</option>
                ))}
              </select>
            </div>
          )}

          {/* Action 1: Download High-Res PDF on School Pad */}
          <button
            type="button"
            disabled={isExportingPdf}
            onClick={handleDownloadPdf}
            className="px-4 py-2 text-xs font-black text-white bg-emerald-800 hover:bg-emerald-900 disabled:opacity-50 rounded-xl shadow-md transition-all flex items-center gap-2 cursor-pointer"
            title="বাংলা ফন্ট অক্ষুণ্ণ রেখে প্রতিষ্ঠানের প্যাডে পিডিএফ ডাউনলোড করুন"
          >
            {isExportingPdf ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Download className="w-4 h-4" />
            )}
            <span>{isExportingPdf ? 'পিডিএফ তৈরি হচ্ছে...' : 'পিডিএফ ডাউনলোড'}</span>
          </button>

          {/* Action 2: Standard A4 Print */}
          <button
            type="button"
            onClick={handlePrint}
            className="px-4 py-2 text-xs font-bold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl shadow-2xs transition-all flex items-center gap-2 cursor-pointer"
          >
            <Printer className="w-4 h-4 text-slate-600" />
            <span>প্রিন্ট করুন</span>
          </button>
        </div>
      </div>

      {/* Printable Sheet Canvas Container */}
      <div 
        id="printable-inspection-canvas"
        className="bg-white mx-auto max-w-[210mm] min-h-[297mm] p-10 sm:p-14 border border-slate-300 shadow-lg print:shadow-none print:border-none print:m-0 print:p-8 text-slate-900 font-['Noto_Serif_Bengali']"
      >
        {/* ========================================================= */}
        {/* TEMPLATE 1: SUB-COMMITTEE FORMATION OFFICE ORDER */}
        {/* ========================================================= */}
        {selectedTemplate === 'office_order' && (
          selectedSubCommittee ? (
            <div className="space-y-6 text-xs leading-relaxed text-slate-900">
              
              {/* Institutional Official Letterhead with Logo */}
              <CommitteeLetterhead 
                institution={institution}
                subTitle={`বিষয়: ${selectedSubCommittee.nameBn} গঠন সংক্রান্ত অফিস আদেশ`}
                subTitleBadge="অফিস আদেশ"
                memoNo={selectedSubCommittee.orderNo || `বিউবি/${selectedSubCommittee.academicYear}/অঃআ-০১`}
                date={selectedSubCommittee.formationDate || todayBn}
              />

              {/* Subject & Reference */}
              <div className="pt-2 pb-1 space-y-1">
                <p className="text-slate-700">
                  <strong>সূত্র / ভিত্তি:</strong> {selectedSubCommittee.formationBasisBn || 'প্রধান শিক্ষকের প্রশাসনিক সিদ্ধান্ত ও প্রাতিষ্ঠানিক বিধি অনুযায়ী।'}
                </p>
              </div>

              {/* Office Order Body Text */}
              <div className="space-y-3 text-justify leading-relaxed">
                <p>
                  অত্র বিদ্যালয়ের সার্বিক শিক্ষা ও প্রশাসনিক শৃঙ্খলা সুষ্ঠুভাবে পরিচালনা এবং সরকারি ও শিক্ষা বোর্ডের নীতিমালা যথাযথ বাস্তবায়নের লক্ষ্যে নিম্নলিখিত সম্মানিত শিক্ষক, কর্মকর্তা ও ব্যক্তিবর্গের সমন্বয়ে <strong>{selectedSubCommittee.academicYear}</strong> শিক্ষাবর্ষের জন্য <strong>'{selectedSubCommittee.nameBn}'</strong> গঠন করা হলো:
                </p>

                {/* Committee Members Table */}
                <table className="w-full border-collapse border border-slate-400 text-xs my-4">
                  <thead>
                    <tr className="bg-slate-100">
                      <th className="border border-slate-400 p-2 text-center w-12">ক্রম</th>
                      <th className="border border-slate-400 p-2 text-left">নাম</th>
                      <th className="border border-slate-400 p-2 text-left">মূল পদবি / পরিচিতি</th>
                      <th className="border border-slate-400 p-2 text-left w-36">কমিটিতে দায়িত্ব</th>
                      <th className="border border-slate-400 p-2 text-center w-32">মোবাইল নম্বর</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(selectedSubCommittee.members || []).map((m, idx) => (
                      <tr key={m.id}>
                        <td className="border border-slate-400 p-2 text-center font-bold">
                          {toBengaliNumber(idx + 1)}
                        </td>
                        <td className="border border-slate-400 p-2 font-bold">
                          {m.nameBn || m.name}
                        </td>
                        <td className="border border-slate-400 p-2">
                          {m.designation || (m.isExternal ? 'বহিরাগত প্রতিনিধি' : 'শিক্ষক')}
                        </td>
                        <td className="border border-slate-400 p-2 font-bold text-slate-900">
                          {m.roleTitleBn}
                        </td>
                        <td className="border border-slate-400 p-2 text-center font-mono">
                          {m.mobile || '-'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {/* Terms of Reference (কার্যপরিধি) */}
                <div className="p-4 rounded-xl border border-slate-300 bg-slate-50/50 space-y-2 mt-4">
                  <h3 className="font-bold text-xs underline">কমিটির কার্যপরিধি (Terms of Reference - TOR):</h3>
                  <div className="space-y-1 text-slate-800 pl-2">
                    {selectedSubCommittee.remarks ? (
                      <p className="whitespace-pre-line leading-relaxed">{selectedSubCommittee.remarks}</p>
                    ) : (
                      <ul className="list-disc pl-4 space-y-1">
                        <li>কমিটির সকল কার্যক্রম নির্ধারিত সরকারি ও প্রাতিষ্ঠানিক বিধি অনুযায়ী পরিচালিত হবে।</li>
                        <li>প্রতি তিন মাস অন্তর নূন্যতম একটি সভা আহ্বান করে অগ্রগতি প্রতিবেদন প্রধান শিক্ষক বরাবর পেশ করতে হবে।</li>
                        <li>কোনো জরুরি পরিস্থিতি বা বিশেষ প্রয়োজনে তাৎক্ষণিকভাবে সভা আহ্বান ও কার্যবিবরণী সংরক্ষণ করতে হবে।</li>
                      </ul>
                    )}
                  </div>
                </div>

                <p className="pt-2">
                  এ আদেশ অবিলম্বে কার্যকর হবে এবং পরবর্তী নির্দেশ না দেওয়া পর্যন্ত বলবৎ থাকবে।
                </p>
              </div>

              {/* Signatures & Seal */}
              <div className="pt-16 grid grid-cols-2 gap-8 text-center text-xs">
                <div className="space-y-1">
                  {headmasterSignature ? (
                    <img 
                      src={headmasterSignature} 
                      alt="Headmaster Signature" 
                      className="h-10 mx-auto object-contain mb-1"
                      crossOrigin="anonymous"
                    />
                  ) : (
                    <div className="h-10" />
                  )}
                  <div className="border-t border-slate-900 w-48 mx-auto pt-1 font-bold">
                    প্রধান শিক্ষক / অধ্যক্ষ
                  </div>
                  <p className="text-[11px] font-bold text-slate-800">{headmasterName}</p>
                  <p className="text-[10px] text-slate-500">{institution?.nameBn || institution?.name}</p>
                </div>

                <div className="space-y-1">
                  <div className="h-10" />
                  <div className="border-t border-slate-900 w-48 mx-auto pt-1 font-bold">
                    সভাপতি
                  </div>
                  <p className="text-[11px] font-bold text-slate-800">
                    {president ? (president.nameBn || president.name) : 'ম্যানেজিং কমিটি / পরিচালনা পরিষদ'}
                  </p>
                  <p className="text-[10px] text-slate-500">{institution?.nameBn || institution?.name}</p>
                </div>
              </div>

              {/* Distribution & CC */}
              <div className="pt-8 text-[10px] text-slate-600 space-y-0.5 border-t border-slate-200 mt-6">
                <p className="font-bold text-slate-800">অনুলিপি সদয় অবগতি ও প্রয়োজনীয় কার্যার্থে প্রেরিত হলো:</p>
                <p>১. উপজেলা মাধ্যমিক শিক্ষা কর্মকর্তা, সংশ্লিষ্ট উপজেলা।</p>
                <p>২. সভাপতি, ম্যানেজিং কমিটি / পরিচালনা পরিষদ।</p>
                <p>৩. সংশ্লিষ্ট কমিটির আহ্বায়ক ও সকল সম্মানিত সদস্যবৃন্দ।</p>
                <p>৪. বিদ্যালয়ের নোটিশ বোর্ড ও অফিস গার্ড ফাইল।</p>
              </div>

            </div>
          ) : (
            <div className="p-12 text-center text-slate-400">
              কোনো উপ-কমিটি নির্বাচিত করা হয়নি।
            </div>
          )
        )}

        {/* ========================================================= */}
        {/* TEMPLATE 2: WALL CHART & INSPECTION FILE A4 TABLE */}
        {/* ========================================================= */}
        {selectedTemplate === 'wall_chart' && (
          <div className="space-y-6 text-xs text-slate-900">
            
            {/* Header with Pad */}
            <CommitteeLetterhead 
              institution={institution}
              subTitle={`সকল পরিচালনা ও উপ-কমিটির সামগ্রিক তালিকা ও চার্ট (${toBengaliNumber(committee.year || new Date().getFullYear())} শিক্ষাবর্ষ)`}
              subTitleBadge="পরিদর্শন চার্ট"
            />
            
            <p className="text-center text-[11px] text-slate-500 -mt-2">
              (প্রধান শিক্ষকের কার্যালয়ের বোর্ড ও শিক্ষা মন্ত্রণালয়/বোর্ড পরিদর্শন নথির জন্য সংকলিত)
            </p>

            {/* Master Table of All Committees */}
            <table className="w-full border-collapse border border-slate-400 text-xs">
              <thead>
                <tr className="bg-slate-100">
                  <th className="border border-slate-400 p-2 text-center w-10">ক্রম</th>
                  <th className="border border-slate-400 p-2 text-left">কমিটির নাম</th>
                  <th className="border border-slate-400 p-2 text-left">ক্যাটাগরি</th>
                  <th className="border border-slate-400 p-2 text-left">আহ্বায়ক / সভাপতি</th>
                  <th className="border border-slate-400 p-2 text-left">সদস্য-সচিব</th>
                  <th className="border border-slate-400 p-2 text-center w-14">সদস্য</th>
                  <th className="border border-slate-400 p-2 text-left">গঠনের ভিত্তি</th>
                </tr>
              </thead>
              <tbody>
                {/* Row 1: Main MC */}
                <tr className="bg-emerald-50/40 font-semibold">
                  <td className="border border-slate-400 p-2 text-center font-bold">০১</td>
                  <td className="border border-slate-400 p-2 font-bold text-slate-900">
                    {committee.titleBn || committee.nameBn || 'মূল ম্যানেজিং কমিটি'}
                  </td>
                  <td className="border border-slate-400 p-2">মূল পরিচালনা পর্ষদ</td>
                  <td className="border border-slate-400 p-2 font-bold">
                    {president ? (president.nameBn || president.name) : 'সভাপতি'}
                  </td>
                  <td className="border border-slate-400 p-2">
                    {headmasterName}
                  </td>
                  <td className="border border-slate-400 p-2 text-center font-bold">
                    {toBengaliNumber(committee.members?.length || 0)}
                  </td>
                  <td className="border border-slate-400 p-2">শিক্ষা বোর্ড অনুমোদন</td>
                </tr>

                {/* Sub Committees Rows */}
                {subCommittees.map((sc, idx) => {
                  const convener = sc.members?.find(m => m.role === 'convener') || sc.members?.[0];
                  const secretary = sc.members?.find(m => m.role === 'member_secretary');
                  const cat = SUB_COMMITTEE_CATEGORIES.find(c => c.id === sc.category);

                  return (
                    <tr key={sc.id}>
                      <td className="border border-slate-400 p-2 text-center font-bold">
                        {toBengaliNumber(idx + 2)}
                      </td>
                      <td className="border border-slate-400 p-2 font-bold text-slate-900">
                        {sc.nameBn}
                        {sc.isMandatoryProtection && (
                          <span className="text-[9px] text-rose-700 ml-1 font-sans">(মাউশি সুরক্ষা)</span>
                        )}
                      </td>
                      <td className="border border-slate-400 p-2 text-slate-600">
                        {cat?.nameBn || 'উপ-কমিটি'}
                      </td>
                      <td className="border border-slate-400 p-2 font-bold">
                        {convener ? (convener.nameBn || convener.name) : '-'}
                      </td>
                      <td className="border border-slate-400 p-2">
                        {secretary ? (secretary.nameBn || secretary.name) : '-'}
                      </td>
                      <td className="border border-slate-400 p-2 text-center font-bold">
                        {toBengaliNumber(sc.members?.length || 0)}
                      </td>
                      <td className="border border-slate-400 p-2 text-slate-600">
                        {sc.formationBasisBn || 'অফিস আদেশ'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {/* Official Sign-off Bottom */}
            <div className="pt-16 grid grid-cols-2 gap-8 text-center text-xs">
              <div className="space-y-1">
                {headmasterSignature ? (
                  <img 
                    src={headmasterSignature} 
                    alt="Headmaster Signature" 
                    className="h-10 mx-auto object-contain mb-1"
                    crossOrigin="anonymous"
                  />
                ) : (
                  <div className="h-10" />
                )}
                <div className="border-t border-slate-900 w-48 mx-auto pt-1 font-bold">
                  প্রধান শিক্ষক / অধ্যক্ষ
                </div>
                <p className="text-[11px] font-bold text-slate-800">{headmasterName}</p>
                <p className="text-[10px] text-slate-500">{institution?.nameBn || institution?.name}</p>
              </div>

              <div className="space-y-1">
                <div className="h-10" />
                <div className="border-t border-slate-900 w-48 mx-auto pt-1 font-bold">
                  সভাপতি
                </div>
                <p className="text-[11px] font-bold text-slate-800">
                  {president ? (president.nameBn || president.name) : 'ম্যানেজিং কমিটি / পরিচালনা পরিষদ'}
                </p>
                <p className="text-[10px] text-slate-500">{institution?.nameBn || institution?.name}</p>
              </div>
            </div>

          </div>
        )}

        {/* ========================================================= */}
        {/* TEMPLATE 3: BOARD GAZETTE ROSTER SHEET */}
        {/* ========================================================= */}
        {selectedTemplate === 'board_gazette' && (
          <div className="space-y-6 text-xs text-slate-900">
            
            {/* Header with Pad */}
            <CommitteeLetterhead 
              institution={institution}
              subTitle={`শিক্ষা বোর্ড অনুমোদিত ম্যানেজিং কমিটি / গভর্নিং বডি বিবরণী শিট (${toBengaliNumber(committee.year || new Date().getFullYear())})`}
              subTitleBadge="বোর্ড অনুমোদন বিবরণী"
              memoNo={committee.approvalResolutionNo || committee.resolutionNo}
              date={committee.approvalDate}
            />

            {/* Board Memo Meta */}
            <div className="grid grid-cols-2 text-xs font-bold border-b border-slate-200 pb-2">
              <div>
                <p>কমিটির ধরন: {committee.committeeType === 'adhoc' ? 'এডহক কমিটি' : 'নিয়মিত ম্যানেজিং কমিটি'}</p>
                <p>বোর্ড অনুমোদন স্মারক: {committee.approvalResolutionNo || committee.resolutionNo || '-'}</p>
              </div>
              <div className="text-right">
                <p>অনুমোদন তারিখ: {committee.approvalDate || '-'}</p>
                <p>মেয়াদকাল: {committee.startDate || '-'} থেকে {committee.endDate || '-'}</p>
              </div>
            </div>

            {/* Members Roster Table */}
            <table className="w-full border-collapse border border-slate-400 text-xs">
              <thead>
                <tr className="bg-slate-100">
                  <th className="border border-slate-400 p-2 text-center w-10">ক্রম</th>
                  <th className="border border-slate-400 p-2 text-left">সদস্যের নাম</th>
                  <th className="border border-slate-400 p-2 text-left">কমিটিতে পদবি</th>
                  <th className="border border-slate-400 p-2 text-center w-28">মোবাইল নম্বর</th>
                  <th className="border border-slate-400 p-2 text-center w-32">জাতীয় পরিচয়পত্র (NID)</th>
                  <th className="border border-slate-400 p-2 text-left">পেশা ও যোগ্যতা</th>
                </tr>
              </thead>
              <tbody>
                {(committee.members || []).map((m, idx) => (
                  <tr key={m.id}>
                    <td className="border border-slate-400 p-2 text-center font-bold">
                      {toBengaliNumber(idx + 1)}
                    </td>
                    <td className="border border-slate-400 p-2 font-bold">
                      {m.nameBn || m.name}
                    </td>
                    <td className="border border-slate-400 p-2 font-bold text-slate-800">
                      {m.roleTitleBn || m.role}
                    </td>
                    <td className="border border-slate-400 p-2 text-center font-mono">
                      {m.mobile || m.phone || '-'}
                    </td>
                    <td className="border border-slate-400 p-2 text-center font-mono">
                      {m.nid || '-'}
                    </td>
                    <td className="border border-slate-400 p-2">
                      {m.profession || m.educationalQualification || '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Bottom Signatures */}
            <div className="pt-16 grid grid-cols-2 gap-8 text-center text-xs">
              <div className="space-y-1">
                {headmasterSignature ? (
                  <img 
                    src={headmasterSignature} 
                    alt="Headmaster Signature" 
                    className="h-10 mx-auto object-contain mb-1"
                    crossOrigin="anonymous"
                  />
                ) : (
                  <div className="h-10" />
                )}
                <div className="border-t border-slate-900 w-48 mx-auto pt-1 font-bold">
                  সদস্য-সচিব ও প্রধান শিক্ষক
                </div>
                <p className="text-[11px] font-bold text-slate-800">{headmasterName}</p>
                <p className="text-[10px] text-slate-500">{institution?.nameBn || institution?.name}</p>
              </div>

              <div className="space-y-1">
                <div className="h-10" />
                <div className="border-t border-slate-900 w-48 mx-auto pt-1 font-bold">
                  সভাপতি
                </div>
                <p className="text-[11px] font-bold text-slate-800">
                  {president ? (president.nameBn || president.name) : 'ম্যানেজিং কমিটি / পরিচালনা পরিষদ'}
                </p>
                <p className="text-[10px] text-slate-500">{institution?.nameBn || institution?.name}</p>
              </div>
            </div>

          </div>
        )}

      </div>

    </div>
  );
};

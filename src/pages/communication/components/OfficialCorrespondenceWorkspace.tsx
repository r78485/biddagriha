import React, { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  ArrowLeft,
  Bell,
  Download,
  FileText,
  FolderOpen,
  Globe,
  Plus,
  Save,
  Send,
  Trash2,
  Wand2,
} from 'lucide-react';
import { db } from '../../../db/database';
import { useAppStore } from '../../../store/useAppStore';
import { nextAtomicSequence } from '../../../services/withdrawalService';
import {
  ForwardingEnclosureItem,
  OfficialDocumentDraftPayload,
  WebsiteNotice,
} from '../../../types';
import {
  getBengaliInstitutionAcronym,
  toBengaliNumber,
} from '../../../utils/bengaliUtils';
import { generateId } from '../../../utils/generateId';
import {
  exportReactElementToPdf,
  formatInstitutionAddressLine,
  resolveHeadmasterSignatory,
} from '../../../utils/institutionalPrintPdf';
import { toast } from '../../../utils/toast';

export type CorrespondenceDocType = 'notice' | 'circular' | 'forwarding';

interface OfficialCorrespondenceWorkspaceProps {
  docType: CorrespondenceDocType;
  onBack: () => void;
}

export const OfficialCorrespondenceWorkspace: React.FC<
  OfficialCorrespondenceWorkspaceProps
> = ({ docType, onBack }) => {
  const language = useAppStore((s) => s.language);
  const institution = useAppStore((s) => s.institution);
  const staff = useAppStore((s) => s.staff);
  const updateWebsiteConfig = useAppStore((s) => s.updateWebsiteConfig);

  const isBn = language === 'bn';
  const fmt = (v: string | number) => (isBn ? toBengaliNumber(v) : String(v));

  const headSignatory = useMemo(
    () => resolveHeadmasterSignatory(institution, staff, isBn),
    [institution, staff, isBn]
  );

  const instName = isBn
    ? institution?.nameBn || institution?.name || 'শিক্ষা প্রতিষ্ঠান'
    : institution?.name || 'Educational Institution';
  const addressLine = formatInstitutionAddressLine(institution, isBn);

  const acronym = useMemo(() => {
    if (isBn) {
      return getBengaliInstitutionAcronym(institution?.nameBn || institution?.name || 'বি');
    }
    return (institution?.name || 'INST')
      .split(/\s+/)
      .map((w) => w[0])
      .join('')
      .toUpperCase()
      .slice(0, 5);
  }, [institution, isBn]);

  const typeMeta = useMemo(() => {
    if (docType === 'notice') {
      return {
        title: isBn ? 'অফিসিয়াল নোটিশ বোর্ড ও বিজ্ঞপ্তি' : 'Official Notice Board',
        headingDoc: isBn ? 'বিজ্ঞপ্তি / নোটিশ' : 'OFFICIAL NOTICE',
        prefixBn: 'বিজ্ঞপ্তি',
        prefixEn: 'NTC',
        icon: Bell,
        accent: 'indigo',
      };
    }
    if (docType === 'circular') {
      return {
        title: isBn ? 'দাপ্তরিক পরিপত্র ও সার্কুলার' : 'Administrative Circulars',
        headingDoc: isBn ? 'পরিপত্র / অফিস সার্কুলার' : 'ADMINISTRATIVE CIRCULAR',
        prefixBn: 'পরিপত্র',
        prefixEn: 'CIR',
        icon: FileText,
        accent: 'emerald',
      };
    }
    return {
      title: isBn ? 'অগ্রগামী পত্র (ফরওয়ার্ডিং লেটার)' : 'Official Forwarding Letter',
      headingDoc: isBn ? 'অগ্রগামী পত্র' : 'FORWARDING LETTER',
      prefixBn: 'অগ্র',
      prefixEn: 'FWD',
      icon: Send,
      accent: 'amber',
    };
  }, [docType, isBn]);

  const makeInitialPayload = (): OfficialDocumentDraftPayload => {
    const today = new Date().toISOString().split('T')[0];
    const yr = today.slice(0, 4);
    const baseMemo = isBn
      ? `${acronym}/${typeMeta.prefixBn}/${toBengaliNumber(yr)}/${toBengaliNumber('01')}`
      : `${acronym}/${typeMeta.prefixEn}/${yr}/01`;

    if (docType === 'notice') {
      return {
        memoNo: baseMemo,
        issueDate: today,
        category: 'general',
        targetAudience: isBn
          ? 'সকল শিক্ষক, শিক্ষার্থী ও অভিভাবকবৃন্দ'
          : 'All Teachers, Students & Guardians',
        subject: '',
        bodyText: '',
        copyToList: [
          isBn ? 'নোটিশ বোর্ড ও শ্রেণিকক্ষসমূহ' : 'Notice Board & All Classrooms',
          isBn ? 'প্রতিষ্ঠানের ওয়েবসাইট ও অফিস নথি' : 'Institution Website & Office File',
        ],
        signatoryName: headSignatory.name,
        signatoryTitle: headSignatory.title,
        signatorySignature: headSignatory.signature,
        syncToWebsite: false,
      };
    }

    if (docType === 'circular') {
      return {
        memoNo: baseMemo,
        issueDate: today,
        category: 'administrative',
        targetAudience: isBn
          ? 'সকল শিক্ষক ও কর্মকর্তা-কর্মচারীবৃন্দ'
          : 'All Teaching & Administrative Staff',
        subject: '',
        bodyText: '',
        copyToList: [
          isBn ? 'সহকারী প্রধান শিক্ষক / একাডেমিক শাখা' : 'Assistant Head Teacher / Academic Wing',
          isBn ? 'হিসাব ও প্রশাসন শাখা' : 'Accounts & Administration Section',
          isBn ? 'সংরক্ষণ নথি' : 'Master Archive File',
        ],
        signatoryName: headSignatory.name,
        signatoryTitle: headSignatory.title,
        signatorySignature: headSignatory.signature,
      };
    }

    return {
      memoNo: baseMemo,
      issueDate: today,
      recipientTitle: isBn ? 'উপজেলা মাধ্যমিক শিক্ষা অফিসার' : 'Upazila Secondary Education Officer',
      recipientOffice: isBn ? 'উপজেলা মাধ্যমিক শিক্ষা অফিস' : 'Upazila Secondary Education Office',
      recipientAddress: addressLine,
      referenceMemo: '',
      subject: '',
      salutation: isBn ? 'জনাব,' : 'Dear Sir / Madam,',
      bodyText: '',
      enclosures: [
        {
          id: generateId('enc_'),
          description: '',
          quantityOrPages: isBn ? '০১ সেট' : '01 Set',
        },
      ],
      copyToList: [isBn ? 'অফিস নথি' : 'Office File'],
      signatoryName: headSignatory.name,
      signatoryTitle: headSignatory.title,
      signatorySignature: headSignatory.signature,
    };
  };

  const [activeDraftId, setActiveDraftId] = useState<string>(() => generateId(`${docType}_`));
  const [payload, setPayload] = useState<OfficialDocumentDraftPayload>(makeInitialPayload);
  const [showArchive, setShowArchive] = useState<boolean>(false);
  const [isExporting, setIsExporting] = useState<boolean>(false);

  useEffect(() => {
    setActiveDraftId(generateId(`${docType}_`));
    setPayload(makeInitialPayload());
  }, [docType]);

  const savedDrafts =
    useLiveQuery(async () => {
      const list = await db.communicationDrafts.where('type').equals(docType).toArray();
      return list.sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
    }, [docType]) || [];

  const handleGenerateNextMemo = async () => {
    const yr = (payload.issueDate || new Date().toISOString()).slice(0, 4);
    const seq = await nextAtomicSequence(`COMM_${docType.toUpperCase()}_${yr}`, typeMeta.prefixEn, yr);
    const seqPadded = String(seq).padStart(2, '0');
    const memoNo = isBn
      ? `${acronym}/${typeMeta.prefixBn}/${toBengaliNumber(yr)}/${toBengaliNumber(seqPadded)}`
      : `${acronym}/${typeMeta.prefixEn}/${yr}/${seqPadded}`;
    setPayload((prev) => ({ ...prev, memoNo }));
  };

  const handleSignatorySelect = (staffId: string) => {
    if (!staffId) {
      setPayload((prev) => ({
        ...prev,
        signatoryStaffId: undefined,
        signatoryName: headSignatory.name,
        signatoryTitle: headSignatory.title,
        signatorySignature: headSignatory.signature,
      }));
      return;
    }
    const found = staff.find((s) => s.id === staffId);
    if (found) {
      setPayload((prev) => ({
        ...prev,
        signatoryStaffId: found.id,
        signatoryName: isBn ? found.nameBn || found.name : found.name,
        signatoryTitle: isBn
          ? found.designationBn || found.designation
          : found.designation,
        signatorySignature: found.signaturePhoto || '',
      }));
    }
  };

  const handleSave = async () => {
    if (!payload.subject.trim()) {
      toast.error(isBn ? 'পত্রের বিষয় লিখুন।' : 'Please enter subject.');
      return;
    }
    const now = new Date().toISOString();
    let nextPayload = { ...payload };

    if (docType === 'notice' && payload.syncToWebsite) {
      const noticeId = payload.linkedWebsiteNoticeId || generateId('wn_');
      nextPayload = { ...nextPayload, linkedWebsiteNoticeId: noticeId };
      const webNotice: WebsiteNotice = {
        id: noticeId,
        titleBn: payload.subject.trim(),
        titleEn: payload.subject.trim(),
        category: payload.category || 'general',
        summaryBn: payload.bodyText.trim().slice(0, 140),
        bodyBn: payload.bodyText.trim(),
        publishDate: payload.issueDate || now.split('T')[0],
        pinned: false,
        status: 'published',
        createdAt: now,
        updatedAt: now,
      };
      updateWebsiteConfig((prev) => {
        const existingList = Array.isArray(prev.notices) ? prev.notices : [];
        const exists = existingList.some((n) => n.id === noticeId);
        const notices = exists
          ? existingList.map((n) => (n.id === noticeId ? { ...n, ...webNotice, createdAt: n.createdAt } : n))
          : [webNotice, ...existingList];
        return { ...prev, notices };
      });
    }

    await db.communicationDrafts.put({
      id: activeDraftId,
      type: docType,
      title: nextPayload.subject.trim(),
      updatedAt: now,
      data: nextPayload,
    });
    setPayload(nextPayload);

    toast.success(
      docType === 'notice' && nextPayload.syncToWebsite
        ? isBn
          ? 'নোটিশ সংরক্ষিত ও ওয়েবসাইট নোটিশ বোর্ডে প্রকাশিত হয়েছে!'
          : 'Notice saved and published to Public Website!'
        : isBn
        ? 'দাপ্তরিক নথি আর্কাইভে সংরক্ষিত হয়েছে!'
        : 'Document saved to archive!'
    );
  };

  const renderLetterSheet = (forPdf = false) => {
    const validEnclosures = (payload.enclosures || []).filter((e) => e.description.trim());
    const validCopyTo = (payload.copyToList || []).filter((c) => c.trim());

    return (
      <div
        data-pdf-page={forPdf ? 'true' : undefined}
        style={{
          width: '794px',
          minHeight: '1123px',
          padding: '50px 58px',
          boxSizing: 'border-box',
          backgroundColor: '#ffffff',
          color: '#0f172a',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          fontFamily: "'Hind Siliguri', 'Noto Sans Bengali', system-ui, sans-serif",
        }}
      >
        <div>
          {/* Official Letterhead */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              borderBottom: '2.5px solid #0f172a',
              paddingBottom: '12px',
              marginBottom: '16px',
            }}
          >
            <div style={{ width: '68px' }}>
              {(institution?.logoUrl || institution?.logo) && (
                <img
                  src={institution.logoUrl || institution.logo}
                  alt="Logo"
                  style={{ width: '58px', height: '58px', objectFit: 'contain' }}
                />
              )}
            </div>
            <div style={{ flex: 1, textAlign: 'center' }}>
              <div style={{ fontSize: '23px', fontWeight: 800, lineHeight: 1.25 }}>
                {instName}
              </div>
              {addressLine && (
                <div style={{ fontSize: '12.5px', color: '#334155', marginTop: '2px' }}>
                  {addressLine}
                </div>
              )}
              <div style={{ fontSize: '11.5px', color: '#475569', marginTop: '2px', fontWeight: 600 }}>
                {[
                  institution?.eiin ? `EIIN: ${fmt(institution.eiin)}` : '',
                  institution?.mpoCode ? `MPO: ${fmt(institution.mpoCode)}` : '',
                  institution?.mobile ? `${isBn ? 'মোবাইল' : 'Phone'}: ${institution.mobile}` : '',
                ]
                  .filter(Boolean)
                  .join(' • ')}
              </div>
            </div>
            <div style={{ width: '68px' }} />
          </div>

          {/* Memo & Date */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              fontSize: '13px',
              fontWeight: 600,
              marginBottom: '20px',
            }}
          >
            <div>
              {isBn ? 'স্মারক নং: ' : 'Memo No: '}
              {payload.memoNo}
            </div>
            <div>
              {isBn ? 'তারিখ: ' : 'Date: '}
              {fmt(payload.issueDate)}
            </div>
          </div>

          {docType === 'forwarding' ? (
            <>
              <div style={{ fontSize: '13.5px', lineHeight: 1.65, marginBottom: '16px' }}>
                <div>{isBn ? 'বরাবর,' : 'To,'}</div>
                <div style={{ fontWeight: 700 }}>{payload.recipientTitle}</div>
                {payload.recipientOffice && <div>{payload.recipientOffice}</div>}
                {payload.recipientAddress && <div>{payload.recipientAddress}</div>}
              </div>

              {payload.referenceMemo && (
                <div style={{ fontSize: '12.5px', color: '#334155', marginBottom: '10px' }}>
                  <strong>{isBn ? 'সূত্র: ' : 'Ref: '}</strong>
                  {payload.referenceMemo}
                </div>
              )}

              <div style={{ fontSize: '14px', fontWeight: 700, marginBottom: '14px' }}>
                {isBn ? 'বিষয়: ' : 'Subject: '}
                {payload.subject || (isBn ? '[বিষয় লিখুন]' : '[Enter Subject]')}
              </div>

              {payload.salutation && (
                <div style={{ fontSize: '13.5px', marginBottom: '8px' }}>
                  {payload.salutation}
                </div>
              )}

              <div
                style={{
                  fontSize: '13.5px',
                  lineHeight: 1.8,
                  whiteSpace: 'pre-wrap',
                  textAlign: 'justify',
                  marginBottom: '18px',
                }}
              >
                {payload.bodyText ||
                  (isBn
                    ? 'সবিনয় নিবেদন এই যে, উপযুক্ত বিষয়ের প্রেক্ষিতে প্রয়োজনীয় কাগজপত্রাদি সদয় অবগতি ও পরবর্তী প্রয়োজনীয় ব্যবস্থা গ্রহণের জন্য এতদসঙ্গে প্রেরণ করা হলো।'
                    : 'With due respect, the enclosed documents are forwarded herewith for your kind perusal and necessary action.')}
              </div>

              {validEnclosures.length > 0 && (
                <div style={{ marginBottom: '20px' }}>
                  <div style={{ fontSize: '13px', fontWeight: 700, marginBottom: '6px' }}>
                    {isBn ? 'সংযুক্তিসমূহ:' : 'Enclosures:'}
                  </div>
                  <table
                    style={{
                      width: '100%',
                      borderCollapse: 'collapse',
                      fontSize: '12.5px',
                    }}
                  >
                    <thead>
                      <tr style={{ backgroundColor: '#f8fafc' }}>
                        <th style={{ border: '1px solid #94a3b8', padding: '5px 8px', width: '48px' }}>
                          {isBn ? 'ক্রম' : 'SL'}
                        </th>
                        <th style={{ border: '1px solid #94a3b8', padding: '5px 8px', textAlign: 'left' }}>
                          {isBn ? 'কাগজপত্রের বিবরণ' : 'Document Description'}
                        </th>
                        <th style={{ border: '1px solid #94a3b8', padding: '5px 8px', width: '110px' }}>
                          {isBn ? 'সংখ্যা / পৃষ্ঠা' : 'Pages / Qty'}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {validEnclosures.map((enc, idx) => (
                        <tr key={enc.id}>
                          <td
                            style={{
                              border: '1px solid #94a3b8',
                              padding: '5px 8px',
                              textAlign: 'center',
                            }}
                          >
                            {fmt(idx + 1)}
                          </td>
                          <td style={{ border: '1px solid #94a3b8', padding: '5px 8px' }}>
                            {enc.description}
                          </td>
                          <td
                            style={{
                              border: '1px solid #94a3b8',
                              padding: '5px 8px',
                              textAlign: 'center',
                            }}
                          >
                            {enc.quantityOrPages}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          ) : (
            <>
              <div style={{ textAlign: 'center', marginBottom: '16px' }}>
                <span
                  style={{
                    display: 'inline-block',
                    padding: '4px 18px',
                    border: '1.5px solid #0f172a',
                    borderRadius: '999px',
                    fontSize: '15px',
                    fontWeight: 800,
                  }}
                >
                  {typeMeta.headingDoc}
                </span>
              </div>

              <div
                style={{
                  textAlign: 'center',
                  fontSize: '15.5px',
                  fontWeight: 800,
                  marginBottom: '16px',
                  textDecoration: 'underline',
                }}
              >
                {isBn ? 'বিষয়: ' : 'Subject: '}
                {payload.subject || (isBn ? '[শিরোনাম / বিষয় লিখুন]' : '[Enter Subject]')}
              </div>

              {payload.targetAudience && (
                <div style={{ fontSize: '13px', fontWeight: 600, marginBottom: '10px' }}>
                  {isBn ? 'প্রাপক / প্রযোজ্য: ' : 'Attention: '}
                  {payload.targetAudience}
                </div>
              )}

              <div
                style={{
                  fontSize: '14px',
                  lineHeight: 1.85,
                  whiteSpace: 'pre-wrap',
                  textAlign: 'justify',
                  marginBottom: '24px',
                }}
              >
                {payload.bodyText ||
                  (isBn
                    ? 'সংশ্লিষ্ট সকলের অবগতির জন্য জানানো যাচ্ছে যে...'
                    : 'All concerned are hereby informed that...')}
              </div>
            </>
          )}
        </div>

        {/* Signatory & Copy To Footer */}
        <div>
          <div
            style={{
              display: 'flex',
              justifyContent: 'flex-end',
              marginBottom: validCopyTo.length > 0 ? '24px' : '8px',
            }}
          >
            <div style={{ textAlign: 'center', minWidth: '190px' }}>
              {payload.signatorySignature && (
                <img
                  src={payload.signatorySignature}
                  alt="Signature"
                  style={{
                    height: '36px',
                    objectFit: 'contain',
                    margin: '0 auto 4px auto',
                    display: 'block',
                  }}
                />
              )}
              <div
                style={{
                  borderTop: '1px solid #0f172a',
                  paddingTop: '4px',
                  fontSize: '13px',
                  fontWeight: 700,
                }}
              >
                {payload.signatoryName || payload.signatoryTitle}
              </div>
              <div style={{ fontSize: '11.5px', color: '#334155' }}>
                {payload.signatoryTitle}
              </div>
              <div style={{ fontSize: '11px', color: '#475569' }}>{instName}</div>
            </div>
          </div>

          {validCopyTo.length > 0 && (
            <div
              style={{
                borderTop: '1px dashed #cbd5e1',
                paddingTop: '10px',
                fontSize: '11.5px',
                color: '#334155',
              }}
            >
              <div style={{ fontWeight: 700, marginBottom: '3px' }}>
                {isBn ? 'সদয় অবগতি ও কার্যার্থে অনুলিপি:' : 'Copy forwarded for information & action:'}
              </div>
              <ol style={{ margin: 0, paddingLeft: '18px' }}>
                {validCopyTo.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ol>
            </div>
          )}
        </div>
      </div>
    );
  };

  const handleDownloadPdf = async () => {
    if (!payload.subject.trim()) {
      toast.error(isBn ? 'ডাউনলোডের আগে বিষয় লিখুন।' : 'Enter subject before downloading.');
      return;
    }
    setIsExporting(true);
    try {
      await handleSave();
      await exportReactElementToPdf(
        renderLetterSheet(true),
        `${docType}_${payload.memoNo.replace(/[^\w\u0980-\u09FF-]+/g, '_')}.pdf`
      );
    } finally {
      setIsExporting(false);
    }
  };

  const Icon = typeMeta.icon;

  return (
    <div className="space-y-4">
      {/* Top Bar */}
      <div className="bg-white rounded-xl border border-slate-200 px-4 py-3 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-600"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center">
            <Icon className="w-4 h-4" />
          </div>
          <div>
            <h1 className="text-sm sm:text-base font-bold text-slate-900">{typeMeta.title}</h1>
            <p className="text-[11px] text-slate-500">
              {isBn
                ? `স্মারক সংরক্ষণ, লেটারহেড প্রিভিউ ও A4 PDF এক্সপোর্ট • সংরক্ষিত আর্কাইভ: ${fmt(savedDrafts.length)}টি`
                : `Official letterhead composer & A4 PDF • Saved in archive: ${savedDrafts.length}`}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setActiveDraftId(generateId(`${docType}_`));
              setPayload(makeInitialPayload());
            }}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{isBn ? 'নতুন পত্র' : 'New'}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowArchive((v) => !v)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <FolderOpen className="w-3.5 h-3.5" />
            <span>
              {isBn ? `আর্কাইভ (${fmt(savedDrafts.length)})` : `Archive (${savedDrafts.length})`}
            </span>
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-indigo-300 bg-indigo-50 text-indigo-800 text-xs font-bold hover:bg-indigo-100"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{isBn ? 'সংরক্ষণ' : 'Save'}</span>
          </button>
          <button
            type="button"
            disabled={isExporting}
            onClick={handleDownloadPdf}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{isExporting ? (isBn ? 'তৈরি হচ্ছে...' : 'Exporting...') : 'A4 PDF'}</span>
          </button>
        </div>
      </div>

      {/* Archive Drawer */}
      {showArchive && (
        <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-2">
          <div className="text-xs font-bold text-slate-800">
            {isBn ? 'সংরক্ষিত আর্কাইভ তালিকা' : 'Saved Correspondence Archive'}
          </div>
          {savedDrafts.length === 0 ? (
            <div className="text-xs text-slate-400 py-3">
              {isBn ? 'কোনো সংরক্ষিত পত্র নেই।' : 'No saved documents yet.'}
            </div>
          ) : (
            <div className="divide-y divide-slate-100 max-h-52 overflow-y-auto">
              {savedDrafts.map((dr) => (
                <div
                  key={dr.id}
                  className="py-2 flex items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <div className="font-semibold text-slate-800">{dr.title}</div>
                    <div className="text-[11px] text-slate-500">
                      {dr.data?.memoNo} • {fmt((dr.updatedAt || '').slice(0, 10))}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveDraftId(dr.id);
                        setPayload(dr.data);
                        setShowArchive(false);
                      }}
                      className="px-2.5 py-1 rounded-md bg-indigo-50 text-indigo-700 font-semibold hover:bg-indigo-100"
                    >
                      {isBn ? 'লোড করুন' : 'Load'}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await db.communicationDrafts.delete(dr.id);
                        toast.success(isBn ? 'মুছে ফেলা হয়েছে' : 'Deleted');
                      }}
                      className="p-1 text-rose-600 hover:bg-rose-50 rounded"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Split Editor + Live Letterhead Preview */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Editor Form */}
        <div className="xl:col-span-5 bg-white rounded-xl border border-slate-200 p-4 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                {isBn ? 'স্মারক নং *' : 'Memo No *'}
              </label>
              <div className="flex gap-1">
                <input
                  type="text"
                  value={payload.memoNo}
                  onChange={(e) => setPayload((p) => ({ ...p, memoNo: e.target.value }))}
                  className="flex-1 border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-semibold"
                />
                <button
                  type="button"
                  onClick={handleGenerateNextMemo}
                  title={isBn ? 'পরবর্তী ক্রমিক স্মারক তৈরি' : 'Generate Next Sequence'}
                  className="px-2 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-700"
                >
                  <Wand2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                {isBn ? 'ইস্যু তারিখ *' : 'Issue Date *'}
              </label>
              <input
                type="date"
                value={payload.issueDate}
                onChange={(e) => setPayload((p) => ({ ...p, issueDate: e.target.value }))}
                className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-semibold"
              />
            </div>
          </div>

          {docType === 'forwarding' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  {isBn ? 'প্রাপকের পদবি *' : 'Recipient Designation *'}
                </label>
                <input
                  type="text"
                  value={payload.recipientTitle || ''}
                  onChange={(e) => setPayload((p) => ({ ...p, recipientTitle: e.target.value }))}
                  placeholder={isBn ? 'চেয়ারম্যান / জেলা শিক্ষা অফিসার' : 'Chairman / DEO'}
                  className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  {isBn ? 'দপ্তর / কার্যালয়ের নাম' : 'Recipient Office'}
                </label>
                <input
                  type="text"
                  value={payload.recipientOffice || ''}
                  onChange={(e) => setPayload((p) => ({ ...p, recipientOffice: e.target.value }))}
                  className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  {isBn ? 'ঠিকানা' : 'Office Address'}
                </label>
                <input
                  type="text"
                  value={payload.recipientAddress || ''}
                  onChange={(e) =>
                    setPayload((p) => ({ ...p, recipientAddress: e.target.value }))
                  }
                  className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  {isBn ? 'সূত্র / রেফারেন্স স্মারক (ঐচ্ছিক)' : 'Reference Memo'}
                </label>
                <input
                  type="text"
                  value={payload.referenceMemo || ''}
                  onChange={(e) => setPayload((p) => ({ ...p, referenceMemo: e.target.value }))}
                  className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs"
                />
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  {isBn ? 'ক্যাটাগরি' : 'Category'}
                </label>
                <select
                  value={payload.category || 'general'}
                  onChange={(e) =>
                    setPayload((p) => ({
                      ...p,
                      category: e.target.value as OfficialDocumentDraftPayload['category'],
                    }))
                  }
                  className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-semibold"
                >
                  <option value="general">{isBn ? 'সাধারণ' : 'General'}</option>
                  <option value="exam">{isBn ? 'পরীক্ষা সংক্রান্ত' : 'Examination'}</option>
                  <option value="admission">{isBn ? 'ভর্তি সংক্রান্ত' : 'Admission'}</option>
                  <option value="holiday">{isBn ? 'ছুটির বিজ্ঞপ্তি' : 'Holiday'}</option>
                  <option value="scholarship">{isBn ? 'বৃত্তি ও উপবৃত্তি' : 'Scholarship'}</option>
                  <option value="administrative">
                    {isBn ? 'প্রশাসনিক নির্দেশনা' : 'Administrative'}
                  </option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  {isBn ? 'প্রযোজ্য / প্রাপক' : 'Target Audience'}
                </label>
                <input
                  type="text"
                  value={payload.targetAudience || ''}
                  onChange={(e) => setPayload((p) => ({ ...p, targetAudience: e.target.value }))}
                  className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              {isBn ? 'বিষয় / শিরোনাম *' : 'Subject / Heading *'}
            </label>
            <input
              type="text"
              value={payload.subject}
              onChange={(e) => setPayload((p) => ({ ...p, subject: e.target.value }))}
              placeholder={
                isBn
                  ? 'পত্রের মূল বিষয় লিখুন...'
                  : 'Enter official subject...'
              }
              className="w-full border border-slate-300 rounded-lg px-2.5 py-2 text-xs font-semibold"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              {isBn ? 'মূল বিবরণ *' : 'Body Content *'}
            </label>
            <textarea
              rows={6}
              value={payload.bodyText}
              onChange={(e) => setPayload((p) => ({ ...p, bodyText: e.target.value }))}
              placeholder={
                isBn
                  ? 'বিস্তারিত বিবরণ লিখুন...'
                  : 'Write full official body text...'
              }
              className="w-full border border-slate-300 rounded-lg px-2.5 py-2 text-xs leading-relaxed"
            />
          </div>

          {docType === 'forwarding' && (
            <div className="space-y-2 border-t border-slate-100 pt-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-700">
                  {isBn ? 'সংযুক্ত কাগজপত্রের তালিকা' : 'Enclosures'}
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setPayload((p) => ({
                      ...p,
                      enclosures: [
                        ...(p.enclosures || []),
                        {
                          id: generateId('enc_'),
                          description: '',
                          quantityOrPages: isBn ? '০১ ফর্দ' : '01 Page',
                        },
                      ],
                    }))
                  }
                  className="text-xs font-semibold text-indigo-600 hover:underline"
                >
                  + {isBn ? 'সংযুক্তি যোগ' : 'Add Row'}
                </button>
              </div>
              {(payload.enclosures || []).map((enc: ForwardingEnclosureItem, idx: number) => (
                <div key={enc.id} className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={enc.description}
                    onChange={(e) =>
                      setPayload((p) => ({
                        ...p,
                        enclosures: (p.enclosures || []).map((item, i) =>
                          i === idx ? { ...item, description: e.target.value } : item
                        ),
                      }))
                    }
                    placeholder={isBn ? 'কাগজপত্রের নাম...' : 'Document description...'}
                    className="flex-1 border border-slate-300 rounded-lg px-2 py-1.5 text-xs"
                  />
                  <input
                    type="text"
                    value={enc.quantityOrPages}
                    onChange={(e) =>
                      setPayload((p) => ({
                        ...p,
                        enclosures: (p.enclosures || []).map((item, i) =>
                          i === idx ? { ...item, quantityOrPages: e.target.value } : item
                        ),
                      }))
                    }
                    className="w-24 border border-slate-300 rounded-lg px-2 py-1.5 text-xs text-center"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setPayload((p) => ({
                        ...p,
                        enclosures: (p.enclosures || []).filter((_, i) => i !== idx),
                      }))
                    }
                    className="p-1 text-rose-500 hover:bg-rose-50 rounded"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              {isBn ? 'অনুলিপি (প্রতি লাইনে একটি)' : 'Copy To (One per line)'}
            </label>
            <textarea
              rows={2}
              value={(payload.copyToList || []).join('\n')}
              onChange={(e) =>
                setPayload((p) => ({ ...p, copyToList: e.target.value.split('\n') }))
              }
              className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 border-t border-slate-100 pt-2">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                {isBn ? 'স্বাক্ষরকারী কর্মকর্তা (HR থেকে)' : 'Signatory Officer'}
              </label>
              <select
                value={payload.signatoryStaffId || ''}
                onChange={(e) => handleSignatorySelect(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-semibold"
              >
                <option value="">
                  {isBn
                    ? `প্রধান শিক্ষক / অধ্যক্ষ (${headSignatory.name || 'ডিফল্ট'})`
                    : `Head Teacher (${headSignatory.name || 'Default'})`}
                </option>
                {staff.map((s) => (
                  <option key={s.id} value={s.id}>
                    {isBn ? s.nameBn || s.name : s.name} —{' '}
                    {isBn ? s.designationBn || s.designation : s.designation}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {docType === 'notice' && (
            <label className="flex items-center gap-2 p-2.5 rounded-lg bg-indigo-50/70 border border-indigo-200 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(payload.syncToWebsite)}
                onChange={(e) =>
                  setPayload((p) => ({ ...p, syncToWebsite: e.target.checked }))
                }
                className="w-4 h-4 rounded text-indigo-600"
              />
              <Globe className="w-4 h-4 text-indigo-600 shrink-0" />
              <span className="text-xs font-semibold text-indigo-900">
                {isBn
                  ? 'সংরক্ষণের সাথে প্রতিষ্ঠানের পাবলিক ওয়েবসাইট নোটিশ বোর্ডে প্রকাশ করুন'
                  : 'Publish directly to Public Website Notice Board on save'}
              </span>
            </label>
          )}
        </div>

        {/* Live A4 Preview */}
        <div className="xl:col-span-7 bg-slate-200/70 rounded-xl border border-slate-200 p-3 sm:p-5 overflow-x-auto flex justify-center">
          <div className="shadow-lg border border-slate-300 bg-white origin-top scale-[0.72] sm:scale-[0.82] md:scale-[0.88] xl:scale-[0.82] -mb-44 sm:-mb-32">
            {renderLetterSheet(false)}
          </div>
        </div>
      </div>
    </div>
  );
};

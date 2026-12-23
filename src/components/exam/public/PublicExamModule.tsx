import React, { useState, useMemo, useRef } from 'react';
import { 
  Award, 
  FileDown,
  RefreshCw,
  Eye,
  Search, 
  Edit3, 
  Check, 
  X, 
  Users, 
  Building2, 
  Calendar, 
  Filter, 
  Sparkles, 
  CheckCircle2, 
  AlertCircle,
  FileSpreadsheet,
  Layers,
  GraduationCap
} from 'lucide-react';
import { useAppStore } from '../../../store/useAppStore';
import { Student } from '../../../types';
import { defaultMasterPublicExams } from '../../../constants/masterLookups';
import { isClassMatch, isSessionMatch, isGroupMatch, isSectionMatch } from '../../../utils/academicRelations';
import { isActiveStudent } from '../../../utils/studentStatus';
import { toBengaliNumber } from '../../../utils/bengaliUtils';
import { downloadExamReportPDF } from '../../../utils/pdfGenerator';

export const PublicExamModule: React.FC = () => {
  const {
    language,
    institution,
    academicSessions,
    academicClasses,
    academicGroups,
    academicSections,
    students,
    masterPublicExams,
    updateStudent
  } = useAppStore();

  const isBn = language === 'bn';
  const reportRef = useRef<HTMLDivElement>(null);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);

  // Available public exams
  const publicExams = useMemo(() => {
    return (masterPublicExams && masterPublicExams.length > 0) 
      ? masterPublicExams 
      : defaultMasterPublicExams;
  }, [masterPublicExams]);

  // Filters
  const defaultSession = academicSessions?.find(s => s.isDefault)?.name || academicSessions?.[0]?.name || '2026';
  const [selectedSession, setSelectedSession] = useState<string>(defaultSession);
  const [selectedExamCode, setSelectedExamCode] = useState<string>('SSC');
  const [selectedClassFilter, setSelectedClassFilter] = useState<string>('auto');
  const [selectedGroup, setSelectedGroup] = useState<string>('all');
  const [selectedSection, setSelectedSection] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Editing state for board roll & reg
  const [editingStudentId, setEditingStudentId] = useState<string | null>(null);
  const [editBoardRoll, setEditBoardRoll] = useState<string>('');
  const [editBoardReg, setEditBoardReg] = useState<string>('');

  // Active view: 'list' | 'print'
  const [isPrintView, setIsPrintView] = useState<boolean>(false);

  // Active public exam item
  const currentPublicExam = useMemo(() => {
    return publicExams.find(e => e.code === selectedExamCode || e.id === selectedExamCode) || publicExams[0];
  }, [publicExams, selectedExamCode]);

  // Match examinees according to selected public exam level (PEC/EBT -> 5, JSC/JDC -> 8, SSC/Dakhil -> 10, HSC/Alim -> 12) or explicit class override
  const candidateStudents = useMemo(() => {
    const examToken = (currentPublicExam?.code || selectedExamCode || '').toLowerCase();
    return (students || []).filter(st => {
      if (!isActiveStudent(st)) return false;
      const matchSes = isSessionMatch(st, selectedSession, academicSessions);
      if (!matchSes) return false;

      if (selectedClassFilter !== 'auto') {
        if (!isClassMatch(st, selectedClassFilter, academicClasses)) return false;
      } else {
        const clsName = (st.class || '').toLowerCase();
        let isTargetClass = false;
        if (examToken.includes('pec') || examToken.includes('ebt') || examToken.includes('5')) {
          isTargetClass = clsName.includes('5') || clsName.includes('৫') || clsName.includes('five') || clsName.includes('পঞ্চম');
        } else if (examToken.includes('jsc') || examToken.includes('jdc') || examToken.includes('8')) {
          isTargetClass = clsName.includes('8') || clsName.includes('৮') || clsName.includes('eight') || clsName.includes('অষ্টম');
        } else if (examToken.includes('hsc') || examToken.includes('alim') || examToken.includes('12')) {
          isTargetClass = clsName.includes('12') || clsName.includes('১২') || clsName.includes('twelve') || clsName.includes('দ্বাদশ') || clsName.includes('hsc') || clsName.includes('alim') || clsName.includes('আলিম');
        } else {
          isTargetClass = clsName.includes('10') || clsName.includes('১০') || clsName.includes('ten') || clsName.includes('দশম') || clsName.includes('ssc') || clsName.includes('দাখিল') || clsName.includes('dakhil');
        }
        if (!isTargetClass) return false;
      }

      const matchGrp = selectedGroup === 'all' || isGroupMatch(st, selectedGroup, academicGroups);
      if (!matchGrp) return false;

      const matchSec = selectedSection === 'all' || isSectionMatch(st, selectedSection, academicSections);
      if (!matchSec) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchName = (st.name || '').toLowerCase().includes(q) || (st.nameBn || '').toLowerCase().includes(q);
        const matchRoll = (st.roll || '').includes(q) || (st.boardRollNo || '').includes(q);
        const matchReg = (st.registrationNo || '').includes(q) || (st.studentId || '').toLowerCase().includes(q);
        if (!matchName && !matchRoll && !matchReg) return false;
      }

      return true;
    }).sort((a, b) => {
      const rA = parseInt(a.roll || '999999', 10);
      const rB = parseInt(b.roll || '999999', 10);
      return (isNaN(rA) ? 999999 : rA) - (isNaN(rB) ? 999999 : rB);
    });
  }, [students, selectedSession, academicSessions, selectedClassFilter, academicClasses, currentPublicExam, selectedExamCode, selectedGroup, academicGroups, selectedSection, academicSections, searchQuery]);

  // Summary counts
  const totalCandidates = candidateStudents.length;
  const femaleCandidates = candidateStudents.filter(st => {
    const g = String(st.gender || '').toLowerCase();
    return g === 'female' || g === 'ছাত্রী' || g === 'মহিলা';
  }).length;
  const maleCandidates = totalCandidates - femaleCandidates;
  const registeredCount = candidateStudents.filter(st => Boolean(st.boardRollNo && st.registrationNo)).length;

  const handleStartEdit = (student: Student) => {
    setEditingStudentId(student.id);
    setEditBoardRoll(student.boardRollNo || '');
    setEditBoardReg(student.registrationNo || '');
  };

  const handleSaveEdit = (studentId: string) => {
    updateStudent(studentId, {
      boardRollNo: editBoardRoll.trim(),
      registrationNo: editBoardReg.trim()
    });
    setEditingStudentId(null);
  };

  const handleDownloadPdf = async () => {
    if (!reportRef.current || isDownloadingPdf) return;
    setIsDownloadingPdf(true);
    try {
      const fileName = `Public_Exam_${selectedExamCode}_Candidates_${selectedSession}.pdf`;
      await downloadExamReportPDF(reportRef.current, fileName, {
        orientation: 'portrait',
        format: 'a4',
      });
    } catch (err) {
      console.error('Failed to download Public Exam PDF:', err);
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-2 overflow-hidden print:block print:h-auto print:overflow-visible">
      {/* Unified Header, Metrics & Filter Toolbar */}
      <div className="bg-white p-2.5 rounded-xl border border-slate-200 shadow-2xs space-y-2 shrink-0 print:hidden">
        {/* Top Row: Title + Compact Metrics + PDF Actions */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2 pb-2 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-lg bg-purple-50 text-purple-700 shrink-0">
              <Award className="w-4 h-4" />
            </span>
            <h2 className="text-sm font-bold text-slate-900 tracking-tight flex items-center gap-1.5">
              <span>{isBn ? 'পাবলিক পরীক্ষা' : 'Public Examination'}</span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-100 text-purple-800">
                {isBn ? (currentPublicExam.nameBn || currentPublicExam.name) : currentPublicExam.name}
              </span>
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Compact Inline KPI Pills */}
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-blue-50 text-blue-800 border border-blue-200 font-semibold">
                <Users className="w-3 h-3 text-blue-600" />
                <span>{isBn ? 'মোট পরীক্ষার্থী:' : 'Candidates:'}</span>
                <b className="font-extrabold">{isBn ? toBengaliNumber(totalCandidates) : totalCandidates}</b>
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-indigo-50 text-indigo-800 border border-indigo-200 font-semibold">
                <GraduationCap className="w-3 h-3 text-indigo-600" />
                <span>{isBn ? 'ছাত্র/ছাত্রী:' : 'Boys/Girls:'}</span>
                <b className="font-extrabold">{isBn ? toBengaliNumber(maleCandidates) : maleCandidates}/{isBn ? toBengaliNumber(femaleCandidates) : femaleCandidates}</b>
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 font-semibold">
                <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                <span>{isBn ? 'রোল ও রেজি.:' : 'Roll & Reg:'}</span>
                <b className="font-extrabold">{isBn ? toBengaliNumber(registeredCount) : registeredCount}/{isBn ? toBengaliNumber(totalCandidates) : totalCandidates}</b>
              </span>
              <span className="hidden xl:inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 font-semibold">
                <Building2 className="w-3 h-3 text-amber-600" />
                <span className="truncate max-w-[140px]">
                  {institution.examCenterBn || institution.examCenter || (isBn ? 'কেন্দ্র নির্ধারিত নেই' : 'Not set')}
                </span>
              </span>
            </div>

            {/* Preview & PDF Download Buttons */}
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setIsPrintView(!isPrintView)}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  isPrintView 
                    ? 'bg-purple-600 text-white shadow-2xs' 
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                <span>{isBn ? (isPrintView ? 'তালিকায় ফিরুন' : 'রেজিস্টার প্রিভিউ') : (isPrintView ? 'Back to List' : 'Preview')}</span>
              </button>
              <button
                onClick={handleDownloadPdf}
                disabled={isDownloadingPdf}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs font-bold shadow-2xs transition-colors cursor-pointer"
              >
                {isDownloadingPdf ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>{isBn ? 'পিডিএফ তৈরি হচ্ছে...' : 'Generating PDF...'}</span>
                  </>
                ) : (
                  <>
                    <FileDown className="w-3.5 h-3.5" />
                    <span>{isBn ? 'পিডিএফ ডাউনলোড' : 'Download PDF'}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Bottom Row: 5 Filters */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
          <div>
            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-0.5">
              {isBn ? 'শিক্ষাবর্ষ' : 'Session'}
            </label>
            <select
              value={selectedSession}
              onChange={(e) => setSelectedSession(e.target.value)}
              className="w-full text-xs font-semibold bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-800 focus:outline-hidden focus:border-purple-500"
            >
              {(academicSessions || []).map((s) => (
                <option key={s.id} value={s.name}>
                  {isBn ? toBengaliNumber(s.name) : s.name} {s.isDefault ? (isBn ? '(বর্তমান)' : '(Active)') : ''}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-0.5">
              {isBn ? 'পাবলিক পরীক্ষা' : 'Public Exam'}
            </label>
            <select
              value={selectedExamCode}
              onChange={(e) => {
                setSelectedExamCode(e.target.value);
                setSelectedClassFilter('auto');
              }}
              className="w-full text-xs font-semibold bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-800 focus:outline-hidden focus:border-purple-500"
            >
              {publicExams.map((pe) => (
                <option key={pe.id} value={pe.code || pe.id}>
                  {isBn ? (pe.nameBn || pe.name) : pe.name} ({pe.code || pe.id})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-0.5">
              {isBn ? 'শ্রেণি' : 'Class'}
            </label>
            <select
              value={selectedClassFilter}
              onChange={(e) => setSelectedClassFilter(e.target.value)}
              className="w-full text-xs font-semibold bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-800 focus:outline-hidden focus:border-purple-500"
            >
              <option value="auto">{isBn ? 'পরীক্ষা অনুযায়ী স্বয়ংক্রিয়' : 'Auto by Exam'}</option>
              {(academicClasses || []).map((cls) => (
                <option key={cls.id} value={cls.id}>
                  {isBn ? (cls.nameBn || cls.name) : cls.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-0.5">
              {isBn ? 'বিভাগ / গ্রুপ' : 'Group'}
            </label>
            <select
              value={selectedGroup}
              onChange={(e) => setSelectedGroup(e.target.value)}
              className="w-full text-xs font-semibold bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-800 focus:outline-hidden focus:border-purple-500"
            >
              <option value="all">{isBn ? 'সব বিভাগ' : 'All Groups'}</option>
              {(academicGroups || []).map((grp) => (
                <option key={grp.id} value={grp.name}>
                  {isBn ? (grp.nameBn || grp.name) : grp.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-0.5">
              {isBn ? 'শাখা' : 'Section'}
            </label>
            <select
              value={selectedSection}
              onChange={(e) => setSelectedSection(e.target.value)}
              className="w-full text-xs font-semibold bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-800 focus:outline-hidden focus:border-purple-500"
            >
              <option value="all">{isBn ? 'সব শাখা' : 'All Sections'}</option>
              {(academicSections || []).map((sec) => (
                <option key={sec.id} value={sec.nameBn || sec.name}>
                  {sec.name} {sec.nameBn ? `(${sec.nameBn})` : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="col-span-2 sm:col-span-1">
            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-0.5">
              {isBn ? 'অনুসন্ধান' : 'Search'}
            </label>
            <div className="relative">
              <input
                type="text"
                placeholder={isBn ? 'নাম, রোল বা রেজি...' : 'Name, roll or reg...'}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg pl-7 pr-2.5 py-1.5 text-slate-800 focus:outline-hidden focus:border-purple-500"
              />
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2 top-2" />
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Workspace: Print View OR Candidates Table */}
      {isPrintView ? (
        /* Printable Board Candidate Register */
        <div ref={reportRef} className="flex-1 min-h-0 overflow-y-auto bg-white p-6 rounded-xl border border-slate-200 shadow-2xs print:p-0 print:border-none print:shadow-none print:overflow-visible space-y-6">
          <div className="text-center pb-4 border-b border-slate-300">
            <h1 className="text-xl font-bold text-slate-900">{institution.nameBn || institution.name}</h1>
            <p className="text-xs text-slate-600">{institution.address || institution.addressBn}</p>
            <div className="flex items-center justify-center gap-3 text-xs text-slate-700 mt-1 font-semibold">
              {institution.eiin && (
                <>
                  <span>{isBn ? 'ইআইআইএন:' : 'EIIN:'} {isBn ? toBengaliNumber(institution.eiin) : institution.eiin}</span>
                  <span>•</span>
                </>
              )}
              <span>{isBn ? 'শিক্ষা বোর্ড:' : 'Board:'} {institution.board || 'ঢাকা'}</span>
              <span>•</span>
              <span>{isBn ? 'শিক্ষাবর্ষ:' : 'Session:'} {isBn ? toBengaliNumber(selectedSession) : selectedSession}</span>
            </div>
            <div className="inline-block mt-3 px-4 py-1 bg-slate-100 rounded-full border border-slate-300 text-xs font-bold text-slate-900">
              {isBn ? (currentPublicExam.nameBn || currentPublicExam.name) : currentPublicExam.name} — {isBn ? 'পরীক্ষার্থী চূড়ান্ত বিবরণী' : 'Final Candidate Register'}
            </div>
          </div>

          <table className="w-full text-left border-collapse border border-slate-300 text-xs">
            <thead>
              <tr className="bg-slate-100 text-slate-900 font-bold border-b border-slate-300">
                <th className="p-2 border border-slate-300 text-center w-12">{isBn ? 'ক্র.' : 'SL'}</th>
                <th className="p-2 border border-slate-300 text-center w-16">{isBn ? 'শ্রেণি রোল' : 'Class Roll'}</th>
                <th className="p-2 border border-slate-300">{isBn ? 'শিক্ষার্থীর নাম' : 'Student Name'}</th>
                <th className="p-2 border border-slate-300 text-center">{isBn ? 'শাখা ও বিভাগ' : 'Sec & Group'}</th>
                <th className="p-2 border border-slate-300 text-center">{isBn ? 'বোর্ড রোল নম্বর' : 'Board Roll No'}</th>
                <th className="p-2 border border-slate-300 text-center">{isBn ? 'রেজিস্ট্রেশন নম্বর' : 'Registration No'}</th>
                <th className="p-2 border border-slate-300 text-center">{isBn ? 'স্বাক্ষর' : 'Signature'}</th>
              </tr>
            </thead>
            <tbody>
              {candidateStudents.map((st, idx) => (
                <tr key={st.id} className="border-b border-slate-200">
                  <td className="p-2 border border-slate-300 text-center font-medium">
                    {isBn ? toBengaliNumber(idx + 1) : idx + 1}
                  </td>
                  <td className="p-2 border border-slate-300 text-center font-bold">
                    {isBn ? toBengaliNumber(st.roll) : st.roll}
                  </td>
                  <td className="p-2 border border-slate-300">
                    <div className="font-bold text-slate-900">{st.nameBn || st.name}</div>
                    <div className="text-[10px] text-slate-500">{st.name}</div>
                  </td>
                  <td className="p-2 border border-slate-300 text-center">
                    <div>{st.section || 'A'}</div>
                    <div className="text-[10px] text-slate-500">{st.group || 'সাধারণ'}</div>
                  </td>
                  <td className="p-2 border border-slate-300 text-center font-mono font-bold">
                    {st.boardRollNo ? (isBn ? toBengaliNumber(st.boardRollNo) : st.boardRollNo) : '—'}
                  </td>
                  <td className="p-2 border border-slate-300 text-center font-mono">
                    {st.registrationNo ? (isBn ? toBengaliNumber(st.registrationNo) : st.registrationNo) : '—'}
                  </td>
                  <td className="p-2 border border-slate-300 text-center w-28"></td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Footer Signatures */}
          <div className="pt-12 flex justify-between items-end text-xs text-slate-800">
            <div className="text-center">
              <div className="w-36 border-t border-slate-400 pt-1 font-semibold">{isBn ? 'পরীক্ষা কমিটির আহ্বায়ক' : 'Convener'}</div>
            </div>
            <div className="text-center">
              <div className="w-36 border-t border-slate-400 pt-1 font-semibold">{isBn ? 'প্রধান শিক্ষক / অধ্যক্ষ' : 'Headmaster / Principal'}</div>
            </div>
          </div>
        </div>
      ) : (
        /* Interactive Candidates Table */
        <div ref={reportRef} className="flex-1 min-h-0 bg-white rounded-xl border border-slate-200 shadow-2xs flex flex-col overflow-hidden">
          <div className="hidden print:block text-center p-4 border-b-2 border-slate-800">
            <h1 className="text-lg font-bold text-slate-900">{institution.nameBn || institution.name}</h1>
            <p className="text-xs text-slate-600">{institution.address || institution.addressBn}</p>
            <div className="inline-block mt-1.5 px-3 py-0.5 bg-slate-100 rounded-full border border-slate-400 text-xs font-bold text-slate-900">
              {isBn ? (currentPublicExam.nameBn || currentPublicExam.name) : currentPublicExam.name} — {isBn ? `বোর্ড পরীক্ষার্থী তালিকা (${toBengaliNumber(selectedSession)})` : `Board Candidate List (${selectedSession})`}
            </div>
          </div>
          <div className="px-3.5 py-2 border-b border-slate-100 flex items-center justify-between shrink-0 print:hidden">
            <h3 className="text-xs font-bold text-slate-800 flex items-center gap-2">
              <span>{isBn ? 'বোর্ড পরীক্ষার্থী তালিকা' : 'Board Examinee Candidates'}</span>
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                {isBn ? toBengaliNumber(candidateStudents.length) : candidateStudents.length} {isBn ? 'জন' : ''}
              </span>
            </h3>
            <span className="text-[11px] text-slate-400 hidden sm:inline">
              {isBn ? '* বোর্ড রোল ও রেজি নম্বর তাৎক্ষণিক সম্পাদন করে সংরক্ষণ করা যাবে' : '* Click edit to quickly update board roll & registration'}
            </span>
          </div>

          <div className="flex-1 min-h-0 overflow-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="sticky top-0 z-10 bg-slate-50 shadow-2xs">
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase text-[11px] tracking-wider">
                  <th className="p-2.5 text-center w-12">{isBn ? 'ক্র.' : 'SL'}</th>
                  <th className="p-2.5 text-center w-16">{isBn ? 'রোল' : 'Roll'}</th>
                  <th className="p-2.5">{isBn ? 'শিক্ষার্থীর নাম ও আইডি' : 'Student Name & ID'}</th>
                  <th className="p-2.5 text-center">{isBn ? 'শাখা ও বিভাগ' : 'Sec & Group'}</th>
                  <th className="p-2.5 text-center">{isBn ? 'বোর্ড রোল' : 'Board Roll'}</th>
                  <th className="p-2.5 text-center">{isBn ? 'রেজিস্ট্রেশন নম্বর' : 'Registration No'}</th>
                  <th className="p-2.5 text-center">{isBn ? 'স্ট্যাটাস' : 'Status'}</th>
                  <th className="p-2.5 text-right">{isBn ? 'অ্যাকশন' : 'Action'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {candidateStudents.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="p-8 text-center text-slate-400">
                      <div className="flex flex-col items-center justify-center gap-2">
                        <Users className="w-8 h-8 text-slate-300" />
                        <span className="font-medium text-xs">
                          {isBn ? 'নির্বাচিত ফিল্টারে কোনো পরীক্ষার্থী পাওয়া যায়নি' : 'No candidates found for selected filter'}
                        </span>
                      </div>
                    </td>
                  </tr>
                ) : (
                  candidateStudents.map((st, idx) => {
                    const isEditing = editingStudentId === st.id;
                    const hasBoardData = Boolean(st.boardRollNo && st.registrationNo);

                    return (
                      <tr key={st.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="p-3 text-center text-slate-400 font-mono">
                          {isBn ? toBengaliNumber(idx + 1) : idx + 1}
                        </td>
                        <td className="p-3 text-center font-bold text-slate-900">
                          {isBn ? toBengaliNumber(st.roll) : st.roll}
                        </td>
                        <td className="p-3">
                          <div className="font-bold text-slate-900">{st.nameBn || st.name}</div>
                          <div className="text-[11px] text-slate-500 font-mono">{st.studentId}</div>
                        </td>
                        <td className="p-3 text-center">
                          <span className="inline-block px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-medium text-[11px]">
                            {st.section || 'A'} • {st.group || 'সাধারণ'}
                          </span>
                        </td>
                        <td className="p-3 text-center">
                          {isEditing ? (
                            <input
                              type="text"
                              value={editBoardRoll}
                              onChange={(e) => setEditBoardRoll(e.target.value)}
                              placeholder="Board Roll"
                              className="w-24 text-center font-mono font-bold text-xs bg-white border border-purple-400 rounded-lg px-2 py-1 focus:outline-hidden"
                            />
                          ) : (
                            <span className="font-mono font-bold text-slate-800">
                              {st.boardRollNo ? (isBn ? toBengaliNumber(st.boardRollNo) : st.boardRollNo) : '—'}
                            </span>
                          )}
                        </td>
                        <td className="p-3 text-center">
                          {isEditing ? (
                            <input
                              type="text"
                              value={editBoardReg}
                              onChange={(e) => setEditBoardReg(e.target.value)}
                              placeholder="Reg No"
                              className="w-28 text-center font-mono text-xs bg-white border border-purple-400 rounded-lg px-2 py-1 focus:outline-hidden"
                            />
                          ) : (
                            <span className="font-mono text-slate-700">
                              {st.registrationNo ? (isBn ? toBengaliNumber(st.registrationNo) : st.registrationNo) : '—'}
                            </span>
                          )}
                        </td>
                        <td className="p-3 text-center">
                          {hasBoardData ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-semibold border border-emerald-200">
                              <CheckCircle2 className="w-3 h-3" />
                              <span>{isBn ? 'সম্পন্ন' : 'Complete'}</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 text-[10px] font-semibold border border-amber-200">
                              <AlertCircle className="w-3 h-3" />
                              <span>{isBn ? 'অসম্পূর্ণ' : 'Pending'}</span>
                            </span>
                          )}
                        </td>
                        <td className="p-3 text-right">
                          {isEditing ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                onClick={() => handleSaveEdit(st.id)}
                                className="p-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white shadow-2xs transition-colors"
                                title={isBn ? 'সংরক্ষণ' : 'Save'}
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => setEditingStudentId(null)}
                                className="p-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-700 transition-colors"
                                title={isBn ? 'বাতিল' : 'Cancel'}
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <button
                              onClick={() => handleStartEdit(st)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-purple-50 text-slate-700 hover:text-purple-700 font-semibold text-xs transition-colors"
                            >
                              <Edit3 className="w-3 h-3" />
                              <span>{isBn ? 'সম্পাদন' : 'Edit'}</span>
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export default PublicExamModule;

import React, { useMemo, useState } from 'react';
import { Users, AlertTriangle, CheckCircle2, Search } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { Student, StudentSubjectSelection, CurriculumSubjectMapping } from '../../types';
import { isClassMatch, isGroupMatch, isSectionMatch } from '../../utils/academicRelations';
import { validateStudentSubjectSelection } from '../../services/curriculumActivationService';
import { toast } from '../../utils/toast';

export const StudentSubjectSelectionManager: React.FC = () => {
  const {
    language,
    students,
    academicClasses,
    academicSections,
    academicGroups,
    curriculumMappings,
    curriculums,
    examResults,
    institution,
    updateStudent,
  } = useAppStore();
  const isBn = language === 'bn';

  const activeClasses = academicClasses || [];
  const [selectedClassId, setSelectedClassId] = useState<string>(() => activeClasses[0]?.id || '');
  const [selectedSectionId, setSelectedSectionId] = useState<string>('all');
  const [selectedGroupId, setSelectedGroupId] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  React.useEffect(() => {
    if (activeClasses.length > 0 && !activeClasses.some((c) => c.id === selectedClassId)) {
      setSelectedClassId(activeClasses[0].id);
    }
  }, [activeClasses, selectedClassId]);

  const activeClassObj = useMemo(
    () => activeClasses.find((c) => c.id === selectedClassId),
    [activeClasses, selectedClassId]
  );

  // Resolve active curriculum mappings for the selected class
  const classMappings = useMemo<CurriculumSubjectMapping[]>(() => {
    if (!selectedClassId) return [];
    const activeCurrSet = new Set((curriculums || []).filter((c) => c.isActive !== false).map((c) => c.id));
    return (curriculumMappings || []).filter(
      (m) =>
        activeCurrSet.has(m.curriculumId) &&
        (m.classId === selectedClassId ||
          isClassMatch({ classId: m.classId, className: m.className }, selectedClassId, activeClasses))
    );
  }, [curriculumMappings, curriculums, selectedClassId, activeClasses]);

  const activeCurriculumId = classMappings[0]?.curriculumId || curriculums.find((c) => c.isDefault)?.id || 'curr_nctb_2012';

  // Available selective CA options (Class 6-8) and 4th subject options (Class 9-12) from database mappings
  const caOptions = useMemo(() => {
    const map = new Map<string, CurriculumSubjectMapping>();
    classMappings
      .filter((m) => m.electiveGroupId === 'continuous_elective_6_8')
      .forEach((m) => {
        if (!map.has(m.subjectCode)) map.set(m.subjectCode, m);
      });
    return Array.from(map.values());
  }, [classMappings]);

  const fourthOptions = useMemo(() => {
    const map = new Map<string, CurriculumSubjectMapping>();
    classMappings
      .filter((m) => m.isOptional || m.subjectType === 'optional_4th')
      .forEach((m) => {
        if (!map.has(m.subjectCode)) map.set(m.subjectCode, m);
      });
    return Array.from(map.values());
  }, [classMappings]);

  const hasScienceChoice = useMemo(
    () =>
      classMappings.some((m) => !m.isOptional && m.subjectCode === '138') &&
      classMappings.some((m) => !m.isOptional && m.subjectCode === '126'),
    [classMappings]
  );

  const hasHumanitiesChoice = useMemo(
    () =>
      classMappings.some((m) => !m.isOptional && m.subjectCode === '141') &&
      classMappings.some((m) => !m.isOptional && m.subjectCode === '140'),
    [classMappings]
  );

  const cohortStudents = useMemo<Student[]>(() => {
    return (students || [])
      .filter((st) => st.status !== 'withdrawn' && st.status !== 'transferred' && st.status !== 'alumni')
      .filter((st) => isClassMatch(st, selectedClassId, activeClasses))
      .filter((st) => selectedSectionId === 'all' || isSectionMatch(st, selectedSectionId, academicSections))
      .filter((st) => selectedGroupId === 'all' || isGroupMatch(st, selectedGroupId, academicGroups))
      .filter((st) => {
        if (!searchQuery.trim()) return true;
        const q = searchQuery.trim().toLowerCase();
        return (
          (st.name || '').toLowerCase().includes(q) ||
          (st.nameBn || '').includes(searchQuery.trim()) ||
          String(st.roll || '').includes(q) ||
          String(st.studentId || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => (parseInt(String(a.roll || '9999'), 10) || 9999) - (parseInt(String(b.roll || '9999'), 10) || 9999));
  }, [students, selectedClassId, selectedSectionId, selectedGroupId, searchQuery, activeClasses, academicSections, academicGroups]);

  const pendingCount = useMemo(() => {
    return cohortStudents.filter((st) => {
      const sel = st.subjectSelection;
      if (caOptions.length > 1 && !sel?.continuousAssessmentCode) return true;
      if (fourthOptions.length > 0 && !(sel?.fourthSubjectCode || st.optionalSubjectId)) return true;
      return false;
    }).length;
  }, [cohortStudents, caOptions.length, fourthOptions.length]);

  const hasExistingMarksForCode = (studentId: string, subjectCode?: string): boolean => {
    if (!subjectCode) return false;
    return (examResults || []).some(
      (r) =>
        r.studentId === studentId &&
        (r.subjectCode === subjectCode ||
          r.subjectId === subjectCode ||
          String(r.subjectId || '').endsWith(`_${subjectCode}`))
    );
  };

  const applySelectionChange = (
    st: Student,
    patch: Partial<StudentSubjectSelection>,
    replacedCode?: string
  ) => {
    if (replacedCode && hasExistingMarksForCode(st.id, replacedCode)) {
      const ok = window.confirm(
        isBn
          ? `এই শিক্ষার্থীর পূর্বের বিষয় (${replacedCode}) এ পরীক্ষার নম্বর সংরক্ষিত আছে। আপনি কি নিশ্চিতভাবে বিষয় পরিবর্তন করতে চান?`
          : `This student already has exam marks recorded for previous subject (${replacedCode}). Are you sure you want to change it?`
      );
      if (!ok) return;
    }

    const prev = st.subjectSelection || {};
    const nextSel: StudentSubjectSelection = {
      ...prev,
      ...patch,
      curriculumId: activeCurriculumId,
      updatedAt: new Date().toISOString(),
    };

    // Build compulsory + elective list for validation
    const stuGroup = st.group || '';
    const compulsoryCodes = classMappings
      .filter((m) => !m.isOptional && m.subjectType !== 'optional_4th' && m.electiveGroupId !== 'continuous_elective_6_8')
      .filter((m) => {
        if (!m.groupName || m.groupName === 'Common' || m.groupName === 'General') return true;
        return isGroupMatch({ groupName: m.groupName, groupId: m.groupId }, st.groupId || stuGroup, academicGroups);
      })
      .map((m) => m.subjectCode)
      // Exclude mutually exclusive pair members so only chosen elective is validated
      .filter((code) => !['138', '126', '141', '140'].includes(code));

    const selectedCompulsoryCodes = [
      ...new Set([...compulsoryCodes, ...(nextSel.electiveSubjectCodes || [])]),
    ];

    const check = validateStudentSubjectSelection({
      curriculumId: activeCurriculumId,
      className: activeClassObj?.name || st.class || '',
      groupName: stuGroup || 'Common',
      selectedCompulsoryCodes,
      selectedCaCodes: nextSel.continuousAssessmentCode ? [nextSel.continuousAssessmentCode] : [],
      fourthSubjectCode: nextSel.fourthSubjectCode || undefined,
      approvedSpecializedGroups: institution?.approvedSpecializedGroups,
    });

    if (!check.valid) {
      toast.error(check.errors[0]);
      return;
    }

    updateStudent(st.id, {
      optionalSubjectId: nextSel.fourthSubjectCode || undefined,
      subjectSelection: nextSel,
    });
    toast.success(isBn ? 'শিক্ষার্থীর বিষয় নির্বাচন সংরক্ষিত হয়েছে' : 'Student subject selection saved');
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
      <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/50">
        <div className="flex items-center gap-2">
          <Users className="w-4 h-4 text-teal-600" />
          <h3 className="text-sm font-bold text-slate-900">
            {isBn ? 'শিক্ষার্থীভিত্তিক ঐচ্ছিক ও ৪র্থ বিষয় নির্বাচন' : 'Student-wise Elective & 4th Subject Selection'}
          </h3>
          <span className="text-xs text-slate-500 font-mono">({cohortStudents.length})</span>
        </div>

        {pendingCount > 0 ? (
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            <span>
              {isBn
                ? `${pendingCount} জন শিক্ষার্থীর বিষয় নির্বাচন বাকি আছে`
                : `${pendingCount} student(s) have pending subject selections`}
            </span>
          </div>
        ) : cohortStudents.length > 0 ? (
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span>{isBn ? 'সকল শিক্ষার্থীর নির্বাচন সম্পন্ন' : 'All student selections complete'}</span>
          </div>
        ) : null}
      </div>

      {/* Filters */}
      <div className="p-3 border-b border-slate-100 flex flex-wrap items-center gap-2 bg-white">
        <select
          aria-label={isBn ? 'শ্রেণি' : 'Class'}
          value={selectedClassId}
          onChange={(e) => setSelectedClassId(e.target.value)}
          className="px-2.5 py-1.5 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl text-slate-700"
        >
          {activeClasses.map((c) => (
            <option key={c.id} value={c.id}>
              {isBn ? c.nameBn || c.name : c.name}
            </option>
          ))}
        </select>

        <select
          aria-label={isBn ? 'শাখা' : 'Section'}
          value={selectedSectionId}
          onChange={(e) => setSelectedSectionId(e.target.value)}
          className="px-2.5 py-1.5 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl text-slate-700"
        >
          <option value="all">{isBn ? 'সকল শাখা' : 'All Sections'}</option>
          {(academicSections || []).map((s) => (
            <option key={s.id} value={s.id}>
              {isBn ? s.nameBn || s.name : s.name}
            </option>
          ))}
        </select>

        <select
          aria-label={isBn ? 'বিভাগ' : 'Group'}
          value={selectedGroupId}
          onChange={(e) => setSelectedGroupId(e.target.value)}
          className="px-2.5 py-1.5 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl text-slate-700"
        >
          <option value="all">{isBn ? 'সকল বিভাগ' : 'All Groups'}</option>
          {(academicGroups || []).map((g) => (
            <option key={g.id} value={g.id}>
              {isBn ? g.nameBn || g.name : g.name}
            </option>
          ))}
        </select>

        <div className="relative flex-1 min-w-[180px] max-w-xs">
          <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={isBn ? 'নাম, রোল বা আইডি খুঁজুন...' : 'Search name, roll or ID...'}
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl"
          />
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 text-[11px] font-bold uppercase">
              <th className="py-2.5 px-3 w-16">{isBn ? 'রোল' : 'Roll'}</th>
              <th className="py-2.5 px-3">{isBn ? 'শিক্ষার্থী' : 'Student'}</th>
              <th className="py-2.5 px-3 w-28">{isBn ? 'বিভাগ' : 'Group'}</th>
              {caOptions.length > 1 && (
                <th className="py-2.5 px-3 w-52">{isBn ? 'ঐচ্ছিক ধারাবাহিক (১টি)' : 'Selective CA (Select 1)'}</th>
              )}
              {(hasScienceChoice || hasHumanitiesChoice) && (
                <th className="py-2.5 px-3 w-52">{isBn ? 'বিভাগীয় বিকল্প আবশ্যিক' : 'Group Choice (Compulsory)'}</th>
              )}
              {fourthOptions.length > 0 && (
                <th className="py-2.5 px-3 w-52">{isBn ? '৪র্থ (ঐচ্ছিক) বিষয়' : '4th (Optional) Subject'}</th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {cohortStudents.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-10 text-center text-slate-400">
                  {isBn ? 'এই শ্রেণিতে কোনো শিক্ষার্থী পাওয়া যায়নি।' : 'No students found for this class.'}
                </td>
              </tr>
            ) : (
              cohortStudents.map((st) => {
                const sel = st.subjectSelection || {};
                const currentFourth = sel.fourthSubjectCode || st.optionalSubjectId || '';
                const currentCa = sel.continuousAssessmentCode || '';
                const currentChoice = (sel.electiveSubjectCodes || [])[0] || '';
                const isSci = /science|বিজ্ঞান/i.test(st.group || '');
                const isHum = /humanities|মানবিক/i.test(st.group || '');

                return (
                  <tr key={st.id} className="hover:bg-slate-50/70">
                    <td className="py-2 px-3 font-mono font-bold text-slate-700">{st.roll || '—'}</td>
                    <td className="py-2 px-3 font-semibold text-slate-900">
                      {isBn ? st.nameBn || st.name : st.name}
                      <span className="ml-2 text-[10px] font-mono text-slate-400">{st.studentId}</span>
                    </td>
                    <td className="py-2 px-3 text-slate-600">{st.group || (isBn ? 'সাধারণ' : 'General')}</td>

                    {caOptions.length > 1 && (
                      <td className="py-2 px-3">
                        <select
                          value={currentCa}
                          onChange={(e) =>
                            applySelectionChange(st, { continuousAssessmentCode: e.target.value || undefined }, currentCa)
                          }
                          className="w-full px-2 py-1 text-xs border border-slate-200 rounded-lg bg-white"
                        >
                          <option value="">{isBn ? '— নির্বাচন করুন —' : '— Select —'}</option>
                          {caOptions.map((opt) => (
                            <option key={opt.subjectCode} value={opt.subjectCode}>
                              {opt.subjectCode} · {isBn ? opt.nameBn : opt.name}
                            </option>
                          ))}
                        </select>
                      </td>
                    )}

                    {(hasScienceChoice || hasHumanitiesChoice) && (
                      <td className="py-2 px-3">
                        {isSci && hasScienceChoice ? (
                          <select
                            value={currentChoice}
                            onChange={(e) =>
                              applySelectionChange(
                                st,
                                { electiveSubjectCodes: e.target.value ? [e.target.value] : [] },
                                currentChoice
                              )
                            }
                            className="w-full px-2 py-1 text-xs border border-slate-200 rounded-lg bg-white"
                          >
                            <option value="">{isBn ? '— নির্বাচন করুন —' : '— Select —'}</option>
                            <option value="138">138 · {isBn ? 'জীববিজ্ঞান' : 'Biology'}</option>
                            <option value="126">126 · {isBn ? 'উচ্চতর গণিত' : 'Higher Mathematics'}</option>
                          </select>
                        ) : isHum && hasHumanitiesChoice ? (
                          <select
                            value={currentChoice}
                            onChange={(e) =>
                              applySelectionChange(
                                st,
                                { electiveSubjectCodes: e.target.value ? [e.target.value] : [] },
                                currentChoice
                              )
                            }
                            className="w-full px-2 py-1 text-xs border border-slate-200 rounded-lg bg-white"
                          >
                            <option value="">{isBn ? '— নির্বাচন করুন —' : '— Select —'}</option>
                            <option value="141">141 · {isBn ? 'অর্থনীতি' : 'Economics'}</option>
                            <option value="140">140 · {isBn ? 'পৌরনীতি ও নাগরিকতা' : 'Civics & Citizenship'}</option>
                          </select>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                    )}

                    {fourthOptions.length > 0 && (
                      <td className="py-2 px-3">
                        <select
                          value={currentFourth}
                          onChange={(e) =>
                            applySelectionChange(st, { fourthSubjectCode: e.target.value || undefined }, currentFourth)
                          }
                          className="w-full px-2 py-1 text-xs border border-slate-200 rounded-lg bg-white"
                        >
                          <option value="">{isBn ? '— নির্বাচন করুন —' : '— Select —'}</option>
                          {fourthOptions
                            .filter((opt) => opt.subjectCode !== currentChoice)
                            .map((opt) => (
                              <option key={opt.subjectCode} value={opt.subjectCode}>
                                {opt.subjectCode} · {isBn ? opt.nameBn : opt.name}
                              </option>
                            ))}
                        </select>
                      </td>
                    )}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

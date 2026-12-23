global.localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} } as any;
import { describe, it, expect, beforeEach } from 'vitest';
import { useAppStore } from '../store/useAppStore';
import { defaultCurriculumId } from '../data/defaultCurriculumData';
import { isClassMatch } from '../utils/academicRelations';
import { CurriculumSubjectMapping } from '../types';

describe('Curriculum to Exam Relational Architecture', () => {
  beforeEach(() => {
    useAppStore.setState({
      academicClasses: [
        { id: 'cls_configured', name: 'Class Configured', nameBn: 'কনফিগার করা শ্রেণি', isDefault: false },
        { id: 'cls_unassigned', name: 'Class Unassigned', nameBn: 'বিষয় ছাড়া শ্রেণি', isDefault: false }
      ],
      curriculums: [
        { id: defaultCurriculumId, code: 'NCTB-2012-REV2025', name: 'NCTB 2012', nameBn: 'জাতীয় শিক্ষাক্রম ২০১২', status: 'active', isDefault: true }
      ],
      // Only cls_configured has subjects mapped
      curriculumMappings: [
        {
          id: `csm_${defaultCurriculumId}_cls_configured_101`,
          curriculumId: defaultCurriculumId,
          classId: 'cls_configured',
          className: 'Class Configured',
          subjectCode: '101',
          name: 'Bangla 1st Paper',
          nameBn: 'বাংলা ১ম পত্র',
          subjectType: 'compulsory',
          fullMarks: 100,
          passMarks: 33,
          cqMarks: 70,
          cqPassMarks: 23,
          mcqMarks: 30,
          mcqPassMarks: 10,
          passLogic: 'individual_separator',
          weeklyPeriods: 5
        }
      ],
      examTerms: [
        { id: 'term_1', name: 'Term 1', nameBn: '১ম সাময়িক', year: '2026', status: 'ongoing', isDefault: true }
      ]
    });
    useAppStore.getState().syncCurriculumToExamSubjects(defaultCurriculumId);
  });

  it('Strictly returns 0 subjects for unassigned class without falling back to dummy subjects', () => {
    const state = useAppStore.getState();
    const targetClassId = 'cls_unassigned';

    // Filter mappings as done in ExamResults
    const matchedCurriculum = (state.curriculumMappings || []).filter(cm =>
      cm.curriculumId === defaultCurriculumId &&
      isClassMatch({ class: cm.className, classId: cm.classId }, targetClassId, state.academicClasses)
    );

    expect(matchedCurriculum.length).toBe(0);

    // Filter synced subjects for exam
    const examSubjectsForUnassigned = (state.subjects || []).filter(s =>
      isClassMatch({ class: s.className, classId: s.classId }, targetClassId, state.academicClasses)
    );

    // MUST be 0 - No phantom or hardcoded subjects
    expect(examSubjectsForUnassigned.length).toBe(0);
  });

  it('Returns subjects only for classes that actually have curriculum mappings', () => {
    const state = useAppStore.getState();
    const targetClassId = 'cls_configured';

    const matchedCurriculum = (state.curriculumMappings || []).filter(cm =>
      cm.curriculumId === defaultCurriculumId &&
      isClassMatch({ class: cm.className, classId: cm.classId }, targetClassId, state.academicClasses)
    );

    expect(matchedCurriculum.length).toBe(1);
    expect(matchedCurriculum[0].subjectCode).toBe('101');
    expect(matchedCurriculum[0].nameBn).toBe('বাংলা ১ম পত্র');

    const examSubjects = (state.subjects || []).filter(s =>
      isClassMatch({ class: s.className, classId: s.classId }, targetClassId, state.academicClasses)
    );

    expect(examSubjects.length).toBe(1);
    expect(examSubjects[0].code).toBe('101');
  });

  it('Dynamically reflects added and deleted subjects in real-time from curriculum to exam', () => {
    const store = useAppStore.getState();
    const newMapping: CurriculumSubjectMapping = {
      id: `csm_${defaultCurriculumId}_cls_unassigned_107`,
      curriculumId: defaultCurriculumId,
      classId: 'cls_unassigned',
      className: 'Class Unassigned',
      subjectCode: '107',
      name: 'English 1st Paper',
      nameBn: 'ইংরেজি ১ম পত্র',
      subjectType: 'compulsory',
      fullMarks: 100,
      passMarks: 33,
      cqMarks: 100,
      cqPassMarks: 33,
      mcqMarks: 0,
      mcqPassMarks: 0,
      passLogic: 'individual_separator',
      weeklyPeriods: 5
    };

    // 1. Add subject to previously unassigned class
    store.addCurriculumMapping(newMapping);

    let updatedState = useAppStore.getState();
    let examSubjects = (updatedState.subjects || []).filter(s =>
      isClassMatch({ class: s.className, classId: s.classId }, 'cls_unassigned', updatedState.academicClasses)
    );
    expect(examSubjects.length).toBe(1);
    expect(examSubjects[0].code).toBe('107');

    // 2. Delete the subject
    store.deleteCurriculumMapping(newMapping.id);

    updatedState = useAppStore.getState();
    examSubjects = (updatedState.subjects || []).filter(s =>
      isClassMatch({ class: s.className, classId: s.classId }, 'cls_unassigned', updatedState.academicClasses)
    );
    // MUST revert to 0 subjects
    expect(examSubjects.length).toBe(0);
  });

  it('Propagates shortName and shortNameBn from Master Subject update to curriculum mappings and subjects', () => {
    const store = useAppStore.getState();
    
    // Add master subject
    store.addMasterSubject({
      id: 'msub_101',
      code: '101',
      name: 'Bangla 1st Paper',
      nameBn: 'বাংলা ১ম পত্র',
      shortName: 'Ban-1',
      shortNameBn: 'বাং-১',
      category: 'general',
      isSystem: true
    });

    // Verify initial mapping has or can take short names
    const mapping = store.curriculumMappings.find(m => m.subjectCode === '101');
    expect(mapping).toBeDefined();

    // Now update master subject short name
    store.updateMasterSubject('msub_101', {
      shortName: 'BAN-1ST',
      shortNameBn: 'বাংলা-১ম'
    });

    const updatedState = useAppStore.getState();
    const updatedMapping = updatedState.curriculumMappings.find(m => m.subjectCode === '101');
    expect(updatedMapping?.shortName).toBe('BAN-1ST');
    expect(updatedMapping?.shortNameBn).toBe('বাংলা-১ম');

    const updatedSubject = updatedState.subjects.find(s => s.code === '101');
    expect(updatedSubject?.shortName).toBe('BAN-1ST');
    expect(updatedSubject?.shortNameBn).toBe('বাংলা-১ম');
  });
});

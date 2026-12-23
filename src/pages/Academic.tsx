import React from 'react';
import { SubModuleGrid } from '../components/SubModuleGrid';
import { getModulesByCategory } from '../data/capabilityRegistry';
import { useAuthStore } from '../store/useAuthStore';

const Academic = () => {
  const activeRole = useAuthStore((s) => s.activeRole);
  const allModules = getModulesByCategory('academic');
  const modules =
    activeRole === 'teacher'
      ? allModules
          .filter((mod) => mod.id === 'curriculum')
          .map((mod) => ({
            ...mod,
            titleBn: 'সিলেবাস তৈরি',
            titleEn: 'Syllabus Management',
            descriptionBn: 'ক্লাস ও বিষয়ভিত্তিক সিলেবাস তৈরি এবং পিডিএফ/প্রিন্ট করুন।',
            descriptionEn: 'Create, manage, and export class & subject syllabi.'
          }))
      : allModules;

  return (
    <SubModuleGrid
      titleEn={activeRole === 'teacher' ? 'Syllabus Management' : 'Academic'}
      titleBn={activeRole === 'teacher' ? 'সিলেবাস তৈরি' : 'একাডেমিক'}
      descriptionEn={
        activeRole === 'teacher'
          ? 'Create and manage class and subject-wise syllabi.'
          : 'Manage classes, subjects, routines, and examinations.'
      }
      descriptionBn={
        activeRole === 'teacher'
          ? 'আপনার নির্ধারিত শ্রেণি ও বিষয়ের সিলেবাস তৈরি ও পরিচালনা করুন।'
          : 'ক্লাস, বিষয়, রুটিন এবং পরীক্ষা পরিচালনা করুন।'
      }
      modules={modules}
    />
  );
};

export default Academic;

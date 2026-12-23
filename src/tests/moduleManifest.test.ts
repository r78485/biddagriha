import { describe, it, expect } from 'vitest';
import { CAPABILITY_REGISTRY as MODULE_MANIFEST, getModuleById, getModulesByCategory, getModuleStats } from '../data/capabilityRegistry';
import { FEATURE_FLAGS } from '../constants/featureFlags';

describe('Bidyalok Module Manifest & Truthful Architecture Tests', () => {
  it('contains registered module categories across the ecosystem with zero planned placeholders remaining', () => {
    expect(MODULE_MANIFEST.length).toBeGreaterThan(0);
    const stats = getModuleStats();
    expect(stats.total).toBeGreaterThan(0);
    expect(stats.planned).toBe(0);
    expect(stats.implemented).toBe(stats.total);
  });

  it('verifies that every module is implemented with a valid route path and release milestone', () => {
    MODULE_MANIFEST.flatMap(c => c.modules).forEach((mod) => {
      expect(mod.status).toBe('implemented');
      expect(mod.path).toBeTruthy();
      expect(mod.path?.startsWith('/')).toBe(true);
      expect(mod.releaseMilestone).toBeDefined();
      expect(typeof mod.releaseMilestone).toBe('string');
      expect(mod.titleEn).toBeTruthy();
      expect(mod.titleBn).toBeTruthy();
      expect(mod.category).toBeTruthy();
    });
  });

  it('correctly maps 11 distinct module categories', () => {
    const categories = [
      'students', 'academic', 'exam', 'hr', 'admin',
      'finance', 'institution', 'activity', 'website', 'reports', 'system'
    ];
    categories.forEach((cat) => {
      const items = getModulesByCategory(cat);
      expect(items.length).toBeGreaterThan(0);
    });
  });

  it('correctly resolves all newly activated modules by ID via getModuleById', () => {
    const admission = getModuleById('admission');
    expect(admission).toBeDefined();
    expect(admission?.titleEn).toBe('Admission & Enrollment');
    expect(admission?.status).toBe('implemented');

    const expectedActivated: Array<{ id: string; path: string }> = [
      { id: 'promotion', path: '/students/promotion' },
      { id: 'transfer', path: '/students/transfer' },
      { id: 'discipline', path: '/students/discipline' },
      { id: 'alumni', path: '/students/alumni' },
      { id: 'hostel', path: '/institution/hostel' }
    ];

    for (const item of expectedActivated) {
      const mod = getModuleById(item.id);
      expect(mod).toBeDefined();
      expect(mod?.status).toBe('implemented');
      expect(mod?.path).toBe(item.path);
    }
  });

  it('guarantees that demo data is strictly disabled by default', () => {
    expect(FEATURE_FLAGS.STRICT_TRUTHFUL_DATA).toBe(true);
    expect(FEATURE_FLAGS.STRICT_OFFLINE_AUTONOMY).toBe(true);
  });
});

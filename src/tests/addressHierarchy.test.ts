import { describe, it, expect, beforeEach } from 'vitest';
import { defaultDivisions, defaultDistricts, defaultUpazilas, defaultUnions } from '../constants/bdLocations';
import { slugifyLocationId } from '../utils/locationUtils';
import { useAppStore } from '../store/useAppStore';
import { linkStudentIds } from '../utils/academicRelations';
import { Student } from '../types';

describe('Address Hierarchy & Relational Location Architecture', () => {
  beforeEach(() => {
    useAppStore.setState({
      learnedLocations: [
        ...defaultDivisions,
        ...defaultDistricts,
        ...defaultUpazilas,
        ...defaultUnions
      ],
      students: []
    });
  });

  it('contains all 8 divisions, 64 districts, and thousands of upazilas and unions', () => {
    expect(defaultDivisions.length).toBe(8);
    expect(defaultDistricts.length).toBe(64);
    expect(defaultUpazilas.length).toBeGreaterThanOrEqual(490);
    expect(defaultUnions.length).toBeGreaterThanOrEqual(4500);

    // Verify key IDs exist
    const chittagong = defaultDivisions.find(d => d.id === 'div_chittagong');
    const dhaka = defaultDivisions.find(d => d.id === 'div_dhaka');
    expect(chittagong).toBeDefined();
    expect(dhaka).toBeDefined();

    // Verify Comilla/Cumilla is under Chittagong
    const comilla = defaultDistricts.find(d => d.id === 'dist_comilla');
    expect(comilla?.parentId).toBe('div_chittagong');

    // Verify Nangalkot is under Comilla
    const nangalkot = defaultUpazilas.find(u => u.id === 'upz_nangalkot');
    expect(nangalkot?.parentId).toBe('dist_comilla');

    // Verify Savar is under Dhaka
    const savar = defaultUpazilas.find(u => u.id === 'upz_savar');
    expect(savar?.parentId).toBe('dist_dhaka');
  });

  it('correctly filters child upazilas by parent district without leaking other districts', () => {
    const allLocations = useAppStore.getState().learnedLocations;

    const dhakaUpazilas = allLocations.filter(
      l => l.id.startsWith('upz_') && l.parentId === 'dist_dhaka'
    );
    expect(dhakaUpazilas.length).toBeGreaterThan(0);
    expect(dhakaUpazilas.some(u => u.id === 'upz_savar')).toBe(true);
    expect(dhakaUpazilas.some(u => u.id === 'upz_nangalkot')).toBe(false);

    const comillaUpazilas = allLocations.filter(
      l => l.id.startsWith('upz_') && l.parentId === 'dist_comilla'
    );
    expect(comillaUpazilas.length).toBeGreaterThan(0);
    expect(comillaUpazilas.some(u => u.id === 'upz_nangalkot')).toBe(true);
    expect(comillaUpazilas.some(u => u.id === 'upz_savar')).toBe(false);
  });

  it('transliterates Bengali location names to clean, readable Latin slugs', () => {
    const slug1 = slugifyLocationId('vil_', 'দক্ষিণপাড়া');
    expect(slug1).toBe('vil_dkshinpara');

    const slug2 = slugifyLocationId('po_', 'হেসাখাল বাজার');
    expect(slug2).toBe('po_hesakhal_bajar');

    const slug3 = slugifyLocationId('vil_', 'বড় বাড়ি');
    expect(slug3.startsWith('vil_')).toBe(true);
  });

  it('relational linking maps student text addresses to true location IDs', () => {
    const rawStudent: Partial<Student> = {
      id: 'st_001',
      name: 'Tamim Iqbal',
      roll: '1',
      division: 'Chattogram',
      district: 'Cumilla',
      upazila: 'Nangalkot',
      union: 'Hesakhal'
    };

    const linked = linkStudentIds(rawStudent as Student, {
      locations: useAppStore.getState().learnedLocations
    });

    expect(linked.divisionId).toBe('div_chittagong');
    expect(linked.districtId).toBe('dist_comilla');
    expect(linked.upazilaId).toBe('upz_nangalkot');
    expect(linked.unionId).toBe('uni_hesakhal');
  });

  it('cascades location ID updates across student records and child locations', () => {
    const initialStudent: Student = {
      id: 'st_test_cascade',
      studentId: '2026001',
      name: 'Rashedul Islam',
      class: 'Class 6',
      session: '2026',
      roll: '1',
      dateOfBirth: '2012-05-10',
      gender: 'Male',
      fatherName: 'Rafiqul Islam',
      motherName: 'Nasima Begum',
      passingYear: '2026',
      gpa: '5.00',
      registrationNo: '1234567890',
      board: 'Cumilla',
      group: 'General',
      divisionId: 'div_chittagong',
      districtId: 'dist_comilla',
      district: 'Cumilla',
      upazilaId: 'upz_old_custom',
      upazila: 'Old Custom Upazila',
      union: 'Mokara',
      unionId: 'uni_mokara',
      village: 'Gram 1',
      postOffice: 'PO 1'
    };

    useAppStore.setState({
      students: [initialStudent],
      learnedLocations: [
        ...useAppStore.getState().learnedLocations,
        { id: 'upz_old_custom', name: 'Old Custom Upazila', nameBn: 'পুরাতন কাস্টম উপজেলা', parentId: 'dist_comilla' },
        { id: 'uni_child', name: 'Child Union', nameBn: 'চাইল্ড ইউনিয়ন', parentId: 'upz_old_custom' }
      ]
    });

    // Execute cascade update
    useAppStore.getState().cascadeUpdateLocationId('upz_old_custom', 'upz_new_renamed', {
      name: 'New Renamed Upazila',
      nameBn: 'নতুন রিনেমড উপজেলা',
      parentId: 'dist_comilla'
    });

    const updatedStudents = useAppStore.getState().students;
    const student = updatedStudents.find(s => s.id === 'st_test_cascade');
    expect(student?.upazilaId).toBe('upz_new_renamed');
    expect(student?.upazila).toBe('New Renamed Upazila');

    const updatedLocations = useAppStore.getState().learnedLocations;
    const childUnion = updatedLocations.find(l => l.id === 'uni_child');
    expect(childUnion?.parentId).toBe('upz_new_renamed');
  });
});

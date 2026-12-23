/**
 * Normalized Relational Domain Models for Activated Institutional ERP Modules:
 * 1. Student Promotion & Academic Progression (`promotionBatches` + `enrollments`)
 * 2. Internal Student Transfer & Section/Group Migration (`internalTransfers`)
 * 3. Student Discipline, Conduct & Counseling (`disciplineRecords`)
 * 4. Alumni Directory & Graduation Tracer (`alumniRecords`)
 * 5. Hostel & Dormitory Management (`hostelBuildings`, `hostelRooms`, `hostelAllocations`)
 * 6. Examination Hall Operations (`examOperationRecords`)
 * 7. Official Communication Letters (`communicationDrafts` typed payloads)
 */

export type PromotionRollStrategy = 'merit' | 'keep' | 'sequential';
export type PromotionOutcome = 'promoted' | 'retained' | 'graduated';

export interface PromotionStudentItem {
  studentId: string; // FK -> Student.id
  studentCode: string; // Student.studentId
  studentName: string;
  studentNameBn?: string;
  previousSession: string;
  previousSessionId?: string;
  previousClassId?: string;
  previousClassName: string;
  previousSectionId?: string;
  previousSectionName?: string;
  previousGroupId?: string;
  previousGroupName?: string;
  previousRoll: string;
  previousStatus?: string;
  newSession: string;
  newSessionId?: string;
  newClassId?: string;
  newClassName: string;
  newSectionId?: string;
  newSectionName?: string;
  newGroupId?: string;
  newGroupName?: string;
  newRoll: string;
  newStatus: string;
  examTotalMarks?: number;
  examGpa?: number;
  examGrade?: string;
  examPassed?: boolean;
  meritRank?: number;
  outcome: PromotionOutcome;
  remarks?: string;
}

export interface PromotionBatchRecord {
  id: string;
  batchNo: string;
  institutionId?: string;
  fromSession: string;
  fromSessionId?: string;
  toSession: string;
  toSessionId?: string;
  fromClassId: string;
  fromClassName: string;
  toClassId: string; // 'GRADUATED' when terminal class graduates to alumni
  toClassName: string;
  toSectionId?: string;
  toSectionName?: string;
  toGroupId?: string;
  toGroupName?: string;
  examTermId?: string;
  examTermName?: string;
  rollStrategy: PromotionRollStrategy;
  promotedCount: number;
  retainedCount: number;
  graduatedCount: number;
  items: PromotionStudentItem[];
  notes?: string;
  isRolledBack?: boolean;
  rolledBackAt?: string;
  rolledBackBy?: string;
  createdBy: string;
  createdAt: string;
}

export type InternalTransferType =
  | 'section_change'
  | 'group_change'
  | 'class_adjustment'
  | 'session_migration';

export interface InternalTransferRecord {
  id: string;
  orderNo: string;
  institutionId?: string;
  transferType: InternalTransferType;
  studentId: string; // FK -> Student.id
  studentCode: string;
  studentName: string;
  studentNameBn?: string;
  fromSession: string;
  fromClassId?: string;
  fromClassName: string;
  fromSectionId?: string;
  fromSectionName?: string;
  fromGroupId?: string;
  fromGroupName?: string;
  fromRoll: string;
  toSession: string;
  toClassId?: string;
  toClassName: string;
  toSectionId?: string;
  toSectionName?: string;
  toGroupId?: string;
  toGroupName?: string;
  toRoll: string;
  effectiveDate: string; // YYYY-MM-DD
  reason: string;
  approvedByStaffId?: string; // FK -> StaffMember.id
  approvedByName?: string;
  recordedBy: string;
  createdAt: string;
}

export type DisciplineCategory =
  | 'attendance_truancy'
  | 'uniform_code'
  | 'classroom_conduct'
  | 'exam_misconduct'
  | 'property_damage'
  | 'bullying_harassment'
  | 'other';

export type DisciplineSeverity = 'minor' | 'moderate' | 'major' | 'critical';

export type DisciplineActionType =
  | 'verbal_warning'
  | 'written_warning'
  | 'guardian_summon'
  | 'counseling'
  | 'probation'
  | 'fine_restitution'
  | 'suspension';

export type DisciplineStatus = 'open' | 'counseling' | 'monitoring' | 'resolved';

export interface DisciplineIncidentRecord {
  id: string;
  caseNo: string;
  institutionId?: string;
  studentId: string; // FK -> Student.id
  classId: string; // FK -> AcademicClass.id
  sectionId?: string; // FK -> AcademicSection.id
  sessionId: string;
  incidentDate: string; // YYYY-MM-DD
  category: DisciplineCategory;
  severity: DisciplineSeverity;
  title: string;
  description: string;
  reportedByStaffId?: string; // FK -> StaffMember.id
  actionTaken: DisciplineActionType;
  counselorStaffId?: string; // FK -> StaffMember.id
  guardianNotified: boolean;
  guardianMeetingDate?: string;
  followUpDate?: string;
  resolutionNote?: string;
  resolvedAt?: string;
  status: DisciplineStatus;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export type AlumniExamType =
  | 'SSC'
  | 'HSC'
  | 'Dakhil'
  | 'Alim'
  | 'JSC'
  | 'JDC'
  | 'Vocational'
  | 'Class Completion'
  | 'Other';

export interface AlumniRecord {
  id: string;
  institutionId?: string;
  studentId?: string; // Optional FK -> Student.id (set when linked from ERP student/graduation)
  studentCode?: string;
  name: string;
  nameBn?: string;
  gender: 'Male' | 'Female' | 'Other';
  fatherName?: string;
  motherName?: string;
  graduationYear: string;
  passingExam: AlumniExamType;
  lastClassId?: string;
  lastClassName?: string;
  groupName?: string;
  boardRollNo?: string;
  registrationNo?: string;
  gpa?: string;
  mobile?: string;
  email?: string;
  presentAddress?: string;
  higherEducationInstitute?: string;
  currentDegreeOrDepartment?: string;
  currentOccupation?: string;
  organizationName?: string;
  achievementsNote?: string;
  isNotable?: boolean;
  membershipNo?: string;
  createdAt: string;
  updatedAt: string;
}

export type HostelType = 'boys' | 'girls' | 'staff';
export type HostelStatus = 'active' | 'maintenance' | 'inactive';

export interface HostelBuilding {
  id: string;
  institutionId?: string;
  code: string;
  name: string;
  nameBn: string;
  type: HostelType;
  wardenStaffId?: string; // FK -> StaffMember.id
  totalFloors: number;
  monthlySeatFee: number; // BDT major units
  monthlyMealFee: number; // BDT major units
  feeHeadId?: string; // Optional FK -> FeeHead.id
  addressOrLocation?: string;
  status: HostelStatus;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export type HostelRoomType = 'dormitory' | 'shared' | 'single';
export type HostelRoomStatus = 'available' | 'full' | 'maintenance';

export interface HostelRoom {
  id: string;
  buildingId: string; // FK -> HostelBuilding.id
  roomNumber: string;
  floor: string;
  roomType: HostelRoomType;
  capacity: number; // Total beds
  facilities?: string;
  status: HostelRoomStatus;
  createdAt: string;
  updatedAt: string;
}

export type HostelAllocationStatus = 'active' | 'vacated' | 'suspended';

export interface HostelAllocation {
  id: string;
  allocationNo: string;
  buildingId: string; // FK -> HostelBuilding.id
  roomId: string; // FK -> HostelRoom.id
  bedNo: string;
  studentId: string; // FK -> Student.id
  sessionId: string;
  joinDate: string; // YYYY-MM-DD
  leaveDate?: string; // YYYY-MM-DD
  monthlyFee: number; // BDT major units
  mealIncluded: boolean;
  guardianEmergencyPhone?: string;
  status: HostelAllocationStatus;
  remarks?: string;
  lastBilledMonth?: string; // YYYY-MM
  allocatedBy: string;
  createdAt: string;
  updatedAt: string;
}

export type ExamOperationRecordType =
  | 'invigilator_duty'
  | 'script_dispatch'
  | 'supply_item';

export interface ExamOperationRecord {
  id: string;
  examId: string; // FK -> ExamTerm.id
  session: string;
  recordType: ExamOperationRecordType;
  date: string; // YYYY-MM-DD
  roomId?: string; // FK -> Room.id
  roomName?: string;
  staffId?: string; // FK -> StaffMember.id
  assistantStaffId?: string; // Optional 2nd invigilator FK -> StaffMember.id
  shift?: string;
  attendanceStatus?: 'present' | 'absent' | 'relieved';
  honorariumAmount?: number;
  honorariumPaid?: boolean;
  // Answer script dispatch fields
  subjectName?: string;
  mainScriptsIssued?: number;
  mainScriptsUsed?: number;
  extraSheetsIssued?: number;
  extraSheetsUsed?: number;
  unusedReturned?: number;
  // Supply / logistics fields
  itemName?: string;
  itemNameBn?: string;
  unit?: string;
  requiredQty?: number;
  availableQty?: number;
  supplyStatus?: 'ready' | 'low_stock' | 'ordered';
  remarks?: string;
  updatedAt: string;
}

export interface ForwardingEnclosureItem {
  id: string;
  description: string;
  quantityOrPages: string;
}

export interface OfficialDocumentDraftPayload {
  memoNo: string;
  issueDate: string;
  category?: 'general' | 'exam' | 'admission' | 'holiday' | 'scholarship' | 'administrative';
  targetAudience?: string;
  recipientTitle?: string;
  recipientOffice?: string;
  recipientAddress?: string;
  referenceMemo?: string;
  subject: string;
  salutation?: string;
  bodyText: string;
  enclosures?: ForwardingEnclosureItem[];
  copyToList?: string[];
  signatoryStaffId?: string;
  signatoryName: string;
  signatoryTitle: string;
  signatorySignature?: string;
  syncToWebsite?: boolean;
  linkedWebsiteNoticeId?: string;
}

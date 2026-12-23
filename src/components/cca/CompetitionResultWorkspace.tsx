import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Trophy,
  UserPlus,
  Users,
  Award,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  Calculator,
  Search,
  Trash2,
  Gavel,
  X,
  Check,
  FileDown,
  FileText,
  Shirt,
  ClipboardList,
  Eye,
  CheckSquare,
  Square,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { useAuthStore } from '../../store/useAuthStore';
import {
  ccaService,
  HydratedCcaParticipant,
  ParticipantScoreDraftInput,
} from '../../services/ccaService';
import {
  CcaCompetitionGroup,
  CcaEventCalendar,
  CcaEventItemConfig,
  CcaItemMaster,
  CcaParticipantAttendance,
  CcaPrizeStatus,
  CcaScoringMethod,
  HydratedCcaJerseyAssignment,
  CcaJerseySize,
  CcaJerseyPreparationStatus,
  CcaJerseyDistributionStatus,
} from '../../types/cca';
import { toBengaliNumber } from '../../utils/numberUtils';
import {
  generateEventParticipantCallSheetPdf,
  generateJudgeEvaluationSheetPdf,
  generateFinalResultPrizeRegisterPdf,
  generateCertificatesPdf,
  generateStudentCcaProfilePdf,
  generateSportParticipantListPdf,
  generateJerseyPrintingListPdf,
  generateJerseyDistributionRegisterPdf,
} from '../../utils/ccaPdfGenerator';
import { CcaPdfPreviewModal } from './CcaPdfPreviewModal';

interface CompetitionResultWorkspaceProps {
  selectedSessionId: string;
}

const SCORING_METHOD_LABELS: Record<CcaScoringMethod, string> = {
  JUDGE_AVERAGE: 'বিচারকদের গড় নম্বর (সর্বোচ্চ ক্রম)',
  JUDGE_SUM: 'বিচারকদের মোট নম্বর (সর্বোচ্চ ক্রম)',
  POINTS: 'প্রাপ্ত পয়েন্ট / নম্বর (সর্বোচ্চ ক্রম)',
  TIME_ASC: 'সময় ভিত্তিক — দৌড়/সাঁতার (সর্বনিম্ন সময় জয়ী)',
  DISTANCE_DESC: 'দূরত্ব/উচ্চতা ভিত্তিক — লাফ/নিক্ষেপ (সর্বোচ্চ জয়ী)',
  DIRECT_RANK: 'সরাসরি স্থান নির্ধারণ (১ম, ২য়, ৩য়)',
  PARTICIPATION_ONLY: 'অংশগ্রহণমূলক (র‍্যাংকিং প্রযোজ্য নয়)',
};

const ATTENDANCE_LABELS: Record<CcaParticipantAttendance, string> = {
  REGISTERED: 'নিবন্ধিত',
  PRESENT: 'উপস্থিত',
  ABSENT: 'অনুপস্থিত',
  DISQUALIFIED: 'বাতিল (DQ)',
  WITHDRAWN: 'প্রত্যাহার',
};

const PRIZE_STATUS_LABELS: Record<CcaPrizeStatus, string> = {
  NONE: 'প্রযোজ্য নয়',
  ELIGIBLE: 'পুরস্কারের জন্য মনোনীত',
  AWARDED: 'পুরস্কার বরাদ্দকৃত',
  DISTRIBUTED: 'পুরস্কার প্রদান সম্পন্ন',
};

export const CompetitionResultWorkspace: React.FC<CompetitionResultWorkspaceProps> = ({
  selectedSessionId,
}) => {
  const {
    institution,
    academicSessions,
    students,
    academicClasses: classes,
    academicSections: sections,
    staff,
  } = useAppStore();
  const { currentUser } = useAuthStore();

  const [subView, setSubView] = useState<
    'PARTICIPANT_ROSTER' | 'REGISTRATION' | 'SCORES' | 'JERSEY_MANAGEMENT'
  >('PARTICIPANT_ROSTER');

  // Jersey Management state
  const [jerseySubTab, setJerseySubTab] = useState<'PREPARATION' | 'DISTRIBUTION'>('PREPARATION');
  const [jerseyAssignments, setJerseyAssignments] = useState<HydratedCcaJerseyAssignment[]>([]);
  const [isJerseyLoading, setIsJerseyLoading] = useState<boolean>(false);
  const [jerseyDrafts, setJerseyDrafts] = useState<
    Record<
      string,
      {
        jerseyNo: string;
        jerseyShortName: string;
        jerseySize: string;
        quantity: number;
        color?: string;
        sleeveType?: 'HALF' | 'FULL';
        preparationStatus?: CcaJerseyPreparationStatus;
      }
    >
  >({});
  const [selectedJerseyIds, setSelectedJerseyIds] = useState<string[]>([]);
  const [distDate, setDistDate] = useState<string>(new Date().toISOString().slice(0, 10));
  const [distRecipient, setDistRecipient] = useState<string>('');

  // Roster search state & selection
  const [rosterSearch, setRosterSearch] = useState<string>('');
  const [selectedRosterParticipantIds, setSelectedRosterParticipantIds] = useState<string[]>([]);

  // PDF Preview Modal state
  const [pdfModalState, setPdfModalState] = useState<{
    isOpen: boolean;
    title: string;
    filename: string;
    pdfBytes: Uint8Array | null;
  }>({
    isOpen: false,
    title: '',
    filename: '',
    pdfBytes: null,
  });

  const [events, setEvents] = useState<CcaEventCalendar[]>([]);
  const [items, setItems] = useState<CcaItemMaster[]>([]);
  const [groups, setGroups] = useState<CcaCompetitionGroup[]>([]);
  const [eventItems, setEventItems] = useState<CcaEventItemConfig[]>([]);

  const [selectedEventId, setSelectedEventId] = useState<string>('');
  const [selectedItemId, setSelectedItemId] = useState<string>('');
  const [selectedGroupId, setSelectedGroupId] = useState<string>('');

  const [participants, setParticipants] = useState<HydratedCcaParticipant[]>([]);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  // Registration state
  const [regMode, setRegMode] = useState<'INDIVIDUAL' | 'TEAM'>('INDIVIDUAL');
  const [filterClassId, setFilterClassId] = useState<string>('');
  const [filterSectionId, setFilterSectionId] = useState<string>('');
  const [studentSearch, setStudentSearch] = useState<string>('');
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [regRemarks, setRegRemarks] = useState<string>('');

  // Team registration fields
  const [teamNameBn, setTeamNameBn] = useState<string>('');
  const [houseName, setHouseName] = useState<string>('');
  const [captainStudentId, setCaptainStudentId] = useState<string>('');

  // Score workspace state
  const [scoringMethod, setScoringMethod] = useState<CcaScoringMethod>('JUDGE_AVERAGE');
  const [allowTies, setAllowTies] = useState<boolean>(false);
  const [scoreDrafts, setScoreDrafts] = useState<Record<string, ParticipantScoreDraftInput>>({});
  const [tiePositions, setTiePositions] = useState<number[]>([]);

  // Judge modal state
  const [activeJudgeParticipant, setActiveJudgeParticipant] =
    useState<HydratedCcaParticipant | null>(null);
  const [selectedJudgeStaffId, setSelectedJudgeStaffId] = useState<string>('');
  const [judgeTotalScore, setJudgeTotalScore] = useState<string>('');
  const [judgeRemarks, setJudgeRemarks] = useState<string>('');

  const showMessage = (type: 'success' | 'error', text: string) => {
    setFeedback({ type, text });
    setTimeout(() => {
      setFeedback((prev) => (prev?.text === text ? null : prev));
    }, 4500);
  };

  const loadContextData = useCallback(async () => {
    if (!selectedSessionId) return;
    try {
      const [evList, itemList, grpList] = await Promise.all([
        ccaService.getEventsBySession(selectedSessionId),
        ccaService.getMasterItems({ status: 'active' }),
        ccaService.getCompetitionGroups(selectedSessionId),
      ]);
      setEvents(evList);
      setItems(itemList);
      setGroups(grpList);

      const nextEventId =
        selectedEventId && evList.some((e) => e.id === selectedEventId)
          ? selectedEventId
          : evList[0]?.id || '';
      setSelectedEventId(nextEventId);

      const nextItemId =
        selectedItemId && itemList.some((i) => i.id === selectedItemId)
          ? selectedItemId
          : itemList[0]?.id || '';
      setSelectedItemId(nextItemId);

      const nextGroupId =
        selectedGroupId && grpList.some((g) => g.id === selectedGroupId)
          ? selectedGroupId
          : grpList[0]?.id || '';
      setSelectedGroupId(nextGroupId);
    } catch (err: any) {
      showMessage('error', err?.message || 'তথ্য লোড করতে সমস্যা হয়েছে।');
    }
  }, [selectedSessionId, selectedEventId, selectedItemId, selectedGroupId]);

  useEffect(() => {
    loadContextData();
  }, [loadContextData]);

  // Load event items & participants when event/item/group changes
  const loadParticipantsAndConfig = useCallback(async () => {
    if (!selectedEventId) {
      setParticipants([]);
      setEventItems([]);
      return;
    }
    try {
      const [evItems, partList] = await Promise.all([
        ccaService.getEventItems(selectedEventId),
        ccaService.getEventParticipantsHydrated(selectedEventId, {
          itemId: selectedItemId || undefined,
          competitionGroupId: selectedGroupId || undefined,
        }),
      ]);
      setEventItems(evItems);
      setParticipants(partList);

      const matchedConfig = evItems.find(
        (cfg) =>
          cfg.itemId === selectedItemId && cfg.competitionGroupId === selectedGroupId
      );
      const selectedMaster = items.find((i) => i.id === selectedItemId);

      if (matchedConfig) {
        setScoringMethod(matchedConfig.scoringMethod);
        setAllowTies(matchedConfig.allowTies);
      } else if (selectedMaster) {
        setScoringMethod(
          selectedMaster.defaultScoringMethod ||
            (selectedMaster.isCompetitive ? 'JUDGE_AVERAGE' : 'PARTICIPATION_ONLY')
        );
      }

      if (selectedMaster) {
        setRegMode(selectedMaster.isTeamEvent ? 'TEAM' : 'INDIVIDUAL');
      }

      // Initialize score drafts from loaded participants
      const drafts: Record<string, ParticipantScoreDraftInput> = {};
      for (const p of partList) {
        drafts[p.id] = {
          participantId: p.id,
          attendance: p.attendance === 'REGISTERED' ? 'PRESENT' : p.attendance,
          finalScore: p.finalScore ?? null,
          performanceMetric: p.performanceMetric ?? '',
          directRank: p.rank ?? p.provisionalRank ?? null,
          remarks: p.remarks ?? '',
        };
      }
      setScoreDrafts(drafts);
    } catch (err: any) {
      showMessage('error', err?.message || 'অংশগ্রহণকারী তালিকা লোড করতে ত্রুটি হয়েছে।');
    }
  }, [selectedEventId, selectedItemId, selectedGroupId, items]);

  useEffect(() => {
    loadParticipantsAndConfig();
  }, [loadParticipantsAndConfig]);

  const selectedGroup = useMemo(
    () => groups.find((g) => g.id === selectedGroupId),
    [groups, selectedGroupId]
  );

  const selectedMasterItem = useMemo(
    () => items.find((i) => i.id === selectedItemId),
    [items, selectedItemId]
  );

  const activeEventItemConfig = useMemo(
    () =>
      eventItems.find(
        (cfg) =>
          cfg.itemId === selectedItemId && cfg.competitionGroupId === selectedGroupId
      ),
    [eventItems, selectedItemId, selectedGroupId]
  );

  // Eligible classes based on selected competition division
  const eligibleClasses = useMemo(() => {
    if (!selectedGroup || !selectedGroup.allowedClassIds.length) {
      return classes;
    }
    return classes.filter((c) => selectedGroup.allowedClassIds.includes(c.id));
  }, [classes, selectedGroup]);

  useEffect(() => {
    if (
      filterClassId &&
      eligibleClasses.length > 0 &&
      !eligibleClasses.some((c) => c.id === filterClassId)
    ) {
      setFilterClassId('');
    }
  }, [eligibleClasses, filterClassId]);

  const availableSections = useMemo(() => {
    if (!filterClassId) return sections;
    return sections.filter((s) => s.classId === filterClassId);
  }, [sections, filterClassId]);

  const registeredStudentIdsInDivision = useMemo(() => {
    const ids = new Set<string>();
    for (const p of participants) {
      ids.add(p.studentId);
      if (p.team?.memberStudentIds) {
        p.team.memberStudentIds.forEach((mId) => ids.add(mId));
      }
    }
    return ids;
  }, [participants]);

  // Filtered students for registration
  const filteredStudents = useMemo(() => {
    const allowedSet =
      selectedGroup && selectedGroup.allowedClassIds.length > 0
        ? new Set(selectedGroup.allowedClassIds)
        : null;

    const q = studentSearch.trim().toLowerCase();

    return students.filter((st) => {
      if (st.status && st.status !== 'active') return false;
      if (allowedSet && st.classId && !allowedSet.has(st.classId)) return false;
      if (filterClassId && st.classId !== filterClassId) return false;
      if (filterSectionId && st.sectionId !== filterSectionId) return false;
      if (q) {
        const matchName =
          st.name.toLowerCase().includes(q) ||
          (st.nameBn && st.nameBn.toLowerCase().includes(q)) ||
          st.roll.toString().includes(q) ||
          (st.studentId && st.studentId.toLowerCase().includes(q));
        if (!matchName) return false;
      }
      return true;
    });
  }, [students, selectedGroup, filterClassId, filterSectionId, studentSearch]);

  const toggleStudentSelection = (studentId: string) => {
    setSelectedStudentIds((prev) =>
      prev.includes(studentId)
        ? prev.filter((id) => id !== studentId)
        : [...prev, studentId]
    );
  };

  const handleBulkIndividualRegister = async () => {
    if (!selectedEventId || !selectedItemId || !selectedGroupId) {
      showMessage('error', 'অনুগ্রহ করে ইভেন্ট, কার্যক্রম এবং প্রতিযোগিতা বিভাগ নির্বাচন করুন।');
      return;
    }
    if (selectedStudentIds.length === 0) {
      showMessage('error', 'নিবন্ধনের জন্য কমপক্ষে একজন শিক্ষার্থী নির্বাচন করুন।');
      return;
    }

    try {
      const res = await ccaService.registerParticipantsBulk({
        eventId: selectedEventId,
        eventItemId: activeEventItemConfig?.id,
        itemId: selectedItemId,
        competitionGroupId: selectedGroupId,
        studentIds: selectedStudentIds,
        remarks: regRemarks.trim() || undefined,
      });

      setSelectedStudentIds([]);
      setRegRemarks('');
      await loadParticipantsAndConfig();

      if (res.registered.length > 0) {
        showMessage(
          'success',
          `${toBengaliNumber(res.registered.length)} জন প্রতিযোগী স্বয়ংক্রিয় চেস্ট নম্বরসহ নিবন্ধিত হয়েছে${
            res.errors.length > 0
              ? ` (${toBengaliNumber(res.errors.length)} জন বাদ পড়েছে)`
              : ''
          }।`
        );
      } else {
        showMessage(
          'error',
          res.errors[0]?.message || 'নির্বাচিত শিক্ষার্থীরা ইতিমধ্যে এই বিভাগে নিবন্ধিত রয়েছে।'
        );
      }
    } catch (err: any) {
      showMessage('error', err?.message || 'প্রতিযোগী নিবন্ধনে ত্রুটি হয়েছে।');
    }
  };

  const handleTeamRegister = async () => {
    if (!selectedEventId || !selectedItemId || !selectedGroupId) {
      showMessage('error', 'অনুগ্রহ করে ইভেন্ট, কার্যক্রম এবং প্রতিযোগিতা বিভাগ নির্বাচন করুন।');
      return;
    }
    if (!teamNameBn.trim()) {
      showMessage('error', 'দলের বাংলা নাম লিখুন (যেমন: শাপলা হাউস দল)।');
      return;
    }
    if (selectedStudentIds.length < 2) {
      showMessage('error', 'দলীয় ইভেন্টে দলনেতাসহ অন্তত ২ জন শিক্ষার্থী নির্বাচন করুন।');
      return;
    }

    try {
      const { team, participant } = await ccaService.registerTeamEntry({
        eventId: selectedEventId,
        eventItemId: activeEventItemConfig?.id,
        itemId: selectedItemId,
        competitionGroupId: selectedGroupId,
        teamNameBn: teamNameBn.trim(),
        houseOrSectionId: houseName.trim() || undefined,
        captainStudentId: captainStudentId || selectedStudentIds[0],
        memberStudentIds: selectedStudentIds,
        remarks: regRemarks.trim() || undefined,
      });

      setTeamNameBn('');
      setHouseName('');
      setCaptainStudentId('');
      setSelectedStudentIds([]);
      setRegRemarks('');
      await loadParticipantsAndConfig();
      showMessage(
        'success',
        `"${team.teamNameBn}" দল সফলভাবে নিবন্ধিত হয়েছে (চেস্ট নম্বর: ${toBengaliNumber(participant.chestNo)})।`
      );
    } catch (err: any) {
      showMessage('error', err?.message || 'দল নিবন্ধনে ত্রুটি হয়েছে।');
    }
  };

  const handleRemoveParticipant = async (participantId: string) => {
    const confirmed = window.confirm('আপনি কি এই প্রতিযোগী/দলের নিবন্ধন ও তথ্য মুছে ফেলতে চান?');
    if (!confirmed) return;
    try {
      await ccaService.removeParticipant(participantId);
      setSelectedRosterParticipantIds((prev) => prev.filter((id) => id !== participantId));
      await loadParticipantsAndConfig();
      if (subView === 'JERSEY_MANAGEMENT') {
        await loadJerseyAssignments();
      }
      showMessage('success', 'প্রতিযোগীর নিবন্ধন ও সংশ্লিষ্ট তথ্য মুছে ফেলা হয়েছে।');
    } catch (err: any) {
      showMessage('error', err?.message || 'নিবন্ধন মুছে ফেলা যায়নি।');
    }
  };

  const handleBulkRemoveParticipants = async () => {
    if (selectedRosterParticipantIds.length === 0) return;
    const confirmed = window.confirm(
      `আপনি কি নিশ্চিত যে নির্বাচিত ${toBengaliNumber(selectedRosterParticipantIds.length)} জন প্রতিযোগী/দলের নিবন্ধন মুছে ফেলতে চান?`
    );
    if (!confirmed) return;
    try {
      const count = await ccaService.removeParticipantsBulk(selectedRosterParticipantIds);
      setSelectedRosterParticipantIds([]);
      await loadParticipantsAndConfig();
      if (subView === 'JERSEY_MANAGEMENT') {
        await loadJerseyAssignments();
      }
      showMessage('success', `${toBengaliNumber(count)} জন প্রতিযোগীর নিবন্ধন সফলভাবে মুছে ফেলা হয়েছে।`);
    } catch (err: any) {
      showMessage('error', err?.message || 'প্রতিযোগীদের নিবন্ধন মুছতে ব্যর্থ হয়েছে।');
    }
  };

  const handleDeleteJersey = async (assignmentId: string) => {
    const confirmed = window.confirm('আপনি কি এই জার্সি বরাদ্দটি মুছে ফেলতে চান?');
    if (!confirmed) return;
    try {
      await ccaService.deleteJerseyAssignment(assignmentId);
      setSelectedJerseyIds((prev) => prev.filter((id) => id !== assignmentId));
      await loadJerseyAssignments();
      showMessage('success', 'জার্সি বরাদ্দ সফলভাবে মুছে ফেলা হয়েছে।');
    } catch (err: any) {
      showMessage('error', err?.message || 'জার্সি বরাদ্দ মুছতে ব্যর্থ হয়েছে।');
    }
  };

  const handleBulkDeleteJerseys = async () => {
    if (selectedJerseyIds.length === 0) return;
    const confirmed = window.confirm(
      `আপনি কি নিশ্চিত যে নির্বাচিত ${toBengaliNumber(selectedJerseyIds.length)}টি জার্সি বরাদ্দ মুছে ফেলতে চান?`
    );
    if (!confirmed) return;
    try {
      const count = await ccaService.deleteJerseyAssignmentsBulk(selectedJerseyIds);
      setSelectedJerseyIds([]);
      await loadJerseyAssignments();
      showMessage('success', `${toBengaliNumber(count)}টি জার্সি বরাদ্দ সফলভাবে মুছে ফেলা হয়েছে।`);
    } catch (err: any) {
      showMessage('error', err?.message || 'জার্সি বরাদ্দ মুছতে ব্যর্থ হয়েছে।');
    }
  };

  const updateDraftField = (
    participantId: string,
    patch: Partial<ParticipantScoreDraftInput>
  ) => {
    setScoreDrafts((prev) => {
      const current = prev[participantId] || {
        participantId,
        attendance: 'PRESENT',
        finalScore: null,
        performanceMetric: '',
        directRank: null,
        remarks: '',
      };
      return {
        ...prev,
        [participantId]: {
          ...current,
          ...patch,
        },
      };
    });
  };

  const handleSaveScoresAndProvisionalRank = async () => {
    if (!selectedEventId || !selectedItemId || !selectedGroupId) return;
    try {
      const entries = Object.values(scoreDrafts);
      const res = await ccaService.saveScoresAndCalculateProvisionalRanks({
        eventId: selectedEventId,
        itemId: selectedItemId,
        competitionGroupId: selectedGroupId,
        scoringMethod,
        allowTies,
        entries,
      });
      setTiePositions(res.tiePositions);
      await loadParticipantsAndConfig();
      if (res.hasUnresolvedTies) {
        showMessage(
          'error',
          res.warningMessageBn ||
            `খসড়া নম্বর সংরক্ষিত হয়েছে, কিন্তু ${toBengaliNumber(
              res.tiePositions.length
            )}টি স্থানে সমান নম্বর (Tie) পাওয়া গেছে।`
        );
      } else {
        showMessage(
          'success',
          'নম্বর সংরক্ষিত হয়েছে এবং সম্ভাব্য মেধাক্রম (Provisional Rank) স্বয়ংক্রিয়ভাবে গণনা করা হয়েছে।'
        );
      }
    } catch (err: any) {
      showMessage('error', err?.message || 'নম্বর সংরক্ষণ ও স্থান গণনায় ত্রুটি হয়েছে।');
    }
  };

  const handleVerifyResults = async () => {
    if (!selectedEventId || !selectedItemId || !selectedGroupId) return;
    try {
      await handleSaveScoresAndProvisionalRank();
      await ccaService.verifyEventDivisionResults({
        eventId: selectedEventId,
        itemId: selectedItemId,
        competitionGroupId: selectedGroupId,
        verifiedByStaffId: currentUser?.staffId || staff[0]?.id,
      });
      await loadParticipantsAndConfig();
      showMessage('success', 'ফলাফল সফলভাবে যাচাই (Verified) করা হয়েছে।');
    } catch (err: any) {
      showMessage('error', err?.message || 'ফলাফল যাচাই করা যায়নি।');
    }
  };

  const handleApproveAndPublish = async () => {
    if (!selectedEventId || !selectedItemId || !selectedGroupId) return;
    try {
      await ccaService.approveAndPublishDivisionResults({
        eventId: selectedEventId,
        itemId: selectedItemId,
        competitionGroupId: selectedGroupId,
        approvedByStaffId: currentUser?.staffId || staff[0]?.id,
        publishedByUserId: currentUser?.id,
        publishImmediately: true,
      });
      await loadParticipantsAndConfig();
      showMessage(
        'success',
        'ফলাফল চূড়ান্তভাবে অনুমোদিত ও প্রকাশিত (Approved & Published) হয়েছে এবং ১ম–৩য় স্থানের পুরস্কার যোগ্যতা চিহ্নিত হয়েছে।'
      );
    } catch (err: any) {
      showMessage('error', err?.message || 'চূড়ান্ত অনুমোদন করা যায়নি।');
    }
  };

  const handlePrizeStatusChange = async (
    participantId: string,
    prizeStatus: CcaPrizeStatus
  ) => {
    try {
      await ccaService.updateParticipantPrizeStatus(participantId, prizeStatus);
      await loadParticipantsAndConfig();
      showMessage('success', 'পুরস্কারের অবস্থা হালনাগাদ করা হয়েছে।');
    } catch (err: any) {
      showMessage('error', err?.message || 'পুরস্কারের অবস্থা পরিবর্তন করা যায়নি।');
    }
  };

  const handleSubmitJudgeScore = async () => {
    if (!activeJudgeParticipant) return;
    if (!selectedJudgeStaffId) {
      showMessage('error', 'অনুগ্রহ করে একজন বিচারক (শিক্ষক) নির্বাচন করুন।');
      return;
    }
    const numeric = Number(judgeTotalScore);
    if (Number.isNaN(numeric) || numeric < 0) {
      showMessage('error', 'সঠিক নম্বর প্রদান করুন।');
      return;
    }

    try {
      await ccaService.submitJudgeScore({
        eventId: activeJudgeParticipant.eventId,
        eventItemId: activeJudgeParticipant.eventItemId,
        participantId: activeJudgeParticipant.id,
        judgeStaffId: selectedJudgeStaffId,
        totalScore: numeric,
        remarks: judgeRemarks.trim() || undefined,
      });
      setJudgeTotalScore('');
      setJudgeRemarks('');
      await loadParticipantsAndConfig();
      const refreshed = await ccaService.getEventParticipantsHydrated(
        activeJudgeParticipant.eventId,
        {
          itemId: activeJudgeParticipant.itemId,
          competitionGroupId: activeJudgeParticipant.competitionGroupId,
        }
      );
      const updatedTarget = refreshed.find((p) => p.id === activeJudgeParticipant.id) || null;
      setActiveJudgeParticipant(updatedTarget);
      showMessage('success', 'বিচারকের নম্বর সংরক্ষিত ও গড় নম্বর হালনাগাদ হয়েছে।');
    } catch (err: any) {
      showMessage('error', err?.message || 'বিচারকের নম্বর সংরক্ষণে ত্রুটি হয়েছে।');
    }
  };

  const getClassNameBn = (classId?: string) => {
    if (!classId) return '';
    const cls = classes.find((c) => c.id === classId);
    return cls?.nameBn || cls?.name || classId;
  };

  const getSectionNameBn = (sectionId?: string) => {
    if (!sectionId) return '';
    const sec = sections.find((s) => s.id === sectionId);
    return sec?.nameBn || sec?.name || '';
  };

  const isDivisionLocked = useMemo(
    () =>
      participants.some(
        (p) => p.resultStatus === 'APPROVED' || p.resultStatus === 'PUBLISHED'
      ),
    [participants]
  );

  const selectedEvent = useMemo(
    () => events.find((e) => e.id === selectedEventId),
    [events, selectedEventId]
  );

  const activeSessionName = useMemo(() => {
    const ses = academicSessions.find((s) => s.id === selectedSessionId);
    return ses?.name || selectedSessionId.replace('session-', '');
  }, [academicSessions, selectedSessionId]);

  const handleDownloadCallSheetPdf = async () => {
    if (!selectedEvent || !selectedMasterItem) {
      showMessage('error', 'ইভেন্ট ও কার্যক্রম নির্বাচন করুন।');
      return;
    }
    try {
      await generateEventParticipantCallSheetPdf({
        institution,
        sessionName: activeSessionName,
        event: selectedEvent,
        item: selectedMasterItem,
        group: selectedGroup,
        participants,
        staff,
      });
      showMessage('success', 'অংশগ্রহণকারী ও কল শিট PDF ডাউনলোড সম্পন্ন হয়েছে।');
    } catch (err: any) {
      showMessage('error', err?.message || 'কল শিট PDF তৈরিতে ত্রুটি হয়েছে।');
    }
  };

  const handleDownloadJudgeSheetPdf = async () => {
    if (!selectedEvent || !selectedMasterItem) {
      showMessage('error', 'ইভেন্ট ও কার্যক্রম নির্বাচন করুন।');
      return;
    }
    try {
      await generateJudgeEvaluationSheetPdf({
        institution,
        sessionName: activeSessionName,
        event: selectedEvent,
        item: selectedMasterItem,
        group: selectedGroup,
        scoringMethod,
        maxScore: activeEventItemConfig?.maxScore || 100,
        participants,
        staff,
      });
      showMessage('success', 'বিচারকদের মূল্যায়ন ফরম PDF ডাউনলোড সম্পন্ন হয়েছে।');
    } catch (err: any) {
      showMessage('error', err?.message || 'বিচারক ফরম PDF তৈরিতে ত্রুটি হয়েছে।');
    }
  };

  const handleDownloadFinalResultRegisterPdf = async () => {
    if (!selectedEvent || !selectedMasterItem) {
      showMessage('error', 'ইভেন্ট ও কার্যক্রম নির্বাচন করুন।');
      return;
    }
    try {
      await generateFinalResultPrizeRegisterPdf({
        institution,
        sessionName: activeSessionName,
        event: selectedEvent,
        item: selectedMasterItem,
        group: selectedGroup,
        participants,
        staff,
      });
      showMessage(
        'success',
        'চূড়ান্ত ফলাফল ও পুরস্কার বিতরণী রেজিস্টার PDF ডাউনলোড সম্পন্ন হয়েছে।'
      );
    } catch (err: any) {
      showMessage('error', err?.message || 'চূড়ান্ত ফলাফল PDF তৈরিতে ত্রুটি হয়েছে।');
    }
  };

  const handleDownloadBulkCertificatesPdf = async () => {
    if (!selectedEvent || !selectedMasterItem) {
      showMessage('error', 'ইভেন্ট ও কার্যক্রম নির্বাচন করুন।');
      return;
    }
    try {
      await generateCertificatesPdf({
        institution,
        sessionName: activeSessionName,
        event: selectedEvent,
        item: selectedMasterItem,
        group: selectedGroup,
        participants,
        staff,
      });
      showMessage('success', 'সকল যোগ্য প্রতিযোগীর সনদপত্র PDF ডাউনলোড সম্পন্ন হয়েছে।');
    } catch (err: any) {
      showMessage('error', err?.message || 'সনদপত্র PDF তৈরিতে ত্রুটি হয়েছে।');
    }
  };

  const handleDownloadSingleCertificatePdf = async (participant: HydratedCcaParticipant) => {
    if (!selectedEvent || !selectedMasterItem) return;
    try {
      await generateCertificatesPdf({
        institution,
        sessionName: activeSessionName,
        event: selectedEvent,
        item: selectedMasterItem,
        group: selectedGroup,
        participants: [participant],
        staff,
      });
      showMessage('success', 'প্রতিযোগীর সনদপত্র PDF ডাউনলোড সম্পন্ন হয়েছে।');
    } catch (err: any) {
      showMessage('error', err?.message || 'সনদপত্র PDF তৈরিতে ত্রুটি হয়েছে।');
    }
  };

  const handleDownloadStudentProfilePdf = async (studentId: string) => {
    try {
      const profile = await ccaService.getStudentCcaProfileHydrated(
        studentId,
        selectedSessionId
      );
      await generateStudentCcaProfilePdf({
        institution,
        sessionName: activeSessionName,
        ...profile,
        staff,
      });
      showMessage('success', 'শিক্ষার্থীর সহ-পাঠক্রমিক প্রোফাইল PDF ডাউনলোড সম্পন্ন হয়েছে।');
    } catch (err: any) {
      showMessage('error', err?.message || 'প্রোফাইল PDF তৈরিতে ত্রুটি হয়েছে।');
    }
  };

  // Load jersey assignments when jersey tab is active
  const loadJerseyAssignments = useCallback(async () => {
    if (!selectedEventId || !selectedItemId) {
      setJerseyAssignments([]);
      return;
    }
    setIsJerseyLoading(true);
    try {
      const list = await ccaService.getJerseyAssignments({
        sessionId: selectedSessionId,
        eventId: selectedEventId,
        itemId: selectedItemId,
        competitionGroupId: selectedGroupId || undefined,
      });
      setJerseyAssignments(list);

      const drafts: Record<string, any> = {};
      for (const a of list) {
        drafts[a.participantId] = {
          jerseyNo: a.jerseyNo,
          jerseyShortName: a.jerseyShortName,
          jerseySize: a.jerseySize || 'M',
          quantity: a.quantity || 1,
          color: a.color || '',
          sleeveType: a.sleeveType || 'HALF',
          preparationStatus: a.preparationStatus || 'PREPARING',
        };
      }
      setJerseyDrafts(drafts);
    } catch (err: any) {
      console.error(err);
    } finally {
      setIsJerseyLoading(false);
    }
  }, [selectedSessionId, selectedEventId, selectedItemId, selectedGroupId]);

  useEffect(() => {
    if (subView === 'JERSEY_MANAGEMENT') {
      loadJerseyAssignments();
    }
  }, [subView, loadJerseyAssignments]);

  const handleAutoAssignJerseyNumbers = async () => {
    if (!selectedEventId || !selectedItemId) {
      showMessage('error', 'ইভেন্ট ও খেলা নির্বাচন করুন।');
      return;
    }
    try {
      await ccaService.autoAssignSequentialJerseyNumbers({
        eventId: selectedEventId,
        itemId: selectedItemId,
        sessionId: selectedSessionId,
        competitionGroupId: selectedGroupId || undefined,
        startNo: 1,
        defaultSize: 'M',
      });
      await loadJerseyAssignments();
      showMessage('success', 'খেলোয়াড়দের জন্য ক্রমিক জার্সি নম্বর সফলভাবে বরাদ্দ করা হয়েছে।');
    } catch (err: any) {
      showMessage('error', err?.message || 'জার্সি নম্বর বরাদ্দে ত্রুটি হয়েছে।');
    }
  };

  const handleSaveJerseyAssignments = async () => {
    if (!selectedEventId || !selectedItemId) {
      showMessage('error', 'ইভেন্ট ও খেলা নির্বাচন করুন।');
      return;
    }
    try {
      const assignmentsInput = participants
        .map((p) => {
          const draft = jerseyDrafts[p.id];
          const existing = jerseyAssignments.find((a) => a.participantId === p.id);
          return {
            id: existing?.id,
            participantId: p.id,
            studentId: p.studentId,
            jerseyNo: draft?.jerseyNo || existing?.jerseyNo || '',
            jerseyShortName: draft?.jerseyShortName || existing?.jerseyShortName || '',
            jerseySize: draft?.jerseySize || existing?.jerseySize || 'M',
            quantity: draft?.quantity || existing?.quantity || 1,
            color: draft?.color || existing?.color,
            sleeveType: draft?.sleeveType || existing?.sleeveType || 'HALF',
            preparationStatus: draft?.preparationStatus || existing?.preparationStatus || 'PREPARING',
          };
        })
        .filter((item) => item.jerseyNo.trim() !== '');

      if (assignmentsInput.length === 0) {
        showMessage('error', 'অন্তত একজন খেলোয়াড়ের জার্সি নম্বর প্রদান করুন।');
        return;
      }

      await ccaService.saveJerseyAssignmentsBulk({
        eventId: selectedEventId,
        itemId: selectedItemId,
        sessionId: selectedSessionId,
        competitionGroupId: selectedGroupId || undefined,
        assignments: assignmentsInput,
      });

      await loadJerseyAssignments();
      showMessage('success', 'জার্সি প্রস্তুত তালিকা সফলভাবে সংরক্ষণ করা হয়েছে।');
    } catch (err: any) {
      showMessage('error', err?.message || 'জার্সি সংরক্ষণে ত্রুটি হয়েছে।');
    }
  };

  const handleBatchUpdateDistribution = async (status: 'DISTRIBUTED' | 'PENDING') => {
    if (selectedJerseyIds.length === 0) {
      showMessage('error', 'অন্তত একটি জার্সি নির্বাচন করুন।');
      return;
    }
    try {
      await ccaService.updateJerseyDistributionBulk({
        assignmentIds: selectedJerseyIds,
        distributionStatus: status,
        distributedAt: status === 'DISTRIBUTED' ? distDate : undefined,
        receivedBy: distRecipient.trim() || undefined,
      });
      setSelectedJerseyIds([]);
      await loadJerseyAssignments();
      showMessage(
        'success',
        status === 'DISTRIBUTED'
          ? 'নির্বাচিত জার্সিগুলোর বিতরণ সফলভাবে সম্পন্ন চিহ্নিত করা হয়েছে।'
          : 'নির্বাচিত জার্সিগুলোর বিতরণ পেন্ডিং করা হয়েছে।'
      );
    } catch (err: any) {
      showMessage('error', err?.message || 'বিতরণ আপডেটে ত্রুটি হয়েছে।');
    }
  };

  const handleDownloadRosterPdf = async (preview = false) => {
    if (!selectedEvent || !selectedMasterItem) {
      showMessage('error', 'ইভেন্ট ও কার্যক্রম নির্বাচন করুন।');
      return;
    }
    try {
      const result = await generateSportParticipantListPdf({
        institution,
        sessionName: activeSessionName,
        event: selectedEvent,
        item: selectedMasterItem,
        group: selectedGroup,
        participants,
        staff,
        options: { skipDownload: preview },
      });
      if (preview) {
        setPdfModalState({
          isOpen: true,
          title: 'অংশগ্রহণকারী খেলোয়াড় তালিকা (Roster)',
          filename: result.filename,
          pdfBytes: result.pdfBytes,
        });
      } else {
        showMessage('success', 'খেলোয়াড় তালিকা (Roster) PDF ডাউনলোড সম্পন্ন হয়েছে।');
      }
    } catch (err: any) {
      showMessage('error', err?.message || 'খেলোয়াড় তালিকা PDF তৈরিতে ত্রুটি হয়েছে।');
    }
  };

  const handleDownloadJerseyPrintingPdf = async (preview = false) => {
    if (!selectedEvent || !selectedMasterItem) {
      showMessage('error', 'ইভেন্ট ও কার্যক্রম নির্বাচন করুন।');
      return;
    }
    try {
      const result = await generateJerseyPrintingListPdf({
        institution,
        sessionName: activeSessionName,
        event: selectedEvent,
        item: selectedMasterItem,
        assignments: jerseyAssignments,
        staff,
        options: { skipDownload: preview },
      });
      if (preview) {
        setPdfModalState({
          isOpen: true,
          title: 'জার্সি প্রস্তুত ও প্রিন্টিং তথ্য তালিকা',
          filename: result.filename,
          pdfBytes: result.pdfBytes,
        });
      } else {
        showMessage('success', 'জার্সি প্রিন্টিং তালিকা PDF ডাউনলোড সম্পন্ন হয়েছে।');
      }
    } catch (err: any) {
      showMessage('error', err?.message || 'জার্সি প্রিন্টিং PDF তৈরিতে ত্রুটি হয়েছে।');
    }
  };

  const handleDownloadJerseyDistributionPdf = async (preview = false) => {
    if (!selectedEvent || !selectedMasterItem) {
      showMessage('error', 'ইভেন্ট ও কার্যক্রম নির্বাচন করুন।');
      return;
    }
    try {
      const result = await generateJerseyDistributionRegisterPdf({
        institution,
        sessionName: activeSessionName,
        event: selectedEvent,
        item: selectedMasterItem,
        assignments: jerseyAssignments,
        staff,
        options: { skipDownload: preview },
      });
      if (preview) {
        setPdfModalState({
          isOpen: true,
          title: 'জার্সি বিতরণ রেজিস্টার',
          filename: result.filename,
          pdfBytes: result.pdfBytes,
        });
      } else {
        showMessage('success', 'জার্সি বিতরণ রেজিস্টার PDF ডাউনলোড সম্পন্ন হয়েছে।');
      }
    } catch (err: any) {
      showMessage('error', err?.message || 'জার্সি বিতরণ রেজিস্টার PDF তৈরিতে ত্রুটি হয়েছে।');
    }
  };

  // Filtered participants for Roster view
  const filteredRosterParticipants = useMemo(() => {
    const q = rosterSearch.trim().toLowerCase();
    if (!q) return participants;
    return participants.filter(
      (p) =>
        p.studentName.toLowerCase().includes(q) ||
        (p.studentNameBn && p.studentNameBn.includes(q)) ||
        p.chestNo.includes(q) ||
        p.historicalRoll.includes(q) ||
        (p.team?.teamNameBn && p.team.teamNameBn.includes(q))
    );
  }, [participants, rosterSearch]);

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-slate-50/70">
      {/* Top Filter & Mode Control Bar */}
      <div className="bg-white border-b border-slate-200 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Event Selector */}
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-semibold text-slate-600">ইভেন্ট:</span>
            <select
              value={selectedEventId}
              onChange={(e) => setSelectedEventId(e.target.value)}
              className="text-xs border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white text-slate-800 font-medium focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600"
            >
              {events.length === 0 && <option value="">কোনো ইভেন্ট নেই</option>}
              {events.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.titleBn} ({toBengaliNumber(ev.startDate)})
                </option>
              ))}
            </select>
          </div>

          {/* Activity Selector */}
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-semibold text-slate-600">কার্যক্রম/ইভেন্ট আইটেম:</span>
            <select
              value={selectedItemId}
              onChange={(e) => setSelectedItemId(e.target.value)}
              className="text-xs border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white text-slate-800 font-medium focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 max-w-[240px]"
            >
              {items.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.nameBn} {item.isTeamEvent ? '(দলীয়)' : '(একক)'}
                </option>
              ))}
            </select>
          </div>

          {/* Competition Division Selector */}
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-semibold text-slate-600">প্রতিযোগিতা বিভাগ:</span>
            <select
              value={selectedGroupId}
              onChange={(e) => setSelectedGroupId(e.target.value)}
              className="text-xs border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white text-slate-800 font-medium focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600"
            >
              {groups.map((grp) => (
                <option key={grp.id} value={grp.id}>
                  {grp.nameBn}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Sub-view Switcher */}
        <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-lg border border-slate-200">
          <button
            type="button"
            onClick={() => setSubView('PARTICIPANT_ROSTER')}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold transition-all ${
              subView === 'PARTICIPANT_ROSTER'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ClipboardList className="w-3.5 h-3.5" />
            <span>১. প্রতিযোগী তালিকা ও রোস্টার ({toBengaliNumber(participants.length)})</span>
          </button>
          <button
            type="button"
            onClick={() => setSubView('REGISTRATION')}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold transition-all ${
              subView === 'REGISTRATION'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>২. প্রতিযোগী নিবন্ধন</span>
          </button>
          <button
            type="button"
            onClick={() => setSubView('SCORES')}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold transition-all ${
              subView === 'SCORES'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Trophy className="w-3.5 h-3.5" />
            <span>৩. ফলাফল ও মূল্যায়ন</span>
          </button>
          <button
            type="button"
            onClick={() => setSubView('JERSEY_MANAGEMENT')}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold transition-all ${
              subView === 'JERSEY_MANAGEMENT'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Shirt className="w-3.5 h-3.5" />
            <span>৪. জার্সি ব্যবস্থাপনা ({toBengaliNumber(jerseyAssignments.length)})</span>
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`mx-4 mt-2 px-3 py-2 rounded-lg text-xs font-medium flex items-center justify-between border shrink-0 ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-slate-400 hover:text-slate-600"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main Content Area */}
      {/* 1. Participant Roster View */}
      {subView === 'PARTICIPANT_ROSTER' && (
        <div className="flex-1 flex flex-col p-3 min-h-0 overflow-hidden gap-3">
          {/* Roster Header & Action Bar */}
          <div className="bg-white rounded-xl border border-slate-200 p-3.5 flex flex-wrap items-center justify-between gap-3 shrink-0 shadow-2xs">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold">
                  <ClipboardList className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-xs font-bold text-slate-800">
                    প্রতিযোগীর রোস্টার ও উপস্থিতি তালিকা ({toBengaliNumber(participants.length)} জন)
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    খেলা/কার্যক্রম: <span className="font-semibold text-emerald-800">{selectedMasterItem?.nameBn || selectedItemId}</span>
                    {selectedGroup ? `  |  বিভাগ: ${selectedGroup.nameBn}` : ''}
                  </p>
                </div>
              </div>

              {/* Roster Search Input */}
              <div className="relative min-w-[200px]">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={rosterSearch}
                  onChange={(e) => setRosterSearch(e.target.value)}
                  placeholder="নাম, চেস্ট নং বা রোল খুঁজুন..."
                  className="w-full text-xs pl-8 pr-2.5 py-1.5 border border-slate-300 rounded-lg bg-slate-50 focus:bg-white focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600"
                />
              </div>
            </div>

            <div className="flex items-center gap-2">
              {selectedRosterParticipantIds.length > 0 && (
                <button
                  type="button"
                  onClick={handleBulkRemoveParticipants}
                  className="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-2xs"
                >
                  <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                  <span>মুছুন ({toBengaliNumber(selectedRosterParticipantIds.length)})</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => handleDownloadRosterPdf(true)}
                className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-2xs"
                title="পিডিএফ প্রিভিউ দেখুন"
              >
                <Eye className="w-3.5 h-3.5 text-slate-500" />
                <span>প্রিভিউ</span>
              </button>

              <button
                type="button"
                onClick={() => handleDownloadRosterPdf(false)}
                className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 transition-all shadow-2xs active:scale-95"
              >
                <FileDown className="w-3.5 h-3.5" />
                <span>প্রতিযোগীর তালিকা PDF</span>
              </button>
            </div>
          </div>

          {/* Roster Table Card */}
          <div className="flex-1 bg-white rounded-xl border border-slate-200 flex flex-col min-h-0 shadow-2xs overflow-hidden">
            <div className="flex-1 overflow-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 text-slate-700 font-bold border-b border-slate-200 sticky top-0 z-10">
                  <tr>
                    <th className="py-2.5 px-3 w-10 text-center">
                      <input
                        type="checkbox"
                        checked={
                          filteredRosterParticipants.length > 0 &&
                          selectedRosterParticipantIds.length === filteredRosterParticipants.length
                        }
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedRosterParticipantIds(filteredRosterParticipants.map((p) => p.id));
                          } else {
                            setSelectedRosterParticipantIds([]);
                          }
                        }}
                        className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                      />
                    </th>
                    <th className="py-2.5 px-3 w-12 text-center">ক্রমিক</th>
                    <th className="py-2.5 px-3 w-20 text-center">চেস্ট নং</th>
                    <th className="py-2.5 px-3">শিক্ষার্থীর নাম</th>
                    <th className="py-2.5 px-3">শ্রেণি ও রোল</th>
                    <th className="py-2.5 px-3">বিভাগ</th>
                    <th className="py-2.5 px-3">দল / হাউস</th>
                    <th className="py-2.5 px-3 w-24 text-center">উপস্থিতি অবস্থা</th>
                    <th className="py-2.5 px-3 w-32 text-right">অ্যাকশন</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredRosterParticipants.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-12 text-center text-slate-400">
                        কোনো প্রতিযোগী পাওয়া যায়নি।
                      </td>
                    </tr>
                  ) : (
                    filteredRosterParticipants.map((p, idx) => (
                      <tr key={p.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-2 px-3 text-center">
                          <input
                            type="checkbox"
                            checked={selectedRosterParticipantIds.includes(p.id)}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedRosterParticipantIds((prev) => [...prev, p.id]);
                              } else {
                                setSelectedRosterParticipantIds((prev) =>
                                  prev.filter((id) => id !== p.id)
                                );
                              }
                            }}
                            className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                          />
                        </td>
                        <td className="py-2 px-3 text-center text-slate-500 font-mono">
                          {toBengaliNumber(idx + 1)}
                        </td>
                        <td className="py-2 px-3 text-center">
                          <span className="font-mono font-bold px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200">
                            #{toBengaliNumber(p.chestNo)}
                          </span>
                        </td>
                        <td className="py-2 px-3">
                          {p.team ? (
                            <div>
                              <div className="font-bold text-emerald-800 flex items-center gap-1">
                                <Users className="w-3.5 h-3.5" />
                                <span>{p.team.teamNameBn}</span>
                              </div>
                              <div className="text-[11px] text-slate-500">
                                দলনেতা: {p.studentNameBn || p.studentName}
                                {p.teamMemberNamesBn && p.teamMemberNamesBn.length > 0
                                  ? ` • সদস্য: ${p.teamMemberNamesBn.join(', ')}`
                                  : ''}
                              </div>
                            </div>
                          ) : (
                            <div>
                              <div className="font-semibold text-slate-800">
                                {p.studentNameBn || p.studentName}
                              </div>
                              {p.studentName && p.studentNameBn && p.studentName !== p.studentNameBn && (
                                <div className="text-[11px] text-slate-400">{p.studentName}</div>
                              )}
                            </div>
                          )}
                        </td>
                        <td className="py-2 px-3 text-slate-600">
                          {p.historicalClassNameBn}
                          {p.historicalSectionNameBn ? ` (${p.historicalSectionNameBn})` : ''} • রোল:{' '}
                          <span className="font-semibold text-slate-800">
                            {toBengaliNumber(p.historicalRoll)}
                          </span>
                        </td>
                        <td className="py-2 px-3">
                          <span className="text-[11px] px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-medium">
                            {p.groupNameBn || '-'}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-slate-700">
                          {p.team?.teamNameBn || '-'}
                        </td>
                        <td className="py-2 px-3 text-center">
                          <span
                            className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                              p.attendance === 'PRESENT' || p.attendance === 'REGISTERED'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-rose-50 text-rose-700 border border-rose-200'
                            }`}
                          >
                            {ATTENDANCE_LABELS[p.attendance]}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleDownloadStudentProfilePdf(p.studentId)}
                              className="px-2 py-1 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-medium flex items-center gap-1 transition-colors"
                              title="শিক্ষার্থীর সহ-পাঠক্রমিক প্রোফাইল PDF"
                            >
                              <FileText className="w-3 h-3 text-slate-500" />
                              <span>প্রোফাইল</span>
                            </button>
                            {p.rank && p.rank > 0 && (
                              <button
                                type="button"
                                onClick={() => handleDownloadSingleCertificatePdf(p)}
                                className="px-2 py-1 rounded-md bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-[11px] font-medium flex items-center gap-1 transition-colors"
                                title="সনদপত্র PDF"
                              >
                                <Award className="w-3 h-3" />
                                <span>সনদ</span>
                              </button>
                            )}
                            {p.resultStatus !== 'APPROVED' && p.resultStatus !== 'PUBLISHED' && (
                              <button
                                type="button"
                                onClick={() => handleRemoveParticipant(p.id)}
                                className="p-1 text-slate-400 hover:text-rose-600 rounded-md transition-colors"
                                title="নিবন্ধন বাতিল / প্রতিযোগী মুছুন"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 2. Registration View */}
      {subView === 'REGISTRATION' && (
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-3 p-2.5 sm:p-3 min-h-0 lg:overflow-hidden">
          {/* Left Panel: Student/Team Selection & Registration */}
          <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 flex flex-col min-h-0 shadow-2xs">
            <div className="p-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div>
                <h3 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <UserPlus className="w-4 h-4 text-emerald-600" />
                  <span>প্রতিযোগী / দল নিবন্ধন</span>
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  অনুমোদিত শ্রেণি:{' '}
                  {eligibleClasses.map((c) => c.nameBn || c.name).join(', ') || 'সকল শ্রেণি'}
                </p>
              </div>

              {/* Individual vs Team Toggle */}
              <div className="flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200">
                <button
                  type="button"
                  onClick={() => setRegMode('INDIVIDUAL')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all ${
                    regMode === 'INDIVIDUAL'
                      ? 'bg-white text-emerald-700 shadow-2xs'
                      : 'text-slate-600'
                  }`}
                >
                  একক
                </button>
                <button
                  type="button"
                  onClick={() => setRegMode('TEAM')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all ${
                    regMode === 'TEAM'
                      ? 'bg-white text-emerald-700 shadow-2xs'
                      : 'text-slate-600'
                  }`}
                >
                  দলীয়
                </button>
              </div>
            </div>

            {/* Team Details Inputs when in TEAM mode */}
            {regMode === 'TEAM' && (
              <div className="p-3 bg-emerald-50/50 border-b border-emerald-100 space-y-2 shrink-0">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-0.5">
                      দলের নাম (বাংলায়) *
                    </label>
                    <input
                      type="text"
                      value={teamNameBn}
                      onChange={(e) => setTeamNameBn(e.target.value)}
                      placeholder="যেমন: শাপলা হাউস ফুটবল দল"
                      className="w-full text-xs border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-0.5">
                      হাউস / শাখা (ঐচ্ছিক)
                    </label>
                    <input
                      type="text"
                      value={houseName}
                      onChange={(e) => setHouseName(e.target.value)}
                      placeholder="যেমন: পদ্মা হাউস"
                      className="w-full text-xs border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white"
                    />
                  </div>
                </div>
                {selectedStudentIds.length > 0 && (
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-0.5">
                      দলনেতা (Captain) নির্বাচন
                    </label>
                    <select
                      value={captainStudentId || selectedStudentIds[0]}
                      onChange={(e) => setCaptainStudentId(e.target.value)}
                      className="w-full text-xs border border-slate-300 rounded-lg px-2 py-1 bg-white"
                    >
                      {selectedStudentIds.map((stId) => {
                        const st = students.find((s) => s.id === stId);
                        return (
                          <option key={stId} value={stId}>
                            {st?.nameBn || st?.name} (রোল: {toBengaliNumber(st?.roll || '')})
                          </option>
                        );
                      })}
                    </select>
                  </div>
                )}
              </div>
            )}

            {/* Class, Section & Search Filters */}
            <div className="p-2.5 border-b border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-2 shrink-0 bg-slate-50/50">
              <select
                value={filterClassId}
                onChange={(e) => {
                  setFilterClassId(e.target.value);
                  setFilterSectionId('');
                }}
                className="text-xs border border-slate-300 rounded-lg px-2 py-1.5 bg-white"
              >
                <option value="">সকল অনুমোদিত শ্রেণি</option>
                {eligibleClasses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nameBn || c.name}
                  </option>
                ))}
              </select>

              <select
                value={filterSectionId}
                onChange={(e) => setFilterSectionId(e.target.value)}
                className="text-xs border border-slate-300 rounded-lg px-2 py-1.5 bg-white"
              >
                <option value="">সকল শাখা</option>
                {availableSections.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nameBn || s.name}
                  </option>
                ))}
              </select>

              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
                <input
                  type="text"
                  value={studentSearch}
                  onChange={(e) => setStudentSearch(e.target.value)}
                  placeholder="নাম বা রোল খুঁজুন..."
                  className="w-full text-xs border border-slate-300 rounded-lg pl-7 pr-2 py-1.5 bg-white"
                />
              </div>
            </div>

            {/* Student Selection List */}
            <div className="flex-1 overflow-y-auto divide-y divide-slate-100 min-h-0">
              {filteredStudents.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-400">
                  এই বিভাগের অনুমোদিত শ্রেণিতে কোনো শিক্ষার্থী পাওয়া যায়নি।
                </div>
              ) : (
                filteredStudents.map((st) => {
                  const alreadyInDivision = registeredStudentIdsInDivision.has(st.id);
                  const isChecked = selectedStudentIds.includes(st.id);

                  return (
                    <label
                      key={st.id}
                      className={`flex items-center justify-between px-3 py-2 text-xs transition-colors ${
                        alreadyInDivision
                          ? 'bg-slate-50 text-slate-400 cursor-not-allowed'
                          : isChecked
                          ? 'bg-emerald-50/70 cursor-pointer'
                          : 'hover:bg-slate-50 cursor-pointer'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <input
                          type="checkbox"
                          disabled={alreadyInDivision || isDivisionLocked}
                          checked={isChecked}
                          onChange={() => toggleStudentSelection(st.id)}
                          className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                        />
                        <div className="truncate">
                          <div className="font-semibold text-slate-800 truncate">
                            {st.nameBn || st.name}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            শ্রেণি: {getClassNameBn(st.classId)}
                            {st.sectionId ? ` (${getSectionNameBn(st.sectionId)})` : ''} • রোল:{' '}
                            {toBengaliNumber(st.roll)}
                          </div>
                        </div>
                      </div>

                      {alreadyInDivision && (
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 shrink-0">
                          নিবন্ধিত
                        </span>
                      )}
                    </label>
                  );
                })
              )}
            </div>

            {/* Registration Action Footer */}
            <div className="p-3 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-2 shrink-0">
              <div className="text-xs text-slate-600 font-medium">
                নির্বাচিত:{' '}
                <strong className="text-emerald-700">
                  {toBengaliNumber(selectedStudentIds.length)}
                </strong>{' '}
                জন
              </div>
              {regMode === 'INDIVIDUAL' ? (
                <button
                  type="button"
                  disabled={selectedStudentIds.length === 0 || isDivisionLocked}
                  onClick={handleBulkIndividualRegister}
                  className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white text-xs font-semibold flex items-center gap-1.5 shadow-2xs transition-colors"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>চেস্ট নম্বরসহ নিবন্ধন করুন</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={
                    selectedStudentIds.length < 2 || !teamNameBn.trim() || isDivisionLocked
                  }
                  onClick={handleTeamRegister}
                  className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white text-xs font-semibold flex items-center gap-1.5 shadow-2xs transition-colors"
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>দল নিবন্ধন ও চেস্ট নম্বর বরাদ্দ করুন</span>
                </button>
              )}
            </div>
          </div>

          {/* Right Panel: Registered Participants & Generated Chest Numbers */}
          <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 flex flex-col min-h-0 shadow-2xs">
            <div className="p-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div>
                <h3 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <Award className="w-4 h-4 text-emerald-600" />
                  <span>
                    নিবন্ধিত প্রতিযোগী ও বরাদ্দকৃত চেস্ট নম্বর ({toBengaliNumber(participants.length)})
                  </span>
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {selectedMasterItem?.nameBn || 'কার্যক্রম'} — {selectedGroup?.nameBn || 'বিভাগ'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleDownloadCallSheetPdf}
                  className="px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-semibold flex items-center gap-1"
                >
                  <FileDown className="w-3.5 h-3.5" />
                  <span>কল শিট PDF</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadJudgeSheetPdf}
                  className="px-2.5 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 text-xs font-semibold flex items-center gap-1"
                >
                  <FileDown className="w-3.5 h-3.5" />
                  <span>বিচারক ফরম PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSubView('SCORES')}
                  className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-1.5"
                >
                  <Calculator className="w-3.5 h-3.5" />
                  <span>নম্বর এন্ট্রি টেবিলে যান</span>
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto min-h-0">
              <table className="w-full text-left border-collapse">
                <thead className="bg-slate-50 sticky top-0 z-10 border-b border-slate-200 text-[11px] font-bold text-slate-600">
                  <tr>
                    <th className="py-2 px-3">চেস্ট নম্বর</th>
                    <th className="py-2 px-3">প্রতিযোগী / দলের নাম</th>
                    <th className="py-2 px-3">ঐতিহাসিক শ্রেণি ও রোল</th>
                    <th className="py-2 px-3">বিভাগ</th>
                    <th className="py-2 px-3">উপস্থিতি</th>
                    <th className="py-2 px-3 text-right">অ্যাকশন</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {participants.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-slate-400">
                        এই ইভেন্ট ও বিভাগে এখনো কোনো প্রতিযোগী নিবন্ধিত হয়নি। বাম পাশের তালিকা থেকে নিবন্ধন করুন।
                      </td>
                    </tr>
                  ) : (
                    participants.map((p) => (
                      <tr key={p.id} className="hover:bg-slate-50/80">
                        <td className="py-2 px-3">
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-slate-900 text-white font-mono text-xs font-bold">
                            #{toBengaliNumber(p.chestNo)}
                          </span>
                        </td>
                        <td className="py-2 px-3">
                          {p.team ? (
                            <div>
                              <div className="font-bold text-emerald-800 flex items-center gap-1">
                                <Users className="w-3.5 h-3.5" />
                                <span>{p.team.teamNameBn}</span>
                              </div>
                              <div className="text-[11px] text-slate-500">
                                দলনেতা: {p.studentNameBn} • সদস্য:{' '}
                                {p.teamMemberNamesBn?.join(', ')}
                              </div>
                            </div>
                          ) : (
                            <div className="font-semibold text-slate-800">{p.studentNameBn}</div>
                          )}
                        </td>
                        <td className="py-2 px-3 text-slate-600">
                          {p.historicalClassNameBn}
                          {p.historicalSectionNameBn ? ` (${p.historicalSectionNameBn})` : ''} • রোল:{' '}
                          <span className="font-semibold text-slate-800">
                            {toBengaliNumber(p.historicalRoll)}
                          </span>
                        </td>
                        <td className="py-2 px-3">
                          <span className="text-[11px] px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-medium">
                            {p.groupNameBn}
                          </span>
                        </td>
                        <td className="py-2 px-3">
                          <span
                            className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                              p.attendance === 'PRESENT' || p.attendance === 'REGISTERED'
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-rose-50 text-rose-700'
                            }`}
                          >
                            {ATTENDANCE_LABELS[p.attendance]}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleDownloadStudentProfilePdf(p.studentId)}
                              className="px-2 py-1 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-medium flex items-center gap-1"
                              title="শিক্ষার্থীর সহ-পাঠক্রমিক প্রোফাইল PDF"
                            >
                              <FileText className="w-3 h-3" />
                              <span>প্রোফাইল PDF</span>
                            </button>
                            {p.resultStatus !== 'APPROVED' && p.resultStatus !== 'PUBLISHED' && (
                              <button
                                type="button"
                                onClick={() => handleRemoveParticipant(p.id)}
                                className="p-1 text-slate-400 hover:text-rose-600 rounded-md transition-colors"
                                title="নিবন্ধন বাতিল করুন"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 3. Mode 2: Score & Result Workspace */}
      {subView === 'SCORES' && (
        <div className="flex-1 flex flex-col p-3 gap-2.5 min-h-0 overflow-hidden">
          {/* Scoring Rule & Workflow Control Bar */}
          <div className="bg-white rounded-xl border border-slate-200 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3 shrink-0 shadow-2xs">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-semibold text-slate-600">মূল্যায়ন ও র‍্যাংকিং পদ্ধতি:</span>
                <select
                  disabled={isDivisionLocked}
                  value={scoringMethod}
                  onChange={(e) => setScoringMethod(e.target.value as CcaScoringMethod)}
                  className="text-xs border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white font-semibold text-slate-800"
                >
                  {Object.entries(SCORING_METHOD_LABELS).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>

              <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  disabled={isDivisionLocked}
                  checked={allowTies}
                  onChange={(e) => setAllowTies(e.target.checked)}
                  className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                />
                <span>যৌথ স্থান (Tie Rank) অনুমোদিত</span>
              </label>
            </div>

            {/* Multi-stage Workflow & Direct PDF Export Buttons */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                disabled={participants.length === 0 || isDivisionLocked}
                onClick={handleSaveScoresAndProvisionalRank}
                className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-900 disabled:bg-slate-300 text-white text-xs font-semibold flex items-center gap-1 transition-colors"
              >
                <Calculator className="w-3.5 h-3.5" />
                <span>খসড়া ও স্থান গণনা</span>
              </button>

              <button
                type="button"
                disabled={participants.length === 0 || isDivisionLocked}
                onClick={handleVerifyResults}
                className="px-2.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 disabled:bg-slate-300 text-white text-xs font-semibold flex items-center gap-1 transition-colors"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>যাচাই (Verify)</span>
              </button>

              <button
                type="button"
                disabled={participants.length === 0 || isDivisionLocked}
                onClick={handleApproveAndPublish}
                className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white text-xs font-semibold flex items-center gap-1 transition-colors"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>চূড়ান্ত অনুমোদন ও প্রকাশ</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadJudgeSheetPdf}
                className="px-2.5 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 text-xs font-semibold flex items-center gap-1"
              >
                <FileDown className="w-3.5 h-3.5" />
                <span>বিচারক ফরম PDF</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadFinalResultRegisterPdf}
                className="px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-semibold flex items-center gap-1"
              >
                <FileDown className="w-3.5 h-3.5" />
                <span>ফলাফল ও পুরস্কার রেজিস্টার PDF</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadBulkCertificatesPdf}
                className="px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-xs font-semibold flex items-center gap-1"
              >
                <Award className="w-3.5 h-3.5" />
                <span>সকল সনদপত্র PDF</span>
              </button>
            </div>
          </div>

          {/* Tie Warning Banner */}
          {tiePositions.length > 0 && (
            <div className="bg-amber-50 border border-amber-200 rounded-lg px-3.5 py-2 flex items-center justify-between text-xs text-amber-900 shrink-0">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>
                  <strong>সমান নম্বর (Tie) শনাক্ত হয়েছে:</strong>{' '}
                  {tiePositions.map((rk) => `${toBengaliNumber(rk)}ম স্থান`).join(', ')}{' '}
                  {!allowTies &&
                    '— যাচাইয়ের পূর্বে নম্বর/টাই-ব্রেকার সমন্বয় করুন অথবা "যৌথ স্থান অনুমোদিত" চালু করুন।'}
                </span>
              </div>
            </div>
          )}

          {/* Focused Score & Result Table */}
          <div className="flex-1 bg-white rounded-xl border border-slate-200 flex flex-col min-h-0 overflow-hidden shadow-2xs">
            <div className="flex-1 overflow-y-auto min-h-0">
              <table className="w-full text-left border-collapse">
                <thead className="bg-slate-50 sticky top-0 z-10 border-b border-slate-200 text-[11px] font-bold text-slate-600">
                  <tr>
                    <th className="py-2.5 px-3">চেস্ট নম্বর</th>
                    <th className="py-2.5 px-3">প্রতিযোগী / দল</th>
                    <th className="py-2.5 px-3">শ্রেণি ও বিভাগ</th>
                    <th className="py-2.5 px-3">উপস্থিতি</th>
                    <th className="py-2.5 px-3">
                      {scoringMethod === 'TIME_ASC'
                        ? 'সময় (সেকেন্ড)'
                        : scoringMethod === 'DISTANCE_DESC'
                        ? 'দূরত্ব/উচ্চতা (মিটার)'
                        : scoringMethod === 'DIRECT_RANK'
                        ? 'সরাসরি স্থান (১, ২, ৩)'
                        : 'নম্বর / বিচারক প্যানেল'}
                    </th>
                    <th className="py-2.5 px-3">পারফরম্যান্স নোট</th>
                    <th className="py-2.5 px-3">গণনাকৃত স্থান</th>
                    <th className="py-2.5 px-3">পুরস্কার, অবস্থা ও সনদ PDF</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {participants.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-slate-400">
                        নম্বর এন্ট্রির জন্য প্রথমে এই বিভাগে প্রতিযোগী নিবন্ধন করুন।
                      </td>
                    </tr>
                  ) : (
                    participants.map((p) => {
                      const draft = scoreDrafts[p.id] || {
                        participantId: p.id,
                        attendance: p.attendance,
                        finalScore: p.finalScore ?? null,
                        performanceMetric: p.performanceMetric ?? '',
                        directRank: p.rank ?? p.provisionalRank ?? null,
                        remarks: p.remarks ?? '',
                      };
                      const effectiveRank = p.rank ?? p.provisionalRank;
                      const isLocked =
                        p.resultStatus === 'APPROVED' || p.resultStatus === 'PUBLISHED';

                      return (
                        <tr
                          key={p.id}
                          className={`hover:bg-slate-50/80 ${
                            p.isTie ? 'bg-amber-50/40' : ''
                          }`}
                        >
                          {/* Chest Number */}
                          <td className="py-2 px-3">
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-slate-900 text-white font-mono text-xs font-bold">
                              #{toBengaliNumber(p.chestNo)}
                            </span>
                          </td>

                          {/* Participant / Team */}
                          <td className="py-2 px-3">
                            {p.team ? (
                              <div>
                                <div className="font-bold text-emerald-800">
                                  {p.team.teamNameBn}
                                </div>
                                <div className="text-[11px] text-slate-500">
                                  সদস্য: {p.teamMemberNamesBn?.join(', ')}
                                </div>
                              </div>
                            ) : (
                              <div className="font-semibold text-slate-800">
                                {p.studentNameBn}
                              </div>
                            )}
                          </td>

                          {/* Class & Group */}
                          <td className="py-2 px-3">
                            <div className="text-slate-700 font-medium">
                              {p.historicalClassNameBn} (রোল: {toBengaliNumber(p.historicalRoll)})
                            </div>
                            <div className="text-[11px] text-slate-500">{p.groupNameBn}</div>
                          </td>

                          {/* Attendance */}
                          <td className="py-2 px-3">
                            <select
                              disabled={isLocked}
                              value={draft.attendance || 'PRESENT'}
                              onChange={(e) =>
                                updateDraftField(p.id, {
                                  attendance: e.target.value as CcaParticipantAttendance,
                                })
                              }
                              className="text-xs border border-slate-300 rounded-md px-2 py-1 bg-white font-medium"
                            >
                              {Object.entries(ATTENDANCE_LABELS).map(([k, lbl]) => (
                                <option key={k} value={k}>
                                  {lbl}
                                </option>
                              ))}
                            </select>
                          </td>

                          {/* Score / Direct Rank / Judge Panel */}
                          <td className="py-2 px-3">
                            <div className="flex items-center gap-1.5">
                              {scoringMethod === 'DIRECT_RANK' ? (
                                <input
                                  type="number"
                                  min={1}
                                  disabled={
                                    isLocked ||
                                    (draft.attendance !== 'PRESENT' &&
                                      draft.attendance !== 'REGISTERED')
                                  }
                                  value={draft.directRank ?? ''}
                                  onChange={(e) =>
                                    updateDraftField(p.id, {
                                      directRank:
                                        e.target.value === '' ? null : Number(e.target.value),
                                    })
                                  }
                                  placeholder="স্থান (১, ২, ৩)"
                                  className="w-24 text-xs border border-slate-300 rounded-md px-2 py-1 bg-white font-semibold"
                                />
                              ) : scoringMethod === 'PARTICIPATION_ONLY' ? (
                                <span className="text-[11px] text-slate-500 italic">
                                  অংশগ্রহণমূলক
                                </span>
                              ) : (
                                <>
                                  <input
                                    type="number"
                                    step="0.01"
                                    disabled={
                                      isLocked ||
                                      (draft.attendance !== 'PRESENT' &&
                                        draft.attendance !== 'REGISTERED')
                                    }
                                    value={draft.finalScore ?? ''}
                                    onChange={(e) =>
                                      updateDraftField(p.id, {
                                        finalScore:
                                          e.target.value === '' ? null : Number(e.target.value),
                                      })
                                    }
                                    placeholder="০.০০"
                                    className="w-24 text-xs border border-slate-300 rounded-md px-2 py-1 bg-white font-semibold"
                                  />
                                  {(scoringMethod === 'JUDGE_AVERAGE' ||
                                    scoringMethod === 'JUDGE_SUM') && (
                                    <button
                                      type="button"
                                      onClick={() => setActiveJudgeParticipant(p)}
                                      className="px-2 py-1 rounded-md bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[11px] font-semibold flex items-center gap-1 border border-indigo-200"
                                      title="বিচারকগণের নম্বর শিট"
                                    >
                                      <Gavel className="w-3 h-3" />
                                      <span>বিচারক ({toBengaliNumber(p.judgeScores.length)})</span>
                                    </button>
                                  )}
                                </>
                              )}
                            </div>
                          </td>

                          {/* Performance Metric / Remarks */}
                          <td className="py-2 px-3">
                            <input
                              type="text"
                              disabled={isLocked}
                              value={draft.performanceMetric ?? ''}
                              onChange={(e) =>
                                updateDraftField(p.id, { performanceMetric: e.target.value })
                              }
                              placeholder="যেমন: ১২.৪০ সেকেন্ড / মন্তব্য"
                              className="w-36 text-xs border border-slate-300 rounded-md px-2 py-1 bg-white"
                            />
                          </td>

                          {/* Calculated Rank */}
                          <td className="py-2 px-3">
                            {effectiveRank ? (
                              <div className="flex items-center gap-1.5">
                                <span
                                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold ${
                                    effectiveRank === 1
                                      ? 'bg-amber-100 text-amber-800 border border-amber-300'
                                      : effectiveRank === 2
                                      ? 'bg-slate-200 text-slate-800 border border-slate-300'
                                      : effectiveRank === 3
                                      ? 'bg-orange-100 text-orange-800 border border-orange-300'
                                      : 'bg-slate-100 text-slate-700'
                                  }`}
                                >
                                  <Trophy className="w-3 h-3" />
                                  <span>{toBengaliNumber(effectiveRank)}ম স্থান</span>
                                </span>
                                {p.isTie && (
                                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-200 text-amber-900">
                                    যৌথ
                                  </span>
                                )}
                              </div>
                            ) : (
                              <span className="text-slate-400 text-[11px]">—</span>
                            )}
                          </td>

                          {/* Prize Status, Result Workflow State & Certificate PDF */}
                          <td className="py-2 px-3">
                            <div className="flex items-center gap-1.5">
                              <select
                                value={p.prizeStatus || 'NONE'}
                                onChange={(e) =>
                                  handlePrizeStatusChange(
                                    p.id,
                                    e.target.value as CcaPrizeStatus
                                  )
                                }
                                className="text-[11px] border border-slate-300 rounded-md px-2 py-1 bg-white font-medium"
                              >
                                {Object.entries(PRIZE_STATUS_LABELS).map(([k, lbl]) => (
                                  <option key={k} value={k}>
                                    {lbl}
                                  </option>
                                ))}
                              </select>

                              <span
                                className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                                  p.resultStatus === 'PUBLISHED'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : p.resultStatus === 'VERIFIED'
                                    ? 'bg-blue-100 text-blue-800'
                                    : p.resultStatus === 'PROVISIONAL'
                                    ? 'bg-amber-100 text-amber-800'
                                    : 'bg-slate-100 text-slate-600'
                                }`}
                              >
                                {p.resultStatus === 'PUBLISHED'
                                  ? 'প্রকাশিত'
                                  : p.resultStatus === 'VERIFIED'
                                  ? 'যাচাইকৃত'
                                  : p.resultStatus === 'PROVISIONAL'
                                  ? 'খসড়া স্থান'
                                  : 'অপেক্ষমাণ'}
                              </span>

                              {(p.resultStatus === 'VERIFIED' ||
                                p.resultStatus === 'APPROVED' ||
                                p.resultStatus === 'PUBLISHED') &&
                                p.attendance === 'PRESENT' && (
                                  <button
                                    type="button"
                                    onClick={() => handleDownloadSingleCertificatePdf(p)}
                                    className="px-2 py-1 rounded-md bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-[11px] font-semibold flex items-center gap-1 shrink-0"
                                    title="একক সনদপত্র PDF ডাউনলোড"
                                  >
                                    <Award className="w-3 h-3" />
                                    <span>সনদ PDF</span>
                                  </button>
                                )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 4. Jersey Management View */}
      {subView === 'JERSEY_MANAGEMENT' && (
        <div className="flex-1 flex flex-col p-3 min-h-0 overflow-hidden gap-3">
          {/* Jersey Workspace Header & Sub-Tabs */}
          <div className="bg-white rounded-xl border border-slate-200 p-3.5 flex flex-wrap items-center justify-between gap-3 shrink-0 shadow-2xs">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold">
                  <Shirt className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-xs font-bold text-slate-800">
                    ক্রীড়া জার্সি প্রস্তুত ও বিতরণ ব্যবস্থাপনা
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    খেলা: <span className="font-semibold text-emerald-800">{selectedMasterItem?.nameBn || selectedItemId}</span>
                    {'  •  '}নিবন্ধিত খেলোয়াড়: {toBengaliNumber(participants.length)} জন
                  </p>
                </div>
              </div>

              {/* Sub-Tabs: Preparation vs Distribution */}
              <div className="flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200">
                <button
                  type="button"
                  onClick={() => setJerseySubTab('PREPARATION')}
                  className={`px-3 py-1 rounded-md text-xs font-semibold transition-all ${
                    jerseySubTab === 'PREPARATION'
                      ? 'bg-white text-emerald-700 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  ১. জার্সি প্রস্তুত তালিকা
                </button>
                <button
                  type="button"
                  onClick={() => setJerseySubTab('DISTRIBUTION')}
                  className={`px-3 py-1 rounded-md text-xs font-semibold transition-all ${
                    jerseySubTab === 'DISTRIBUTION'
                      ? 'bg-white text-emerald-700 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  ২. জার্সি বিতরণ রেজিস্টার
                </button>
              </div>
            </div>

            {/* Actions for Preparation */}
            {jerseySubTab === 'PREPARATION' ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleAutoAssignJerseyNumbers}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center gap-1.5 shadow-2xs transition-colors"
                  title="১ থেকে শুরু করে ক্রমিক জার্সি নম্বর ও নাম বরাদ্দ করুন"
                >
                  <Calculator className="w-3.5 h-3.5 text-emerald-600" />
                  <span>ক্রমিক নম্বর স্বয়ংক্রিয় বরাদ্দ</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleDownloadJerseyPrintingPdf(true)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center gap-1.5 shadow-2xs transition-colors"
                  title="প্রিভিউ দেখুন"
                >
                  <Eye className="w-3.5 h-3.5 text-slate-500" />
                  <span>প্রিভিউ</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleDownloadJerseyPrintingPdf(false)}
                  className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 shadow-2xs transition-all active:scale-95"
                >
                  <FileDown className="w-3.5 h-3.5" />
                  <span>প্রিন্টিং তালিকা PDF</span>
                </button>

                <button
                  type="button"
                  onClick={handleSaveJerseyAssignments}
                  className="px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-1.5 shadow-2xs transition-all active:scale-95"
                >
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span>সংরক্ষণ করুন</span>
                </button>
              </div>
            ) : (
              /* Actions for Distribution */
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleDownloadJerseyDistributionPdf(true)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center gap-1.5 shadow-2xs transition-colors"
                >
                  <Eye className="w-3.5 h-3.5 text-slate-500" />
                  <span>প্রিভিউ</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleDownloadJerseyDistributionPdf(false)}
                  className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 shadow-2xs transition-all active:scale-95"
                >
                  <FileDown className="w-3.5 h-3.5" />
                  <span>বিতরণ রেজিস্টার PDF</span>
                </button>
              </div>
            )}
          </div>

          {/* Sub-view Content */}
          {jerseySubTab === 'PREPARATION' ? (
            /* Preparation Table */
            <div className="flex-1 bg-white rounded-xl border border-slate-200 flex flex-col min-h-0 shadow-2xs overflow-hidden">
              <div className="p-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs text-slate-600">
                <span>
                  * প্রতিটি খেলোয়াড়ের জার্সি নম্বর, জার্সিতে মুদ্রিত সংক্ষিপ্ত নাম ও সাইজ নির্ধারণ করে সংরক্ষণ করুন।
                </span>
                <span className="font-semibold text-emerald-700">
                  মোট তালিকাভুক্ত: {toBengaliNumber(participants.length)} জন
                </span>
              </div>

              <div className="flex-1 overflow-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-slate-50 text-slate-700 font-bold border-b border-slate-200 sticky top-0 z-10">
                    <tr>
                      <th className="py-2.5 px-3 w-16 text-center">চেস্ট নং</th>
                      <th className="py-2.5 px-3">শিক্ষার্থীর নাম</th>
                      <th className="py-2.5 px-3">শ্রেণি ও রোল</th>
                      <th className="py-2.5 px-3 w-24">জার্সি নম্বর</th>
                      <th className="py-2.5 px-3 w-36">মুদ্রিত নাম (পিঠে)</th>
                      <th className="py-2.5 px-3 w-28">সাইজ</th>
                      <th className="py-2.5 px-3 w-20">পরিমাণ</th>
                      <th className="py-2.5 px-3 w-28">স্লিভ</th>
                      <th className="py-2.5 px-3 w-32">অবস্থা</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {participants.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="py-12 text-center text-slate-400">
                          এই খেলা/ইভেন্টে কোনো প্রতিযোগী নিবন্ধিত নেই। প্রথমে প্রতিযোগী নিবন্ধন করুন।
                        </td>
                      </tr>
                    ) : (
                      participants.map((p) => {
                        const existing = jerseyAssignments.find((a) => a.participantId === p.id);
                        const draft = jerseyDrafts[p.id] || {
                          jerseyNo: existing?.jerseyNo || '',
                          jerseyShortName: existing?.jerseyShortName || '',
                          jerseySize: existing?.jerseySize || 'M',
                          quantity: existing?.quantity || 1,
                          sleeveType: existing?.sleeveType || 'HALF',
                          preparationStatus: existing?.preparationStatus || 'PREPARING',
                        };

                        const updateDraft = (field: string, val: any) => {
                          setJerseyDrafts((prev) => ({
                            ...prev,
                            [p.id]: {
                              ...(prev[p.id] || draft),
                              [field]: val,
                            },
                          }));
                        };

                        return (
                          <tr key={p.id} className="hover:bg-slate-50/80 transition-colors">
                            <td className="py-2 px-3 text-center">
                              <span className="font-mono font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">
                                #{toBengaliNumber(p.chestNo)}
                              </span>
                            </td>
                            <td className="py-2 px-3">
                              <div className="font-semibold text-slate-800">
                                {p.studentNameBn || p.studentName}
                              </div>
                              {p.team && (
                                <div className="text-[11px] text-emerald-700 font-medium">
                                  {p.team.teamNameBn}
                                </div>
                              )}
                            </td>
                            <td className="py-2 px-3 text-slate-600">
                              {p.historicalClassNameBn} • রোল:{' '}
                              <span className="font-semibold text-slate-800">
                                {toBengaliNumber(p.historicalRoll)}
                              </span>
                            </td>
                            <td className="py-2 px-3">
                              <input
                                type="text"
                                value={draft.jerseyNo}
                                onChange={(e) => updateDraft('jerseyNo', e.target.value)}
                                placeholder="যেমন: 10"
                                className="w-full text-xs font-mono font-bold text-center border border-slate-300 rounded-lg px-2 py-1 bg-white focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600"
                              />
                            </td>
                            <td className="py-2 px-3">
                              <input
                                type="text"
                                value={draft.jerseyShortName}
                                onChange={(e) =>
                                  updateDraft('jerseyShortName', e.target.value.toUpperCase())
                                }
                                placeholder="যেমন: RAHIM"
                                className="w-full text-xs font-mono font-semibold uppercase border border-slate-300 rounded-lg px-2 py-1 bg-white focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600"
                              />
                            </td>
                            <td className="py-2 px-3">
                              <select
                                value={draft.jerseySize}
                                onChange={(e) => updateDraft('jerseySize', e.target.value)}
                                className="w-full text-xs border border-slate-300 rounded-lg px-2 py-1 bg-white font-medium focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600"
                              >
                                {['XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL', 'Custom'].map((sz) => (
                                  <option key={sz} value={sz}>
                                    {sz}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="py-2 px-3">
                              <input
                                type="number"
                                min={1}
                                max={10}
                                value={draft.quantity}
                                onChange={(e) =>
                                  updateDraft('quantity', Math.max(1, parseInt(e.target.value, 10) || 1))
                                }
                                className="w-full text-xs font-mono text-center border border-slate-300 rounded-lg px-2 py-1 bg-white"
                              />
                            </td>
                            <td className="py-2 px-3">
                              <select
                                value={draft.sleeveType}
                                onChange={(e) => updateDraft('sleeveType', e.target.value as any)}
                                className="w-full text-xs border border-slate-300 rounded-lg px-2 py-1 bg-white"
                              >
                                <option value="HALF">হাফ স্লিভ</option>
                                <option value="FULL">ফুল স্লিভ</option>
                              </select>
                            </td>
                            <td className="py-2 px-3">
                              <select
                                value={draft.preparationStatus}
                                onChange={(e) =>
                                  updateDraft('preparationStatus', e.target.value as any)
                                }
                                className="w-full text-xs border border-slate-300 rounded-lg px-2 py-1 bg-white font-medium"
                              >
                                <option value="PREPARING">প্রস্তুত হচ্ছে</option>
                                <option value="READY">প্রস্তুত</option>
                                <option value="DISTRIBUTED">বিতরিত</option>
                              </select>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            /* Distribution Register */
            <div className="flex-1 bg-white rounded-xl border border-slate-200 flex flex-col min-h-0 shadow-2xs overflow-hidden">
              {/* Distribution Batch Bar & Metrics */}
              <div className="p-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-1.5 text-xs text-slate-600">
                    <span className="font-semibold text-slate-800">বিতরণ তারিখ:</span>
                    <input
                      type="date"
                      value={distDate}
                      onChange={(e) => setDistDate(e.target.value)}
                      className="text-xs border border-slate-300 rounded-lg px-2 py-1 bg-white"
                    />
                  </div>

                  <div className="flex items-center gap-1.5 text-xs text-slate-600">
                    <span className="font-semibold text-slate-800">গ্রহীতার নাম:</span>
                    <input
                      type="text"
                      value={distRecipient}
                      onChange={(e) => setDistRecipient(e.target.value)}
                      placeholder="খেলোয়াড় বা অভিভাবক"
                      className="text-xs border border-slate-300 rounded-lg px-2.5 py-1 bg-white min-w-[150px]"
                    />
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleBatchUpdateDistribution('DISTRIBUTED')}
                      disabled={selectedJerseyIds.length === 0}
                      className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-2xs"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>বিতরণ সম্পন্ন চিহ্নিত করুন ({toBengaliNumber(selectedJerseyIds.length)})</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleBatchUpdateDistribution('PENDING')}
                      disabled={selectedJerseyIds.length === 0}
                      className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 disabled:bg-slate-100 text-slate-700 text-xs font-medium"
                    >
                      পেন্ডিং করুন
                    </button>

                    <button
                      type="button"
                      onClick={handleBulkDeleteJerseys}
                      disabled={selectedJerseyIds.length === 0}
                      className="px-2.5 py-1 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 disabled:bg-slate-100 disabled:text-slate-400 text-rose-700 text-xs font-medium flex items-center gap-1 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                      <span>মুছুন ({toBengaliNumber(selectedJerseyIds.length)})</span>
                    </button>
                  </div>
                </div>

                {/* Metrics */}
                <div className="flex items-center gap-3 text-xs">
                  <div className="px-2.5 py-1 rounded-md bg-slate-100 font-medium text-slate-700">
                    মোট: <span className="font-bold">{toBengaliNumber(jerseyAssignments.length)}টি</span>
                  </div>
                  <div className="px-2.5 py-1 rounded-md bg-emerald-50 text-emerald-800 font-medium border border-emerald-200">
                    বিতরণ সম্পন্ন:{' '}
                    <span className="font-bold">
                      {toBengaliNumber(
                        jerseyAssignments.filter((a) => a.distributionStatus === 'DISTRIBUTED').length
                      )}টি
                    </span>
                  </div>
                  <div className="px-2.5 py-1 rounded-md bg-amber-50 text-amber-800 font-medium border border-amber-200">
                    বাকি:{' '}
                    <span className="font-bold">
                      {toBengaliNumber(
                        jerseyAssignments.filter((a) => a.distributionStatus !== 'DISTRIBUTED').length
                      )}টি
                    </span>
                  </div>
                </div>
              </div>

              {/* Distribution Table */}
              <div className="flex-1 overflow-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-slate-50 text-slate-700 font-bold border-b border-slate-200 sticky top-0 z-10">
                    <tr>
                      <th className="py-2.5 px-3 w-10 text-center">
                        <input
                          type="checkbox"
                          checked={
                            jerseyAssignments.length > 0 &&
                            selectedJerseyIds.length === jerseyAssignments.length
                          }
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedJerseyIds(jerseyAssignments.map((a) => a.id));
                            } else {
                              setSelectedJerseyIds([]);
                            }
                          }}
                          className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                        />
                      </th>
                      <th className="py-2.5 px-3 w-14 text-center">ক্রমিক</th>
                      <th className="py-2.5 px-3 w-20 text-center">জার্সি নং</th>
                      <th className="py-2.5 px-3">খেলোয়াড়ের নাম</th>
                      <th className="py-2.5 px-3">শ্রেণি ও রোল</th>
                      <th className="py-2.5 px-3 w-20 text-center">সাইজ</th>
                      <th className="py-2.5 px-3 w-28 text-center">বিতরণের তারিখ</th>
                      <th className="py-2.5 px-3">গ্রহণকারী</th>
                      <th className="py-2.5 px-3 w-28 text-center">অবস্থা</th>
                      <th className="py-2.5 px-3 w-16 text-right">মুছুন</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {jerseyAssignments.length === 0 ? (
                      <tr>
                        <td colSpan={10} className="py-12 text-center text-slate-400">
                          কোনো জার্সি তৈরি করা হয়নি। প্রথমে &quot;জার্সি প্রস্তুত তালিকা&quot; থেকে জার্সি নম্বর ও তথ্য সংরক্ষণ করুন।
                        </td>
                      </tr>
                    ) : (
                      jerseyAssignments.map((a, idx) => {
                        const isSelected = selectedJerseyIds.includes(a.id);
                        return (
                          <tr
                            key={a.id}
                            className={`hover:bg-slate-50 transition-colors ${
                              isSelected ? 'bg-emerald-50/40' : ''
                            }`}
                          >
                            <td className="py-2 px-3 text-center">
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setSelectedJerseyIds((prev) => [...prev, a.id]);
                                  } else {
                                    setSelectedJerseyIds((prev) => prev.filter((id) => id !== a.id));
                                  }
                                }}
                                className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                              />
                            </td>
                            <td className="py-2 px-3 text-center text-slate-500 font-mono">
                              {toBengaliNumber(idx + 1)}
                            </td>
                            <td className="py-2 px-3 text-center">
                              <span className="font-mono font-bold px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200">
                                {toBengaliNumber(a.jerseyNo)}
                              </span>
                            </td>
                            <td className="py-2 px-3">
                              <div className="font-semibold text-slate-800">
                                {a.studentNameBn || a.studentName}
                              </div>
                              {a.jerseyShortName && (
                                <div className="text-[11px] font-mono text-slate-400">
                                  পিঠে নাম: {a.jerseyShortName}
                                </div>
                              )}
                            </td>
                            <td className="py-2 px-3 text-slate-600">
                              {a.historicalClassNameBn} • রোল:{' '}
                              <span className="font-semibold text-slate-800">
                                {toBengaliNumber(a.historicalRoll)}
                              </span>
                            </td>
                            <td className="py-2 px-3 text-center font-semibold text-slate-700">
                              {a.jerseySize || 'M'}
                            </td>
                            <td className="py-2 px-3 text-center text-slate-600">
                              {a.distributedAt ? toBengaliNumber(a.distributedAt) : '-'}
                            </td>
                            <td className="py-2 px-3 text-slate-700">
                              {a.receivedBy || a.studentNameBn || a.studentName}
                            </td>
                            <td className="py-2 px-3 text-center">
                              <span
                                className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                                  a.distributionStatus === 'DISTRIBUTED'
                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                    : 'bg-amber-50 text-amber-700 border border-amber-200'
                                }`}
                              >
                                {a.distributionStatus === 'DISTRIBUTED'
                                  ? 'বিতরণ সম্পন্ন'
                                  : 'পেন্ডিং'}
                              </span>
                            </td>
                            <td className="py-2 px-3 text-right">
                              <button
                                type="button"
                                onClick={() => handleDeleteJersey(a.id)}
                                className="p-1 text-slate-400 hover:text-rose-600 rounded-md transition-colors"
                                title="জার্সি বরাদ্দ মুছুন"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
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
      )}

      {/* Multi-Judge Individual Evaluation Modal */}
      {activeJudgeParticipant && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 max-w-lg w-full shadow-xl overflow-hidden">
            <div className="px-4 py-3 bg-slate-900 text-white flex items-center justify-between">
              <div>
                <h4 className="text-sm font-bold flex items-center gap-1.5">
                  <Gavel className="w-4 h-4 text-emerald-400" />
                  <span>
                    বিচারক প্যানেল নম্বর শিট — চেস্ট #{toBengaliNumber(activeJudgeParticipant.chestNo)}
                  </span>
                </h4>
                <p className="text-xs text-slate-300 mt-0.5">
                  প্রতিযোগী:{' '}
                  {activeJudgeParticipant.team?.teamNameBn ||
                    activeJudgeParticipant.studentNameBn}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveJudgeParticipant(null)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-3">
              {/* Existing Judge Scores */}
              <div>
                <div className="text-xs font-bold text-slate-700 mb-1.5">
                  প্রদানকৃত বিচারকদের নম্বর ({toBengaliNumber(activeJudgeParticipant.judgeScores.length)}):
                </div>
                {activeJudgeParticipant.judgeScores.length === 0 ? (
                  <div className="text-xs text-slate-400 bg-slate-50 rounded-lg p-3 text-center">
                    এখনো কোনো বিচারকের নম্বর যুক্ত করা হয়নি।
                  </div>
                ) : (
                  <div className="space-y-1.5 max-h-40 overflow-y-auto">
                    {activeJudgeParticipant.judgeScores.map((js) => {
                      const judgeObj = staff.find((s) => s.id === js.judgeStaffId);
                      return (
                        <div
                          key={js.id}
                          className="flex items-center justify-between px-3 py-1.5 bg-slate-50 rounded-lg border border-slate-200 text-xs"
                        >
                          <div>
                            <span className="font-semibold text-slate-800">
                              {judgeObj?.nameBn || judgeObj?.name || js.judgeStaffId}
                            </span>
                            {js.remarks && (
                              <span className="text-slate-500 ml-2">({js.remarks})</span>
                            )}
                          </div>
                          <span className="font-bold text-emerald-700">
                            {toBengaliNumber(js.totalScore)} নম্বর
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Add / Update Judge Score Form */}
              <div className="border-t border-slate-200 pt-3 space-y-2.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    বিচারক (শিক্ষক) নির্বাচন করুন *
                  </label>
                  <select
                    value={selectedJudgeStaffId}
                    onChange={(e) => setSelectedJudgeStaffId(e.target.value)}
                    className="w-full text-xs border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white"
                  >
                    <option value="">— শিক্ষক নির্বাচন করুন —</option>
                    {staff.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.nameBn || st.name} ({st.designationBn || st.designation})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      প্রদত্ত মোট নম্বর *
                    </label>
                    <input
                      type="number"
                      step="0.25"
                      value={judgeTotalScore}
                      onChange={(e) => setJudgeTotalScore(e.target.value)}
                      placeholder="যেমন: ৮৫.৫"
                      className="w-full text-xs border border-slate-300 rounded-lg px-2.5 py-1.5"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      মন্তব্য (ঐচ্ছিক)
                    </label>
                    <input
                      type="text"
                      value={judgeRemarks}
                      onChange={(e) => setJudgeRemarks(e.target.value)}
                      placeholder="উচ্চারণ ও উপস্থাপনা চমৎকার"
                      className="w-full text-xs border border-slate-300 rounded-lg px-2.5 py-1.5"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setActiveJudgeParticipant(null)}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-600"
                  >
                    বন্ধ করুন
                  </button>
                  <button
                    type="button"
                    onClick={handleSubmitJudgeScore}
                    className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>বিচারকের নম্বর সংরক্ষণ করুন</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* High-Definition In-App PDF Preview Modal */}
      <CcaPdfPreviewModal
        isOpen={pdfModalState.isOpen}
        onClose={() => setPdfModalState((p) => ({ ...p, isOpen: false }))}
        title={pdfModalState.title}
        filename={pdfModalState.filename}
        pdfBytes={pdfModalState.pdfBytes}
      />
    </div>
  );
};

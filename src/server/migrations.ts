import { query } from './db';

export async function runMigrations() {
  console.log('Running PostgreSQL Migrations...');

  await query(`
    CREATE TABLE IF NOT EXISTS schema_versions (
      version INTEGER PRIMARY KEY,
      applied_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
    );
  `);

  const { rows } = await query('SELECT MAX(version) as version FROM schema_versions');
  const currentVersion = rows[0].version || 0;

  if (currentVersion < 1) {
    console.log('Applying Version 1: Initial Core Schema');
    // We enforce institution isolation at the schema level.
    await query(`
      BEGIN;
      
      CREATE TABLE IF NOT EXISTS institutions (
        id UUID PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        eiin VARCHAR(50),
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        is_active BOOLEAN DEFAULT true
      );

      CREATE TABLE IF NOT EXISTS auth_devices (
        id UUID PRIMARY KEY,
        institution_id UUID NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
        device_key_hash VARCHAR(255) NOT NULL,
        is_revoked BOOLEAN DEFAULT false,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(institution_id, device_key_hash)
      );

      CREATE TABLE IF NOT EXISTS academic_classes (
        id UUID PRIMARY KEY,
        institution_id UUID NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
        name VARCHAR(100) NOT NULL,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(id, institution_id)
      );

      CREATE TABLE IF NOT EXISTS students (
        id UUID PRIMARY KEY,
        institution_id UUID NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
        class_id UUID REFERENCES academic_classes(id),
        student_id VARCHAR(100) NOT NULL,
        name VARCHAR(255) NOT NULL,
        name_bn VARCHAR(255),
        raw_json JSONB NOT NULL,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        
        -- Enforce institution consistency: child cannot reference a parent from another institution
        UNIQUE(id, institution_id),
        FOREIGN KEY (class_id, institution_id) REFERENCES academic_classes(id, institution_id)
      );
      
      -- Add similar institution_id cascading and foreign keys for staff, documents, enrollments, etc.
      CREATE TABLE IF NOT EXISTS documents (
        id UUID PRIMARY KEY,
        institution_id UUID NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
        storage_key VARCHAR(255) NOT NULL,
        owner_type VARCHAR(50),
        owner_id UUID,
        is_published BOOLEAN DEFAULT false,
        raw_json JSONB NOT NULL,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS issued_testimonials (
        id UUID PRIMARY KEY,
        institution_id UUID NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
        student_id UUID NOT NULL,
        serial_no VARCHAR(100) NOT NULL,
        is_revoked BOOLEAN DEFAULT false,
        raw_json JSONB NOT NULL,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (student_id, institution_id) REFERENCES students(id, institution_id)
      );

      -- Add scoped indexes for performance
      CREATE INDEX idx_students_inst_class ON students(institution_id, class_id);
      CREATE INDEX idx_docs_owner ON documents(institution_id, owner_type, owner_id);
      CREATE INDEX idx_testimonials_serial ON issued_testimonials(institution_id, serial_no);

      INSERT INTO schema_versions (version) VALUES (1);
      COMMIT;
    `);
  }

  if (currentVersion < 2) {
    console.log('Applying Version 2: Co-Curricular Activities Management (CCAM) Schema');
    await query(`
      BEGIN;

      CREATE TABLE IF NOT EXISTS cca_items_master (
        id VARCHAR(100) PRIMARY KEY,
        institution_id UUID REFERENCES institutions(id) ON DELETE CASCADE,
        code VARCHAR(50),
        category VARCHAR(50) NOT NULL,
        parent_item_id VARCHAR(100) REFERENCES cca_items_master(id) ON DELETE SET NULL,
        name_bn VARCHAR(255) NOT NULL,
        name_en VARCHAR(255) NOT NULL,
        is_team_event BOOLEAN NOT NULL DEFAULT false,
        is_competitive BOOLEAN NOT NULL DEFAULT true,
        default_scoring_method VARCHAR(50),
        source_type VARCHAR(50) NOT NULL DEFAULT 'OFFICIAL',
        official_reference VARCHAR(100),
        official_serial_no INTEGER,
        seed_version INTEGER DEFAULT 1,
        is_customized BOOLEAN DEFAULT false,
        status VARCHAR(30) NOT NULL DEFAULT 'active',
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS cca_clubs (
        id VARCHAR(100) PRIMARY KEY,
        institution_id UUID REFERENCES institutions(id) ON DELETE CASCADE,
        code VARCHAR(50),
        name_bn VARCHAR(255) NOT NULL,
        name_en VARCHAR(255),
        club_type VARCHAR(50) DEFAULT 'CLUB',
        moderator_teacher_id VARCHAR(100) NOT NULL,
        assistant_teacher_id VARCHAR(100),
        established_date VARCHAR(30),
        status VARCHAR(30) NOT NULL DEFAULT 'active',
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS cca_club_members (
        id VARCHAR(100) PRIMARY KEY,
        institution_id UUID REFERENCES institutions(id) ON DELETE CASCADE,
        club_id VARCHAR(100) NOT NULL REFERENCES cca_clubs(id) ON DELETE RESTRICT,
        session_id VARCHAR(100) NOT NULL,
        student_id UUID NOT NULL REFERENCES students(id) ON DELETE RESTRICT,
        enrollment_id VARCHAR(100),
        designation VARCHAR(100) NOT NULL,
        member_reg_no VARCHAR(100) NOT NULL,
        join_date VARCHAR(30) NOT NULL,
        status VARCHAR(30) NOT NULL DEFAULT 'active',
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(club_id, session_id, student_id)
      );

      CREATE TABLE IF NOT EXISTS cca_events_calendar (
        id VARCHAR(100) PRIMARY KEY,
        institution_id UUID REFERENCES institutions(id) ON DELETE CASCADE,
        session_id VARCHAR(100) NOT NULL,
        title_bn VARCHAR(255) NOT NULL,
        title_en VARCHAR(255),
        event_type VARCHAR(50) NOT NULL,
        start_date VARCHAR(30) NOT NULL,
        end_date VARCHAR(30) NOT NULL,
        venue VARCHAR(255),
        convener_teacher_id VARCHAR(100) NOT NULL,
        co_convener_teacher_id VARCHAR(100),
        chest_no_prefix VARCHAR(30),
        next_chest_sequence INTEGER DEFAULT 1,
        lifecycle_state VARCHAR(50) NOT NULL DEFAULT 'PLANNED',
        status VARCHAR(30) NOT NULL DEFAULT 'active',
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS cca_competition_groups (
        id VARCHAR(100) PRIMARY KEY,
        institution_id UUID REFERENCES institutions(id) ON DELETE CASCADE,
        session_id VARCHAR(100) NOT NULL,
        event_id VARCHAR(100) REFERENCES cca_events_calendar(id) ON DELETE CASCADE,
        code VARCHAR(50) NOT NULL,
        name_bn VARCHAR(255) NOT NULL,
        name_en VARCHAR(255),
        allowed_class_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
        status VARCHAR(30) NOT NULL DEFAULT 'active',
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS cca_event_items (
        id VARCHAR(100) PRIMARY KEY,
        institution_id UUID REFERENCES institutions(id) ON DELETE CASCADE,
        event_id VARCHAR(100) NOT NULL REFERENCES cca_events_calendar(id) ON DELETE CASCADE,
        item_id VARCHAR(100) NOT NULL REFERENCES cca_items_master(id) ON DELETE RESTRICT,
        competition_group_id VARCHAR(100) NOT NULL REFERENCES cca_competition_groups(id) ON DELETE RESTRICT,
        is_team_event BOOLEAN NOT NULL DEFAULT false,
        is_competitive BOOLEAN NOT NULL DEFAULT true,
        scoring_method VARCHAR(50) NOT NULL,
        allow_ties BOOLEAN NOT NULL DEFAULT false,
        judge_teacher_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
        result_status VARCHAR(50) NOT NULL DEFAULT 'PENDING',
        status VARCHAR(30) NOT NULL DEFAULT 'active',
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(event_id, item_id, competition_group_id)
      );

      CREATE TABLE IF NOT EXISTS cca_event_participants (
        id VARCHAR(100) PRIMARY KEY,
        institution_id UUID REFERENCES institutions(id) ON DELETE CASCADE,
        event_id VARCHAR(100) NOT NULL REFERENCES cca_events_calendar(id) ON DELETE RESTRICT,
        event_item_id VARCHAR(100) REFERENCES cca_event_items(id) ON DELETE SET NULL,
        item_id VARCHAR(100) NOT NULL REFERENCES cca_items_master(id) ON DELETE RESTRICT,
        competition_group_id VARCHAR(100) NOT NULL REFERENCES cca_competition_groups(id) ON DELETE RESTRICT,
        participation_type VARCHAR(30) NOT NULL DEFAULT 'INDIVIDUAL',
        student_id UUID NOT NULL REFERENCES students(id) ON DELETE RESTRICT,
        team_id VARCHAR(100),
        enrollment_id VARCHAR(100),
        enrolled_class_id VARCHAR(100) NOT NULL,
        enrolled_section_id VARCHAR(100),
        enrolled_group_id VARCHAR(100),
        enrolled_roll VARCHAR(50),
        chest_no VARCHAR(50) NOT NULL,
        attendance VARCHAR(30) NOT NULL DEFAULT 'REGISTERED',
        final_score NUMERIC(10, 2),
        provisional_rank INTEGER,
        rank INTEGER,
        result_status VARCHAR(50) NOT NULL DEFAULT 'PENDING',
        prize_status VARCHAR(50) DEFAULT 'NONE',
        remarks TEXT,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(event_id, chest_no),
        UNIQUE(event_id, item_id, competition_group_id, student_id)
      );

      CREATE TABLE IF NOT EXISTS cca_judge_scores (
        id VARCHAR(100) PRIMARY KEY,
        institution_id UUID REFERENCES institutions(id) ON DELETE CASCADE,
        event_id VARCHAR(100) NOT NULL REFERENCES cca_events_calendar(id) ON DELETE CASCADE,
        event_item_id VARCHAR(100) REFERENCES cca_event_items(id) ON DELETE CASCADE,
        participant_id VARCHAR(100) NOT NULL REFERENCES cca_event_participants(id) ON DELETE CASCADE,
        judge_staff_id VARCHAR(100) NOT NULL,
        criteria_scores JSONB DEFAULT '[]'::jsonb,
        total_score NUMERIC(10, 2) NOT NULL,
        remarks TEXT,
        submitted_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(participant_id, judge_staff_id)
      );

      CREATE TABLE IF NOT EXISTS cca_daily_assembly_logs (
        id VARCHAR(100) PRIMARY KEY,
        institution_id UUID REFERENCES institutions(id) ON DELETE CASCADE,
        session_id VARCHAR(100) NOT NULL,
        date VARCHAR(20) NOT NULL,
        conductor_teacher_id VARCHAR(100) NOT NULL,
        scripture_reader_student_id UUID NOT NULL REFERENCES students(id) ON DELETE RESTRICT,
        oath_reader_student_id UUID NOT NULL REFERENCES students(id) ON DELETE RESTRICT,
        national_anthem_lead_student_id UUID REFERENCES students(id) ON DELETE SET NULL,
        pt_instructor_teacher_id VARCHAR(100) NOT NULL,
        total_present_students INTEGER NOT NULL DEFAULT 0,
        special_announcement TEXT,
        headmaster_verified BOOLEAN NOT NULL DEFAULT false,
        verified_by_staff_id VARCHAR(100),
        verified_at TIMESTAMP WITH TIME ZONE,
        status VARCHAR(30) NOT NULL DEFAULT 'submitted',
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(institution_id, session_id, date)
      );

      INSERT INTO schema_versions (version) VALUES (2);
      COMMIT;
    `);
  }

  if (currentVersion < 3) {
    console.log('Applying Version 3: PMEAT HSP Stipend Applications & Evidences Schema');
    await query(`
      BEGIN;

      CREATE TABLE IF NOT EXISTS hsp_stipend_applications (
        id VARCHAR(160) PRIMARY KEY,
        institution_id UUID NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
        student_id UUID NOT NULL,
        program_code VARCHAR(40) NOT NULL DEFAULT 'HSP_PMEAT',
        admission_session VARCHAR(40) NOT NULL,
        current_session_id VARCHAR(100),
        template_version VARCHAR(40) NOT NULL,
        workflow_status VARCHAR(30) NOT NULL DEFAULT 'draft',
        committee_decision VARCHAR(30) NOT NULL DEFAULT 'pending',
        hsp_mis_sync_status VARCHAR(40) NOT NULL DEFAULT 'not_submitted',
        revision INTEGER NOT NULL DEFAULT 1,
        device_id VARCHAR(120),
        raw_json JSONB NOT NULL,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(institution_id, student_id, admission_session),
        FOREIGN KEY (student_id, institution_id) REFERENCES students(id, institution_id) ON DELETE RESTRICT
      );

      CREATE TABLE IF NOT EXISTS hsp_stipend_evidences (
        id VARCHAR(160) PRIMARY KEY,
        application_id VARCHAR(160) NOT NULL REFERENCES hsp_stipend_applications(id) ON DELETE CASCADE,
        institution_id UUID NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
        student_id UUID NOT NULL,
        evidence_type VARCHAR(60) NOT NULL,
        document_id VARCHAR(160) NOT NULL,
        sha256 VARCHAR(128),
        raw_json JSONB NOT NULL,
        uploaded_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );

      CREATE INDEX IF NOT EXISTS idx_pg_hsp_apps_inst_student ON hsp_stipend_applications(institution_id, student_id);
      CREATE INDEX IF NOT EXISTS idx_pg_hsp_evidences_app ON hsp_stipend_evidences(application_id, evidence_type);

      INSERT INTO schema_versions (version) VALUES (3);
      COMMIT;
    `);
  }
  console.log('PostgreSQL migrations complete.');
}

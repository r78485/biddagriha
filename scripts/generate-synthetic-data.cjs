const Database = require('better-sqlite3');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const argv = process.argv.slice(2);
const count = parseInt(argv[0]) || 1000;
const dbName = argv[1] || `synthetic_${count}.sqlite`;
const dbPath = path.join(__dirname, '..', dbName);

if (fs.existsSync(dbPath)) fs.unlinkSync(dbPath);

const db = new Database(dbPath);

// Create basic schema
db.exec(`
  CREATE TABLE IF NOT EXISTS students (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    nameBn TEXT,
    classId TEXT,
    className TEXT,
    sectionId TEXT,
    sectionName TEXT,
    groupId TEXT,
    groupName TEXT,
    roll TEXT,
    session TEXT,
    gender TEXT,
    mobile TEXT,
    religion TEXT,
    bloodGroup TEXT,
    studentStatus TEXT,
    rawJson TEXT
  );
  
  CREATE TABLE IF NOT EXISTS studentAttendance (
    id TEXT PRIMARY KEY,
    date TEXT,
    studentId TEXT,
    classId TEXT,
    sectionId TEXT,
    status TEXT,
    rawJson TEXT
  );

  CREATE TABLE IF NOT EXISTS examResults (
    id TEXT PRIMARY KEY,
    studentId TEXT,
    examName TEXT,
    passingYear TEXT,
    session TEXT,
    group TEXT,
    boardRollNo TEXT,
    rawJson TEXT
  );
  
  CREATE TABLE IF NOT EXISTS invoices (
    id TEXT PRIMARY KEY,
    studentId TEXT,
    status TEXT,
    rawJson TEXT
  );
`);

console.log(`Generating ${count} students...`);

const insertStudent = db.prepare('INSERT INTO students (id, name, nameBn, classId, className, sectionId, sectionName, groupId, groupName, roll, session, gender, mobile, religion, bloodGroup, studentStatus, rawJson) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
const insertAttendance = db.prepare('INSERT INTO studentAttendance (id, date, studentId, classId, sectionId, status, rawJson) VALUES (?, ?, ?, ?, ?, ?, ?)');
const insertExamResult = db.prepare('INSERT INTO examResults (id, studentId, examName, passingYear, session, "group", boardRollNo, rawJson) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');

db.transaction(() => {
  for (let i = 1; i <= count; i++) {
    const sId = 'st_' + i;
    const name = 'Student ' + i;
    const clsId = 'cls_' + (i % 10);
    const secId = 'sec_' + (i % 3);
    const yr = '202' + (i % 5);
    const sess = yr + '-' + (parseInt(yr) + 1);
    
    const rawJson = JSON.stringify({
      id: sId,
      name,
      studentId: 'ID' + i.toString().padStart(6, '0'),
      year: yr,
      gender: i % 2 === 0 ? 'male' : 'female'
    });
    
    insertStudent.run(sId, name, null, clsId, 'Class ' + (i % 10), secId, 'Sec ' + (i%3), null, null, i.toString(), sess, i % 2 === 0 ? 'male' : 'female', '0170000000', 'Islam', 'O+', 'active', rawJson);
    
    // Enrollments, marks, attendance, fees
    for (let j = 0; j < 5; j++) {
       insertAttendance.run(crypto.randomUUID(), '2026-10-10', sId, clsId, secId, 'present', '{}');
    }
    
    for (let j = 0; j < 2; j++) {
       insertExamResult.run(crypto.randomUUID(), sId, 'Term ' + j, yr, sess, null, null, '{}');
    }
  }
})();

console.log('Done!');

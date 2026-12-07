import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { after, before, test } from "node:test";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment
} from "@firebase/rules-unit-testing";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  where
} from "firebase/firestore";

const projectId = "demo-amss-staff";
const rules = await readFile(new URL("../../firestore.rules", import.meta.url), "utf8");
let testEnvironment;

before(async () => {
  testEnvironment = await initializeTestEnvironment({
    projectId,
    firestore: { host: "127.0.0.1", port: 8080, rules }
  });

  await testEnvironment.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await Promise.all([
      setDoc(doc(db, "roles/staff-user"), { role: "staff" }),
      setDoc(doc(db, "roles/other-staff"), { role: "staff" }),
      setDoc(doc(db, "roles/admin-user"), { role: "admin" }),
      setDoc(doc(db, "academicResults/result-1"), { subject: "sample", mean: 80 }),
      setDoc(doc(db, "trialExamAnalysis/result-1"), { subject: "sample", passRate: 75 }),
      setDoc(doc(db, "annualExamInfo/info-1"), { title: "sample" }),
      setDoc(doc(db, "plcRecords/plc-1"), { department: "sample" }),
      setDoc(doc(db, "announcements/notice-1"), { title: "sample" }),
      setDoc(doc(db, "teachingResources/resource-1"), { title: "sample" }),
      setDoc(doc(db, "staffDirectory/staff-1"), { name: "Sample Teacher", designation: "Teacher" }),
      setDoc(doc(db, "staffPrivate/private-1"), { personnelNote: "sample" }),
      setDoc(doc(db, "studentExamRecords/student-1"), { studentName: "Sample Student", score: 80 }),
      setDoc(doc(db, "annualExamDuties/duty-for-staff"), { staffUid: "staff-user", session: "AM" }),
      setDoc(doc(db, "annualExamDuties/duty-for-other"), { staffUid: "other-staff", session: "PM" }),
      setDoc(doc(db, "attendanceRecords/period-1"), { total: 20 }),
      setDoc(doc(db, "staffProfiles/staff-user"), { displayName: "Sample Teacher", updatedAt: new Date() }),
      setDoc(doc(db, "staffProfiles/other-staff"), { displayName: "Other Teacher", updatedAt: new Date() }),
      setDoc(doc(db, "staffProfiles/admin-user"), { displayName: "Admin Teacher", updatedAt: new Date() }),
      setDoc(doc(db, "unrelated/private"), { value: "not accessible" })
    ]);
  });
});

after(async () => {
  await testEnvironment?.cleanup();
});

test("unauthenticated and unassigned users cannot read protected collections", async () => {
  const anonymousDb = testEnvironment.unauthenticatedContext().firestore();
  const unassignedDb = testEnvironment.authenticatedContext("unassigned-user").firestore();
  const protectedPaths = [
    "staffDirectory/staff-1",
    "academicResults/result-1",
    "trialExamAnalysis/result-1",
    "annualExamInfo/info-1",
    "plcRecords/plc-1",
    "announcements/notice-1",
    "teachingResources/resource-1",
    "staffProfiles/staff-user",
    "staffPrivate/private-1",
    "studentExamRecords/student-1",
    "attendanceRecords/period-1",
    "annualExamDuties/duty-for-staff"
  ];

  for (const path of protectedPaths) {
    await assertFails(getDoc(doc(anonymousDb, path)), `anonymous read ${path}`);
    await assertFails(getDoc(doc(unassignedDb, path)), `unassigned read ${path}`);
  }
  await assertFails(getDocs(collection(unassignedDb, "staffDirectory")));
  await assertFails(setDoc(doc(unassignedDb, "roles/unassigned-user"), { role: "admin" }));
  await assertFails(setDoc(doc(anonymousDb, "announcements/anonymous-write"), { title: "not allowed" }));
  await assertFails(getDoc(doc(anonymousDb, "unrelated/private")));
});

test("staff can read shared dashboard records and all invigilation duties", async () => {
  const db = testEnvironment.authenticatedContext("staff-user").firestore();
  const permittedPaths = [
    "staffDirectory/staff-1",
    "academicResults/result-1",
    "trialExamAnalysis/result-1",
    "annualExamInfo/info-1",
    "plcRecords/plc-1",
    "announcements/notice-1",
    "teachingResources/resource-1"
  ];

  for (const path of permittedPaths) await assertSucceeds(getDoc(doc(db, path)), `staff read ${path}`);
  await assertSucceeds(getDoc(doc(db, "roles/staff-user")));
  await assertFails(getDoc(doc(db, "roles/other-staff")));
  await assertFails(getDocs(collection(db, "roles")));

  await assertSucceeds(getDoc(doc(db, "staffProfiles/staff-user")));
  await assertFails(getDoc(doc(db, "staffProfiles/other-staff")));
  await assertFails(getDoc(doc(db, "staffPrivate/private-1")));
  await assertFails(getDoc(doc(db, "studentExamRecords/student-1")));
  await assertFails(getDoc(doc(db, "attendanceRecords/period-1")));
  await assertSucceeds(getDoc(doc(db, "annualExamDuties/duty-for-staff")));
  await assertSucceeds(getDoc(doc(db, "annualExamDuties/duty-for-other")));
  const allDuties = await assertSucceeds(getDocs(collection(db, "annualExamDuties")));
  assert.deepEqual(allDuties.docs.map((entry) => entry.id).sort(), ["duty-for-other", "duty-for-staff"]);

  await assertFails(setDoc(doc(db, "academicResults/staff-write"), { subject: "not allowed" }));
  await assertFails(setDoc(doc(db, "annualExamDuties/staff-write"), { staffUid: "staff-user" }));
});

test("staff can update their own nonblank profile but cannot edit another profile or roles", async () => {
  const db = testEnvironment.authenticatedContext("staff-user").firestore();
  const ownProfile = doc(db, "staffProfiles/staff-user");

  await assertSucceeds(setDoc(ownProfile, {
    displayName: "Updated Teacher",
    updatedAt: serverTimestamp()
  }));
  await assertFails(setDoc(ownProfile, { displayName: "", updatedAt: serverTimestamp() }));
  await assertFails(setDoc(ownProfile, { displayName: "   \t\n", updatedAt: serverTimestamp() }));
  await assertFails(setDoc(ownProfile, { displayName: "x".repeat(81), updatedAt: serverTimestamp() }));
  await assertFails(setDoc(ownProfile, {
    displayName: "Updated Teacher",
    isAdmin: true,
    updatedAt: serverTimestamp()
  }));
  await assertFails(setDoc(doc(db, "staffProfiles/other-staff"), {
    displayName: "Changed by staff",
    updatedAt: serverTimestamp()
  }));
  await assertFails(deleteDoc(ownProfile));
  await assertFails(setDoc(doc(db, "roles/staff-user"), { role: "admin" }));
  await assertFails(setDoc(doc(db, "roles/new-admin"), { role: "admin" }));
  await assertFails(deleteDoc(doc(db, "roles/staff-user")));
});

test("administrators can manage school records and role documents", async () => {
  const db = testEnvironment.authenticatedContext("admin-user").firestore();
  const readablePaths = [
    "roles/staff-user",
    "staffDirectory/staff-1",
    "staffProfiles/other-staff",
    "staffPrivate/private-1",
    "academicResults/result-1",
    "trialExamAnalysis/result-1",
    "studentExamRecords/student-1",
    "annualExamInfo/info-1",
    "annualExamDuties/duty-for-other",
    "attendanceRecords/period-1",
    "plcRecords/plc-1",
    "announcements/notice-1",
    "teachingResources/resource-1"
  ];
  for (const path of readablePaths) await assertSucceeds(getDoc(doc(db, path)), `admin read ${path}`);
  await assertSucceeds(getDocs(collection(db, "roles")));

  const writablePaths = [
    "staffDirectory/new",
    "academicResults/new",
    "trialExamAnalysis/new",
    "annualExamInfo/new",
    "annualExamDuties/new",
    "attendanceRecords/new",
    "staffPrivate/new",
    "studentExamRecords/new",
    "plcRecords/new",
    "announcements/new",
    "teachingResources/new"
  ];
  for (const path of writablePaths) await assertSucceeds(setDoc(doc(db, path), { value: "admin write" }), `admin write ${path}`);

  await assertSucceeds(setDoc(doc(db, "roles/new-staff"), { role: "staff" }));
  await assertSucceeds(setDoc(doc(db, "roles/other-staff"), { role: "admin" }));
  await assertFails(setDoc(doc(db, "roles/invalid-role"), { role: "superuser" }));
  await assertFails(setDoc(doc(db, "roles/extra-fields"), { role: "staff", email: "private@example.org" }));
  await assertSucceeds(deleteDoc(doc(db, "roles/new-staff")));

  await assertSucceeds(setDoc(doc(db, "staffProfiles/admin-user"), {
    displayName: "Updated Admin",
    updatedAt: serverTimestamp()
  }));
  await assertFails(setDoc(doc(db, "staffProfiles/other-staff"), {
    displayName: "Admin changed this",
    updatedAt: serverTimestamp()
  }));
  await assertFails(deleteDoc(doc(db, "staffProfiles/other-staff")));
});

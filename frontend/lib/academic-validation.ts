import type { CourseRow } from "./secure-record";
import {
  DEMO_INSTITUTION_ID,
  academicRecordIdentityKey,
} from "./academic-identity";

export type AcademicDraft = {
  institutionId?: string;
  studentName: string;
  matriculationNumber: string;
  faculty: string;
  department: string;
  programme: string;
  admissionYear: string;
  graduationYear: string;
  degreeClassification: string;
};

export type AcademicRecordSummary = AcademicDraft;

export type AcademicPolicy = {
  gradePoints: Readonly<Record<string, number>>;
  classify: (cgpa: number) => string;
  minimumUnits: number;
  maximumUnitsPerCourse: number;
};

export const defaultAcademicPolicy: AcademicPolicy = {
  gradePoints: { A: 5, B: 4, C: 3, D: 2, E: 1, F: 0 },
  classify: (cgpa) => {
    if (cgpa >= 4.5) return "First Class";
    if (cgpa >= 3.5) return "Second Class Upper";
    if (cgpa >= 2.5) return "Second Class Lower";
    if (cgpa >= 1.5) return "Third Class";
    return cgpa > 0 ? "Pass" : "Not calculated";
  },
  minimumUnits: 1,
  maximumUnitsPerCourse: 30,
};

const normalized = (value: string) =>
  value.trim().toLowerCase().replace(/\s+/g, " ");

export function calculatePolicyTotals(
  courses: CourseRow[],
  policy: AcademicPolicy = defaultAcademicPolicy,
) {
  const totalUnits = courses.reduce((sum, course) => sum + course.units, 0);
  const qualityPoints = courses.reduce(
    (sum, course) =>
      sum +
      (policy.gradePoints[course.grade.trim().toUpperCase()] ?? 0) *
        course.units,
    0,
  );
  const cgpa = totalUnits > 0 ? qualityPoints / totalUnits : 0;
  return {
    totalUnits,
    qualityPoints,
    cgpa,
    classification: policy.classify(cgpa),
  };
}

export function validateAcademicRecord(
  draft: AcademicDraft,
  courses: CourseRow[],
  existingRecords: AcademicRecordSummary[] = [],
  policy: AcademicPolicy = defaultAcademicPolicy,
) {
  const errors: string[] = [];
  const required: Array<[keyof AcademicDraft, string]> = [
    ["studentName", "Student name"],
    ["matriculationNumber", "Matriculation number"],
    ["faculty", "Faculty"],
    ["department", "Department"],
    ["programme", "Academic programme"],
    ["admissionYear", "Admission year"],
    ["graduationYear", "Graduation year"],
  ];

  for (const [field, label] of required) {
    if (!String(draft[field] ?? "").trim())
      errors.push(`${label} is required.`);
  }

  const admissionYear = Number(draft.admissionYear);
  const graduationYear = Number(draft.graduationYear);
  if (
    !Number.isInteger(admissionYear) ||
    admissionYear < 1900 ||
    admissionYear > 2100
  )
    errors.push("Admission year must be a four-digit academic year.");
  if (
    !Number.isInteger(graduationYear) ||
    graduationYear < 1900 ||
    graduationYear > 2100
  )
    errors.push("Graduation year must be a four-digit academic year.");
  if (
    Number.isInteger(admissionYear) &&
    Number.isInteger(graduationYear) &&
    graduationYear < admissionYear
  )
    errors.push("Graduation year cannot precede admission year.");

  if (courses.length === 0) errors.push("At least one course is required.");
  const seenCourses = new Set<string>();
  courses.forEach((course, index) => {
    const row = index + 1;
    if (!course.code.trim())
      errors.push(`Course ${row}: course code is required.`);
    if (!course.title.trim())
      errors.push(`Course ${row}: course title is required.`);
    if (
      !Number.isInteger(course.units) ||
      course.units < policy.minimumUnits ||
      course.units > policy.maximumUnitsPerCourse
    ) {
      errors.push(
        `Course ${row}: credit units must be a whole number from ${policy.minimumUnits} to ${policy.maximumUnitsPerCourse}.`,
      );
    }
    const grade = course.grade.trim().toUpperCase();
    if (!(grade in policy.gradePoints))
      errors.push(
        `Course ${row}: grade “${course.grade}” is not valid for this institution.`,
      );
    if (!course.session.trim())
      errors.push(`Course ${row}: academic session is required.`);
    if (!course.semester.trim())
      errors.push(`Course ${row}: semester is required.`);
    const courseKey = `${normalized(course.code)}|${normalized(course.session)}|${normalized(course.semester)}`;
    if (seenCourses.has(courseKey))
      errors.push(
        `Course ${row}: duplicate course entry in the same session and semester.`,
      );
    seenCourses.add(courseKey);
  });

  const institutionId = draft.institutionId ?? DEMO_INSTITUTION_ID;
  const identity = academicRecordIdentityKey(
    institutionId,
    draft.matriculationNumber,
  );
  const duplicateStudent = existingRecords.find(
    (record) =>
      academicRecordIdentityKey(
        (record as AcademicDraft).institutionId ?? DEMO_INSTITUTION_ID,
        record.matriculationNumber,
      ) === identity,
  );
  if (duplicateStudent) {
    errors.push(
      `This institution already has matriculation number ${duplicateStudent.matriculationNumber} assigned to ${duplicateStudent.studentName}. Open the existing academic record instead of creating a duplicate.`,
    );
  }

  const totals = calculatePolicyTotals(courses, policy);
  if (
    draft.degreeClassification.trim() &&
    draft.degreeClassification.trim() !== totals.classification
  ) {
    errors.push(
      `Degree classification does not match the calculated CGPA (${totals.classification}).`,
    );
  }
  if (totals.totalUnits <= 0)
    errors.push("Total credit units must be greater than zero.");

  return errors;
}

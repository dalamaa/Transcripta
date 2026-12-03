export type TranscriptRequestInput = {
  studentName: string;
  matriculationNumber: string;
  programme: string;
  graduationYear: string;
  destinationInstitution: string;
  destinationDepartment: string;
  destinationType: string;
  destinationCountry: string;
  recipientEmail: string;
  purpose: string;
  applicationReference: string;
  referenceNotApplicable: boolean;
};

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i;

export function validateTranscriptRequest(input: TranscriptRequestInput) {
  const errors: Record<string, string> = {};
  if (!input.studentName.trim()) errors.studentName = "Enter your full name.";
  if (!input.matriculationNumber.trim()) errors.matriculationNumber = "Enter your matriculation number.";
  if (!input.programme.trim()) errors.programme = "Enter the programme on your academic record.";
  if (!/^\d{4}$/.test(input.graduationYear.trim())) errors.graduationYear = "Enter a four-digit graduation year.";
  if (!input.destinationInstitution.trim() || !input.destinationDepartment.trim()) errors.destinationInstitution = "Enter the receiving institution and office or department.";
  if (!input.destinationType.trim()) errors.destinationType = "Select a destination type.";
  if (!input.destinationCountry.trim()) errors.destinationCountry = "Enter the destination country.";
  if (!input.recipientEmail.trim()) errors.recipientEmail = "Enter the official recipient email.";
  else if (!emailPattern.test(input.recipientEmail.trim())) errors.recipientEmail = "Enter a valid recipient email address.";
  if (!input.purpose.trim()) errors.purpose = "Tell us why this transcript is being requested.";
  if (!input.referenceNotApplicable && !input.applicationReference.trim()) errors.applicationReference = "Enter an application or recipient reference, or select Not applicable.";
  return errors;
}

export function isValidEmail(value: string) {
  return emailPattern.test(value.trim());
}

import { keccak256, stringToHex, type Hex } from "viem";

/** The institution namespace used by the isolated Cedarfield demonstration. */
export const DEMO_INSTITUTION_ID = "cedarfield-university";

export function normalizeInstitutionId(value: string) {
  return value.trim().toLowerCase().replace(/\s+/g, "-");
}

/**
 * Matriculation numbers are identifiers, not display text. Normalize case,
 * whitespace and Unicode dash variants before comparing or committing them.
 */
export function normalizeMatriculationNumber(value: string) {
  return value
    .trim()
    .toUpperCase()
    .replace(/[‐‑‒–—−]/g, "-")
    .replace(/\s+/g, "");
}

export function academicRecordIdentityKey(
  institutionId: string,
  matriculationNumber: string,
) {
  return `${normalizeInstitutionId(institutionId)}|${normalizeMatriculationNumber(matriculationNumber)}`;
}

/**
 * The identity commitment is also the deterministic on-chain credential ID.
 * CredentialVault's existing createCredential() rejects a second use of this
 * ID, while corrections keep the same ID and advance its version.
 */
export function academicRecordCredentialId(
  institutionId: string,
  matriculationNumber: string,
): Hex {
  return keccak256(
    stringToHex(
      `transcripta-academic-record-v1|${academicRecordIdentityKey(institutionId, matriculationNumber)}`,
    ),
  );
}

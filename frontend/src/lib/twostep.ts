/** Groups a secret in fours so it is easier to type by hand: "ABCD EFGH IJKL". */
export function groupSecret(secret: string): string {
  return secret.replace(/\s+/g, "").replace(/(.{4})(?=.)/g, "$1 ");
}

/** Keeps only the digits of a six-digit code, so pasted spaces don't matter. */
export function cleanCode(input: string): string {
  return input.replace(/\D/g, "").slice(0, 6);
}
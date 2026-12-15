/** No look-alike characters (0/O, 1/l/I), so a password can be read aloud over the phone. */
export const PASSWORD_ALPHABET = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/** A random temporary password such as "k7Qm-x4Vh-9Rtn-2Wzp". */
export function generateTempPassword(length = 16): string {
  const size = PASSWORD_ALPHABET.length;
  // Reject bytes that would make some characters likelier than others
  const limit = 256 - (256 % size);
  const chars: string[] = [];
  while (chars.length < length) {
    const bytes = new Uint8Array(length);
    crypto.getRandomValues(bytes);
    for (const byte of bytes) {
      if (byte < limit && chars.length < length) {
        chars.push(PASSWORD_ALPHABET.charAt(byte % size));
      }
    }
  }
  return chars.join("").replace(/(.{4})(?=.)/g, "$1-");
}

/** Mirrors the server's main password rules, so mistakes show up before saving. */
export function checkTempPassword(password: string, email: string): string | null {
  if (password.length < 12) return "The password must be at least 12 characters.";
  if (password.length > 128) return "The password can't be longer than 128 characters.";
  if (password.trim().toLowerCase() === email.trim().toLowerCase()) {
    return "The password can't be the same as the email address.";
  }
  return null;
}
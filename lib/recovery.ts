export const recoveryCallback = "/auth/recovery";
export const resetPasswordPage = "/reset-password";
export const recoveryNotice = "If the address matches your authorized account, check your inbox for a password reset email. Use the newest message and check junk mail if it doesn’t arrive.";

export function sameEmail(value: unknown, expected: string) {
  return typeof value === "string" && value.trim().toLowerCase() === expected.toLowerCase();
}

export function recoveryEmailValid(value: unknown): value is string {
  return typeof value === "string" && value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

export function passwordProblem(password: unknown, confirmation: unknown) {
  if (typeof password !== "string" || [...password].length < 12 || !password.trim()) return "Use a new password with at least 12 characters.";
  if (new TextEncoder().encode(password).length > 72) return "Use a shorter password. The maximum is 72 UTF-8 bytes.";
  if (password !== confirmation) return "The two passwords don’t match.";
  return null;
}

export function isRecoveryCode(code: unknown): code is string {
  return typeof code === "string" && /^\d{6,10}$/.test(code);
}

export function isPkceCode(code: unknown): code is string {
  return typeof code === "string" && /^[A-Za-z0-9_-]{20,256}$/.test(code);
}

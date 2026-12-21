// What still stops the create/import wallet form from being submitted, so the
// screen can say why its button is disabled instead of just greying it out.
// Shared by CreateWallet.vue and ImportWallet.vue; the button is enabled
// exactly when this returns an empty list.

import { passwordProblem } from "./passwordPolicy.js";

export const MIN_PASSWORD_LENGTH = 6;
const SPECIAL_CHAR = /[!@#$%^&*(),.?":{}|<>]/;

export const hasSpecialChar = (password) => SPECIAL_CHAR.test(String(password ?? ""));

/**
 * @param {object} form
 * @param {string} form.walletName
 * @param {string} form.password
 * @param {string} form.passwordVerify
 * @param {string} [form.mnemonic] - Only on the import screen; omit it on create.
 * @returns {string[]} i18n keys (under `wizard.`) of the unmet requirements, in form order.
 */
export function walletFormIssues({ walletName, password, passwordVerify, mnemonic }) {
  const issues = [];
  const pw = String(password ?? "");

  if (!String(walletName ?? "").trim()) issues.push("issueName");
  if (mnemonic !== undefined && !String(mnemonic ?? "").trim()) issues.push("issueMnemonic");

  if (pw.length < MIN_PASSWORD_LENGTH) issues.push("issuePasswordShort");
  if (!hasSpecialChar(pw)) issues.push("issuePasswordSpecial");
  const problem = passwordProblem(pw, walletName);
  if (problem === "common") issues.push("passwordCommon");
  if (problem === "name") issues.push("passwordIsName");

  if (!String(passwordVerify ?? "")) issues.push("issueVerifyEmpty");
  else if (pw !== passwordVerify) issues.push("passwordsDontMatch");

  return issues;
}

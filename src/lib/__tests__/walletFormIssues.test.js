import { describe, it, expect } from "vitest";
import { walletFormIssues, hasSpecialChar } from "../walletFormIssues.js";

const ok = { walletName: "Savings", password: "correct-horse!7", passwordVerify: "correct-horse!7" };

describe("walletFormIssues", () => {
  it("is empty for a complete create form", () => {
    expect(walletFormIssues(ok)).toEqual([]);
  });

  it("lists everything missing on an empty create form, in form order", () => {
    expect(walletFormIssues({ walletName: "", password: "", passwordVerify: "" })).toEqual([
      "issueName",
      "issuePasswordShort",
      "issuePasswordSpecial",
      "issueVerifyEmpty",
    ]);
  });

  it("asks for the recovery phrase only on the import form", () => {
    expect(walletFormIssues(ok)).not.toContain("issueMnemonic");
    expect(walletFormIssues({ ...ok, mnemonic: "  " })).toEqual(["issueMnemonic"]);
    expect(walletFormIssues({ ...ok, mnemonic: "abandon ability" })).toEqual([]);
  });

  it("treats a whitespace-only name as missing", () => {
    expect(walletFormIssues({ ...ok, walletName: "   " })).toEqual(["issueName"]);
  });

  it("reports a mismatched confirmation, but not before one is typed", () => {
    expect(walletFormIssues({ ...ok, passwordVerify: "correct-horse!8" })).toEqual(["passwordsDontMatch"]);
    expect(walletFormIssues({ ...ok, passwordVerify: "" })).toEqual(["issueVerifyEmpty"]);
  });

  it("reports short and special-character rules separately", () => {
    expect(walletFormIssues({ ...ok, password: "ab!", passwordVerify: "ab!" })).toEqual(["issuePasswordShort"]);
    expect(walletFormIssues({ ...ok, password: "abcdefgh7", passwordVerify: "abcdefgh7" })).toEqual(["issuePasswordSpecial"]);
  });

  it("passes on the password policy's verdicts", () => {
    expect(walletFormIssues({ ...ok, password: "Password123!", passwordVerify: "Password123!" })).toEqual(["passwordCommon"]);
    expect(walletFormIssues({ ...ok, password: "Savings-1!", passwordVerify: "Savings-1!" })).toEqual(["passwordIsName"]);
  });
});

describe("hasSpecialChar", () => {
  it("matches the wizard's special characters", () => {
    expect(hasSpecialChar("abc!")).toBe(true);
    expect(hasSpecialChar("abc")).toBe(false);
    expect(hasSpecialChar(undefined)).toBe(false);
  });
});

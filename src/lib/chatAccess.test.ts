/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import { canUseMessaging } from "./chatAccess";

describe("free messaging access", () => {
  test("a registered non-Club user can use messaging", () => {
    expect(canUseMessaging({ code: "test-account", isPremium: false })).toBe(true);
    expect(canUseMessaging(null)).toBe(false);
  });
});

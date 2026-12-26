// @vitest-environment node
import { describe, expect, it } from "vitest";
import { isInstallPage } from "@/features/install/install-prompt-state";
import { installPlatform } from "@/lib/install-app";

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)";
const ANDROID = "Mozilla/5.0 (Linux; Android 13; SM-A536B";
const CHROME = "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36";

describe("installPlatform", () => {
  it.each([
    ["Safari on iPhone", `${IPHONE} Version/26.1 Mobile/15E148 Safari/604.1`, "ios-safari"],
    ["Chrome on iPhone", `${IPHONE} CriOS/120.0.6099.119 Mobile/15E148 Safari/604.1`, "ios-other"],
    ["Facebook on iPhone", `${IPHONE} Mobile/21B74 [FBAN/FBIOS;FBAV/442.0]`, "ios-in-app"],
    ["Instagram on iPhone", `${IPHONE} Mobile/15E148 Instagram 312.0`, "ios-in-app"],
    ["an app that does not say its name, on iPhone", `${IPHONE} Mobile/15E148`, "ios-in-app"],
    ["Chrome on Android", `${ANDROID}) ${CHROME}`, "android"],
    ["Samsung Internet", `${ANDROID}) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/23.0 Chrome/115.0.0.0 Mobile Safari/537.36`, "android"],
    ["WhatsApp on Android", `${ANDROID}) ${CHROME} WhatsApp/2.23.20`, "android-in-app"],
    ["an app that does not say its name, on Android", `${ANDROID}; wv) ${CHROME}`, "android-in-app"],
    ["a Mac or an iPad", "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.1 Safari/605.1.15", null],
    ["Windows", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36", null],
  ])("%s", (_label, ua, expected) => {
    expect(installPlatform(ua)).toBe(expected);
  });
});

describe("isInstallPage", () => {
  it.each(["/", "/job-board", "/job-board/caissier/RBT-12345"])("opens on %s", (path) => {
    expect(isInstallPage(path)).toBe(true);
  });
  it.each(["/job-board/caissier/RBT-12345/apply", "/privacy", "/terms", "/login", "/onboarding"])(
    "never on %s",
    (path) => {
      expect(isInstallPage(path)).toBe(false);
    },
  );
});

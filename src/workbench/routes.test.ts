import { describe, expect, it } from "vitest";
import { LANES, entryHref, isRootHost, laneHref, parseRoute } from "./routes";

describe("작업대 주소", () => {
  it("입구와 길 넷을 읽어요", () => {
    expect(parseRoute("/app")?.kind).toBe("entry");
    expect(parseRoute("/app/")?.kind).toBe("entry");
    for (const l of LANES) {
      const r = parseRoute(`/app/${l.id}`);
      expect(r?.kind === "lane" && r.lane.id).toBe(l.id);
    }
  });
  it("모르는 주소는 null", () => {
    expect(parseRoute("/app/nope")).toBeNull();
    expect(parseRoute("/app/check/x")).toBeNull();
    expect(parseRoute("/")).toBeNull();
  });
  it("길마다 판 둘 또는 셋과 단계 셋", () => {
    for (const l of LANES) {
      expect(l.panes).toHaveLength(l.id === "style" ? 2 : 3);
      expect(l.steps).toHaveLength(3);
    }
  });
  it("/app 접두사(로컬, 지금 도메인)", () => {
    expect(parseRoute("/app/install", false)?.kind).toBe("lane");
    expect(parseRoute("/install", false)).toBeNull();
    expect(laneHref("install", false)).toBe("/app/install");
    expect(entryHref(false)).toBe("/app");
  });
  it("루트 접두사(app. 도메인)", () => {
    expect(isRootHost("app.fettle.brainchild.studio")).toBe(true);
    expect(isRootHost("fettle.brainchild.studio")).toBe(false);
    expect(parseRoute("/", true)?.kind).toBe("entry");
    for (const l of LANES) {
      const r = parseRoute(`/${l.id}`, true);
      expect(r?.kind === "lane" && r.lane.id).toBe(l.id);
    }
    expect(parseRoute("/app/check", true)?.kind).toBe("lane");
    expect(parseRoute("/nope", true)).toBeNull();
    expect(laneHref("check", true)).toBe("/check");
    expect(entryHref(true)).toBe("/");
  });
});

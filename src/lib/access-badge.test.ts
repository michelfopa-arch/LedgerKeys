import { getAccessBadgeState } from "@/lib/access-badge";

describe("getAccessBadgeState", () => {
  it("returns positive tones when read/write are both allowed", () => {
    expect(getAccessBadgeState(true, true)).toEqual({
      noAccess: false,
      readTone: "positive",
      writeTone: "positive",
    });
  });

  it("returns muted and warning tones for read-only access", () => {
    expect(getAccessBadgeState(true, false)).toEqual({
      noAccess: false,
      readTone: "positive",
      writeTone: "warning",
    });
  });

  it("returns critical tones for full no-access", () => {
    expect(getAccessBadgeState(false, false)).toEqual({
      noAccess: true,
      readTone: "critical",
      writeTone: "critical",
    });
  });
});
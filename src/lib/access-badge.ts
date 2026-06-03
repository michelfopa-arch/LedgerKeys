export type AccessBadgeTone = "positive" | "muted" | "warning" | "critical";

export type AccessBadgeState = {
  noAccess: boolean;
  readTone: AccessBadgeTone;
  writeTone: AccessBadgeTone;
};

export function getAccessBadgeState(canRead: boolean, canWrite: boolean): AccessBadgeState {
  const noAccess = !canRead && !canWrite;

  return {
    noAccess,
    readTone: canRead ? "positive" : noAccess ? "critical" : "muted",
    writeTone: canWrite ? "positive" : noAccess ? "critical" : "warning",
  };
}
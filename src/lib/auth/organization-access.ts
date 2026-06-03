import { MembershipStatus } from "@prisma/client";

import { db } from "@/lib/db";
import { hasPermission, type MembershipRole } from "@/lib/rbac";

export type OrganizationAccessResult =
  | { ok: true; role: MembershipRole }
  | { ok: false; reason: "missing-membership" | "forbidden" };

export async function getOrganizationAccess(
  userId: string,
  organizationId: string,
  permission: string
): Promise<OrganizationAccessResult> {
  const membership = await db.organizationMembership.findUnique({
    where: {
      organizationId_userId: {
        organizationId,
        userId,
      },
      status: MembershipStatus.active,
    },
    select: {
      role: true,
    },
  });

  if (!membership) {
    return { ok: false, reason: "missing-membership" };
  }

  const role = membership.role as MembershipRole;
  if (!hasPermission(role, permission)) {
    return { ok: false, reason: "forbidden" };
  }

  return { ok: true, role };
}

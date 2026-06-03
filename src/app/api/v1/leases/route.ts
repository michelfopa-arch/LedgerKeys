import { LeaseStatus } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { getOrganizationAccess } from "@/lib/auth/organization-access";
import { requireUserId } from "@/lib/auth/session";
import { db } from "@/lib/db";

const createLeaseSchema = z.object({
  organizationId: z.string().uuid(),
  unitId: z.string().uuid(),
  tenantId: z.string().uuid(),
  startDate: z.string().date(),
  endDate: z.string().date(),
  rentAmount: z.number().positive().max(1000000),
  dueDayOfMonth: z.number().int().min(1).max(28),
  status: z.enum(["draft", "active"]).default("active"),
});

export async function GET(request: NextRequest) {
  const auth = await requireUserId();
  if (!auth.userId) {
    return auth.response ?? NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const organizationId = request.nextUrl.searchParams.get("organizationId");
  if (!organizationId) {
    return NextResponse.json({ error: "organizationId is required" }, { status: 400 });
  }

  const access = await getOrganizationAccess(auth.userId, organizationId, "lease.read");
  if (!access.ok) {
    const status = access.reason === "forbidden" ? 403 : 404;
    const error = access.reason === "forbidden" ? "Forbidden" : "Organization not found";
    return NextResponse.json({ error }, { status });
  }

  const leases = await db.lease.findMany({
    where: { organizationId },
    select: {
      id: true,
      status: true,
      startDate: true,
      endDate: true,
      rentAmount: true,
      dueDayOfMonth: true,
      createdAt: true,
      unit: {
        select: {
          id: true,
          unitNumber: true,
          property: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      },
      tenant: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
        },
      },
    },
    orderBy: {
      createdAt: "desc",
    },
  });

  return NextResponse.json({ leases });
}

export async function POST(request: NextRequest) {
  const auth = await requireUserId();
  if (!auth.userId) {
    return auth.response ?? NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const parsed = createLeaseSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payload", details: parsed.error.flatten() }, { status: 400 });
  }

  const access = await getOrganizationAccess(auth.userId, parsed.data.organizationId, "lease.write");
  if (!access.ok) {
    const status = access.reason === "forbidden" ? 403 : 404;
    const error = access.reason === "forbidden" ? "Forbidden" : "Organization not found";
    return NextResponse.json({ error }, { status });
  }

  const [unit, tenant] = await Promise.all([
    db.unit.findFirst({
      where: {
        id: parsed.data.unitId,
        organizationId: parsed.data.organizationId,
      },
      select: {
        id: true,
        status: true,
      },
    }),
    db.tenantProfile.findFirst({
      where: {
        id: parsed.data.tenantId,
        organizationId: parsed.data.organizationId,
      },
      select: {
        id: true,
      },
    }),
  ]);

  if (!unit) {
    return NextResponse.json({ error: "Unit not found for organization" }, { status: 404 });
  }

  if (!tenant) {
    return NextResponse.json({ error: "Tenant not found for organization" }, { status: 404 });
  }

  const startDate = new Date(parsed.data.startDate);
  const endDate = new Date(parsed.data.endDate);
  if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime()) || endDate <= startDate) {
    return NextResponse.json({ error: "Invalid lease dates" }, { status: 400 });
  }

  if (parsed.data.status === "active" && unit.status === "occupied") {
    return NextResponse.json({ error: "Unit is already occupied" }, { status: 409 });
  }

  const lease = await db.$transaction(async (tx) => {
    const created = await tx.lease.create({
      data: {
        organizationId: parsed.data.organizationId,
        unitId: parsed.data.unitId,
        tenantId: parsed.data.tenantId,
        status: parsed.data.status as LeaseStatus,
        startDate,
        endDate,
        rentAmount: parsed.data.rentAmount,
        dueDayOfMonth: parsed.data.dueDayOfMonth,
      },
      select: {
        id: true,
        status: true,
        startDate: true,
        endDate: true,
        rentAmount: true,
        dueDayOfMonth: true,
        createdAt: true,
      },
    });

    if (parsed.data.status === "active" && unit.status !== "occupied") {
      await tx.unit.update({
        where: { id: parsed.data.unitId },
        data: { status: "occupied" },
      });
    }

    await tx.auditLog.create({
      data: {
        organizationId: parsed.data.organizationId,
        actorUserId: auth.userId,
        action: "lease.created",
        entityType: "lease",
        entityId: created.id,
        metadataJson: {
          source: "api.v1.leases.create",
          unitId: parsed.data.unitId,
          tenantId: parsed.data.tenantId,
        },
      },
    });

    return created;
  });

  return NextResponse.json({ lease }, { status: 201 });
}
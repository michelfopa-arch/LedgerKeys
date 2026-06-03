import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";

import { getOrganizationAccess } from "@/lib/auth/organization-access";
import { requireUserId } from "@/lib/auth/session";
import { db } from "@/lib/db";

const createTicketSchema = z.object({
  organizationId: z.string().uuid(),
  unitId: z.string().uuid(),
  tenantId: z.string().uuid().optional(),
  title: z.string().min(3).max(200),
  description: z.string().min(5).max(2000),
  priority: z.enum(["low", "medium", "high", "emergency"]).default("medium"),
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

  const access = await getOrganizationAccess(auth.userId, organizationId, "ticket.read");
  if (!access.ok) {
    const status = access.reason === "forbidden" ? 403 : 404;
    const error = access.reason === "forbidden" ? "Forbidden" : "Organization not found";
    return NextResponse.json({ error }, { status });
  }

  const page = Math.max(1, Number(request.nextUrl.searchParams.get("page") ?? "1") || 1);
  const pageSize = Math.min(50, Math.max(1, Number(request.nextUrl.searchParams.get("pageSize") ?? "10") || 10));
  const sortByParam = request.nextUrl.searchParams.get("sortBy") ?? "createdAt";
  const sortDirParam = request.nextUrl.searchParams.get("sortDir") ?? "desc";
  const sortBy = ["createdAt", "priority", "status"].includes(sortByParam) ? sortByParam : "createdAt";
  const sortDir = sortDirParam === "asc" ? "asc" : "desc";

  const filterStatus = request.nextUrl.searchParams.get("status") ?? "all";
  const filterPriority = request.nextUrl.searchParams.get("priority") ?? "all";
  const filterAssignment = request.nextUrl.searchParams.get("assignment") ?? "all";
  const filterVendorId = request.nextUrl.searchParams.get("vendorId") ?? "all";

  const where: Prisma.MaintenanceTicketWhereInput = {
    organizationId,
  };

  if (["open", "triaged", "assigned", "in_progress", "blocked", "resolved", "closed"].includes(filterStatus)) {
    where.status = filterStatus as "open" | "triaged" | "assigned" | "in_progress" | "blocked" | "resolved" | "closed";
  }

  if (["low", "medium", "high", "emergency"].includes(filterPriority)) {
    where.priority = filterPriority as "low" | "medium" | "high" | "emergency";
  }

  if (filterAssignment === "assigned") {
    where.assignedVendorId = { not: null };
  }

  if (filterAssignment === "unassigned") {
    where.assignedVendorId = null;
  }

  if (filterVendorId !== "all") {
    where.assignedVendorId = filterVendorId;
  }

  const total = await db.maintenanceTicket.count({ where });

  const tickets = await db.maintenanceTicket.findMany({
    where,
    select: {
      id: true,
      title: true,
      description: true,
      priority: true,
      status: true,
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
        },
      },
      assignedVendor: {
        select: {
          id: true,
          name: true,
          specialty: true,
        },
      },
    },
    orderBy: {
      [sortBy]: sortDir,
    },
    skip: (page - 1) * pageSize,
    take: pageSize,
  });

  return NextResponse.json({
    tickets,
    pagination: {
      page,
      pageSize,
      total,
      pageCount: Math.max(1, Math.ceil(total / pageSize)),
    },
  });
}

export async function POST(request: NextRequest) {
  const auth = await requireUserId();
  if (!auth.userId) {
    return auth.response ?? NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const parsed = createTicketSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payload", details: parsed.error.flatten() }, { status: 400 });
  }

  const access = await getOrganizationAccess(auth.userId, parsed.data.organizationId, "ticket.write");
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
      },
    }),
    parsed.data.tenantId
      ? db.tenantProfile.findFirst({
          where: {
            id: parsed.data.tenantId,
            organizationId: parsed.data.organizationId,
          },
          select: {
            id: true,
          },
        })
      : Promise.resolve(null),
  ]);

  if (!unit) {
    return NextResponse.json({ error: "Unit not found for organization" }, { status: 404 });
  }

  if (parsed.data.tenantId && !tenant) {
    return NextResponse.json({ error: "Tenant not found for organization" }, { status: 404 });
  }

  const ticket = await db.maintenanceTicket.create({
    data: {
      organizationId: parsed.data.organizationId,
      unitId: parsed.data.unitId,
      tenantId: parsed.data.tenantId,
      title: parsed.data.title,
      description: parsed.data.description,
      priority: parsed.data.priority,
      status: "open",
      createdByUserId: auth.userId,
    },
    select: {
      id: true,
      title: true,
      description: true,
      priority: true,
      status: true,
      createdAt: true,
    },
  });

  await db.auditLog.create({
    data: {
      organizationId: parsed.data.organizationId,
      actorUserId: auth.userId,
      action: "ticket.created",
      entityType: "ticket",
      entityId: ticket.id,
      metadataJson: {
        source: "api.v1.tickets.create",
        unitId: parsed.data.unitId,
        tenantId: parsed.data.tenantId ?? null,
      },
    },
  });

  return NextResponse.json({ ticket }, { status: 201 });
}
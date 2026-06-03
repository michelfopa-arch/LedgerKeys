import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { getOrganizationAccess } from "@/lib/auth/organization-access";
import { requireUserId } from "@/lib/auth/session";
import { db } from "@/lib/db";

const assignVendorSchema = z.object({
  vendorId: z.string().uuid().nullable(),
});

type RouteContext = {
  params: Promise<{
    ticketId: string;
  }>;
};

export async function PATCH(request: NextRequest, context: RouteContext) {
  const auth = await requireUserId();
  if (!auth.userId) {
    return auth.response ?? NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { ticketId } = await context.params;
  const body = await request.json().catch(() => ({}));
  const parsed = assignVendorSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payload", details: parsed.error.flatten() }, { status: 400 });
  }

  const ticket = await db.maintenanceTicket.findUnique({
    where: { id: ticketId },
    select: {
      id: true,
      organizationId: true,
      assignedVendorId: true,
    },
  });

  if (!ticket) {
    return NextResponse.json({ error: "Ticket not found" }, { status: 404 });
  }

  const access = await getOrganizationAccess(auth.userId, ticket.organizationId, "ticket.write");
  if (!access.ok) {
    const status = access.reason === "forbidden" ? 403 : 404;
    const error = access.reason === "forbidden" ? "Forbidden" : "Organization not found";
    return NextResponse.json({ error }, { status });
  }

  if (parsed.data.vendorId) {
    const vendor = await db.vendor.findFirst({
      where: {
        id: parsed.data.vendorId,
        organizationId: ticket.organizationId,
      },
      select: {
        id: true,
      },
    });

    if (!vendor) {
      return NextResponse.json({ error: "Vendor not found for organization" }, { status: 404 });
    }
  }

  const updated = await db.maintenanceTicket.update({
    where: { id: ticket.id },
    data: {
      assignedVendorId: parsed.data.vendorId,
    },
    select: {
      id: true,
      assignedVendorId: true,
      updatedAt: true,
    },
  });

  await db.auditLog.create({
    data: {
      organizationId: ticket.organizationId,
      actorUserId: auth.userId,
      action: "ticket.vendor.assigned",
      entityType: "ticket",
      entityId: ticket.id,
      metadataJson: {
        source: "api.v1.tickets.assign-vendor",
        fromVendorId: ticket.assignedVendorId,
        toVendorId: parsed.data.vendorId,
      },
    },
  });

  return NextResponse.json({ ticket: updated });
}
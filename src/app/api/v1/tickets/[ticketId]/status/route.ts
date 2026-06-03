import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { getOrganizationAccess } from "@/lib/auth/organization-access";
import { requireUserId } from "@/lib/auth/session";
import { db } from "@/lib/db";

const updateTicketStatusSchema = z.object({
  status: z.enum(["open", "triaged", "assigned", "in_progress", "blocked", "resolved", "closed"]),
});

type RouteContext = {
  params: Promise<{
    ticketId: string;
  }>;
};

const transitionMap: Record<string, string[]> = {
  open: ["triaged", "assigned", "blocked", "resolved", "closed"],
  triaged: ["assigned", "blocked", "resolved", "closed"],
  assigned: ["in_progress", "blocked", "resolved"],
  in_progress: ["blocked", "resolved"],
  blocked: ["assigned", "in_progress", "resolved"],
  resolved: ["closed", "assigned"],
  closed: [],
};

export async function PATCH(request: NextRequest, context: RouteContext) {
  const auth = await requireUserId();
  if (!auth.userId) {
    return auth.response ?? NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { ticketId } = await context.params;
  const body = await request.json().catch(() => ({}));
  const parsed = updateTicketStatusSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payload", details: parsed.error.flatten() }, { status: 400 });
  }

  const ticket = await db.maintenanceTicket.findUnique({
    where: { id: ticketId },
    select: {
      id: true,
      organizationId: true,
      status: true,
      title: true,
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

  if (ticket.status === parsed.data.status) {
    return NextResponse.json({ ticket: { ...ticket, status: ticket.status } });
  }

  const allowedTransitions = transitionMap[ticket.status] ?? [];
  if (!allowedTransitions.includes(parsed.data.status)) {
    return NextResponse.json(
      {
        error: `Invalid status transition from ${ticket.status} to ${parsed.data.status}`,
      },
      { status: 400 }
    );
  }

  const updatedTicket = await db.maintenanceTicket.update({
    where: { id: ticket.id },
    data: {
      status: parsed.data.status,
    },
    select: {
      id: true,
      title: true,
      status: true,
      updatedAt: true,
    },
  });

  await db.auditLog.create({
    data: {
      organizationId: ticket.organizationId,
      actorUserId: auth.userId,
      action: "ticket.status.updated",
      entityType: "ticket",
      entityId: ticket.id,
      metadataJson: {
        source: "api.v1.tickets.status",
        fromStatus: ticket.status,
        toStatus: parsed.data.status,
      },
    },
  });

  return NextResponse.json({ ticket: updatedTicket });
}
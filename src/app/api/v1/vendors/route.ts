import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { getOrganizationAccess } from "@/lib/auth/organization-access";
import { requireUserId } from "@/lib/auth/session";
import { db } from "@/lib/db";

const createVendorSchema = z.object({
  organizationId: z.string().uuid(),
  name: z.string().min(2).max(120),
  email: z.string().email().max(320).optional(),
  phone: z.string().max(30).optional(),
  specialty: z.string().max(120).optional(),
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

  const access = await getOrganizationAccess(auth.userId, organizationId, "vendor.read");
  if (!access.ok) {
    const status = access.reason === "forbidden" ? 403 : 404;
    const error = access.reason === "forbidden" ? "Forbidden" : "Organization not found";
    return NextResponse.json({ error }, { status });
  }

  const vendors = await db.vendor.findMany({
    where: { organizationId },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      specialty: true,
      createdAt: true,
    },
    orderBy: {
      createdAt: "desc",
    },
  });

  return NextResponse.json({ vendors });
}

export async function POST(request: NextRequest) {
  const auth = await requireUserId();
  if (!auth.userId) {
    return auth.response ?? NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const parsed = createVendorSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payload", details: parsed.error.flatten() }, { status: 400 });
  }

  const access = await getOrganizationAccess(auth.userId, parsed.data.organizationId, "vendor.write");
  if (!access.ok) {
    const status = access.reason === "forbidden" ? 403 : 404;
    const error = access.reason === "forbidden" ? "Forbidden" : "Organization not found";
    return NextResponse.json({ error }, { status });
  }

  const vendor = await db.vendor.create({
    data: {
      organizationId: parsed.data.organizationId,
      name: parsed.data.name,
      email: parsed.data.email,
      phone: parsed.data.phone,
      specialty: parsed.data.specialty,
    },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      specialty: true,
      createdAt: true,
    },
  });

  await db.auditLog.create({
    data: {
      organizationId: parsed.data.organizationId,
      actorUserId: auth.userId,
      action: "vendor.created",
      entityType: "vendor",
      entityId: vendor.id,
      metadataJson: {
        source: "api.v1.vendors.create",
      },
    },
  });

  return NextResponse.json({ vendor }, { status: 201 });
}
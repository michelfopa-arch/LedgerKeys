import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { requireUserId } from "@/lib/auth/session";
import { getOrganizationAccess } from "@/lib/auth/organization-access";
import { db } from "@/lib/db";

const createPropertySchema = z.object({
  organizationId: z.string().uuid(),
  name: z.string().min(2).max(120),
  addressLine1: z.string().min(2).max(200),
  addressLine2: z.string().max(200).optional(),
  city: z.string().min(2).max(120),
  stateRegion: z.string().min(2).max(120),
  postalCode: z.string().min(2).max(20),
  countryCode: z.string().length(2),
  totalUnits: z.number().int().positive().default(1),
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

  const access = await getOrganizationAccess(auth.userId, organizationId, "property.read");
  if (!access.ok) {
    const status = access.reason === "forbidden" ? 403 : 404;
    const error = access.reason === "forbidden" ? "Forbidden" : "Organization not found";
    return NextResponse.json({ error }, { status });
  }

  const properties = await db.property.findMany({
    where: { organizationId },
    select: {
      id: true,
      name: true,
      city: true,
      stateRegion: true,
      countryCode: true,
      totalUnits: true,
      createdAt: true,
      _count: {
        select: { units: true },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ properties });
}

export async function POST(request: NextRequest) {
  const auth = await requireUserId();
  if (!auth.userId) {
    return auth.response ?? NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const parsed = createPropertySchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payload", details: parsed.error.flatten() }, { status: 400 });
  }

  const access = await getOrganizationAccess(auth.userId, parsed.data.organizationId, "property.write");
  if (!access.ok) {
    const status = access.reason === "forbidden" ? 403 : 404;
    const error = access.reason === "forbidden" ? "Forbidden" : "Organization not found";
    return NextResponse.json({ error }, { status });
  }

  const property = await db.property.create({
    data: {
      organizationId: parsed.data.organizationId,
      name: parsed.data.name,
      addressLine1: parsed.data.addressLine1,
      addressLine2: parsed.data.addressLine2,
      city: parsed.data.city,
      stateRegion: parsed.data.stateRegion,
      postalCode: parsed.data.postalCode,
      countryCode: parsed.data.countryCode.toUpperCase(),
      totalUnits: parsed.data.totalUnits,
      createdByUserId: auth.userId,
    },
    select: {
      id: true,
      name: true,
      city: true,
      stateRegion: true,
      countryCode: true,
      totalUnits: true,
      createdAt: true,
    },
  });

  await db.auditLog.create({
    data: {
      organizationId: parsed.data.organizationId,
      actorUserId: auth.userId,
      action: "property.created",
      entityType: "property",
      entityId: property.id,
      metadataJson: {
        source: "api.v1.properties.create",
      },
    },
  });

  return NextResponse.json({ property }, { status: 201 });
}

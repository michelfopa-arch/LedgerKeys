import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { getOrganizationAccess } from "@/lib/auth/organization-access";
import { requireUserId } from "@/lib/auth/session";
import { db } from "@/lib/db";

const createUnitSchema = z.object({
  unitNumber: z.string().min(1).max(30),
  bedrooms: z.number().int().min(0).max(20).optional(),
  bathrooms: z.number().min(0).max(20).optional(),
  squareFeet: z.number().int().min(0).optional(),
  status: z.enum(["available", "occupied", "maintenance", "offline"]).default("available"),
});

type RouteContext = {
  params: Promise<{
    propertyId: string;
  }>;
};

async function getPropertyForAccess(propertyId: string) {
  return db.property.findUnique({
    where: { id: propertyId },
    select: {
      id: true,
      organizationId: true,
      name: true,
    },
  });
}

export async function GET(_: NextRequest, context: RouteContext) {
  const auth = await requireUserId();
  if (!auth.userId) {
    return auth.response ?? NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { propertyId } = await context.params;
  const property = await getPropertyForAccess(propertyId);

  if (!property) {
    return NextResponse.json({ error: "Property not found" }, { status: 404 });
  }

  const access = await getOrganizationAccess(auth.userId, property.organizationId, "property.read");
  if (!access.ok) {
    const status = access.reason === "forbidden" ? 403 : 404;
    const error = access.reason === "forbidden" ? "Forbidden" : "Organization not found";
    return NextResponse.json({ error }, { status });
  }

  const units = await db.unit.findMany({
    where: { propertyId },
    select: {
      id: true,
      unitNumber: true,
      bedrooms: true,
      bathrooms: true,
      squareFeet: true,
      status: true,
      createdAt: true,
    },
    orderBy: {
      unitNumber: "asc",
    },
  });

  return NextResponse.json({ property: { id: property.id, name: property.name }, units });
}

export async function POST(request: NextRequest, context: RouteContext) {
  const auth = await requireUserId();
  if (!auth.userId) {
    return auth.response ?? NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { propertyId } = await context.params;
  const property = await getPropertyForAccess(propertyId);

  if (!property) {
    return NextResponse.json({ error: "Property not found" }, { status: 404 });
  }

  const access = await getOrganizationAccess(auth.userId, property.organizationId, "property.write");
  if (!access.ok) {
    const status = access.reason === "forbidden" ? 403 : 404;
    const error = access.reason === "forbidden" ? "Forbidden" : "Organization not found";
    return NextResponse.json({ error }, { status });
  }

  const body = await request.json();
  const parsed = createUnitSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payload", details: parsed.error.flatten() }, { status: 400 });
  }

  const unit = await db.unit.create({
    data: {
      organizationId: property.organizationId,
      propertyId,
      unitNumber: parsed.data.unitNumber,
      bedrooms: parsed.data.bedrooms,
      bathrooms: parsed.data.bathrooms,
      squareFeet: parsed.data.squareFeet,
      status: parsed.data.status,
    },
    select: {
      id: true,
      unitNumber: true,
      bedrooms: true,
      bathrooms: true,
      squareFeet: true,
      status: true,
      createdAt: true,
    },
  });

  await db.auditLog.create({
    data: {
      organizationId: property.organizationId,
      actorUserId: auth.userId,
      action: "unit.created",
      entityType: "unit",
      entityId: unit.id,
      metadataJson: {
        source: "api.v1.properties.units.create",
        propertyId,
      },
    },
  });

  return NextResponse.json({ unit }, { status: 201 });
}

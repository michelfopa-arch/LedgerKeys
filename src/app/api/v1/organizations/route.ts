import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { Prisma } from "@prisma/client";

import { requireUserId } from "@/lib/auth/session";
import { db } from "@/lib/db";

const createOrganizationSchema = z.object({
  name: z.string().min(2).max(120),
  slug: z
    .string()
    .min(2)
    .max(80)
    .regex(/^[a-z0-9-]+$/, "Slug must be lowercase letters, numbers, and hyphens only"),
});

export async function GET() {
  const auth = await requireUserId();
  if (!auth.userId) {
    return auth.response ?? NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const organizations = await db.organizationMembership.findMany({
    where: {
      userId: auth.userId,
      status: "active",
    },
    select: {
      role: true,
      organization: {
        select: {
          id: true,
          name: true,
          slug: true,
          planTier: true,
          createdAt: true,
        },
      },
    },
    orderBy: {
      organization: {
        createdAt: "asc",
      },
    },
  });

  return NextResponse.json({ organizations });
}

export async function POST(request: NextRequest) {
  const auth = await requireUserId();
  if (!auth.userId) {
    return auth.response ?? NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const parsed = createOrganizationSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payload", details: parsed.error.flatten() }, { status: 400 });
  }

  const existing = await db.organization.findUnique({
    where: { slug: parsed.data.slug },
    select: { id: true },
  });

  if (existing) {
    return NextResponse.json({ error: "Organization slug already exists" }, { status: 409 });
  }

  const organization = await db.$transaction(async (tx: Prisma.TransactionClient) => {
    const user = await tx.user.upsert({
      where: { id: auth.userId },
      update: {},
      create: {
        id: auth.userId,
        email: `pending-${auth.userId}@example.local`,
      },
      select: { id: true },
    });

    const created = await tx.organization.create({
      data: {
        name: parsed.data.name,
        slug: parsed.data.slug,
        ownerUserId: user.id,
        memberships: {
          create: {
            userId: user.id,
            role: "organization_owner",
            status: "active",
          },
        },
      },
      select: {
        id: true,
        name: true,
        slug: true,
        planTier: true,
      },
    });

    await tx.auditLog.create({
      data: {
        organizationId: created.id,
        actorUserId: user.id,
        action: "organization.created",
        entityType: "organization",
        entityId: created.id,
        metadataJson: {
          source: "api.v1.organizations.create",
        },
      },
    });

    return created;
  });

  return NextResponse.json({ organization }, { status: 201 });
}

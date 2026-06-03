import { NextRequest, NextResponse } from "next/server";

import { getOrganizationAccess } from "@/lib/auth/organization-access";
import { requireUserId } from "@/lib/auth/session";
import { db } from "@/lib/db";

export async function GET(request: NextRequest) {
  const auth = await requireUserId();
  if (!auth.userId) {
    return auth.response ?? NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const organizationId = request.nextUrl.searchParams.get("organizationId");
  if (!organizationId) {
    return NextResponse.json({ error: "organizationId is required" }, { status: 400 });
  }

  const access = await getOrganizationAccess(auth.userId, organizationId, "invoice.read");
  if (!access.ok) {
    const status = access.reason === "forbidden" ? 403 : 404;
    const error = access.reason === "forbidden" ? "Forbidden" : "Organization not found";
    return NextResponse.json({ error }, { status });
  }

  const page = Math.max(1, Number(request.nextUrl.searchParams.get("page") ?? "1") || 1);
  const pageSize = Math.min(50, Math.max(1, Number(request.nextUrl.searchParams.get("pageSize") ?? "10") || 10));
  const sortByParam = request.nextUrl.searchParams.get("sortBy") ?? "createdAt";
  const sortDirParam = request.nextUrl.searchParams.get("sortDir") ?? "desc";
  const sortBy = ["createdAt", "dueDate", "status", "totalAmount"].includes(sortByParam) ? sortByParam : "createdAt";
  const sortDir = sortDirParam === "asc" ? "asc" : "desc";

  const where = { organizationId };
  const total = await db.invoice.count({ where });

  const invoices = await db.invoice.findMany({
    where,
    select: {
      id: true,
      status: true,
      periodStart: true,
      periodEnd: true,
      dueDate: true,
      totalAmount: true,
      createdAt: true,
      lease: {
        select: {
          id: true,
          tenant: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
            },
          },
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
    invoices,
    pagination: {
      page,
      pageSize,
      total,
      pageCount: Math.max(1, Math.ceil(total / pageSize)),
    },
  });
}
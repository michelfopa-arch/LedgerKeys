import { NextRequest, NextResponse } from "next/server";

import { getOrganizationAccess } from "@/lib/auth/organization-access";
import { requireUserId } from "@/lib/auth/session";
import { db } from "@/lib/db";

function toNumber(value: unknown) {
  if (typeof value === "number") {
    return value;
  }

  if (typeof value === "string") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }

  if (value && typeof value === "object" && "toString" in value) {
    const parsed = Number(String(value));
    return Number.isFinite(parsed) ? parsed : 0;
  }

  return 0;
}

function roundCurrency(value: number) {
  return Math.round(value * 100) / 100;
}

function getAgingBucket(daysPastDue: number) {
  if (daysPastDue <= 0) {
    return "current";
  }
  if (daysPastDue <= 30) {
    return "oneToThirty";
  }
  if (daysPastDue <= 60) {
    return "thirtyOneToSixty";
  }
  if (daysPastDue <= 90) {
    return "sixtyOneToNinety";
  }

  return "overNinety";
}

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

  const [payments, invoices] = await Promise.all([
    db.payment.findMany({
      where: { organizationId },
      select: {
        id: true,
        amount: true,
        paidAt: true,
        createdAt: true,
        invoice: {
          select: {
            id: true,
            dueDate: true,
            totalAmount: true,
            status: true,
            lease: {
              select: {
                tenant: {
                  select: {
                    firstName: true,
                    lastName: true,
                  },
                },
                unit: {
                  select: {
                    unitNumber: true,
                    property: {
                      select: {
                        name: true,
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
      take: 100,
    }),
    db.invoice.findMany({
      where: { organizationId },
      select: {
        id: true,
        dueDate: true,
        totalAmount: true,
        status: true,
        payments: {
          select: {
            amount: true,
          },
        },
      },
    }),
  ]);

  const now = new Date();
  const summary = {
    totalBilled: 0,
    totalPaid: 0,
    totalOutstanding: 0,
    aging: {
      current: 0,
      oneToThirty: 0,
      thirtyOneToSixty: 0,
      sixtyOneToNinety: 0,
      overNinety: 0,
    },
  };

  for (const invoice of invoices) {
    const billed = toNumber(invoice.totalAmount);
    const paidForInvoice = invoice.payments.reduce((acc, payment) => acc + toNumber(payment.amount), 0);
    const outstanding = roundCurrency(Math.max(0, billed - paidForInvoice));

    summary.totalBilled += billed;
    summary.totalPaid += paidForInvoice;
    summary.totalOutstanding += outstanding;

    if (outstanding > 0) {
      const daysPastDue = Math.floor((now.getTime() - invoice.dueDate.getTime()) / 86_400_000);
      const bucket = getAgingBucket(daysPastDue);
      summary.aging[bucket] += outstanding;
    }
  }

  summary.totalBilled = roundCurrency(summary.totalBilled);
  summary.totalPaid = roundCurrency(summary.totalPaid);
  summary.totalOutstanding = roundCurrency(summary.totalOutstanding);
  summary.aging.current = roundCurrency(summary.aging.current);
  summary.aging.oneToThirty = roundCurrency(summary.aging.oneToThirty);
  summary.aging.thirtyOneToSixty = roundCurrency(summary.aging.thirtyOneToSixty);
  summary.aging.sixtyOneToNinety = roundCurrency(summary.aging.sixtyOneToNinety);
  summary.aging.overNinety = roundCurrency(summary.aging.overNinety);

  return NextResponse.json({ payments, summary });
}
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { getOrganizationAccess } from "@/lib/auth/organization-access";
import { requireUserId } from "@/lib/auth/session";
import { db } from "@/lib/db";

const recordPaymentSchema = z.object({
  amount: z.number().positive().max(1000000).optional(),
  paidAt: z.string().datetime().optional(),
  stripePaymentIntentId: z.string().min(5).max(255).optional(),
});

type RouteContext = {
  params: Promise<{
    invoiceId: string;
  }>;
};

function roundCurrency(value: number) {
  return Math.round(value * 100) / 100;
}

export async function POST(request: NextRequest, context: RouteContext) {
  const auth = await requireUserId();
  if (!auth.userId) {
    return auth.response ?? NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { invoiceId } = await context.params;
  const body = await request.json().catch(() => ({}));
  const parsed = recordPaymentSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payload", details: parsed.error.flatten() }, { status: 400 });
  }

  const invoice = await db.invoice.findUnique({
    where: { id: invoiceId },
    select: {
      id: true,
      organizationId: true,
      status: true,
      totalAmount: true,
    },
  });

  if (!invoice) {
    return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
  }

  const access = await getOrganizationAccess(auth.userId, invoice.organizationId, "invoice.write");
  if (!access.ok) {
    const status = access.reason === "forbidden" ? 403 : 404;
    const error = access.reason === "forbidden" ? "Forbidden" : "Organization not found";
    return NextResponse.json({ error }, { status });
  }

  if (invoice.status === "paid") {
    return NextResponse.json({ error: "Invoice is already paid" }, { status: 409 });
  }

  const aggregate = await db.payment.aggregate({
    where: { invoiceId: invoice.id },
    _sum: {
      amount: true,
    },
  });

  const totalAmount = Number(invoice.totalAmount.toString());
  const paidSoFar = Number(aggregate._sum.amount?.toString() ?? "0");
  const remainingAmount = roundCurrency(totalAmount - paidSoFar);

  if (remainingAmount <= 0) {
    return NextResponse.json({ error: "No outstanding balance" }, { status: 409 });
  }

  const amountToRecord = roundCurrency(parsed.data.amount ?? remainingAmount);
  if (amountToRecord <= 0 || amountToRecord > remainingAmount) {
    return NextResponse.json({ error: "Payment amount exceeds outstanding balance" }, { status: 400 });
  }

  const paidAt = parsed.data.paidAt ? new Date(parsed.data.paidAt) : new Date();
  if (Number.isNaN(paidAt.getTime())) {
    return NextResponse.json({ error: "Invalid paidAt" }, { status: 400 });
  }

  const { payment, invoiceStatus } = await db.$transaction(async (tx) => {
    const createdPayment = await tx.payment.create({
      data: {
        organizationId: invoice.organizationId,
        invoiceId: invoice.id,
        amount: amountToRecord,
        paidAt,
        stripePaymentIntentId: parsed.data.stripePaymentIntentId,
      },
      select: {
        id: true,
        amount: true,
        paidAt: true,
        createdAt: true,
      },
    });

    const nextPaidTotal = roundCurrency(paidSoFar + amountToRecord);
    const nextStatus = nextPaidTotal >= totalAmount ? "paid" : "partial";

    await tx.invoice.update({
      where: { id: invoice.id },
      data: { status: nextStatus },
    });

    await tx.auditLog.create({
      data: {
        organizationId: invoice.organizationId,
        actorUserId: auth.userId,
        action: "payment.recorded",
        entityType: "payment",
        entityId: createdPayment.id,
        metadataJson: {
          source: "api.v1.invoices.pay",
          invoiceId: invoice.id,
          amount: amountToRecord,
          invoiceStatus: nextStatus,
        },
      },
    });

    return { payment: createdPayment, invoiceStatus: nextStatus };
  });

  return NextResponse.json({ payment, invoice: { id: invoice.id, status: invoiceStatus } }, { status: 201 });
}
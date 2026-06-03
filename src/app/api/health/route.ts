import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    status: "ok",
    service: "property-management-saas",
    timestamp: new Date().toISOString(),
  });
}

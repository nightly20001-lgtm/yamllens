import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const body = await req.json();
  // pass-through: most concepts just hand the input straight to MiMo
  return NextResponse.json({ input: body.input, processed: null });
}

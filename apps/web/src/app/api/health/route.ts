import { NextResponse } from 'next/server';

const SERVICE_VERSION = '0.1.0';

export async function GET(): Promise<NextResponse> {
  return NextResponse.json({
    status: 'ok',
    service: 'web',
    version: SERVICE_VERSION,
    timestamp: new Date().toISOString(),
  });
}

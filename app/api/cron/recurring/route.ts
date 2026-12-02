import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { syncRecurringExpensesForUser } from '@/lib/recurring-sync'

export const runtime = 'nodejs'

export async function GET(request: Request) {
  const auth = request.headers.get('authorization')
  if (!process.env.CRON_SECRET || auth !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const users = await prisma.user.findMany({ select: { id: true } })
  let created = 0
  for (const user of users) created += await syncRecurringExpensesForUser(user.id)
  return NextResponse.json({ success: true, users: users.length, created })
}

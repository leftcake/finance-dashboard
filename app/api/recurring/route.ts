import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getSessionUserIdFromCookies, unauthorized } from '@/lib/session'
export const runtime = 'nodejs'

export async function GET() { const userId = await getSessionUserIdFromCookies(); if (!userId) return unauthorized(); return NextResponse.json(await prisma.recurringExpense.findMany({ where: { userId }, orderBy: { createdAt: 'desc' } })) }
export async function POST(request: Request) {
  const userId = await getSessionUserIdFromCookies(); if (!userId) return unauthorized()
  const { id, name, amount, category, day, active } = await request.json()
  if (!name?.trim() || Number(amount) <= 0 || !['income', 'expense', 'savings'].includes(category) || Number(day) < 1 || Number(day) > 31) return NextResponse.json({ error: 'Invalid recurring entry' }, { status: 400 })
  const data = { name: name.trim(), amount: Number(amount), category, day: Number(day), active: active !== false }
  const item = id ? await prisma.recurringExpense.updateMany({ where: { id, userId }, data }) : await prisma.recurringExpense.create({ data: { ...data, userId } })
  return NextResponse.json(item, { status: id ? 200 : 201 })
}
export async function DELETE(request: Request) { const userId = await getSessionUserIdFromCookies(); if (!userId) return unauthorized(); const id = new URL(request.url).searchParams.get('id'); if (!id) return NextResponse.json({ error: 'ID required' }, { status: 400 }); await prisma.recurringExpense.deleteMany({ where: { id, userId } }); return NextResponse.json({ success: true }) }

import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getSessionUserIdFromCookies, unauthorized } from '@/lib/session'
export const runtime = 'nodejs'

export async function GET() {
  const userId = await getSessionUserIdFromCookies(); if (!userId) return unauthorized()
  return NextResponse.json(await prisma.budget.findMany({ where: { userId }, orderBy: { month: 'desc' } }))
}
export async function POST(request: Request) {
  const userId = await getSessionUserIdFromCookies(); if (!userId) return unauthorized()
  const { month, category, amount } = await request.json()
  if (!/^\d{4}-\d{2}$/.test(month) || !['income', 'expense', 'savings'].includes(category) || !Number.isFinite(Number(amount)) || Number(amount) <= 0) return NextResponse.json({ error: 'Invalid budget' }, { status: 400 })
  const budget = await prisma.budget.upsert({ where: { userId_month_category: { userId, month, category } }, update: { amount: Number(amount) }, create: { userId, month, category, amount: Number(amount) } })
  return NextResponse.json(budget, { status: 201 })
}
export async function DELETE(request: Request) {
  const userId = await getSessionUserIdFromCookies(); if (!userId) return unauthorized()
  const id = new URL(request.url).searchParams.get('id'); if (!id) return NextResponse.json({ error: 'Budget ID required' }, { status: 400 })
  await prisma.budget.deleteMany({ where: { id, userId } }); return NextResponse.json({ success: true })
}

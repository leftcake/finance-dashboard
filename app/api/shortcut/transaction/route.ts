import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export const runtime = 'nodejs'

type ShortcutCategory = 'expense' | 'savings'

export async function POST(request: Request) {
  const authorization = request.headers.get('authorization') ?? ''
  const token = authorization.startsWith('Bearer ')
    ? authorization.slice('Bearer '.length).trim()
    : ''

  if (!token) return NextResponse.json({ error: 'Missing shortcut token' }, { status: 401 })

  const user = await prisma.user.findUnique({ where: { shortcutToken: token } })
  if (!user) return NextResponse.json({ error: 'Invalid shortcut token' }, { status: 401 })

  const body = await request.json().catch(() => ({}))
  const amount = Number(body.amount)
  const category = body.category as ShortcutCategory
  const date = typeof body.date === 'string' && body.date ? body.date : new Date().toISOString().slice(0, 10)
  const description = typeof body.description === 'string' && body.description.trim()
    ? body.description.trim()
    : category === 'savings' ? '快捷指令储蓄' : '快捷指令支出'

  if (!Number.isFinite(amount) || amount <= 0) {
    return NextResponse.json({ error: 'Amount must be greater than zero' }, { status: 400 })
  }
  if (category !== 'expense' && category !== 'savings') {
    return NextResponse.json({ error: 'Category must be expense or savings' }, { status: 400 })
  }

  const transaction = await prisma.transaction.create({
    data: {
      userId: user.id,
      date: new Date(date),
      description,
      category,
      amount,
      isInvestment: false,
    },
  })

  return NextResponse.json({ success: true, transaction }, { status: 201 })
}

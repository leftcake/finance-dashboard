import { randomBytes } from 'crypto'
import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getSessionUserIdFromCookies, unauthorized } from '@/lib/session'

export const runtime = 'nodejs'

export async function POST() {
  const userId = await getSessionUserIdFromCookies()
  if (!userId) return unauthorized()

  const shortcutToken = randomBytes(32).toString('base64url')
  await prisma.user.update({ where: { id: userId }, data: { shortcutToken } })
  return NextResponse.json({ shortcutToken })
}

export async function DELETE() {
  const userId = await getSessionUserIdFromCookies()
  if (!userId) return unauthorized()

  await prisma.user.update({ where: { id: userId }, data: { shortcutToken: null } })
  return NextResponse.json({ success: true })
}

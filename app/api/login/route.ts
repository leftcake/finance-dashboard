import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import bcrypt from 'bcryptjs'
import { attachSessionCookie, createUserSession } from '@/lib/session'

const isDatabaseConnectionError = (error: unknown) => {
  const message = error instanceof Error ? error.message : String(error)
  return (
    message.includes('PrismaClientInitializationError') ||
    message.includes("Can't reach database server") ||
    message.includes('P1001') ||
    message.includes('P1008') ||
    message.includes('P1017')
  )
}

async function findUserWithRetry(email: string) {
  let lastError: unknown

  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      return await prisma.user.findUnique({
        where: { email },
        select: { id: true, email: true, password: true, username: true, name: true },
      })
    } catch (error) {
      lastError = error
      if (!isDatabaseConnectionError(error) || attempt === 1) throw error
      await new Promise((resolve) => setTimeout(resolve, 250))
    }
  }

  throw lastError
}

export async function POST(request: Request) {
  try {
    const { email, password } = await request.json()

    if (!email || !password) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      )
    }

    // 查找用户
    const user = await findUserWithRetry(email)

    if (!user || !user.password) {
      return NextResponse.json(
        { error: 'Invalid email or password' },
        { status: 401 }
      )
    }

    // 验证密码
    const isValid = await bcrypt.compare(password, user.password)

    if (!isValid) {
      return NextResponse.json(
        { error: 'Invalid email or password' },
        { status: 401 }
      )
    }

    const sessionToken = await createUserSession(user.id)
    const res = NextResponse.json({
      success: true,
      message: 'Login successful',
      user: {
        id: user.id,
        email: user.email,
        username: user.username,
        name: user.name,
      },
    })
    return attachSessionCookie(res, sessionToken)
  } catch (error) {
    console.error('Login error:', error)
    if (isDatabaseConnectionError(error)) {
      return NextResponse.json(
        { error: 'Database temporarily unavailable. Please try again shortly.' },
        { status: 503, headers: { 'Retry-After': '5' } }
      )
    }
    return NextResponse.json(
      { error: 'Something went wrong' },
      { status: 500 }
    )
  }
}

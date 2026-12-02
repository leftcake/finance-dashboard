import { prisma } from '@/lib/prisma'

function singaporeNowParts() {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Singapore',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  }).formatToParts(new Date())
  const get = (type: string) => Number(parts.find((part) => part.type === type)?.value)
  return { year: get('year'), month: get('month') - 1, day: get('day') }
}

export async function syncRecurringExpensesForUser(userId: string) {
  const { year, month } = singaporeNowParts()
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate()
  const recurring = await prisma.recurringExpense.findMany({ where: { userId, active: true } })
  let created = 0

  for (const item of recurring) {
    const recurringMonth = `${year}-${String(month + 1).padStart(2, '0')}`
    const day = Math.min(Math.max(item.day, 1), daysInMonth)
    const result = await prisma.transaction.upsert({
      where: {
        recurringExpenseId_recurringMonth: {
          recurringExpenseId: item.id,
          recurringMonth,
        },
      },
      update: {},
      create: {
          userId,
          date: new Date(Date.UTC(year, month, day)),
          description: item.name,
          category: item.category,
          amount: item.amount,
          isInvestment: false,
          recurringExpenseId: item.id,
          recurringMonth,
      },
    })
    if (result.createdAt.getTime() === result.updatedAt.getTime()) created += 1
  }
  return created
}

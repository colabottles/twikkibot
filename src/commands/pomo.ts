import { supabase } from '../lib/supabase'
import { BotContext } from '../types'

const now = () => new Date().toISOString()

interface Timer {
  id: string
  channel: string
  phase: 'work' | 'break'
  work_minutes: number
  break_minutes: number
  started_at: string
  phase_ends_at: string
  active: boolean
}

async function getActiveTimer(channel: string): Promise<Timer | null> {
  const { data } = await supabase
    .from('timers')
    .select('*')
    .eq('channel', channel)
    .eq('active', true)
    .limit(1)
  return data?.[0] ?? null
}

// !pomo start <work> <break> — start a pomodoro timer
export async function handlePomoStart(
  ctx: BotContext,
  args: string[],
  say: (msg: string) => Promise<unknown>
): Promise<string> {
  const { channel, username } = ctx

  const existing = await getActiveTimer(channel)
  if (existing) {
    const mins = getMinutesRemaining(existing)
    return `@${username} A timer is already running! ${mins} minute(s) left in ${existing.phase} phase. Use !pomo stop to cancel.`
  }

  const workMins = parseInt(args[0])
  const breakMins = parseInt(args[1])

  if (isNaN(workMins) || isNaN(breakMins) || workMins < 1 || breakMins < 1) {
    return `@${username} Usage: !pomo start <work minutes> <break minutes> — e.g. !pomo start 25 5`
  }

  const phaseEndsAt = new Date(Date.now() + workMins * 60 * 1000).toISOString()

  // Upsert — replace any old timer for this channel
  await supabase.from('timers').upsert({
    channel,
    phase: 'work',
    work_minutes: workMins,
    break_minutes: breakMins,
    started_at: now(),
    phase_ends_at: phaseEndsAt,
    active: true,
  }, { onConflict: 'channel' })

  schedulePomoTransitions(channel, workMins, breakMins, say)

  return `⏱️ Pomodoro started! ${workMins} min work → ${breakMins} min break. Let's get it! 💪`
}

// !pomo stop — cancel timer
export async function handlePomoStop(ctx: BotContext): Promise<string> {
  const { channel, username } = ctx

  const timer = await getActiveTimer(channel)
  if (!timer) return `@${username} No active timer to stop.`

  await supabase
    .from('timers')
    .update({ active: false })
    .eq('channel', channel)

  clearChannelTimeouts(channel)

  return `⏹️ Pomodoro stopped. Good work everyone!`
}

// !pomo — show time remaining
export async function handlePomoStatus(ctx: BotContext): Promise<string> {
  const { channel, username } = ctx

  const timer = await getActiveTimer(channel)
  if (!timer) return `@${username} No active timer. Use !pomo start <work> <break> to begin.`

  const mins = getMinutesRemaining(timer)
  const phase = timer.phase === 'work' ? '💪 Work' : '☕ Break'
  return `${phase} phase — ${mins} minute(s) remaining.`
}

function getMinutesRemaining(timer: Timer): number {
  const endsAt = new Date(timer.phase_ends_at).getTime()
  const remaining = Math.max(0, endsAt - Date.now())
  return Math.ceil(remaining / 60000)
}

// In-memory timer scheduling (cleared on bot restart, which is fine for local use)
const activeTimeouts: Map<string, NodeJS.Timeout[]> = new Map()

function clearChannelTimeouts(channel: string) {
  const timeouts = activeTimeouts.get(channel) ?? []
  timeouts.forEach(clearTimeout)
  activeTimeouts.set(channel, [])
}

export function schedulePomoTransitions(
  channel: string,
  workMins: number,
  breakMins: number,
  say: (msg: string) => Promise<unknown>
) {
  clearChannelTimeouts(channel)
  const timeouts: NodeJS.Timeout[] = []

  // Work phase ends
  const workT = setTimeout(async () => {
    const timer = await getActiveTimer(channel)
    if (!timer || timer.phase !== 'work') return

    const breakEndsAt = new Date(Date.now() + breakMins * 60 * 1000).toISOString()
    await supabase
      .from('timers')
      .update({ phase: 'break', phase_ends_at: breakEndsAt })
      .eq('channel', channel)

    await say(`☕ Work phase done! Take a ${breakMins} minute break — stretch, hydrate, breathe. You earned it!`)
  }, workMins * 60 * 1000)

  timeouts.push(workT)

  // Break phase ends
  const breakT = setTimeout(async () => {
    const timer = await getActiveTimer(channel)
    if (!timer || timer.phase !== 'break') return

    const workEndsAt = new Date(Date.now() + workMins * 60 * 1000).toISOString()
    await supabase
      .from('timers')
      .update({ phase: 'work', phase_ends_at: workEndsAt })
      .eq('channel', channel)

    await say(`💪 Break over! Back to work — ${workMins} minutes on the clock. Let's go! !pomo stop to end the session.`)

    // Schedule next cycle
    schedulePomoTransitions(channel, workMins, breakMins, say)
  }, (workMins + breakMins) * 60 * 1000)

  timeouts.push(breakT)
  activeTimeouts.set(channel, timeouts)
}
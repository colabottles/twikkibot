import { supabase } from '../lib/supabase'
import { BotContext, Task } from '../types'

const now = () => new Date().toISOString()

// Helper: get active task for a user
async function getActiveTask(channel: string, username: string): Promise<Task | null> {
  const { data } = await supabase
    .from('tasks')
    .select('*')
    .eq('channel', channel)
    .eq('username', username)
    .eq('status', 'active')
    .order('created_at', { ascending: false })
    .limit(1)
    .single()
  return data ?? null
}

// Helper: get backlog tasks ordered by position
async function getBacklog(channel: string, username: string): Promise<Task[]> {
  const { data } = await supabase
    .from('tasks')
    .select('*')
    .eq('channel', channel)
    .eq('username', username)
    .eq('status', 'backlog')
    .order('position', { ascending: true })
  return data ?? []
}

// Helper: get next backlog position (end of queue)
async function getNextPosition(channel: string, username: string): Promise<number> {
  const { data } = await supabase
    .from('tasks')
    .select('position')
    .eq('channel', channel)
    .eq('username', username)
    .eq('status', 'backlog')
    .order('position', { ascending: false })
    .limit(1)
  const row = data?.[0]
  return row ? row.position + 1 : 0
}

// Helper: promote first backlog task to active
async function promoteNextFromBacklog(channel: string, username: string): Promise<Task | null> {
  const backlog = await getBacklog(channel, username)
  if (backlog.length === 0) return null

  const next = backlog[0]
  await supabase
    .from('tasks')
    .update({ status: 'active', updated_at: now() })
    .eq('id', next.id)

  return next
}

// !task <text> — add/show task
// !task        — show current active task
export async function handleTask(ctx: BotContext, args: string[]): Promise<string> {
  const { channel, username } = ctx

  if (args.length === 0) {
    const task = await getActiveTask(channel, username)
    if (!task) return `@${username} You have no active task. Use !task <text> to add one.`
    return `@${username} Current task: ${task.text}`
  }

  const texts = args.join(' ').split(';').map(t => t.trim()).filter(Boolean)

  // Replace existing active task
  await supabase
    .from('tasks')
    .update({ status: 'removed', updated_at: now() })
    .eq('channel', channel)
    .eq('username', username)
    .eq('status', 'active')

  // First item becomes active, rest go to backlog
  const [first, ...rest] = texts

  await supabase.from('tasks').insert({
    channel, username, text: first, status: 'active', position: 0, created_at: now(), updated_at: now(),
  })

  for (let i = 0; i < rest.length; i++) {
    const pos = await getNextPosition(channel, username)
    await supabase.from('tasks').insert({
      channel, username, text: rest[i], status: 'backlog', position: pos, created_at: now(), updated_at: now(),
    })
  }

  if (texts.length === 1) return `@${username} Task added: ${first}`
  return `@${username} Task added: ${first} (+${rest.length} in backlog)`
}

// !later <text> — add to end of backlog (supports semicolons)
export async function handleLater(ctx: BotContext, args: string[]): Promise<string> {
  const { channel, username } = ctx
  if (args.length === 0) return `@${username} Usage: !later <task text>`

  const texts = args.join(' ').split(';').map(t => t.trim()).filter(Boolean)

  for (const text of texts) {
    const pos = await getNextPosition(channel, username)
    await supabase.from('tasks').insert({
      channel, username, text, status: 'backlog', position: pos, created_at: now(), updated_at: now(),
    })
  }

  if (texts.length === 1) return `@${username} Added to backlog: ${texts[0]}`
  return `@${username} Added ${texts.length} tasks to backlog.`
}

// !soon <text> — add to front of backlog (supports semicolons)
export async function handleSoon(ctx: BotContext, args: string[]): Promise<string> {
  const { channel, username } = ctx
  if (args.length === 0) return `@${username} Usage: !soon <task text>`

  const texts = args.join(' ').split(';').map(t => t.trim()).filter(Boolean)

  // Shift existing backlog positions to make room at the front
  const backlog = await getBacklog(channel, username)
  for (const task of backlog) {
    await supabase
      .from('tasks')
      .update({ position: task.position + texts.length, updated_at: now() })
      .eq('id', task.id)
  }

  // Insert new tasks at front
  for (let i = 0; i < texts.length; i++) {
    await supabase.from('tasks').insert({
      channel, username, text: texts[i], status: 'backlog', position: i, created_at: now(), updated_at: now(),
    })
  }

  if (texts.length === 1) return `@${username} Added to front of backlog: ${texts[0]}`
  return `@${username} Added ${texts.length} tasks to front of backlog.`
}

// !clear — broadcaster only, clears all tasks from the overlay
export async function handleClear(ctx: BotContext): Promise<string> {
  const { channel, username } = ctx
  if (username !== channel) return `@${username} Only the broadcaster can clear the task list.`

  await supabase
    .from('tasks')
    .update({ status: 'removed', updated_at: now() })
    .eq('channel', channel)
    .in('status', ['active', 'backlog', 'done'])

  return `🗑️ Task list cleared!`
}

// !done — mark current task done
// !done next — mark done and start next
// !done all — mark everything done
export async function handleDone(ctx: BotContext, args: string[]): Promise<string> {
  const { channel, username } = ctx
  const sub = args[0]?.toLowerCase()

  if (sub === 'all') {
    await supabase
      .from('tasks')
      .update({ status: 'done', updated_at: now() })
      .eq('channel', channel)
      .eq('username', username)
      .in('status', ['active', 'backlog'])
    return `@${username} All tasks marked as done! Great work! ✅`
  }

  const task = await getActiveTask(channel, username)
  if (!task) return `@${username} You have no active task to complete.`

  await supabase
    .from('tasks')
    .update({ status: 'done', updated_at: now() })
    .eq('id', task.id)

  if (sub === 'next') {
    const next = await promoteNextFromBacklog(channel, username)
    if (next) return `@${username} ✅ Done: ${task.text} — Next up: ${next.text}`
    return `@${username} ✅ Done: ${task.text} — No more tasks in backlog!`
  }

  return `@${username} Great work! Task completed: ${task.text} ✅`
}

// !remove — remove active task
// !remove all — remove everything
export async function handleRemove(ctx: BotContext, args: string[]): Promise<string> {
  const { channel, username } = ctx
  const sub = args[0]?.toLowerCase()

  if (sub === 'all') {
    await supabase
      .from('tasks')
      .update({ status: 'removed', updated_at: now() })
      .eq('channel', channel)
      .eq('username', username)
      .in('status', ['active', 'backlog'])
    return `@${username} All tasks removed.`
  }

  const task = await getActiveTask(channel, username)
  if (!task) return `@${username} You have no active task to remove.`

  await supabase
    .from('tasks')
    .update({ status: 'removed', updated_at: now() })
    .eq('id', task.id)

  return `@${username} Task removed: ${task.text}`
}

// !rename <text> — rename active task
export async function handleRename(ctx: BotContext, args: string[]): Promise<string> {
  const { channel, username } = ctx
  if (args.length === 0) return `@${username} Usage: !rename <new task text>`

  const task = await getActiveTask(channel, username)
  if (!task) return `@${username} You have no active task to rename.`

  const newText = args.join(' ')
  await supabase
    .from('tasks')
    .update({ text: newText, updated_at: now() })
    .eq('id', task.id)

  return `@${username} Task renamed to: ${newText}`
}

// !mydone — show total completed tasks
export async function handleMyDone(ctx: BotContext): Promise<string> {
  const { channel, username } = ctx

  const { count } = await supabase
    .from('tasks')
    .select('id', { count: 'exact', head: true })
    .eq('channel', channel)
    .eq('username', username)
    .eq('status', 'done')

  const total = count ?? 0
  return `@${username} You've completed ${total} task${total === 1 ? '' : 's'} total. Keep it up! 🎉`
}

// !ask task @user — see another user's active task
export async function handleAsk(ctx: BotContext, args: string[]): Promise<string> {
  const { channel } = ctx

  if (args[0]?.toLowerCase() !== 'task' || !args[1]) {
    return `@${ctx.username} Usage: !ask task @username`
  }

  const target = args[1].replace('@', '').toLowerCase()
  const task = await getActiveTask(channel, target)

  if (!task) return `@${ctx.username} ${target} has no active task right now.`
  return `@${ctx.username} ${target}'s current task: ${task.text}`
}
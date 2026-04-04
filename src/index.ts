import 'dotenv/config'
import { client } from './lib/twitch'
import {
  handleTask,
  handleDone,
  handleRemove,
  handleRename,
  handleMyDone,
  handleLater,
  handleSoon,
  handleAsk,
  handleClear,
} from './commands/tasks'
import {
  handlePomoStart,
  handlePomoStop,
  handlePomoStatus,
} from './commands/pomo'
import {
  handleHype,
  handleHydrate,
  handleStand,
  handleVibe,
  handleShoutout,
  handleBreak,
  startWellnessReminders,
} from './commands/wellness'
import { BotContext } from './types'

const recentMessages = new Set<string>()

client.connect().catch(console.error)

// client.on('connected', (addr, port) => {
//   console.log(`✅ Twikkibot connected to ${addr}:${port}`)
//   console.log(`📺 Watching channel: ${process.env.TWITCH_CHANNEL}`)

  const channel = `#${process.env.TWITCH_CHANNEL}`
  const say = (msg: string) => client.say(channel, msg)
  startWellnessReminders(process.env.TWITCH_CHANNEL!, say)

client.on('message', async (channel, userState, message, self) => {
  if (self) return

  const msgId = userState['id']
  if (msgId) {
    if (recentMessages.has(msgId)) return
    recentMessages.add(msgId)
    setTimeout(() => recentMessages.delete(msgId), 5000)
  }

  const normalizedChannel = channel.replace('#', '')
  const username = userState['display-name'] ?? userState.username ?? 'unknown'
  const trimmed = message.trim()

  if (!trimmed.startsWith('!')) return

  const [command, ...args] = trimmed.slice(1).toLowerCase().split(' ')

  const ctx: BotContext = {
    channel: normalizedChannel,
    username: username.toLowerCase(),
    userState,
  }

  const say = (msg: string) => client.say(channel, msg)
  let response: string | null = null

  try {
    switch (command) {
      case 'task':
        response = await handleTask(ctx, args)
        break
      case 'later':
        response = await handleLater(ctx, args)
        break
      case 'soon':
        response = await handleSoon(ctx, args)
        break
      case 'done':
        response = await handleDone(ctx, args)
        break
      case 'remove':
        response = await handleRemove(ctx, args)
        break
      case 'rename':
        response = await handleRename(ctx, args)
        break
      case 'mydone':
        response = await handleMyDone(ctx)
        break
      case 'ask':
        response = await handleAsk(ctx, args)
        break
      case 'clear':
        response = await handleClear(ctx)
        break
      case 'pomo':
        if (args[0] === 'start') {
          response = await handlePomoStart(ctx, args.slice(1), say)
        } else if (args[0] === 'stop') {
          response = await handlePomoStop(ctx)
        } else {
          response = await handlePomoStatus(ctx)
        }
        break
      case 'hype':
        response = await handleHype(ctx)
        break
      case 'hydrate':
        response = await handleHydrate()
        break
      case 'stand':
        response = await handleStand()
        break
      case 'vibe':
        response = await handleVibe()
        break
      case 'shoutout':
        response = await handleShoutout(ctx, args)
        break
      case 'break':
        response = await handleBreak(ctx, args)
        break
      case 'twikki':
      case 'help':
        response = `Task: !task | !later | !soon | !done | !done next | !done all | !remove | !rename | !mydone | !clear | !ask task @user — Timer: !pomo start <work> <break> | !pomo | !pomo stop — Wellness: !hype | !hydrate | !stand | !vibe | !shoutout <msg> | !break <mins>`
        break
    }

    if (response) {
      await client.say(channel, response)
    }
  } catch (err) {
    console.error(`Error handling command !${command}:`, err)
  }
})

client.on('disconnected', (reason) => {
  console.warn(`⚠️ Twikkibot disconnected: ${reason}`)
})
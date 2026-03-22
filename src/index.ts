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
} from './commands/tasks'
import {
  handlePomoStart,
  handlePomoStop,
  handlePomoStatus,
} from './commands/pomo'
import { BotContext } from './types'

client.connect().catch(console.error)

client.on('connected', (addr, port) => {
  console.log(`✅ Twikkibot connected to ${addr}:${port}`)
  console.log(`📺 Watching channel: ${process.env.TWITCH_CHANNEL}`)
})

client.on('message', async (channel, userState, message, self) => {
  if (self) return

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

  // say() helper so pomo can announce to chat independently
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
      case 'pomo':
        if (args[0] === 'start') {
          response = await handlePomoStart(ctx, args.slice(1), say)
        } else if (args[0] === 'stop') {
          response = await handlePomoStop(ctx)
        } else {
          response = await handlePomoStatus(ctx)
        }
        break
      case 'twikki':
      case 'help':
        response = `Task commands: !task <text> | !later <text> | !soon <text> | !done | !done next | !done all | !remove | !remove all | !rename <text> | !mydone | !ask task @user — Timer: !pomo start <work> <break> | !pomo | !pomo stop`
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
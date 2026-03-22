import tmi from 'tmi.js'

const username = process.env.TWITCH_USERNAME!
const channel = process.env.TWITCH_CHANNEL!
const accessToken = process.env.TWITCH_ACCESS_TOKEN!

if (!username || !channel || !accessToken) {
  throw new Error('Missing Twitch environment variables')
}

export const client = new tmi.Client({
  options: { debug: true },
  identity: {
    username,
    password: `oauth:${accessToken}`,
  },
  channels: [channel],
})
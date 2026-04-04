import { BotContext } from '../types'

const ENCOURAGEMENT = [
  "You're doing amazing! Keep going! 💪🏻",
  "Every task completed is progress. You've got this! 🌟",
  "Look at you, getting things done! Incredible work! 🎉",
  "You're crushing it today! Keep that momentum going! 🚀",
  "Small steps lead to big wins. You're on your way! ✨",
  "Proud of the work you're putting in today! 👏🏻",
  "You showed up and that's half the battle. Now finish strong! 💥",
  "Progress over perfection. You're doing great! 🌱",
  "You got this. For every hurdle you face, there is a hurdle to knock down! 👊🏻"
]

const HYDRATION = [
  "💧 Hey chat! Time to drink some water. Hydration is productivity!",
  "💧 Friendly reminder: have you had water recently? Go drink some now!",
  "💧 Water break! Your brain works better when hydrated. Drink up!",
  "💧 Stop and drink water. Right now. Your future self thanks you!",
  "💧 Hydration check! If you haven't had water in a while, now's the time.",
  "💧 Need some liquid refreshment? Time to go grab yourself something cool and refreshing!",
]

const STRETCHES = [
  "🧘 Stand up and stretch! Roll your shoulders, touch your toes, take a breath.",
  "🧘 Time to stand! Your body needs a break from sitting. 30 seconds is all it takes.",
  "🧘 Stretch break! Stand up, reach for the sky, shake it out. You deserve it!",
  "🧘 Get up and move for a moment! Your back will thank you later.",
  "🧘 Quick stretch reminder! Roll your neck, stretch your wrists, stand tall.",
  "🧘 Do you have a standing desk? Time to raise it up and get up and stretch!.",
]

const VIBES = [
  "\"The secret of getting ahead is getting started.\" — Mark Twain",
  "\"It always seems impossible until it's done.\" — Nelson Mandela",
  "\"The only way to do great work is to love what you do.\" — Steve Jobs",
  "\"Believe you can and you're halfway there.\" — Theodore Roosevelt",
  "\"Everything you can imagine is real.\" — Pablo Picasso",
  "\"Never be limited by other people’s limited imaginations.\" — Dr. Mae Jemison",
  "\"If you have no confidence in self, you are twice defeated in the race of life.\" — Marcus Garvey",
  "\"I'm always interested in learning something new.\" — Katherine Johnson",
  "\"Believe in your worth and your abilities.\" — Dorothy Vaughan",
  "\"Never stop learning; every new concept expands your capacity to solve tomorrow’s problems.\" — Mary L. Jackson",
  "\"Keep on, keepin' on.\" — Todd Libby",
]

function random<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]
}

// !hype — random encouragement
export async function handleHype(ctx: BotContext): Promise<string> {
  return random(ENCOURAGEMENT)
}

// !hydrate — hydration reminder
export async function handleHydrate(): Promise<string> {
  return random(HYDRATION)
}

// !stand — stretch reminder
export async function handleStand(): Promise<string> {
  return random(STRETCHES)
}

// !vibe — motivational quote
export async function handleVibe(): Promise<string> {
  return random(VIBES)
}

// !shoutout <message> — broadcaster only custom message
export async function handleShoutout(ctx: BotContext, args: string[]): Promise<string | null> {
  const { username, channel } = ctx
  if (username !== channel) return null // broadcaster only
  if (args.length === 0) return `@${username} Usage: !shoutout <message>`
  return `📣 ${args.join(' ')}`
}

// !break <minutes> — broadcaster only break announcement
export async function handleBreak(ctx: BotContext, args: string[]): Promise<string | null> {
  const { username, channel } = ctx
  if (username !== channel) return null // broadcaster only
  const mins = parseInt(args[0])
  if (isNaN(mins) || mins < 1) return `@${username} Usage: !break <minutes>`
  return `☕ Taking a ${mins} minute break! Stretch, hydrate, and we'll be back soon. BRB!`
}

// Automated reminder scheduler
export function startWellnessReminders(
  channel: string,
  say: (msg: string) => Promise<unknown>
) {
  // Hydration every 30 minutes
  setInterval(() => {
    say(random(HYDRATION))
  }, 30 * 60 * 1000)

  // Stand/stretch every 45 minutes
  setInterval(() => {
    say(random(STRETCHES))
  }, 45 * 60 * 1000)

  // Encouragement every 60 minutes
  setInterval(() => {
    say(random(ENCOURAGEMENT))
  }, 60 * 60 * 1000)

  // console.log(`🌱 Wellness reminders active for #${channel}`)
}
export type TaskStatus = 'active' | 'backlog' | 'done' | 'removed'

export interface Task {
  id: string
  channel: string
  username: string
  text: string
  status: TaskStatus
  position: number
  created_at: string
  updated_at: string
}

export interface BotContext {
  channel: string
  username: string
  userState: Record<string, string>
}
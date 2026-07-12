type LogMeta = Record<string, unknown> | undefined

export const logger = {
  info(message: string, meta?: LogMeta): void {
    console.info(message, meta ?? {})
  },
  warn(message: string, meta?: LogMeta): void {
    console.warn(message, meta ?? {})
  },
  error(message: string, meta?: LogMeta): void {
    console.error(message, meta ?? {})
  }
}
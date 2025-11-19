// lib/logger.ts
type LogLevel = "info" | "warn" | "error" | "debug";
 
function formatLog(level: LogLevel, message: string, meta?: Record<string, any>) {
  const timestamp = new Date().toISOString();
  const base = `${timestamp}\t${level.toUpperCase()}\t${message}`;
  return meta ? `${base} ${JSON.stringify(meta)}` : base;
}
 
export const logger = {
  info: (msg: string, meta?: Record<string, any>) => console.log(formatLog("info", msg, meta)),
  warn: (msg: string, meta?: Record<string, any>) => console.warn(formatLog("warn", msg, meta)),
  error: (msg: string, meta?: Record<string, any>) => console.error(formatLog("error", msg, meta)),
  debug: (msg: string, meta?: Record<string, any>) => console.debug(formatLog("debug", msg, meta)),
};
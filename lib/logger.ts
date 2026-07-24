import fs from "fs";
import path from "path";

type LogLevel = "info" | "warn" | "error" | "debug";

const LOGS_DIR = path.join(process.cwd(), "logs");
const LOG_FILE = path.join(LOGS_DIR, "server.log");

// Ensure logs directory exists on server start
if (typeof window === "undefined") {
  if (!fs.existsSync(LOGS_DIR)) {
    fs.mkdirSync(LOGS_DIR, { recursive: true });
  }
}

function writeToFile(level: LogLevel, message: string, meta?: unknown) {
  if (typeof window !== "undefined") return;

  const timestamp = new Date().toISOString();
  const logEntry = {
    timestamp,
    level: level.toUpperCase(),
    message,
    meta: meta || null,
  };

  try {
    fs.appendFileSync(LOG_FILE, JSON.stringify(logEntry) + "\n", "utf8");
  } catch (err) {
    console.error("Failed to write to log file:", err);
  }
}

export const logger = {
  info: (message: string, meta?: unknown) => {
    const time = new Date().toLocaleTimeString();
    console.log(`\x1b[32m[INFO]\x1b[0m [${time}] ${message}`, meta ? JSON.stringify(meta) : "");
    writeToFile("info", message, meta);
  },
  warn: (message: string, meta?: unknown) => {
    const time = new Date().toLocaleTimeString();
    console.warn(`\x1b[33m[WARN]\x1b[0m [${time}] ${message}`, meta ? JSON.stringify(meta) : "");
    writeToFile("warn", message, meta);
  },
  error: (message: string, error?: unknown) => {
    const time = new Date().toLocaleTimeString();
    let meta: unknown = null;
    if (error) {
      meta = error instanceof Error 
        ? { name: error.name, message: error.message, stack: error.stack } 
        : error;
    }
    console.error(`\x1b[31m[ERROR]\x1b[0m [${time}] ${message}`, meta ? JSON.stringify(meta) : "");
    writeToFile("error", message, meta);
  },
  debug: (message: string, meta?: unknown) => {
    if (process.env.NODE_ENV !== "production") {
      const time = new Date().toLocaleTimeString();
      console.log(`\x1b[36m[DEBUG]\x1b[0m [${time}] ${message}`, meta ? JSON.stringify(meta) : "");
      writeToFile("debug", message, meta);
    }
  }
};

export default logger;

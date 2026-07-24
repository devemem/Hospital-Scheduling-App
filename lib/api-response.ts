import { NextResponse } from "next/server";
import { logger } from "./logger";

export const ERROR_CODES = {
  UNAUTHORIZED: { code: "UNAUTHORIZED", status: 401, message: "You must be logged in to perform this action." },
  FORBIDDEN: { code: "FORBIDDEN", status: 403, message: "You do not have permission to access this resource." },
  BAD_REQUEST: { code: "BAD_REQUEST", status: 400, message: "The request parameters are invalid or missing." },
  CONFLICT: { code: "CONFLICT", status: 409, message: "The selected time slot is already booked or unavailable." },
  NOT_FOUND: { code: "NOT_FOUND", status: 404, message: "The requested resource could not be found." },
  URGENCY_LIMIT: { code: "URGENCY_LIMIT", status: 429, message: "You can only file one urgent appointment request every 7 days." },
  INTERNAL_ERROR: { code: "INTERNAL_ERROR", status: 500, message: "An internal server error occurred. Please try again." },
};

export type ApiErrorType = keyof typeof ERROR_CODES;

export function apiError(type: ApiErrorType, customMessage?: string) {
  const err = ERROR_CODES[type];
  const message = customMessage || err.message;
  logger.warn(`API Error [${err.code}]: ${message}`);
  
  return NextResponse.json(
    {
      success: false,
      code: err.code,
      message,
    },
    { status: err.status }
  );
}

export function apiSuccess<T>(data: T, status = 200) {
  return NextResponse.json(
    {
      success: true,
      data,
    },
    { status }
  );
}

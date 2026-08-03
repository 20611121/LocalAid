function timestamp() {
  return new Date().toISOString();
}

export function success(data: any, message = "OK") {
  return { success: true, message, data, timestamp: timestamp() };
}

export function created(data: any, message = "Created") {
  return { success: true, message, data, timestamp: timestamp() };
}

export function error(message: string, code?: string) {
  return { success: false, message, error: message, code, timestamp: timestamp() };
}

export function paginated(data: any[], meta: { total: number; page: number; limit: number; totalPages: number }) {
  return { success: true, message: "OK", data, meta, timestamp: timestamp() };
}

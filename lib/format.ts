export function formatBpm(value: number | null): string {
  return value == null ? "No data" : String(value);
}

export function formatDateTime(value: string | Date): string {
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit"
  }).format(new Date(value));
}

export function toDateInputKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

// A unique id made in the browser. `randomUUID` is missing on plain HTTP pages,
// such as the dev server opened from a phone.
export function randomId(): string {
  return (
    crypto.randomUUID?.() ??
    `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
  );
}

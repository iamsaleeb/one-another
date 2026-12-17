// One asking of an Access request: the request as it stood when it was made.
// Asked again after a decision, it is a new asking, and news again. Reviewers'
// notifications carry it as their dedupe key.
export interface Asking {
  id: string;
  updatedAt: Date;
}

export function askingKey(request: Asking): string {
  return `${request.id}:${request.updatedAt.getTime()}`;
}

// The asking a key names, or null if it names none.
export function parseAskingKey(key: string): Asking | null {
  const match = /^([^:]+):(\d+)$/.exec(key);
  if (!match) return null;
  return { id: match[1], updatedAt: new Date(Number(match[2])) };
}

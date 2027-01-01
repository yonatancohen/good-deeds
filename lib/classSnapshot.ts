/**
 * What the class list already knew about a class when it was opened. Lets the
 * class screen start right away instead of waiting for its own requests.
 */
export interface ClassSnapshot {
  name: string;
  total: number;
  goal: number;
}

const snapshots = new Map<string, ClassSnapshot>();

export function rememberClass(classId: string, snapshot: ClassSnapshot): void {
  snapshots.set(classId, snapshot);
}

export function recallClass(classId: string | undefined): ClassSnapshot | undefined {
  return classId ? snapshots.get(classId) : undefined;
}

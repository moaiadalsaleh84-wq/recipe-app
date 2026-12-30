export const STORY = { width: 1080, height: 1920 } as const;

/** A browser has no share sheet for pictures, so cards are shared from the phone. */
export const canShare = async () => false;

export async function shareCard(_target: unknown): Promise<boolean> {
  return false;
}

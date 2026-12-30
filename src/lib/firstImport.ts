/**
 * The first link you ever import gets a short celebration ("Saved. Now let's actually cook it.") with a way to plan it
 * for tonight. Only a real first one: a link (not pasted text), not the built-in example, not one you already had,
 * not inside the welcome quiz, not an import that runs in the background, and nothing imported before.
 */
export function isFirstLinkImport(o: { isLink: boolean; isExample: boolean; alreadySaved: boolean; fromOnboarding: boolean; background: boolean; importsUsed: number; seen: boolean }): boolean {
  return !o.seen && o.isLink && !o.isExample && !o.alreadySaved && !o.fromOnboarding && !o.background && o.importsUsed === 0;
}

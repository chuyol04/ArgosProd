/** Only guard traversals that the browser allows us to cancel before committing. */
export function guardHistoryTraversal(
  navigation: EventTarget | undefined,
  shouldWarn: () => boolean,
  confirmDiscard: () => boolean,
): () => void {
  if (!navigation) return () => {};

  const onNavigate = (event: Event) => {
    const traversal = event as Event & {
      navigationType?: string;
      destination?: { sameDocument?: boolean };
    };
    if (traversal.navigationType !== "traverse" || !event.cancelable ||
        !traversal.destination?.sameDocument || !shouldWarn()) return;
    if (!confirmDiscard()) event.preventDefault();
  };

  navigation.addEventListener("navigate", onNavigate);
  return () => navigation.removeEventListener("navigate", onNavigate);
}

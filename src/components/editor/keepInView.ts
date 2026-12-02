// Scroll only the container, not the page, so the current character stays visible.
export function keepInView(
  container: HTMLElement,
  element: HTMLElement,
  margin = 40,
): void {
  const containerRect = container.getBoundingClientRect();
  const elementRect = element.getBoundingClientRect();

  if (elementRect.bottom > containerRect.bottom - margin) {
    container.scrollTop += elementRect.bottom - containerRect.bottom + margin;
  } else if (elementRect.top < containerRect.top + margin) {
    container.scrollTop -= containerRect.top + margin - elementRect.top;
  }
}

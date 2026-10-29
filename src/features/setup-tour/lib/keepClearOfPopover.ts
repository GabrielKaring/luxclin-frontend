const POPOVER_GAP = 20;
const VIEWPORT_MARGIN = 10;

function scrollableAncestor(element: Element): HTMLElement | null {
  for (let node = element.parentElement; node; node = node.parentElement) {
    if (node.scrollHeight > node.clientHeight && /auto|scroll/.test(getComputedStyle(node).overflowY)) return node;
  }
  return null;
}

export function keepClearOfPopover(element: Element | undefined, popover: HTMLElement | undefined): void {
  if (!element || !popover) return;

  const item = element.getBoundingClientRect();
  const room = popover.getBoundingClientRect().height + POPOVER_GAP;
  if (item.bottom + room <= window.innerHeight || item.top - room >= 0) return;

  const list = scrollableAncestor(element);
  if (!list) return;

  const bounds = list.getBoundingClientRect();
  const maxScroll = list.scrollHeight - list.clientHeight;
  const candidates = [VIEWPORT_MARGIN, 0].flatMap((margin) => [
    list.scrollTop + Math.ceil(item.bottom + room + margin - window.innerHeight),
    list.scrollTop - Math.ceil(room + margin - item.top),
  ]);
  const scroll = candidates.find((candidate) => {
    const top = item.top - (candidate - list.scrollTop);
    return candidate >= 0 && candidate <= maxScroll && top >= bounds.top && top + item.height <= bounds.bottom;
  });

  if (scroll !== undefined) list.scrollTop = scroll;
}

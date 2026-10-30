import { keepClearOfPopover } from "./keepClearOfPopover";

const LIST_TOP = 60;
const LIST_BOTTOM = 760;
const ITEM_HEIGHT = 40;

function rect(top: number, height: number) {
  return { top, bottom: top + height, height, left: 0, right: 288, width: 288, x: 0, y: top, toJSON: () => ({}) } as DOMRect;
}

function drawerList(itemTopAtRest: number) {
  const list = document.createElement("nav");
  list.style.overflowY = "auto";
  Object.defineProperty(list, "scrollHeight", { value: 2000 });
  Object.defineProperty(list, "clientHeight", { value: LIST_BOTTOM - LIST_TOP });
  list.getBoundingClientRect = () => rect(LIST_TOP, LIST_BOTTOM - LIST_TOP);

  const item = document.createElement("a");
  item.getBoundingClientRect = () => rect(itemTopAtRest - list.scrollTop, ITEM_HEIGHT);
  list.appendChild(item);
  document.body.appendChild(list);

  return { list, item };
}

function popoverOf(height: number) {
  const popover = document.createElement("div");
  popover.getBoundingClientRect = () => rect(0, height);
  return popover;
}

afterEach(() => {
  document.body.innerHTML = "";
});

describe("keepClearOfPopover", () => {
  it("não rola a lista quando o balão cabe abaixo do item", () => {
    const { list, item } = drawerList(100);

    keepClearOfPopover(item, popoverOf(300));

    expect(list.scrollTop).toBe(0);
  });

  it("rola a lista até o balão caber acima ou abaixo do item, sem tirar o item da lista", () => {
    const popoverHeight = 400;
    const { list, item } = drawerList(380);

    keepClearOfPopover(item, popoverOf(popoverHeight));

    const moved = item.getBoundingClientRect();
    const fitsBelow = moved.bottom + popoverHeight <= window.innerHeight;
    const fitsAbove = moved.top - popoverHeight >= 0;
    expect(list.scrollTop).not.toBe(0);
    expect(fitsBelow || fitsAbove).toBe(true);
    expect(moved.top).toBeGreaterThanOrEqual(LIST_TOP);
    expect(moved.bottom).toBeLessThanOrEqual(LIST_BOTTOM);
  });
});

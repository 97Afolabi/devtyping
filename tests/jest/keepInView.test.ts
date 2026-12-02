/**
 * @jest-environment jsdom
 */
import { keepInView } from "../../src/components/editor/keepInView";

function box(top: number, bottom: number) {
  const element = document.createElement("div");
  element.getBoundingClientRect = () =>
    ({ top, bottom, height: bottom - top }) as DOMRect;
  return element;
}

describe("keepInView", () => {
  it("scrolls down when the element is below the visible area", () => {
    const container = box(100, 400);
    container.scrollTop = 0;
    keepInView(container, box(380, 400));
    expect(container.scrollTop).toBe(40 + 0);
  });

  it("scrolls up when the element is above the visible area", () => {
    const container = box(100, 400);
    container.scrollTop = 200;
    keepInView(container, box(90, 110));
    expect(container.scrollTop).toBeLessThan(200);
  });

  it("does nothing when the element is already visible", () => {
    const container = box(100, 400);
    container.scrollTop = 50;
    keepInView(container, box(200, 220));
    expect(container.scrollTop).toBe(50);
  });
});

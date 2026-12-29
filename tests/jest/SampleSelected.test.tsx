/**
 * @jest-environment jsdom
 */
import { fireEvent, render, screen } from "@testing-library/react";
import SampleSelected from "../../src/components/editor/SampleSelected";

jest.mock("next/navigation", () => ({ useRouter: () => ({}) }));
jest.mock("../../src/components/editor/Sidebar", () => () => null);
jest.mock("../../src/lib/data/data", () => ({
  exercise: { warmCache: jest.fn() },
}));

function renderSample(text: string) {
  render(
    <SampleSelected
      prefix=""
      topicSlug="examples"
      exerciseSlug="example"
      initialData={{
        title: "Example",
        topicSlug: "examples",
        author: "Test",
        upVotes: 0,
        downVotes: 0,
        isActive: true,
        text,
      }}
    />,
  );
  return screen.getByRole("textbox");
}

describe("typing results", () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it.each([
    ["abcde     fghij", 60_000, "15 characters per minute, 2 words per minute"],
    ["a \n\tb🐍cd", 30_000, "16 characters per minute, 2 words per minute"],
    ["abcde", 500, "300 characters per minute, 60 words per minute"],
    ["abcde", 300_000, "1 character per minute, 0 words per minute"],
  ] as const)(
    "counts all characters for CPM and excludes whitespace for WPM in %j after %i ms",
    (text, elapsedMs, speed) => {
      const input = renderSample(text);
      fireEvent.change(input, { target: { value: "a" } });
      expect(screen.getByRole("status")).toBeEmptyDOMElement();

      jest.setSystemTime(Date.now() + elapsedMs);
      fireEvent.change(input, { target: { value: text } });
      expect(screen.getByRole("status")).toHaveTextContent(
        `Completed. ${speed}, 100% accuracy.`,
      );
    },
  );

  it("keeps errors in accuracy but counts only the completed text for speed", () => {
    const input = renderSample("abcde");
    fireEvent.change(input, { target: { value: "a" } });
    fireEvent.change(input, { target: { value: "abcdx" } });
    expect(screen.getByRole("status")).toBeEmptyDOMElement();

    jest.setSystemTime(Date.now() + 60_000);
    fireEvent.change(input, { target: { value: "abcde" } });
    expect(screen.getByRole("status")).toHaveTextContent(
      "Completed. 5 characters per minute, 1 word per minute, 67% accuracy.",
    );
  });
});

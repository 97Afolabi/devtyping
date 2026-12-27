/**
 * @jest-environment jsdom
 */
import { act, fireEvent, render, screen } from "@testing-library/react";
import SampleSelected from "../../src/components/editor/SampleSelected";

jest.mock("next/navigation", () => ({ useRouter: () => ({}) }));
jest.mock("../../src/components/editor/Sidebar", () => () => null);
jest.mock("../../src/lib/data/data", () => ({
  exercise: { warmCache: jest.fn() },
}));

function exercise(slug = "first") {
  return (
    <SampleSelected
      prefix=""
      topicSlug="examples"
      exerciseSlug={slug}
      initialData={{
        title: slug,
        text: "hello",
        author: "example",
        topicSlug: "examples",
        isActive: true,
        upVotes: 0,
        downVotes: 0,
      }}
    />
  );
}

function change(control: HTMLElement, value: string) {
  fireEvent.change(control, { target: { value } });
}

function advance(ms: number) {
  act(() => jest.advanceTimersByTime(ms));
}

describe("practice timer", () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("keeps the stopwatch as the default and stops on completion", () => {
    render(exercise());
    const input = screen.getByRole("textbox");
    const clock = screen.getByRole("timer");
    advance(5000);
    expect(clock).toHaveTextContent("00:00:00");
    change(input, "h");
    advance(61000);
    expect(clock).toHaveTextContent("00:01:01");
    change(input, "hello");
    advance(2000);
    expect(clock).toHaveTextContent("00:01:01");
    expect(screen.getByRole("status")).toHaveTextContent("Completed.");
  });

  it("counts down from the first input and keeps the attempt for review", () => {
    render(exercise());
    const input = screen.getByRole("textbox");
    const mode = screen.getByRole("combobox", { name: "Timer mode" });
    const clock = screen.getByRole("timer");
    const restart = screen.getByRole("button", { name: "Restart" });
    expect(restart).toBeDisabled();
    change(mode, "30");
    advance(5000);
    expect(clock).toHaveTextContent("00:00:30");
    change(input, "hx");
    expect(mode).toBeDisabled();
    advance(29999);
    expect(clock).toHaveTextContent("00:00:01");
    advance(1);
    expect(clock).toHaveTextContent("00:00:00");
    expect(input).toHaveAttribute("readonly");
    expect(input).toHaveValue("hx");
    expect(screen.getByRole("status")).toHaveTextContent("Time's up");

    fireEvent.click(restart);
    expect(mode).toBeEnabled();
    expect(clock).toHaveTextContent("00:00:30");
    expect(input).toHaveValue("");
    expect(input).toHaveFocus();
    change(input, "hello");
    expect(screen.getByRole("status")).toHaveTextContent("100% accuracy");
  });

  it("restarts an active countdown without carrying over its deadline", () => {
    render(exercise());
    const input = screen.getByRole("textbox");
    change(screen.getByRole("combobox"), "30");
    change(input, "h");
    advance(25000);
    fireEvent.click(screen.getByRole("button", { name: "Restart" }));
    change(input, "he");
    advance(5000);
    expect(screen.getByRole("timer")).toHaveTextContent("00:00:25");
    expect(input).not.toHaveAttribute("readonly");
  });

  it("validates custom seconds and cancels expiry after early completion", () => {
    render(exercise());
    change(screen.getByRole("combobox"), "custom");
    const seconds = screen.getByRole("spinbutton", { name: "Seconds" });
    const input = screen.getByRole("textbox");
    for (const value of ["", "0", "-1", "1.5", "86401"]) {
      change(seconds, value);
      expect(seconds).toBeInvalid();
      expect(input).toHaveAttribute("readonly");
    }
    change(seconds, "75");
    expect(seconds).toBeValid();
    change(input, "h");
    advance(1500);
    change(input, "hello");
    advance(75000);
    expect(screen.getByRole("timer")).toHaveTextContent("00:01:14");
    expect(screen.getByRole("status")).toHaveTextContent("Completed.");
  });

  it("rejects a late keystroke even if the timeout callback was delayed", () => {
    render(exercise());
    change(screen.getByRole("combobox"), "30");
    const input = screen.getByRole("textbox");
    change(input, "h");
    jest.setSystemTime(Date.now() + 31000);
    change(input, "hello");
    expect(input).toHaveValue("h");
    expect(screen.getByRole("status")).toHaveTextContent("Time's up");
  });

  it("cancels the old deadline when changing exercises", () => {
    const { rerender } = render(exercise());
    change(screen.getByRole("combobox"), "30");
    change(screen.getByRole("textbox"), "h");
    advance(20000);
    rerender(exercise("second"));
    expect(screen.getByRole("textbox")).toHaveValue("");
    change(screen.getByRole("textbox"), "he");
    advance(10000);
    expect(screen.getByRole("timer")).toHaveTextContent("00:00:20");
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });
});

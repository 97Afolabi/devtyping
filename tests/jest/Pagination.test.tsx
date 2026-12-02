/**
 * @jest-environment jsdom
 */
import { fireEvent, render, screen } from "@testing-library/react";
import Pagination from "../../src/components/Pagination";

const props = { label: "Topics pages", first: 11, last: 20, total: 24 };

describe("Pagination", () => {
  it("renders nothing for a single page", () => {
    const { container } = render(
      <Pagination
        {...props}
        page={1}
        totalPages={1}
        onPageChange={jest.fn()}
      />,
    );

    expect(container).toBeEmptyDOMElement();
  });

  it("shows the range and the page number", () => {
    render(
      <Pagination
        {...props}
        page={2}
        totalPages={3}
        onPageChange={jest.fn()}
      />,
    );

    expect(screen.getByText("Showing 11 to 20 of 24")).toBeInTheDocument();
    expect(screen.getByText("Page 2 of 3")).toBeInTheDocument();
  });

  it("goes to the next and previous pages", () => {
    const onPageChange = jest.fn();
    render(
      <Pagination
        {...props}
        page={2}
        totalPages={3}
        onPageChange={onPageChange}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    fireEvent.click(screen.getByRole("button", { name: "Previous" }));

    expect(onPageChange).toHaveBeenNthCalledWith(1, 3);
    expect(onPageChange).toHaveBeenNthCalledWith(2, 1);
  });

  it("disables Previous on the first page and Next on the last", () => {
    const { rerender } = render(
      <Pagination
        {...props}
        page={1}
        totalPages={3}
        onPageChange={jest.fn()}
      />,
    );
    expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Next" })).toBeEnabled();

    rerender(
      <Pagination
        {...props}
        page={3}
        totalPages={3}
        onPageChange={jest.fn()}
      />,
    );
    expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
  });

  it("labels the navigation", () => {
    render(
      <Pagination
        {...props}
        page={1}
        totalPages={3}
        onPageChange={jest.fn()}
      />,
    );

    expect(
      screen.getByRole("navigation", { name: "Topics pages" }),
    ).toBeInTheDocument();
  });
});

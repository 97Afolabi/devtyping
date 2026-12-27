/**
 * @jest-environment jsdom
 */
import { render, screen } from "@testing-library/react";
import About from "../../src/app/about/page";
import Footer from "../../src/components/layouts/Footer";

it("links directly from the footer to the keyboard layout guide", () => {
  render(
    <>
      <About />
      <Footer />
    </>,
  );

  const heading = screen.getByRole("heading", { name: "How to touch type code" });
  expect(heading.id).toBeTruthy();
  expect(screen.getByRole("link", { name: "Typing guide" })).toHaveAttribute(
    "href",
    `/about#${heading.id}`,
  );
  const rows = screen.getAllByRole("listitem");
  expect(rows[0]).toHaveTextContent("On US QWERTY, use A S D F and J K L ;");
  expect(rows[1]).toHaveTextContent("On German QWERTZ, use A S D F and J K L Ö");
  expect(rows[2]).toHaveTextContent("On French AZERTY, use Q S D F and J K L M");
  expect(screen.getByRole("link", { name: "Choose an exercise" })).toHaveAttribute(
    "href",
    "/",
  );
});

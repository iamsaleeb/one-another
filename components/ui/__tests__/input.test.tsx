import { render, screen } from "@testing-library/react";
import { Input } from "../input";

it("gives an email field an email keyboard without capitals", () => {
  render(<Input type="email" aria-label="Email" />);
  const input = screen.getByLabelText("Email");
  expect(input).toHaveAttribute("inputmode", "email");
  expect(input).toHaveAttribute("autocapitalize", "none");
});

it("gives a phone field the phone pad and autofill", () => {
  render(<Input type="tel" aria-label="Phone" />);
  const input = screen.getByLabelText("Phone");
  expect(input).toHaveAttribute("inputmode", "tel");
  expect(input).toHaveAttribute("autocomplete", "tel");
});

it("lets a prop override a default", () => {
  render(<Input type="tel" autoComplete="off" aria-label="Phone" />);
  expect(screen.getByLabelText("Phone")).toHaveAttribute("autocomplete", "off");
});

it("leaves a plain text field alone", () => {
  render(<Input aria-label="Name" />);
  expect(screen.getByLabelText("Name")).not.toHaveAttribute("inputmode");
});

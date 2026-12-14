import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Login from "./Login";

vi.mock("../../services/messaging", () => ({
  sendMessage: vi.fn(async () => ({ success: true, token: "t", user: { user_id: 1, first_name: "Test" } })),
}));

const Path = () => <p data-testid="path">{useLocation().pathname}</p>;
const logInFrom = (start) => {
  const { container } = render(<MemoryRouter initialEntries={[start]}><Login /><Path /></MemoryRouter>);
  fireEvent.change(container.querySelector('input[type="email"]'), { target: { value: "test@example.com" } });
  fireEvent.change(container.querySelector('input[type="password"]'), { target: { value: "Test-pass-1!" } });
  fireEvent.submit(container.querySelector("form"));
};
const path = () => screen.getByTestId("path").textContent;

describe("Login", () => {
  beforeEach(() => vi.stubGlobal("fetch", vi.fn(async () => ({ text: async () => "unknown" }))));

  it("keeps you on the dog you were looking at", async () => {
    logInFrom("/dogs/3");
    await vi.waitFor(() => expect(localStorage.getItem("isAuthenticated")).toBe("true"));
    expect(path()).toBe("/dogs/3");
  });

  it("goes to the dashboard from anywhere else", async () => {
    logInFrom("/landing");
    await vi.waitFor(() => expect(path()).toBe("/dashboard"));
  });

  it("stores no name part the server does not have, so the email can stand in", async () => {
    logInFrom("/landing");
    await vi.waitFor(() => expect(localStorage.getItem("isAuthenticated")).toBe("true"));
    expect(localStorage.getItem("userFirstName")).toBe("Test");
    expect(localStorage.getItem("userLastName")).toBeNull();
  });

  it("labels its fields", () => {
    render(<MemoryRouter><Login /></MemoryRouter>);
    expect(screen.getByLabelText("Email")).toHaveAttribute("type", "email");
    expect(screen.getByLabelText("Password")).toHaveAttribute("type", "password");
  });
});

import { fireEvent, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import Layout from "./Layout";

vi.mock("../services/messaging", () => ({
  sendMessage: vi.fn(async () => ({ success: true, token: "t", user: { user_id: 1, first_name: "Test" } })),
}));
vi.mock("../services/auth", () => ({
  hasUserSession: () => !!localStorage.getItem("userId"),
  setUserToken: () => {},
  clearUserSession: () => {},
}));
vi.mock("./Sidebar", () => ({ default: () => <p>app sidebar</p> }));

describe("Layout", () => {
  it("swaps to the logged-in app and closes the log-in box when you log in on a dog page", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ text: async () => "unknown" })));
    const router = createMemoryRouter([{ path: "/dogs/:id", element: <Layout><p>the dog</p></Layout> }], { initialEntries: ["/dogs/3"] });
    render(<RouterProvider router={router} />);

    fireEvent.click(screen.getAllByRole("button", { name: "Log in" })[0]);
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "test@example.com" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "Test-pass-1!" } });
    fireEvent.click(screen.getByRole("button", { name: "Login" }));

    expect(await screen.findByText("app sidebar")).toBeInTheDocument();
    expect(screen.queryByText("Welcome Back")).not.toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/dogs/3");
  });
});

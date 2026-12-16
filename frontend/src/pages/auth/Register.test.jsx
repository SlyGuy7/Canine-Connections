import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import Register from "./Register";
import { sendMessage } from "../../services/messaging";

vi.mock("../../services/messaging", () => ({ sendMessage: vi.fn(async () => ({ success: true })) }));
afterEach(() => vi.unstubAllEnvs());

const renderForm = () => render(<MemoryRouter><Register /></MemoryRouter>);

describe("Register", () => {
  it("asks for two ID files on the real site", () => {
    vi.stubEnv("VITE_DEMO", "false");
    const { container } = renderForm();
    expect(container.querySelectorAll('input[type="file"]')).toHaveLength(2);
  });

  it("labels every field, including the ID uploads", () => {
    vi.stubEnv("VITE_DEMO", "false");
    renderForm();
    for (const label of ["First Name", "Last Name", "Phone Number", "Home Address", "Email", "Password", "Confirm", /Primary ID/, /Secondary ID/]) {
      expect(screen.getByLabelText(label).tagName).toBe("INPUT");
    }
  });

  it("asks for no ID files on the demo site and says why", () => {
    vi.stubEnv("VITE_DEMO", "true");
    const { container } = renderForm();
    expect(container.querySelectorAll('input[type="file"]')).toHaveLength(0);
    expect(screen.getByText(/this is a demo/i)).toBeInTheDocument();
  });

  it("lets a demo visitor register without ID files", async () => {
    vi.stubEnv("VITE_DEMO", "true");
    const { container } = renderForm();
    const inputs = container.querySelectorAll("input");
    ["Test", "Person", "5550100", "1 Test St", "test@example.com", "Test-pass-1!", "Test-pass-1!"]
      .forEach((value, i) => fireEvent.change(inputs[i], { target: { value } }));
    fireEvent.submit(container.querySelector("form"));
    await vi.waitFor(() => expect(sendMessage).toHaveBeenCalledWith("request.auth.register", expect.objectContaining({ email: "test@example.com" })));
  });
});

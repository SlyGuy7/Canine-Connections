import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import Register from "./Register";
import { sendMessage } from "../../services/messaging";

vi.mock("../../services/messaging", () => ({ sendMessage: vi.fn(async () => ({ success: true })) }));
afterEach(() => { vi.unstubAllEnvs(); localStorage.clear(); vi.mocked(sendMessage).mockClear(); });

const renderForm = () => render(<MemoryRouter><Register /></MemoryRouter>);

describe("Register", () => {
  it("asks for two ID files on the real site", () => {
    const { container } = renderForm();
    expect(container.querySelectorAll('input[type="file"]')).toHaveLength(2);
  });

  it("labels every field, including the ID uploads", () => {
    vi.stubEnv("VITE_DEMO", "false");
    renderForm();
    for (const label of ["First Name", "Last Name", "Phone Number", "Home Address", "Email", "Password", "Confirm", "Date of Birth", /Primary ID/, /Secondary ID/]) {
      expect(screen.getByLabelText(label).tagName).toBe("INPUT");
    }
  });

  it("asks for no ID files on the demo site and says why", () => {
    vi.stubEnv("VITE_DEMO", "true");
    const { container } = renderForm();
    expect(container.querySelectorAll('input[type="file"]')).toHaveLength(0);
    expect(screen.getByText(/this is a demo/i)).toBeInTheDocument();
  });

  const fillDemoForm = (container, dateOfBirth) => {
    const inputs = container.querySelectorAll("input");
    ["Test", "Person", "5550100", "1 Test St", "test@example.com", "Test-pass-1!", "Test-pass-1!", dateOfBirth]
      .forEach((value, i) => fireEvent.change(inputs[i], { target: { value } }));
    fireEvent.submit(container.querySelector("form"));
  };

  it("lets a demo visitor register without ID files", async () => {
    vi.stubEnv("VITE_DEMO", "true");
    const { container } = renderForm();
    fillDemoForm(container, "1990-05-01");
    await vi.waitFor(() => expect(sendMessage).toHaveBeenCalledWith("request.auth.register", expect.objectContaining({ email: "test@example.com", date_of_birth: "1990-05-01" })));
  });

  it("turns away children under 13 and remembers it", () => {
    vi.stubEnv("VITE_DEMO", "true");
    const lastYear = new Date().getFullYear() - 1;
    const { container, unmount } = renderForm();
    fillDemoForm(container, `${lastYear}-01-01`);
    expect(screen.getByText(/can't create an account/i)).toBeInTheDocument();
    expect(sendMessage).not.toHaveBeenCalled();

    unmount();
    renderForm();
    expect(screen.getByText(/can't create an account/i)).toBeInTheDocument();
    expect(screen.queryByLabelText("Date of Birth")).toBeNull();
  });
});

import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import ApplicationForm from "./ApplicationForm";
import { ToastProvider } from "../../context/ToastContext";
import { sendMessage } from "../../services/messaging";

vi.mock("../../services/messaging", () => ({ sendMessage: vi.fn(async () => ({ success: true })) }));
vi.mock("canvas-confetti", () => ({ default: vi.fn() }));

describe("ApplicationForm", () => {
  it("sends every answer shown on the review screen", async () => {
    localStorage.setItem("userId", "1");
    const { container } = render(
      <ToastProvider>
        <MemoryRouter initialEntries={[{ pathname: "/apply", state: { dogId: 3, dogName: "Maple" } }]}>
          <ApplicationForm />
        </MemoryRouter>
      </ToastProvider>,
    );
    const set = (name, value) => fireEvent.change(container.querySelector(`[name="${name}"]`), { target: { value } });
    Object.entries({
      firstName: "Test", lastName: "Person", email: "test@example.com", phone: "5550100", address: "1 Test St",
      householdSize: "2", currentAnimals: "None", hoursAlone: "4 hours", handlingDestruction: "Training",
      adjustmentPeriod: "Yes", allergies: "Yes",
    }).forEach(([name, value]) => set(name, value));
    container.querySelectorAll('input[type="checkbox"]').forEach(box => fireEvent.click(box));
    fireEvent.submit(container.querySelector("form"));
    fireEvent.click(screen.getByRole("button", { name: "Submit Application" }));

    await vi.waitFor(() => expect(sendMessage).toHaveBeenCalledWith("request.application.submit", expect.objectContaining({
      user_id: "1", dog_id: 3, dog_name: "Maple", full_name: "Test Person", first_name: "Test", email: "test@example.com",
      phone: "5550100", address: "1 Test St", household_size: "2", other_pets_description: "None", hours_alone: "4 hours",
      handling_destruction: "Training", reason_for_adopting: "Yes", allergies: "Yes",
    })));
  });
});

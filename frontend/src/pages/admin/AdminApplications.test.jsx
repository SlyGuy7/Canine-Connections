import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import AdminApplications from "./AdminApplications";
import { ToastProvider } from "../../context/ToastContext";

vi.mock("../../services/messaging", () => ({
  sendMessage: vi.fn(async () => ({ success: true, applications: [{
    application_id: 1, dog_id: 3, dog_name: "Maple", status: "pending", first_name: "Test", last_name: "Person",
    household_size: "2", hours_alone: "4 hours", handling_destruction: "Reward training", allergies: "Mild",
  }] })),
}));
vi.mock("../../components/admin/AdminSidebar", () => ({ default: () => null }));

describe("AdminApplications", () => {
  it("shows the shelter the household, alone-time, behaviour and allergy answers", async () => {
    render(<ToastProvider><MemoryRouter><AdminApplications /></MemoryRouter></ToastProvider>);
    fireEvent.click(await screen.findByText("Maple"));
    for (const answer of ["2", "4 hours", "Reward training", "Mild"]) {
      expect(screen.getByText(answer, { selector: "p" })).toBeInTheDocument();
    }
  });
});

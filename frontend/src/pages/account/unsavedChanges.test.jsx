// Unsaved changes, session scoping and other state edge cases on the account pages.
import { fireEvent, render, screen } from "@testing-library/react";
import { Link, RouterProvider, createMemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Settings from "./Settings";
import Profile from "./Profile";
import MyDogs from "./MyDogs";
import Journal from "./Journal";
import Applications from "./Applications";
import ApplicationForm from "./ApplicationForm";
import BadgeGallery from "../../components/BadgeGallery";
import UnsavedDialog from "../../components/UnsavedDialog";
import { ToastProvider } from "../../context/ToastContext";
import { sendMessage } from "../../services/messaging";
import { clearUserSession } from "../../services/auth";

vi.mock("../../services/messaging", () => ({ sendMessage: vi.fn() }));
vi.mock("canvas-confetti", () => ({ default: vi.fn() }));

const applications = [{ application_id: 1, user_id: 1, dog_id: 1, dog_name: "Ada", status: "approved" }];
const replies = {
  "request.saved_dogs.list": { success: true, dogs: [{ dog_id: 1, name: "Ada" }] },
  "request.application.list": { success: true, applications },
};

const renderPage = (element, state) => {
  localStorage.setItem("userId", "1");
  const router = createMemoryRouter(
    [{ path: "/x", element }, { path: "/away", element: <p>Away</p> }],
    { initialEntries: [{ pathname: "/x", state }] },
  );
  return { router, ...render(<ToastProvider><RouterProvider router={router} /></ToastProvider>) };
};

const click = (name) => fireEvent.click(screen.getByRole("button", { name }));
const pressEscape = () => fireEvent.keyDown(document.activeElement, { key: "Escape" });
const expectDialogToClose = () => {
  expect(screen.getByRole("dialog").contains(document.activeElement)).toBe(true);
  pressEscape();
  expect(screen.queryByRole("dialog")).toBeNull();
};

beforeEach(() => sendMessage.mockImplementation(async (type) => replies[type] ?? { success: true }));

describe("account state", () => {
  it("keeps saved switches through a logout and a new login", () => {
    const page = renderPage(<Settings />);
    click("Notifications");
    fireEvent.click(screen.getByRole("switch", { name: "Shelter newsletter" }));
    click("Save preferences");
    page.unmount();
    clearUserSession();
    renderPage(<Settings />);
    click("Notifications");
    expect(screen.getByRole("switch", { name: "Shelter newsletter" }).getAttribute("aria-checked")).toBe("true");
  });

  it("finishes a removal even if the page is left during the fade", async () => {
    const page = renderPage(<MyDogs />);
    fireEvent.click(await screen.findByRole("button", { name: "Remove Ada from Vault" }));
    page.unmount();
    await new Promise(r => setTimeout(r, 350));
    expect(JSON.parse(localStorage.getItem("savedDogs"))).toEqual([]);
  });

  it.each([
    ["notificationPrefs", "Notifications", "Shelter newsletter", { newsletter: true }, "true"],
    ["privacyPrefs", "Privacy & Security", "Share profile with shelters", { shareProfile: false }, "false"],
  ])("carries over choices saved under %s", (oldKey, tab, name, saved, checked) => {
    localStorage.setItem(oldKey, JSON.stringify(saved));
    const page = renderPage(<Settings />);
    click(tab);
    expect(screen.getByRole("switch", { name }).getAttribute("aria-checked")).toBe(checked);
    page.unmount();
    clearUserSession();
    renderPage(<Settings />);
    click(tab);
    expect(screen.getByRole("switch", { name }).getAttribute("aria-checked")).toBe(checked);
  });

  it("does not touch the next account's list when accounts change during the fade", async () => {
    const page = renderPage(<MyDogs />);
    fireEvent.click(await screen.findByRole("button", { name: "Remove Ada from Vault" }));
    page.unmount();
    localStorage.setItem("userId", "2");
    localStorage.setItem("savedDogs", JSON.stringify([{ dog_id: 1, name: "Ada" }]));
    const sentBeforeSwitch = sendMessage.mock.calls.some(([type, body]) => type === "request.saved_dogs.remove" && body.user_id === 1);
    await new Promise(r => setTimeout(r, 350));
    expect(sentBeforeSwitch).toBe(true);
    expect(JSON.parse(localStorage.getItem("savedDogs"))).toHaveLength(1);
  });

  it("does not bring back a cleared name on My Profile", () => {
    localStorage.setItem("userEmail", "john.doe@example.com");
    localStorage.setItem("userFirstName", "");
    localStorage.setItem("userLastName", "");
    renderPage(<Profile />);
    expect(document.body.textContent).not.toContain("John Doe");
  });

  it("does not warn about unsaved changes on an untouched Settings page", async () => {
    localStorage.setItem("userEmail", "john.doe@example.com");
    const page = renderPage(<><Settings /><Link to="/away">Leave</Link></>);
    fireEvent.click(screen.getByRole("link", { name: "Leave" }));
    await screen.findByText("Away");
    expect(page.router.state.location.pathname).toBe("/away");
  });

  it.each(["approved", "finalized"])("unlocks Certified Parent for a %s application", (status) => {
    localStorage.setItem("myApplications", JSON.stringify([{ status }]));
    renderPage(<BadgeGallery />);
    expect(screen.getByRole("button", { name: /Certified Parent/ }).textContent).toContain("Earned");
  });

  it("closes the journal entry dialog with Escape", async () => {
    renderPage(<Journal />);
    click("Add entry");
    expectDialogToClose();
  });

  it("closes the application details dialog with Escape", async () => {
    renderPage(<Applications />);
    fireEvent.click(await screen.findByRole("button", { name: "Details" }));
    expectDialogToClose();
  });

  it("closes the application review dialog with Escape", () => {
    const { container } = renderPage(<ApplicationForm />, { dogId: 3, dogName: "Maple" });
    ["firstName", "lastName", "email", "phone", "address", "householdSize", "currentAnimals", "hoursAlone", "handlingDestruction", "adjustmentPeriod"]
      .forEach(name => fireEvent.change(container.querySelector(`[name="${name}"]`), { target: { value: name === "email" ? "a@b.co" : name === "householdSize" ? "2" : "x" } }));
    container.querySelectorAll('input[type="checkbox"]').forEach(box => fireEvent.click(box));
    fireEvent.submit(container.querySelector("form"));
    expectDialogToClose();
  });

  it("treats Escape in the unsaved-changes dialog as Stay", () => {
    const onStay = vi.fn();
    render(<UnsavedDialog message="m" onStay={onStay} onLeave={() => {}} />);
    expect(screen.getByRole("alertdialog").contains(document.activeElement)).toBe(true);
    pressEscape();
    expect(onStay).toHaveBeenCalled();
  });
});

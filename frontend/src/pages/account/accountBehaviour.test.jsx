// Loading, error and edge-case handling across the account pages.
import { fireEvent, render, screen } from "@testing-library/react";
import { RouterProvider, createMemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Settings from "./Settings";
import Dashboard from "./Dashboard";
import MyDogs from "./MyDogs";
import Applications from "./Applications";
import ApplicationForm from "./ApplicationForm";
import QuizResults from "./QuizResults";
import BadgeGallery from "../../components/BadgeGallery";
import { ToastProvider } from "../../context/ToastContext";
import { DataCacheContext } from "../../context/dataCache";
import { sendMessage } from "../../services/messaging";

vi.mock("../../services/messaging", () => ({ sendMessage: vi.fn() }));
vi.mock("canvas-confetti", () => ({ default: vi.fn() }));

const reply = (byType = {}) => sendMessage.mockImplementation(async (type, data) =>
  byType[type] ? byType[type](data) : { success: true });

const renderPage = (element, dogs = [], state) => {
  localStorage.setItem("userId", "1");
  const router = createMemoryRouter([{ path: "/x", element }], { initialEntries: [{ pathname: "/x", state }] });
  return render(
    <ToastProvider>
      <DataCacheContext.Provider value={{ getDogs: async () => dogs }}>
        <RouterProvider router={router} />
      </DataCacheContext.Provider>
    </ToastProvider>,
  );
};

const type = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const click = (name) => fireEvent.click(screen.getByRole("button", { name }));

beforeEach(() => reply());

describe("Settings", () => {
  it("does not report a save the server rejected", async () => {
    reply({ "request.profile.update": () => ({ success: false }) });
    renderPage(<Settings />);
    type("First name", "Sam");
    click("Save changes");
    await screen.findByText("Could not save. Try again.");
    expect(localStorage.getItem("userFirstName")).toBeNull();
  });

  it("keeps cleared fields cleared after reopening", async () => {
    localStorage.setItem("userEmail", "john.doe@example.com");
    localStorage.setItem("userFirstName", "John");
    localStorage.setItem("userPhone", "5550100");
    localStorage.setItem("userAddress", "1 Test St");
    const page = renderPage(<Settings />);
    ["First name", "Phone number", "Home address"].forEach(label => type(label, ""));
    click("Save changes");
    await screen.findByText("Account info saved!");
    page.unmount();
    renderPage(<Settings />);
    ["First name", "Phone number", "Home address"].forEach(label => expect(screen.getByLabelText(label).value).toBe(""));
  });

  it.each([
    ["Notifications", "Shelter newsletter", "Save preferences"],
    ["Privacy & Security", "Anonymous usage data", "Save privacy settings"],
  ])("keeps saved %s switches after reopening", (tab, toggle, save) => {
    const page = renderPage(<Settings />);
    click(tab);
    fireEvent.click(screen.getByRole("switch", { name: toggle }));
    click(save);
    page.unmount();
    renderPage(<Settings />);
    click(tab);
    expect(screen.getByRole("switch", { name: toggle }).getAttribute("aria-checked")).toBe("true");
  });
});

describe("Dashboard", () => {
  it("ignores a slow journal reply for a dog that is no longer selected", async () => {
    let finishFirst;
    reply({
      "request.adoptions.list": () => ({ success: true, adoptions: [{ dog_id: 1, dog_name: "Ada" }, { dog_id: 2, dog_name: "Bo" }] }),
      "request.adoption.log.list": ({ dog_id }) => dog_id === 1
        ? new Promise(resolve => { finishFirst = resolve; })
        : { success: true, logs: [{ log_id: 2, title: "Bo entry" }] },
    });
    renderPage(<Dashboard />);
    fireEvent.click(await screen.findByRole("button", { name: "Bo" }));
    await screen.findByText("Bo entry");
    finishFirst({ success: true, logs: [{ log_id: 1, title: "Ada entry" }] });
    await new Promise(r => setTimeout(r, 20));
    expect(screen.queryByText("Ada entry")).toBeNull();
  });

  it("does not guess an age for a dog without one", async () => {
    renderPage(<Dashboard />, [{ dog_id: 1, name: "Rex", breed: "Beagle", age_years: null, size: "small" }]);
    await screen.findByText("Meet Rex");
    expect(document.body.textContent).not.toContain("under 1 year");
  });
});

describe("Saved dogs and matches", () => {
  const dogs = [{ dog_id: 1, name: "Ada", photos: "a.jpg" }, { dog_id: 2, name: "Bo", photos: "b.jpg" }];

  it("removes both dogs when two are removed quickly", async () => {
    reply({ "request.saved_dogs.list": () => ({ success: true, dogs }) });
    renderPage(<MyDogs />);
    fireEvent.click(await screen.findByRole("button", { name: "Remove Ada from Vault" }));
    click("Remove Bo from Vault");
    await screen.findByText("Your pack is empty");
    expect(JSON.parse(localStorage.getItem("savedDogs"))).toEqual([]);
  });

  it("swaps a broken photo for a placeholder in the Vault", async () => {
    reply({ "request.saved_dogs.list": () => ({ success: true, dogs: [dogs[0]] }) });
    renderPage(<MyDogs />);
    fireEvent.error(await screen.findByRole("img", { name: "Ada" }));
    expect(screen.queryByRole("img", { name: "Ada" })).toBeNull();
  });

  it("handles a broken photo and a missing age in quiz results", async () => {
    localStorage.setItem("quizMatchedDogIds", "[1]");
    reply({ "request.dogs.get": () => ({ success: true, dog: { ...dogs[0], breed: "Beagle" } }) });
    renderPage(<QuizResults />);
    fireEvent.error(await screen.findByRole("img", { name: "Ada" }));
    expect(screen.queryByRole("img", { name: "Ada" })).toBeNull();
    expect(document.body.textContent).not.toMatch(/undefined|null/);
  });
});

describe("Applications", () => {
  it("shows an unfamiliar status by name, not as pending", async () => {
    reply({ "request.application.list": () => ({ success: true, applications: [{ application_id: 1, user_id: 1, dog_id: 1, dog_name: "Ada", status: "withdrawn" }] }) });
    renderPage(<Applications />);
    await screen.findByText("Ada");
    expect(document.body.textContent).toContain("Withdrawn");
    expect(document.body.textContent).not.toContain("Pending");
    expect(document.body.textContent).not.toContain("awaiting shelter review");
  });

  it("marks required fields on the application form", () => {
    renderPage(<ApplicationForm />, [], { dogId: 3, dogName: "Maple" });
    expect(screen.getByLabelText(/First Name/).closest("label").textContent).toContain("*");
  });
});

describe("dialogs", () => {
  it("takes focus, closes on Escape and gives focus back", () => {
    renderPage(<BadgeGallery />);
    const badge = screen.getByRole("button", { name: /Pack Member/ });
    badge.focus();
    fireEvent.click(badge);
    const dialog = screen.getByRole("dialog");
    expect(dialog.contains(document.activeElement)).toBe(true);
    fireEvent.keyDown(document.activeElement, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(badge);
  });
});

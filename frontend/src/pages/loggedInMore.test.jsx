// Behaviour checks for the restyled Journal, Quiz and milestones.
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import Journal from "./Journal";
import Quiz from "./Quiz";
import BadgeGallery from "../components/BadgeGallery";
import { ToastProvider } from "../context/ToastContext";
import { DataCacheContext } from "../context/dataCache";
import { sendMessage } from "../services/messaging";

vi.mock("../services/messaging", () => ({ sendMessage: vi.fn(async () => ({ success: true, logs: [], matched_dog_ids: [2] })) }));

const renderPage = (ui) => {
  localStorage.setItem("userId", "1");
  return render(<ToastProvider><MemoryRouter>{ui}</MemoryRouter></ToastProvider>);
};

describe("restyled pages", () => {
  it("saves a journal entry from a milestone shortcut", async () => {
    renderPage(<Journal />);
    fireEvent.click(await screen.findByRole("button", { name: "First Walk" }));
    fireEvent.change(screen.getByLabelText("Notes"), { target: { value: "Around the block" } });
    fireEvent.click(screen.getByRole("button", { name: "Save Entry" }));
    await vi.waitFor(() => expect(sendMessage).toHaveBeenCalledWith("request.adoption.log.create", expect.objectContaining({ title: "First Walk", notes: "Around the block" })));
  });

  it("submits the chosen quiz answers", async () => {
    const getQuizQuestions = async () => [{ question_id: 1, question_text: "Do you have a yard?", options: [{ option_id: 16, option_text: "Yes, I have a yard" }] }];
    renderPage(<DataCacheContext.Provider value={{ getQuizQuestions }}><Quiz /></DataCacheContext.Provider>);
    fireEvent.click(await screen.findByRole("radio"));
    fireEvent.click(screen.getByRole("button", { name: "Find my matches" }));
    await vi.waitFor(() => expect(sendMessage).toHaveBeenCalledWith("request.quiz.submit", { user_id: "1", answers: [16] }));
  });

  it("opens and closes a milestone", () => {
    renderPage(<BadgeGallery />);
    fireEvent.click(screen.getByRole("button", { name: /Pack Member/ }));
    expect(screen.getByRole("dialog").textContent).toContain("Complete initial sign-up.");
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

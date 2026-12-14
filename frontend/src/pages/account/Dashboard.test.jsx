import { render, screen } from "@testing-library/react"
import { MemoryRouter } from "react-router-dom"
import { describe, expect, it, vi } from "vitest"
import Dashboard from "./Dashboard"

vi.mock("../../services/messaging", () => ({ sendMessage: vi.fn(async () => ({ success: false })) }))
vi.mock("../../context/dataCache", () => ({
  useDataCache: () => ({
    getDogs: async () => [{ dog_id: 3, name: "Hana", breed: "Akita", age_years: 5, size: "large" }],
  }),
}))
vi.mock("../../components/BadgeGallery", () => ({ default: () => null }))

const renderPage = () => render(<MemoryRouter><Dashboard /></MemoryRouter>)

describe("Dashboard", () => {
  it("does not repeat the sidebar as a row of shortcut cards", async () => {
    renderPage()
    await screen.findByRole("heading", { name: "Meet Hana" })
    expect(screen.queryByText("Find your match")).toBeNull()
    expect(screen.queryByText("View partner shelters")).toBeNull()
  })

  it("marks the first unfinished step and does not link finished ones", async () => {
    localStorage.setItem("savedDogs", JSON.stringify([1]))
    renderPage()
    const next = await screen.findByRole("link", { name: /Complete your profile/ })
    expect(next.getAttribute("aria-current")).toBe("step")
    expect(await screen.findByText("1 of 4 done")).toBeTruthy()
    expect(screen.queryByRole("link", { name: /Save a dog you like/ })).toBeNull()
  })

  it("links each activity count to its page", async () => {
    renderPage()
    const saved = await screen.findByRole("link", { name: /saved dogs/i })
    expect(saved.getAttribute("href")).toBe("/my-dogs")
    expect(screen.getByRole("link", { name: /journal entries/i }).getAttribute("href")).toBe("/journal")
  })
})

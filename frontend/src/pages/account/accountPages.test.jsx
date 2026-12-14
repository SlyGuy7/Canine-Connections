// Behaviour of the saved dogs, applications, settings and profile pages.
import { fireEvent, render, screen } from "@testing-library/react"
import { createMemoryRouter, MemoryRouter, RouterProvider } from "react-router-dom"
import { describe, expect, it, vi } from "vitest"
import MyDogs from "./MyDogs"
import Applications from "./Applications"
import Settings from "./Settings"
import Profile from "./Profile"

vi.mock("../../services/messaging", () => ({
  sendMessage: vi.fn(async (type) => {
    if (type === "request.saved_dogs.list") return { success: true, dogs: [{ dog_id: 3, name: "Hana", breed: "Akita", age_years: 5, size: "large" }] }
    if (type === "request.application.list") return { success: true, applications: [{ application_id: 7, dog_id: 3, user_id: 1, dog_name: "Hana", status: "pending" }] }
    return { success: false }
  }),
}))
vi.mock("../../context/toast", () => ({ useToast: () => ({ addToast: vi.fn() }) }))

const renderPage = (page) => {
  localStorage.setItem("userId", "1")
  return render(<MemoryRouter>{page}</MemoryRouter>)
}

describe("logged-in pages", () => {
  it("lists saved dogs with their actions", async () => {
    renderPage(<MyDogs />)
    expect(await screen.findByRole("heading", { name: "Hana" })).toBeTruthy()
    expect(screen.getByRole("button", { name: "View Profile" })).toBeTruthy()
    expect(screen.getByRole("button", { name: "Apply" })).toBeTruthy()
  })

  it("opens and closes application details", async () => {
    renderPage(<Applications />)
    fireEvent.click(await screen.findByRole("button", { name: "Details" }))
    expect(screen.getByRole("heading", { name: "Application Details" })).toBeTruthy()
    fireEvent.click(screen.getByRole("button", { name: "Close" }))
    expect(screen.queryByRole("heading", { name: "Application Details" })).toBeNull()
  })

  const renderRouted = (element) => render(<RouterProvider router={createMemoryRouter([{ path: "/", element }])} />)

  it("warns before leaving a settings tab with unsaved switches", () => {
    renderRouted(<Settings />)
    fireEvent.click(screen.getByRole("button", { name: "Notifications" }))
    fireEvent.click(screen.getByRole("switch", { name: "Shelter newsletter" }))
    fireEvent.click(screen.getByRole("button", { name: "Account Details" }))
    expect(screen.getByRole("alertdialog")).toBeTruthy()
  })

  it("saves a chosen profile answer", () => {
    renderRouted(<Profile />)
    fireEvent.click(screen.getByRole("button", { name: "Apartment" }))
    fireEvent.click(screen.getByRole("button", { name: "Save Profile" }))
    expect(JSON.parse(localStorage.getItem("userProfile")).prefs.homeType).toBe("Apartment")
  })
})

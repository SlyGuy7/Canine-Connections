// Application entry point. Sets up routing, global context providers, and lazy-loads all pages.
import React, { Suspense, lazy } from "react"
import ReactDOM from "react-dom/client"
import { createBrowserRouter, RouterProvider, Navigate } from "react-router-dom"
// Fonts are bundled with the site instead of loaded from Google Fonts, so visitors'
// browsers don't contact Google (GDPR).
import "@fontsource-variable/fraunces/opsz.css"
import "@fontsource-variable/atkinson-hyperlegible-next/wght.css"
import "@fontsource-variable/atkinson-hyperlegible-next/wght-italic.css"
import "./styles/base.css"
import "./styles/site.css"
import ProtectedRoute from "./components/ProtectedRoute.jsx"
import AdminGuard from "./components/admin/AdminGuard.jsx"
import Layout from "./components/Layout.jsx"
import { ToastProvider } from "./context/ToastContext"
import { DataCacheProvider } from "./context/DataCacheContext"
import ConsentBanner from "./components/ConsentBanner.jsx"
import { usePrivacyState } from "./services/consent"

// Every page is lazy-loaded so the browser only downloads the code for the page the user visits,
// keeping the initial bundle small and the first load fast.
const Landing         = lazy(() => import("./pages/public/Landing.jsx"))
const RegisterSuccess = lazy(() => import("./pages/auth/RegisterSuccess.jsx"))
const VerifyEmail     = lazy(() => import("./pages/auth/VerifyEmail.jsx"))
const ResetPassword   = lazy(() => import("./pages/auth/ResetPassword.jsx"))
const Dashboard       = lazy(() => import("./pages/account/Dashboard.jsx"))
const Journal         = lazy(() => import("./pages/account/Journal.jsx"))
const MyDogs          = lazy(() => import("./pages/account/MyDogs.jsx"))
const Messages        = lazy(() => import("./pages/account/Messages.jsx"))
const Applications    = lazy(() => import("./pages/account/Applications.jsx"))
const ApplicationForm = lazy(() => import("./pages/account/ApplicationForm.jsx"))
const Settings        = lazy(() => import("./pages/account/Settings.jsx"))
const Profile         = lazy(() => import("./pages/account/Profile.jsx"))
const Quiz            = lazy(() => import("./pages/account/Quiz.jsx"))
const QuizResults     = lazy(() => import("./pages/account/QuizResults.jsx"))
const SavedDogs       = lazy(() => import("./pages/account/SavedDogs.jsx"))
const BrowseDogs      = lazy(() => import("./pages/public/BrowseDogs.jsx"))
const DogProfile      = lazy(() => import("./pages/public/DogProfile.jsx"))
const Shelters        = lazy(() => import("./pages/public/Shelters.jsx"))
const ShelterDetails  = lazy(() => import("./pages/public/ShelterDetails.jsx"))
const Resources       = lazy(() => import("./pages/public/Resources.jsx"))
const SuccessStories  = lazy(() => import("./pages/public/SuccessStories.jsx"))
const AdminLogin      = lazy(() => import("./pages/admin/AdminLogin.jsx"))
const HowItWorks      = lazy(() => import("./pages/info/HowItWorks.jsx"))
const About           = lazy(() => import("./pages/info/About.jsx"))
const Faq             = lazy(() => import("./pages/info/Faq.jsx"))
const Contact         = lazy(() => import("./pages/info/Contact.jsx"))
const Privacy         = lazy(() => import("./pages/info/Legal.jsx").then(m => ({ default: m.Privacy })))
const Terms           = lazy(() => import("./pages/info/Legal.jsx").then(m => ({ default: m.Terms })))
const Copyright       = lazy(() => import("./pages/info/Legal.jsx").then(m => ({ default: m.Copyright })))
const AdminDashboard  = lazy(() => import("./pages/admin/AdminDashboard.jsx"))
const AdminUsers      = lazy(() => import("./pages/admin/AdminUsers.jsx"))
const AdminApplications = lazy(() => import("./pages/admin/AdminApplications.jsx"))
const AdminStories    = lazy(() => import("./pages/admin/AdminStories.jsx"))
const AdminDogs       = lazy(() => import("./pages/admin/AdminDogs.jsx"))

function PageLoader() {
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100vh", background: "var(--bg-primary)" }}>
      <div style={{ width: "36px", height: "36px", border: "3px solid #f3e8de", borderTopColor: "#a8662b", borderRadius: "50%", animation: "spin 0.8s linear infinite" }} />
    </div>
  )
}

const router = createBrowserRouter([
  { path: "/",               element: <Navigate to="/landing" replace /> },
  { path: "/landing",        element: <Landing /> },
  { path: "/register-success", element: <RegisterSuccess /> },
  { path: "/how-it-works",   element: <HowItWorks /> },
  { path: "/about",          element: <About /> },
  { path: "/faq",            element: <Faq /> },
  { path: "/contact",        element: <Contact /> },
  { path: "/privacy",        element: <Privacy /> },
  { path: "/terms",          element: <Terms /> },
  { path: "/copyright",      element: <Copyright /> },
  { path: "/admin",          element: <AdminLogin /> },
  { path: "/verify-email",   element: <VerifyEmail /> },
  { path: "/reset-password", element: <ResetPassword /> },

  { path: "/dashboard",    element: <ProtectedRoute><Layout><Dashboard /></Layout></ProtectedRoute> },
  { path: "/journal",      element: <ProtectedRoute><Layout><Journal /></Layout></ProtectedRoute> },
  { path: "/my-dogs",      element: <ProtectedRoute><Layout><MyDogs /></Layout></ProtectedRoute> },
  { path: "/messages",     element: <ProtectedRoute><Layout><Messages /></Layout></ProtectedRoute> },
  { path: "/applications", element: <ProtectedRoute><Layout><Applications /></Layout></ProtectedRoute> },
  { path: "/settings",     element: <ProtectedRoute><Layout><Settings /></Layout></ProtectedRoute> },
  { path: "/profile",      element: <ProtectedRoute><Layout><Profile /></Layout></ProtectedRoute> },
  { path: "/apply",        element: <ProtectedRoute><Layout><ApplicationForm /></Layout></ProtectedRoute> },
  { path: "/quiz",         element: <ProtectedRoute><Layout><Quiz /></Layout></ProtectedRoute> },
  { path: "/quiz-results", element: <ProtectedRoute><Layout><QuizResults /></Layout></ProtectedRoute> },
  { path: "/saved-dogs",   element: <ProtectedRoute><Layout><SavedDogs /></Layout></ProtectedRoute> },

  { path: "/dogs/:id",     element: <Layout><DogProfile /></Layout> },
  { path: "/browse-dogs",  element: <Layout><BrowseDogs /></Layout> },
  { path: "/shelters",     element: <Layout><Shelters /></Layout> },
  { path: "/shelters/:id", element: <Layout><ShelterDetails /></Layout> },

  { path: "/admin/dashboard",    element: <AdminGuard><AdminDashboard /></AdminGuard> },
  { path: "/admin/users",        element: <AdminGuard><AdminUsers /></AdminGuard> },
  { path: "/admin/applications", element: <AdminGuard><AdminApplications /></AdminGuard> },
  { path: "/admin/stories",      element: <AdminGuard><AdminStories /></AdminGuard> },
  { path: "/admin/dogs",         element: <AdminGuard><AdminDogs /></AdminGuard> },

  { path: "/resources",       element: <Layout><Resources /></Layout> },
  { path: "/success-stories", element: <Layout><SuccessStories /></Layout> },
  { path: "*",          element: <Navigate to="/landing" replace /> },
], { basename: import.meta.env.BASE_URL.replace(/\/$/, "") || "/" })

// Pages are rebuilt when the visitor changes their choice about external photos, so photos
// they just allowed (or refused) appear (or disappear) straight away.
function App() {
  const { consent } = usePrivacyState()
  return (
    <>
      <Suspense fallback={<PageLoader />}>
        <RouterProvider key={String(consent?.media === true)} router={router} />
      </Suspense>
      <ConsentBanner />
    </>
  )
}

ReactDOM.createRoot(document.getElementById("root")).render(
  <ToastProvider>
    <DataCacheProvider>
      <App />
    </DataCacheProvider>
  </ToastProvider>
)

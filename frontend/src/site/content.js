// Copy shared by the landing page and the info pages.
import hero640 from "../assets/photos/hero-640.jpg"
import hero960 from "../assets/photos/hero-960.jpg"
import hero1400 from "../assets/photos/hero-1400.jpg"
import quiz640 from "../assets/photos/quiz-640.jpg"
import quiz960 from "../assets/photos/quiz-960.jpg"
import quiz1400 from "../assets/photos/quiz-1400.jpg"
import about1200 from "../assets/photos/about-1200.jpg"

export const STEPS = [
  { title: "Find a dog", text: "Search dogs from every partner shelter at once and filter by size, age and what they're good with." },
  { title: "Take the match quiz", text: "Answer five quick questions about your home and routine and we'll suggest dogs that fit." },
  { title: "Apply online", text: "Send one application to the shelter from your account and track its status as it's reviewed." },
  { title: "Meet and adopt", text: "Chat with the shelter, arrange a meet-and-greet, and bring your new best friend home." },
]

export const FAQS = [
  {
    q: "Does it cost anything to use Canine Connections?",
    a: "No. Browsing, the match quiz, messaging shelters and applying are all free. Shelters set their own adoption fees, which usually cover vaccinations, microchipping and spay/neuter surgery.",
  },
  {
    q: "Who are the dogs listed on the site?",
    a: "Every dog is listed by one of our partner rescues and shelters. Listings are kept in sync with the shelters, so a dog that has been adopted comes off the site.",
  },
  {
    q: "How does the application work?",
    a: "Create a free account, open a dog's profile and choose Apply. Your application goes straight to that dog's shelter, and you can follow its progress — submitted, in review, decision — from your dashboard.",
  },
  {
    q: "Why do you ask for photo ID when I register?",
    a: "Our partner shelters are required to verify the identity of adopters. You upload two forms of ID once when creating your account; they are used only to verify your identity for our partner shelters.",
  },
  {
    q: "How long does it take to hear back?",
    a: "Review times vary by shelter. You'll get an email and a notification in your dashboard as soon as your application's status changes.",
  },
  {
    q: "Can I talk to a shelter before applying?",
    a: "Yes. Every shelter page has a Message button, and conversations stay in your Messages inbox so you can pick them up later.",
  },
  {
    q: "I run a shelter. How do we list our dogs?",
    a: "Partner shelters manage their listings, applications and success stories from the shelter portal. Get in touch through the Contact page and we'll set up an account.",
  },
  {
    q: "What happens after I adopt?",
    a: "Your dashboard includes a journal for vet visits, training and milestones, plus care guides for the first weeks at home. We'd love to feature your story too.",
  },
]

export const TEAM = [
  { name: "Steven Vernikov", role: "Frontend, design and deployment" },
  { name: "Derrick", role: "Backend — accounts and security" },
  { name: "Abi", role: "Backend — data layer" },
  { name: "Henil", role: "Database and clustering" },
  { name: "Mike", role: "Messaging infrastructure" },
]

// Hero and section photography (Unsplash licence), hosted with the site so that visitors'
// browsers never contact a third-party image server.
export const PHOTOS = {
  hero: hero1400,
  quiz: quiz1400,
  about: about1200,
}

// Several widths so the browser can download a smaller file on phones.
export const PHOTO_SRCSET = {
  hero: `${hero640} 640w, ${hero960} 960w, ${hero1400} 1400w`,
  quiz: `${quiz640} 640w, ${quiz960} 960w, ${quiz1400} 1400w`,
}

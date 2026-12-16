// Privacy policy and terms of use, written to match what the site actually does.
import React from "react"
import { Link } from "react-router-dom"
import PublicLayout from "../../site/PublicLayout"
import PageHero from "../../site/PageHero"
import { openPrivacyChoices } from "../../services/consent"

const UPDATED = "December 2026"
const CONTACT_EMAIL = "hello@canineconnections.org"

// The designated DMCA agent, exactly as registered with the U.S. Copyright Office
// (https://dmca.copyright.gov). Fill in address and phone once the agent is registered.
const DMCA_AGENT = {
  name: "Copyright Agent",
  address: "",
  phone: "",
  email: CONTACT_EMAIL,
}

export function Privacy() {
  return (
    <PublicLayout>
      <PageHero title="Privacy policy" lead={`Last updated ${UPDATED}`} />
      <section className="s-section">
        <div className="s-container s-container--narrow s-prose">
          <p>This policy explains what information Canine Connections collects, why, and how it is protected.</p>

          <h2>What we collect</h2>
          <ul>
            <li><strong>Account details</strong> — your name, email address, phone number and address.</li>
            <li><strong>Identity documents</strong> — two forms of photo ID uploaded when you register, required by partner shelters to verify adopters.</li>
            <li><strong>Adoption activity</strong> — applications, saved dogs, quiz answers, journal entries and messages with shelters.</li>
            <li><strong>Security information</strong> — your IP address when you log in, used to prevent password-guessing attacks.</li>
            <li><strong>Date of birth</strong> — checked when you sign up to confirm you are old enough (see below), and not stored.</li>
          </ul>

          <h2>How we use it</h2>
          <ul>
            <li>To run your account and send you emails about it (verification, password resets, application updates and, if you turn them on, login alerts).</li>
            <li>To share your application with the shelter caring for the dog you applied for, and to let partner shelters verify adopters' identity.</li>
            <li>To suggest dogs that match your quiz answers.</li>
          </ul>
          <p>We do not sell your information or use it for advertising.</p>

          <h2>Children</h2>
          <p>Canine Connections is not intended for children under 13, and we do not knowingly collect personal information from children under 13. Sign-up asks for your date of birth and does not let anyone under 13 create an account. If you believe a child under 13 has given us personal information, <Link to="/contact">contact us</Link> and we will delete it.</p>

          <h2>Other services your browser contacts</h2>
          <p>The site's fonts and its own photos are served by Canine Connections. Dog photos from the services our shelters list their dogs on are fetched by our server, so your browser does not contact those services.</p>
          <p>Two things can only be loaded from other organisations' servers, which then receive your IP address and browser details. We load them only if you allow it:</p>
          <ul>
            <li><strong>Photos and logos hosted elsewhere</strong> — some shelters' photos and logos are stored on their own websites or other image hosts.</li>
            <li><strong>The shelter map</strong> — map images and place search come from OpenStreetMap (OpenStreetMap Foundation, UK).</li>
          </ul>
          <p>We do not use analytics, advertising or tracking cookies, social media pixels, or tools that record what you type or click.</p>

          <h2>Information stored in your browser</h2>
          <p>We keep a few things in your browser's local storage so the site works: your login session, your settings, your privacy choices, the dogs you recently viewed and shelter map locations. They are not used to track you and are not shared.</p>

          <h2>How we protect it</h2>
          <ul>
            <li>Your name, phone number and address are stored encrypted, and passwords are stored only as secure hashes.</li>
            <li>All traffic is encrypted in transit (HTTPS).</li>
            <li>Only you, and the shelters you apply to, can see your applications and messages.</li>
          </ul>

          <h2>Your choices</h2>
          <p>You can update your details or turn login alerts on and off in <Link to="/settings">Settings</Link>, and you can delete your account there at any time. Deleting your account removes your profile, applications, messages, journal and saved dogs.</p>
          <p>You can change what you allowed from other websites at any time: <button type="button" className="s-link" style={{ background: "none", border: 0, padding: 0, cursor: "pointer", font: "inherit", fontWeight: 600 }} onClick={openPrivacyChoices}>Privacy choices</button>.</p>

          <h2>Contact</h2>
          <p>Questions about this policy? <Link to="/contact">Contact us</Link>.</p>
        </div>
      </section>
    </PublicLayout>
  )
}

export function Terms() {
  return (
    <PublicLayout>
      <PageHero title="Terms of use" lead={`Last updated ${UPDATED}`} />
      <section className="s-section">
        <div className="s-container s-container--narrow s-prose">
          <p>By using Canine Connections you agree to these terms.</p>

          <h2>Who can use the site</h2>
          <p>Canine Connections is not intended for children under 13, and you must be at least 13 to create an account.</p>

          <h2>What we do — and don't</h2>
          <p>Canine Connections lists dogs on behalf of independent partner shelters and passes your applications to them. Each shelter decides who adopts its dogs, sets any adoption fee, and is responsible for the dogs in its care and the accuracy of its listings.</p>

          <h2>Your account</h2>
          <ul>
            <li>Give accurate information, including the identity documents you upload.</li>
            <li>Keep your password private; you're responsible for activity on your account.</li>
            <li>One account per person.</li>
          </ul>

          <h2>Acceptable use</h2>
          <ul>
            <li>Don't use the site to harass shelters or other users, or to send spam.</li>
            <li>Don't try to access other people's accounts or data, or interfere with the service.</li>
            <li>Only submit success stories and photos you have the right to share.</li>
          </ul>

          <h2>Copyright</h2>
          <p>We respond to notices of copyright infringement and remove infringing content. We close the accounts of users who repeatedly infringe copyright. See our <Link to="/copyright">copyright and takedown policy</Link> for how to send a notice.</p>

          <h2>Availability</h2>
          <p>We work to keep the site available and listings current, but can't guarantee either. A dog shown as available may have been adopted since the listing was last updated.</p>

          <h2>Changes</h2>
          <p>We may update these terms; the date above shows when they last changed. Continuing to use the site means you accept the updated terms.</p>

          <p>See also our <Link to="/privacy">privacy policy</Link>.</p>
        </div>
      </section>
    </PublicLayout>
  )
}

export function Copyright() {
  const agentLines = [DMCA_AGENT.name, DMCA_AGENT.address, DMCA_AGENT.phone && `Phone: ${DMCA_AGENT.phone}`].filter(Boolean)
  return (
    <PublicLayout>
      <PageHero title="Copyright and takedown policy" lead={`Last updated ${UPDATED}`} />
      <section className="s-section">
        <div className="s-container s-container--narrow s-prose">
          <p>Canine Connections respects the rights of copyright owners and expects its users to do the same. We respond to notices of alleged copyright infringement under the Digital Millennium Copyright Act (17 U.S.C. § 512).</p>

          <h2>Reporting content that infringes your copyright</h2>
          <p>If you believe something on Canine Connections — for example a success story, photo or listing — infringes your copyright, send a written notice to our designated agent (below) that includes:</p>
          <ol>
            <li>Your physical or electronic signature.</li>
            <li>A description of the copyrighted work you believe has been infringed.</li>
            <li>The address (URL) of the material on our site, or enough detail for us to find it.</li>
            <li>Your name, postal address, telephone number and email address.</li>
            <li>A statement that you have a good-faith belief that the use is not authorised by the copyright owner, its agent or the law.</li>
            <li>A statement that the information in your notice is accurate and, under penalty of perjury, that you are the copyright owner or authorised to act on the owner's behalf.</li>
          </ol>
          <p>When we receive a valid notice we remove or disable access to the material promptly and let the person who posted it know.</p>

          <h2>Counter-notices</h2>
          <p>If your content was removed and you believe that was a mistake or that you have the right to use it, you can send our designated agent a counter-notice that includes: your physical or electronic signature; a description of the material and where it appeared before removal; a statement under penalty of perjury that you have a good-faith belief it was removed by mistake or misidentification; and your name, address and telephone number, with a statement that you consent to the jurisdiction of the federal district court for your address (or, if you are outside the United States, any judicial district in which Canine Connections may be found) and will accept service of process from the person who sent the original notice. We forward valid counter-notices to the person who sent the original notice and may restore the material after 10 to 14 business days unless they tell us they have filed a court action.</p>

          <h2>Repeat infringers</h2>
          <p>Each copyright takedown is recorded against the account that posted the content. We close the accounts of users who repeatedly infringe copyright, and we may close an account after a single serious infringement.</p>

          <h2>Designated agent</h2>
          <p>
            {agentLines.map(line => <React.Fragment key={line}>{line}<br /></React.Fragment>)}
            Email: <a href={`mailto:${DMCA_AGENT.email}?subject=${encodeURIComponent("Copyright notice")}`}>{DMCA_AGENT.email}</a>
          </p>
          <p>Please use this address only for copyright notices. For anything else, <Link to="/contact">contact us</Link>.</p>
        </div>
      </section>
    </PublicLayout>
  )
}

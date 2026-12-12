// Two-panel messaging UI for user ↔ shelter chat. The left sidebar lists all existing chat
// sessions; clicking one loads the history and starts a 10-second polling interval to check
// for new messages. On mobile, tapping a session slides to a full-screen chat panel.
// New sessions can be started via router state passed from the ShelterDetails "Message Shelter" button.
import React, { useState, useEffect, useRef, useEffectEvent } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { sendMessage } from "../services/messaging";
import { useToast } from "../context/toast";
import { useIsMobile } from "../hooks/useIsMobile";
import { ArrowLeft, MessageCircle } from "lucide-react"
import "../logged-in.css"

function getInitials(name = "") {
  return name.split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase();
}

// Smart relative timestamp: shows time if today, "Yesterday", weekday if within 7 days, or full date.
function formatTime(dateStr) {
  if (!dateStr) return "";
  const d = new Date(dateStr.replace(" ", "T"));
  if (isNaN(d)) return dateStr;
  const now = new Date();
  const diffDays = Math.floor((now - d) / 86400000);
  if (diffDays === 0) return d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "America/New_York" });
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7)  return d.toLocaleDateString("en-US", { weekday: "short", timeZone: "America/New_York" });
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "America/New_York" });
}

export default function Messages() {
  const userId   = localStorage.getItem("userId");
  const location = useLocation();
  const navigate = useNavigate();
  const { addToast } = useToast();
  const isMobile = useIsMobile();

  const [mobileShowChat, setMobileShowChat] = useState(false);
  const [sessions, setSessions]           = useState([]);
  const [sessionsLoading, setSessionsLoading] = useState(true);

  const [activeShelter, setActiveShelter] = useState(null);
  const [sessionId, setSessionId]         = useState(null);
  const [messages, setMessages]           = useState([]);
  const [chatLoading, setChatLoading]     = useState(false);
  const [newMessage, setNewMessage]       = useState("");
  const [sending, setSending]             = useState(false);

  const messagesEndRef = useRef(null);
  const inputRef       = useRef(null);

  // Effect event: always calls the latest version without re-running the effect.
  const onMountLoad = useEffectEvent(() => loadSessions());
  useEffect(() => {
    onMountLoad();
  }, []);

  // Handle "Message Shelter" button from ShelterDetails
  // Effect event: always calls the latest version without re-running the effect.
  const onOpenFromShelter = useEffectEvent(() => openShelterChat(location.state.shelter));
  useEffect(() => {
    if (location.state?.shelterId && location.state?.shelter) {
      onOpenFromShelter();
    }
  }, [location.state]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    if (!sessionId || !activeShelter) return;
    const interval = setInterval(() => {
      sendMessage("request.chat.history", { session_id: parseInt(sessionId), user_id: parseInt(userId) })
        .then(r => { if (r?.success) setMessages(r.messages || []); })
        .catch(() => {});
    }, 10000);
    return () => clearInterval(interval);
  }, [sessionId, activeShelter, userId]);

  async function loadSessions() {
    setSessionsLoading(true);
    try {
      const result = await sendMessage("request.chat.sessions", { user_id: parseInt(userId) });
      if (result?.success) setSessions(result.sessions || []);
    } catch {
      addToast("Could not load conversations.", "error");
    } finally {
      setSessionsLoading(false);
    }
  }

  async function openShelterChat(shelter) {
    setActiveShelter(shelter);
    setChatLoading(true);
    setMessages([]);
    setSessionId(null);
    if (isMobile) setMobileShowChat(true);
    try {
      const startResult = await sendMessage("request.chat.start", {
        user_id: parseInt(userId),
        shelter_id: parseInt(shelter.shelter_id),
        dog_id: null,
      });
      if (startResult?.success && startResult.session_id) {
        const sid = startResult.session_id;
        setSessionId(sid);
        const histResult = await sendMessage("request.chat.history", {
          session_id: sid,
          user_id: parseInt(userId),
        });
        if (histResult?.success) setMessages(histResult.messages || []);
        // Refresh sidebar to include this shelter if new
        loadSessions();
      } else {
        addToast("Could not open chat session.", "error");
      }
    } catch {
      addToast("Connection error opening chat.", "error");
    } finally {
      setChatLoading(false);
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }

  function handleSelectSession(session) {
    const shelter = {
      shelter_id: session.shelter_id,
      name: session.shelter_name,
      city: session.city,
      state: session.state,
      phone: session.phone,
      email: session.email,
    };
    openShelterChat(shelter);
  }

  async function handleSend(e) {
    e?.preventDefault();
    const text = newMessage.trim();
    if (!text || !sessionId || sending) return;

    // Append the message optimistically so the UI responds immediately; remove it on failure.
    const optimistic = { sender_id: parseInt(userId), message: text, created_at: new Date().toISOString(), first_name: "You", _optimistic: true };
    setMessages(prev => [...prev, optimistic]);
    setNewMessage("");
    setSending(true);

    try {
      const result = await sendMessage("request.chat.message", {
        session_id: parseInt(sessionId),
        sender_id: parseInt(userId),
        message: text,
      });
      if (!result?.success) {
        addToast("Message failed to send.", "error");
        setMessages(prev => prev.filter(m => m !== optimistic));
      } else {
        loadSessions(); // refresh last-message preview in sidebar
      }
    } catch {
      addToast("Could not send message.", "error");
      setMessages(prev => prev.filter(m => m !== optimistic));
    } finally {
      setSending(false);
    }
  }

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSend(); }
  };

  return (
    <div className="app-page app-chat-page">
      <header>
        <h1 className="app-title">Messages</h1>
        <p className="app-lead">Your conversations with rescue shelters.</p>
      </header>

      <div className={`app-card app-chat${isMobile ? " is-single" : ""}`}>
        {(!isMobile || !mobileShowChat) && (
          <div className="app-threads">
            {sessionsLoading ? (
              <p className="app-muted app-pad">Loading...</p>
            ) : sessions.length === 0 ? (
              <div className="app-empty">
                <h2>No conversations yet</h2>
                <p>Visit a shelter to start chatting.</p>
                <button className="btn btn-secondary" onClick={() => navigate("/shelters")}>Browse Shelters</button>
              </div>
            ) : (
              sessions.map(session => (
                <button key={session.session_id} className="app-thread"
                  aria-current={activeShelter?.shelter_id === session.shelter_id ? "true" : undefined}
                  onClick={() => handleSelectSession(session)}>
                  <span className="app-avatar" aria-hidden="true">{getInitials(session.shelter_name)}</span>
                  <span>
                    <strong>{session.shelter_name}</strong>
                    <small>{session.last_message || [session.city, session.state].filter(Boolean).join(", ") || "No messages yet"}</small>
                  </span>
                  {session.last_message_at && <small>{formatTime(session.last_message_at)}</small>}
                </button>
              ))
            )}
          </div>
        )}

        {(!isMobile || mobileShowChat) && (!activeShelter ? (
          <div className="app-empty" style={{ alignSelf: "center" }}>
            <MessageCircle size={40} strokeWidth={1.5} aria-hidden="true" />
            <h2>Select a conversation</h2>
            <p>Or visit a shelter page to start a new one.</p>
          </div>
        ) : (
          <div className="app-conversation">
            <div className="app-conversation-head">
              {isMobile && (
                <button className="app-icon-btn" onClick={() => setMobileShowChat(false)} aria-label="Back to conversations">
                  <ArrowLeft size={18} aria-hidden="true" />
                </button>
              )}
              <span className="app-avatar" aria-hidden="true">{getInitials(activeShelter.name)}</span>
              <div>
                <h2 className="app-h2">{activeShelter.name}</h2>
                <p className="app-muted">{[[activeShelter.city, activeShelter.state].filter(Boolean).join(", "), activeShelter.phone].filter(Boolean).join(", ")}</p>
              </div>
              {activeShelter.shelter_id && (
                <button className="btn btn-secondary" onClick={() => navigate(`/shelters/${activeShelter.shelter_id}`)}>View shelter</button>
              )}
            </div>

            <div className="app-log">
              {chatLoading ? (
                <p className="app-muted" role="status" style={{ margin: "auto" }}>Loading conversation...</p>
              ) : messages.length === 0 ? (
                <p className="app-muted" style={{ margin: "auto" }}>No messages yet. Send one to start the conversation.</p>
              ) : (
                messages.map((msg, idx) => {
                  const isUser = String(msg.sender_id) === String(userId);
                  return (
                    <div key={msg.message_id ?? idx} className={`app-msg${isUser ? " is-mine" : ""}${msg._optimistic ? " is-sending" : ""}`}>
                      <p>{msg.message}</p>
                      <small>{formatTime(msg.sent_at || msg.created_at)}</small>
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            <form className="app-compose" onSubmit={handleSend}>
              <input ref={inputRef} type="text" value={newMessage} onChange={e => setNewMessage(e.target.value)}
                onKeyDown={handleKeyDown} placeholder="Type a message" aria-label="Message" disabled={chatLoading} />
              <button type="submit" className="btn btn-primary" disabled={!newMessage.trim() || sending || chatLoading || !sessionId}>
                {sending ? "Sending..." : "Send"}
              </button>
            </form>
          </div>
        ))}
      </div>
    </div>
  );
}

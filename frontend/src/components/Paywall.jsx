import { useState } from "react";
import { LIGHT_THEMES, DARK_THEMES, getSurface } from "../utils/themes";
import { API_BASE } from "../utils/config";
import VaakifyMark from "./VaakifyMark";
import ManasBadge from "./ManasBadge";

function loadRazorpayCheckout() {
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

const PLANS = [
  {
    id: "monthly",
    label: "Monthly",
    price: "₹69",
    period: "/month",
    tagline: "One-time payment, no auto-renewal",
    features: ["Full access to all languages", "All characters unlocked", "Progress tracking"],
    highlight: false,
  },
  {
    id: "annual",
    label: "Annual",
    price: "₹599",
    period: "/year",
    tagline: "Best value — save 28%",
    features: ["Everything in Monthly", "Over 3 months free (≈ ₹50/month)", "Priority support"],
    highlight: true,
  },
];

export default function Paywall({ name, darkMode, sessionToken, expired, backLabel = "Back", onBack, onNeedLogin, onSubscribed }) {
  const [selectedPlan, setSelectedPlan] = useState("annual");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const bgGradient = darkMode ? DARK_THEMES.DEFAULT.bgGradient : LIGHT_THEMES.DEFAULT.bgGradient;
  const textColor = darkMode ? "#F0DCCF" : "#3A2E2C";
  const labelColor = darkMode ? "#B08F7A" : "#9A7A6A";

  const handleSubscribe = async (planId) => {
    setError("");
    if (!sessionToken) {
      if (onNeedLogin) {
        onNeedLogin();
      } else {
        setError("Please sign in first to choose a plan.");
      }
      return;
    }

    setLoading(true);
    try {
      const sdkLoaded = await loadRazorpayCheckout();
      if (!sdkLoaded || !window.Razorpay) {
        setError("Could not load Razorpay checkout. Check your internet connection and try again.");
        setLoading(false);
        return;
      }

      const orderRes = await fetch(`${API_BASE}/billing/create-order`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: sessionToken, plan_id: planId }),
      });
      const orderData = await orderRes.json();
      if (!orderData.success) {
        setError(orderData.error || "Could not start payment. Please try again.");
        setLoading(false);
        return;
      }

      const rzp = new window.Razorpay({
        key: orderData.key_id,
        amount: orderData.amount,
        currency: orderData.currency || "INR",
        name: "Vaakify",
        description: orderData.plan_label || "Vaakify Subscription",
        order_id: orderData.order_id,
        prefill: orderData.prefill || {},
        theme: { color: "#E8825A" },
        modal: {
          ondismiss: () => setLoading(false),
        },
        handler: async (rzpRes) => {
          try {
            const verifyRes = await fetch(`${API_BASE}/billing/verify`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                token: sessionToken,
                plan_id: planId,
                razorpay_order_id: rzpRes.razorpay_order_id,
                razorpay_payment_id: rzpRes.razorpay_payment_id,
                razorpay_signature: rzpRes.razorpay_signature,
              }),
            });
            const verifyData = await verifyRes.json();
            if (!verifyData.success) {
              setError(verifyData.error || "Payment verification failed. Contact support if charged.");
              setLoading(false);
              return;
            }
            setLoading(false);
            if (onSubscribed) onSubscribed(verifyData);
          } catch {
            setError("Could not confirm your payment right now. Refresh in a moment.");
            setLoading(false);
          }
        },
      });
      rzp.on("payment.failed", (resp) => {
        setError(resp?.error?.description || "Payment was not completed. You can try again.");
        setLoading(false);
      });
      rzp.open();
    } catch {
      setError("Network error while starting checkout. Please try again.");
      setLoading(false);
    }
  };

  return (
    <div role="main" style={{ minHeight: "100vh", background: bgGradient, display: "flex", flexDirection: "column", alignItems: "center", padding: "40px 20px", position: "relative" }}>
      {onBack && (
        <button
          onClick={onBack}
          style={{
            position: "fixed", top: "16px", left: "16px", zIndex: 10, padding: "8px 16px 8px 12px", borderRadius: "999px",
            background: darkMode ? "rgba(42,31,28,0.72)" : "rgba(255,255,255,0.78)",
            backdropFilter: "blur(8px)", WebkitBackdropFilter: "blur(8px)",
            border: darkMode ? "1px solid rgba(240,220,207,0.22)" : "1px solid rgba(58,46,44,0.16)",
            boxShadow: "0 2px 10px rgba(0,0,0,0.12)", cursor: "pointer",
            display: "flex", alignItems: "center", gap: "6px",
            fontFamily: "Nunito, sans-serif", fontWeight: 700, fontSize: "0.92rem",
            color: textColor,
          }}
        >
          <span aria-hidden="true">←</span> {backLabel}
        </button>
      )}

      <div style={{ width: "100%", maxWidth: "960px" }}>

        <div style={{ textAlign: "center", marginBottom: "36px" }}>
          <div style={{ width: "56px", height: "56px", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 10px auto" }}>
            <VaakifyMark size={56} style={{ display: "block", margin: "0 auto" }} />
          </div>
          <h1 style={{ fontFamily: "Nunito, sans-serif", fontSize: "1.9rem", fontWeight: 900, color: textColor, margin: "0 0 8px 0" }}>
            {expired && name ? `${name}'s free trial has ended` : "Choose your plan"}
          </h1>
          <p style={{ color: labelColor, fontSize: "0.95rem", margin: 0, fontFamily: "Nunito, sans-serif" }}>
            Choose a plan to keep practicing
          </p>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: "20px", justifyContent: "center" }}>
          {PLANS.map((plan) => {
            const isSelected = selectedPlan === plan.id;
            return (
              <div
                key={plan.id}
                onClick={() => setSelectedPlan(plan.id)}
                style={{
                  flex: "1 1 260px",
                  maxWidth: "300px",
                  background: getSurface(darkMode, 0.9),
                  borderRadius: "22px",
                  padding: "28px 24px",
                  boxShadow: plan.highlight
                    ? "0 8px 32px rgba(232,130,90,0.28)"
                    : "0 4px 24px rgba(0,0,0,0.08)",
                  border: isSelected ? "2.5px solid #E8825A" : "2.5px solid transparent",
                  cursor: "pointer",
                  position: "relative",
                  transition: "border 0.2s ease, transform 0.2s ease",
                  transform: isSelected ? "translateY(-4px)" : "none",
                }}
              >
                {plan.highlight && (
                  <div style={{
                    position: "absolute", top: "-13px", left: "50%", transform: "translateX(-50%)",
                    background: "#B4532D", color: "#fff", fontSize: "0.75rem", fontWeight: 800,
                    padding: "5px 14px", borderRadius: "999px", fontFamily: "Nunito, sans-serif",
                    letterSpacing: "0.05em", whiteSpace: "nowrap", lineHeight: 1.2, width: "max-content",
                    boxShadow: "0 3px 10px rgba(180,83,45,0.35)",
                  }}>
                    MOST POPULAR
                  </div>
                )}

                <h2 style={{ fontFamily: "Nunito, sans-serif", fontWeight: 800, fontSize: "1.2rem", color: textColor, margin: "10px 0 4px 0" }}>
                  {plan.label}
                </h2>
                <p style={{ color: labelColor, fontSize: "0.8rem", margin: "0 0 16px 0", fontFamily: "Nunito, sans-serif" }}>
                  {plan.tagline}
                </p>

                <div style={{ marginBottom: "18px" }}>
                  <span style={{ fontFamily: "Nunito, sans-serif", fontWeight: 900, fontSize: "2rem", color: textColor }}>
                    {plan.price}
                  </span>
                  <span style={{ fontFamily: "Nunito, sans-serif", fontSize: "0.9rem", color: labelColor }}>
                    {plan.period}
                  </span>
                </div>

                <ul style={{ listStyle: "none", padding: 0, margin: "0 0 22px 0" }}>
                  {plan.features.map((f, i) => (
                    <li key={i} style={{
                      fontFamily: "Nunito, sans-serif", fontSize: "0.85rem", color: textColor,
                      marginBottom: "8px", display: "flex", alignItems: "flex-start", gap: "8px",
                    }}>
                      <span style={{ color: "#6BBF7A", fontWeight: 900 }}>✓</span>
                      {f}
                    </li>
                  ))}
                </ul>

                <button
                  onClick={(e) => { e.stopPropagation(); handleSubscribe(plan.id); }}
                  disabled={loading}
                  style={{
                    width: "100%", padding: "14px", background: isSelected ? "#E8825A" : getSurface(darkMode, 1),
                    color: isSelected ? "#fff" : textColor, border: isSelected ? "none" : "2px solid rgba(0,0,0,0.08)",
                    borderRadius: "14px", fontFamily: "Nunito, sans-serif", fontSize: "0.9rem", fontWeight: 700,
                    cursor: loading ? "not-allowed" : "pointer", opacity: loading ? 0.7 : 1,
                  }}
                >
                  {loading ? "..." : isSelected ? "Continue →" : "Select"}
                </button>
              </div>
            );
          })}
        </div>

        {error && (
          <p style={{ textAlign: "center", color: "#E85A5A", fontSize: "0.85rem", fontWeight: 600, marginTop: "20px", fontFamily: "Nunito, sans-serif" }}>
            {error}
          </p>
        )}

        <p style={{ textAlign: "center", color: labelColor, fontSize: "0.8rem", marginTop: "14px", fontFamily: "Nunito, sans-serif" }}>
          One-time pass, no surprise auto-charges. Secure payment powered by Razorpay.
        </p>
        <div style={{ display: "flex", justifyContent: "center", marginTop: "22px" }}><ManasBadge /></div>
      </div>
    </div>
  );
}

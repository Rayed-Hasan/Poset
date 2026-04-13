// =============================================================================
// ForgotPassword.jsx
// Sends a Supabase password reset email.
// =============================================================================

import { useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { supabase } from "../../lib/supabase";
import toast from "react-hot-toast";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim()) return;

    setLoading(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/auth/reset-password`,
      });

      if (error) throw error;
      setSubmitted(true);
    } catch (err) {
      toast.error(err.message || "Failed to send reset email. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  if (submitted) {
    return (
      <div className="min-h-screen bg-shell flex items-center justify-center px-6">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-md w-full text-center"
        >
          <div className="w-16 h-16 bg-surface rounded-2xl flex items-center justify-center mx-auto mb-6 border border-border">
            <span className="text-2xl">@</span>
          </div>
          <h1 className="text-2xl font-bold text-text-primary mb-3">Check your inbox</h1>
          <p className="text-text-muted text-[14px] leading-relaxed mb-8">
            We sent a password reset link to <strong className="text-text-primary">{email}</strong>.
            It expires in 1 hour.
          </p>
          <Link to="/login" className="text-[13px] font-semibold text-text-primary underline underline-offset-4">
            Back to sign in
          </Link>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-shell flex items-center justify-center px-6">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-md w-full"
      >
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-text-primary mb-2">Reset your password</h1>
          <p className="text-text-muted text-[14px]">Enter your email and we will send you a reset link.</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-[12px] font-semibold text-text-muted uppercase tracking-widest mb-2">
              Email address
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="w-full px-4 py-3 bg-surface border border-border rounded-xl text-[14px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-text-primary transition-colors"
              placeholder="you@company.com"
            />
          </div>

          <button
            type="submit"
            disabled={loading || !email.trim()}
            className="w-full py-3 bg-text-primary text-shell text-[13px] font-bold rounded-xl disabled:opacity-50 transition-opacity"
          >
            {loading ? "Sending..." : "Send reset link"}
          </button>
        </form>

        <p className="mt-6 text-center text-[13px] text-text-muted">
          Remembered it?{" "}
          <Link to="/login" className="text-text-primary font-semibold">Sign in</Link>
        </p>
      </motion.div>
    </div>
  );
}

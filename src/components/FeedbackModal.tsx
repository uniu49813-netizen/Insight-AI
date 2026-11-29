import React, { useState, useEffect } from 'react';
import { 
  Star, 
  X, 
  Send, 
  Loader2, 
  CheckCircle2, 
  AlertCircle, 
  MessageSquareHeart, 
  Mail, 
  ExternalLink,
  Copy,
  Check,
  Sparkles,
  ShieldCheck
} from 'lucide-react';
import { cn } from '../lib/utils';
import { sendGmailEmail } from '../lib/workspace';

export interface FeedbackModalProps {
  isOpen: boolean;
  onClose: () => void;
  userEmail?: string;
  selectedModel?: string;
  screenMode?: string;
  googleAccessToken?: string | null;
}

const CATEGORIES = [
  { id: 'bug', label: 'Bug / Issue', icon: '🐛' },
  { id: 'feature', label: 'Feature Request', icon: '💡' },
  { id: 'ui', label: 'UI & Layout', icon: '🎨' },
  { id: 'performance', label: 'Performance', icon: '⚡' },
  { id: 'general', label: 'General Feedback', icon: '💬' }
] as const;

const RATING_DESCRIPTIONS: Record<number, { label: string; color: string }> = {
  1: { label: '1/5 — Terrible (Encountered critical bugs or breakages)', color: 'text-rose-400' },
  2: { label: '2/5 — Poor (Frustrating experience or repeated issues)', color: 'text-amber-400' },
  3: { label: '3/5 — Okay (Working, but needs several fixes)', color: 'text-yellow-400' },
  4: { label: '4/5 — Good (Helpful and solid with minor rough spots)', color: 'text-lime-400' },
  5: { label: '5/5 — Great! (Loving Insight AI)', color: 'text-emerald-400' }
};

const DEVELOPER_GMAIL = 'uniu49813@gmail.com';

export const FeedbackModal: React.FC<FeedbackModalProps> = ({
  isOpen,
  onClose,
  userEmail = '',
  selectedModel = 'gemini-3.8-flash',
  screenMode = 'desktop',
  googleAccessToken = null
}) => {
  const [rating, setRating] = useState<number>(5);
  const [hoverRating, setHoverRating] = useState<number | null>(null);
  const [category, setCategory] = useState<string>('Bug / Issue');
  const [message, setMessage] = useState<string>('');
  const [contactEmail, setContactEmail] = useState<string>(userEmail);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submitSuccess, setSubmitSuccess] = useState<boolean>(false);
  const [deliveryNote, setDeliveryNote] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copied, setCopied] = useState<boolean>(false);

  // Synchronize email whenever modal opens
  useEffect(() => {
    if (isOpen) {
      if (userEmail && !contactEmail) {
        setContactEmail(userEmail);
      }
      setSubmitSuccess(false);
      setErrorMessage(null);
      setDeliveryNote('');
    }
  }, [isOpen, userEmail]);

  if (!isOpen) return null;

  const currentDisplayRating = hoverRating ?? rating;
  const ratingInfo = RATING_DESCRIPTIONS[currentDisplayRating] || RATING_DESCRIPTIONS[5];
  const starsString = '★'.repeat(rating) + '☆'.repeat(5 - rating);

  const formattedSubject = `[Insight AI Feedback] ${starsString} (${rating}/5) - ${category}`;
  const formattedBody = `================================================
INSIGHT AI - USER FEEDBACK & ISSUE REPORT
================================================

Rating:       ${starsString} (${rating} / 5 Stars)
Category:     ${category}
Date & Time:  ${new Date().toLocaleString()}
User Contact: ${contactEmail.trim() || 'Anonymous / Not provided'}

------------------------------------------------
FEEDBACK & ISSUE DETAILS:
------------------------------------------------
${message.trim() || '[No details entered yet]'}

------------------------------------------------
SYSTEM CONTEXT:
------------------------------------------------
Model:        ${selectedModel}
Screen Mode:  ${screenMode}
Platform:     ${navigator.platform || 'Web'}
================================================
Direct recipient: ${DEVELOPER_GMAIL}`;

  // Gmail Web Compose direct URL
  const gmailWebComposeUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(DEVELOPER_GMAIL)}&su=${encodeURIComponent(
    formattedSubject
  )}&body=${encodeURIComponent(formattedBody)}`;

  // Native mailto URL
  const mailtoUrl = `mailto:${DEVELOPER_GMAIL}?subject=${encodeURIComponent(
    formattedSubject
  )}&body=${encodeURIComponent(formattedBody)}`;

  const handleCopyReport = async () => {
    try {
      await navigator.clipboard.writeText(formattedBody);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch (e) {
      console.warn('Clipboard write failed:', e);
    }
  };

  const handleOpenInGmail = () => {
    window.open(gmailWebComposeUrl, '_blank', 'noopener,noreferrer');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) {
      setErrorMessage('Please enter a brief message describing your feedback or issue.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);
    let note = '';

    try {
      // 1. Try sending via Google Workspace Gmail REST API if active token is present
      if (googleAccessToken) {
        try {
          await sendGmailEmail(googleAccessToken, {
            to: DEVELOPER_GMAIL,
            subject: formattedSubject,
            body: formattedBody
          });
          note = 'Delivered directly through your connected Gmail account!';
        } catch (gmailErr: any) {
          console.warn('[Feedback] Direct Gmail API dispatch note:', gmailErr);
        }
      }

      // 2. Submit to server endpoint to permanently save in data/feedbacks.json and attempt SMTP
      const response = await fetch('/api/send-feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rating,
          category,
          message: message.trim(),
          userEmail: contactEmail.trim() || undefined,
          metadata: {
            selectedModel,
            screenMode,
            url: window.location.href,
            userAgent: navigator.userAgent
          }
        })
      });

      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Failed to submit feedback.');
      }

      if (data.emailSent) {
        note = 'Delivered directly to ' + DEVELOPER_GMAIL + ' via mail transport!';
      } else if (!note) {
        note = 'Feedback safely saved to system records.';
      }

      setDeliveryNote(note);
      setSubmitSuccess(true);
    } catch (err: any) {
      console.error('Feedback submit error:', err);
      setErrorMessage(err.message || 'Unable to submit to server. You can send directly using Gmail Web below.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetAndClose = () => {
    setSubmitSuccess(false);
    setMessage('');
    setRating(5);
    setCategory('Bug / Issue');
    setErrorMessage(null);
    setDeliveryNote('');
    onClose();
  };

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200 select-none"
      onClick={handleResetAndClose}
    >
      <div 
        className="relative w-full max-w-lg bg-zinc-900 border border-zinc-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
        onClick={e => e.stopPropagation()}
      >
        {/* Modal Top Bar */}
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-zinc-800/90 bg-zinc-950/70 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-400 flex items-center justify-center shrink-0 shadow-xs">
              <MessageSquareHeart className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-zinc-100 tracking-tight">Provide Feedback</h2>
              <div className="flex items-center gap-1.5 text-xs text-zinc-400">
                <span>Direct to:</span>
                <span className="text-zinc-200 font-mono font-medium underline decoration-rose-500/40">
                  {DEVELOPER_GMAIL}
                </span>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={handleResetAndClose}
            className="p-1.5 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/80 rounded-lg transition-colors cursor-pointer"
            title="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-4.5 flex-1 min-h-0">
          {submitSuccess ? (
            <div className="py-4 text-center space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center mx-auto shadow-[0_0_25px_rgba(52,211,153,0.25)]">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-lg font-semibold text-zinc-100">Feedback Submitted!</h3>
                <p className="text-xs text-zinc-400 max-w-sm mx-auto leading-relaxed">
                  {deliveryNote || `Your report has been captured for ${DEVELOPER_GMAIL}.`}
                </p>
              </div>

              {/* Summary Card */}
              <div className="p-3.5 rounded-xl bg-zinc-950/70 border border-zinc-800/80 max-w-sm mx-auto text-left text-xs space-y-1.5">
                <div className="flex justify-between items-center text-zinc-400">
                  <span>Rating:</span>
                  <span className="text-amber-400 font-mono font-semibold">{starsString} ({rating}/5)</span>
                </div>
                <div className="flex justify-between items-center text-zinc-400">
                  <span>Category:</span>
                  <span className="text-zinc-200 font-medium">{category}</span>
                </div>
                <div className="flex justify-between items-center text-zinc-400">
                  <span>Developer Inbox:</span>
                  <span className="text-rose-300 font-mono">{DEVELOPER_GMAIL}</span>
                </div>
              </div>

              {/* Instant Gmail Web Option */}
              <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/25 max-w-sm mx-auto text-left space-y-2">
                <div className="text-[11px] text-zinc-300 font-medium leading-relaxed">
                  Want to also open this directly in Gmail from your personal account to ensure 100% immediate delivery?
                </div>
                <button
                  type="button"
                  onClick={handleOpenInGmail}
                  className="w-full py-2 px-3 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/40 font-semibold text-xs transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>Open in Gmail (Web Compose)</span>
                  <ExternalLink className="w-3 h-3 text-rose-400" />
                </button>
              </div>

              <div className="pt-2 flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={handleCopyReport}
                  className="px-4 py-2 rounded-xl bg-zinc-800 text-zinc-300 font-medium text-xs hover:bg-zinc-700 transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Copied' : 'Copy Report'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleResetAndClose}
                  className="px-6 py-2 rounded-xl bg-emerald-500 text-zinc-950 font-semibold text-xs hover:bg-emerald-400 transition-colors cursor-pointer shadow-md"
                >
                  Done
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4.5">
              {/* Star Rating Section */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-zinc-200">
                    Your Rating <span className="text-rose-400">*</span>
                  </label>
                  <span className="text-[11px] font-mono text-amber-400 font-semibold bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 rounded-md">
                    {currentDisplayRating} / 5 Stars
                  </span>
                </div>

                <div className="flex items-center gap-1 p-2 rounded-xl bg-zinc-950/70 border border-zinc-800/80 justify-center">
                  {[1, 2, 3, 4, 5].map((starVal) => {
                    const isFilled = starVal <= currentDisplayRating;
                    return (
                      <button
                        key={`star-${starVal}`}
                        type="button"
                        onClick={() => setRating(starVal)}
                        onMouseEnter={() => setHoverRating(starVal)}
                        onMouseLeave={() => setHoverRating(null)}
                        className="p-2 rounded-lg transition-transform hover:scale-120 active:scale-95 focus:outline-hidden cursor-pointer"
                        title={`${starVal} Star${starVal > 1 ? 's' : ''}`}
                        aria-label={`Rate ${starVal} Star${starVal > 1 ? 's' : ''}`}
                      >
                        <Star
                          className={cn(
                            "w-7 h-7 transition-all duration-150",
                            isFilled
                              ? "fill-amber-400 text-amber-400 drop-shadow-[0_0_10px_rgba(251,191,36,0.7)]"
                              : "text-zinc-600 hover:text-zinc-400"
                          )}
                        />
                      </button>
                    );
                  })}
                </div>

                <p className={cn("text-[11px] text-center font-medium transition-colors", ratingInfo.color)}>
                  {ratingInfo.label}
                </p>
              </div>

              {/* Feedback Category Pills */}
              <div className="space-y-2">
                <label className="text-xs font-semibold text-zinc-200">
                  Category
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {CATEGORIES.map((cat) => {
                    const isSelected = category === cat.label;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setCategory(cat.label)}
                        className={cn(
                          "px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer flex items-center gap-1.5 border",
                          isSelected
                            ? "bg-rose-500/20 border-rose-500/50 text-rose-300 shadow-xs"
                            : "bg-zinc-950/50 border-zinc-800 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/60"
                        )}
                      >
                        <span>{cat.icon}</span>
                        <span>{cat.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Message Details Textarea */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="feedback-message" className="text-xs font-semibold text-zinc-200">
                    What's happening? Describe the issue or idea <span className="text-rose-400">*</span>
                  </label>
                  <span className="text-[10px] text-zinc-500 font-mono">
                    {message.length}/1000
                  </span>
                </div>
                <textarea
                  id="feedback-message"
                  value={message}
                  onChange={(e) => setMessage(e.target.value.slice(0, 1000))}
                  placeholder="Describe any bugs, unexpected behavior, broken features, or improvements you would like..."
                  rows={4}
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950/80 border border-zinc-800 text-zinc-100 placeholder-zinc-500 text-xs focus:outline-hidden focus:border-rose-500/50 focus:ring-1 focus:ring-rose-500/30 transition-all resize-none leading-relaxed"
                />
              </div>

              {/* User Email Input (Optional) */}
              <div className="space-y-1.5">
                <label htmlFor="contact-email" className="text-xs font-semibold text-zinc-200">
                  Your Email <span className="text-zinc-500 font-normal">(optional, for replies)</span>
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-zinc-500">
                    <Mail className="w-3.5 h-3.5" />
                  </div>
                  <input
                    id="contact-email"
                    type="email"
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    placeholder="you@gmail.com"
                    className="w-full pl-9 pr-3.5 py-2 rounded-xl bg-zinc-950/80 border border-zinc-800 text-zinc-100 placeholder-zinc-500 text-xs focus:outline-hidden focus:border-rose-500/50 focus:ring-1 focus:ring-rose-500/30 transition-all"
                  />
                </div>
              </div>

              {/* Error Alert */}
              {errorMessage && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
                  <div className="space-y-1 flex-1">
                    <p>{errorMessage}</p>
                    <button
                      type="button"
                      onClick={handleOpenInGmail}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-300 hover:underline mt-0.5 cursor-pointer"
                    >
                      <ExternalLink className="w-3 h-3" />
                      Open directly in Gmail Web Composer
                    </button>
                  </div>
                </div>
              )}

              {/* Direct Gmail One-Tap Banner */}
              <div className="p-2.5 rounded-xl bg-zinc-950/60 border border-zinc-800/80 flex items-center justify-between gap-2">
                <div className="text-[11px] text-zinc-400 truncate">
                  Prefer sending directly from your personal Gmail?
                </div>
                <button
                  type="button"
                  onClick={handleOpenInGmail}
                  className="px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/30 text-[11px] font-semibold transition-colors flex items-center gap-1 shrink-0 cursor-pointer"
                  title="Opens mail.google.com with pre-filled message"
                >
                  <Mail className="w-3 h-3" />
                  <span>Open in Gmail</span>
                  <ExternalLink className="w-2.5 h-2.5" />
                </button>
              </div>

              {/* Action Buttons */}
              <div className="pt-2 flex items-center justify-between gap-2 border-t border-zinc-800/80">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyReport}
                    className="text-[11px] text-zinc-400 hover:text-zinc-200 inline-flex items-center gap-1 transition-colors cursor-pointer"
                    title="Copy formatted feedback report to clipboard"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-zinc-500" />}
                    <span>{copied ? 'Copied' : 'Copy'}</span>
                  </button>

                  <a
                    href={mailtoUrl}
                    className="text-[11px] text-zinc-400 hover:text-zinc-200 inline-flex items-center gap-1 transition-colors cursor-pointer ml-1"
                    title="Open in your default desktop or phone mail app"
                  >
                    <Mail className="w-3.5 h-3.5 text-zinc-500" />
                    <span>Mail App</span>
                  </a>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleResetAndClose}
                    disabled={isSubmitting}
                    className="px-3.5 py-2 rounded-xl text-xs font-medium text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/60 transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting || !message.trim()}
                    className={cn(
                      "px-4.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer shadow-md",
                      isSubmitting || !message.trim()
                        ? "bg-zinc-800 text-zinc-500 cursor-not-allowed opacity-60"
                        : "bg-rose-500 text-white hover:bg-rose-600 shadow-rose-500/20 active:scale-98"
                    )}
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Sending to Gmail...</span>
                      </>
                    ) : (
                      <>
                        <Send className="w-3.5 h-3.5" />
                        <span>Send Feedback</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

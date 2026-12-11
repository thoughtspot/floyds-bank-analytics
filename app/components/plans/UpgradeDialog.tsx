"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { DEMO_USER, PRODUCT_NAME, BANK_NAME } from "../brand";
import { CheckIcon, CloseIcon, LockIcon, ShieldIcon } from "../icons";
import {
  applyPlan,
  FEATURE_ORDER,
  FEATURES,
  firstName,
  formatQuestions,
  gbp,
  initials,
  PLAN_ORDER,
  PLANS,
  planHasFeature,
  planLabel,
  planRank,
  renewalDate,
  useAccount,
  useUsage,
  VAT_RATE,
  type FeatureId,
  type Plan,
} from "./plans";

/*
 * The upgrade flow. It opens on Scout's question limit, on a locked feature, or
 * from the plan badge. Everything is simulated: booking a meeting or paying only
 * changes the demo's local plan settings. Payment details stay in this
 * component's state and are never stored or sent anywhere.
 */

export type UpgradeReason =
  | { kind: "limit" }
  | { kind: "feature"; feature: FeatureId }
  | { kind: "browse" };

export type UpgradeOutcome =
  | { kind: "meeting"; when: Date; rep: string }
  | { kind: "upgrade"; plan: Plan; available: number | null };

type Step = "plans" | "meeting" | "booked" | "checkout" | "processing" | "paid";
type Cycle = "monthly" | "annual";
type Method = "account" | "card";

const day = (date: Date, options: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" }) =>
  date.toLocaleDateString("en-GB", options);
const time = (date: Date) =>
  date.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

const BUTTON =
  "inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 disabled:cursor-not-allowed disabled:opacity-50";
const PRIMARY = `${BUTTON} bg-brand-700 text-white hover:bg-brand-800`;
const GHOST = `${BUTTON} border border-line bg-white text-ink hover:border-brand-300 hover:bg-brand-50`;
const EYEBROW = "text-xs font-bold uppercase tracking-[0.14em] text-brand-600";
const TITLE =
  "mt-1.5 text-2xl font-extrabold tracking-tight text-ink sm:text-[28px] sm:leading-tight sm:short:text-2xl";
const INPUT =
  "w-full rounded-lg border border-line bg-white px-3 py-2.5 text-sm text-ink outline-none placeholder:text-muted focus:border-brand-600 focus:ring-2 focus:ring-brand-100";

export default function UpgradeDialog({
  reason,
  onClose,
  onDone,
}: {
  reason: UpgradeReason;
  onClose: () => void;
  onDone: (outcome: UpgradeOutcome) => void;
}) {
  const usage = useUsage();
  const account = useAccount();
  const current = PLANS[usage.plan];
  // The next plan up that can be bought online (Enterprise is sales-led).
  const target = PLAN_ORDER.map((id) => PLANS[id]).find(
    (plan) => planRank(plan.id) > planRank(current.id) && plan.monthly !== null,
  );
  const [step, setStep] = useState<Step>("plans");
  const [cycle, setCycle] = useState<Cycle>("annual");
  const [meeting, setMeeting] = useState<{ when: Date; attendees: string } | null>(null);
  // Kept apart from `target`: once the upgrade applies, the "next plan up" changes.
  const [receipt, setReceipt] = useState<(Receipt & { plan: Plan }) | null>(null);
  const busy = step === "processing";
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || busy) return;
      event.stopImmediatePropagation();
      onClose();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose, busy]);

  // Each step starts at the top, with focus inside the dialog.
  useEffect(() => {
    dialogRef.current?.scrollTo({ top: 0 });
    dialogRef.current?.focus();
  }, [step]);

  return createPortal(
    <div
      // Clicks in the flow don't close Scout's chat behind it (see ScoutChat).
      data-scout-trigger
      className="fixed inset-0 z-[70] flex items-start justify-center overflow-y-auto bg-brand-950/55 p-3 backdrop-blur-[2px] sm:items-center sm:p-6 sm:short:p-3"
      onClick={busy ? undefined : onClose}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={`Upgrade your ${PRODUCT_NAME} plan`}
        onClick={(event) => event.stopPropagation()}
        // On laptop-height screens the whole dialog renders at 92%; its height cap is divided by
        // the same factor so it still reaches the window's edge.
        className={`motion-rise relative max-h-[calc(100dvh-1.5rem)] w-full overflow-y-auto rounded-2xl bg-white shadow-2xl shadow-brand-950/30 outline-none sm:max-h-[calc(100dvh-3rem)] sm:short:max-h-[calc((100dvh-1.5rem)/0.92)] sm:short:[zoom:0.92] ${
          step === "plans" || step === "checkout" || step === "processing"
            ? "max-w-5xl"
            : step === "meeting"
              ? "max-w-4xl"
              : "max-w-2xl"
        }`}
        style={{ ["--rise-delay" as string]: "0ms" }}
      >
        <button
          type="button"
          aria-label="Close"
          onClick={onClose}
          disabled={busy}
          className="absolute top-3 right-3 z-10 rounded-md p-1.5 text-muted transition-colors hover:bg-surface hover:text-ink disabled:opacity-40"
        >
          <CloseIcon className="size-5" />
        </button>

        {step === "plans" && (
          <PlansStep
            reason={reason}
            current={current}
            target={target}
            cycle={cycle}
            onCycle={setCycle}
            onCheckout={() => setStep("checkout")}
            onMeeting={() => setStep("meeting")}
            onLater={onClose}
          />
        )}
        {step === "meeting" && (
          <MeetingStep
            reason={reason}
            current={current}
            onBack={() => setStep("plans")}
            onBooked={(booked) => {
              setMeeting(booked);
              setStep("booked");
              onDone({ kind: "meeting", when: booked.when, rep: account.repName });
            }}
          />
        )}
        {step === "booked" && meeting && <BookedStep meeting={meeting} onClose={onClose} />}
        {(step === "checkout" || step === "processing") && target && (
          <CheckoutStep
            current={current}
            target={target}
            cycle={cycle}
            onCycle={setCycle}
            processing={step === "processing"}
            onBack={() => setStep("plans")}
            onPay={(paid) => {
              setStep("processing");
              // Authorisation, confirmation, plan activation.
              window.setTimeout(() => {
                applyPlan(target.id);
                setReceipt({ ...paid, plan: target });
                setStep("paid");
                onDone({
                  kind: "upgrade",
                  plan: target,
                  available: target.questions === null ? null : Math.max(0, target.questions - usage.used),
                });
              }, 3200);
            }}
          />
        )}
        {step === "paid" && receipt && (
          <PaidStep plan={receipt.plan} receipt={receipt} used={usage.used} onClose={onClose} />
        )}
      </div>
    </div>,
    document.body,
  );
}

// ---------------------------------------------------------------------------
// 1. Why, and the plans
// ---------------------------------------------------------------------------

function PlansStep({
  reason,
  current,
  target,
  cycle,
  onCycle,
  onCheckout,
  onMeeting,
  onLater,
}: {
  reason: UpgradeReason;
  current: Plan;
  target?: Plan;
  cycle: Cycle;
  onCycle: (cycle: Cycle) => void;
  onCheckout: () => void;
  onMeeting: () => void;
  onLater: () => void;
}) {
  const usage = useUsage();
  const account = useAccount();
  // When the dialog opened: the days left are counted from then.
  const [openedAt] = useState(() => new Date());
  const renews = renewalDate(openedAt);
  const daysLeft = Math.ceil((renews.getTime() - openedAt.getTime()) / 86_400_000);
  const wanted = reason.kind === "feature" ? FEATURES[reason.feature] : undefined;
  const atLimit = reason.kind === "limit" || (usage.enabled && usage.used >= usage.total);
  const metered = usage.enabled && current.questions !== null;
  const pct = Math.min(100, (usage.used / Math.max(1, usage.total)) * 100);
  const rep = firstName(account.repName);

  return (
    <div className="p-5 sm:p-8 sm:short:px-7 sm:short:py-6">
      <p className={EYEBROW}>
        {wanted ? "Not in your plan" : atLimit && metered ? "Monthly limit reached" : "Plans & billing"}
      </p>
      <h2 className={`${TITLE} max-w-3xl pr-8`}>
        {wanted
          ? `Unlock ${wanted.phrase} with the ${planLabel(wanted.plan)}.`
          : atLimit && metered
            ? `You’ve used all ${formatQuestions(current.questions)} Scout questions on your ${planLabel(current)} this month.`
            : target
              ? `Get more from ${PRODUCT_NAME} with the ${planLabel(target)}.`
              : `You’re on the ${planLabel(current)}.`}
      </h2>
      <p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted">
        {wanted ? (
          <>
            {wanted.blurb} It’s included in the {planLabel(wanted.plan)} and above; {account.company} is
            on the {planLabel(current)}. Upgrade now, or talk to {rep}, your relationship manager, about
            the right fit.
          </>
        ) : (
          <>
            Your allowance renews on{" "}
            <strong className="text-ink">{day(renews, { day: "numeric", month: "long" })}</strong> ({daysLeft}{" "}
            {daysLeft === 1 ? "day" : "days"}). Upgrade now to keep the analysis going, or talk to {rep} about
            the right plan for {account.company}.
          </>
        )}
      </p>

      {/* Usage on the left, the billing cycle on the right: one row keeps the plans in view. */}
      <div className="mt-5 flex flex-wrap items-end gap-x-10 gap-y-4 short:mt-4">
        {!wanted && metered && (
          <div className="max-w-xl min-w-64 flex-1">
            <div className="h-2 overflow-hidden rounded-full bg-surface" aria-hidden="true">
              <span
                className={`block h-full rounded-full ${pct >= 100 ? "bg-loss" : "bg-brand-600"}`}
                style={{ width: `${pct}%` }}
              />
            </div>
            <div className="mt-1.5 flex flex-wrap justify-between gap-2 text-xs text-muted">
              <span>
                <strong className="text-ink">{usage.used.toLocaleString("en-GB")}</strong> of{" "}
                {formatQuestions(current.questions)} questions used
              </span>
              <span>
                Billing period {day(new Date(renews.getFullYear(), renews.getMonth() - 1, 1))} –{" "}
                {day(new Date(renews.getTime() - 86_400_000))}
              </span>
            </div>
          </div>
        )}
        <div className="ml-auto flex items-center gap-3">
          <span className="hidden text-xs text-muted sm:block">Prices exclude VAT</span>
          <CycleToggle cycle={cycle} onCycle={onCycle} />
        </div>
      </div>

      <div className="mt-6 grid gap-4 short:mt-5 md:grid-cols-3">
        {PLAN_ORDER.map((id) => {
          const plan = PLANS[id];
          const isCurrent = id === current.id;
          // A feature's plan is the one to buy, even when it's sales-led (Enterprise).
          const isTarget = id === (wanted?.plan ?? target?.id);
          const price = cycle === "annual" ? plan.annualMonthly : plan.monthly;
          const below = planRank(id) < planRank(current.id);
          return (
            <article
              key={id}
              className={`relative flex flex-col rounded-xl border p-5 short:p-4 ${
                isTarget && !isCurrent
                  ? "border-brand-600 bg-brand-50/50 shadow-lg shadow-brand-900/10 ring-1 ring-brand-600"
                  : "border-line bg-white"
              }`}
            >
              {isTarget && !isCurrent && (
                <span className="absolute -top-2.5 left-5 rounded-full bg-brand-700 px-2.5 py-0.5 text-[11px] font-bold text-white">
                  {wanted ? "Unlocks it" : "Recommended"}
                </span>
              )}
              {isCurrent && (
                <span className="absolute -top-2.5 left-5 rounded-full bg-surface px-2.5 py-0.5 text-[11px] font-bold text-muted ring-1 ring-line">
                  Current plan
                </span>
              )}
              <h3 className="text-lg font-extrabold text-ink">{plan.name}</h3>
              <p className="mt-0.5 min-h-10 text-xs text-muted short:min-h-8">{plan.tagline}</p>
              <p className="mt-3 flex items-baseline gap-1.5 short:mt-2">
                {price === null ? (
                  <strong className="text-3xl font-extrabold tracking-tight text-ink short:text-[26px]">Custom</strong>
                ) : (
                  <>
                    <strong className="text-3xl font-extrabold tracking-tight text-ink short:text-[26px]">
                      {gbp(price, false)}
                    </strong>
                    <span className="text-xs text-muted">
                      / month{cycle === "annual" ? ", billed annually" : ""}
                    </span>
                  </>
                )}
              </p>
              <div className="mt-4 short:mt-3">
                {isCurrent ? (
                  <button type="button" className={`${GHOST} w-full`} disabled>
                    Your plan
                  </button>
                ) : plan.monthly === null ? (
                  <button type="button" className={`${GHOST} w-full`} onClick={onMeeting}>
                    Talk to {rep}
                  </button>
                ) : below ? (
                  <button type="button" className={`${GHOST} w-full`} disabled>
                    Included in your plan
                  </button>
                ) : (
                  <button type="button" className={`${PRIMARY} w-full`} onClick={onCheckout}>
                    Upgrade to {plan.name} →
                  </button>
                )}
              </div>
              <ul className="mt-4 space-y-2 text-sm short:mt-3 short:space-y-1.5 short:text-[13px]">
                {plan.features.map((feature) => (
                  <li key={feature} className="flex gap-2 text-ink">
                    <CheckIcon className="mt-0.5 size-4 shrink-0 text-brand-600" />
                    {feature}
                  </li>
                ))}
                <li aria-hidden="true" className="!mt-3 border-t border-dashed border-line" />
                {FEATURE_ORDER.map((feature) => {
                  const included = planHasFeature(id, feature);
                  return (
                    <li
                      key={feature}
                      className={`flex gap-2 ${included ? "text-ink" : "text-muted/70"} ${
                        reason.kind === "feature" && reason.feature === feature ? "font-bold" : ""
                      }`}
                    >
                      {included ? (
                        <CheckIcon className="mt-0.5 size-4 shrink-0 text-brand-600" />
                      ) : (
                        <LockIcon className="mt-0.5 size-4 shrink-0" />
                      )}
                      <span className="min-w-0 flex-1">{FEATURES[feature].name}</span>
                      {!included && (
                        <span className="shrink-0 text-[11px] font-semibold">
                          {PLANS[FEATURES[feature].plan].name}+
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </article>
          );
        })}
      </div>

      <div className="mt-6 flex flex-col gap-3 short:mt-4 sm:flex-row sm:items-center sm:justify-between">
        <button
          type="button"
          onClick={onMeeting}
          className="flex items-center gap-3 rounded-xl border border-line bg-surface/60 px-4 py-3 text-left short:py-2 text-sm transition-colors hover:border-brand-300 hover:bg-brand-50"
        >
          <RepAvatar name={account.repName} />
          <span className="text-muted">
            <strong className="text-ink">Not sure which plan fits?</strong> Book 30 minutes with{" "}
            {account.repName}, your relationship manager.
          </span>
          <span aria-hidden="true" className="text-brand-700">
            →
          </span>
        </button>
        <button
          type="button"
          onClick={onLater}
          className="self-end text-sm font-semibold text-muted underline-offset-4 hover:text-ink hover:underline sm:self-auto"
        >
          Remind me later
        </button>
      </div>
    </div>
  );
}

function CycleToggle({ cycle, onCycle, compact = false }: { cycle: Cycle; onCycle: (cycle: Cycle) => void; compact?: boolean }) {
  return (
    <div role="radiogroup" aria-label="Billing cycle" className="inline-flex rounded-lg bg-surface p-1 ring-1 ring-line">
      {(["monthly", "annual"] as Cycle[]).map((option) => (
        <button
          key={option}
          type="button"
          role="radio"
          aria-checked={cycle === option}
          onClick={() => onCycle(option)}
          className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-bold transition-colors ${
            cycle === option ? "bg-white text-ink shadow-sm" : "text-muted hover:text-ink"
          }`}
        >
          {option === "monthly" ? "Monthly" : "Annual"}
          {option === "annual" && (
            <span className="rounded-full bg-brand-100 px-1.5 py-px text-[10px] font-bold text-brand-800">
              {compact ? "−20%" : "Save 20%"}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}

function RepAvatar({ name, large = false }: { name: string; large?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`grid shrink-0 place-items-center rounded-full bg-linear-to-br from-brand-600 to-brand-900 font-bold text-white ${
        large ? "size-12 text-base" : "size-9 text-xs"
      }`}
    >
      {initials(name)}
    </span>
  );
}

// ---------------------------------------------------------------------------
// 2a. Book a plan review with the relationship manager
// ---------------------------------------------------------------------------

const SLOTS = ["09:30", "10:30", "11:30", "13:00", "14:00", "15:30", "16:30"];

/** The next `count` business days, starting tomorrow. */
function businessDays(count: number): Date[] {
  const days: Date[] = [];
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  while (days.length < count) {
    date.setDate(date.getDate() + 1);
    if (date.getDay() !== 0 && date.getDay() !== 6) days.push(new Date(date));
  }
  return days;
}

/** Some slots are taken (stable per day), so the calendar looks lived-in. */
const slotTaken = (date: Date, index: number) => (date.getDate() * 7 + index * 13) % 5 === 0;

function MeetingStep({
  reason,
  current,
  onBack,
  onBooked,
}: {
  reason: UpgradeReason;
  current: Plan;
  onBack: () => void;
  onBooked: (meeting: { when: Date; attendees: string }) => void;
}) {
  const account = useAccount();
  const days = useMemo(() => businessDays(5), []);
  const [dayIndex, setDayIndex] = useState(0);
  const [slot, setSlot] = useState<string | null>(null);
  const [attendees, setAttendees] = useState<string>(DEMO_USER.email);
  const [agenda, setAgenda] = useState(
    reason.kind === "feature"
      ? `We'd like ${FEATURES[reason.feature].phrase} for ${account.company}. Compare Professional and Enterprise, and what moving up would cost.`
      : `Scout reached the ${formatQuestions(current.questions)}-question limit on our ${planLabel(current)} on ${day(new Date(), { day: "numeric", month: "long" })}. Review our usage and compare Professional and Enterprise for ${account.company}.`,
  );
  const [sending, setSending] = useState(false);
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone.replace(/_/g, " ");

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!slot) return;
    const [hours, minutes] = slot.split(":").map(Number);
    const when = new Date(days[dayIndex]);
    when.setHours(hours, minutes, 0, 0);
    setSending(true);
    window.setTimeout(() => onBooked({ when, attendees }), 1100);
  };

  return (
    <form className="p-5 sm:p-8 sm:short:px-7 sm:short:py-6" onSubmit={submit}>
      <BackButton onClick={onBack} />
      <p className={EYEBROW}>Talk to your relationship team</p>
      <h2 className={TITLE}>Book a plan review with {firstName(account.repName)}</h2>

      {/* Two columns from lg up: when on the left, who and what on the right. */}
      <div className="mt-5 grid gap-x-8 gap-y-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <div>
          <div className="flex items-center gap-4 rounded-xl border border-line bg-surface/60 p-4">
            <RepAvatar name={account.repName} large />
            <div className="min-w-0 flex-1 leading-tight">
              <p className="font-bold text-ink">{account.repName}</p>
              <p className="mt-0.5 text-xs text-muted">{account.repTitle}</p>
              <p className="mt-0.5 truncate text-xs text-brand-700">{account.repEmail}</p>
              <p className="mt-1.5 flex items-center gap-1.5 text-xs text-muted">
                <span className="size-2 shrink-0 rounded-full bg-brand-500" /> Usually replies within 2 business hours
              </p>
            </div>
          </div>

          <p className="mt-4 text-sm text-muted">
            <strong className="text-ink">Plan review</strong> · 30 minutes · Video call (link in the invitation)
          </p>

          <fieldset className="mt-5">
            <legend className="text-xs font-bold uppercase tracking-wide text-muted">Pick a day</legend>
            <div className="mt-2 grid grid-cols-5 gap-2">
              {days.map((date, index) => (
                <button
                  key={date.toISOString()}
                  type="button"
                  aria-pressed={index === dayIndex}
                  onClick={() => {
                    setDayIndex(index);
                    setSlot(null);
                  }}
                  className={`flex flex-col items-center rounded-lg border py-2 text-xs transition-colors ${
                    index === dayIndex
                      ? "border-brand-700 bg-brand-700 text-white"
                      : "border-line bg-white text-muted hover:border-brand-300"
                  }`}
                >
                  <span>{day(date, { weekday: "short" })}</span>
                  <strong className={`text-lg ${index === dayIndex ? "text-white" : "text-ink"}`}>{date.getDate()}</strong>
                  <span>{day(date, { month: "short" })}</span>
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset className="mt-5">
            <legend className="text-xs font-bold uppercase tracking-wide text-muted">
              Available times <span className="font-normal normal-case">({zone})</span>
            </legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {SLOTS.map((option, index) => {
                const taken = slotTaken(days[dayIndex], index);
                return (
                  <button
                    key={option}
                    type="button"
                    disabled={taken}
                    aria-pressed={slot === option}
                    onClick={() => setSlot(option)}
                    className={`rounded-lg border px-3.5 py-2 text-sm font-semibold tabular-nums transition-colors disabled:cursor-not-allowed disabled:border-dashed disabled:text-muted/50 disabled:line-through ${
                      slot === option
                        ? "border-brand-700 bg-brand-50 text-brand-900 ring-1 ring-brand-700"
                        : "border-line bg-white text-ink hover:border-brand-300"
                    }`}
                  >
                    {option}
                  </button>
                );
              })}
            </div>
          </fieldset>
        </div>

        <div className="flex flex-col gap-4">
          <Field label="Attendees">
            <input
              className={INPUT}
              value={attendees}
              onChange={(event) => setAttendees(event.target.value)}
              placeholder="you@company.co.uk, colleague@company.co.uk"
            />
          </Field>
          <Field label="What would you like to cover?">
            <textarea
              className={`${INPUT} resize-none`}
              rows={4}
              value={agenda}
              onChange={(event) => setAgenda(event.target.value)}
            />
          </Field>
          <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-1">
            <span className="text-sm text-muted">
              {slot
                ? `${day(days[dayIndex], { weekday: "long", day: "numeric", month: "long" })} at ${slot}`
                : "Choose a time to continue"}
            </span>
            <button type="submit" className={PRIMARY} disabled={!slot || sending}>
              {sending ? "Booking…" : "Book meeting →"}
            </button>
          </div>
        </div>
      </div>
    </form>
  );
}

function BookedStep({ meeting, onClose }: { meeting: { when: Date; attendees: string }; onClose: () => void }) {
  const account = useAccount();
  const end = new Date(meeting.when.getTime() + 30 * 60_000);

  // A calendar file built in the browser from the booking above.
  const downloadIcs = () => {
    const stamp = (date: Date) => date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
    const ics = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      `PRODID:-//${BANK_NAME}//${PRODUCT_NAME} plan review//EN`,
      "BEGIN:VEVENT",
      `UID:${crypto.randomUUID()}@floydsbank.example`,
      `DTSTAMP:${stamp(new Date())}`,
      `DTSTART:${stamp(meeting.when)}`,
      `DTEND:${stamp(end)}`,
      `SUMMARY:${PRODUCT_NAME} plan review with ${account.repName}`,
      `DESCRIPTION:Plan review for ${account.company}. Video link in the invitation from ${account.repEmail}.`,
      `ORGANIZER;CN=${account.repName}:mailto:${account.repEmail}`,
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");
    const url = URL.createObjectURL(new Blob([ics], { type: "text/calendar" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "bankalytics-plan-review.ics";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="p-5 text-center sm:p-8 sm:short:py-6">
      <DoneMark />
      <p className={`${EYEBROW} mt-4`}>Meeting booked</p>
      <h2 className={TITLE}>You’re all set with {firstName(account.repName)}.</h2>
      <Ticket
        rows={[
          [
            "When",
            `${day(meeting.when, { weekday: "long", day: "numeric", month: "long" })} · ${time(meeting.when)}–${time(end)}`,
          ],
          ["With", `${account.repName}, ${account.repTitle}`],
          ["Invitation sent to", meeting.attendees || "—"],
        ]}
      />
      <p className="mx-auto mt-4 max-w-md text-sm text-muted">
        {firstName(account.repName)} will come prepared with how your teams use {PRODUCT_NAME}. Meanwhile,
        your Scout questions renew on {day(renewalDate(), { day: "numeric", month: "long" })}.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <button type="button" className={GHOST} onClick={downloadIcs}>
          Add to calendar (.ics)
        </button>
        <button type="button" className={PRIMARY} onClick={onClose}>
          Done
        </button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 2b. Checkout
// ---------------------------------------------------------------------------

type Receipt = {
  invoice: string;
  amount: number;
  paidWith: string;
  email: string;
  date: Date;
  cycle: Cycle;
};

const digits = (value: string) => value.replace(/\D/g, "");

/** A made-up invoice number, such as FB-2026-48213. */
function invoiceNumber() {
  return `FB-${new Date().getFullYear()}-${String(Math.floor(10000 + Math.random() * 89999))}`;
}

function cardBrand(number: string): "Visa" | "Mastercard" | "Amex" | null {
  const d = digits(number);
  if (/^4/.test(d)) return "Visa";
  if (/^(5[1-5]|2[2-7])/.test(d)) return "Mastercard";
  if (/^3[47]/.test(d)) return "Amex";
  return null;
}

function luhn(number: string) {
  const d = digits(number);
  if (d.length < 13) return false;
  let sum = 0;
  for (let i = 0; i < d.length; i++) {
    let n = Number(d[d.length - 1 - i]);
    if (i % 2) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
  }
  return sum % 10 === 0;
}

const formatCard = (value: string) => digits(value).slice(0, 19).replace(/(\d{4})(?=\d)/g, "$1 ");

const formatExpiry = (value: string) => {
  const d = digits(value).slice(0, 4);
  return d.length > 2 ? `${d.slice(0, 2)} / ${d.slice(2)}` : d;
};

function expiryValid(value: string) {
  const d = digits(value);
  if (d.length !== 4) return false;
  const month = Number(d.slice(0, 2));
  const year = 2000 + Number(d.slice(2));
  if (month < 1 || month > 12) return false;
  const now = new Date();
  return year > now.getFullYear() || (year === now.getFullYear() && month >= now.getMonth() + 1);
}

const round = (n: number) => Math.round(n * 100) / 100;

/** What's due today: the new plan for the rest of the period, less unused time on the current one, plus VAT. */
function quote(current: Plan, target: Plan, cycle: Cycle) {
  const now = new Date();
  const renews = renewalDate(now);
  const periodDays = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const daysLeft = Math.max(1, Math.ceil((renews.getTime() - now.getTime()) / 86_400_000));
  const share = daysLeft / periodDays;
  const credit = round((current.monthly ?? 0) * share);
  const charge =
    cycle === "annual" ? (target.annualMonthly ?? 0) * 12 : round((target.monthly ?? 0) * share);
  const subtotal = round(charge - credit);
  const vat = round(subtotal * VAT_RATE);
  return {
    lines: [
      {
        label:
          cycle === "annual"
            ? `${target.name} · annual (12 months)`
            : `${target.name} · ${day(now)} – ${day(new Date(renews.getTime() - 86_400_000))}`,
        amount: charge,
      },
      { label: `Unused time on ${current.name} (${daysLeft} days)`, amount: -credit },
    ],
    subtotal,
    vat,
    total: round(subtotal + vat),
    then:
      cycle === "annual"
        ? `Renews on ${day(new Date(now.getFullYear() + 1, now.getMonth(), now.getDate()), { day: "numeric", month: "long", year: "numeric" })} at ${gbp((target.annualMonthly ?? 0) * 12)} a year plus VAT`
        : `Then ${gbp(target.monthly ?? 0)} a month plus VAT from ${day(renews, { day: "numeric", month: "long" })}`,
  };
}

function CheckoutStep({
  current,
  target,
  cycle,
  onCycle,
  processing,
  onBack,
  onPay,
}: {
  current: Plan;
  target: Plan;
  cycle: Cycle;
  onCycle: (cycle: Cycle) => void;
  processing: boolean;
  onBack: () => void;
  onPay: (receipt: Receipt) => void;
}) {
  const account = useAccount();
  const q = quote(current, target, cycle);
  const [method, setMethod] = useState<Method>("account");
  // The card is pre-filled with the standard test card, so nobody types a real one during a demo.
  const [form, setForm] = useState({
    email: DEMO_USER.email as string,
    number: "4242 4242 4242 4242",
    expiry: "12 / 34",
    cvc: "123",
    name: DEMO_USER.name as string,
    company: account.company,
    po: "",
    terms: false,
  });
  const [touched, setTouched] = useState(false);
  const brand = cardBrand(form.number);
  const errors = {
    email: /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.email) ? null : "Enter a valid email address",
    number: method === "account" || luhn(form.number) ? null : "Your card number is incomplete or invalid",
    expiry: method === "account" || expiryValid(form.expiry) ? null : "Your card’s expiry date is invalid",
    cvc:
      method === "account" || digits(form.cvc).length >= (brand === "Amex" ? 4 : 3)
        ? null
        : "Your card’s security code is incomplete",
    name: method === "account" || form.name.trim() ? null : "Enter the name on the card",
    terms: form.terms ? null : "Accept the subscription terms to continue",
  };
  const invalid = Object.values(errors).some(Boolean);
  const set = (patch: Partial<typeof form>) => setForm((value) => ({ ...value, ...patch }));
  const error = (key: keyof typeof errors) =>
    touched && errors[key] ? <span className="mt-1 block text-xs font-semibold text-loss">{errors[key]}</span> : null;
  const last4 = digits(form.number).slice(-4);
  const paidWith =
    method === "account"
      ? `Business current account ending ${account.accountEnding}`
      : `${brand ?? "Card"} ending ${last4}`;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setTouched(true);
    if (invalid) return;
    onPay({
      invoice: invoiceNumber(),
      amount: q.total,
      paidWith,
      email: form.email,
      date: new Date(),
      cycle,
    });
  };

  return (
    <form className="relative p-5 sm:p-8 sm:short:px-7 sm:short:py-6" onSubmit={submit} noValidate>
      {processing && (
        <div
          role="status"
          aria-live="polite"
          className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-4 rounded-2xl bg-white/90 backdrop-blur-sm"
        >
          <span className="size-10 animate-spin rounded-full border-4 border-brand-100 border-t-brand-700" aria-hidden="true" />
          <ProcessingSteps
            steps={[
              method === "account"
                ? `Confirming the payment from account ending ${account.accountEnding}…`
                : `Authorising card ending ${last4}…`,
              "Raising your invoice…",
              `Activating ${target.name}…`,
            ]}
          />
        </div>
      )}
      <BackButton onClick={onBack} disabled={processing} />
      <p className={EYEBROW}>Upgrade to {target.name}</p>
      <h2 className={TITLE}>Checkout</h2>

      <div className="mt-6 grid gap-6 short:mt-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <section aria-label="Order summary" className="rounded-xl bg-surface p-5 ring-1 ring-line short:p-4">
          <CycleToggle cycle={cycle} onCycle={onCycle} compact />
          <h3 className="mt-4 text-xl font-extrabold text-ink short:mt-3">{target.name}</h3>
          <ul className="mt-2 space-y-1.5 text-sm short:space-y-0.5 short:text-[13px]">
            {target.features.map((feature) => (
              <li key={feature} className="flex gap-2 text-ink">
                <CheckIcon className="mt-0.5 size-4 shrink-0 text-brand-600" />
                {feature}
              </li>
            ))}
            {FEATURE_ORDER.filter(
              (feature) => planHasFeature(target.id, feature) && !planHasFeature(current.id, feature),
            ).map((feature) => (
              <li key={feature} className="flex gap-2 font-semibold text-brand-800">
                <CheckIcon className="mt-0.5 size-4 shrink-0 text-brand-600" />
                {FEATURES[feature].name}
              </li>
            ))}
          </ul>
          <dl className="mt-5 space-y-2 border-t border-line pt-4 text-sm short:mt-3 short:space-y-1 short:pt-3">
            {q.lines.map((line) => (
              <div key={line.label} className="flex justify-between gap-4">
                <dt className="text-muted">{line.label}</dt>
                <dd className="shrink-0 tabular-nums text-ink">
                  {line.amount < 0 ? `−${gbp(-line.amount)}` : gbp(line.amount)}
                </dd>
              </div>
            ))}
            <div className="flex justify-between gap-4">
              <dt className="text-muted">Subtotal</dt>
              <dd className="tabular-nums text-ink">{gbp(q.subtotal)}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted">VAT ({Math.round(VAT_RATE * 100)}%)</dt>
              <dd className="tabular-nums text-ink">{gbp(q.vat)}</dd>
            </div>
            <div className="flex justify-between gap-4 border-t border-line pt-3 text-base font-extrabold text-ink">
              <dt>Due today</dt>
              <dd className="tabular-nums">{gbp(q.total)}</dd>
            </div>
          </dl>
          <p className="mt-3 text-xs leading-relaxed text-muted short:mt-2">
            {q.then}. Your new allowance and features apply straight away. Change or cancel your plan any
            time from Plans & billing.
          </p>
        </section>

        <section aria-label="Payment" className="space-y-4 short:space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-extrabold text-ink">Payment</h3>
            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-900">
              Demo · nothing is charged
            </span>
          </div>

          <div role="radiogroup" aria-label="Payment method" className="grid gap-2 sm:grid-cols-2">
            <MethodOption
              checked={method === "account"}
              onSelect={() => setMethod("account")}
              title="Business current account"
              detail={`${account.company} · ending ${account.accountEnding}`}
            />
            <MethodOption
              checked={method === "card"}
              onSelect={() => setMethod("card")}
              title="Business card"
              detail="Visa, Mastercard or Amex"
            />
          </div>

          {method === "account" ? (
            <p className="flex gap-2.5 rounded-lg border border-brand-200 bg-brand-50 p-3 text-xs leading-relaxed text-brand-900">
              <ShieldIcon className="size-4 shrink-0" />
              {gbp(q.total)} will be collected from {account.company}’s {BANK_NAME} business current
              account ending {account.accountEnding}, and future payments on the same day each{" "}
              {cycle === "annual" ? "year" : "month"}. You’ll see it on your statement as “{PRODUCT_NAME.toUpperCase()} SUBSCRIPTION”.
            </p>
          ) : (
            <div>
              <span className="mb-1.5 block text-xs font-bold text-muted">Card details</span>
              <div
                className={`overflow-hidden rounded-lg border bg-white ${
                  touched && (errors.number || errors.expiry || errors.cvc) ? "border-loss" : "border-line"
                }`}
              >
                <div className="flex items-center border-b border-line">
                  <input
                    inputMode="numeric"
                    aria-label="Card number"
                    value={form.number}
                    onChange={(event) => set({ number: formatCard(event.target.value) })}
                    placeholder="1234 1234 1234 1234"
                    autoComplete="off"
                    data-1p-ignore
                    data-lpignore="true"
                    className="min-w-0 flex-1 px-3 py-2.5 text-sm tabular-nums outline-none"
                  />
                  <span className={`px-3 text-xs font-bold ${brand ? "text-brand-800" : "text-muted"}`}>
                    {brand ?? "Card"}
                  </span>
                </div>
                <div className="grid grid-cols-2">
                  <input
                    inputMode="numeric"
                    aria-label="Expiry date"
                    value={form.expiry}
                    onChange={(event) => set({ expiry: formatExpiry(event.target.value) })}
                    placeholder="MM / YY"
                    autoComplete="off"
                    data-1p-ignore
                    data-lpignore="true"
                    className="min-w-0 border-r border-line px-3 py-2.5 text-sm tabular-nums outline-none"
                  />
                  <input
                    inputMode="numeric"
                    aria-label="Security code"
                    value={form.cvc}
                    onChange={(event) => set({ cvc: digits(event.target.value).slice(0, 4) })}
                    placeholder="CVC"
                    autoComplete="off"
                    data-1p-ignore
                    data-lpignore="true"
                    className="min-w-0 px-3 py-2.5 text-sm tabular-nums outline-none"
                  />
                </div>
              </div>
              {error("number") ?? error("expiry") ?? error("cvc")}
              <div className="mt-3">
                <Field label="Name on card">
                  <input
                    className={INPUT}
                    value={form.name}
                    onChange={(event) => set({ name: event.target.value })}
                    autoComplete="off"
                  />
                  {error("name")}
                </Field>
              </div>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Invoice to">
              <input
                className={INPUT}
                value={form.company}
                onChange={(event) => set({ company: event.target.value })}
                autoComplete="off"
              />
            </Field>
            <Field label="Purchase order (optional)">
              <input
                className={INPUT}
                value={form.po}
                onChange={(event) => set({ po: event.target.value })}
                placeholder="PO-0000"
                autoComplete="off"
              />
            </Field>
          </div>
          <Field label="Email for receipts">
            <input
              type="email"
              className={INPUT}
              value={form.email}
              onChange={(event) => set({ email: event.target.value })}
              autoComplete="off"
            />
            {error("email")}
          </Field>

          <label className="flex gap-2.5 text-xs leading-relaxed text-muted">
            <input
              type="checkbox"
              checked={form.terms}
              onChange={(event) => set({ terms: event.target.checked })}
              className="mt-0.5 size-4 shrink-0 accent-brand-700"
            />
            <span>
              I agree to the {PRODUCT_NAME} Subscription Terms and authorise {BANK_NAME} to collect{" "}
              {cycle === "annual" ? "annual" : "monthly"} payments for this plan until it’s cancelled.
            </span>
          </label>
          {error("terms")}

          <button type="submit" className={`${PRIMARY} w-full py-3 text-base`} disabled={processing}>
            Pay {gbp(q.total)} and upgrade
          </button>
          <p className="flex items-center justify-center gap-1.5 text-xs text-muted short:hidden">
            <LockIcon className="size-3.5" /> A demo checkout: nothing is charged, stored or sent.
          </p>
        </section>
      </div>
    </form>
  );
}

function MethodOption({
  checked,
  onSelect,
  title,
  detail,
}: {
  checked: boolean;
  onSelect: () => void;
  title: string;
  detail: string;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={checked}
      onClick={onSelect}
      className={`flex items-start gap-2.5 rounded-lg border p-3 text-left transition-colors ${
        checked ? "border-brand-700 bg-brand-50 ring-1 ring-brand-700" : "border-line bg-white hover:border-brand-300"
      }`}
    >
      <span
        aria-hidden="true"
        className={`mt-0.5 grid size-4 shrink-0 place-items-center rounded-full border-2 ${
          checked ? "border-brand-700" : "border-line"
        }`}
      >
        {checked && <span className="size-1.5 rounded-full bg-brand-700" />}
      </span>
      <span className="min-w-0 leading-tight">
        <span className="block text-sm font-bold text-ink">{title}</span>
        <span className="mt-0.5 block truncate text-xs text-muted">{detail}</span>
      </span>
    </button>
  );
}

function ProcessingSteps({ steps }: { steps: string[] }) {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(() => setIndex((n) => Math.min(n + 1, steps.length - 1)), 1050);
    return () => window.clearInterval(timer);
  }, [steps.length]);
  return <strong className="px-6 text-center text-sm text-ink">{steps[index]}</strong>;
}

function PaidStep({
  plan,
  receipt,
  used,
  onClose,
}: {
  plan: Plan;
  receipt: Receipt;
  used: number;
  onClose: () => void;
}) {
  const available = plan.questions === null ? null : Math.max(0, plan.questions - used);
  return (
    <div className="p-5 text-center sm:p-8 sm:short:py-6">
      <DoneMark />
      <p className={`${EYEBROW} mt-4`}>Payment successful</p>
      <h2 className={TITLE}>Welcome to the {planLabel(plan)}.</h2>
      <p className="mx-auto mt-2 max-w-md text-sm text-muted">
        Scout is ready, with{" "}
        <strong className="text-ink">
          {available === null ? "unlimited questions" : `${available.toLocaleString("en-GB")} questions`}
        </strong>{" "}
        available now. Your new features are switched on across every Liveboard.
      </p>
      <Ticket
        rows={[
          ["Invoice", receipt.invoice],
          ["Amount paid", `${gbp(receipt.amount)} including VAT`],
          ["Paid with", receipt.paidWith],
          ["Billing", receipt.cycle === "annual" ? "Annual" : "Monthly"],
          ["Receipt sent to", receipt.email],
        ]}
      />
      <div className="mt-6 flex flex-wrap items-center justify-center gap-4">
        <span className="text-sm text-muted">{day(receipt.date, { day: "numeric", month: "long", year: "numeric" })}</span>
        <button type="button" className={PRIMARY} onClick={onClose}>
          Back to {PRODUCT_NAME} →
        </button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Shared pieces
// ---------------------------------------------------------------------------

function BackButton({ onClick, disabled }: { onClick: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="mb-3 text-sm font-semibold text-brand-700 hover:text-brand-900 disabled:opacity-40 short:mb-1.5"
    >
      ← Plans
    </button>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-bold text-muted">{label}</span>
      {children}
    </label>
  );
}

function DoneMark() {
  return (
    <span className="mx-auto grid size-14 place-items-center rounded-full bg-brand-100 text-brand-700 ring-8 ring-brand-50">
      <CheckIcon className="size-7" />
    </span>
  );
}

function Ticket({ rows }: { rows: [string, string][] }) {
  return (
    <dl className="mx-auto mt-5 max-w-md divide-y divide-dashed divide-line rounded-xl border border-line bg-surface/60 text-left text-sm">
      {rows.map(([label, value]) => (
        <div key={label} className="flex justify-between gap-4 px-4 py-2.5">
          <dt className="shrink-0 text-muted">{label}</dt>
          <dd className="min-w-0 text-right font-semibold break-words text-ink">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

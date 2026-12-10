"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { DEMO_USER as USER } from "./brand";
import { CardIcon, ChevronDownIcon, LogOutIcon } from "./icons";
import { PLANS, useUsage } from "./plans/plans";
import { useUpgrade } from "./plans/UpgradeProvider";

/**
 * The signed-in user's avatar: initials on a solid brand colour, the usual
 * stand-in when there's no profile photo. White initials on brand green read
 * clearly at small sizes, and the white ring lifts it off the header.
 */
function Avatar({ size }: { size: "sm" | "lg" }) {
  return (
    <span
      aria-hidden="true"
      className={`grid shrink-0 place-items-center rounded-full bg-linear-to-br from-brand-500 to-brand-800 font-bold tracking-wide text-white shadow-sm shadow-brand-900/25 ring-2 ring-white ${
        size === "sm" ? "size-9 text-[13px]" : "size-11 text-[15px]"
      }`}
    >
      {USER.initials}
    </span>
  );
}

/** Avatar button with the signed-in user's details and Log off. */
export default function AccountMenu() {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const { open: openPlans } = useUpgrade();
  const { plan } = useUsage();

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={`Account: ${USER.name}`}
        onClick={() => setOpen((value) => !value)}
        className="group flex items-center gap-2 rounded-full py-1 pr-2 pl-1 transition-colors hover:bg-brand-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 aria-expanded:bg-brand-50"
      >
        <Avatar size="sm" />
        <span className="hidden text-left leading-tight lg:ml-0.5 lg:block">
          <span className="block text-sm font-bold text-ink">{USER.name}</span>
          <span className="block text-xs text-muted">{USER.role}</span>
        </span>
        <ChevronDownIcon className="size-4 text-muted transition-transform duration-200 group-aria-expanded:rotate-180" />
      </button>

      {open && (
        <div
          id={menuId}
          role="menu"
          className="motion-rise absolute right-0 z-40 mt-2 w-72 overflow-hidden rounded-xl border border-line bg-white shadow-xl shadow-brand-900/10"
          style={{ ["--rise-delay" as string]: "0ms" }}
        >
          <div className="flex items-center gap-3 border-b border-line bg-surface/60 px-4 py-3.5">
            <Avatar size="lg" />
            <span className="min-w-0 leading-tight">
              <span className="block truncate font-bold text-ink">{USER.name}</span>
              <span className="block truncate text-xs text-ink/80">{USER.email}</span>
              <span className="mt-0.5 block truncate text-xs text-muted">
                {USER.role} · {USER.company}
              </span>
            </span>
          </div>
          <div className="p-1.5">
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                openPlans();
              }}
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-sm font-semibold text-ink transition-colors hover:bg-brand-50 hover:text-brand-900"
            >
              <CardIcon className="size-4 text-muted" />
              <span className="flex-1">Plans &amp; billing</span>
              <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-bold text-brand-800 ring-1 ring-brand-100">
                {PLANS[plan].name}
              </span>
            </button>
            <Link
              role="menuitem"
              href="/"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-brand-50 hover:text-brand-900"
            >
              <LogOutIcon className="size-4 text-muted" />
              Log off
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

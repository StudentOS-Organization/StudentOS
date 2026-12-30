"use client";

import { useEffect, useRef } from "react";

import { Brand } from "@/components/dashboard/brand";
import { Icon } from "@/components/dashboard/icon";
import { SidebarNav } from "@/components/dashboard/sidebar-nav";
import { Button } from "@/components/ui/button";

/** Phone and tablet menu. The native modal dialog handles focus and the Escape key. */
export function MobileNav({ showAdminLink = false }: { showAdminLink?: boolean }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const close = () => dialogRef.current?.close();

  // Do not leave a hidden modal open after the window grows to desktop width.
  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 64rem)");
    const closeOnDesktop = () => {
      if (desktop.matches) dialogRef.current?.close();
    };
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, []);

  return (
    <div className="lg:hidden">
      <Button
        variant="ghost"
        size="sm"
        aria-label="Open menu"
        aria-haspopup="dialog"
        onClick={() => dialogRef.current?.showModal()}
      >
        <Icon name="menu" />
      </Button>
      <dialog
        ref={dialogRef}
        aria-label="Menu"
        onClick={(event) => {
          if (event.target === event.currentTarget) close();
        }}
        className="m-0 h-dvh max-h-dvh w-72 max-w-[85vw] border-r bg-card text-foreground backdrop:bg-black/40"
      >
        <div className="min-h-full p-4">
          <div className="mb-6 flex items-center justify-between">
            <Brand />
            <Button variant="ghost" size="sm" aria-label="Close menu" onClick={close}>
              <Icon name="close" />
            </Button>
          </div>
          <SidebarNav onNavigate={close} showAdminLink={showAdminLink} />
        </div>
      </dialog>
    </div>
  );
}

"use client";

import { Menu } from "lucide-react";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import type { CategoryNav } from "@/features/catalog/lib/nav";
import { headerIconClass } from "./header-icon";

type MenuLink = { label: string; href: string };

export type MobileMenuProps = {
  navLinks: MenuLink[];
  utilityLinks: MenuLink[];
  nav: CategoryNav | null;
  showPromos: boolean;
};

// The drawer loads on first use (warmed on touch/hover/focus), not with every page
const loadSheet = () => import("./MobileMenuSheet");
const MobileMenuSheet = dynamic(() => loadSheet().then((m) => m.MobileMenuSheet), {
  ssr: false,
});

export function MobileMenu(props: MobileMenuProps) {
  const [open, setOpen] = useState(false);
  const [used, setUsed] = useState(false);
  const pathname = usePathname();

  // Close on navigation
  useEffect(() => {
    if (pathname) setOpen(false);
  }, [pathname]);

  return (
    <>
      <button
        type="button"
        aria-label="Otwórz menu"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => {
          setUsed(true);
          setOpen(true);
        }}
        onPointerDown={loadSheet}
        onPointerEnter={loadSheet}
        onFocus={loadSheet}
        className={`${headerIconClass} md:hidden`}
      >
        <Menu className="size-5" aria-hidden />
      </button>
      {used && <MobileMenuSheet {...props} open={open} onOpenChange={setOpen} />}
    </>
  );
}

"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { registerToasterMount } from "@/lib/toast";

const Toaster = dynamic(() => import("./sonner").then((m) => m.Toaster), { ssr: false });

/** Mounts <Toaster> on the first toast (see src/lib/toast.ts), not on page load. */
export function LazyToaster() {
  const [show, setShow] = useState(false);
  useEffect(() => registerToasterMount(() => setShow(true)), []);
  return show ? <Toaster /> : null;
}

import type { ExternalToast, toast as SonnerToast } from "sonner";

// Same calls as sonner's `toast`, but sonner (~10 KB) and its <Toaster> load on
// the first toast instead of with every page. A toast sent before <Toaster>
// subscribes would be lost, so each call waits for LazyToaster to mount it.

type Message = Parameters<typeof SonnerToast>[0];

let requestMount: (() => void) | null = null;
let ready: Promise<void> | null = null;
let resolveReady: () => void = () => {};

function whenReady(): Promise<typeof SonnerToast> {
  if (!ready) {
    ready = new Promise<void>((resolve) => {
      resolveReady = resolve;
    });
    requestMount?.();
  }
  return Promise.all([import("sonner"), ready]).then(([m]) => m.toast);
}

/** LazyToaster: how to mount the real <Toaster> (may arrive after the first toast). */
export function registerToasterMount(mount: () => void): void {
  requestMount = mount;
  if (ready) mount();
}

/** LazyToaster: the real <Toaster> is mounted and listening. */
export function toasterMounted(): void {
  resolveReady();
}

type Show = (message: Message, data?: ExternalToast) => void;
const show =
  (pick: (t: typeof SonnerToast) => Show): Show =>
  (message, data) => {
    whenReady().then((t) => pick(t)(message, data));
  };

export const toast = Object.assign(
  show((t) => t),
  {
    success: show((t) => t.success),
    error: show((t) => t.error),
    info: show((t) => t.info),
    /** Nothing to dismiss before the first toast */
    dismiss: (id?: string | number) => {
      if (ready) whenReady().then((t) => t.dismiss(id));
    },
  },
);

declare global {
  interface Window {
    Razorpay: any;
  }
}

const RAZORPAY_SRC = "https://checkout.razorpay.com/v1/checkout.js";

export function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === "undefined") {
      resolve(false);
      return;
    }
    if (window.Razorpay) {
      resolve(true);
      return;
    }
    const existing = document.querySelector<HTMLScriptElement>('script[src*="razorpay"]');
    if (existing) {
      if (window.Razorpay || existing.dataset["loaded"] === "true") {
        resolve(Boolean(window.Razorpay));
        return;
      }
      if (existing.dataset["error"] === "true") {
        existing.remove();
      } else {
        const onLoad = () => {
          existing.dataset["loaded"] = "true";
          resolve(Boolean(window.Razorpay));
        };
        const onError = () => {
          existing.dataset["error"] = "true";
          resolve(false);
        };
        existing.addEventListener("load", onLoad, { once: true });
        existing.addEventListener("error", onError, { once: true });
        return;
      }
    }
    const script = document.createElement("script");
    script.src = RAZORPAY_SRC;
    script.async = true;
    script.onload = () => {
      script.dataset["loaded"] = "true";
      resolve(Boolean(window.Razorpay));
    };
    script.onerror = () => {
      script.dataset["error"] = "true";
      resolve(false);
    };
    document.body.appendChild(script);
  });
}

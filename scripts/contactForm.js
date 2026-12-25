import { isRTL } from "./audioPlayer";

const CONFIG = {
  EMAILJS_PUBLIC_KEY: process.env.EMAILJS_PUBLIC_KEY,
  EMAILJS_SERVICE_ID: process.env.EMAILJS_SERVICE_ID,
  EMAILJS_TEMPLATE_ID: process.env.EMAILJS_TEMPLATE_ID,

  MAX_SUBMISSIONS_PER_DAY: 2,
  LOCK_DURATION_MS: 24 * 60 * 60 * 1000,
  HOUR_UPDATE_INTERVAL: 60 * 60 * 1000,
  MINUTE_UPDATE_INTERVAL: 5 * 60 * 1000,
  STORAGE_KEYS: {
    LOCK_RESET_TIME: "contactForm_lockResetTime",
    DAILY_SUBMISSIONS: "contactForm_dailySubmissions",
  },
};

// Validate configuration
function validateConfig() {
  if (
    !CONFIG.EMAILJS_PUBLIC_KEY ||
    !CONFIG.EMAILJS_SERVICE_ID ||
    !CONFIG.EMAILJS_TEMPLATE_ID
  ) {
    return false;
  }
  return true;
}

const Storage = {
  getLockResetTime() {
    const value = localStorage.getItem(CONFIG.STORAGE_KEYS.LOCK_RESET_TIME);
    if (!value) return null;
    const timestamp = parseInt(value, 10);
    return isNaN(timestamp) ? null : timestamp;
  },

  setLockResetTime(timestampMs) {
    localStorage.setItem(
      CONFIG.STORAGE_KEYS.LOCK_RESET_TIME,
      String(timestampMs),
    );
  },

  clearLock() {
    localStorage.removeItem(CONFIG.STORAGE_KEYS.LOCK_RESET_TIME);
  },

  getSubmissions() {
    const data = localStorage.getItem(CONFIG.STORAGE_KEYS.DAILY_SUBMISSIONS);
    return data ? JSON.parse(data) : {};
  },

  setSubmissions(submissions) {
    localStorage.setItem(
      CONFIG.STORAGE_KEYS.DAILY_SUBMISSIONS,
      JSON.stringify(submissions),
    );
  },

  cleanupOldSubmissions() {
    const today = new Date().toDateString();
    const submissions = this.getSubmissions();
    const cleaned = {};
    if (submissions[today]) {
      cleaned[today] = submissions[today];
    }
    this.setSubmissions(cleaned);
  },
};

const SubmissionManager = {
  canSubmit() {
    const now = Date.now();
    const lockResetTime = Storage.getLockResetTime();

    if (lockResetTime && now < lockResetTime) {
      return false;
    }

    if (lockResetTime && now >= lockResetTime) {
      Storage.clearLock();
    }

    Storage.cleanupOldSubmissions();

    const today = new Date().toDateString();
    const submissions = Storage.getSubmissions();
    const todayCount = submissions[today] || 0;

    return todayCount < CONFIG.MAX_SUBMISSIONS_PER_DAY;
  },

  recordSubmission() {
    const today = new Date().toDateString();
    const submissions = Storage.getSubmissions();
    submissions[today] = (submissions[today] || 0) + 1;
    Storage.setSubmissions(submissions);

    if (submissions[today] >= CONFIG.MAX_SUBMISSIONS_PER_DAY) {
      const lockResetTime = Date.now() + CONFIG.LOCK_DURATION_MS;
      Storage.setLockResetTime(lockResetTime);
    }
  },

  getRemainingSubmissions() {
    const today = new Date().toDateString();
    const submissions = Storage.getSubmissions();
    const used = submissions[today] || 0;
    return Math.max(0, CONFIG.MAX_SUBMISSIONS_PER_DAY - used);
  },

  isLocked() {
    const lockResetTime = Storage.getLockResetTime();
    return lockResetTime && Date.now() < lockResetTime;
  },

  getTimeUntilReset() {
    const lockResetTime = Storage.getLockResetTime();
    if (!lockResetTime) return 0;
    const remaining = lockResetTime - Date.now();
    return Math.max(0, remaining);
  },
};

const UI = {
  updateTimer: null,

  updateTooltip() {
    const tooltipText = document.querySelector(".tooltip-text");
    const tooltipFooter = document.querySelector(".tooltip-footer span");
    if (!tooltipText || !tooltipFooter) return;

    const remaining = SubmissionManager.getRemainingSubmissions();
    const isLocked = SubmissionManager.isLocked();
    const timeUntilReset = SubmissionManager.getTimeUntilReset();

    if (isRTL())
      tooltipText.textContent = `لديك ${remaining} من ${CONFIG.MAX_SUBMISSIONS_PER_DAY} محاولات إرسال متبقية`;
    else
      tooltipText.textContent = `You have ${remaining}/${CONFIG.MAX_SUBMISSIONS_PER_DAY} submissions left`;

    if (isLocked && timeUntilReset > 0) {
      const timeText = this.formatTimeRemaining(timeUntilReset);
      if (isRTL()) tooltipFooter.textContent = `يُعاد ضبطه خلال ${timeText}`;
      else tooltipFooter.textContent = `Restarts in ${timeText}`;
    } else {
      if (isRTL()) tooltipFooter.textContent = `يُعاد ضبطه خلال 24h `;
      else tooltipFooter.textContent = `Restarts in 24h`;
    }

    this.scheduleNextUpdate();
  },

  formatTimeRemaining(ms) {
    const hours = Math.floor(ms / (60 * 60 * 1000));
    const minutes = Math.ceil((ms % (60 * 60 * 1000)) / 60000);

    if (hours >= 1) {
      return `${hours}h`;
    } else if (minutes > 0) {
      return `${minutes}m`;
    } else {
      if (isRTL()) return "أقل من 1m";
      else return "less than 1m";
    }
  },

  scheduleNextUpdate() {
    if (this.updateTimer) {
      clearTimeout(this.updateTimer);
      this.updateTimer = null;
    }

    const timeUntilReset = SubmissionManager.getTimeUntilReset();
    if (timeUntilReset === 0) {
      this.updateTimer = setTimeout(
        () => this.updateTooltip(),
        CONFIG.HOUR_UPDATE_INTERVAL,
      );
      return;
    }

    if (timeUntilReset >= CONFIG.HOUR_UPDATE_INTERVAL) {
      const msToNextHour =
        timeUntilReset % CONFIG.HOUR_UPDATE_INTERVAL ||
        CONFIG.HOUR_UPDATE_INTERVAL;
      this.updateTimer = setTimeout(
        () => this.updateTooltip(),
        msToNextHour + 100,
      );
    } else {
      this.updateTimer = setTimeout(
        () => this.updateTooltip(),
        CONFIG.MINUTE_UPDATE_INTERVAL,
      );
    }
  },

  showPopup(popupId) {
    const popup = document.getElementById(popupId);
    if (popup) {
      popup.classList.add("show");
    }
  },

  closePopup(popupId) {
    const popup = document.getElementById(popupId);
    if (popup) {
      popup.classList.remove("show");
    }
  },

  closeAllPopups() {
    document.querySelectorAll(".popup-overlay").forEach((popup) => {
      popup.classList.remove("show");
    });
  },

  setSubmitButtonState(disabled, text) {
    const submitBtn = document.getElementById("form__submit_btn");
    const submitText = submitBtn?.querySelector("span");
    if (submitBtn) {
      submitBtn.disabled = disabled;
    }
    if (submitText) {
      submitText.textContent = text;
    }
  },
};

const FormHandler = {
  emailReady: false,

  // EmailJS comes from a CDN, so it can be missing (e.g. blocked by an ad blocker)
  initEmailJS() {
    if (!validateConfig() || typeof emailjs === "undefined") {
      console.error("Contact form: EmailJS is not configured or did not load");
      return false;
    }

    try {
      emailjs.init(CONFIG.EMAILJS_PUBLIC_KEY);
      return true;
    } catch (error) {
      console.error("Contact form: EmailJS failed to initialize:", error);
      return false;
    }
  },

  init() {
    // The form must be wired up even without EmailJS, otherwise the browser
    // submits it natively instead of showing an error
    this.emailReady = this.initEmailJS();

    // Set up form event listener
    const form = document.getElementById("contactForm");
    if (form) {
      form.addEventListener("submit", (e) => this.handleSubmit(e));
    } else {
      return;
    }

    // Set up popup close buttons
    document.querySelectorAll(".popup-btn").forEach((btn) => {
      btn.addEventListener("click", () => UI.closeAllPopups());
    });

    // Close popup on overlay click
    document.querySelectorAll(".popup-overlay").forEach((overlay) => {
      overlay.addEventListener("click", (e) => {
        if (e.target === overlay) {
          UI.closeAllPopups();
        }
      });
    });

    // Tooltip functionality
    document.querySelectorAll(".tooltip-trigger").forEach((trigger) => {
      trigger.addEventListener("click", (e) => {
        e.stopPropagation();
        const tooltip = trigger.nextElementSibling;
        if (tooltip && tooltip.classList.contains("tooltip-content")) {
          tooltip.style.pointerEvents =
            tooltip.style.pointerEvents === "auto" ? "none" : "auto";
        }
      });
    });

    // Close tooltips on outside click
    document.addEventListener("click", () => {
      document.querySelectorAll(".tooltip-content").forEach((tooltip) => {
        tooltip.style.pointerEvents = "none";
      });
    });

    // Update tooltip when page becomes visible
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") {
        UI.updateTooltip();
      }
    });

    // Initial tooltip update
    UI.updateTooltip();
  },

  async handleSubmit(e) {
    e.preventDefault();

    // Check submission limit
    if (!SubmissionManager.canSubmit()) {
      UI.showPopup("errorPopup");
      const errorMessage = document.querySelector("#errorPopup .popup-message");
      if (errorMessage) {
        if (isRTL()) {
          errorMessage.textContent =
            "لقد وصلت إلى الحد الأقصى اليوم لإرسال الرسائل. يرجى المحاولة مرة أخرى لاحقاً.";
        } else {
          errorMessage.textContent =
            "You have reached your daily submission limit. Please try again later.";
        }
      }
      return;
    }

    // Update button state
    if (isRTL()) UI.setSubmitButtonState(true, "جاري الإرسال...");
    else UI.setSubmitButtonState(true, "Sending...");

    try {
      if (!this.emailReady) {
        throw new Error("EmailJS is not available");
      }

      const response = await emailjs.sendForm(
        CONFIG.EMAILJS_SERVICE_ID,
        CONFIG.EMAILJS_TEMPLATE_ID,
        e.target,
      );

      if (response.status === 200) {
        SubmissionManager.recordSubmission();
        UI.updateTooltip();
        UI.showPopup("successPopup");
        e.target.reset();
      } else {
        throw new Error(`EmailJS returned status: ${response.status}`);
      }
    } catch (error) {
      UI.showPopup("errorPopup");
      const errorMessage = document.querySelector("#errorPopup .popup-message");
      if (errorMessage) {
        if (isRTL())
          errorMessage.textContent =
            "حدث خطأ ما. يرجى المحاولة مرة أخرى لاحقًا.";
        else
          errorMessage.textContent =
            "Something went wrong. Please try again later.";
      }
    } finally {
      // Reset button state
      if (isRTL()) UI.setSubmitButtonState(false, "إرسال الرسالة");
      else UI.setSubmitButtonState(false, "Send Message");
    }
  },
};

// Global function for popup close button
window.closePopup = (popupId) => {
  if (popupId) {
    UI.closePopup(popupId);
  } else {
    UI.closeAllPopups();
  }
};

// Initialize when DOM is ready
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => FormHandler.init());
} else {
  FormHandler.init();
}

window.addEventListener("languageChanged", () => {
  UI.updateTooltip();
});

// Tooltip mobile

document.addEventListener("DOMContentLoaded", function () {
  const tooltipTriggers = document.querySelectorAll(".tooltip-trigger");

  // Only apply this for touch devices
  if ("ontouchstart" in window) {
    tooltipTriggers.forEach((trigger) => {
      const tooltip = trigger.nextElementSibling;

      if (tooltip && tooltip.classList.contains("tooltip-content")) {
        // Prevent default hover behavior
        trigger.addEventListener("click", function (e) {
          e.preventDefault();
          e.stopPropagation();

          // Close all other tooltips first
          document.querySelectorAll(".tooltip-content").forEach((t) => {
            if (t !== tooltip) {
              t.classList.remove("tooltip-active");
            }
          });

          // Toggle this tooltip
          tooltip.classList.toggle("tooltip-active");
        });

        // Close tooltip when clicking outside
        document.addEventListener("click", function (e) {
          if (!trigger.contains(e.target) && !tooltip.contains(e.target)) {
            tooltip.classList.remove("tooltip-active");
          }
        });

        // Close tooltip when tapping the backdrop (if you add one)
        tooltip.addEventListener("click", function (e) {
          if (e.target === tooltip) {
            tooltip.classList.remove("tooltip-active");
          }
        });
      }
    });
  }
});

// Footer dropdowns (similar websites, API credits)
document.addEventListener("DOMContentLoaded", function () {
  const containers = document.querySelectorAll(".footer__api-container");

  function isMobile() {
    return window.innerWidth <= 768;
  }

  function setOpen(container, open) {
    const toggle = container.querySelector(".footer__api-toggle");
    const credits = container.querySelector(".footer__api-credits");
    toggle.classList.toggle("active", open);
    credits.classList.toggle("show", open);
    toggle.setAttribute("aria-expanded", String(open));
  }

  containers.forEach((container) => {
    const toggle = container.querySelector(".footer__api-toggle");
    setOpen(container, false);

    toggle.addEventListener("click", function () {
      if (isMobile()) {
        setOpen(container, toggle.getAttribute("aria-expanded") !== "true");
      }
    });
  });

  // Close when tapping outside
  document.addEventListener("click", function (e) {
    if (!isMobile()) return;
    containers.forEach((container) => {
      if (!container.contains(e.target)) setOpen(container, false);
    });
  });

  // Desktop opens these on hover, so reset them when leaving mobile
  let resizeTimer;
  window.addEventListener("resize", function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      if (!isMobile()) {
        containers.forEach((container) => setOpen(container, false));
      }
    }, 250);
  });
});

const translations = {
  en: {
    // Navigation
    home: "Home",
    recitation: "Recitation",
    quran: "Quran",
    hadith: "Hadith",
    contact: "Contact Us",
    menu: "Menu",

    // Dropdowns
    language: "Language",

    // Language options
    arabic: "Arabic",
    english: "English",

    // Hero
    heroTitle: "Your companion in recitation",
    heroSubTitle:
      "Listen to beautiful Quran recitations from your favorite readers with access to over 250 trusted reciters and multiple recitations from across the Islamic world.",
    ctaButton: "Start Listening",

    // Recitaion
    selectReciter: "Select Reciter:",
    selectNarration: "Select Rewaya:",
    selectSurah: "Select Surah:",

    // Quran reader
    quranHeading: "Read the Quran",
    quranDesc:
      "Follow the recitation verse by verse, or tap a verse to hear it.",
    quranSurah: "Surah",
    quranPage: "Page",
    quranFollow: "Follow recitation",

    // Conatct
    contactHeading: "Contribute",
    // contribute links
    contactDesc:
      "Help improve this project by contributing code or reporting issues",

    fundTitle: "Fund project",
    fundDesc: "Not available for now!",
    contributeTitle: "View Repository",
    contributeDesc: "Star our project",
    issueTitle: "Report Issues",
    issueDesc: "Help us find and fix bugs",
    pullReqTitle: "Submit Pull Request",
    pullReqDesc: "Contribute by code",

    // tool tip
    toolTipTitle: "Form Submission",

    // conatct form
    formTitle: "Contact Us",
    formNameHolder: "Full name *",
    formEmailHolder: "Email Address *",
    formMsgHolder: "Your message *",
    formSubmit: "Send Message",

    // Pop Up
    successTitle: "Message Sent!",
    successMsg: "Thank you for your message. We'll get back to you soon.",
    popClose: "Close",
    errorTitle: "Error",
    errorMsg: "Something went wrong. Please try again later.",

    // Fotter
    footerNav: "Navigation",
    footerLinks: "Links",
    footerAPI: "API Credits",
    footerWebSites: "Similar websites",
    footerNewsletter: "Stay Updated",
    footerEmailPlaceholder: "Your Email",
    footerSubscribe: "Subscribe",
    footerPrivacy: "Privacy Policy",
    footerTerms: "Terms of Service",
    footerLicense: "License",
  },

  ar: {
    // Navigation
    home: "الرئيسية",
    recitation: "التلاوة",
    quran: "القرآن",
    hadith: "حديث",
    contact: "تواصل معنا",

    // Dropdowns
    language: "اللغة",

    // Language options
    arabic: "العربية",
    english: "الإنجليزية",

    //  Hero
    heroTitle: "المؤنس رفيقك في التلاوة",
    heroSubTitle:
      "استمع إلى تلاوات قرآنية جميلة من قرائك المفضلين مع إمكانية الوصول إلى أكثر من 250 قارئًا موثوقًا به وتلاوات متعددة من جميع أنحاء العالم الإسلامي.",
    ctaButton: "إبدأ في الإستماع",

    // Recitaion
    selectReciter: "إختر قارئ",
    selectNarration: "إختر المصحف",
    selectSurah: "إختر السورة",

    // Quran reader
    quranHeading: "اقرأ القرآن",
    quranDesc: "تابع التلاوة آية بآية، أو اضغط على آية لسماعها.",
    quranSurah: "السورة",
    quranPage: "الصفحة",
    quranFollow: "متابعة التلاوة",

    // Contact
    contactHeading: "ساهم معنا",
    contactDesc:
      "ساهم في تحسين هذا المشروع من خلال المساعدة في برمجة الموقع أو الإبلاغ عن المشاكل",

    // contribute links
    fundTitle: "تمويل المشروع",
    fundDesc: "غير متاح حالياً!",
    contributeTitle: "عرض المستودع",
    contributeDesc: "ابدأ مشروعنا",
    issueTitle: "الإبلاغ عن المشاكل",
    issueDesc: "ساعدنا في العثور على الأخطاء وإصلاحها",
    pullReqTitle: "إرسال طلب سحب",
    pullReqDesc: "ساهم عبر الكود",

    // tool tip
    toolTipTitle: "إرسال النموذج",

    // conatct form
    formTitle: "تواصل معنا",
    formNameHolder: "الاسم الكامل *",
    formEmailHolder: "البريد الإلكتروني *",
    formMsgHolder: "رسالتك *",
    formSubmit: "إرسال الرسالة",

    // Pop Up
    successTitle: "تم إرسال الرسالة!",
    successMsg: "شكرًا على رسالتك. سنعاود التواصل معك قريبًا.",
    popClose: "إغلاق",
    errorTitle: "خطأ",
    errorMsg: "حدث خطأ ما. يرجى المحاولة مرة أخرى لاحقاً.",

    // Fotter
    footerNav: "التنقل في الموقع",
    footerLinks: "الروابط",
    footerAPI: " رصيد الواجهة البرمجية (API)",
    footerWebSites: "مواقع مشابهة لنا",
    footerNewsletter: "إبق على إطلاع",
    footerEmailPlaceholder: "البريد الإلكتروني الخاص بك",
    footerSubscribe: "إشترك",
    footerPrivacy: "الخصوصية",
    footerTerms: "الشروط والأحكام",
    footerLicense: "الرخصة",
  },
};

// Translate all elements with data-i18n attribute
function translatePage(lang) {
  // Validate language
  if (!translations[lang]) {
    return;
  }

  // Get all elements with data-i18n attribute
  const elements = document.querySelectorAll("[data-i18n]");

  elements.forEach((element) => {
    const key = element.getAttribute("data-i18n");

    if (translations[lang][key]) {
      // Check if element has data-i18n-attr for translating attributes
      const attr = element.getAttribute("data-i18n-attr");

      if (attr) {
        // Translate attribute (like placeholder, title, etc.)
        element.setAttribute(attr, translations[lang][key]);
      } else {
        // Translate text content
        element.textContent = translations[lang][key];
      }
    } else {
      console.warn(`Translation key '${key}' not found for language '${lang}'`);
    }
  });
}

// Translate input placeholders
function translatePlaceholders(lang) {
  const elements = document.querySelectorAll("[data-i18n-placeholder]");

  elements.forEach((element) => {
    const key = element.getAttribute("data-i18n-placeholder");
    if (translations[lang][key]) {
      element.setAttribute("placeholder", translations[lang][key]);
    }
  });
}

// Get translation by key
function t(key, lang = null) {
  const currentLang = lang || localStorage.getItem("language") || "en";
  return translations[currentLang][key] || key;
}

// Initialize translations on page load
document.addEventListener("DOMContentLoaded", () => {
  const currentLang = localStorage.getItem("language") || "en";
  translatePage(currentLang);
  translatePlaceholders(currentLang);
});

// Listen for language changes
window.addEventListener("languageChanged", (event) => {
  translatePage(event.detail.lang);
  translatePlaceholders(event.detail.lang);
});

// Export for use in other scripts
if (typeof module !== "undefined" && module.exports) {
  module.exports = { translatePage, t };
}

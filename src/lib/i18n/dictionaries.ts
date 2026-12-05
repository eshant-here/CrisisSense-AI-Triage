export type LocaleCode = "en" | "hi" | "bn";

export interface UiDictionary {
  banner: {
    notice: string;
  };
  common: {
    light: string;
    dark: string;
    geminiLive: string;
    fallbackActive: string;
    dbUnconfigured: string;
    checking: string;
    backToQueue: string;
    refresh: string;
  };
  nav: {
    queue: string;
    ingest: string;
    map: string;
    trust: string;
    audit: string;
    signOut: string;
  };
  login: {
    title: string;
    subtitle: string;
    signInTab: string;
    signUpTab: string;
    fullNameLabel: string;
    emailLabel: string;
    passwordLabel: string;
    passwordPlaceholder: string;
    passwordHelper: string;
    signInBtn: string;
    signingInBtn: string;
    signUpBtn: string;
    creatingBtn: string;
    roleNoticePrefix: string;
    roleNoticeSuffix: string;
    networkError: string;
    authFailed: string;
  };
  queue: {
    title: string;
    subtitle: string;
    ingestCta: string;
    criticalOpen: string;
    needsVerification: string;
    verifiedLocations: string;
    totalOpen: string;
    searchPlaceholder: string;
    confirm: string;
    edit: string;
    reject: string;
    inspectTrace: string;
    emptyTitle: string;
  };
  ingest: {
    title: string;
    subtitle: string;
    analyzeBtn: string;
    bulkBtn: string;
    tabSingle: string;
    tabBulk: string;
    tabVoice: string;
    tabReplay: string;
    previewTitle: string;
  };
  map: {
    title: string;
    subtitle: string;
  };
  trust: {
    title: string;
    runEvalBtn: string;
    evaluatingBtn: string;
  };
  audit: {
    title: string;
    subtitle: string;
  };
}

export const DICTIONARIES: Record<LocaleCode, UiDictionary> = {
  en: {
    banner: {
      notice:
        "PROTOTYPE NOTICE: Decision-support simulation only — not a real emergency service. Never auto-dispatches responders.",
    },
    common: {
      light: "Light",
      dark: "Dark",
      geminiLive: "Gemini Live",
      fallbackActive: "Fallback Active",
      dbUnconfigured: "DB Unconfigured",
      checking: "Checking...",
      backToQueue: "Back to Queue",
      refresh: "Refresh",
    },
    nav: {
      queue: "Queue",
      ingest: "Ingest",
      map: "Map",
      trust: "Trust",
      audit: "Audit",
      signOut: "Sign Out",
    },
    login: {
      title: "CrisisSense Control Room",
      subtitle: "Sign in with your operator credentials to access the live triage queue.",
      signInTab: "Sign In",
      signUpTab: "Sign Up",
      fullNameLabel: "Full Name",
      emailLabel: "Operator Email",
      passwordLabel: "Password",
      passwordPlaceholder: "Enter password",
      passwordHelper: "Minimum 10 characters",
      signInBtn: "Sign In to Command Queue",
      signingInBtn: "Signing in...",
      signUpBtn: "Register Operator Account",
      creatingBtn: "Creating account...",
      roleNoticePrefix: "Self-registered accounts default to",
      roleNoticeSuffix: "role. All verification actions are audited.",
      networkError: "Network error while contacting authentication service.",
      authFailed: "Authentication failed. Please check your details.",
    },
    queue: {
      title: "Live Triage Command Queue",
      subtitle: "Ranked by life-safety urgency, human verification status, and recency.",
      ingestCta: "Ingest Messages",
      criticalOpen: "Critical Open",
      needsVerification: "Needs Verification",
      verifiedLocations: "Verified Locations",
      totalOpen: "Open Queue",
      searchPlaceholder: "Search code, location, or reason...",
      confirm: "Confirm",
      edit: "Edit",
      reject: "Reject",
      inspectTrace: "Inspect Trace",
      emptyTitle: "No open incidents match current filters.",
    },
    ingest: {
      title: "Citizen Message Intake & Replay",
      subtitle: "Submit noisy Hindi, romanized Bengali, or English reports. PII is auto-masked.",
      analyzeBtn: "Analyze & Queue",
      bulkBtn: "Process Bulk Batch",
      tabSingle: "Single",
      tabBulk: "Bulk (<=50)",
      tabVoice: "Voice Relay",
      tabReplay: "Simulate Night",
      previewTitle: "Schema-Validated Extraction Preview",
    },
    map: {
      title: "Verified-Locations Incident Map",
      subtitle: "Strictly plots human-verified coordinates. Missing or unverified locations never appear here.",
    },
    trust: {
      title: "Trust, Accuracy & Prompt Governance",
      runEvalBtn: "Run Benchmark Evaluation",
      evaluatingBtn: "Evaluating...",
    },
    audit: {
      title: "Verification Audit Log",
      subtitle: "Immutable human-in-the-loop accountability trail (Supervisors, Auditors, and Admins).",
    },
  },
  hi: {
    banner: {
      notice:
        "प्रोटोटाइप सूचना: यह केवल निर्णय-सहायता सिमुलेशन है — वास्तविक आपातकालीन सेवा नहीं। कभी ऑटो-डिस्पैच नहीं करता।",
    },
    common: {
      light: "लाइट",
      dark: "डार्क",
      geminiLive: "जेमिनी लाइव",
      fallbackActive: "फ़ॉलबैक सक्रिय",
      dbUnconfigured: "DB असमर्थित",
      checking: "जांच जारी...",
      backToQueue: "कतार पर लौटें",
      refresh: "रीफ़्रेश",
    },
    nav: {
      queue: "कतार",
      ingest: "संदेश दर्ज करें",
      map: "मानचित्र",
      trust: "विश्वसनीयता",
      audit: "ऑडिट",
      signOut: "लॉग आउट",
    },
    login: {
      title: "CrisisSense नियंत्रण कक्ष",
      subtitle: "लाइव ट्राइएज कतार तक पहुँचने के लिए अपने ऑपरेटर क्रेडेंशियल से साइन इन करें।",
      signInTab: "साइन इन",
      signUpTab: "साइन अप",
      fullNameLabel: "पूरा नाम",
      emailLabel: "ऑपरेटर ईमेल",
      passwordLabel: "पासवर्ड",
      passwordPlaceholder: "पासवर्ड दर्ज करें",
      passwordHelper: "न्यूनतम 10 अक्षर",
      signInBtn: "कमांड कतार में साइन इन करें",
      signingInBtn: "साइन इन हो रहा है...",
      signUpBtn: "ऑपरेटर खाता पंजीकृत करें",
      creatingBtn: "खाता बन रहा है...",
      roleNoticePrefix: "स्व-पंजीकृत खाते डिफ़ॉल्ट रूप से",
      roleNoticeSuffix: "भूमिका प्राप्त करते हैं। सभी सत्यापन ऑडिट किए जाते हैं।",
      networkError: "प्रमाणीकरण सेवा से संपर्क करते समय नेटवर्क त्रुटि।",
      authFailed: "प्रमाणीकरण विफल। कृपया अपना विवरण जांचें।",
    },
    queue: {
      title: "लाइव ट्राइएज कमांड कतार",
      subtitle: "गंभीरता, मानव सत्यापन और समय के अनुसार क्रमबद्ध।",
      ingestCta: "संदेश जोड़ें",
      criticalOpen: "गंभीर मामले",
      needsVerification: "सत्यापन आवश्यक",
      verifiedLocations: "सत्यापित स्थान",
      totalOpen: "कुल सक्रिय",
      searchPlaceholder: "कोड, स्थान या कारण खोजें...",
      confirm: "पुष्टि करें",
      edit: "संपादित करें",
      reject: "अस्वीकार करें",
      inspectTrace: "ट्रेस देखें",
      emptyTitle: "वर्तमान फ़िल्टर से कोई मामला नहीं मिला।",
    },
    ingest: {
      title: "नागरिक संदेश इनटेक और रीप्ले",
      subtitle: "हिंदी, बंगाली (रोमन) या अंग्रेज़ी संदेश दर्ज करें। PII स्वतः मास्क की जाती है।",
      analyzeBtn: "विश्लेषण करें और कतार में जोड़ें",
      bulkBtn: "बल्क बैच प्रोसेस करें",
      tabSingle: "एकल संदेश",
      tabBulk: "बल्क (<=50)",
      tabVoice: "वॉयस रिले",
      tabReplay: "नाइट सिमुलेशन",
      previewTitle: "स्कीमा-सत्यापित निष्कर्षण पूर्वावलोकन",
    },
    map: {
      title: "सत्यापित-स्थान घटना मानचित्र",
      subtitle: "केवल मानव-सत्यापित निर्देशांक दिखाता है। अज्ञात या असत्यापित स्थान यहाँ नहीं दिखते।",
    },
    trust: {
      title: "विश्वसनीयता, सटीकता और प्रॉम्प्ट गवर्नेंस",
      runEvalBtn: "बेंचमार्क मूल्यांकन चलाएं",
      evaluatingBtn: "मूल्यांकन जारी...",
    },
    audit: {
      title: "सत्यापन ऑडिट लॉग",
      subtitle: "मानव सत्यापन कार्रवाइयों का अपरिवर्तनीय रिकॉर्ड (सुपरवाइज़र, ऑडिटर और एडमिन)।",
    },
  },
  bn: {
    banner: {
      notice:
        "প্রোটোটাইপ বিজ্ঞপ্তি: এটি শুধুমাত্র সিদ্ধান্ত-সহায়তা সিমুলেশন — আসল জরুরি পরিষেবা নয়। কখনো স্বয়ংক্রিয় ডিসপ্যাচ করে না।",
    },
    common: {
      light: "লাইট",
      dark: "ডার্ক",
      geminiLive: "জেমিনি লাইভ",
      fallbackActive: "ফলব্যাক সক্রিয়",
      dbUnconfigured: "DB কনফিগার নেই",
      checking: "পরীক্ষা চলছে...",
      backToQueue: "কিউতে ফিরুন",
      refresh: "রিফ্রেশ",
    },
    nav: {
      queue: "কিউ",
      ingest: "বার্তা যোগ",
      map: "মানচিত্র",
      trust: "আস্থা প্যানেল",
      audit: "অডিট",
      signOut: "সাইন আউট",
    },
    login: {
      title: "CrisisSense কন্ট্রোল রুম",
      subtitle: "লাইভ ট্রায়াজ কিউ অ্যাক্সেস করতে আপনার অপারেটর তথ্য দিয়ে সাইন ইন করুন।",
      signInTab: "সাইন ইন",
      signUpTab: "সাইন আপ",
      fullNameLabel: "পুরো নাম",
      emailLabel: "অপারেটর ইমেইল",
      passwordLabel: "পাসওয়ার্ড",
      passwordPlaceholder: "পাসওয়ার্ড লিখুন",
      passwordHelper: "সর্বনিম্ন ১০ অক্ষর",
      signInBtn: "কমান্ড কিউতে সাইন ইন করুন",
      signingInBtn: "সাইন ইন হচ্ছে...",
      signUpBtn: "অপারেটর অ্যাকাউন্ট তৈরি করুন",
      creatingBtn: "অ্যাকাউন্ট তৈরি হচ্ছে...",
      roleNoticePrefix: "স্ব-নিবন্ধিত অ্যাকাউন্টের ডিফল্ট ভূমিকা",
      roleNoticeSuffix: "। সমস্ত যাচাইকরণ কার্যক্রম অডিট করা হয়।",
      networkError: "প্রমাণীকরণ পরিষেবায় যোগাযোগ করতে নেটওয়ার্ক ত্রুটি।",
      authFailed: "প্রমাণীকরণ ব্যর্থ হয়েছে। আপনার তথ্য যাচাই করুন।",
    },
    queue: {
      title: "লাইভ ট্রায়াজ কমান্ড কিউ",
      subtitle: "জরুরি অবস্থা, মানব যাচাই এবং সময় অনুযায়ী সাজানো।",
      ingestCta: "বার্তা ইনজেস্ট",
      criticalOpen: "অতি জরুরি",
      needsVerification: "যাচাই প্রয়োজন",
      verifiedLocations: "যাচাইকৃত অবস্থান",
      totalOpen: "মোট সক্রিয়",
      searchPlaceholder: "কোড, অবস্থান বা কারণ খুঁজুন...",
      confirm: "নিশ্চিত করুন",
      edit: "সম্পাদনা",
      reject: "বাতিল",
      inspectTrace: "ট্রেস দেখুন",
      emptyTitle: "বর্তমান ফিল্টারে কোনো ঘটনা পাওয়া যায়নি।",
    },
    ingest: {
      title: "নাগরিক বার্তা ইনটেক ও রিপ্লে",
      subtitle: "হিন্দি, রোমানাইজড বাংলা বা ইংরেজি বার্তা দিন। PII স্বয়ংক্রিয়ভাবে মাস্ক হয়।",
      analyzeBtn: "বিশ্লেষণ করে কিউতে যোগ করুন",
      bulkBtn: "বাল্ক ব্যাচ প্রসেস করুন",
      tabSingle: "একক বার্তা",
      tabBulk: "বাল্ক (<=50)",
      tabVoice: "ভয়েস রিলে",
      tabReplay: "নাইট সিমুলেশন",
      previewTitle: "স্কিমা-যাচাইকৃত নির্যাস প্রিভিউ",
    },
    map: {
      title: "যাচাইকৃত অবস্থানের মানচিত্র",
      subtitle: "শুধুমাত্র মানব-যাচাইকৃত স্থানাঙ্ক দেখায়। অজানা বা অযাচাইকৃত অবস্থান এখানে আসে না।",
    },
    trust: {
      title: "আস্থা, নির্ভুলতা ও প্রম্পট গভর্নেন্স",
      runEvalBtn: "বেঞ্চমার্ক মূল্যায়ন চালান",
      evaluatingBtn: "মূল্যায়ন চলছে...",
    },
    audit: {
      title: "যাচাইকরণ অডিট লগ",
      subtitle: "মানব যাচাই কার্যক্রমের অপরিবর্তনীয় রেকর্ড (সুপারভাইজার, অডিটর ও অ্যাডমিন)।",
    },
  },
};

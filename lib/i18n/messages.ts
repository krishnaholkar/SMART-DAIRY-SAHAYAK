export type Locale = "hi" | "en";

export const messages = {
  hi: {
    brand: "Smart Dairy Manager",
    tagline: "किसान की मेहनत, अब डिजिटल हिसाब के साथ।",
    freeLaunchBadge: "शुरुआत में किसानों के लिए बिल्कुल मुफ्त",
    nav: {
      home: "मुख्य पेज",
      login: "किसान लॉगिन",
      register: "नया रजिस्ट्रेशन",
      contact: "संपर्क",
      privacy: "गोपनीयता नीति",
      terms: "नियम और शर्तें"
    },
    hero: {
      eyebrow: "छोटे डेयरी किसानों के लिए (10–15 पशुओं से शुरुआत)",
      title: "आपकी डेयरी का पूरा हिसाब, अब एक ही जगह।",
      subtitle:
        "गाय-भैंस का दूध, आमदनी, खर्च, ग्राहकों का बाकी पैसा, टीकाकरण और ब्याने की अनुमानित तारीख़ों का आसान डिजिटल रिकॉर्ड — आपके अपने मोबाइल पर।",
      ctaStart: "मुफ्त अकाउंट बनाएं",
      ctaLogin: "पहले से अकाउंट है?",
      previewTitle: "आज का डेयरी सारांश (उदाहरण लेआउट)",
      previewDisclaimer:
        "यह केवल ऐप का उदाहरण लेआउट है। आपके असली आंकड़े लॉगिन करने के बाद आपके अपने फार्म रिकॉर्ड से दिखाई देंगे।"
    },
    benefitsTitle: "किसानों के लिए मुख्य फायदे",
    featuresTitle: "डेयरी के सभी ज़रूरी काम, आसान तरीके से",
    dashboard: {
      greeting: "नमस्ते",
      title: "आपका डेयरी डैशबोर्ड",
      subtitle: "आपके फार्म के असली आंकड़े (सीधे सुरक्षित डेटाबेस से)।",
      logout: "लॉगआउट",
      totalAnimals: "कुल पशु",
      morningMilk: "सुबह का दूध",
      eveningMilk: "शाम का दूध",
      totalMilkToday: "आज का कुल दूध",
      todayIncome: "आज की आमदनी",
      todayExpense: "आज का खर्च",
      estimatedProfit: "अनुमानित मुनाफा",
      pendingPayments: "बाकी पैसा",
      pregnantAnimals: "ग्याभिन पशु",
      upcomingCalving: "आने वाला ब्याना",
      upcomingVaccinations: "टीकाकरण बाकी",
      lowFeedStock: "चारा/दाना कम",
      recentTransactions: "हाल के लेन-देन",
      noTransactions: "अभी कोई लेन-देन दर्ज नहीं हुआ है।",
      offlineBanner: "इंटरनेट उपलब्ध नहीं है। आप ऑफ़लाइन हैं — नया डेटा सेव करने से पहले कनेक्शन जांचें।",
      comingInPhase2: "यह मॉड्यूल Phase 2/3 में सक्रिय होगा। अभी आपका खाता और डेटाबेस पूरी तरह सुरक्षित और तैयार है।"
    }
  },
  en: {
    brand: "Smart Dairy Manager",
    tagline: "Farmer's hard work, now with digital accounting.",
    freeLaunchBadge: "Completely free for farmers at launch",
    nav: {
      home: "Home",
      login: "Farmer Login",
      register: "Register",
      contact: "Contact",
      privacy: "Privacy Policy",
      terms: "Terms & Conditions"
    },
    hero: {
      eyebrow: "Built for small dairy farmers in India (10–15 animals)",
      title: "Your entire dairy farm ledger, in one simple place.",
      subtitle:
        "Track milk production, income, expenses, pending customer payments, vaccinations, and estimated calving dates — right from your smartphone.",
      ctaStart: "Start Free Account",
      ctaLogin: "Already have an account?",
      previewTitle: "Daily Dairy Summary (Sample Layout)",
      previewDisclaimer:
        "Sample layout only — real figures appear from your own database records after you sign in."
    },
    benefitsTitle: "Key Benefits for Farmers",
    featuresTitle: "Every Essential Dairy Tool, Made Simple",
    dashboard: {
      greeting: "Welcome",
      title: "Your Dairy Dashboard",
      subtitle: "Live figures from your private farm database.",
      logout: "Sign Out",
      totalAnimals: "Total Animals",
      morningMilk: "Morning Milk",
      eveningMilk: "Evening Milk",
      totalMilkToday: "Total Milk Today",
      todayIncome: "Today's Income",
      todayExpense: "Today's Expense",
      estimatedProfit: "Estimated Profit",
      pendingPayments: "Pending Payments",
      pregnantAnimals: "Pregnant Animals",
      upcomingCalving: "Upcoming Calving",
      upcomingVaccinations: "Vaccinations Due",
      lowFeedStock: "Low Feed Stock",
      recentTransactions: "Recent Transactions",
      noTransactions: "No transactions recorded yet.",
      offlineBanner: "No internet connection. You are offline — reconnect before saving data.",
      comingInPhase2: "This module unlocks in Phase 2/3. Your account and database foundation are ready."
    }
  }
} as const;

export function getMessages(locale: Locale) {
  return messages[locale] ?? messages.hi;
}

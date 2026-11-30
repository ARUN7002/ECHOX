import type { Language, OrderStatus, Role, ShopType, TabId } from "../types";

export interface CopySet {
  brandName: string;
  brandSub: string;
  tabs: Record<TabId, string>;
  roles: Record<Role, string>;
  shopTypes: Record<ShopType, string>;
  statuses: Record<OrderStatus, string>;
  customerStatuses: Record<OrderStatus, string>;
  headerJoinCta: string;
  story: {
    kicker: string;
    heroHeadline: string;
    heroDeck: string;
    skipToJoin: string;
    nextSlide: string;
    prevSlide: string;
    slideLabel: string;
    exampleLabel: string;
    slides: Array<{
      step: string;
      title: string;
      summary: string;
      exampleRole: string;
      exampleQuote: string;
    }>;
  };
  join: {
    kicker: string;
    heroHeadline: string;
    heroDeck: string;
    modeRegister: string;
    modeLogin: string;
    loginHeading: string;
    loginHint: string;
    loginIdentifierLabel: string;
    loginIdentifierPlaceholder: string;
    loginRoleLabel: string;
    loginSubmit: string;
    formHeading: string;
    nameLabel: string;
    namePlaceholder: string;
    phoneLabel: string;
    phonePlaceholder: string;
    roleLabel: string;
    shopTypeLabel: string;
    shopNameLabel: string;
    shopNamePlaceholder: string;
    otherKeywordLabel: string;
    otherKeywordPlaceholder: string;
    shopEntryModeSelect: string;
    shopEntryModeType: string;
    selectShopLabel: string;
    typeShopLabel: string;
    typeShopPlaceholder: string;
    noMatchingShopsForType: string;
    languageLabel: string;
    tamilOption: string;
    englishOption: string;
    submitRegister: string;
    errors: {
      nameRequired: string;
      shopNameRequired: string;
      keywordRequired: string;
      loginNotFound: string;
      loginIdentifierRequired: string;
    };
  };
  desk: {
    kicker: string;
    heroHeadline: string;
    heroDeck: string;
    tapToHear: string;
    voiceWarningMissingTa: string;
    speakInLabel: string;
    tapToSpeak: string;
    listeningNow: string;
    stopListening: string;
    micUnsupported: string;
    typingFallbackLabel: string;
    typingPlaceholder: string;
    followUpPlaceholder: string;
    sendOrderBtn: string;
    sendFollowUpBtn: string;
    parsingStatus: string;
    sampleUtterancesLabel: string;
    sampleComplete: string;
    sampleTamil: string;
    sampleIncomplete: string;
    yourOrdersHeading: string;
    receiptLabel: string;
    estTimeLabel: string;
    amountLabel: string;
    dueLabel: string;
    emptyOrders: string;
    confirmCardTitle: string;
    insertOrderBtn: string;
    confirmBtn: string;
    correctByVoiceBtn: string;
    humanMicError: string;
    minSuffix: string;
    pickupValue: string;
    approvePaymentBtn: string;
    paymentPendingHint: string;
    ownerNotesLabel: string;
    chips: {
      person: string;
      item: string;
      qty: string;
      place: string;
      time: string;
    };
    missingQuestions: {
      items: string;
      fulfilment: string;
      location: string;
      time: string;
    };
    chipEditPlaceholder: string;
    chipSaveBtn: string;
    chipCancelBtn: string;
    chipSpeakBtn: string;
    rawTranscriptLabel: string;
    // Staff view
    staffLookupHeading: string;
    staffLookupPlaceholder: string;
    staffSpeakReceiptBtn: string;
    staffNoMatch: string;
    staffQueueHeading: string;
    staffEmptyQueue: string;
    staffActionStarted: string;
    staffActionOngoing: string;
    staffActionFinish: string;
    staffDoneForYou: string;
    // Owner Dashboard
    ownerTabs: {
      live: string;
      daily: string;
      weekly: string;
    };
    ownerKpis: {
      placed: string;
      finished: string;
      pending: string;
      revenue: string;
    };
    ownerLiveHeading: string;
    ownerActivityHeading: string;
    ownerEmptyActivity: string;
    ownerDailyHeading: string;
    ownerWeeklyHeading: string;
    ownerWeeklyChartTitle: string;
    ownerWeeklyTableDay: string;
    ownerEditBtn: string;
    ownerSaveBtn: string;
    ownerCancelBtn: string;
    ownerRequestPaymentBtn: string;
    ownerAdvanceStatusBtn: string;
    ownerItemsEditLabel: string;
    ownerTimeLimitLabel: string;
    ownerAmountEditLabel: string;
    ownerNotesEditLabel: string;
    ownerReceiptEditLabel: string;
    ownerCustomerLabel: string;
    ownerStaffFinishedBadge: string;
    ownerWaitingPaymentBadge: string;
    ownerEmptyOrders: string;
    switchRoleLabel: string;
    transcribingStatus: string;
    backupVoiceStatus: string;
    allVoiceFailedMsg: string;
    inputTooShortMsg: string;
    inputTooLongNotice: string;
    rateLimitNotice: string;
  };
  database: {
    kicker: string;
    heroHeadline: string;
    heroDeck: string;
    isolationNotice: string;
    counts: {
      customers: string;
      staff: string;
      orders: string;
      transactions: string;
    };
    sections: {
      orders: string;
      directory: string;
      transactions: string;
      exportView: string;
    };
    exports: {
      jsonBtn: string;
      excelBtn: string;
      sqlBtn: string;
      previewFormatLabel: string;
    };
    cols: {
      id: string;
      name: string;
      phone: string;
      role: string;
      language: string;
      customer: string;
      summary: string;
      status: string;
      promised: string;
      amount: string;
      taken: string;
      verdict: string;
      created: string;
    };
    emptyRows: string;
  };
  settings: {
    kicker: string;
    heroHeadline: string;
    heroDeck: string;
    sessionHeading: string;
    sessionDesc: string;
    logoutBtn: string;
    profileLabels: {
      name: string;
      phone: string;
      role: string;
      shop: string;
      category: string;
    };
    languageHeading: string;
    languageDesc: string;
    voicePrefsHeading: string;
    voicePrefsDesc: string;
    defaultSpeakLabel: string;
    speechRateLabel: string;
    speechRateNormal: string;
    speechRateSlow: string;
    autoAnnounceLabel: string;
    voiceDiagHeading: string;
    voiceDiagDesc: string;
    testVoiceBtn: string;
    tamilVoicesDetected: string;
    noTamilVoiceFound: string;
    englishVoicesDetected: string;
    extractionHeading: string;
    extractionDesc: string;
    extractionModelLabel: string;
    speakerLabel: string;
    devPanelHeading: string;
    devPanelDesc: string;
    transcribeQuotaLabel: string;
    extractQuotaLabel: string;
    speakQuotaLabel: string;
    aiCallsTodayLabel: string;
    ofLabel: string;
    callsThisMinuteLabel: string;
    cacheHitsLabel: string;
    failuresLabel: string;
    pauseAiLabel: string;
    pauseAiHint: string;
  };
}

export const COPY: Record<Language, CopySet> = {
  en: {
    brandName: "ECHOX · Kural Desk",
    brandSub: "Voice Order Counter",
    tabs: {
      story: "Story",
      join: "Join",
      desk: "Desk",
      database: "Database",
      settings: "Settings",
    },
    roles: {
      customer: "Customer",
      owner: "Owner",
      staff: "Staff",
    },
    shopTypes: {
      tailor: "Tailor",
      repair: "Repair",
      grocery: "Grocery",
      other: "Other",
    },
    statuses: {
      PLACED: "Placed",
      STARTED: "Started",
      ONGOING: "Ongoing",
      FINISHED_BY_STAFF: "Finished (progress)",
      OWNER_UPDATED: "Payment requested",
      PAYMENT_APPROVED: "Payment approved",
      DONE: "Finished",
    },
    customerStatuses: {
      PLACED: "Placed",
      STARTED: "Started",
      ONGOING: "Ongoing",
      FINISHED_BY_STAFF: "Ongoing",
      OWNER_UPDATED: "Ongoing",
      PAYMENT_APPROVED: "Finished",
      DONE: "Finished",
    },
    headerJoinCta: "Open Desk",
    story: {
      kicker: "TAMIL NADU LOCAL WORKSHOPS · VOICE DISPATCH",
      heroHeadline: "SPEAK THE ORDER.",
      heroDeck:
        "A voice-first order desk for local tailors, repair benches, and grocery shops. Speak once to receive a receipt number, follow live progress, and approve payment before collection.",
      skipToJoin: "Continue to Login",
      nextSlide: "Next Step",
      prevSlide: "Previous",
      slideLabel: "STEP",
      exampleLabel: "WORKED EXAMPLE",
      slides: [
        {
          step: "01",
          title: "Customer speaks & gets receipt no.",
          summary:
            "Customer speaks naturally in Tamil, Tanglish, or English. Keywords populate a confirm card; tapping Insert generates a unique receipt number (ECX-YYMMDD-001) and stores it in the owner's database.",
          exampleRole: "Anitha · Customer",
          exampleQuote:
            "\"Two cotton blouse alterations by 5:30 PM\" -> Receipt ECX-261129-001",
        },
        {
          step: "02",
          title: "Staff work by receipt number",
          summary:
            "Staff pull up the order using the customer's receipt number by voice, typing, or list tap, and move it sequentially through Started -> Ongoing -> Finish.",
          exampleRole: "Murugan · Workshop Staff",
          exampleQuote:
            "\"ECX-261129-001 Started -> Ongoing -> Finish.\"",
        },
        {
          step: "03",
          title: "Owner updates final amount",
          summary:
            "While the customer only sees Ongoing progress, the owner sees Finished (progress), reviews final details, enters the amount, and requests payment approval.",
          exampleRole: "Selvam · Shop Owner",
          exampleQuote:
            "\"Updated final details, amount ₹220 — payment approval requested.\"",
        },
        {
          step: "04",
          title: "Customer approves & finishes",
          summary:
            "The customer taps Approve payment on their dashboard. Only then does the status switch to Finished, accompanied by a final voice note.",
          exampleRole: "Voice Playback · Customer Device",
          exampleQuote:
            "\"Payment approved. Your order ECX-261129-001 is finished.\"",
        },
      ],
    },
    join: {
      kicker: "COUNTER ACCESS · REGISTER OR SIGN IN",
      heroHeadline: "JOIN THE DESK.",
      heroDeck:
        "Register your counter profile or sign in to an existing shop account. Customers and staff connect directly to their shop owner's isolated order desk.",
      modeRegister: "Register",
      modeLogin: "Sign In",
      loginHeading: "Sign In to Existing Profile",
      loginHint:
        "Enter your registered name or phone number and select your role to open your desk.",
      loginIdentifierLabel: "Registered Name or Phone Number",
      loginIdentifierPlaceholder: "e.g. Anitha Sundaram or 98401 11204",
      loginRoleLabel: "Account Role",
      loginSubmit: "Sign In & Open Desk",
      formHeading: "Create Counter Account",
      nameLabel: "Full Name",
      namePlaceholder: "e.g. Kavitha Raman",
      phoneLabel: "Phone Number",
      phonePlaceholder: "e.g. 98401 22310",
      roleLabel: "Role at the Counter",
      shopTypeLabel: "Shop Category",
      shopNameLabel: "Shop Name",
      shopNamePlaceholder: "e.g. Meenakshi Stitch Works",
      otherKeywordLabel: "One Keyword Describing the Shop",
      otherKeywordPlaceholder: "e.g. Footwear, Cycle, Keymaker",
      shopEntryModeSelect: "Select Local Shop",
      shopEntryModeType: "Type Shop Name",
      selectShopLabel: "Choose Local Shop",
      typeShopLabel: "Type Local Shop Name",
      typeShopPlaceholder: "e.g. Velan Grocery or Sri Murugan Tailors",
      noMatchingShopsForType:
        "No saved shops in this category yet — switch to Type Shop Name.",
      languageLabel: "App & Voice Language",
      tamilOption: "Tamil",
      englishOption: "English",
      submitRegister: "Register & Open Desk",
      errors: {
        nameRequired: "Please enter your name.",
        shopNameRequired: "Please enter the shop name.",
        keywordRequired: "Please enter one keyword describing the shop.",
        loginNotFound:
          "No matching account found for that name/phone and role. Check spelling or switch to Register.",
        loginIdentifierRequired:
          "Please enter your registered name or phone number.",
      },
    },
    desk: {
      kicker: "LIVE VOICE ORDER DESK",
      heroHeadline: "KURAL DESK.",
      heroDeck:
        "Speak once, track every status with your receipt number, and tap any notification banner to hear the voice note.",
      tapToHear: "Tap banner to play voice note",
      voiceWarningMissingTa:
        "No Tamil speech voice is installed on this browser. Message text is shown above as a fallback.",
      speakInLabel: "Speak in",
      tapToSpeak: "Tap Mic & Speak Order",
      listeningNow: "Listening... tap to stop",
      stopListening: "Stop Recording",
      micUnsupported:
        "Voice is not working right now. Please type your order.",
      typingFallbackLabel: "Order Transcript",
      typingPlaceholder:
        "Type or edit order: e.g. 2 school uniforms hemming, pickup by 6 PM",
      followUpPlaceholder: "Answer the question: e.g. Today 5:30 PM",
      sendOrderBtn: "Capture Keywords",
      sendFollowUpBtn: "Submit Answer",
      parsingStatus: "Capturing keywords...",
      sampleUtterancesLabel: "Quick Voice Examples",
      sampleComplete:
        "Vanakkam anna, 2 kg ponni arisi v2la 6 pm ku venum, Anna Nagar 3rd street",
      sampleTamil: "2 saree blouse falls stitching, pickup by 5 PM today",
      sampleIncomplete:
        "Need mixer jar coupler repaired and delivered by 5:30 PM",
      yourOrdersHeading: "Your Orders",
      receiptLabel: "Receipt",
      estTimeLabel: "Est. time",
      amountLabel: "Amount",
      dueLabel: "Time",
      emptyOrders:
        "No orders yet. Tap the microphone or type an order to get your receipt number.",
      confirmCardTitle: "Review & Confirm",
      insertOrderBtn: "Insert",
      confirmBtn: "Confirm",
      correctByVoiceBtn: "Not right? Say again",
      humanMicError: "Voice is not working right now. Please type your order.",
      minSuffix: "min",
      pickupValue: "Pickup at shop",
      approvePaymentBtn: "Approve payment",
      paymentPendingHint: "Owner updated final details. Approve payment to finish.",
      ownerNotesLabel: "Shop note",
      chips: {
        person: "Person",
        item: "Item",
        qty: "Qty",
        place: "Place",
        time: "Time",
      },
      missingQuestions: {
        items: "What item or service do you need?",
        fulfilment: "Is this for pickup or delivery?",
        location: "Where should we deliver?",
        time: "What time do you need it?",
      },
      chipEditPlaceholder: "Type or speak value...",
      chipSaveBtn: "Apply",
      chipCancelBtn: "Cancel",
      chipSpeakBtn: "Speak",
      rawTranscriptLabel: "Heard",
      staffLookupHeading: "Open Order by Receipt Number",
      staffLookupPlaceholder: "Type or say receipt no (e.g. ECX-261129-001)",
      staffSpeakReceiptBtn: "Say Receipt",
      staffNoMatch: "No order matches that receipt number in your shop.",
      staffQueueHeading: "Shop Bench Orders",
      staffEmptyQueue: "No active orders on the bench right now.",
      staffActionStarted: "Started",
      staffActionOngoing: "Ongoing",
      staffActionFinish: "Finish",
      staffDoneForYou: "Sent to owner for review",
      ownerTabs: {
        live: "Live View",
        daily: "Daily View",
        weekly: "Weekly Record",
      },
      ownerKpis: {
        placed: "Orders Placed",
        finished: "Finished",
        pending: "Pending",
        revenue: "Collected",
      },
      ownerLiveHeading: "All Shop Orders (Live Control)",
      ownerActivityHeading: "Staff Activity Log",
      ownerEmptyActivity: "No staff or owner actions recorded yet.",
      ownerDailyHeading: "Today's Orders",
      ownerWeeklyHeading: "Weekly Record & Progress (Last 7 Days)",
      ownerWeeklyChartTitle: "Daily Placed vs Finished Orders",
      ownerWeeklyTableDay: "Day",
      ownerEditBtn: "Edit",
      ownerSaveBtn: "Save",
      ownerCancelBtn: "Cancel",
      ownerRequestPaymentBtn: "Update & Request Payment",
      ownerAdvanceStatusBtn: "Advance Step",
      ownerItemsEditLabel: "Items / Order Details",
      ownerTimeLimitLabel: "Time Limit (min)",
      ownerAmountEditLabel: "Amount (₹)",
      ownerNotesEditLabel: "Final Details / Notes",
      ownerReceiptEditLabel: "Receipt No",
      ownerCustomerLabel: "Customer",
      ownerStaffFinishedBadge: "Finished (progress) — Ready for amount",
      ownerWaitingPaymentBadge: "Waiting for customer payment approval",
      ownerEmptyOrders: "No orders recorded for this period yet.",
      switchRoleLabel: "Switch View",
      transcribingStatus: "Processing voice...",
      backupVoiceStatus: "Using backup voice engine",
      allVoiceFailedMsg: "Voice is not working right now. Please type your order.",
      inputTooShortMsg:
        "Please speak or type your order again (at least 2 words).",
      inputTooLongNotice:
        "Order is over 300 characters — please review and edit the card below.",
      rateLimitNotice: "Please wait a moment and try again",
    },
    database: {
      kicker: "OWNER LEDGER & SHOP ISOLATION",
      heroHeadline: "SHOP DATABASE.",
      heroDeck:
        "Isolated customer registrations, staff roster, receipt-indexed orders, and completed records scoped strictly to your shop.",
      isolationNotice: "Strict Shop Isolation Active — showing records only for",
      counts: {
        customers: "Customers",
        staff: "Staff",
        orders: "Orders",
        transactions: "Finished",
      },
      sections: {
        orders: "Orders",
        directory: "Customers & Staff",
        transactions: "Completed Records",
        exportView: "JSON / Excel / SQL",
      },
      exports: {
        jsonBtn: "Export JSON",
        excelBtn: "Export Excel (.csv)",
        sqlBtn: "Export SQL (.sql)",
        previewFormatLabel: "Live Database Format Preview",
      },
      cols: {
        id: "Receipt No",
        name: "Name",
        phone: "Phone",
        role: "Role",
        language: "Lang",
        customer: "Customer",
        summary: "Order Summary",
        status: "Status",
        promised: "Est. Time",
        amount: "Amount",
        taken: "Taken",
        verdict: "Outcome",
        created: "Time",
      },
      emptyRows: "No records logged for this shop yet.",
    },
    settings: {
      kicker: "ACCOUNT & CALIBRATION",
      heroHeadline: "SETTINGS.",
      heroDeck:
        "Manage your active session, switch interface and voice languages, or test device speech playback.",
      sessionHeading: "Session & Account",
      sessionDesc:
        "Manage your active account or sign out below to log in on the Join page.",
      logoutBtn: "Logout Session",
      profileLabels: {
        name: "Account",
        phone: "Phone",
        role: "Role",
        shop: "Shop",
        category: "Category",
      },
      languageHeading: "Display & Voice Language",
      languageDesc:
        "Every label, status, and spoken voice notification updates immediately in your chosen language.",
      voicePrefsHeading: "Voice & Mic Preferences",
      voicePrefsDesc:
        "Set your default speaking language and voice playback speed on the order desk.",
      defaultSpeakLabel: "Default Mic Input Language",
      speechRateLabel: "Voice Playback Pace",
      speechRateNormal: "Normal",
      speechRateSlow: "Slow & Clear",
      autoAnnounceLabel: "Show readable transcript fallback automatically",
      voiceDiagHeading: "Device Speech Check",
      voiceDiagDesc:
        "Verify installed Tamil and English voices on this browser for voice-note playback.",
      testVoiceBtn: "Play Test Voice Note",
      tamilVoicesDetected: "Tamil voices detected",
      noTamilVoiceFound: "No Tamil voice installed on this device.",
      englishVoicesDetected: "English voices detected",
      extractionHeading: "Order Keyword Extraction",
      extractionDesc:
        "Configure the extraction model and voice speaker identifiers.",
      extractionModelLabel: "Extraction Model",
      speakerLabel: "Voice Speaker",
      devPanelHeading: "Owner Usage Panel · Voice & Extraction Limits",
      devPanelDesc:
        "Daily usage counters per route against their caps, plus pause control. Resets daily at midnight IST.",
      transcribeQuotaLabel: "Voice Transcription",
      extractQuotaLabel: "Keyword Capture",
      speakQuotaLabel: "Voice Playback",
      aiCallsTodayLabel: "Calls today",
      ofLabel: "of",
      callsThisMinuteLabel: "This min",
      cacheHitsLabel: "Cache hits",
      failuresLabel: "Failures",
      pauseAiLabel: "Pause AI calls",
      pauseAiHint:
        "When paused, orders skip automated extraction and open the typed confirm card directly.",
    },
  },
  ta: {
    brandName: "ECHOX · குரல் மேசை",
    brandSub: "கடை ஆர்டர் மேசை",
    tabs: {
      story: "கதை",
      join: "இணை",
      desk: "மேசை",
      database: "தரவுத்தளம்",
      settings: "அமைப்புகள்",
    },
    roles: {
      customer: "வாடிக்கையாளர்",
      owner: "கடை உரிமையாளர்",
      staff: "பணியாளர்",
    },
    shopTypes: {
      tailor: "தையல்காரர்",
      repair: "பழுதுபார்ப்பு",
      grocery: "மளிகை",
      other: "மற்றவை",
    },
    statuses: {
      PLACED: "பதிவானது",
      STARTED: "தொடங்கியது",
      ONGOING: "நடைபெறுகிறது",
      FINISHED_BY_STAFF: "முடிந்தது (முன்னேற்றம்)",
      OWNER_UPDATED: "கட்டணம் கோரப்பட்டது",
      PAYMENT_APPROVED: "கட்டணம் அங்கீகரிக்கப்பட்டது",
      DONE: "முடிந்தது",
    },
    customerStatuses: {
      PLACED: "பதிவானது",
      STARTED: "தொடங்கியது",
      ONGOING: "நடைபெறுகிறது",
      FINISHED_BY_STAFF: "நடைபெறுகிறது",
      OWNER_UPDATED: "நடைபெறுகிறது",
      PAYMENT_APPROVED: "முடிந்தது",
      DONE: "முடிந்தது",
    },
    headerJoinCta: "மேசைக்குச் செல்",
    story: {
      kicker: "தமிழ்நாடு உள்ளூர்க் கடைகள் · குரல் ஆர்டர் மேசை",
      heroHeadline: "ஆர்டரைப் பேசுங்கள்.",
      heroDeck:
        "தையல், பழுதுபார்ப்பு மற்றும் மளிகைக் கடைகளுக்கான குரல் ஆர்டர் மேசை. பேசியவுடன் ரசீது எண் கிடைக்கும்; பணியைப் பின்தொடர்ந்து கட்டணத்தை அங்கீகரிக்கலாம்.",
      skipToJoin: "உள்நுழைவுக்குச் செல்",
      nextSlide: "அடுத்த படி",
      prevSlide: "முந்தைய படி",
      slideLabel: "படி",
      exampleLabel: "நடைமுறை உதாரணம்",
      slides: [
        {
          step: "01",
          title: "வாடிக்கையாளர் பேசி ரசீது எண் பெறுகிறார்",
          summary:
            "தமிழ் அல்லது ஆங்கிலத்தில் பேசலாம். முக்கியச் சொற்கள் உறுதி அட்டையில் வரும்; பதிவு செய் என்றவுடன் ECX-YYMMDD-001 ரசீது எண் உடனே உரிமையாளர் தரவுத்தளத்தில் சேமிக்கப்படும்.",
          exampleRole: "அனிதா · வாடிக்கையாளர்",
          exampleQuote:
            "\"இரண்டு காட்டன் பிளவுஸ் ஆல்டரேஷன்\" -> ரசீது ECX-261129-001",
        },
        {
          step: "02",
          title: "பணியாளர் ரசீது எண்ணால் வேலை செய்கிறார்",
          summary:
            "பணியாளர் ரசீது எண்ணைத் தட்டச்சு செய்தோ, குரலில் சொல்லியோ, பட்டியலில் தொட்டோ திறந்து தொடங்கியது -> நடைபெறுகிறது -> முடி என்ற நிலைகளை மாற்றுகிறார்.",
          exampleRole: "முருகன் · கடைப் பணியாளர்",
          exampleQuote:
            "\"ECX-261129-001 தொடங்கியது -> நடைபெறுகிறது -> முடி.\"",
        },
        {
          step: "03",
          title: "உரிமையாளர் தொகையைப் புதுப்பிக்கிறார்",
          summary:
            "வாடிக்கையாளருக்கு நடைபெறுகிறது என்றே தெரியும். உரிமையாளர் முடிந்தது (முன்னேற்றம்) எனப் பார்த்து, இறுதி விவரம் மற்றும் தொகையை உள்ளிட்டு கட்டண அனுமதி கோருவார்.",
          exampleRole: "செல்வம் · கடை உரிமையாளர்",
          exampleQuote:
            "\"இறுதி விவரம் மற்றும் தொகை ₹220 புதுப்பிக்கப்பட்டது.\"",
        },
        {
          step: "04",
          title: "கட்டண அங்கீகாரத்திற்குப் பின் முடிந்தது",
          summary:
            "வாடிக்கையாளர் கட்டணத்தை அங்கீகரித்த பிறகே வாடிக்கையாளர் மேசையில் முடிந்தது என்ற நிலையும் இறுதி குரல் குறிப்பும் வரும்.",
          exampleRole: "குரல் ஒலிபரப்பு · வாடிக்கையாளர் கருவி",
          exampleQuote:
            "\"கட்டணம் அங்கீகரிக்கப்பட்டது. உங்கள் ஆர்டர் ECX-261129-001 முடிந்தது.\"",
        },
      ],
    },
    join: {
      kicker: "கடை உள்நுழைவு · பதிவு அல்லது உள்நுழைவு",
      heroHeadline: "மேசையில் இணையுங்கள்.",
      heroDeck:
        "புதிய கணக்கைப் பதிவு செய்யவும் அல்லது ஏற்கனவே உள்ள கணக்கில் உள்நுழையவும். வாடிக்கையாளர் மற்றும் பணியாளர் விவரங்கள் நேரடியாக அந்தக் கடை உரிமையாளரின் தரவுத்தளத்துடன் இணையும்.",
      modeRegister: "புதிய பதிவு",
      modeLogin: "உள்நுழைவு",
      loginHeading: "ஏற்கனவே உள்ள கணக்கில் உள்நுழைக",
      loginHint:
        "உங்கள் பெயர் அல்லது தொலைபேசி எண்ணை உள்ளிட்டு உங்கள் பொறுப்பைத் தேர்ந்தெடுக்கவும்.",
      loginIdentifierLabel: "பதிவு செய்த பெயர் அல்லது தொலைபேசி எண்",
      loginIdentifierPlaceholder: "எ.கா. Anitha Sundaram அல்லது 98401 11204",
      loginRoleLabel: "கணக்குப் பொறுப்பு",
      loginSubmit: "உள்நுழைந்து மேசையைத் திற",
      formHeading: "புதிய கணக்கு உருவாக்கவும்",
      nameLabel: "முழுப் பெயர்",
      namePlaceholder: "எ.கா. கவிதா ராமன்",
      phoneLabel: "தொலைபேசி எண்",
      phonePlaceholder: "எ.கா. 98401 22310",
      roleLabel: "கடையில் உங்கள் பொறுப்பு",
      shopTypeLabel: "கடை வகை",
      shopNameLabel: "கடையின் பெயர்",
      shopNamePlaceholder: "எ.கா. மீனாட்சி தையலகம்",
      otherKeywordLabel: "கடையை விவரிக்கும் ஒரு சொல்",
      otherKeywordPlaceholder: "எ.கா. செருப்பு, சைக்கிள், சாவி",
      shopEntryModeSelect: "கடையைத் தேர்ந்தெடு",
      shopEntryModeType: "கடைப் பெயரைத் தட்டச்சு செய்",
      selectShopLabel: "உள்ளூர்க் கடையைத் தேர்ந்தெடுக்கவும்",
      typeShopLabel: "உள்ளூர்க் கடையின் பெயரை உள்ளிடவும்",
      typeShopPlaceholder: "எ.கா. வேலன் மளிகை அல்லது ஸ்ரீ முருகன் தையலகம்",
      noMatchingShopsForType:
        "இந்த வகையில் பதிவு செய்த கடை இல்லை — கடைப் பெயரைத் தட்டச்சு செய் என்பதைத் தேர்ந்தெடுக்கவும்.",
      languageLabel: "செயலி மற்றும் குரல் மொழி",
      tamilOption: "தமிழ்",
      englishOption: "ஆங்கிலம்",
      submitRegister: "பதிவு செய்து மேசையைத் திற",
      errors: {
        nameRequired: "தயவுசெய்து உங்கள் பெயரை உள்ளிடவும்.",
        shopNameRequired: "கடையின் பெயரை உள்ளிடவும்.",
        keywordRequired: "கடையை விவரிக்கும் ஒரு சொல்லை உள்ளிடவும்.",
        loginNotFound:
          "இந்தப் பெயர்/எண் மற்றும் பொறுப்பில் கணக்கு இல்லை. சரிபார்க்கவும் அல்லது புதிய பதிவு செய்யவும்.",
        loginIdentifierRequired: "பெயர் அல்லது தொலைபேசி எண்ணை உள்ளிடவும்.",
      },
    },
    desk: {
      kicker: "நேரலைக் குரல் ஆர்டர் மேசை",
      heroHeadline: "குரல் மேசை.",
      heroDeck:
        "ஒருமுறை பேசுங்கள்; ரசீது எண்ணுடன் ஒவ்வொரு நிலையையும் பாருங்கள். அறிவிப்பைத் தட்டினால் குரல் செய்தி ஒலிக்கும்.",
      tapToHear: "குரல் செய்தியைக் கேட்கத் தட்டவும்",
      voiceWarningMissingTa:
        "இந்த உலாவியில் தமிழ் குரல் நிறுவப்படவில்லை. மாற்று வசதியாக மேலே உள்ள உரையைப் படிக்கலாம்.",
      speakInLabel: "பேசும் மொழி",
      tapToSpeak: "மைக்கைத் தட்டி ஆர்டரைப் பேசுங்கள்",
      listeningNow: "கேட்கிறது... நிறுத்தத் தட்டவும்",
      stopListening: "பதிவை நிறுத்து",
      micUnsupported:
        "இப்போது குரல் பதிவு வேலை செய்யவில்லை. தயவுசெய்து உங்கள் ஆர்டரைத் தட்டச்சு செய்யவும்.",
      typingFallbackLabel: "ஆர்டர் உரை",
      typingPlaceholder:
        "எ.கா. 2 பள்ளி சீருடை தையல், இன்று மாலை 6 மணிக்குள்",
      followUpPlaceholder: "பதிலை உள்ளிடவும்: எ.கா. இன்று மாலை 5:30 மணி",
      sendOrderBtn: "சொற்களைப் பிரித்தெடு",
      sendFollowUpBtn: "பதிலை அனுப்பு",
      parsingStatus: "முக்கியச் சொற்களைப் பிரிக்கிறது...",
      sampleUtterancesLabel: "விரைவு குரல் மாதிரிகள்",
      sampleComplete:
        "வணக்கம் அண்ணா, 2 கிலோ பொன்னி அரிசி வீட்ல 6 மணிக்கு வேணும், அண்ணா நகர் 3வது தெரு",
      sampleTamil:
        "இரண்டு காட்டன் பிளவுஸ் தைக்க வேண்டும், கடைக்கு வந்து வாங்கிக்கிறேன்",
      sampleIncomplete: "ஒரு பட்டுச் சட்டை கை ஆல்டரேஷன்",
      yourOrdersHeading: "உங்கள் ஆர்டர்கள்",
      receiptLabel: "ரசீது",
      estTimeLabel: "மதிப்பீடு",
      amountLabel: "தொகை",
      dueLabel: "நேரம்",
      emptyOrders:
        "இன்னும் ஆர்டர்கள் இல்லை. மைக்கைத் தட்டிப் பேசவும் அல்லது தட்டச்சு செய்யவும்.",
      confirmCardTitle: "சரிபார்த்து பதிவு செய்க",
      insertOrderBtn: "ஆர்டரைப் பதிவு செய்",
      confirmBtn: "உறுதி செய்",
      correctByVoiceBtn: "சரியில்லையா? மீண்டும் சொல்லுங்கள்",
      humanMicError:
        "இப்போது குரல் பதிவு வேலை செய்யவில்லை. தயவுசெய்து உங்கள் ஆர்டரைத் தட்டச்சு செய்யவும்.",
      minSuffix: "நிமி",
      pickupValue: "கடையில் பெறுதல்",
      approvePaymentBtn: "கட்டணத்தை அங்கீகரி",
      paymentPendingHint:
        "உரிமையாளர் இறுதித் தொகையைப் புதுப்பித்துள்ளார். முடிக்க அங்கீகரிக்கவும்.",
      ownerNotesLabel: "கடைக் குறிப்பு",
      chips: {
        person: "நபர்",
        item: "பொருள்",
        qty: "அளவு",
        place: "இடம்",
        time: "நேரம்",
      },
      missingQuestions: {
        items: "எந்தப் பொருள் அல்லது வேலை வேண்டும்?",
        fulfilment: "கடையில் வந்து வாங்குவீர்களா அல்லது டெலிவரியா?",
        location: "எங்கே டெலிவரி செய்ய வேண்டும்?",
        time: "எத்தனை மணிக்கு வேண்டும்?",
      },
      chipEditPlaceholder: "தட்டச்சு செய்யவும் அல்லது பேசவும்...",
      chipSaveBtn: "சேமி",
      chipCancelBtn: "ரத்து",
      chipSpeakBtn: "பேசு",
      rawTranscriptLabel: "கேட்ட உரை",
      staffLookupHeading: "ரசீது எண்ணால் ஆர்டரைத் திற",
      staffLookupPlaceholder: "ரசீது எண் (எ.கா. ECX-261129-001)",
      staffSpeakReceiptBtn: "ரசீது சொல்",
      staffNoMatch: "இந்த ரசீது எண்ணில் கடை ஆர்டர் இல்லை.",
      staffQueueHeading: "பணி மேசை ஆர்டர்கள்",
      staffEmptyQueue: "தற்போது பணியில் ஆர்டர்கள் இல்லை.",
      staffActionStarted: "தொடங்கியது",
      staffActionOngoing: "நடைபெறுகிறது",
      staffActionFinish: "முடி",
      staffDoneForYou: "உரிமையாளர் பார்வைக்கு அனுப்பப்பட்டது",
      ownerTabs: {
        live: "நேரலைப் பார்வை",
        daily: "தினசரி பார்வை",
        weekly: "வாரப் பதிவு",
      },
      ownerKpis: {
        placed: "மொத்த ஆர்டர்கள்",
        finished: "முடிந்தவை",
        pending: "நிலுவையில்",
        revenue: "வசூல்",
      },
      ownerLiveHeading: "அனைத்து ஆர்டர்கள் (முழுக் கட்டுப்பாடு)",
      ownerActivityHeading: "பணியாளர் செயல்பாடு",
      ownerEmptyActivity: "இன்னும் செயல்பாடுகள் பதிவாகவில்லை.",
      ownerDailyHeading: "இன்றைய ஆர்டர்கள்",
      ownerWeeklyHeading: "வாரப் பதிவு மற்றும் முன்னேற்றம் (7 நாட்கள்)",
      ownerWeeklyChartTitle: "தினசரி ஆர்டர் மற்றும் முடிந்த எண்ணிக்கை",
      ownerWeeklyTableDay: "நாள்",
      ownerEditBtn: "திருத்து",
      ownerSaveBtn: "சேமி",
      ownerCancelBtn: "ரத்து",
      ownerRequestPaymentBtn: "புதுப்பித்து கட்டணம் கோரு",
      ownerAdvanceStatusBtn: "அடுத்த நிலை",
      ownerItemsEditLabel: "பொருள் / ஆர்டர் விவரம்",
      ownerTimeLimitLabel: "நேர வரம்பு (நிமி)",
      ownerAmountEditLabel: "தொகை (₹)",
      ownerNotesEditLabel: "இறுதி விவரம் / குறிப்பு",
      ownerReceiptEditLabel: "ரசீது எண்",
      ownerCustomerLabel: "வாடிக்கையாளர்",
      ownerStaffFinishedBadge: "முடிந்தது (முன்னேற்றம்) — தொகை பதிவிடவும்",
      ownerWaitingPaymentBadge: "வாடிக்கையாளர் கட்டண அங்கீகாரத்திற்காக காத்திருக்கிறது",
      ownerEmptyOrders: "இந்தக் காலத்தில் ஆர்டர்கள் இல்லை.",
      switchRoleLabel: "பார்வையை மாற்று",
      transcribingStatus: "குரல் செயலாக்கப்படுகிறது...",
      backupVoiceStatus: "மாற்று குரல் இயந்திரம் பயன்படுத்தப்படுகிறது",
      allVoiceFailedMsg:
        "இப்போது குரல் பதிவு வேலை செய்யவில்லை. தயவுசெய்து உங்கள் ஆர்டரைத் தட்டச்சு செய்யவும்.",
      inputTooShortMsg:
        "தயவுசெய்து குறைந்தது 2 சொற்களில் ஆர்டரைப் பேசவும் அல்லது தட்டச்சு செய்யவும்.",
      inputTooLongNotice:
        "300 எழுத்துகளுக்கு மேல் உள்ளதால் கீழே உள்ள அட்டையில் நேரடியாகத் திருத்தலாம்.",
      rateLimitNotice: "தயவுசெய்து சற்று நேரம் காத்திருந்து மீண்டும் முயற்சிக்கவும்",
    },
    database: {
      kicker: "உரிமையாளர் தரவுத்தளம் · கடைத் தனிமைப்படுத்தல்",
      heroHeadline: "கடைத் தரவுத்தளம்.",
      heroDeck:
        "உங்கள் கடையின் வாடிக்கையாளர்கள், பணியாளர்கள், ரசீது ஆர்டர்கள் மற்றும் முடிந்த பரிவர்த்தனைகள் தனித்துப் பாதுகாக்கப்படுகின்றன.",
      isolationNotice: "கடைத் தனிமைப்படுத்தல் செயல்பாட்டில் — காட்டும் கடை",
      counts: {
        customers: "வாடிக்கையாளர்கள்",
        staff: "பணியாளர்கள்",
        orders: "ஆர்டர்கள்",
        transactions: "முடிந்தவை",
      },
      sections: {
        orders: "ஆர்டர்கள்",
        directory: "வாடிக்கையாளர் & பணியாளர்",
        transactions: "முடிந்த பதிவுகள்",
        exportView: "JSON / Excel / SQL",
      },
      exports: {
        jsonBtn: "JSON பதிவிறக்கு",
        excelBtn: "Excel (.csv) பதிவிறக்கு",
        sqlBtn: "SQL (.sql) பதிவிறக்கு",
        previewFormatLabel: "நேரலைத் தரவுத்தள வடிவ முன்னோட்டம்",
      },
      cols: {
        id: "ரசீது எண்",
        name: "பெயர்",
        phone: "தொலைபேசி",
        role: "பொறுப்பு",
        language: "மொழி",
        customer: "வாடிக்கையாளர்",
        summary: "ஆர்டர் விவரம்",
        status: "நிலை",
        promised: "மதிப்பீடு",
        amount: "தொகை",
        taken: "எடுத்த நேரம்",
        verdict: "முடிவு",
        created: "நேரம்",
      },
      emptyRows: "இந்தக் கடைக்கு இன்னும் பதிவுகள் இல்லை.",
    },
    settings: {
      kicker: "கணக்கு மற்றும் அமைப்புகள்",
      heroHeadline: "அமைப்புகள்.",
      heroDeck:
        "உங்கள் கணக்கிலிருந்து வெளியேறவும், மொழி மற்றும் மைக் விருப்பங்களை மாற்றவும், அல்லது குரல் ஒலிபரப்பைச் சோதிக்கவும்.",
      sessionHeading: "கணக்கு மற்றும் வெளியேற்றம்",
      sessionDesc:
        "உங்கள் கணக்கை நிர்வகிக்கவும் அல்லது கீழே வெளியேறி மீண்டும் உள்நுழையவும்.",
      logoutBtn: "அமர்விலிருந்து வெளியேறு",
      profileLabels: {
        name: "கணக்கு",
        phone: "தொலைபேசி",
        role: "பொறுப்பு",
        shop: "கடை",
        category: "வகை",
      },
      languageHeading: "காட்சி மற்றும் குரல் மொழி",
      languageDesc:
        "ஒவ்வொரு தலைப்பு, நிலை, அறிவிப்பு மற்றும் குரல் செய்தியும் தேர்ந்தெடுத்த மொழியில் இயங்கும்.",
      voicePrefsHeading: "குரல் மற்றும் மைக் விருப்பங்கள்",
      voicePrefsDesc:
        "ஆர்டர் மேசையில் இயல்பான பேசும் மொழி மற்றும் குரல் வேகத்தை அமைக்கவும்.",
      defaultSpeakLabel: "இயல்பான மைக் மொழி",
      speechRateLabel: "குரல் ஒலிபரப்பு வேகம்",
      speechRateNormal: "இயல்பு",
      speechRateSlow: "மெதுவான & தெளிவான",
      autoAnnounceLabel: "படிக்கும் உரை மாற்றை எப்போதும் காட்டு",
      voiceDiagHeading: "உலாவி குரல் சோதனை",
      voiceDiagDesc:
        "தமிழ் மற்றும் ஆங்கிலக் குரல்கள் இந்த உலாவியில் உள்ளனவா எனச் சோதிக்கவும்.",
      testVoiceBtn: "மாதிரி குரல் செய்தியை இயக்கு",
      tamilVoicesDetected: "கண்டறியப்பட்ட தமிழ் குரல்கள்",
      noTamilVoiceFound: "இந்தச் சாதனத்தில் தமிழ் குரல் நிறுவப்படவில்லை.",
      englishVoicesDetected: "கண்டறியப்பட்ட ஆங்கிலக் குரல்கள்",
      extractionHeading: "ஆர்டர் முக்கியச் சொல் பிரிப்பு",
      extractionDesc:
        "சொல் பிரிப்பு மாதிரி மற்றும் குரல் ஒலிபரப்புப் பேச்சாளர் பெயர்களை மாற்றலாம்.",
      extractionModelLabel: "பிரிப்பு மாதிரிப் பெயர்",
      speakerLabel: "குரல் பேச்சாளர் பெயர்",
      devPanelHeading: "உரிமையாளர் பயன்பாட்டுப் பலகை · வரம்புக் கட்டுப்பாடு",
      devPanelDesc:
        "தினசரி அழைப்பு எண்ணிக்கை, தோல்விகள் மற்றும் சேமிப்புப் பயன்பாடு. தினமும் நள்ளிரவு IST-ல் புதுப்பிக்கப்படும்.",
      transcribeQuotaLabel: "குரல் எழுத்தாக்கம்",
      extractQuotaLabel: "சொல் பிரிப்பு",
      speakQuotaLabel: "குரல் அறிவிப்பு",
      aiCallsTodayLabel: "இன்றைய அழைப்புகள்",
      ofLabel: "/",
      callsThisMinuteLabel: "இந்த நிமிடம்",
      cacheHitsLabel: "சேமிப்பு",
      failuresLabel: "தோல்விகள்",
      pauseAiLabel: "AI அழைப்புகளை நிறுத்து",
      pauseAiHint:
        "நிறுத்தப்பட்டால், தானியங்கி பிரிப்பு தவிர்க்கப்பட்டு நேரடியாகத் தட்டச்சு உறுதி அட்டை திறக்கும்.",
    },
  },
};

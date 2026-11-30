import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Mic,
  MicOff,
  Pencil,
  Search,
  Send,
  Volume2,
} from "lucide-react";
import { AI_GUARD_CONFIG } from "../../aiGuardConfig";
import { BlueprintPlate } from "../components/BlueprintIllustrations";
import type { CopySet } from "../i18n/translations";
import {
  buildSummariesFromCapture,
  getFollowUpQuestionForMissing,
  runKeywordCapturePipeline,
  validateAndResolveTime,
} from "../lib/keywordCapture";
import {
  getPreferredAudioMimeType,
  getSpeechRecognitionCtor,
  playVoiceNoteWithServer,
  speakVoiceNote,
  transcribeAudioWithServer,
  type SpeechRecognitionInstance,
} from "../lib/speech";
import {
  formatVoiceNotificationMessage,
  getNextOrderStatus,
  getShopAnalytics,
} from "../store/echoxStore";
import type {
  DeskNotification,
  KeywordCaptureResult,
  Language,
  Order,
  Role,
  Shop,
  User,
  UserPreferences,
} from "../types";

interface DeskViewProps {
  copy: CopySet;
  language: Language;
  activeUser: User;
  activeDeskRole: Role;
  onSwitchDeskRole: (role: Role) => void;
  shop: Shop;
  preferences: UserPreferences;
  orders: Order[];
  notifications: DeskNotification[];
  onInsertOrder: (payload: {
    capture: KeywordCaptureResult;
    textEn: string;
    textTa: string;
    rawTranscript: string;
    spokenLanguage: Language;
  }) => void;
  onStaffTransitionOrder: (
    orderId: string,
    targetStatus: "STARTED" | "ONGOING" | "FINISHED_BY_STAFF"
  ) => void;
  onOwnerEditOrder: (
    orderId: string,
    updates: {
      receiptNumber?: string;
      itemSummary?: string;
      minutes?: number | null;
      amount?: number | null;
      ownerNotes?: string | null;
    }
  ) => void;
  onOwnerRequestPayment: (
    orderId: string,
    updates: {
      itemSummary: string;
      minutes: number | null;
      amount: number;
      ownerNotes: string;
    }
  ) => void;
  onOwnerStepStatus: (orderId: string) => void;
  onCustomerApprovePayment: (orderId: string) => void;
  onMarkNotificationHeard: (notifId: string) => void;
}

type EditableChipKey = "person" | "item" | "qty" | "place" | "time";

interface PendingConfirmState {
  capture: KeywordCaptureResult;
  textEn: string;
  textTa: string;
  rawTranscript: string;
}

export const DeskView: React.FC<DeskViewProps> = ({
  copy,
  language,
  activeUser,
  activeDeskRole,
  onSwitchDeskRole,
  shop,
  preferences,
  orders,
  notifications,
  onInsertOrder,
  onStaffTransitionOrder,
  onOwnerEditOrder,
  onOwnerRequestPayment,
  onOwnerStepStatus,
  onCustomerApprovePayment,
  onMarkNotificationHeard,
}) => {
  const [speakLanguage, setSpeakLanguage] = useState<Language>(
    preferences.defaultSpeakLanguage || language
  );
  const [isListening, setIsListening] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [transcript, setTranscript] = useState("");
  const [isParsing, setIsParsing] = useState(false);
  const [voiceBackupUsed, setVoiceBackupUsed] = useState(false);
  const [allVoiceFailed, setAllVoiceFailed] = useState(false);
  const [extractNotice, setExtractNotice] = useState<string | null>(null);

  const [pendingConfirm, setPendingConfirm] =
    useState<PendingConfirmState | null>(null);

  const [editingChip, setEditingChip] = useState<EditableChipKey | null>(null);
  const [chipDraft, setChipDraft] = useState("");
  const [isListeningChip, setIsListeningChip] = useState(false);

  const [answeringMissing, setAnsweringMissing] = useState<string | null>(null);
  const [missingAnswerDraft, setMissingAnswerDraft] = useState("");
  const [isListeningMissing, setIsListeningMissing] = useState(false);

  const [voiceWarning, setVoiceWarning] = useState(false);
  const [lastSpokenText, setLastSpokenText] = useState<string | null>(null);

  // Staff receipt lookup
  const [receiptQuery, setReceiptQuery] = useState("");
  const [isListeningReceipt, setIsListeningReceipt] = useState(false);

  // Owner dashboard sub-tab & inline editing
  const [ownerTab, setOwnerTab] = useState<"live" | "daily" | "weekly">("live");
  const [editingOrderId, setEditingOrderId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<{
    receiptNumber: string;
    itemSummary: string;
    minutes: string;
    amount: string;
    ownerNotes: string;
  }>({
    receiptNumber: "",
    itemSummary: "",
    minutes: "",
    amount: "",
    ownerNotes: "",
  });

  // Quick payment request drafts for FINISHED_BY_STAFF orders
  const [payRequestDrafts, setPayRequestDrafts] = useState<
    Record<
      string,
      { itemSummary: string; minutes: string; amount: string; ownerNotes: string }
    >
  >({});

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const recordTimerRef = useRef<number | null>(null);
  const stopCaptureFnRef = useRef<(() => void) | null>(null);
  const lastAutoSpokenNotifIdRef = useRef<string | null>(null);
  const lastCaptureTapAtRef = useRef<number>(0);
  const extractInFlightRef = useRef<boolean>(false);

  const MAX_RECORDING_SECONDS = AI_GUARD_CONFIG.maxRecordingSeconds;

  useEffect(() => {
    setSpeakLanguage(preferences.defaultSpeakLanguage || language);
  }, [language, preferences.defaultSpeakLanguage]);

  const clearRecordTimer = () => {
    if (recordTimerRef.current !== null) {
      window.clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
  };

  const cleanupMediaTracks = () => {
    clearRecordTimer();
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      clearRecordTimer();
      recognitionRef.current?.abort();
      if (
        mediaRecorderRef.current &&
        mediaRecorderRef.current.state !== "inactive"
      ) {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // ignore
        }
      }
      cleanupMediaTracks();
    };
  }, []);

  // Strict shop + switched desk role notification isolation
  const roleNotifications = useMemo(
    () =>
      notifications.filter((n) => {
        if (n.shop_id !== shop.id || n.target_role !== activeDeskRole) {
          return false;
        }
        if (activeDeskRole === "customer" && activeUser.role === "customer") {
          return !n.target_user_id || n.target_user_id === activeUser.id;
        }
        return true;
      }),
    [notifications, shop.id, activeDeskRole, activeUser.role, activeUser.id]
  );

  // Initialize ref on first render so seeded notifications don't auto-speak on load
  useEffect(() => {
    if (lastAutoSpokenNotifIdRef.current === null) {
      lastAutoSpokenNotifIdRef.current = roleNotifications[0]?.id ?? "__none__";
      return;
    }
    const newest = roleNotifications[0];
    if (
      newest &&
      !newest.heard &&
      newest.id !== lastAutoSpokenNotifIdRef.current &&
      activeDeskRole === "customer"
    ) {
      lastAutoSpokenNotifIdRef.current = newest.id;
      const text = formatVoiceNotificationMessage(newest, language);
      const res = speakVoiceNote(text, language, preferences.speechRate);
      setLastSpokenText(text);
      setVoiceWarning(res.missingTamilVoice || res.unsupported);
    }
  }, [roleNotifications, activeDeskRole, language, preferences.speechRate]);

  const handleTapNotification = (notif: DeskNotification) => {
    const text = formatVoiceNotificationMessage(notif, language);
    setLastSpokenText(text);
    onMarkNotificationHeard(notif.id);
    void playVoiceNoteWithServer({
      text,
      lang: language,
      rateMode: preferences.speechRate,
      speaker: preferences.sarvamSpeaker,
      userId: activeUser.id,
    }).then((result) => {
      setVoiceWarning(result.missingTamilVoice || result.unsupported);
    });
  };

  const stopAnyActiveCapture = () => {
    if (stopCaptureFnRef.current) {
      stopCaptureFnRef.current();
      stopCaptureFnRef.current = null;
    }
  };

  const startVoiceCapture = async (
    onResultText: (text: string) => void,
    onStateChange: (active: boolean) => void,
    onFinalText?: (finalText: string) => void,
    currentlyActive?: boolean
  ) => {
    if (isTranscribing) return;
    if (currentlyActive) {
      stopAnyActiveCapture();
      return;
    }

    stopAnyActiveCapture();
    setAllVoiceFailed(false);
    setVoiceBackupUsed(false);
    setRecordingSeconds(0);

    const Ctor = getSpeechRecognitionCtor();
    const canMediaRecord =
      typeof navigator !== "undefined" &&
      Boolean(navigator.mediaDevices?.getUserMedia) &&
      typeof MediaRecorder !== "undefined";

    if (!Ctor && !canMediaRecord) {
      setAllVoiceFailed(true);
      onStateChange(false);
      return;
    }

    let speechRecBackupText = "";
    let settled = false;
    let recorderActive = false;
    const audioChunks: BlobPart[] = [];

    const finishCapture = async (audioBlob: Blob | null) => {
      if (settled) return;
      settled = true;
      stopCaptureFnRef.current = null;
      onStateChange(false);
      cleanupMediaTracks();

      // Fallback Chain Step 1 & 2: Server /api/transcribe (Sarvam Saaras v3 -> Gemini same recording)
      if (audioBlob && audioBlob.size > 300) {
        setIsTranscribing(true);
        try {
          const outcome = await transcribeAudioWithServer(
            audioBlob,
            speakLanguage,
            activeUser.id
          );
          if (outcome.rateLimited) {
            setExtractNotice(copy.desk.rateLimitNotice);
          }
          if (outcome.transcript) {
            setVoiceBackupUsed(outcome.usedBackup);
            setAllVoiceFailed(false);
            onResultText(outcome.transcript);
            onFinalText?.(outcome.transcript);
            return;
          }
        } finally {
          setIsTranscribing(false);
        }
      }

      // Fallback Chain Step 3: Browser SpeechRecognition if available
      const backupText = speechRecBackupText.trim();
      if (backupText) {
        setVoiceBackupUsed(true);
        setAllVoiceFailed(false);
        onResultText(backupText);
        onFinalText?.(backupText);
        return;
      }

      // Fallback Chain Step 4: All voice options failed -> show typing fallback prompt
      setAllVoiceFailed(true);
    };

    // Primary: getUserMedia + MediaRecorder (16 kHz mono WAV conversion on stop)
    if (canMediaRecord) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: true,
        });
        mediaStreamRef.current = stream;
        const mimeType = getPreferredAudioMimeType();
        const recorder = mimeType
          ? new MediaRecorder(stream, { mimeType })
          : new MediaRecorder(stream);

        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) {
            audioChunks.push(ev.data);
          }
        };

        recorder.onstop = () => {
          const blob =
            audioChunks.length > 0
              ? new Blob(audioChunks, {
                  type: recorder.mimeType || mimeType || "audio/webm",
                })
              : null;
          void finishCapture(blob);
        };

        mediaRecorderRef.current = recorder;
        recorder.start(250);
        recorderActive = true;
      } catch {
        // Silently fall through to SpeechRecognition if MediaRecorder fails/denied
        cleanupMediaTracks();
      }
    }

    // Silent Step 3 backup: Browser SpeechRecognition buffered passively if supported
    let speechActive = false;
    if (Ctor) {
      try {
        recognitionRef.current?.abort();
        const recognition = new Ctor();
        recognition.lang = speakLanguage === "ta" ? "ta-IN" : "en-IN";
        recognition.interimResults = true;
        recognition.maxAlternatives = 1;
        recognition.continuous = true;

        recognition.onresult = (event) => {
          let combined = "";
          for (let i = 0; i < event.results.length; i++) {
            combined += event.results[i][0].transcript + " ";
          }
          const cleaned = combined.trim();
          if (cleaned) {
            speechRecBackupText = cleaned;
          }
        };

        recognition.onerror = () => {
          speechActive = false;
          if (!recorderActive) {
            void finishCapture(null);
          }
        };

        recognition.onend = () => {
          speechActive = false;
          if (!recorderActive) {
            void finishCapture(null);
          }
        };

        recognitionRef.current = recognition;
        recognition.start();
        speechActive = true;
      } catch {
        speechActive = false;
      }
    }

    if (!recorderActive && !speechActive) {
      setAllVoiceFailed(true);
      onStateChange(false);
      return;
    }

    const stopFn = () => {
      clearRecordTimer();
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
      if (
        mediaRecorderRef.current &&
        mediaRecorderRef.current.state !== "inactive"
      ) {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          void finishCapture(null);
        }
      } else {
        void finishCapture(null);
      }
    };

    stopCaptureFnRef.current = stopFn;
    onStateChange(true);

    // Visible timer + auto-stop at 25 seconds (under Sarvam 30s REST limit)
    const startedAt = Date.now();
    clearRecordTimer();
    recordTimerRef.current = window.setInterval(() => {
      const elapsed = Math.min(
        MAX_RECORDING_SECONDS,
        Math.floor((Date.now() - startedAt) / 1000)
      );
      setRecordingSeconds(elapsed);
      if (elapsed >= MAX_RECORDING_SECONDS) {
        stopFn();
      }
    }, 250);
  };

  const toggleMainListening = () => {
    void startVoiceCapture(
      (txt) => setTranscript(txt),
      (active) => setIsListening(active),
      undefined,
      isListening
    );
  };

  const runCaptureAndShowCard = async (inputTranscript: string) => {
    const trimmed = inputTranscript.trim();
    if (!trimmed) {
      setExtractNotice(copy.desk.inputTooShortMsg);
      return;
    }

    const nowMs = Date.now();
    if (
      extractInFlightRef.current ||
      nowMs - lastCaptureTapAtRef.current < AI_GUARD_CONFIG.tapDebounceMs
    ) {
      return;
    }
    lastCaptureTapAtRef.current = nowMs;
    extractInFlightRef.current = true;

    setIsParsing(true);
    setAllVoiceFailed(false);
    setExtractNotice(null);
    setEditingChip(null);
    setAnsweringMissing(null);
    setMissingAnswerDraft("");

    try {
      const shopItemHistory = Array.from(
        new Set(
          orders
            .filter((o) => o.shop_id === shop.id)
            .map((o) => o.item_summary)
            .filter(Boolean)
        )
      );

      const outcome = await runKeywordCapturePipeline({
        transcript: trimmed,
        spokenLanguage: speakLanguage,
        uiLanguage: language,
        shopType: shop.type,
        shopName: shop.name,
        shopItemHistory,
        userId: activeUser.id,
      });

      if (outcome.tooShort) {
        setExtractNotice(copy.desk.inputTooShortMsg);
        return;
      }

      if (
        outcome.guardReason === "rate_limited" ||
        outcome.guardReason === "in_flight"
      ) {
        setExtractNotice(copy.desk.rateLimitNotice);
      } else if (outcome.guardReason === "too_long") {
        setExtractNotice(copy.desk.inputTooLongNotice);
      }

      setPendingConfirm({
        capture: outcome.capture,
        textEn: outcome.textEn,
        textTa: outcome.textTa,
        rawTranscript: trimmed,
      });
      setTranscript("");

      if (outcome.capture.missing.length > 0 && !outcome.offlineFallback) {
        const question = getFollowUpQuestionForMissing(
          outcome.capture.missing,
          language
        );
        if (question) {
          speakVoiceNote(question, language, preferences.speechRate);
        }
      }
    } catch {
      setAllVoiceFailed(true);
    } finally {
      extractInFlightRef.current = false;
      setIsParsing(false);
    }
  };

  const handleSubmitTranscript = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!transcript.trim() || isParsing || isTranscribing) return;
    await runCaptureAndShowCard(transcript);
  };

  const handleCorrectByVoice = () => {
    void startVoiceCapture(
      (txt) => setTranscript(txt),
      (active) => setIsListening(active),
      undefined,
      isListening
    );
  };

  const handleSubmitMissingAnswer = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!pendingConfirm || !missingAnswerDraft.trim() || isParsing) return;
    const combined = `${pendingConfirm.rawTranscript}. ${missingAnswerDraft.trim()}`;
    await runCaptureAndShowCard(combined);
  };

  const openChipEditor = (chip: EditableChipKey) => {
    if (!pendingConfirm) return;
    const { capture } = pendingConfirm;
    let initial = "";
    if (chip === "person") initial = capture.addressed_person || "";
    if (chip === "item")
      initial = capture.items.map((i) => i.name).join(", ");
    if (chip === "qty") {
      const first = capture.items[0];
      if (first && first.qty !== null) {
        initial = [first.qty, first.unit].filter(Boolean).join(" ");
      }
    }
    if (chip === "place") {
      initial =
        capture.location ||
        (capture.fulfilment === "pickup" ? copy.desk.pickupValue : "");
    }
    if (chip === "time") initial = capture.time || "";

    setEditingChip(chip);
    setChipDraft(initial);
    setAnsweringMissing(null);
  };

  const recomputeMissing = (cap: KeywordCaptureResult): string[] => {
    const missing: string[] = [];
    if (!cap.items.length || !cap.items[0].name.trim()) missing.push("items");
    if (!cap.fulfilment) missing.push("fulfilment");
    if (cap.fulfilment === "delivery" && !cap.location) missing.push("location");
    if (!cap.time) missing.push("time");
    return missing;
  };

  const handleApplyChipEdit = () => {
    if (!pendingConfirm || !editingChip) return;
    const val = chipDraft.trim();
    const next: KeywordCaptureResult = {
      ...pendingConfirm.capture,
      items: pendingConfirm.capture.items.map((it) => ({ ...it })),
    };

    if (editingChip === "person") {
      next.addressed_person = val || null;
    } else if (editingChip === "item") {
      if (val) {
        if (next.items.length > 0) {
          next.items[0] = { ...next.items[0], name: val };
        } else {
          next.items = [{ name: val, qty: null, unit: null }];
        }
      } else {
        next.items = [];
      }
    } else if (editingChip === "qty") {
      if (next.items.length > 0) {
        const match = val.match(/^(\d+(?:\.\d+)?)\s*(.*)$/);
        if (match) {
          next.items[0].qty = Number(match[1]);
          next.items[0].unit = match[2].trim() || null;
        } else if (!val) {
          next.items[0].qty = null;
          next.items[0].unit = null;
        } else {
          next.items[0].unit = val;
        }
      }
    } else if (editingChip === "place") {
      if (!val) {
        next.location = null;
      } else if (
        val.toLowerCase().includes("pickup") ||
        val.includes("கடையில்")
      ) {
        next.fulfilment = "pickup";
        next.location = null;
      } else {
        next.fulfilment = "delivery";
        next.location = val;
      }
    } else if (editingChip === "time") {
      const resolved = validateAndResolveTime(val, val);
      next.time = resolved || val || null;
    }

    next.missing = recomputeMissing(next);
    const summaries = buildSummariesFromCapture(
      next,
      pendingConfirm.rawTranscript
    );

    setPendingConfirm({
      ...pendingConfirm,
      capture: next,
      textEn: summaries.textEn,
      textTa: summaries.textTa,
    });
    setEditingChip(null);
    setChipDraft("");
  };

  const handleConfirmAndInsert = () => {
    if (!pendingConfirm) return;
    onInsertOrder({
      capture: pendingConfirm.capture,
      textEn: pendingConfirm.textEn,
      textTa: pendingConfirm.textTa,
      rawTranscript: pendingConfirm.rawTranscript,
      spokenLanguage: speakLanguage,
    });
    setPendingConfirm(null);
    setEditingChip(null);
    setAnsweringMissing(null);
    setTranscript("");
    setAllVoiceFailed(false);
    setVoiceBackupUsed(false);
    setExtractNotice(null);
  };

  // Strict shop isolation
  const shopOrders = useMemo(
    () => orders.filter((o) => o.shop_id === shop.id),
    [orders, shop.id]
  );

  // Customer sees own orders when logged in as customer, or all shop orders when previewed via Desk switch mode
  const customerOrders = useMemo(
    () =>
      activeUser.role === "customer"
        ? shopOrders.filter((o) => o.customer_id === activeUser.id)
        : shopOrders,
    [shopOrders, activeUser.id, activeUser.role]
  );

  // Staff receipt lookup matching (flexible for typed or spoken receipt no)
  const staffFilteredOrders = useMemo(() => {
    const rawQ = receiptQuery.trim().toLowerCase();
    const normalizedQ = rawQ.replace(/[^a-z0-9]/g, "");
    const activeBench = shopOrders.filter(
      (o) => o.status !== "DONE" && o.status !== "PAYMENT_APPROVED"
    );
    if (!normalizedQ) return activeBench;
    return shopOrders.filter((o) => {
      const code = (o.receipt_number || o.id).toLowerCase();
      const normCode = code.replace(/[^a-z0-9]/g, "");
      return code.includes(rawQ) || normCode.includes(normalizedQ);
    });
  }, [shopOrders, receiptQuery]);

  // Owner analytics & activity feed
  const analytics = useMemo(() => getShopAnalytics(shopOrders), [shopOrders]);

  const ownerActivityFeed = useMemo(() => {
    const entries: Array<{
      id: string;
      receipt: string;
      actor: string;
      role: User["role"];
      fromStatus: Order["status"] | null;
      toStatus: Order["status"];
      note?: string;
      timestamp: string;
    }> = [];
    for (const o of shopOrders) {
      for (const act of o.activity_log || []) {
        entries.push({
          id: `${o.id}-${act.id}`,
          receipt: o.receipt_number || o.id,
          actor: act.actor_name,
          role: act.actor_role,
          fromStatus: act.from_status,
          toStatus: act.to_status,
          note: act.note,
          timestamp: act.timestamp,
        });
      }
    }
    return entries.sort(
      (a, b) =>
        new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );
  }, [shopOrders]);

  const getOrderDisplayText = (order: Order) => {
    const primary = language === "ta" ? order.text_ta : order.text_en;
    return primary || order.text_en || order.text_ta;
  };

  // Customer Progress Bar Calculation (Never exposes Finish before DONE!)
  const getCustomerProgress = (
    status: Order["status"]
  ): { percent: number; label: string; isFinished: boolean } => {
    if (status === "DONE" || status === "PAYMENT_APPROVED") {
      return {
        percent: 100,
        label: copy.customerStatuses.DONE,
        isFinished: true,
      };
    }
    if (
      status === "ONGOING" ||
      status === "FINISHED_BY_STAFF" ||
      status === "OWNER_UPDATED"
    ) {
      return {
        percent: 70,
        label: copy.customerStatuses.ONGOING,
        isFinished: false,
      };
    }
    if (status === "STARTED") {
      return {
        percent: 38,
        label: copy.customerStatuses.STARTED,
        isFinished: false,
      };
    }
    return {
      percent: 12,
      label: copy.customerStatuses.PLACED,
      isFinished: false,
    };
  };

  const renderConfirmCard = () => {
    if (!pendingConfirm) return null;
    const { capture, rawTranscript } = pendingConfirm;
    const isLowConfidence = capture.confidence < 0.7;
    const chipHighlightClass = isLowConfidence
      ? "border-[#B9923B] bg-[#B9923B]/15 text-[#102359]"
      : "border-[#102359]/25 bg-[#F3EFE2] text-[#102359]";

    const itemsValue = capture.items
      .map((i) => i.name)
      .filter(Boolean)
      .join(", ");
    const firstItem = capture.items[0];
    const qtyValue =
      firstItem && firstItem.qty !== null
        ? [firstItem.qty, firstItem.unit].filter(Boolean).join(" ")
        : "";
    const placeValue =
      capture.location ||
      (capture.fulfilment === "pickup" ? copy.desk.pickupValue : "");

    const chips: Array<{
      key: EditableChipKey;
      label: string;
      value: string;
    }> = [
      capture.addressed_person
        ? {
            key: "person",
            label: copy.desk.chips.person,
            value: capture.addressed_person,
          }
        : null,
      itemsValue
        ? {
            key: "item",
            label: copy.desk.chips.item,
            value: itemsValue,
          }
        : null,
      qtyValue
        ? {
            key: "qty",
            label: copy.desk.chips.qty,
            value: qtyValue,
          }
        : null,
      placeValue
        ? {
            key: "place",
            label: copy.desk.chips.place,
            value: placeValue,
          }
        : null,
      capture.time
        ? {
            key: "time",
            label: copy.desk.chips.time,
            value: capture.time,
          }
        : null,
    ].filter(
      (c): c is { key: EditableChipKey; label: string; value: string } =>
        Boolean(c && c.value.trim())
    );

    const primaryMissing = capture.missing[0];
    const missingQuestionText = primaryMissing
      ? getFollowUpQuestionForMissing(capture.missing, language)
      : null;

    return (
      <div className="p-4 sm:p-5 bg-[#FAF7EE] border-2 border-[#102359] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-lg font-bold uppercase text-[#102359]">
            {copy.desk.confirmCardTitle}
          </h3>
        </div>

        {/* Editable Keyword Chips (non-null only) */}
        <div className="flex flex-wrap gap-2">
          {chips.map((chip) => (
            <button
              key={chip.key}
              type="button"
              onClick={() => openChipEditor(chip.key)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs border transition-colors hover:border-[#102359] ${chipHighlightClass}`}
            >
              <span className="font-mono-tech uppercase text-[10px] text-[#4C5D8A]">
                {chip.label}:
              </span>
              <span className="font-semibold">{chip.value}</span>
              <Pencil className="w-3 h-3 text-[#4C5D8A]" />
            </button>
          ))}

          {missingQuestionText && primaryMissing && (
            <button
              type="button"
              onClick={() => {
                setAnsweringMissing(primaryMissing);
                setMissingAnswerDraft("");
                setEditingChip(null);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-[#B9923B] bg-[#102359] text-[#F3EFE2] hover:bg-[#1E3882] transition-colors"
            >
              <Volume2 className="w-3.5 h-3.5 text-[#C49A45]" />
              <span>{missingQuestionText}</span>
            </button>
          )}
        </div>

        {editingChip && (
          <div className="p-3 bg-[#F3EFE2] border border-[#102359]/25 space-y-2">
            <span className="block font-mono-tech text-[11px] uppercase text-[#4C5D8A]">
              {copy.desk.chips[editingChip]}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={chipDraft}
                onChange={(e) => setChipDraft(e.target.value)}
                placeholder={copy.desk.chipEditPlaceholder}
                className="flex-1 min-w-[160px] px-3 py-1.5 text-xs bg-[#FAF7EE] border border-[#102359]/25 text-[#102359] focus:outline-none focus:border-[#102359]"
              />
              <button
                type="button"
                onClick={() =>
                  void startVoiceCapture(
                    (txt) => setChipDraft(txt),
                    (active) => setIsListeningChip(active),
                    undefined,
                    isListeningChip
                  )
                }
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold border ${
                  isListeningChip
                    ? "bg-[#9A3412] text-[#F3EFE2] border-[#9A3412]"
                    : "bg-[#FAF7EE] text-[#102359] border-[#102359]/25"
                }`}
              >
                <Mic className="w-3.5 h-3.5" />
                <span>{copy.desk.chipSpeakBtn}</span>
              </button>
              <button
                type="button"
                onClick={handleApplyChipEdit}
                className="px-3 py-1.5 text-xs font-semibold bg-[#102359] text-[#F3EFE2]"
              >
                {copy.desk.chipSaveBtn}
              </button>
              <button
                type="button"
                onClick={() => setEditingChip(null)}
                className="px-2.5 py-1.5 text-xs font-semibold text-[#4C5D8A]"
              >
                {copy.desk.chipCancelBtn}
              </button>
            </div>
          </div>
        )}

        {answeringMissing && missingQuestionText && (
          <form
            onSubmit={handleSubmitMissingAnswer}
            className="p-3 bg-[#F3EFE2] border border-[#B9923B] space-y-2"
          >
            <p className="text-xs font-semibold text-[#102359]">
              {missingQuestionText}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={missingAnswerDraft}
                onChange={(e) => setMissingAnswerDraft(e.target.value)}
                placeholder={copy.desk.followUpPlaceholder}
                className="flex-1 min-w-[160px] px-3 py-1.5 text-xs bg-[#FAF7EE] border border-[#102359]/25 text-[#102359] focus:outline-none focus:border-[#102359]"
              />
              <button
                type="button"
                onClick={() =>
                  void startVoiceCapture(
                    (txt) => setMissingAnswerDraft(txt),
                    (active) => setIsListeningMissing(active),
                    undefined,
                    isListeningMissing
                  )
                }
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold border ${
                  isListeningMissing
                    ? "bg-[#9A3412] text-[#F3EFE2] border-[#9A3412]"
                    : "bg-[#FAF7EE] text-[#102359] border-[#102359]/25"
                }`}
              >
                <Mic className="w-3.5 h-3.5" />
                <span>{copy.desk.chipSpeakBtn}</span>
              </button>
              <button
                type="submit"
                disabled={isParsing || !missingAnswerDraft.trim()}
                className="px-3 py-1.5 text-xs font-semibold bg-[#102359] text-[#F3EFE2] disabled:opacity-45"
              >
                {copy.desk.sendFollowUpBtn}
              </button>
            </div>
          </form>
        )}

        {/* Insert + Correct by Voice */}
        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={handleConfirmAndInsert}
            className="px-5 py-2 text-xs sm:text-sm font-semibold bg-[#102359] text-[#F3EFE2] hover:bg-[#1E3882] transition-colors"
          >
            {copy.desk.insertOrderBtn}
          </button>
          <button
            type="button"
            onClick={handleCorrectByVoice}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border border-[#102359]/30 text-[#102359] hover:bg-[#EAE4D3] transition-colors"
          >
            <Mic className="w-3.5 h-3.5" />
            <span>{copy.desk.correctByVoiceBtn}</span>
          </button>
        </div>

        <p className="pt-2 border-t border-[#102359]/15 font-mono-tech text-[11px] text-[#4C5D8A]">
          {copy.desk.rawTranscriptLabel}: {rawTranscript}
        </p>
      </div>
    );
  };

  const renderVoiceIntakeCard = () => {
    const quickSamples = [
      { text: copy.desk.sampleComplete, lang: speakLanguage },
      { text: copy.desk.sampleTamil, lang: speakLanguage },
      { text: copy.desk.sampleIncomplete, lang: speakLanguage },
    ];

    return (
      <div className="bg-[#FAF7EE] border border-[#102359]/22 p-5 sm:p-6 space-y-5">
        <div className="flex items-center justify-between gap-3 pb-4 border-b border-[#102359]/15">
          <span className="font-mono-tech text-xs uppercase text-[#4C5D8A]">
            {copy.desk.speakInLabel}
          </span>
          <div className="flex items-center gap-1 bg-[#F3EFE2] p-1 border border-[#102359]/20">
            {(["ta", "en"] as Language[]).map((sl) => (
              <button
                key={sl}
                type="button"
                onClick={() => setSpeakLanguage(sl)}
                className={`px-3 py-1 text-xs font-semibold transition-colors ${
                  speakLanguage === sl
                    ? "bg-[#102359] text-[#F3EFE2]"
                    : "text-[#102359] hover:bg-[#EAE4D3]"
                }`}
              >
                {sl === "ta"
                  ? "தமிழ்"
                  : language === "ta"
                  ? "ஆங்கிலம்"
                  : "English"}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col items-center py-2">
          <button
            type="button"
            disabled={isTranscribing}
            onClick={toggleMainListening}
            className={`w-24 h-24 rounded-full border-2 flex flex-col items-center justify-center gap-1 transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-[#B9923B] disabled:opacity-75 ${
              isTranscribing
                ? "bg-[#1E3882] border-[#C49A45] text-[#F3EFE2]"
                : isListening
                ? "bg-[#9A3412] border-[#C49A45] text-[#F3EFE2] animate-pulse"
                : "bg-[#102359] border-[#C49A45] text-[#F3EFE2] hover:bg-[#1E3882]"
            }`}
            aria-label={
              isListening ? copy.desk.stopListening : copy.desk.tapToSpeak
            }
          >
            {isTranscribing ? (
              <Loader2 className="w-7 h-7 animate-spin" />
            ) : isListening ? (
              <>
                <MicOff className="w-6 h-6" />
                <span className="font-mono-tech text-[11px] font-semibold tabular-nums">
                  {String(recordingSeconds).padStart(2, "0")}/
                  {MAX_RECORDING_SECONDS}s
                </span>
              </>
            ) : (
              <Mic className="w-7 h-7" />
            )}
          </button>
          <span className="mt-2.5 text-sm font-semibold text-[#102359]">
            {isTranscribing
              ? copy.desk.transcribingStatus
              : isListening
              ? copy.desk.listeningNow
              : copy.desk.tapToSpeak}
          </span>

          {voiceBackupUsed && !isListening && !isTranscribing && (
            <span className="mt-1 font-mono-tech text-[11px] text-[#4C5D8A]">
              {copy.desk.backupVoiceStatus}
            </span>
          )}
        </div>

        {allVoiceFailed && (
          <p className="p-3 bg-[#F3EFE2] border border-[#102359]/25 text-xs text-[#102359]">
            {copy.desk.allVoiceFailedMsg}
          </p>
        )}

        {extractNotice && (
          <p
            role="status"
            className="p-3 bg-[#F3EFE2] border border-[#B9923B] text-xs font-medium text-[#102359]"
          >
            {extractNotice}
          </p>
        )}

        {renderConfirmCard()}

        <form onSubmit={handleSubmitTranscript} className="space-y-3">
          <label className="block">
            <span className="block font-mono-tech text-[11px] uppercase text-[#4C5D8A] mb-1.5">
              {copy.desk.typingFallbackLabel}
            </span>
            <textarea
              rows={2}
              value={transcript}
              onChange={(e) => {
                setTranscript(e.target.value);
                if (extractNotice) setExtractNotice(null);
              }}
              placeholder={copy.desk.typingPlaceholder}
              className="w-full p-3 text-sm bg-[#F3EFE2] border border-[#102359]/25 text-[#102359] focus:outline-none focus:border-[#102359]"
            />
          </label>

          <button
            type="submit"
            disabled={isParsing || isTranscribing || !transcript.trim()}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold bg-[#102359] text-[#F3EFE2] disabled:opacity-45 hover:bg-[#1E3882] transition-colors"
          >
            <Send className="w-4 h-4" />
            <span>
              {isParsing ? copy.desk.parsingStatus : copy.desk.sendOrderBtn}
            </span>
          </button>
        </form>

        <div className="pt-3 stitch-divider space-y-2">
          <p className="font-mono-tech text-[11px] uppercase text-[#4C5D8A]">
            {copy.desk.sampleUtterancesLabel}
          </p>
          <div className="flex flex-col gap-1.5">
            {quickSamples.map((sample, i) => (
              <button
                key={i}
                type="button"
                onClick={() => {
                  setSpeakLanguage(sample.lang);
                  setTranscript(sample.text);
                }}
                className="text-left px-3 py-1.5 text-xs bg-[#F3EFE2] border border-[#102359]/20 text-[#102359] hover:border-[#102359] truncate"
              >
                {sample.text}
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  };

  const openOwnerEdit = (order: Order) => {
    setEditingOrderId(order.id);
    setEditDraft({
      receiptNumber: order.receipt_number || order.id,
      itemSummary: order.item_summary || "",
      minutes: order.minutes !== null ? String(order.minutes) : "",
      amount: order.amount !== null ? String(order.amount) : "",
      ownerNotes: order.owner_notes || "",
    });
  };

  const renderOwnerOrderCard = (order: Order) => {
    const isEditing = editingOrderId === order.id;
    const nextStep = getNextOrderStatus(order.status);
    const payDraft = payRequestDrafts[order.id] ?? {
      itemSummary: order.item_summary || "",
      minutes: order.minutes !== null ? String(order.minutes) : "",
      amount: order.amount !== null ? String(order.amount) : "200",
      ownerNotes: order.owner_notes || "",
    };

    return (
      <article
        key={order.id}
        className="bg-[#FAF7EE] border border-[#102359]/22 p-5 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-mono-tech text-[#4C5D8A]">
            <span className="font-bold text-[#102359]">
              {order.receipt_number || order.id}
            </span>
            <span aria-hidden="true">·</span>
            <span>{order.customer_name}</span>
            <span aria-hidden="true">·</span>
            <span className="font-semibold text-[#102359]">
              {copy.statuses[order.status]}
            </span>
            {order.minutes !== null && (
              <>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  {order.minutes} {copy.desk.minSuffix}
                </span>
              </>
            )}
            {order.amount !== null && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-[#102359] tabular-nums">
                  ₹{order.amount}
                </span>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() =>
              isEditing ? setEditingOrderId(null) : openOwnerEdit(order)
            }
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold border border-[#102359]/25 text-[#102359] hover:bg-[#EAE4D3]"
          >
            <Pencil className="w-3 h-3" />
            <span>
              {isEditing ? copy.desk.ownerCancelBtn : copy.desk.ownerEditBtn}
            </span>
          </button>
        </div>

        <p className="text-base font-semibold text-[#102359]">
          {getOrderDisplayText(order)}
        </p>

        {order.owner_notes && (
          <p className="text-xs text-[#4C5D8A]">
            {copy.desk.ownerNotesLabel}: {order.owner_notes}
          </p>
        )}

        {/* Staff Finished -> Owner Update & Request Payment Approval */}
        {order.status === "FINISHED_BY_STAFF" && !isEditing && (
          <div className="p-4 bg-[#F3EFE2] border border-[#B9923B] space-y-3">
            <p className="font-mono-tech text-xs font-semibold text-[#8A6D27]">
              {copy.desk.ownerStaffFinishedBadge}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <label className="block sm:col-span-2">
                <span className="block font-mono-tech text-[10px] uppercase text-[#4C5D8A] mb-1">
                  {copy.desk.ownerItemsEditLabel}
                </span>
                <input
                  type="text"
                  value={payDraft.itemSummary}
                  onChange={(e) =>
                    setPayRequestDrafts((prev) => ({
                      ...prev,
                      [order.id]: { ...payDraft, itemSummary: e.target.value },
                    }))
                  }
                  className="w-full px-2.5 py-1.5 text-xs bg-[#FAF7EE] border border-[#102359]/25 text-[#102359]"
                />
              </label>
              <label className="block">
                <span className="block font-mono-tech text-[10px] uppercase text-[#4C5D8A] mb-1">
                  {copy.desk.ownerAmountEditLabel}
                </span>
                <input
                  type="number"
                  min={1}
                  value={payDraft.amount}
                  onChange={(e) =>
                    setPayRequestDrafts((prev) => ({
                      ...prev,
                      [order.id]: { ...payDraft, amount: e.target.value },
                    }))
                  }
                  className="w-full px-2.5 py-1.5 text-xs font-mono-tech tabular-nums bg-[#FAF7EE] border border-[#102359]/25 text-[#102359]"
                />
              </label>
            </div>
            <label className="block">
              <span className="block font-mono-tech text-[10px] uppercase text-[#4C5D8A] mb-1">
                {copy.desk.ownerNotesEditLabel}
              </span>
              <input
                type="text"
                value={payDraft.ownerNotes}
                onChange={(e) =>
                  setPayRequestDrafts((prev) => ({
                    ...prev,
                    [order.id]: { ...payDraft, ownerNotes: e.target.value },
                  }))
                }
                className="w-full px-2.5 py-1.5 text-xs bg-[#FAF7EE] border border-[#102359]/25 text-[#102359]"
              />
            </label>
            <button
              type="button"
              onClick={() =>
                onOwnerRequestPayment(order.id, {
                  itemSummary: payDraft.itemSummary,
                  minutes: payDraft.minutes ? Number(payDraft.minutes) : order.minutes,
                  amount: Math.max(1, Number(payDraft.amount) || 0),
                  ownerNotes: payDraft.ownerNotes,
                })
              }
              className="px-4 py-2 text-xs font-semibold bg-[#102359] text-[#F3EFE2] hover:bg-[#1E3882]"
            >
              {copy.desk.ownerRequestPaymentBtn}
            </button>
          </div>
        )}

        {order.status === "OWNER_UPDATED" && !isEditing && (
          <p className="font-mono-tech text-xs text-[#8A6D27]">
            {copy.desk.ownerWaitingPaymentBadge}
          </p>
        )}

        {/* Full Owner Edit Drawer */}
        {isEditing && (
          <div className="p-4 bg-[#F3EFE2] border border-[#102359]/25 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block">
                <span className="block font-mono-tech text-[10px] uppercase text-[#4C5D8A] mb-1">
                  {copy.desk.ownerReceiptEditLabel}
                </span>
                <input
                  type="text"
                  value={editDraft.receiptNumber}
                  onChange={(e) =>
                    setEditDraft((d) => ({ ...d, receiptNumber: e.target.value }))
                  }
                  className="w-full px-2.5 py-1.5 text-xs font-mono-tech bg-[#FAF7EE] border border-[#102359]/25 text-[#102359]"
                />
              </label>
              <label className="block">
                <span className="block font-mono-tech text-[10px] uppercase text-[#4C5D8A] mb-1">
                  {copy.desk.ownerTimeLimitLabel}
                </span>
                <input
                  type="number"
                  min={5}
                  value={editDraft.minutes}
                  onChange={(e) =>
                    setEditDraft((d) => ({ ...d, minutes: e.target.value }))
                  }
                  className="w-full px-2.5 py-1.5 text-xs font-mono-tech tabular-nums bg-[#FAF7EE] border border-[#102359]/25 text-[#102359]"
                />
              </label>
              <label className="block">
                <span className="block font-mono-tech text-[10px] uppercase text-[#4C5D8A] mb-1">
                  {copy.desk.ownerItemsEditLabel}
                </span>
                <input
                  type="text"
                  value={editDraft.itemSummary}
                  onChange={(e) =>
                    setEditDraft((d) => ({ ...d, itemSummary: e.target.value }))
                  }
                  className="w-full px-2.5 py-1.5 text-xs bg-[#FAF7EE] border border-[#102359]/25 text-[#102359]"
                />
              </label>
              <label className="block">
                <span className="block font-mono-tech text-[10px] uppercase text-[#4C5D8A] mb-1">
                  {copy.desk.ownerAmountEditLabel}
                </span>
                <input
                  type="number"
                  min={0}
                  value={editDraft.amount}
                  onChange={(e) =>
                    setEditDraft((d) => ({ ...d, amount: e.target.value }))
                  }
                  className="w-full px-2.5 py-1.5 text-xs font-mono-tech tabular-nums bg-[#FAF7EE] border border-[#102359]/25 text-[#102359]"
                />
              </label>
            </div>
            <label className="block">
              <span className="block font-mono-tech text-[10px] uppercase text-[#4C5D8A] mb-1">
                {copy.desk.ownerNotesEditLabel}
              </span>
              <input
                type="text"
                value={editDraft.ownerNotes}
                onChange={(e) =>
                  setEditDraft((d) => ({ ...d, ownerNotes: e.target.value }))
                }
                className="w-full px-2.5 py-1.5 text-xs bg-[#FAF7EE] border border-[#102359]/25 text-[#102359]"
              />
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onOwnerEditOrder(order.id, {
                    receiptNumber: editDraft.receiptNumber,
                    itemSummary: editDraft.itemSummary,
                    minutes: editDraft.minutes
                      ? Number(editDraft.minutes)
                      : null,
                    amount: editDraft.amount ? Number(editDraft.amount) : null,
                    ownerNotes: editDraft.ownerNotes,
                  });
                  setEditingOrderId(null);
                }}
                className="px-3.5 py-1.5 text-xs font-semibold bg-[#102359] text-[#F3EFE2]"
              >
                {copy.desk.ownerSaveBtn}
              </button>
              <button
                type="button"
                onClick={() => setEditingOrderId(null)}
                className="px-3 py-1.5 text-xs font-semibold border border-[#102359]/25 text-[#102359]"
              >
                {copy.desk.ownerCancelBtn}
              </button>
            </div>
          </div>
        )}

        {/* Strict No-Skip Next Step Action for Owner */}
        {nextStep &&
          order.status !== "FINISHED_BY_STAFF" &&
          order.status !== "DONE" && (
            <div className="pt-2 stitch-divider flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onOwnerStepStatus(order.id)}
                className="px-3.5 py-1.5 text-xs font-semibold border border-[#102359]/30 text-[#102359] hover:bg-[#102359] hover:text-[#F3EFE2] transition-colors"
              >
                {copy.desk.ownerAdvanceStatusBtn}: {copy.statuses[nextStep]}
              </button>
            </div>
          )}
      </article>
    );
  };

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
      {/* Compact Hero Header */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch pb-8 border-b border-[#102359]/18">
        <div className="lg:col-span-6 flex flex-col justify-between gap-4">
          <div>
            <p className="font-mono-tech text-xs tracking-widest uppercase text-[#4C5D8A]">
              {copy.desk.kicker}
            </p>
            <h1 className="mt-2 font-display text-5xl sm:text-6xl font-extrabold uppercase tracking-tight leading-[0.95] text-[#102359] [text-wrap:balance]">
              {copy.desk.heroHeadline}
            </h1>
            <p className="mt-3 text-base leading-relaxed text-[#1E3882] max-w-prose">
              {copy.desk.heroDeck}
            </p>
          </div>

          <div className="pt-2 font-mono-tech text-xs text-[#4C5D8A] flex flex-wrap items-center gap-2">
            <span className="font-semibold text-[#102359]">{shop.name}</span>
            <span aria-hidden="true">·</span>
            <span>
              {copy.shopTypes[shop.type]}
              {shop.keyword ? ` (${shop.keyword})` : ""}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {activeUser.name} ({copy.roles[activeDeskRole]})
            </span>
          </div>
        </div>

        <div className="lg:col-span-6">
          <BlueprintPlate
            tab="desk"
            slotId="SLOT-DESK-01"
            sizeHint="960×640px"
            caption="Telephone voice pickup waveform & brass-tipped tailor measuring tape"
            figLabel="FIG. 03"
          />
        </div>
      </div>

      {/* Role Switch Mode Toolbar inside Desk (live synced across Customer / Owner / Staff) */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 bg-[#FAF7EE] border border-[#102359]/22 px-4 py-3">
        <span className="font-mono-tech text-xs uppercase tracking-wider text-[#4C5D8A]">
          {copy.desk.switchRoleLabel}
        </span>
        <div className="flex flex-wrap items-center gap-1 bg-[#F3EFE2] p-1 border border-[#102359]/20">
          {(["customer", "owner", "staff"] as Role[]).map((r) => {
            const selected = activeDeskRole === r;
            return (
              <button
                key={r}
                type="button"
                onClick={() => {
                  stopAnyActiveCapture();
                  onSwitchDeskRole(r);
                }}
                className={`px-4 py-1.5 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
                  selected
                    ? "bg-[#102359] text-[#F3EFE2]"
                    : "text-[#102359] hover:bg-[#EAE4D3]"
                }`}
              >
                {copy.roles[r]}
              </button>
            );
          })}
        </div>
      </div>

      {/* Tappable Voice Notification Banners */}
      <div className="mt-6 space-y-2.5">
        {roleNotifications.slice(0, 3).map((notif) => {
          const msg = formatVoiceNotificationMessage(notif, language);
          return (
            <button
              key={notif.id}
              type="button"
              onClick={() => handleTapNotification(notif)}
              className={`w-full text-left px-4 py-3.5 border transition-colors flex items-center justify-between gap-4 ${
                notif.heard
                  ? "bg-[#FAF7EE] border-[#102359]/20 text-[#4C5D8A]"
                  : "bg-[#102359] border-[#102359] text-[#F3EFE2] hover:bg-[#1E3882]"
              }`}
            >
              <div className="flex items-start sm:items-center gap-3 min-w-0">
                <Volume2
                  className={`w-5 h-5 shrink-0 mt-0.5 sm:mt-0 ${
                    notif.heard ? "text-[#4C5D8A]" : "text-[#C49A45]"
                  }`}
                />
                <div className="min-w-0">
                  <p className="text-sm sm:text-base font-semibold leading-snug">
                    {msg}
                  </p>
                  <p
                    className={`font-mono-tech text-[11px] mt-0.5 ${
                      notif.heard ? "text-[#4C5D8A]" : "text-[#F3EFE2]/75"
                    }`}
                  >
                    {notif.receipt_number || notif.order_id} ·{" "}
                    {copy.desk.tapToHear}
                  </p>
                </div>
              </div>
              <span className="font-mono-tech text-xs shrink-0 uppercase tracking-wider">
                {notif.heard ? "✓" : "▶"}
              </span>
            </button>
          );
        })}

        {(voiceWarning || (preferences.autoAnnounceInDesk && lastSpokenText)) &&
          lastSpokenText && (
            <div
              role="status"
              className="p-3.5 border border-[#B9923B] bg-[#FAF7EE] text-xs sm:text-sm text-[#102359] flex items-start gap-2.5"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 text-[#8A6D27] mt-0.5" />
              <div>
                {voiceWarning && (
                  <p className="font-semibold">
                    {copy.desk.voiceWarningMissingTa}
                  </p>
                )}
                <p className="font-mono-tech text-xs text-[#4C5D8A]">
                  {lastSpokenText}
                </p>
              </div>
            </div>
          )}
      </div>

      {/* ============================================================
          1. CUSTOMER VIEW
          Own orders, receipt no, Started/Ongoing progress bar, Approve payment, Finished
         ============================================================ */}
      {activeDeskRole === "customer" && (
        <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5">{renderVoiceIntakeCard()}</div>

          <div className="lg:col-span-7 space-y-4">
            <h2 className="font-display text-2xl font-bold uppercase text-[#102359]">
              {copy.desk.yourOrdersHeading}
            </h2>

            {customerOrders.length === 0 ? (
              <p className="p-6 bg-[#FAF7EE] border border-[#102359]/20 text-sm text-[#4C5D8A]">
                {copy.desk.emptyOrders}
              </p>
            ) : (
              <div className="space-y-4">
                {customerOrders.map((order) => {
                  const prog = getCustomerProgress(order.status);
                  return (
                    <article
                      key={order.id}
                      className="bg-[#FAF7EE] border border-[#102359]/22 p-5 space-y-3.5"
                    >
                      {/* Receipt No + Customer-visible Status */}
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-mono-tech text-[#4C5D8A]">
                          <span className="font-bold text-sm text-[#102359]">
                            {copy.desk.receiptLabel}:{" "}
                            {order.receipt_number || order.id}
                          </span>
                          {order.minutes !== null && !prog.isFinished && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="tabular-nums">
                                {copy.desk.estTimeLabel}: {order.minutes}{" "}
                                {copy.desk.minSuffix}
                              </span>
                            </>
                          )}
                          {order.due_label && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>
                                {copy.desk.dueLabel}: {order.due_label}
                              </span>
                            </>
                          )}
                        </div>

                        <span className="font-mono-tech text-xs font-bold uppercase text-[#102359]">
                          {prog.label}
                        </span>
                      </div>

                      <p className="text-base font-semibold text-[#102359]">
                        {getOrderDisplayText(order)}
                      </p>

                      {/* Progress Bar: Started -> Ongoing -> Finished (only at DONE) */}
                      <div className="space-y-1.5 pt-1">
                        <div className="h-2.5 w-full bg-[#EAE4D3] border border-[#102359]/18 overflow-hidden">
                          <div
                            className={`h-full transition-all duration-300 ${
                              prog.isFinished ? "bg-[#14532D]" : "bg-[#102359]"
                            }`}
                            style={{ width: `${prog.percent}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between font-mono-tech text-[11px] text-[#4C5D8A]">
                          <span>{copy.customerStatuses.STARTED}</span>
                          <span>{copy.customerStatuses.ONGOING}</span>
                          <span
                            className={
                              prog.isFinished
                                ? "font-bold text-[#14532D]"
                                : ""
                            }
                          >
                            {copy.customerStatuses.DONE}
                          </span>
                        </div>
                      </div>

                      {/* Payment Approval Panel (only when Owner has updated final details & amount) */}
                      {order.status === "OWNER_UPDATED" && (
                        <div className="p-4 bg-[#F3EFE2] border border-[#B9923B] space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-[#102359]">
                              {copy.desk.paymentPendingHint}
                            </span>
                            <span className="font-display text-2xl font-extrabold text-[#102359] tabular-nums">
                              {copy.desk.amountLabel}: ₹{order.amount ?? 0}
                            </span>
                          </div>
                          {order.owner_notes && (
                            <p className="text-xs text-[#4C5D8A]">
                              {copy.desk.ownerNotesLabel}: {order.owner_notes}
                            </p>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              onCustomerApprovePayment(order.id);
                              const msg =
                                language === "ta"
                                  ? `கட்டணம் அங்கீகரிக்கப்பட்டது. உங்கள் ஆர்டர் ${
                                      order.receipt_number || order.id
                                    } முடிந்தது.`
                                  : `Payment approved. Your order ${
                                      order.receipt_number || order.id
                                    } is finished.`;
                              speakVoiceNote(
                                msg,
                                language,
                                preferences.speechRate
                              );
                            }}
                            className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold bg-[#102359] text-[#F3EFE2] hover:bg-[#1E3882] transition-colors"
                          >
                            <CheckCircle2 className="w-4 h-4 text-[#C49A45]" />
                            <span>{copy.desk.approvePaymentBtn}</span>
                          </button>
                        </div>
                      )}

                      {order.status === "DONE" && order.amount !== null && (
                        <p className="font-mono-tech text-xs text-[#14532D] tabular-nums">
                          {copy.desk.amountLabel}: ₹{order.amount} ·{" "}
                          {copy.customerStatuses.DONE}
                        </p>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ============================================================
          2. STAFF VIEW
          Open by receipt number (type, voice, or tap), items & Started -> Ongoing -> Finish ONLY
          No payment or weekly records
         ============================================================ */}
      {activeDeskRole === "staff" && (
        <div className="mt-8 space-y-6">
          {/* Receipt Number Lookup Bar */}
          <div className="bg-[#FAF7EE] border border-[#102359]/22 p-5 space-y-3">
            <h2 className="font-display text-2xl font-bold uppercase text-[#102359]">
              {copy.desk.staffLookupHeading}
            </h2>
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="w-4 h-4 text-[#4C5D8A] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={receiptQuery}
                  onChange={(e) => setReceiptQuery(e.target.value)}
                  placeholder={copy.desk.staffLookupPlaceholder}
                  className="w-full pl-9 pr-3 py-2.5 text-sm font-mono-tech bg-[#F3EFE2] border border-[#102359]/25 text-[#102359] focus:outline-none focus:border-[#102359]"
                />
              </div>
              <button
                type="button"
                onClick={() =>
                  void startVoiceCapture(
                    (txt) => setReceiptQuery(txt),
                    (active) => setIsListeningReceipt(active),
                    undefined,
                    isListeningReceipt
                  )
                }
                className={`inline-flex items-center gap-1.5 px-4 py-2.5 text-xs sm:text-sm font-semibold border transition-colors ${
                  isListeningReceipt
                    ? "bg-[#9A3412] text-[#F3EFE2] border-[#9A3412]"
                    : "bg-[#102359] text-[#F3EFE2] border-[#102359] hover:bg-[#1E3882]"
                }`}
              >
                <Mic className="w-4 h-4" />
                <span>{copy.desk.staffSpeakReceiptBtn}</span>
              </button>
              {receiptQuery && (
                <button
                  type="button"
                  onClick={() => setReceiptQuery("")}
                  className="px-3 py-2.5 text-xs font-semibold border border-[#102359]/25 text-[#102359]"
                >
                  {copy.desk.chipCancelBtn}
                </button>
              )}
            </div>
          </div>

          {/* Bench Orders List */}
          <div className="space-y-4">
            <h2 className="font-display text-2xl font-bold uppercase text-[#102359]">
              {copy.desk.staffQueueHeading}
            </h2>

            {staffFilteredOrders.length === 0 ? (
              <p className="p-6 bg-[#FAF7EE] border border-[#102359]/20 text-sm text-[#4C5D8A]">
                {receiptQuery.trim()
                  ? copy.desk.staffNoMatch
                  : copy.desk.staffEmptyQueue}
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {staffFilteredOrders.map((order) => (
                  <article
                    key={order.id}
                    className="bg-[#FAF7EE] border border-[#102359]/25 p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono-tech text-[#4C5D8A]">
                        <span className="font-bold text-sm text-[#102359]">
                          {order.receipt_number || order.id}
                        </span>
                        <span className="font-semibold text-[#102359]">
                          {copy.statuses[order.status]}
                        </span>
                      </div>
                      <p className="text-lg font-semibold text-[#102359]">
                        {getOrderDisplayText(order)}
                      </p>
                    </div>

                    {/* Strict Sequential Staff Status Controls: Started -> Ongoing -> Finish */}
                    <div className="pt-3 stitch-divider flex flex-wrap items-center gap-2">
                      {order.status === "PLACED" && (
                        <button
                          type="button"
                          onClick={() =>
                            onStaffTransitionOrder(order.id, "STARTED")
                          }
                          className="px-4 py-2 text-xs sm:text-sm font-semibold bg-[#102359] text-[#F3EFE2] hover:bg-[#1E3882]"
                        >
                          {copy.desk.staffActionStarted}
                        </button>
                      )}
                      {order.status === "STARTED" && (
                        <button
                          type="button"
                          onClick={() =>
                            onStaffTransitionOrder(order.id, "ONGOING")
                          }
                          className="px-4 py-2 text-xs sm:text-sm font-semibold bg-[#102359] text-[#F3EFE2] hover:bg-[#1E3882]"
                        >
                          {copy.desk.staffActionOngoing}
                        </button>
                      )}
                      {order.status === "ONGOING" && (
                        <button
                          type="button"
                          onClick={() =>
                            onStaffTransitionOrder(
                              order.id,
                              "FINISHED_BY_STAFF"
                            )
                          }
                          className="px-4 py-2 text-xs sm:text-sm font-semibold bg-[#14532D] text-[#F3EFE2] hover:bg-[#166534]"
                        >
                          {copy.desk.staffActionFinish}
                        </button>
                      )}
                      {(order.status === "FINISHED_BY_STAFF" ||
                        order.status === "OWNER_UPDATED" ||
                        order.status === "PAYMENT_APPROVED" ||
                        order.status === "DONE") && (
                        <span className="font-mono-tech text-xs text-[#4C5D8A]">
                          {copy.desk.staffDoneForYou}
                        </span>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ============================================================
          3. OWNER DASHBOARD (WHOLE CONTROL)
          Live View + Daily View + Weekly Record & Progress + Charts + Full Edit
         ============================================================ */}
      {activeDeskRole === "owner" && (
        <div className="mt-8 space-y-6">
          {/* Owner Dashboard Mode Switch */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-1 bg-[#FAF7EE] p-1 border border-[#102359]/22">
              {(["live", "daily", "weekly"] as const).map((tabKey) => (
                <button
                  key={tabKey}
                  type="button"
                  onClick={() => setOwnerTab(tabKey)}
                  className={`px-4 py-2 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
                    ownerTab === tabKey
                      ? "bg-[#102359] text-[#F3EFE2]"
                      : "text-[#102359] hover:bg-[#EAE4D3]"
                  }`}
                >
                  {copy.desk.ownerTabs[tabKey]}
                </button>
              ))}
            </div>
          </div>

          {/* OWNER LIVE VIEW */}
          {ownerTab === "live" && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-8 space-y-4">
                <h2 className="font-display text-2xl font-bold uppercase text-[#102359]">
                  {copy.desk.ownerLiveHeading}
                </h2>

                {shopOrders.length === 0 ? (
                  <p className="p-6 bg-[#FAF7EE] border border-[#102359]/20 text-sm text-[#4C5D8A]">
                    {copy.desk.ownerEmptyOrders}
                  </p>
                ) : (
                  <div className="space-y-4">
                    {[...shopOrders]
                      .sort((a, b) => {
                        if (
                          a.status === "FINISHED_BY_STAFF" &&
                          b.status !== "FINISHED_BY_STAFF"
                        )
                          return -1;
                        if (
                          b.status === "FINISHED_BY_STAFF" &&
                          a.status !== "FINISHED_BY_STAFF"
                        )
                          return 1;
                        return (
                          new Date(b.created_at).getTime() -
                          new Date(a.created_at).getTime()
                        );
                      })
                      .map((order) => renderOwnerOrderCard(order))}
                  </div>
                )}
              </div>

              {/* Right column: Staff Activity Feed + Quick Voice Intake */}
              <div className="lg:col-span-4 space-y-6">
                <div className="bg-[#FAF7EE] border border-[#102359]/22 p-5 space-y-3">
                  <h3 className="font-display text-xl font-bold uppercase text-[#102359]">
                    {copy.desk.ownerActivityHeading}
                  </h3>
                  {ownerActivityFeed.length === 0 ? (
                    <p className="text-xs text-[#4C5D8A]">
                      {copy.desk.ownerEmptyActivity}
                    </p>
                  ) : (
                    <ul className="divide-y divide-[#102359]/12 max-h-96 overflow-y-auto">
                      {ownerActivityFeed.slice(0, 15).map((act) => (
                        <li key={act.id} className="py-2.5 text-xs space-y-0.5">
                          <div className="flex items-center justify-between gap-2 font-mono-tech">
                            <span className="font-semibold text-[#102359]">
                              {act.receipt}
                            </span>
                            <span className="text-[#4C5D8A] tabular-nums">
                              {new Date(act.timestamp).toLocaleTimeString([], {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </span>
                          </div>
                          <p className="text-[#1E3882]">
                            <span className="font-semibold">{act.actor}</span>{" "}
                            <span className="text-[#4C5D8A]">
                              ({copy.roles[act.role]})
                            </span>{" "}
                            ·{" "}
                            {act.fromStatus
                              ? `${copy.statuses[act.fromStatus]} -> `
                              : ""}
                            <span className="font-semibold text-[#102359]">
                              {copy.statuses[act.toStatus]}
                            </span>
                          </p>
                          {act.note && (
                            <p className="font-mono-tech text-[11px] text-[#8A6D27]">
                              {act.note}
                            </p>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {renderVoiceIntakeCard()}
              </div>
            </div>
          )}

          {/* OWNER DAILY VIEW */}
          {ownerTab === "daily" && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  {
                    label: copy.desk.ownerKpis.placed,
                    val: analytics.today.placed,
                  },
                  {
                    label: copy.desk.ownerKpis.finished,
                    val: analytics.today.finished,
                  },
                  {
                    label: copy.desk.ownerKpis.pending,
                    val: analytics.today.pending,
                  },
                  {
                    label: copy.desk.ownerKpis.revenue,
                    val: `₹${analytics.today.revenue}`,
                  },
                ].map((kpi) => (
                  <div
                    key={kpi.label}
                    className="bg-[#FAF7EE] border border-[#102359]/22 p-4"
                  >
                    <span className="block font-mono-tech text-xs text-[#4C5D8A]">
                      {kpi.label}
                    </span>
                    <span className="mt-1 block font-display text-4xl font-extrabold text-[#102359] tabular-nums">
                      {kpi.val}
                    </span>
                  </div>
                ))}
              </div>

              <div className="space-y-4">
                <h2 className="font-display text-2xl font-bold uppercase text-[#102359]">
                  {copy.desk.ownerDailyHeading}
                </h2>
                {analytics.todayOrders.length === 0 ? (
                  <p className="p-6 bg-[#FAF7EE] border border-[#102359]/20 text-sm text-[#4C5D8A]">
                    {copy.desk.ownerEmptyOrders}
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {analytics.todayOrders.map((order) =>
                      renderOwnerOrderCard(order)
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* OWNER WEEKLY RECORD & PROGRESS CHARTS */}
          {ownerTab === "weekly" && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  {
                    label: copy.desk.ownerKpis.placed,
                    val: analytics.weeklyTotals.placed,
                  },
                  {
                    label: copy.desk.ownerKpis.finished,
                    val: analytics.weeklyTotals.finished,
                  },
                  {
                    label: copy.desk.ownerKpis.pending,
                    val: analytics.weeklyTotals.pending,
                  },
                  {
                    label: copy.desk.ownerKpis.revenue,
                    val: `₹${analytics.weeklyTotals.revenue}`,
                  },
                ].map((kpi) => (
                  <div
                    key={kpi.label}
                    className="bg-[#FAF7EE] border border-[#102359]/22 p-4"
                  >
                    <span className="block font-mono-tech text-xs text-[#4C5D8A]">
                      {kpi.label}
                    </span>
                    <span className="mt-1 block font-display text-4xl font-extrabold text-[#102359] tabular-nums">
                      {kpi.val}
                    </span>
                  </div>
                ))}
              </div>

              {/* Simple SVG Bar Chart: Daily Placed vs Finished */}
              <div className="bg-[#FAF7EE] border border-[#102359]/22 p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="font-display text-2xl font-bold uppercase text-[#102359]">
                    {copy.desk.ownerWeeklyChartTitle}
                  </h2>
                  <div className="flex items-center gap-4 text-xs font-mono-tech">
                    <span className="inline-flex items-center gap-1.5 text-[#102359]">
                      <span className="w-3 h-3 bg-[#102359] inline-block" />
                      {copy.desk.ownerKpis.placed}
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-[#14532D]">
                      <span className="w-3 h-3 bg-[#C49A45] inline-block" />
                      {copy.desk.ownerKpis.finished}
                    </span>
                  </div>
                </div>

                {(() => {
                  const maxVal = Math.max(
                    1,
                    ...analytics.weeklyDays.map((d) => d.placed)
                  );
                  return (
                    <div className="grid grid-cols-7 gap-3 items-end pt-4 pb-2 border-b border-[#102359]/18 min-h-[210px]">
                      {analytics.weeklyDays.map((day) => {
                        const placedPct = Math.round(
                          (day.placed / maxVal) * 100
                        );
                        const finishedPct = Math.round(
                          (day.finished / maxVal) * 100
                        );
                        return (
                          <div
                            key={day.dateKey}
                            className="flex flex-col items-center gap-2 h-full justify-end"
                          >
                            <div className="w-full flex items-end justify-center gap-1.5 h-36">
                              <div
                                title={`${copy.desk.ownerKpis.placed}: ${day.placed}`}
                                className="w-4 sm:w-6 bg-[#102359] transition-all"
                                style={{
                                  height: `${Math.max(
                                    day.placed > 0 ? 12 : 2,
                                    placedPct
                                  )}%`,
                                }}
                              />
                              <div
                                title={`${copy.desk.ownerKpis.finished}: ${day.finished}`}
                                className="w-4 sm:w-6 bg-[#C49A45] transition-all"
                                style={{
                                  height: `${Math.max(
                                    day.finished > 0 ? 12 : 2,
                                    finishedPct
                                  )}%`,
                                }}
                              />
                            </div>
                            <div className="text-center">
                              <span className="block text-xs font-semibold text-[#102359]">
                                {language === "ta" ? day.labelTa : day.labelEn}
                              </span>
                              <span className="block font-mono-tech text-[11px] text-[#4C5D8A] tabular-nums">
                                {day.placed}/{day.finished}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}
              </div>

              {/* Weekly Day-by-Day Table */}
              <div className="overflow-x-auto bg-[#FAF7EE] border border-[#102359]/22">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#102359]/25 bg-[#EAE4D3]/60">
                      <th className="py-3 px-4 font-mono-tech text-xs uppercase text-[#102359]">
                        {copy.desk.ownerWeeklyTableDay}
                      </th>
                      <th className="py-3 px-4 font-mono-tech text-xs uppercase text-[#102359] text-right">
                        {copy.desk.ownerKpis.placed}
                      </th>
                      <th className="py-3 px-4 font-mono-tech text-xs uppercase text-[#102359] text-right">
                        {copy.desk.ownerKpis.finished}
                      </th>
                      <th className="py-3 px-4 font-mono-tech text-xs uppercase text-[#102359] text-right">
                        {copy.desk.ownerKpis.pending}
                      </th>
                      <th className="py-3 px-4 font-mono-tech text-xs uppercase text-[#102359] text-right">
                        {copy.desk.ownerKpis.revenue}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {analytics.weeklyDays.map((day) => (
                      <tr
                        key={day.dateKey}
                        className="border-b border-[#102359]/12 last:border-b-0"
                      >
                        <td className="py-3 px-4 text-sm font-semibold text-[#102359]">
                          {language === "ta" ? day.labelTa : day.labelEn}{" "}
                          <span className="font-mono-tech text-xs font-normal text-[#4C5D8A]">
                            ({day.dateKey})
                          </span>
                        </td>
                        <td className="py-3 px-4 font-mono-tech text-sm text-right tabular-nums text-[#102359]">
                          {day.placed}
                        </td>
                        <td className="py-3 px-4 font-mono-tech text-sm text-right tabular-nums text-[#14532D]">
                          {day.finished}
                        </td>
                        <td className="py-3 px-4 font-mono-tech text-sm text-right tabular-nums text-[#8A6D27]">
                          {day.pending}
                        </td>
                        <td className="py-3 px-4 font-mono-tech text-sm text-right tabular-nums text-[#102359]">
                          ₹{day.revenue}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
};

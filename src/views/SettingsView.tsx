import React, { useEffect, useState } from "react";
import { LogOut, Volume2 } from "lucide-react";
import { AI_GUARD_CONFIG } from "../../aiGuardConfig";
import { BlueprintPlate } from "../components/BlueprintIllustrations";
import type { CopySet } from "../i18n/translations";
import {
  findVoiceForLanguage,
  playVoiceNoteWithServer,
} from "../lib/speech";
import type { Language, Role, Shop, User, UserPreferences } from "../types";

interface SettingsViewProps {
  copy: CopySet;
  language: Language;
  activeUser: User;
  activeDeskRole: Role;
  shop: Shop;
  preferences: UserPreferences;
  onChangeLanguage: (lang: Language) => void;
  onUpdatePreferences: (patch: Partial<UserPreferences>) => void;
  onLogout: () => void;
}

interface RouteUsageItem {
  callsToday: number;
  globalCap: number;
  callsThisMinute: number;
  failuresToday: number;
  cacheHitsToday: number;
  circuitOpen: boolean;
}

interface AiUsageSnapshot {
  istDate: string;
  pauseAiCalls: boolean;
  transcribe: RouteUsageItem;
  extract: RouteUsageItem;
  speak: RouteUsageItem;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  copy,
  language,
  activeUser,
  activeDeskRole,
  shop,
  preferences,
  onChangeLanguage,
  onUpdatePreferences,
  onLogout,
}) => {
  const isOwner = activeUser.role === "owner" || activeDeskRole === "owner";
  const [aiUsage, setAiUsage] = useState<AiUsageSnapshot | null>(null);
  const [togglingPause, setTogglingPause] = useState(false);

  useEffect(() => {
    if (!isOwner) return;
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/ai/usage");
        if (!res.ok || !active) return;
        const data = (await res.json()) as AiUsageSnapshot;
        if (active) setAiUsage(data);
      } catch {
        // ignore transient errors
      }
    })();
    return () => {
      active = false;
    };
  }, [isOwner]);

  const handleTogglePauseAi = async () => {
    if (!aiUsage || togglingPause) return;
    const nextPaused = !aiUsage.pauseAiCalls;
    setTogglingPause(true);
    try {
      const res = await fetch("/api/ai/pause", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paused: nextPaused }),
      });
      if (res.ok) {
        setAiUsage((prev) =>
          prev ? { ...prev, pauseAiCalls: nextPaused } : prev
        );
      }
    } catch {
      // ignore
    } finally {
      setTogglingPause(false);
    }
  };
  const [voiceInfo, setVoiceInfo] = useState(() =>
    findVoiceForLanguage(language)
  );
  const [testWarning, setTestWarning] = useState(false);

  useEffect(() => {
    const refresh = () => setVoiceInfo(findVoiceForLanguage(language));
    refresh();
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.onvoiceschanged = refresh;
    }
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.onvoiceschanged = null;
      }
    };
  }, [language]);

  const handleTestSpeech = () => {
    const sample =
      language === "ta"
        ? "உங்கள் ஆர்டர் ஏற்கப்பட்டது. 30 நிமிடங்களில் தயாராகும்."
        : "Your order is accepted. It will be ready in 30 minutes.";
    void playVoiceNoteWithServer({
      text: sample,
      lang: language,
      rateMode: preferences.speechRate,
      speaker: preferences.sarvamSpeaker,
      userId: activeUser.id,
    }).then((res) => {
      setTestWarning(res.missingTamilVoice || res.unsupported);
    });
  };

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      {/* Hero */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch pb-10 border-b border-[#102359]/18">
        <div className="lg:col-span-6 flex flex-col justify-center gap-4">
          <p className="font-mono-tech text-xs tracking-widest uppercase text-[#4C5D8A]">
            {copy.settings.kicker}
          </p>
          <h1 className="font-display text-5xl sm:text-6xl font-extrabold uppercase tracking-tight leading-[0.95] text-[#102359] [text-wrap:balance]">
            {copy.settings.heroHeadline}
          </h1>
          <p className="text-base leading-relaxed text-[#1E3882] max-w-prose">
            {copy.settings.heroDeck}
          </p>
        </div>

        <div className="lg:col-span-6">
          <BlueprintPlate
            tab="settings"
            slotId="SLOT-SETTINGS-01"
            sizeHint="900×600px"
            caption="Brass sewing bobbin & EN-IN / TA-IN calibration dial"
            figLabel="FIG. 06"
          />
        </div>
      </div>

      {/* Controls Grid */}
      <div className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Session & Logout */}
        <div className="bg-[#FAF7EE] border border-[#102359]/22 p-6 space-y-4">
          <h2 className="font-display text-2xl font-bold uppercase text-[#102359]">
            {copy.settings.sessionHeading}
          </h2>
          <p className="text-sm leading-relaxed text-[#4C5D8A]">
            {copy.settings.sessionDesc}
          </p>

          <dl className="grid grid-cols-2 gap-y-2 gap-x-4 pt-2 pb-2 text-xs border-y border-[#102359]/15">
            <div>
              <dt className="font-mono-tech uppercase text-[#4C5D8A]">
                {copy.settings.profileLabels.name}
              </dt>
              <dd className="font-semibold text-[#102359] mt-0.5">
                {activeUser.name}
              </dd>
            </div>
            <div>
              <dt className="font-mono-tech uppercase text-[#4C5D8A]">
                {copy.settings.profileLabels.phone}
              </dt>
              <dd className="font-mono-tech text-[#102359] mt-0.5">
                {activeUser.phone}
              </dd>
            </div>
            <div>
              <dt className="font-mono-tech uppercase text-[#4C5D8A]">
                {copy.settings.profileLabels.role}
              </dt>
              <dd className="font-semibold text-[#102359] mt-0.5">
                {copy.roles[activeUser.role]}
              </dd>
            </div>
            <div>
              <dt className="font-mono-tech uppercase text-[#4C5D8A]">
                {copy.settings.profileLabels.shop}
              </dt>
              <dd className="font-semibold text-[#102359] mt-0.5">
                {shop.name} ({copy.shopTypes[shop.type]}
                {shop.keyword ? ` · ${shop.keyword}` : ""})
              </dd>
            </div>
          </dl>

          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#9A3412] text-[#F3EFE2] hover:bg-[#7C2D12] transition-colors"
          >
            <LogOut className="w-4 h-4" />
            <span>{copy.settings.logoutBtn}</span>
          </button>
        </div>

        {/* Display Language Selection */}
        <div className="bg-[#FAF7EE] border border-[#102359]/22 p-6 space-y-4">
          <h2 className="font-display text-2xl font-bold uppercase text-[#102359]">
            {copy.settings.languageHeading}
          </h2>
          <p className="text-sm leading-relaxed text-[#4C5D8A]">
            {copy.settings.languageDesc}
          </p>

          <div className="grid grid-cols-2 gap-2 pt-2">
            {(["en", "ta"] as Language[]).map((langOpt) => {
              const active = language === langOpt;
              return (
                <button
                  key={langOpt}
                  type="button"
                  onClick={() => onChangeLanguage(langOpt)}
                  className={`py-3 px-4 text-sm font-semibold border transition-colors ${
                    active
                      ? "bg-[#102359] text-[#F3EFE2] border-[#102359]"
                      : "bg-[#F3EFE2] text-[#102359] border-[#102359]/25 hover:border-[#102359]"
                  }`}
                >
                  {langOpt === "ta" ? "தமிழ்" : "English"}
                </button>
              );
            })}
          </div>
        </div>

        {/* Voice & Mic Preferences */}
        <div className="bg-[#FAF7EE] border border-[#102359]/22 p-6 space-y-4">
          <h2 className="font-display text-2xl font-bold uppercase text-[#102359]">
            {copy.settings.voicePrefsHeading}
          </h2>
          <p className="text-sm leading-relaxed text-[#4C5D8A]">
            {copy.settings.voicePrefsDesc}
          </p>

          <div>
            <span className="block font-mono-tech text-xs text-[#4C5D8A] mb-1.5">
              {copy.settings.defaultSpeakLabel}
            </span>
            <div className="grid grid-cols-2 gap-2">
              {(["ta", "en"] as Language[]).map((sl) => (
                <button
                  key={sl}
                  type="button"
                  onClick={() =>
                    onUpdatePreferences({ defaultSpeakLanguage: sl })
                  }
                  className={`py-2 px-3 text-xs font-semibold border transition-colors ${
                    preferences.defaultSpeakLanguage === sl
                      ? "bg-[#102359] text-[#F3EFE2] border-[#102359]"
                      : "bg-[#F3EFE2] text-[#102359] border-[#102359]/25"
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

          <div>
            <span className="block font-mono-tech text-xs text-[#4C5D8A] mb-1.5">
              {copy.settings.speechRateLabel}
            </span>
            <div className="grid grid-cols-2 gap-2">
              {(["normal", "slow"] as const).map((pace) => (
                <button
                  key={pace}
                  type="button"
                  onClick={() => onUpdatePreferences({ speechRate: pace })}
                  className={`py-2 px-3 text-xs font-semibold border transition-colors ${
                    preferences.speechRate === pace
                      ? "bg-[#102359] text-[#F3EFE2] border-[#102359]"
                      : "bg-[#F3EFE2] text-[#102359] border-[#102359]/25"
                  }`}
                >
                  {pace === "normal"
                    ? copy.settings.speechRateNormal
                    : copy.settings.speechRateSlow}
                </button>
              ))}
            </div>
          </div>

          <label className="flex items-center gap-2.5 pt-1 text-xs font-medium text-[#102359] cursor-pointer">
            <input
              type="checkbox"
              checked={preferences.autoAnnounceInDesk}
              onChange={(e) =>
                onUpdatePreferences({ autoAnnounceInDesk: e.target.checked })
              }
              className="w-4 h-4 accent-[#102359]"
            />
            <span>{copy.settings.autoAnnounceLabel}</span>
          </label>
        </div>

        {/* Voice Synthesis Diagnostic */}
        <div className="bg-[#FAF7EE] border border-[#102359]/22 p-6 space-y-4">
          <h2 className="font-display text-2xl font-bold uppercase text-[#102359]">
            {copy.settings.voiceDiagHeading}
          </h2>
          <p className="text-sm leading-relaxed text-[#4C5D8A]">
            {copy.settings.voiceDiagDesc}
          </p>

          <div className="font-mono-tech text-xs space-y-1 text-[#102359] pt-1">
            <p>
              {copy.settings.tamilVoicesDetected}:{" "}
              <span className="font-semibold tabular-nums">
                {voiceInfo.tamilVoices.length}
              </span>
            </p>
            <p>
              {copy.settings.englishVoicesDetected}:{" "}
              <span className="font-semibold tabular-nums">
                {voiceInfo.englishIndiaVoices.length}
              </span>
            </p>
          </div>

          <button
            type="button"
            onClick={handleTestSpeech}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold bg-[#102359] text-[#F3EFE2] hover:bg-[#1E3882] transition-colors"
          >
            <Volume2 className="w-4 h-4" />
            <span>{copy.settings.testVoiceBtn}</span>
          </button>

          {testWarning && (
            <p className="p-3 bg-[#F3EFE2] border border-[#B9923B] text-xs text-[#102359]">
              {copy.settings.noTamilVoiceFound}
            </p>
          )}
        </div>

        {/* Owner-Only Usage Panel: Per-Route Caps, Pause Toggle, Model & Speaker */}
        {isOwner && (
          <div className="md:col-span-2 bg-[#FAF7EE] border-2 border-[#102359] p-6 space-y-5">
            <div className="space-y-1">
              <h2 className="font-display text-2xl font-bold uppercase text-[#102359]">
                {copy.settings.devPanelHeading}
              </h2>
              <p className="text-sm leading-relaxed text-[#4C5D8A]">
                {copy.settings.devPanelDesc}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[
                {
                  key: "transcribe" as const,
                  title: copy.settings.transcribeQuotaLabel,
                  fallbackCap: AI_GUARD_CONFIG.transcribeGlobalPerDay,
                },
                {
                  key: "extract" as const,
                  title: copy.settings.extractQuotaLabel,
                  fallbackCap: AI_GUARD_CONFIG.extractGlobalPerDay,
                },
                {
                  key: "speak" as const,
                  title: copy.settings.speakQuotaLabel,
                  fallbackCap: AI_GUARD_CONFIG.speakGlobalPerDay,
                },
              ].map((item) => {
                const stats = aiUsage?.[item.key];
                return (
                  <div
                    key={item.key}
                    className="p-4 bg-[#F3EFE2] border border-[#102359]/20 space-y-2"
                  >
                    <span className="block font-mono-tech text-xs font-semibold uppercase text-[#102359]">
                      {item.title}
                    </span>
                    <div className="font-display text-2xl font-extrabold text-[#102359] tabular-nums">
                      {stats?.callsToday ?? 0} {copy.settings.ofLabel}{" "}
                      {stats?.globalCap ?? item.fallbackCap}
                    </div>
                    <div className="flex flex-wrap gap-x-3 gap-y-1 font-mono-tech text-[11px] text-[#4C5D8A] tabular-nums">
                      <span>
                        {copy.settings.failuresLabel}:{" "}
                        {stats?.failuresToday ?? 0}
                      </span>
                      <span>
                        {copy.settings.cacheHitsLabel}:{" "}
                        {stats?.cacheHitsToday ?? 0}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-[#102359]/15">
              <label className="block">
                <span className="block font-mono-tech text-xs text-[#4C5D8A] mb-1.5">
                  {copy.settings.extractionModelLabel}
                </span>
                <input
                  type="text"
                  value={preferences.nimModel}
                  onChange={(e) =>
                    onUpdatePreferences({ nimModel: e.target.value })
                  }
                  placeholder={AI_GUARD_CONFIG.defaultNimModel}
                  className="w-full px-3.5 py-2 text-sm font-mono-tech bg-[#F3EFE2] border border-[#102359]/25 text-[#102359] focus:outline-none focus:border-[#102359]"
                />
              </label>

              <label className="block">
                <span className="block font-mono-tech text-xs text-[#4C5D8A] mb-1.5">
                  {copy.settings.speakerLabel}
                </span>
                <input
                  type="text"
                  value={preferences.sarvamSpeaker}
                  onChange={(e) =>
                    onUpdatePreferences({ sarvamSpeaker: e.target.value })
                  }
                  placeholder={AI_GUARD_CONFIG.defaultSarvamSpeaker}
                  className="w-full px-3.5 py-2 text-sm font-mono-tech bg-[#F3EFE2] border border-[#102359]/25 text-[#102359] focus:outline-none focus:border-[#102359]"
                />
              </label>
            </div>

            <div className="pt-2 border-t border-[#102359]/15 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-[#4C5D8A]">
                {copy.settings.pauseAiHint}
              </p>
              <label className="inline-flex items-center gap-2.5 px-4 py-2 bg-[#F3EFE2] border border-[#102359]/25 text-xs sm:text-sm font-semibold text-[#102359] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={Boolean(aiUsage?.pauseAiCalls)}
                  disabled={!aiUsage || togglingPause}
                  onChange={() => void handleTogglePauseAi()}
                  className="w-4 h-4 accent-[#102359]"
                />
                <span>{copy.settings.pauseAiLabel}</span>
              </label>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};

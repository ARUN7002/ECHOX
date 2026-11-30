import React, { useEffect, useState } from "react";
import { LogOut, Volume2 } from "lucide-react";
import { BlueprintPlate } from "../components/BlueprintIllustrations";
import type { CopySet } from "../i18n/translations";
import { findVoiceForLanguage, speakVoiceNote } from "../lib/speech";
import type { Language, Shop, User, UserPreferences } from "../types";

interface SettingsViewProps {
  copy: CopySet;
  language: Language;
  activeUser: User;
  shop: Shop;
  preferences: UserPreferences;
  onChangeLanguage: (lang: Language) => void;
  onUpdatePreferences: (patch: Partial<UserPreferences>) => void;
  onLogout: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  copy,
  language,
  activeUser,
  shop,
  preferences,
  onChangeLanguage,
  onUpdatePreferences,
  onLogout,
}) => {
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
    const res = speakVoiceNote(sample, language, preferences.speechRate);
    setTestWarning(res.missingTamilVoice || res.unsupported);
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
      </div>
    </section>
  );
};

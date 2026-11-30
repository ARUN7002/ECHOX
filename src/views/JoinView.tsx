import React, { useMemo, useState } from "react";
import { BlueprintPlate } from "../components/BlueprintIllustrations";
import type { CopySet } from "../i18n/translations";
import type { Language, Role, Shop, ShopType, User } from "../types";

interface JoinViewProps {
  copy: CopySet;
  language: Language;
  shops: Shop[];
  users: User[];
  onLoginExisting: (userId: string) => void;
  onRegisterUser: (payload: {
    name: string;
    phone: string;
    role: Role;
    language: Language;
    shopId?: string;
    typedShopName?: string;
    shopType: ShopType;
    otherKeyword?: string;
  }) => void;
}

const ROLES: Role[] = ["customer", "owner", "staff"];
const SHOP_TYPES: ShopType[] = ["tailor", "repair", "grocery", "other"];

export const JoinView: React.FC<JoinViewProps> = ({
  copy,
  language,
  shops,
  users,
  onLoginExisting,
  onRegisterUser,
}) => {
  const [authMode, setAuthMode] = useState<"register" | "login">("register");

  // Register state
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState<Role>("customer");
  const [shopType, setShopType] = useState<ShopType>("tailor");
  const [otherKeyword, setOtherKeyword] = useState("");
  const [shopEntryMode, setShopEntryMode] = useState<"select" | "type">(
    "select"
  );
  const [selectedShopId, setSelectedShopId] = useState(shops[0]?.id || "");
  const [typedShopName, setTypedShopName] = useState("");
  const [chosenLang, setChosenLang] = useState<Language>(language);

  // Sign-In state
  const [loginIdentifier, setLoginIdentifier] = useState("");
  const [loginRole, setLoginRole] = useState<Role>("customer");

  const [errorMsg, setErrorMsg] = useState("");

  const shopsForCategory = useMemo(
    () => shops.filter((s) => s.type === shopType),
    [shops, shopType]
  );

  const handleCategoryChange = (nextType: ShopType) => {
    setShopType(nextType);
    const matching = shops.filter((s) => s.type === nextType);
    if (matching.length > 0) {
      setSelectedShopId(matching[0].id);
    } else {
      setSelectedShopId("");
      setShopEntryMode("type");
    }
  };

  const handleRegisterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");

    if (!name.trim()) {
      setErrorMsg(copy.join.errors.nameRequired);
      return;
    }

    if (shopType === "other" && !otherKeyword.trim()) {
      setErrorMsg(copy.join.errors.keywordRequired);
      return;
    }

    if (role === "owner") {
      if (!typedShopName.trim()) {
        setErrorMsg(copy.join.errors.shopNameRequired);
        return;
      }
      onRegisterUser({
        name: name.trim(),
        phone: phone.trim() || "98400 00000",
        role,
        language: chosenLang,
        typedShopName: typedShopName.trim(),
        shopType,
        otherKeyword: shopType === "other" ? otherKeyword.trim() : undefined,
      });
      return;
    }

    // Customer or Staff: allow selecting an existing shop OR typing any shop name manually
    if (shopEntryMode === "type" || shopsForCategory.length === 0) {
      if (!typedShopName.trim()) {
        setErrorMsg(copy.join.errors.shopNameRequired);
        return;
      }
      onRegisterUser({
        name: name.trim(),
        phone: phone.trim() || "98400 00000",
        role,
        language: chosenLang,
        typedShopName: typedShopName.trim(),
        shopType,
        otherKeyword: shopType === "other" ? otherKeyword.trim() : undefined,
      });
      return;
    }

    const pickedId = selectedShopId || shopsForCategory[0]?.id || shops[0]?.id;
    onRegisterUser({
      name: name.trim(),
      phone: phone.trim() || "98400 00000",
      role,
      language: chosenLang,
      shopId: pickedId,
      shopType,
      otherKeyword: shopType === "other" ? otherKeyword.trim() : undefined,
    });
  };

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    const query = loginIdentifier.trim().toLowerCase();
    if (!query) {
      setErrorMsg(copy.join.errors.loginIdentifierRequired);
      return;
    }

    const normalizedDigits = query.replace(/\s+/g, "");
    const found = users.find((u) => {
      if (u.role !== loginRole) return false;
      const nameMatch = u.name.toLowerCase() === query || u.name.toLowerCase().includes(query);
      const phoneMatch = u.phone.replace(/\s+/g, "").toLowerCase() === normalizedDigits;
      return nameMatch || phoneMatch;
    });

    if (!found) {
      setErrorMsg(copy.join.errors.loginNotFound);
      return;
    }

    onLoginExisting(found.id);
  };

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      {/* Hero */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch pb-10 border-b border-[#102359]/18">
        <div className="lg:col-span-6 flex flex-col justify-center gap-4">
          <p className="font-mono-tech text-xs tracking-widest uppercase text-[#4C5D8A]">
            {copy.join.kicker}
          </p>
          <h1 className="font-display text-5xl sm:text-6xl font-extrabold uppercase tracking-tight leading-[0.95] text-[#102359] [text-wrap:balance]">
            {copy.join.heroHeadline}
          </h1>
          <p className="text-base leading-relaxed text-[#1E3882] max-w-prose">
            {copy.join.heroDeck}
          </p>
        </div>

        <div className="lg:col-span-6">
          <BlueprintPlate
            tab="join"
            slotId="SLOT-JOIN-01"
            sizeHint="960×720px"
            caption="Shop counter register, cloth bolts & hanging pattern square"
            figLabel="FIG. 02"
          />
        </div>
      </div>

      {/* Centered Professional Auth Panel (No Quick Demo Roster on Login Page) */}
      <div className="mt-10 max-w-3xl mx-auto">
        {/* Register | Sign In Mode Switch */}
        <div className="grid grid-cols-2 gap-1 p-1 bg-[#EAE4D3] border border-[#102359]/20 mb-6">
          <button
            type="button"
            onClick={() => {
              setAuthMode("register");
              setErrorMsg("");
            }}
            className={`py-2.5 text-sm font-semibold transition-colors ${
              authMode === "register"
                ? "bg-[#102359] text-[#F3EFE2]"
                : "text-[#102359] hover:bg-[#FAF7EE]"
            }`}
          >
            {copy.join.modeRegister}
          </button>
          <button
            type="button"
            onClick={() => {
              setAuthMode("login");
              setErrorMsg("");
            }}
            className={`py-2.5 text-sm font-semibold transition-colors ${
              authMode === "login"
                ? "bg-[#102359] text-[#F3EFE2]"
                : "text-[#102359] hover:bg-[#FAF7EE]"
            }`}
          >
            {copy.join.modeLogin}
          </button>
        </div>

        {authMode === "login" ? (
          <form
            onSubmit={handleLoginSubmit}
            className="bg-[#FAF7EE] border border-[#102359]/22 p-6 sm:p-8 space-y-5"
          >
            <div>
              <h2 className="font-display text-2xl font-bold uppercase text-[#102359]">
                {copy.join.loginHeading}
              </h2>
              <p className="mt-1 text-sm text-[#4C5D8A]">
                {copy.join.loginHint}
              </p>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="p-3 border border-[#9A3412]/40 bg-[#9A3412]/10 text-sm text-[#7C2D12]"
              >
                {errorMsg}
              </div>
            )}

            <label className="block">
              <span className="block text-xs font-semibold text-[#102359] mb-1.5">
                {copy.join.loginIdentifierLabel}
              </span>
              <input
                type="text"
                value={loginIdentifier}
                onChange={(e) => setLoginIdentifier(e.target.value)}
                placeholder={copy.join.loginIdentifierPlaceholder}
                className="w-full px-3 py-2.5 text-sm bg-[#F3EFE2] border border-[#102359]/25 text-[#102359] focus:outline-none focus:border-[#102359]"
              />
            </label>

            <div>
              <span className="block text-xs font-semibold text-[#102359] mb-2">
                {copy.join.loginRoleLabel}
              </span>
              <div className="grid grid-cols-3 gap-2">
                {ROLES.map((r) => {
                  const active = loginRole === r;
                  return (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setLoginRole(r)}
                      className={`px-3 py-2.5 text-xs sm:text-sm font-semibold border transition-colors whitespace-nowrap ${
                        active
                          ? "bg-[#102359] text-[#F3EFE2] border-[#102359]"
                          : "bg-[#F3EFE2] text-[#102359] border-[#102359]/25 hover:border-[#102359]"
                      }`}
                    >
                      {copy.roles[r]}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="submit"
              className="w-full sm:w-auto px-6 py-3 text-sm font-semibold bg-[#102359] text-[#F3EFE2] hover:bg-[#1E3882] transition-colors"
            >
              {copy.join.loginSubmit}
            </button>
          </form>
        ) : (
          <form
            onSubmit={handleRegisterSubmit}
            className="bg-[#FAF7EE] border border-[#102359]/22 p-6 sm:p-8 space-y-5"
          >
            <h2 className="font-display text-2xl font-bold uppercase text-[#102359]">
              {copy.join.formHeading}
            </h2>

            {errorMsg && (
              <div
                role="alert"
                className="p-3 border border-[#9A3412]/40 bg-[#9A3412]/10 text-sm text-[#7C2D12]"
              >
                {errorMsg}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block">
                <span className="block text-xs font-semibold text-[#102359] mb-1.5">
                  {copy.join.nameLabel}
                </span>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={copy.join.namePlaceholder}
                  className="w-full px-3 py-2.5 text-sm bg-[#F3EFE2] border border-[#102359]/25 text-[#102359] focus:outline-none focus:border-[#102359]"
                />
              </label>

              <label className="block">
                <span className="block text-xs font-semibold text-[#102359] mb-1.5">
                  {copy.join.phoneLabel}
                </span>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder={copy.join.phonePlaceholder}
                  className="w-full px-3 py-2.5 text-sm font-mono-tech bg-[#F3EFE2] border border-[#102359]/25 text-[#102359] focus:outline-none focus:border-[#102359]"
                />
              </label>
            </div>

            {/* Role Choice */}
            <div>
              <span className="block text-xs font-semibold text-[#102359] mb-2">
                {copy.join.roleLabel}
              </span>
              <div className="grid grid-cols-3 gap-2">
                {ROLES.map((r) => {
                  const active = role === r;
                  return (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setRole(r)}
                      className={`px-3 py-2.5 text-xs sm:text-sm font-semibold border transition-colors whitespace-nowrap ${
                        active
                          ? "bg-[#102359] text-[#F3EFE2] border-[#102359]"
                          : "bg-[#F3EFE2] text-[#102359] border-[#102359]/25 hover:border-[#102359]"
                      }`}
                    >
                      {copy.roles[r]}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Shop Category Chips (Available for Customer, Owner, and Staff) */}
            <div className="space-y-4 pt-3 stitch-divider">
              <div>
                <span className="block text-xs font-semibold text-[#102359] mb-2">
                  {copy.join.shopTypeLabel}
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {SHOP_TYPES.map((st) => {
                    const active = shopType === st;
                    return (
                      <button
                        key={st}
                        type="button"
                        onClick={() => handleCategoryChange(st)}
                        className={`px-3 py-2 text-xs font-semibold border transition-colors whitespace-nowrap ${
                          active
                            ? "bg-[#102359] text-[#F3EFE2] border-[#102359]"
                            : "bg-[#F3EFE2] text-[#102359] border-[#102359]/25 hover:border-[#102359]"
                        }`}
                      >
                        {copy.shopTypes[st]}
                      </button>
                    );
                  })}
                </div>
              </div>

              {shopType === "other" && (
                <label className="block">
                  <span className="block text-xs font-semibold text-[#102359] mb-1.5">
                    {copy.join.otherKeywordLabel}
                  </span>
                  <input
                    type="text"
                    value={otherKeyword}
                    onChange={(e) => setOtherKeyword(e.target.value)}
                    placeholder={copy.join.otherKeywordPlaceholder}
                    className="w-full px-3 py-2.5 text-sm bg-[#F3EFE2] border border-[#102359]/25 text-[#102359] focus:outline-none focus:border-[#102359]"
                  />
                </label>
              )}

              {/* Shop Selection or Manual Typing */}
              {role === "owner" ? (
                <label className="block">
                  <span className="block text-xs font-semibold text-[#102359] mb-1.5">
                    {copy.join.shopNameLabel}
                  </span>
                  <input
                    type="text"
                    value={typedShopName}
                    onChange={(e) => setTypedShopName(e.target.value)}
                    placeholder={copy.join.shopNamePlaceholder}
                    className="w-full px-3 py-2.5 text-sm bg-[#F3EFE2] border border-[#102359]/25 text-[#102359] focus:outline-none focus:border-[#102359]"
                  />
                </label>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShopEntryMode("select")}
                      className={`px-3 py-1.5 text-xs font-semibold border transition-colors ${
                        shopEntryMode === "select"
                          ? "bg-[#102359] text-[#F3EFE2] border-[#102359]"
                          : "bg-[#F3EFE2] text-[#102359] border-[#102359]/25"
                      }`}
                    >
                      {copy.join.shopEntryModeSelect}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShopEntryMode("type")}
                      className={`px-3 py-1.5 text-xs font-semibold border transition-colors ${
                        shopEntryMode === "type"
                          ? "bg-[#102359] text-[#F3EFE2] border-[#102359]"
                          : "bg-[#F3EFE2] text-[#102359] border-[#102359]/25"
                      }`}
                    >
                      {copy.join.shopEntryModeType}
                    </button>
                  </div>

                  {shopEntryMode === "select" && shopsForCategory.length > 0 ? (
                    <label className="block">
                      <span className="block text-xs font-semibold text-[#102359] mb-1.5">
                        {copy.join.selectShopLabel}
                      </span>
                      <select
                        value={selectedShopId}
                        onChange={(e) => setSelectedShopId(e.target.value)}
                        className="w-full px-3 py-2.5 text-sm bg-[#F3EFE2] border border-[#102359]/25 text-[#102359] focus:outline-none focus:border-[#102359]"
                      >
                        {shopsForCategory.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name} ({copy.shopTypes[s.type]}
                            {s.keyword ? ` · ${s.keyword}` : ""})
                          </option>
                        ))}
                      </select>
                    </label>
                  ) : (
                    <label className="block">
                      <span className="block text-xs font-semibold text-[#102359] mb-1.5">
                        {copy.join.typeShopLabel}
                      </span>
                      {shopEntryMode === "select" &&
                        shopsForCategory.length === 0 && (
                          <p className="text-xs text-[#4C5D8A] mb-1.5">
                            {copy.join.noMatchingShopsForType}
                          </p>
                        )}
                      <input
                        type="text"
                        value={typedShopName}
                        onChange={(e) => setTypedShopName(e.target.value)}
                        placeholder={copy.join.typeShopPlaceholder}
                        className="w-full px-3 py-2.5 text-sm bg-[#F3EFE2] border border-[#102359]/25 text-[#102359] focus:outline-none focus:border-[#102359]"
                      />
                    </label>
                  )}
                </div>
              )}
            </div>

            {/* Language Choice */}
            <div>
              <span className="block text-xs font-semibold text-[#102359] mb-2">
                {copy.join.languageLabel}
              </span>
              <div className="grid grid-cols-2 gap-2">
                {(["en", "ta"] as Language[]).map((langOption) => {
                  const active = chosenLang === langOption;
                  return (
                    <button
                      key={langOption}
                      type="button"
                      onClick={() => setChosenLang(langOption)}
                      className={`px-3 py-2.5 text-sm font-semibold border transition-colors ${
                        active
                          ? "bg-[#102359] text-[#F3EFE2] border-[#102359]"
                          : "bg-[#F3EFE2] text-[#102359] border-[#102359]/25 hover:border-[#102359]"
                      }`}
                    >
                      {langOption === "ta"
                        ? copy.join.tamilOption
                        : copy.join.englishOption}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="submit"
              className="w-full sm:w-auto px-6 py-3 text-sm font-semibold bg-[#102359] text-[#F3EFE2] hover:bg-[#1E3882] transition-colors"
            >
              {copy.join.submitRegister}
            </button>
          </form>
        )}
      </div>
    </section>
  );
};

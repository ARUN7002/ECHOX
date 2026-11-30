import React from "react";
import type { CopySet } from "../i18n/translations";
import type { Role, TabId, User } from "../types";

interface TopBarProps {
  copy: CopySet;
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  activeUser: User;
  activeDeskRole: Role;
  hasJoined: boolean;
}

const PRE_AUTH_TABS: TabId[] = ["story", "join"];

const POST_AUTH_TABS_BY_ROLE: Record<Role, TabId[]> = {
  customer: ["desk", "settings"],
  staff: ["desk", "settings"],
  owner: ["desk", "database", "settings"],
};

export const TopBar: React.FC<TopBarProps> = ({
  copy,
  activeTab,
  onSelectTab,
  activeUser,
  activeDeskRole,
  hasJoined,
}) => {
  const visibleTabs = hasJoined
    ? POST_AUTH_TABS_BY_ROLE[activeDeskRole]
    : PRE_AUTH_TABS;

  return (
    <header className="sticky top-0 z-30 bg-[#F3EFE2]/95 backdrop-blur-sm border-b border-[#102359]/18">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-2.5 flex items-center justify-between gap-4 sm:gap-8">
        {/* Zone 1: Single-line Brand Title */}
        <button
          type="button"
          onClick={() => onSelectTab(hasJoined ? "desk" : "story")}
          className="font-display text-xl sm:text-2xl font-extrabold tracking-tight uppercase text-[#102359] whitespace-nowrap shrink-0 text-left focus-visible:outline-2 focus-visible:outline-[#102359]"
        >
          {copy.brandName}
        </button>

        {/* Zone 2: Concise single-line tab links */}
        <nav
          aria-label="Primary sections"
          className="flex items-center gap-4 sm:gap-6 overflow-x-auto no-scrollbar py-1"
        >
          {visibleTabs.map((tabId) => {
            const isActive = activeTab === tabId;
            return (
              <button
                key={tabId}
                type="button"
                onClick={() => onSelectTab(tabId)}
                className={`text-sm font-medium whitespace-nowrap shrink-0 pb-0.5 border-b-2 transition-colors focus-visible:outline-2 focus-visible:outline-[#102359] ${
                  isActive
                    ? "text-[#102359] border-[#B9923B] font-semibold"
                    : "text-[#4C5D8A] border-transparent hover:text-[#102359] hover:border-[#102359]/30"
                }`}
              >
                {copy.tabs[tabId]}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single compact primary action */}
        <div className="hidden md:flex items-center shrink-0">
          {hasJoined ? (
            <button
              type="button"
              onClick={() =>
                onSelectTab(activeTab === "desk" ? "settings" : "desk")
              }
              className="px-4 py-1.5 text-xs font-semibold bg-[#102359] text-[#F3EFE2] hover:bg-[#1E3882] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#B9923B]"
            >
              {activeTab === "desk"
                ? `${activeUser.name.split(" ")[0]} · ${copy.roles[activeDeskRole]}`
                : copy.headerJoinCta}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onSelectTab("join")}
              className="px-4 py-1.5 text-xs font-semibold bg-[#102359] text-[#F3EFE2] hover:bg-[#1E3882] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#B9923B]"
            >
              {copy.tabs.join}
            </button>
          )}
        </div>
      </div>
    </header>
  );
};

import React, { useState } from "react";
import { ArrowLeft, ArrowRight, SkipForward } from "lucide-react";
import { BlueprintPlate } from "../components/BlueprintIllustrations";
import type { CopySet } from "../i18n/translations";

interface StoryViewProps {
  copy: CopySet;
  hasJoined: boolean;
  onSkipToJoin: () => void;
  onGoToDesk: () => void;
}

export const StoryView: React.FC<StoryViewProps> = ({
  copy,
  hasJoined,
  onSkipToJoin,
  onGoToDesk,
}) => {
  const [slideIdx, setSlideIdx] = useState(0);
  const slides = copy.story.slides;
  const current = slides[slideIdx];
  const primaryAction = hasJoined ? onGoToDesk : onSkipToJoin;
  const primaryLabel = hasJoined ? copy.headerJoinCta : copy.story.skipToJoin;

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      {/* Editorial Hero Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch pb-10 border-b border-[#102359]/18">
        <div className="lg:col-span-6 flex flex-col justify-between gap-6">
          <div>
            <p className="font-mono-tech text-xs tracking-widest uppercase text-[#4C5D8A]">
              {copy.story.kicker}
            </p>
            <h1 className="mt-3 font-display text-5xl sm:text-7xl font-extrabold uppercase tracking-tight leading-[0.95] text-[#102359] [text-wrap:balance]">
              {copy.story.heroHeadline}
            </h1>
            <p className="mt-4 text-base sm:text-lg leading-relaxed text-[#1E3882] max-w-prose">
              {copy.story.heroDeck}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={primaryAction}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#102359] text-[#F3EFE2] hover:bg-[#1E3882] transition-colors whitespace-nowrap shrink-0"
            >
              <span>{primaryLabel}</span>
              <SkipForward className="w-4 h-4" />
            </button>
            <span className="font-mono-tech text-xs text-[#4C5D8A]">
              {copy.story.slideLabel} {current.step} / 0{slides.length}
            </span>
          </div>
        </div>

        <div className="lg:col-span-6 flex flex-col justify-center">
          <BlueprintPlate
            tab="story"
            slotId="SLOT-STORY-01"
            sizeHint="1200×800px"
            caption="Tailor workbench sewing head & stitch tension contour study"
            figLabel="FIG. 01"
          />
        </div>
      </div>

      {/* 4-Slide Interactive Walkthrough */}
      <div className="mt-10">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-6">
          {slides.map((s, idx) => {
            const active = idx === slideIdx;
            return (
              <button
                key={s.step}
                type="button"
                onClick={() => setSlideIdx(idx)}
                className={`text-left px-3.5 py-2.5 border transition-colors ${
                  active
                    ? "bg-[#102359] text-[#F3EFE2] border-[#102359]"
                    : "bg-[#FAF7EE] text-[#102359] border-[#102359]/20 hover:border-[#102359]/50"
                }`}
              >
                <span
                  className={`block font-mono-tech text-[11px] ${
                    active ? "text-[#C49A45]" : "text-[#4C5D8A]"
                  }`}
                >
                  {copy.story.slideLabel} {s.step}
                </span>
                <span className="block text-sm font-semibold mt-0.5 truncate">
                  {s.title}
                </span>
              </button>
            );
          })}
        </div>

        <div className="bg-[#FAF7EE] border border-[#102359]/22 p-6 sm:p-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-7">
              <p className="font-mono-tech text-xs text-[#8A6D27] uppercase tracking-wider">
                {copy.story.slideLabel} {current.step}
              </p>
              <h2 className="mt-2 font-display text-3xl sm:text-4xl font-bold uppercase text-[#102359]">
                {current.title}
              </h2>
              <p className="mt-3 text-base leading-relaxed text-[#1E3882] max-w-prose">
                {current.summary}
              </p>
            </div>

            <div className="lg:col-span-5 bg-[#F3EFE2] border border-[#102359]/20 p-5">
              <p className="font-mono-tech text-[11px] uppercase tracking-widest text-[#4C5D8A]">
                {copy.story.exampleLabel} · {current.exampleRole}
              </p>
              <blockquote className="mt-3 text-base sm:text-lg font-medium text-[#102359] leading-relaxed">
                {current.exampleQuote}
              </blockquote>
            </div>
          </div>

          <div className="mt-6 pt-5 border-t border-[#102359]/15 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSlideIdx((i) => Math.max(0, i - 1))}
                disabled={slideIdx === 0}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border border-[#102359]/25 text-[#102359] disabled:opacity-40 hover:bg-[#EAE4D3] transition-colors whitespace-nowrap"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{copy.story.prevSlide}</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  slideIdx < slides.length - 1
                    ? setSlideIdx((i) => i + 1)
                    : primaryAction()
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#102359] text-[#F3EFE2] hover:bg-[#1E3882] transition-colors whitespace-nowrap"
              >
                <span>
                  {slideIdx < slides.length - 1
                    ? copy.story.nextSlide
                    : primaryLabel}
                </span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={primaryAction}
              className="text-xs font-semibold text-[#102359] underline underline-offset-4 hover:text-[#1E3882] whitespace-nowrap"
            >
              {primaryLabel}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};

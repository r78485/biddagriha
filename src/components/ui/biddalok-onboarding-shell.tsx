import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  GraduationCap,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  Building2,
  MapPin,
  KeyRound,
} from 'lucide-react';
import { EducationNetworkDotMap, cn } from './biddalok-signin-card';
import { toBengaliNumber } from '../../utils/bengaliUtils';

export interface OnboardingStepMeta {
  step: number;
  title: string;
  description: string;
}

export interface BiddalokOnboardingShellProps {
  step: number;
  steps: OnboardingStepMeta[];
  heading: string;
  stepSubtitle: string;

  // Live institutional preview sourced from current onboarding inputs
  previewName: string;
  previewLogo: string | null;
  previewEiin?: string;
  previewEstablished?: string;
  isWhiteLabel?: boolean;
  appVersion: string;
  developerBrand: string;

  // Localization
  language: 'bn' | 'en';
  onLanguageChange: (lang: 'bn' | 'en') => void;

  // Feedback
  errorMessage?: string;

  children: React.ReactNode;
}

const STEP_ICONS: Record<number, React.ComponentType<{ className?: string }>> = {
  1: GraduationCap,
  2: Building2,
  3: MapPin,
  4: KeyRound,
};

export const BiddalokOnboardingShell: React.FC<BiddalokOnboardingShellProps> = ({
  step,
  steps,
  heading,
  stepSubtitle,
  previewName,
  previewLogo,
  previewEiin,
  previewEstablished,
  isWhiteLabel = false,
  appVersion,
  developerBrand,
  language,
  onLanguageChange,
  errorMessage,
  children,
}) => {
  const isBn = language === 'bn';
  const formattedEiin = previewEiin
    ? isBn
      ? toBengaliNumber(previewEiin)
      : previewEiin
    : '';
  const formattedEstablished = previewEstablished
    ? isBn
      ? toBengaliNumber(previewEstablished)
      : previewEstablished
    : '';
  const formattedVersion = isBn ? toBengaliNumber(appVersion) : appVersion;

  return (
    <div
      id="onboarding-scroll-container"
      className="fixed inset-0 h-full w-full overflow-y-auto no-scrollbar bg-gradient-to-br from-slate-50 via-indigo-50/70 to-teal-50/50 font-sans scroll-smooth"
    >
      <div className="min-h-full w-full flex items-center justify-center py-6 sm:py-10 px-3 sm:px-6">
        <motion.div
          initial={{ opacity: 0, scale: 0.97, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.4, ease: 'easeOut' }}
          className="w-full max-w-5xl rounded-2xl flex flex-col lg:flex-row bg-white shadow-xl shadow-indigo-950/10 border border-slate-200/80"
        >
          {/* Left Panel — Matching Sign-In Visual Identity + Vertical Setup Stepper */}
          <aside className="hidden lg:flex lg:w-[36%] relative rounded-l-2xl overflow-hidden border-r border-slate-200/70 bg-gradient-to-br from-indigo-50/90 via-slate-50 to-teal-50/80 shrink-0">
            {/* Animated Bangladesh Education Network Canvas */}
            <div className="absolute inset-0">
              <EducationNetworkDotMap />
            </div>

            {/* Soft readability veil matching Sign-In card */}
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background:
                  'radial-gradient(circle at 50% 38%, rgba(255,255,255,0.82) 0%, rgba(248,250,252,0.52) 52%, rgba(238,242,255,0.20) 100%)',
              }}
            />

            {/* Sticky Inner Content so Left Panel stays anchored during longer Step 2 */}
            <div className="relative z-10 w-full lg:sticky lg:top-0 lg:self-start min-h-[620px] flex flex-col justify-between p-6">
              {/* Top Status & Live EIIN */}
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-white/90 backdrop-blur-xs border border-indigo-200/70 text-indigo-700 shadow-2xs">
                  <span className="h-1.5 w-1.5 rounded-full bg-teal-500 animate-pulse" />
                  {isBn ? 'প্রাথমিক সেটআপ' : 'Initial Setup'}
                </span>
                {formattedEiin && (
                  <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold bg-slate-900/90 text-white shadow-2xs font-mono">
                    EIIN: {formattedEiin}
                  </span>
                )}
              </div>

              {/* Live Institution Preview */}
              <div className="flex flex-col items-center text-center my-6">
                <div className="mb-4">
                  {previewLogo ? (
                    <div className="h-16 w-16 rounded-2xl bg-white p-1.5 border border-indigo-100 shadow-md shadow-indigo-900/10 flex items-center justify-center">
                      <img
                        src={previewLogo}
                        alt={previewName}
                        className="h-full w-full object-contain rounded-xl"
                      />
                    </div>
                  ) : (
                    <div className="h-14 w-14 rounded-2xl bg-gradient-to-br from-indigo-600 via-indigo-600 to-teal-500 flex items-center justify-center shadow-lg shadow-indigo-500/25">
                      <GraduationCap className="text-white h-7 w-7" />
                    </div>
                  )}
                </div>

                <h2 className="text-xl font-bold leading-snug text-transparent bg-clip-text bg-gradient-to-r from-slate-900 via-indigo-700 to-teal-700 px-2">
                  {previewName}
                </h2>
                {formattedEstablished && (
                  <p className="text-xs font-semibold text-indigo-700/85 mt-1">
                    {isBn
                      ? `স্থাপিত: ${formattedEstablished}`
                      : `Est. ${formattedEstablished}`}
                  </p>
                )}
              </div>

              {/* Vertical 3-Step Roadmap */}
              <nav
                aria-label={isBn ? 'সেটআপ ধাপসমূহ' : 'Setup steps'}
                className="space-y-2.5 my-auto"
              >
                {steps.map((item) => {
                  const isCompleted = step > item.step;
                  const isActive = step === item.step;
                  const StepIcon = STEP_ICONS[item.step] ?? Building2;
                  const stepDigit = isBn
                    ? toBengaliNumber(item.step)
                    : String(item.step);

                  return (
                    <div
                      key={item.step}
                      className={cn(
                        'flex items-start gap-3 rounded-xl px-3.5 py-3 border transition-all duration-200',
                        isActive
                          ? 'bg-white/95 border-indigo-200 shadow-sm shadow-indigo-950/5'
                          : isCompleted
                          ? 'bg-white/70 border-teal-200/70'
                          : 'bg-white/45 border-slate-200/60 opacity-75'
                      )}
                    >
                      <div
                        className={cn(
                          'w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 mt-0.5 transition-colors',
                          isCompleted
                            ? 'bg-teal-600 text-white'
                            : isActive
                            ? 'bg-indigo-600 text-white shadow-xs'
                            : 'bg-slate-200/80 text-slate-600'
                        )}
                      >
                        {isCompleted ? (
                          <CheckCircle2 className="w-4 h-4" />
                        ) : (
                          stepDigit
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <StepIcon
                            className={cn(
                              'w-3.5 h-3.5 shrink-0',
                              isCompleted
                                ? 'text-teal-600'
                                : isActive
                                ? 'text-indigo-600'
                                : 'text-slate-400'
                            )}
                          />
                          <p
                            className={cn(
                              'text-xs font-bold truncate',
                              isActive
                                ? 'text-slate-900'
                                : isCompleted
                                ? 'text-slate-800'
                                : 'text-slate-600'
                            )}
                          >
                            {item.title}
                          </p>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                          {item.description}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </nav>

              {/* Bottom Version Footer */}
              <div className="pt-6 mt-4 border-t border-slate-200/70 flex items-center justify-between text-[11px] text-slate-500">
                {!isWhiteLabel ? (
                  <>
                    <span className="font-medium">
                      {isBn
                        ? `বিদ্যালোক সংস্করণ ${formattedVersion}`
                        : `Biddalok v${formattedVersion}`}
                    </span>
                    <span className="text-slate-400">{developerBrand}</span>
                  </>
                ) : (
                  <span className="font-medium">{previewName}</span>
                )}
              </div>
            </div>
          </aside>

          {/* Right Panel — Clean Form Workspace */}
          <div className="w-full lg:w-[64%] p-5 sm:p-8 lg:p-9 bg-white rounded-2xl lg:rounded-l-none lg:rounded-r-2xl flex flex-col justify-between">
            <div>
              {/* Top Row: Mobile Brand Identity + Bilingual Switcher */}
              <div className="flex items-center justify-between gap-3 mb-5">
                <div className="flex items-center gap-2.5 lg:hidden min-w-0">
                  {previewLogo ? (
                    <img
                      src={previewLogo}
                      alt={previewName}
                      className="h-9 w-9 object-contain rounded-xl bg-slate-50 p-1 border border-slate-200 shrink-0"
                    />
                  ) : (
                    <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-indigo-600 to-teal-500 flex items-center justify-center shadow-xs shrink-0">
                      <GraduationCap className="h-5 w-5 text-white" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 truncate">
                      {previewName}
                    </p>
                    {formattedEiin && (
                      <p className="text-[11px] text-slate-500 font-mono">
                        EIIN: {formattedEiin}
                      </p>
                    )}
                  </div>
                </div>

                {/* Desktop Step Counter */}
                <div className="hidden lg:flex items-center gap-2 text-xs font-semibold text-slate-500">
                  <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-100">
                    {isBn
                      ? `ধাপ ${toBengaliNumber(step)} / ${toBengaliNumber(steps.length)}`
                      : `Step ${step} of ${steps.length}`}
                  </span>
                </div>

                {/* Bilingual Language Switcher (matches Sign-In) */}
                <div
                  className="inline-flex items-center bg-slate-100/90 p-1 rounded-xl border border-slate-200/80 shrink-0"
                  role="group"
                  aria-label={isBn ? 'ভাষা নির্বাচন' : 'Language selector'}
                >
                  <button
                    type="button"
                    onClick={() => onLanguageChange('bn')}
                    className={cn(
                      'px-3 py-1 text-xs rounded-lg font-medium transition-all cursor-pointer',
                      language === 'bn'
                        ? 'bg-indigo-600 text-white font-semibold shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    )}
                  >
                    বাংলা
                  </button>
                  <button
                    type="button"
                    onClick={() => onLanguageChange('en')}
                    className={cn(
                      'px-3 py-1 text-xs rounded-lg font-medium transition-all cursor-pointer',
                      language === 'en'
                        ? 'bg-indigo-600 text-white font-semibold shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    )}
                  >
                    English
                  </button>
                </div>
              </div>

              {/* Compact Mobile Stepper (< lg) */}
              <div
                className={cn(
                  'grid gap-2 mb-5 lg:hidden',
                  steps.length >= 4 ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'
                )}
              >
                {steps.map((item) => {
                  const isCompleted = step > item.step;
                  const isActive = step === item.step;
                  const stepDigit = isBn
                    ? toBengaliNumber(item.step)
                    : String(item.step);
                  return (
                    <div
                      key={item.step}
                      className={cn(
                        'flex items-center gap-2 rounded-xl px-2.5 py-2 border text-xs transition-colors',
                        isActive
                          ? 'bg-indigo-50/80 border-indigo-200 text-indigo-900 font-semibold'
                          : isCompleted
                          ? 'bg-teal-50/60 border-teal-200/80 text-teal-800 font-medium'
                          : 'bg-slate-50 border-slate-200/70 text-slate-500'
                      )}
                    >
                      <span
                        className={cn(
                          'w-5 h-5 rounded-md flex items-center justify-center text-[11px] font-bold shrink-0',
                          isCompleted
                            ? 'bg-teal-600 text-white'
                            : isActive
                            ? 'bg-indigo-600 text-white'
                            : 'bg-slate-200 text-slate-600'
                        )}
                      >
                        {isCompleted ? <CheckCircle2 className="w-3.5 h-3.5" /> : stepDigit}
                      </span>
                      <span className="truncate">{item.title}</span>
                    </div>
                  );
                })}
              </div>

              {/* Step Heading */}
              <div className="mb-6 pb-4 border-b border-slate-100">
                <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                  {heading}
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 mt-1 leading-relaxed">
                  {stepSubtitle}
                </p>
              </div>

              {/* Error Banner */}
              <AnimatePresence>
                {errorMessage && (
                  <motion.div
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    className="mb-5 bg-rose-50 border border-rose-200 text-rose-700 px-4 py-3 rounded-xl flex items-start gap-2.5 text-xs sm:text-sm"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />
                    <span className="font-medium leading-relaxed">{errorMessage}</span>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Active Step Form Content */}
              <AnimatePresence mode="wait">
                <motion.div
                  key={`onboarding-step-${step}`}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.22 }}
                >
                  {children}
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Bottom Security Footer (matching Sign-In) */}
            <div className="mt-7 pt-4 border-t border-slate-100 flex items-center justify-between gap-2 text-[11px] text-slate-400">
              <span className="inline-flex items-center gap-1.5 text-slate-500">
                <ShieldCheck className="h-3.5 w-3.5 text-teal-600 shrink-0" />
                <span>
                  {isBn
                    ? 'সকল তথ্য আপনার লোকাল ও অফলাইন ডাটাবেসে সুরক্ষিতভাবে সংরক্ষিত হবে'
                    : 'All setup data is securely stored in your offline-first local database'}
                </span>
              </span>
              {!isWhiteLabel && (
                <span className="lg:hidden font-medium text-slate-400 shrink-0">
                  v{formattedVersion}
                </span>
              )}
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
};

export default BiddalokOnboardingShell;

import React, { useRef, useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Eye,
  EyeOff,
  ArrowRight,
  ArrowLeft,
  GraduationCap,
  Lock,
  User,
  AlertCircle,
  CheckCircle2,
  KeyRound,
  Building2,
  Phone,
  ShieldCheck,
  HardDrive,
  Layers,
} from 'lucide-react';
import { toBengaliNumber } from '../../utils/bengaliUtils';

// Utility to merge conditional class names
export const cn = (...classes: Array<string | false | null | undefined>) => {
  return classes.filter(Boolean).join(' ');
};

// Reusable shadcn-style Button primitive aligned with Biddalok theme
export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: React.ReactNode;
  variant?: 'default' | 'outline';
  className?: string;
}

export const Button = ({
  children,
  variant = 'default',
  className = '',
  ...props
}: ButtonProps) => {
  const baseStyles =
    'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-60 cursor-pointer';

  const variantStyles = {
    default:
      'bg-gradient-to-r from-indigo-600 via-indigo-600 to-teal-600 text-white hover:from-indigo-700 hover:via-indigo-700 hover:to-teal-700 shadow-sm',
    outline:
      'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900',
  };

  return (
    <button
      className={cn(baseStyles, variantStyles[variant], className)}
      {...props}
    >
      {children}
    </button>
  );
};

// Reusable shadcn-style Input primitive aligned with Biddalok theme
export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  className?: string;
}

export const Input = ({ className = '', ...props }: InputProps) => {
  return (
    <input
      className={cn(
        'flex h-10 w-full rounded-xl border border-slate-200 bg-slate-50/80 px-3.5 py-2 text-sm text-slate-900 ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-slate-400 focus-visible:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/25 focus-visible:border-indigo-500 disabled:cursor-not-allowed disabled:opacity-50 transition-colors',
        className
      )}
      {...props}
    />
  );
};

type NormalizedPoint = {
  nx: number;
  ny: number;
  delay: number;
};

// Stylized Bangladesh geographic contour in normalized [0..1] canvas coordinates
const BANGLADESH_POLYGON: Array<[number, number]> = [
  [0.27, 0.08],
  [0.36, 0.11],
  [0.45, 0.16],
  [0.48, 0.24],
  [0.59, 0.26],
  [0.74, 0.25],
  [0.80, 0.30],
  [0.75, 0.38],
  [0.65, 0.42],
  [0.68, 0.52],
  [0.71, 0.58],
  [0.81, 0.62],
  [0.84, 0.74],
  [0.80, 0.88],
  [0.76, 0.85],
  [0.72, 0.70],
  [0.66, 0.64],
  [0.58, 0.66],
  [0.54, 0.76],
  [0.45, 0.77],
  [0.34, 0.79],
  [0.27, 0.73],
  [0.29, 0.59],
  [0.24, 0.50],
  [0.20, 0.39],
  [0.24, 0.32],
  [0.28, 0.26],
  [0.22, 0.19],
];

// Divisional education hub routes across Bangladesh (normalized coordinates)
const EDUCATION_ROUTES: Array<{
  start: NormalizedPoint;
  end: NormalizedPoint;
  color: string;
  glow: string;
}> = [
  {
    start: { nx: 0.50, ny: 0.46, delay: 0 }, // Dhaka -> Chattogram
    end: { nx: 0.75, ny: 0.67, delay: 2 },
    color: '#4f46e5',
    glow: 'rgba(79, 70, 229, 0.35)',
  },
  {
    start: { nx: 0.50, ny: 0.46, delay: 0.8 }, // Dhaka -> Rajshahi
    end: { nx: 0.27, ny: 0.38, delay: 2.8 },
    color: '#0d9488',
    glow: 'rgba(13, 148, 136, 0.35)',
  },
  {
    start: { nx: 0.50, ny: 0.46, delay: 1.5 }, // Dhaka -> Sylhet
    end: { nx: 0.72, ny: 0.31, delay: 3.5 },
    color: '#4f46e5',
    glow: 'rgba(79, 70, 229, 0.35)',
  },
  {
    start: { nx: 0.50, ny: 0.46, delay: 2.1 }, // Dhaka -> Khulna
    end: { nx: 0.35, ny: 0.66, delay: 4.1 },
    color: '#0d9488',
    glow: 'rgba(13, 148, 136, 0.35)',
  },
  {
    start: { nx: 0.27, ny: 0.38, delay: 3.0 }, // Rajshahi -> Rangpur
    end: { nx: 0.34, ny: 0.18, delay: 5.0 },
    color: '#6366f1',
    glow: 'rgba(99, 102, 241, 0.35)',
  },
  {
    start: { nx: 0.35, ny: 0.66, delay: 3.8 }, // Khulna -> Barishal
    end: { nx: 0.50, ny: 0.69, delay: 5.8 },
    color: '#14b8a6',
    glow: 'rgba(20, 184, 166, 0.35)',
  },
  {
    start: { nx: 0.34, ny: 0.18, delay: 4.4 }, // Rangpur -> Mymensingh
    end: { nx: 0.52, ny: 0.30, delay: 6.4 },
    color: '#4f46e5',
    glow: 'rgba(79, 70, 229, 0.35)',
  },
];

function isPointInPolygon(x: number, y: number, polygon: Array<[number, number]>): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i][0];
    const yi = polygon[i][1];
    const xj = polygon[j][0];
    const yj = polygon[j][1];
    const intersect =
      yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

// Deterministic pseudo-random helper so dot pattern stays visually stable across renders
function seededNoise(x: number, y: number): number {
  const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
  return s - Math.floor(s);
}

export const EducationNetworkDotMap: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !canvas.parentElement) return;

    const updateSize = (width: number, height: number) => {
      if (!width || !height) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      setDimensions({ width, height });
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
    };

    const rect = canvas.parentElement.getBoundingClientRect();
    updateSize(rect.width, rect.height);

    const resizeObserver = new ResizeObserver((entries) => {
      const { width, height } = entries[0].contentRect;
      updateSize(width, height);
    });

    resizeObserver.observe(canvas.parentElement);
    return () => resizeObserver.disconnect();
  }, []);

  useEffect(() => {
    if (!dimensions.width || !dimensions.height) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const { width, height } = dimensions;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const gap = 11;
    const dots: Array<{
      x: number;
      y: number;
      radius: number;
      opacity: number;
      isTeal: boolean;
    }> = [];

    for (let x = 6; x < width; x += gap) {
      for (let y = 6; y < height; y += gap) {
        const nx = x / width;
        const ny = y / height;
        const noise = seededNoise(x, y);
        const inMap = isPointInPolygon(nx, ny, BANGLADESH_POLYGON);

        if (inMap && noise > 0.16) {
          dots.push({
            x,
            y,
            radius: noise > 0.85 ? 1.55 : 1.15,
            opacity: 0.24 + noise * 0.42,
            isTeal: (x + y) % 3 === 0,
          });
        } else if (!inMap && noise > 0.88) {
          dots.push({
            x,
            y,
            radius: 0.85,
            opacity: 0.08 + noise * 0.06,
            isTeal: false,
          });
        }
      }
    }

    let animationFrameId = 0;
    let startTime = Date.now();

    const drawFrame = (elapsedSec: number) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      // Draw dot-matrix silhouette
      for (const dot of dots) {
        ctx.beginPath();
        ctx.arc(dot.x, dot.y, dot.radius, 0, Math.PI * 2);
        ctx.fillStyle = dot.isTeal
          ? `rgba(13, 148, 136, ${dot.opacity})`
          : `rgba(79, 70, 229, ${dot.opacity})`;
        ctx.fill();
      }

      // Draw animated educational hub links
      for (const route of EDUCATION_ROUTES) {
        const elapsed = prefersReducedMotion ? 3 : elapsedSec - route.start.delay;
        if (elapsed <= 0) continue;

        const duration = 2.6;
        const rawProgress = Math.min(elapsed / duration, 1);
        // Smooth easeOutCubic
        const progress = 1 - Math.pow(1 - rawProgress, 3);

        const sx = route.start.nx * width;
        const sy = route.start.ny * height;
        const ex = route.end.nx * width;
        const ey = route.end.ny * height;

        const cx = sx + (ex - sx) * progress;
        const cy = sy + (ey - sy) * progress;

        // Route stroke
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(cx, cy);
        ctx.strokeStyle = route.color;
        ctx.globalAlpha = 0.65;
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.globalAlpha = 1;

        // Start hub node
        ctx.beginPath();
        ctx.arc(sx, sy, 2.8, 0, Math.PI * 2);
        ctx.fillStyle = route.color;
        ctx.fill();

        // Moving luminous node
        ctx.beginPath();
        ctx.arc(cx, cy, 3, 0, Math.PI * 2);
        ctx.fillStyle = route.color;
        ctx.fill();

        ctx.beginPath();
        ctx.arc(cx, cy, 6.5, 0, Math.PI * 2);
        ctx.fillStyle = route.glow;
        ctx.fill();

        // Completed destination hub ring
        if (rawProgress >= 1) {
          ctx.beginPath();
          ctx.arc(ex, ey, 3.2, 0, Math.PI * 2);
          ctx.fillStyle = route.color;
          ctx.fill();
        }
      }
    };

    if (prefersReducedMotion) {
      drawFrame(10);
      return;
    }

    const animate = () => {
      const currentTime = (Date.now() - startTime) / 1000;
      drawFrame(currentTime);

      if (currentTime > 14) {
        startTime = Date.now();
      }
      animationFrameId = requestAnimationFrame(animate);
    };

    animate();
    return () => cancelAnimationFrame(animationFrameId);
  }, [dimensions]);

  return (
    <div className="relative w-full h-full overflow-hidden">
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />
    </div>
  );
};

export interface BiddalokSignInCardProps {
  mode: 'login' | 'reset';
  onModeChange: (mode: 'login' | 'reset') => void;

  // Branding (sourced relationally from institution & whiteLabel store)
  appName: string;
  logo: string | null;
  eiin?: string;
  established?: string;
  institutionSubtitle?: string;
  isWhiteLabel?: boolean;
  appVersion: string;
  developerBrand: string;

  // Localization
  language: 'bn' | 'en';
  onLanguageChange: (lang: 'bn' | 'en') => void;
  labels: {
    welcomeHeading: string;
    loginSubtitle: string;
    resetSubtitle: string;
    usernameLabel: string;
    passwordLabel: string;
    signInLabel: string;
    verifyingLabel: string;
  };

  // Login form state
  username: string;
  onUsernameChange: (val: string) => void;
  password: string;
  onPasswordChange: (val: string) => void;
  onLoginSubmit: (e: React.FormEvent) => void;

  // Verified Password Reset state
  resetUsername: string;
  onResetUsernameChange: (val: string) => void;
  resetEiin: string;
  onResetEiinChange: (val: string) => void;
  resetMobile: string;
  onResetMobileChange: (val: string) => void;
  newPassword: string;
  onNewPasswordChange: (val: string) => void;
  confirmPassword: string;
  onConfirmPasswordChange: (val: string) => void;
  minPasswordLength: number;
  requireEiinOnReset: boolean;
  requireMobileOnReset: boolean;
  onResetSubmit: (e: React.FormEvent) => void;

  // Feedback & loading
  error: string;
  successMsg: string;
  isLoading: boolean;
  onClearFeedback: () => void;
}

export const BiddalokSignInCard: React.FC<BiddalokSignInCardProps> = ({
  mode,
  onModeChange,
  appName,
  logo,
  eiin,
  established,
  institutionSubtitle,
  isWhiteLabel = false,
  appVersion,
  developerBrand,
  language,
  onLanguageChange,
  labels,
  username,
  onUsernameChange,
  password,
  onPasswordChange,
  onLoginSubmit,
  resetUsername,
  onResetUsernameChange,
  resetEiin,
  onResetEiinChange,
  resetMobile,
  onResetMobileChange,
  newPassword,
  onNewPasswordChange,
  confirmPassword,
  onConfirmPasswordChange,
  minPasswordLength,
  requireEiinOnReset,
  requireMobileOnReset,
  onResetSubmit,
  error,
  successMsg,
  isLoading,
  onClearFeedback,
}) => {
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const [isNewPasswordVisible, setIsNewPasswordVisible] = useState(false);
  const [isHovered, setIsHovered] = useState(false);

  const isBn = language === 'bn';
  const formattedEiin = eiin ? (isBn ? toBengaliNumber(eiin) : eiin) : '';
  const formattedEstablished = established
    ? isBn
      ? toBengaliNumber(established)
      : established
    : '';
  const formattedVersion = isBn ? toBengaliNumber(appVersion) : appVersion;

  return (
    <div className="min-h-dvh w-full flex items-center justify-center bg-gradient-to-br from-slate-50 via-indigo-50/70 to-teal-50/50 p-3 sm:p-6 pt-safe pb-safe font-sans">
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.45, ease: 'easeOut' }}
        className="w-full max-w-4xl overflow-hidden rounded-2xl flex flex-col md:flex-row bg-white shadow-xl shadow-indigo-950/10 border border-slate-200/80"
      >
        {/* Left Panel — Animated Bangladesh Education Network Canvas & Institutional Identity */}
        <div className="hidden md:flex md:w-[48%] min-h-[600px] relative overflow-hidden border-r border-slate-200/70 flex-col justify-between bg-gradient-to-br from-indigo-50/90 via-slate-50 to-teal-50/80">
          {/* Interactive Dot-Matrix Map Canvas */}
          <div className="absolute inset-0">
            <EducationNetworkDotMap />
          </div>

          {/* Subtle radial readability veil behind centered identity */}
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                'radial-gradient(circle at 50% 46%, rgba(255,255,255,0.78) 0%, rgba(248,250,252,0.42) 48%, rgba(238,242,255,0.12) 100%)',
            }}
          />

          {/* Top Identity Strip */}
          <div className="relative z-10 px-6 pt-6 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-white/85 backdrop-blur-xs border border-indigo-200/70 text-indigo-700 shadow-2xs">
              <span className="h-1.5 w-1.5 rounded-full bg-teal-500 animate-pulse" />
              {isBn ? 'শিক্ষা ব্যবস্থাপনা পোর্টাল' : 'Education ERP Portal'}
            </span>
            {formattedEiin && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-slate-900/90 text-white shadow-2xs font-mono">
                EIIN: {formattedEiin}
              </span>
            )}
          </div>

          {/* Center Logo & Institution Branding */}
          <div className="relative z-10 flex flex-col items-center justify-center px-8 text-center my-auto py-8">
            <motion.div
              initial={{ opacity: 0, y: -16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2, duration: 0.45 }}
              className="mb-5"
            >
              {logo ? (
                <div className="h-18 w-18 rounded-2xl bg-white p-2 border border-indigo-100 shadow-lg shadow-indigo-900/10 flex items-center justify-center">
                  <img
                    src={logo}
                    alt={appName}
                    className="h-full w-full object-contain rounded-xl"
                  />
                </div>
              ) : (
                <div className="h-16 w-16 rounded-2xl bg-gradient-to-br from-indigo-600 via-indigo-600 to-teal-500 flex items-center justify-center shadow-lg shadow-indigo-500/25">
                  <GraduationCap className="text-white h-8 w-8" />
                </div>
              )}
            </motion.div>

            <motion.h2
              initial={{ opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3, duration: 0.45 }}
              className="text-2xl lg:text-3xl font-bold mb-2 text-center leading-snug text-transparent bg-clip-text bg-gradient-to-r from-slate-900 via-indigo-700 to-teal-700"
            >
              {appName}
            </motion.h2>

            {formattedEstablished && (
              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.36, duration: 0.4 }}
                className="text-xs font-semibold text-indigo-700/90 mb-2"
              >
                {isBn ? `স্থাপিত: ${formattedEstablished}` : `Established: ${formattedEstablished}`}
              </motion.p>
            )}

            <motion.p
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4, duration: 0.45 }}
              className="text-xs lg:text-sm text-center text-slate-600 max-w-xs leading-relaxed"
            >
              {institutionSubtitle ||
                (isBn
                  ? 'শিক্ষা প্রতিষ্ঠানের সমন্বিত ডিজিটাল ব্যবস্থাপনা ও অফলাইন-ফার্স্ট ইআরপি প্ল্যাটফর্ম'
                  : 'Integrated digital institution management & offline-first academic ERP platform')}
            </motion.p>
          </div>

          {/* Bottom Architecture Highlights & Version */}
          <div className="relative z-10 px-6 pb-6 space-y-3">
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.5, duration: 0.45 }}
              className="grid grid-cols-3 gap-2"
            >
              <div className="flex flex-col items-center gap-1 rounded-xl bg-white/80 backdrop-blur-xs border border-slate-200/80 px-2 py-2 text-center shadow-2xs">
                <HardDrive className="h-3.5 w-3.5 text-indigo-600" />
                <span className="text-[10.5px] font-semibold text-slate-700 leading-tight">
                  {isBn ? 'অফলাইন-ফার্স্ট' : 'Offline-First'}
                </span>
              </div>
              <div className="flex flex-col items-center gap-1 rounded-xl bg-white/80 backdrop-blur-xs border border-slate-200/80 px-2 py-2 text-center shadow-2xs">
                <ShieldCheck className="h-3.5 w-3.5 text-teal-600" />
                <span className="text-[10.5px] font-semibold text-slate-700 leading-tight">
                  {isBn ? 'সুরক্ষিত ডেটা' : 'PBKDF2 Auth'}
                </span>
              </div>
              <div className="flex flex-col items-center gap-1 rounded-xl bg-white/80 backdrop-blur-xs border border-slate-200/80 px-2 py-2 text-center shadow-2xs">
                <Layers className="h-3.5 w-3.5 text-indigo-600" />
                <span className="text-[10.5px] font-semibold text-slate-700 leading-tight">
                  {isBn ? 'সমন্বিত ইআরপি' : 'Unified ERP'}
                </span>
              </div>
            </motion.div>

            {!isWhiteLabel && (
              <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1 px-1">
                <span className="font-medium">
                  {isBn ? `বিদ্যালোক সংস্করণ ${formattedVersion}` : `Biddalok v${formattedVersion}`}
                </span>
                <span className="text-slate-400">{developerBrand}</span>
              </div>
            )}
          </div>
        </div>

        {/* Right Panel — Sign In & Verified Password Recovery Forms */}
        <div className="w-full md:w-[52%] p-6 sm:p-8 md:p-10 flex flex-col justify-between bg-white relative">
          {/* Top Row: Mobile Brand Identity + Language Switcher */}
          <div className="flex items-center justify-between gap-3 mb-6">
            <div className="flex items-center gap-2.5 md:invisible">
              {logo ? (
                <img
                  src={logo}
                  alt={appName}
                  className="h-9 w-9 object-contain rounded-xl bg-slate-50 p-1 border border-slate-200"
                />
              ) : (
                <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-indigo-600 to-teal-500 flex items-center justify-center shadow-xs">
                  <GraduationCap className="h-5 w-5 text-white" />
                </div>
              )}
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900 truncate max-w-[160px]">
                  {appName}
                </p>
                {formattedEiin && (
                  <p className="text-[11px] text-slate-500 font-mono">
                    EIIN: {formattedEiin}
                  </p>
                )}
              </div>
            </div>

            {/* Bilingual Switcher */}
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

          {/* Form Content Area */}
          <div className="my-auto">
            <AnimatePresence mode="wait">
              {mode === 'login' ? (
                <motion.div
                  key="login-mode"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -12 }}
                  transition={{ duration: 0.25 }}
                >
                  <div className="mb-7">
                    <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight mb-1">
                      {labels.welcomeHeading}
                    </h1>
                    <p className="text-sm text-slate-500">{labels.loginSubtitle}</p>
                  </div>

                  {successMsg && (
                    <motion.div
                      initial={{ opacity: 0, y: -6 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="mb-5 bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-xl flex items-start gap-2.5 text-xs font-medium"
                    >
                      <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 mt-0.5" />
                      <span>{successMsg}</span>
                    </motion.div>
                  )}

                  {error && (
                    <motion.div
                      initial={{ opacity: 0, y: -6 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="mb-5 bg-rose-50 border border-rose-200 text-rose-700 px-4 py-3 rounded-xl flex items-start gap-2.5 text-xs font-medium"
                    >
                      <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />
                      <span>{error}</span>
                    </motion.div>
                  )}

                  <form className="space-y-5" onSubmit={onLoginSubmit}>
                    <div>
                      <label
                        htmlFor="biddalok-username"
                        className="block text-xs font-semibold text-slate-700 mb-1.5"
                      >
                        {labels.usernameLabel}{' '}
                        <span className="text-indigo-600">*</span>
                      </label>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                          <User className="h-4 w-4 text-slate-400" />
                        </div>
                        <Input
                          id="biddalok-username"
                          type="text"
                          autoComplete="username"
                          required
                          value={username}
                          onChange={(e) => onUsernameChange(e.target.value)}
                          placeholder={
                            isBn ? 'যেমন: EIIN নম্বর অথবা admin' : 'e.g. EIIN or admin'
                          }
                          className="pl-10 h-11"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="biddalok-password"
                        className="block text-xs font-semibold text-slate-700 mb-1.5"
                      >
                        {labels.passwordLabel}{' '}
                        <span className="text-indigo-600">*</span>
                      </label>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                          <Lock className="h-4 w-4 text-slate-400" />
                        </div>
                        <Input
                          id="biddalok-password"
                          type={isPasswordVisible ? 'text' : 'password'}
                          autoComplete="current-password"
                          required
                          value={password}
                          onChange={(e) => onPasswordChange(e.target.value)}
                          placeholder={
                            isBn ? 'আপনার পাসওয়ার্ড লিখুন' : 'Enter your password'
                          }
                          className="pl-10 pr-10 h-11"
                        />
                        <button
                          type="button"
                          onClick={() => setIsPasswordVisible((v) => !v)}
                          className="absolute inset-y-0 right-0 flex items-center pr-3.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                          aria-label={
                            isPasswordVisible
                              ? isBn
                                ? 'পাসওয়ার্ড লুকান'
                                : 'Hide password'
                              : isBn
                              ? 'পাসওয়ার্ড দেখুন'
                              : 'Show password'
                          }
                        >
                          {isPasswordVisible ? <EyeOff size={17} /> : <Eye size={17} />}
                        </button>
                      </div>
                    </div>

                    <motion.div
                      whileHover={{ scale: isLoading ? 1 : 1.01 }}
                      whileTap={{ scale: isLoading ? 1 : 0.985 }}
                      onHoverStart={() => setIsHovered(true)}
                      onHoverEnd={() => setIsHovered(false)}
                      className="pt-1"
                    >
                      <Button
                        type="submit"
                        disabled={isLoading}
                        className={cn(
                          'w-full h-11 relative overflow-hidden rounded-xl transition-all duration-300',
                          isHovered && !isLoading ? 'shadow-lg shadow-indigo-500/25' : ''
                        )}
                      >
                        <span className="relative z-10 flex items-center justify-center gap-2">
                          {isLoading ? labels.verifyingLabel : labels.signInLabel}
                          {!isLoading && <ArrowRight className="h-4 w-4" />}
                        </span>
                        {isHovered && !isLoading && (
                          <motion.span
                            initial={{ left: '-100%' }}
                            animate={{ left: '120%' }}
                            transition={{ duration: 0.9, ease: 'easeInOut' }}
                            className="absolute top-0 bottom-0 left-0 w-24 bg-gradient-to-r from-transparent via-white/30 to-transparent pointer-events-none"
                            style={{ filter: 'blur(6px)' }}
                          />
                        )}
                      </Button>
                    </motion.div>

                    <div className="text-center pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          onClearFeedback();
                          onResetUsernameChange(username.trim());
                          onModeChange('reset');
                        }}
                        className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 transition-colors cursor-pointer"
                      >
                        {isBn ? 'পাসওয়ার্ড ভুলে গেছেন?' : 'Forgot password?'}
                      </button>
                    </div>
                  </form>
                </motion.div>
              ) : (
                <motion.div
                  key="reset-mode"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -12 }}
                  transition={{ duration: 0.25 }}
                >
                  <div className="flex items-center justify-between gap-2 pb-3 mb-4 border-b border-slate-100">
                    <div>
                      <div className="flex items-center gap-2 text-base font-bold text-slate-900">
                        <KeyRound className="w-4 h-4 text-indigo-600" />
                        <span>
                          {isBn ? 'পাসওয়ার্ড রিসেট করুন' : 'Reset Password'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {labels.resetSubtitle}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onClearFeedback();
                        onModeChange('login');
                      }}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-indigo-700 shrink-0 cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>{isBn ? 'লগইনে ফিরুন' : 'Back'}</span>
                    </button>
                  </div>

                  {error && (
                    <motion.div
                      initial={{ opacity: 0, y: -6 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="mb-4 bg-rose-50 border border-rose-200 text-rose-700 px-3.5 py-2.5 rounded-xl flex items-start gap-2 text-xs font-medium"
                    >
                      <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />
                      <span>{error}</span>
                    </motion.div>
                  )}

                  <form className="space-y-3.5" onSubmit={onResetSubmit}>
                    <div>
                      <label
                        htmlFor="biddalok-reset-username"
                        className="block text-xs font-semibold text-slate-700 mb-1"
                      >
                        {isBn
                          ? 'ইউজারনেম (ঐচ্ছিক — ফাঁকা রাখলে অ্যাডমিন অ্যাকাউন্ট)'
                          : 'Username (optional — defaults to Super Admin)'}
                      </label>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                          <User className="h-4 w-4 text-slate-400" />
                        </div>
                        <Input
                          id="biddalok-reset-username"
                          type="text"
                          value={resetUsername}
                          onChange={(e) => onResetUsernameChange(e.target.value)}
                          placeholder="e.g. admin"
                          className="pl-10"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label
                          htmlFor="biddalok-reset-eiin"
                          className="block text-xs font-semibold text-slate-700 mb-1"
                        >
                          {isBn ? 'প্রতিষ্ঠানের EIIN নম্বর' : 'Institution EIIN'}
                          {requireEiinOnReset && (
                            <span className="text-indigo-600"> *</span>
                          )}
                        </label>
                        <div className="relative">
                          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                            <Building2 className="h-4 w-4 text-slate-400" />
                          </div>
                          <Input
                            id="biddalok-reset-eiin"
                            type="text"
                            required={requireEiinOnReset}
                            value={resetEiin}
                            onChange={(e) => onResetEiinChange(e.target.value)}
                            placeholder={isBn ? '৬ অঙ্কের EIIN' : '6-digit EIIN'}
                            className="pl-9 font-mono"
                          />
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="biddalok-reset-mobile"
                          className="block text-xs font-semibold text-slate-700 mb-1"
                        >
                          {isBn ? 'নিবন্ধিত মোবাইল নম্বর' : 'Registered Mobile'}
                          {requireMobileOnReset && (
                            <span className="text-indigo-600"> *</span>
                          )}
                        </label>
                        <div className="relative">
                          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                            <Phone className="h-4 w-4 text-slate-400" />
                          </div>
                          <Input
                            id="biddalok-reset-mobile"
                            type="text"
                            required={requireMobileOnReset}
                            value={resetMobile}
                            onChange={(e) => onResetMobileChange(e.target.value)}
                            placeholder="01XXXXXXXXX"
                            className="pl-9 font-mono"
                          />
                        </div>
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="biddalok-new-password"
                        className="block text-xs font-semibold text-slate-700 mb-1"
                      >
                        {isBn
                          ? `নতুন পাসওয়ার্ড (কমপক্ষে ${toBengaliNumber(minPasswordLength)} অক্ষর)`
                          : `New Password (min ${minPasswordLength} chars)`}{' '}
                        <span className="text-indigo-600">*</span>
                      </label>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                          <Lock className="h-4 w-4 text-slate-400" />
                        </div>
                        <Input
                          id="biddalok-new-password"
                          type={isNewPasswordVisible ? 'text' : 'password'}
                          autoComplete="new-password"
                          required
                          minLength={minPasswordLength}
                          value={newPassword}
                          onChange={(e) => onNewPasswordChange(e.target.value)}
                          placeholder={
                            isBn
                              ? 'নতুন শক্তিশালী পাসওয়ার্ড লিখুন'
                              : 'Enter strong new password'
                          }
                          className="pl-10 pr-10"
                        />
                        <button
                          type="button"
                          onClick={() => setIsNewPasswordVisible((v) => !v)}
                          className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer"
                          aria-label={
                            isNewPasswordVisible
                              ? isBn
                                ? 'পাসওয়ার্ড লুকান'
                                : 'Hide password'
                              : isBn
                              ? 'পাসওয়ার্ড দেখুন'
                              : 'Show password'
                          }
                        >
                          {isNewPasswordVisible ? (
                            <EyeOff size={17} />
                          ) : (
                            <Eye size={17} />
                          )}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="biddalok-confirm-password"
                        className="block text-xs font-semibold text-slate-700 mb-1"
                      >
                        {isBn ? 'নতুন পাসওয়ার্ড পুনরায় লিখুন' : 'Confirm New Password'}{' '}
                        <span className="text-indigo-600">*</span>
                      </label>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                          <Lock className="h-4 w-4 text-slate-400" />
                        </div>
                        <Input
                          id="biddalok-confirm-password"
                          type={isNewPasswordVisible ? 'text' : 'password'}
                          autoComplete="new-password"
                          required
                          minLength={minPasswordLength}
                          value={confirmPassword}
                          onChange={(e) => onConfirmPasswordChange(e.target.value)}
                          placeholder={
                            isBn ? 'পাসওয়ার্ড নিশ্চিত করুন' : 'Re-enter new password'
                          }
                          className="pl-10"
                        />
                      </div>
                    </div>

                    <div className="pt-1">
                      <Button
                        type="submit"
                        disabled={isLoading}
                        className="w-full h-10.5 rounded-xl"
                      >
                        {isLoading
                          ? isBn
                            ? 'যাচাই ও সংরক্ষণ হচ্ছে...'
                            : 'Verifying & Updating...'
                          : isBn
                          ? 'পাসওয়ার্ড রিসেট করুন'
                          : 'Reset Password'}
                      </Button>
                    </div>
                  </form>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Bottom Security Footer */}
          <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between gap-2 text-[11px] text-slate-400">
            <span className="inline-flex items-center gap-1.5 text-slate-500">
              <ShieldCheck className="h-3.5 w-3.5 text-teal-600 shrink-0" />
              <span>
                {isBn
                  ? 'অফলাইন ও ডেস্কটপ সুরক্ষিত প্রমাণীকরণ'
                  : 'Offline-first encrypted authentication'}
              </span>
            </span>
            {!isWhiteLabel && (
              <span className="md:hidden font-medium text-slate-400">
                v{formattedVersion}
              </span>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
};

export default BiddalokSignInCard;

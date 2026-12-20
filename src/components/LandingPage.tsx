import React, { useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  Clock,
  HeartHandshake,
  Menu,
  Scale,
  ShieldCheck,
  Truck,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { ImpactStats, UserRole } from '../types';
import { GENERATED_IMAGES } from '../types';
import { Button, SafeImage } from './ui/Primitives';

interface LandingPageProps {
  impact: ImpactStats | null;
  onNavigateAuth: (mode: 'login' | 'register', role?: Exclude<UserRole, 'ADMIN'>) => void;
  onOpenImpact: () => void;
  onOpenAws: () => void;
}

const STEPS = [
  {
    number: '01',
    title: 'List surplus food with safety records',
    description:
      'Restaurants, hotels, caterers, and supermarkets publish available food lots with quantity, preparation time, storage condition, coordinates, and safe consumption deadline.',
    Icon: Clock,
  },
  {
    number: '02',
    title: 'Weighted matching identifies suitable NGOs',
    description:
      'Hard food-safety gates filter out expired or incompatible listings first, then a transparent five-factor formula scores distance, quantity fit, urgency, category, and remaining window.',
    Icon: Scale,
  },
  {
    number: '03',
    title: 'Single volunteer claims each pickup atomically',
    description:
      'Nearby volunteers claim open pickups through atomic reservation logic that prevents duplicate dispatches, then step through Accepted, Picked Up, and Delivered states.',
    Icon: Truck,
  },
  {
    number: '04',
    title: 'Verified receipt closes the loop',
    description:
      'Receiving shelters and kitchens confirm delivered food directly in their dashboard so verified meals are tracked separately from estimated or registered surplus.',
    Icon: ShieldCheck,
  },
];

const WEIGHTS = [
  { label: 'Distance suitability', weight: 25, detail: 'Haversine distance from real coordinates' },
  { label: 'Quantity compatibility', weight: 25, detail: 'Coverage ratio against remaining need' },
  { label: 'Recipient urgency', weight: 20, detail: 'Low, medium, high, or critical priority' },
  { label: 'Food compatibility', weight: 15, detail: 'Preferred categories & dietary rules' },
  { label: 'Time suitability', weight: 15, detail: 'Buffer remaining before safety deadline' },
];

const PARTNERS = [
  { name: 'Green Leaf Bistro & Catering', type: 'Restaurant donor · Indiranagar' },
  { name: 'Sunrise Artisan Bakery', type: 'Bakery donor · Koramangala' },
  { name: 'FreshMart Community Grocers', type: 'Supermarket donor · Jayanagar' },
  { name: 'Asha Community Shelter', type: 'Shelter & kitchen · Ulsoor' },
  { name: 'Hope Children’s Home', type: 'Orphanage · HSR Layout' },
  { name: 'Seva Street Kitchen', type: 'Community NGO · Shivajinagar' },
];

export function LandingPage({ impact, onNavigateAuth, onOpenImpact, onOpenAws }: LandingPageProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const verifiedMeals = impact?.verifiedMealsDelivered ?? 0;
  const registeredMeals = impact?.totalMealsRegistered ?? 0;
  const activeOrgs = (impact?.activeDonors ?? 0) + (impact?.participatingOrganizations ?? 0);
  const completedDeliveries = impact?.completedDeliveries ?? 0;

  return (
    <div className="min-h-screen bg-white text-[#1E293B]">
      {/* Top Bar Contract: Single-line Brand — Nav links — 1 Primary Action */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <a
            href="#home"
            className="text-lg font-bold tracking-tight text-[#15803D] font-display whitespace-nowrap shrink-0"
          >
            AAKSHAYAA
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a href="#home" className="hover:text-[#15803D] transition-colors whitespace-nowrap shrink-0">
              Home
            </a>
            <a href="#mission" className="hover:text-[#15803D] transition-colors whitespace-nowrap shrink-0">
              About
            </a>
            <a href="#how-it-works" className="hover:text-[#15803D] transition-colors whitespace-nowrap shrink-0">
              How It Works
            </a>
            <button
              type="button"
              onClick={onOpenImpact}
              className="hover:text-[#15803D] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Impact
            </button>
            <button
              type="button"
              onClick={() => onNavigateAuth('login')}
              className="hover:text-[#15803D] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Login
            </button>
          </nav>

          <div className="hidden md:flex items-center shrink-0">
            <Button onClick={() => onNavigateAuth('register', 'DONOR')}>Get Started</Button>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            className="md:hidden p-2 rounded-lg text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 bg-white px-4 py-4 flex flex-col gap-3 text-sm font-medium">
            <a href="#home" onClick={() => setMobileMenuOpen(false)} className="py-1.5 text-slate-700">
              Home
            </a>
            <a href="#mission" onClick={() => setMobileMenuOpen(false)} className="py-1.5 text-slate-700">
              About
            </a>
            <a href="#how-it-works" onClick={() => setMobileMenuOpen(false)} className="py-1.5 text-slate-700">
              How It Works
            </a>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenImpact();
              }}
              className="py-1.5 text-left text-slate-700 cursor-pointer"
            >
              Impact
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onNavigateAuth('login');
              }}
              className="py-1.5 text-left text-slate-700 cursor-pointer"
            >
              Login
            </button>
            <Button
              className="w-full mt-1"
              onClick={() => {
                setMobileMenuOpen(false);
                onNavigateAuth('register', 'DONOR');
              }}
            >
              Get Started
            </Button>
          </div>
        )}
      </header>

      <main>
        {/* 1. Hero Section */}
        <section id="home" className="bg-white border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
              <div className="lg:col-span-6 flex flex-col justify-center">
                <p className="text-sm font-medium text-[#15803D] mb-4">
                  Surplus Food. Meaningful Impact.
                </p>
                <h1 className="text-[clamp(2.35rem,4.4vw,3.65rem)] leading-[1.08] font-bold tracking-tight text-[#1E293B] font-display">
                  Don’t Waste Food. Share Hope.
                </h1>
                <p className="mt-5 text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
                  Connecting surplus food with communities in need through intelligent coordination and real-time redistribution.
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <Button size="lg" onClick={() => onNavigateAuth('register', 'DONOR')}>
                    Donate Food
                  </Button>
                  <Button
                    size="lg"
                    variant="outline"
                    onClick={() => onNavigateAuth('register', 'RECIPIENT')}
                  >
                    Find Food
                  </Button>
                  <Button
                    size="lg"
                    variant="ghost"
                    onClick={() => onNavigateAuth('register', 'VOLUNTEER')}
                  >
                    Become a Volunteer
                    <ArrowRight className="w-4 h-4" />
                  </Button>
                </div>

                <p className="mt-6 text-xs text-slate-500 leading-relaxed">
                  Role-based platform for restaurants, hotels, supermarkets, NGOs, shelters, and community volunteers.
                  {impact?.containsDemoData ? ' Currently displaying labeled demonstration records.' : ''}
                </p>
              </div>

              <div className="lg:col-span-6">
                <div className="h-full min-h-[280px] sm:min-h-[360px] rounded-2xl overflow-hidden border border-slate-200 bg-[#F8FAFC]">
                  <SafeImage
                    src={GENERATED_IMAGES.hero}
                    alt="Kitchen staff packing fresh surplus vegetarian meals into clean stainless steel and kraft containers"
                    className="w-full h-full object-cover"
                    fallbackTitle="Fresh surplus meals packed for redistribution"
                  />
                </div>
              </div>
            </div>

            {/* Full-width 4-column summary strip directly below hero split */}
            <div className="mt-12 pt-8 border-t border-slate-200 grid grid-cols-2 lg:grid-cols-4 gap-6">
              <div>
                <p className="text-xs font-medium text-slate-500">Verified meals delivered</p>
                <p className="mt-1 text-3xl font-bold tabular-nums text-[#15803D] font-display">
                  {verifiedMeals.toLocaleString()}
                </p>
                <p className="mt-1 text-xs text-slate-500">Confirmed by receiving organisations</p>
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500">Total meals registered</p>
                <p className="mt-1 text-3xl font-bold tabular-nums text-[#1E293B] font-display">
                  {registeredMeals.toLocaleString()}
                </p>
                <p className="mt-1 text-xs text-slate-500">Estimated from listed food lots</p>
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500">Active organisations</p>
                <p className="mt-1 text-3xl font-bold tabular-nums text-[#1E293B] font-display">
                  {activeOrgs.toLocaleString()}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {impact?.activeDonors ?? 0} donors · {impact?.participatingOrganizations ?? 0} NGOs
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500">Completed deliveries</p>
                <p className="mt-1 text-3xl font-bold tabular-nums text-[#B45309] font-display">
                  {completedDeliveries.toLocaleString()}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {impact?.activeVolunteers ?? 0} active volunteers available
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 2. How AAKSHAYAA Works */}
        <section id="how-it-works" className="bg-[#F8FAFC] border-b border-slate-200 py-16 lg:py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <p className="text-sm font-medium text-[#15803D]">How AAKSHAYAA Works</p>
              <h2 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-[#1E293B]">
                Structured coordination from surplus kitchen to dining hall
              </h2>
              <p className="mt-3 text-slate-600 text-sm sm:text-base leading-relaxed">
                Every donation moves through verified food-safety deadlines, transparent weighted scoring, atomic volunteer assignment, and recipient confirmation.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {STEPS.map((step) => (
                <div
                  key={step.number}
                  className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col gap-3"
                >
                  <div className="flex items-center justify-between text-slate-400">
                    <span className="text-sm font-mono font-medium text-[#15803D]">{step.number}.</span>
                    <step.Icon className="w-5 h-5 text-slate-500" />
                  </div>
                  <h3 className="text-base font-semibold text-[#1E293B] leading-snug">{step.title}</h3>
                  <p className="text-sm text-slate-600 leading-relaxed">{step.description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 3. Our Mission */}
        <section id="mission" className="bg-white border-b border-slate-200 py-16 lg:py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
              <div className="lg:col-span-5">
                <div className="h-full min-h-[260px] rounded-2xl overflow-hidden border border-slate-200 bg-[#F8FAFC]">
                  <SafeImage
                    src={GENERATED_IMAGES.mission}
                    alt="Volunteers sharing warm freshly prepared vegetarian meals with community members in a bright dining hall"
                    className="w-full h-full object-cover"
                    fallbackTitle="Community kitchen meal distribution"
                  />
                </div>
              </div>
              <div className="lg:col-span-7 flex flex-col justify-center">
                <p className="text-sm font-medium text-[#15803D]">Our Mission</p>
                <h2 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-[#1E293B]">
                  Turning avoidable food surplus into dignified, safe meals
                </h2>
                <p className="mt-4 text-slate-600 leading-relaxed text-sm sm:text-base max-w-2xl">
                  Every day, edible food prepared by restaurants, caterers, bakeries, and supermarkets goes unused simply because nearby shelters lack timely visibility and pickup coordination. AAKSHAYAA bridges that gap with verified handling windows, fair matching logic, and accountable delivery tracking.
                </p>
                <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-6 pt-6 border-t border-slate-200">
                  <div>
                    <h3 className="text-sm font-semibold text-[#1E293B]">Safety before redistribution</h3>
                    <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                      Every listing requires a preparation timestamp, storage condition, and safe consumption deadline. Overdue lots are locked automatically and excluded from matching.
                    </p>
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-[#1E293B]">Honest impact accounting</h3>
                    <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                      Registered surplus estimates are always kept separate from meals formally confirmed as received by NGOs and shelters.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 4. How Food Redistribution Works — Matching Formula */}
        <section className="bg-[#F8FAFC] border-b border-slate-200 py-16 lg:py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
              <div className="lg:col-span-5">
                <p className="text-sm font-medium text-[#15803D]">Intelligent Matching Engine</p>
                <h2 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-[#1E293B]">
                  Explainable weighted scoring with hard safety gates
                </h2>
                <p className="mt-4 text-sm sm:text-base text-slate-600 leading-relaxed">
                  Before any score is computed, expired lots, fully allocated inventory, strict dietary conflicts, and insufficient pickup windows are automatically disqualified.
                </p>
                <p className="mt-4 text-sm text-slate-600 leading-relaxed">
                  Remaining pairs are scored 0 to 100 across five transparent criteria using real Haversine distance whenever coordinates are supplied.
                </p>
              </div>

              <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
                <div className="flex flex-col divide-y divide-slate-100">
                  {WEIGHTS.map((w) => (
                    <div key={w.label} className="py-3.5 first:pt-0 last:pb-0 flex flex-col gap-2">
                      <div className="flex items-baseline justify-between gap-4">
                        <span className="text-sm font-semibold text-[#1E293B]">{w.label}</span>
                        <span className="text-sm font-mono font-medium text-[#15803D] tabular-nums">
                          {w.weight}% weight
                        </span>
                      </div>
                      <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#15803D] rounded-full"
                          style={{ width: `${w.weight * 3.6}%` }}
                        />
                      </div>
                      <p className="text-xs text-slate-500">{w.detail}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 5. Impact Statistics Preview */}
        <section className="bg-white border-b border-slate-200 py-16 lg:py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
              <div>
                <p className="text-sm font-medium text-[#15803D]">Impact Statistics</p>
                <h2 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-[#1E293B]">
                  Live redistribution ledger
                </h2>
                <p className="mt-2 text-sm text-slate-600">
                  {impact?.containsDemoData
                    ? 'Includes clearly marked demonstration records until replaced with live operational data.'
                    : 'Calculated directly from verified server records.'}
                </p>
              </div>
              <Button variant="outline" onClick={onOpenImpact}>
                <BarChart3 className="w-4 h-4" />
                Open Impact Dashboard
              </Button>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-6">
              <h3 className="text-sm font-semibold text-[#1E293B] mb-1">Meals registered vs. verified delivered by category</h3>
              <p className="text-xs text-slate-500 mb-6">
                Comparing estimated meal equivalents from listed surplus against deliveries confirmed by NGOs.
              </p>
              <div className="h-[260px] w-full">
                {impact && impact.categoryBreakdown.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={impact.categoryBreakdown} barGap={6}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                      <XAxis dataKey="category" tick={{ fontSize: 12, fill: '#475569' }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 12, fill: '#475569' }} axisLine={false} tickLine={false} />
                      <Tooltip
                        contentStyle={{
                          borderRadius: '8px',
                          border: '1px solid #E2E8F0',
                          boxShadow: '0 4px 12px rgba(15,23,42,0.06)',
                          fontSize: '12px',
                        }}
                      />
                      <Bar dataKey="registeredMeals" name="Estimated registered meals" fill="#CBD5E1" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="deliveredMeals" name="Verified delivered meals" fill="#15803D" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full flex items-center justify-center text-sm text-slate-500">
                    No category data recorded yet. Add a donation to populate analytics.
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* 6. Join Our Network */}
        <section className="bg-[#F8FAFC] border-b border-slate-200 py-16 lg:py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl mb-10">
              <p className="text-sm font-medium text-[#15803D]">Join Our Network</p>
              <h2 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-[#1E293B]">
                Choose how you participate
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-6">
                <div>
                  <HeartHandshake className="w-6 h-6 text-[#15803D] mb-4" />
                  <h3 className="text-lg font-semibold text-[#1E293B]">Food Donors</h3>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                    Restaurants, hotels, event caterers, bakeries, and grocers listing safe surplus lots and reviewing matched recipient requests.
                  </p>
                </div>
                <Button variant="primary" onClick={() => onNavigateAuth('register', 'DONOR')}>
                  Register as Donor
                </Button>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-6">
                <div>
                  <Scale className="w-6 h-6 text-[#15803D] mb-4" />
                  <h3 className="text-lg font-semibold text-[#1E293B]">NGOs & Shelters</h3>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                    Orphanages, shelters, and community kitchens posting requirements, inspecting match scores, and verifying received food.
                  </p>
                </div>
                <Button variant="outline" onClick={() => onNavigateAuth('register', 'RECIPIENT')}>
                  Register as Recipient
                </Button>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-6">
                <div>
                  <Truck className="w-6 h-6 text-[#B45309] mb-4" />
                  <h3 className="text-lg font-semibold text-[#1E293B]">Volunteers</h3>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                    Community drivers and coordinators claiming single pickup assignments, updating transit status, and completing safe hand-offs.
                  </p>
                </div>
                <Button variant="outline" onClick={() => onNavigateAuth('register', 'VOLUNTEER')}>
                  Become a Volunteer
                </Button>
              </div>
            </div>
          </div>
        </section>

        {/* 7. Partner Organisations */}
        <section className="bg-white border-b border-slate-200 py-14 lg:py-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 mb-8">
              <div>
                <h2 className="text-xl font-bold tracking-tight text-[#1E293B]">Partner Organisations</h2>
                <p className="text-xs text-slate-500 mt-1">
                  Sample network directory pre-loaded for local demonstration walkthroughs.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-5 border-t border-slate-200 pt-6">
              {PARTNERS.map((p) => (
                <div key={p.name} className="flex flex-col gap-0.5 py-1">
                  <span className="text-sm font-semibold text-[#1E293B]">{p.name}</span>
                  <span className="text-xs text-slate-500">{p.type}</span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* 8. Footer */}
      <footer className="bg-[#F8FAFC] py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8 pb-8 border-b border-slate-200">
            <div className="md:col-span-2">
              <p className="text-lg font-bold tracking-tight text-[#15803D] font-display">AAKSHAYAA</p>
              <p className="mt-1 text-sm text-slate-600">Surplus Food. Meaningful Impact.</p>
              <p className="mt-3 text-xs text-slate-500 max-w-md leading-relaxed">
                Architected for Amazon Cognito, DynamoDB, API Gateway, Lambda, S3, SNS, EventBridge, and Amplify, with a clearly separated Local Demonstration Mode when AWS credentials are unset.
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold text-[#1E293B] mb-3">Platform</p>
              <div className="flex flex-col gap-2 text-sm text-slate-600">
                <a href="#how-it-works" className="hover:text-[#15803D] transition-colors">
                  How It Works
                </a>
                <button type="button" onClick={onOpenImpact} className="text-left hover:text-[#15803D] transition-colors cursor-pointer">
                  Impact Statistics
                </button>
                <button type="button" onClick={onOpenAws} className="text-left hover:text-[#15803D] transition-colors cursor-pointer">
                  AWS Architecture & Status
                </button>
              </div>
            </div>
            <div>
              <p className="text-xs font-semibold text-[#1E293B] mb-3">Access</p>
              <div className="flex flex-col gap-2 text-sm text-slate-600">
                <button type="button" onClick={() => onNavigateAuth('login')} className="text-left hover:text-[#15803D] transition-colors cursor-pointer">
                  Sign In
                </button>
                <button type="button" onClick={() => onNavigateAuth('register', 'DONOR')} className="text-left hover:text-[#15803D] transition-colors cursor-pointer">
                  Donate Food
                </button>
                <button type="button" onClick={() => onNavigateAuth('register', 'RECIPIENT')} className="text-left hover:text-[#15803D] transition-colors cursor-pointer">
                  Find Food
                </button>
              </div>
            </div>
          </div>
          <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
            <span>© {new Date().getFullYear()} AAKSHAYAA Food Redistribution Platform</span>
            <span>All rights reserved · Food safety guidelines apply to every redistribution.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

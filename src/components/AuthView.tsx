import React, { useEffect, useState } from 'react';
import { ArrowLeft, KeyRound, ShieldCheck } from 'lucide-react';
import { api, setAuthToken } from '../services/api';
import {
  FOOD_CATEGORIES,
  LOCATION_PRESETS,
  type AdminStatus,
  type FoodCategory,
  type UserProfile,
  type UserRole,
} from '../types';
import { Button } from './ui/Primitives';

interface AuthViewProps {
  initialMode: 'login' | 'register';
  initialRole?: Exclude<UserRole, 'ADMIN'>;
  onSuccess: (user: UserProfile) => void;
  onBack: () => void;
}

export function AuthView({ initialMode, initialRole = 'DONOR', onSuccess, onBack }: AuthViewProps) {
  const [mode, setMode] = useState<'login' | 'register' | 'admin'>(initialMode);
  const [regRole, setRegRole] = useState<Exclude<UserRole, 'ADMIN'>>(initialRole);
  const [adminStatus, setAdminStatus] = useState<AdminStatus | null>(null);

  // Shared login / admin fields
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Admin setup fields
  const [adminEmail, setAdminEmail] = useState('admin@aakshayaa.org');
  const [adminPass, setAdminPass] = useState('');

  // Registration fields
  const [fullName, setFullName] = useState('');
  const [organizationName, setOrganizationName] = useState('');
  const [organizationType, setOrganizationType] = useState(
    initialRole === 'DONOR' ? 'Restaurant' : initialRole === 'RECIPIENT' ? 'NGO' : ''
  );
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState(LOCATION_PRESETS[0].address);
  const [lat, setLat] = useState<string>(String(LOCATION_PRESETS[0].lat));
  const [lng, setLng] = useState<string>(String(LOCATION_PRESETS[0].lng));
  const [foodRequirements, setFoodRequirements] = useState('');
  const [preferredCategories, setPreferredCategories] = useState<FoodCategory[]>(['Vegetarian']);
  const [strictVegetarian, setStrictVegetarian] = useState(true);
  const [availabilityWindow, setAvailabilityWindow] = useState('Daily 08:00 – 21:00');

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .getAdminStatus()
      .then(setAdminStatus)
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (regRole === 'DONOR') setOrganizationType('Restaurant');
    if (regRole === 'RECIPIENT') setOrganizationType('NGO');
  }, [regRole]);

  const applyPreset = (idx: string) => {
    const preset = LOCATION_PRESETS[Number(idx)];
    if (!preset) return;
    setAddress(preset.address);
    setLat(String(preset.lat));
    setLng(String(preset.lng));
  };

  const toggleCategory = (cat: FoodCategory) => {
    setPreferredCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await api.login(email, password);
      setAuthToken(res.token);
      onSuccess(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if ((regRole === 'DONOR' || regRole === 'RECIPIENT') && !organizationName.trim()) {
      setError('Organisation name is required.');
      return;
    }
    setBusy(true);
    try {
      const parsedLat = lat.trim() ? Number(lat) : undefined;
      const parsedLng = lng.trim() ? Number(lng) : undefined;
      const res = await api.register({
        role: regRole,
        email,
        password,
        fullName,
        organizationName: regRole === 'VOLUNTEER' ? undefined : organizationName,
        organizationType: regRole === 'VOLUNTEER' ? undefined : organizationType,
        phone,
        address,
        lat: Number.isFinite(parsedLat) ? parsedLat : undefined,
        lng: Number.isFinite(parsedLng) ? parsedLng : undefined,
        foodRequirements: regRole === 'RECIPIENT' ? foodRequirements : undefined,
        preferredCategories: regRole === 'RECIPIENT' ? preferredCategories : undefined,
        strictVegetarian: regRole === 'RECIPIENT' ? strictVegetarian : undefined,
        availabilityWindow: regRole === 'VOLUNTEER' ? availabilityWindow : undefined,
      });
      setAuthToken(res.token);
      onSuccess(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleAdminSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await api.setupAdmin(adminEmail, adminPass);
      setAuthToken(res.token);
      onSuccess(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Admin setup failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleDemoSignIn = async (role: Exclude<UserRole, 'ADMIN'>) => {
    setError(null);
    setBusy(true);
    try {
      const res = await api.demoSignIn(role);
      setAuthToken(res.token);
      onSuccess(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Demo sign-in unavailable.');
    } finally {
      setBusy(false);
    }
  };

  const inputClass =
    'w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#1E293B] placeholder:text-slate-400 focus:border-[#15803D] focus:outline-none focus:ring-2 focus:ring-[#15803D]/15';

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      <header className="bg-white border-b border-slate-200 px-4 sm:px-6 h-16 flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-[#15803D] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to home
        </button>
        <span className="text-lg font-bold tracking-tight text-[#15803D] font-display">AAKSHAYAA</span>
        <span className="text-xs text-slate-500 hidden sm:inline">Role-based access portal</span>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-2xl bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-sm">
          {/* Mode Tabs */}
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg mb-6">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`flex-1 py-2 text-sm font-medium rounded-md transition-colors cursor-pointer ${
                mode === 'login' ? 'bg-white text-[#1E293B] shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`flex-1 py-2 text-sm font-medium rounded-md transition-colors cursor-pointer ${
                mode === 'register' ? 'bg-white text-[#1E293B] shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Register Account
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('admin');
                setError(null);
              }}
              className={`flex-1 py-2 text-sm font-medium rounded-md transition-colors cursor-pointer ${
                mode === 'admin' ? 'bg-white text-[#1E293B] shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Admin Access
            </button>
          </div>

          {error && (
            <div className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
              {error}
            </div>
          )}

          {mode === 'login' && (
            <div className="space-y-6">
              <div>
                <h1 className="text-xl font-bold text-[#1E293B]">Sign in to AAKSHAYAA</h1>
                <p className="text-sm text-slate-500 mt-1">
                  Enter your email and password to open your role dashboard.
                </p>
              </div>

              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">Email address</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@organisation.org"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">Password</label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className={inputClass}
                  />
                </div>
                <Button type="submit" size="lg" className="w-full" disabled={busy}>
                  {busy ? 'Signing in…' : 'Sign In'}
                </Button>
              </form>

              {adminStatus?.demoModeEnabled !== false && (
                <div className="pt-6 border-t border-slate-200">
                  <p className="text-xs font-semibold text-[#1E293B] mb-1">
                    Demonstration Accounts (Local Evaluation Mode)
                  </p>
                  <p className="text-xs text-slate-500 mb-4">
                    Explore the live donor, recipient, or volunteer workflow instantly with pre-seeded sample records. Administrator access is never available through demo buttons.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <Button variant="outline" size="sm" disabled={busy} onClick={() => handleDemoSignIn('DONOR')}>
                      Demo Donor
                    </Button>
                    <Button variant="outline" size="sm" disabled={busy} onClick={() => handleDemoSignIn('RECIPIENT')}>
                      Demo Recipient / NGO
                    </Button>
                    <Button variant="outline" size="sm" disabled={busy} onClick={() => handleDemoSignIn('VOLUNTEER')}>
                      Demo Volunteer
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}

          {mode === 'register' && (
            <div className="space-y-5">
              <div>
                <h1 className="text-xl font-bold text-[#1E293B]">Create your account</h1>
                <p className="text-sm text-slate-500 mt-1">
                  Select your role below. Public registration is open for donors, recipients, and volunteers only.
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                {(['DONOR', 'RECIPIENT', 'VOLUNTEER'] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRegRole(r)}
                    className={`px-4 py-2 text-xs font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                      regRole === r
                        ? 'border-[#15803D] bg-[#F0FDF4] text-[#15803D]'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {r === 'DONOR' ? 'Food Donor' : r === 'RECIPIENT' ? 'Recipient / NGO' : 'Volunteer'}
                  </button>
                ))}
              </div>

              <form onSubmit={handleRegister} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {(regRole === 'DONOR' || regRole === 'RECIPIENT') && (
                  <>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        Organisation name
                      </label>
                      <input
                        type="text"
                        required
                        value={organizationName}
                        onChange={(e) => setOrganizationName(e.target.value)}
                        placeholder={regRole === 'DONOR' ? 'e.g., Annapurna Bistro' : 'e.g., Karuna Community Shelter'}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        Organisation type
                      </label>
                      <select
                        value={organizationType}
                        onChange={(e) => setOrganizationType(e.target.value)}
                        className={inputClass}
                      >
                        {regRole === 'DONOR' ? (
                          <>
                            <option value="Restaurant">Restaurant</option>
                            <option value="Hotel">Hotel</option>
                            <option value="Supermarket">Supermarket</option>
                            <option value="Bakery">Bakery</option>
                            <option value="Event Organiser">Event Organiser</option>
                            <option value="Catering Service">Catering Service</option>
                          </>
                        ) : (
                          <>
                            <option value="NGO">NGO</option>
                            <option value="Shelter & Community Kitchen">Shelter & Community Kitchen</option>
                            <option value="Orphanage">Orphanage</option>
                            <option value="Old Age Home">Old Age Home</option>
                            <option value="Community Center">Community Center</option>
                          </>
                        )}
                      </select>
                    </div>
                  </>
                )}

                <div className={regRole === 'VOLUNTEER' ? 'sm:col-span-2' : ''}>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    {regRole === 'VOLUNTEER' ? 'Full name' : 'Contact person'}
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Full name"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">Email address</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.org"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">Phone number</label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98450 00000"
                    className={inputClass}
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Password (minimum 8 characters)
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Create a secure password"
                    className={inputClass}
                  />
                </div>

                <div className="sm:col-span-2">
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-medium text-slate-700">Address / Location</label>
                    <select
                      onChange={(e) => applyPreset(e.target.value)}
                      defaultValue="0"
                      className="text-xs border border-slate-200 rounded px-2 py-1 text-slate-600 bg-white"
                    >
                      {LOCATION_PRESETS.map((p, i) => (
                        <option key={p.label} value={i}>
                          Preset: {p.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <input
                    type="text"
                    required
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Street address, locality, city"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">Latitude (for real distance)</label>
                  <input
                    type="number"
                    step="any"
                    value={lat}
                    onChange={(e) => setLat(e.target.value)}
                    placeholder="12.9716"
                    className={`${inputClass} font-mono`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">Longitude (for real distance)</label>
                  <input
                    type="number"
                    step="any"
                    value={lng}
                    onChange={(e) => setLng(e.target.value)}
                    placeholder="77.6412"
                    className={`${inputClass} font-mono`}
                  />
                </div>

                {regRole === 'RECIPIENT' && (
                  <>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        Food requirements & capacity notes
                      </label>
                      <textarea
                        rows={2}
                        value={foodRequirements}
                        onChange={(e) => setFoodRequirements(e.target.value)}
                        placeholder="e.g., Daily cooked vegetarian meals for 80 residents."
                        className={inputClass}
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <span className="block text-xs font-medium text-slate-700 mb-2">Preferred food categories</span>
                      <div className="flex flex-wrap gap-2">
                        {FOOD_CATEGORIES.map((cat) => (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => toggleCategory(cat)}
                            className={`px-3 py-1.5 text-xs rounded-md border cursor-pointer transition-colors ${
                              preferredCategories.includes(cat)
                                ? 'bg-[#F0FDF4] border-[#15803D] text-[#15803D] font-medium'
                                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                            }`}
                          >
                            {cat}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="sm:col-span-2 flex items-center gap-2">
                      <input
                        id="strictVeg"
                        type="checkbox"
                        checked={strictVegetarian}
                        onChange={(e) => setStrictVegetarian(e.target.checked)}
                        className="w-4 h-4 accent-[#15803D]"
                      />
                      <label htmlFor="strictVeg" className="text-sm text-slate-700">
                        Strict vegetarian requirement (automatically blocks non-vegetarian matches)
                      </label>
                    </div>
                  </>
                )}

                {regRole === 'VOLUNTEER' && (
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">Availability window</label>
                    <input
                      type="text"
                      value={availabilityWindow}
                      onChange={(e) => setAvailabilityWindow(e.target.value)}
                      placeholder="e.g., Weekdays 10:00 – 19:00"
                      className={inputClass}
                    />
                  </div>
                )}

                <div className="sm:col-span-2 pt-2">
                  <Button type="submit" size="lg" className="w-full" disabled={busy}>
                    {busy ? 'Creating account…' : `Create ${regRole === 'DONOR' ? 'Donor' : regRole === 'RECIPIENT' ? 'Recipient' : 'Volunteer'} Account`}
                  </Button>
                </div>
              </form>
            </div>
          )}

          {mode === 'admin' && (
            <div className="space-y-5">
              <div className="flex items-start gap-3">
                <ShieldCheck className="w-6 h-6 text-[#15803D] mt-0.5 shrink-0" />
                <div>
                  <h1 className="text-xl font-bold text-[#1E293B]">Restricted Administrator Access</h1>
                  <p className="text-sm text-slate-500 mt-1">
                    Public registration as an administrator is never permitted.
                  </p>
                </div>
              </div>

              {adminStatus && !adminStatus.configured ? (
                <form onSubmit={handleAdminSetup} className="space-y-4 pt-2">
                  <div className="rounded-lg border border-amber-200 bg-[#FFFBEB] px-4 py-3 text-xs text-[#92400E] leading-relaxed">
                    <strong>First-run administrator setup:</strong> No administrator passcode is configured yet in the server environment. Claim administrator ownership below to lock access securely, or set <span className="font-mono">AAKSHAYAA_ADMIN_PASSCODE</span> in your server secrets.
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">Administrator email</label>
                    <input
                      type="email"
                      required
                      value={adminEmail}
                      onChange={(e) => setAdminEmail(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Choose administrator passcode (minimum 10 characters)
                    </label>
                    <input
                      type="password"
                      required
                      minLength={10}
                      value={adminPass}
                      onChange={(e) => setAdminPass(e.target.value)}
                      placeholder="Create a strong passcode"
                      className={inputClass}
                    />
                  </div>
                  <Button type="submit" size="lg" className="w-full" disabled={busy}>
                    <KeyRound className="w-4 h-4" />
                    {busy ? 'Configuring…' : 'Claim Administrator Access'}
                  </Button>
                </form>
              ) : (
                <form onSubmit={handleLogin} className="space-y-4 pt-2">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">Administrator email</label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={adminStatus?.adminEmailHint || 'admin@aakshayaa.org'}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">Passcode / Password</label>
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter administrator passcode"
                      className={inputClass}
                    />
                  </div>
                  <Button type="submit" size="lg" className="w-full" disabled={busy}>
                    {busy ? 'Verifying…' : 'Sign In as Administrator'}
                  </Button>
                </form>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

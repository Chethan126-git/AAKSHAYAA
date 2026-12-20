export type UserRole = 'DONOR' | 'RECIPIENT' | 'VOLUNTEER' | 'ADMIN';

export type FoodCategory =
  | 'Vegetarian'
  | 'Non-vegetarian'
  | 'Bakery'
  | 'Fruits'
  | 'Vegetables'
  | 'Packaged food'
  | 'Other';

export type QuantityUnit = 'meals' | 'kg' | 'packs' | 'trays' | 'crates';

export type StorageCondition =
  | 'Hot holding (>= 60°C)'
  | 'Refrigerated (0–4°C)'
  | 'Ambient / Room temperature'
  | 'Frozen (<= -18°C)'
  | 'Vacuum sealed / Packaged';

export type DonationStatus =
  | 'AVAILABLE'
  | 'PARTIALLY_ALLOCATED'
  | 'FULLY_ALLOCATED'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'EXPIRED';

export type SafetyStatus = 'SAFE' | 'APPROACHING_DEADLINE' | 'CRITICAL' | 'EXPIRED';
export type UrgencyLevel = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
export type AllocationStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'CANCELLED' | 'COMPLETED';
export type DeliveryStatus = 'AVAILABLE' | 'ACCEPTED' | 'PICKED_UP' | 'DELIVERED' | 'CONFIRMED' | 'CANCELLED';
export type VolunteerAvailability = 'AVAILABLE' | 'BUSY' | 'OFFLINE';

export interface GeoCoordinates {
  lat: number;
  lng: number;
}

export interface UserProfile {
  id: string;
  email: string;
  role: UserRole;
  fullName: string;
  organizationName?: string;
  organizationType?: string;
  phone: string;
  address: string;
  coordinates?: GeoCoordinates;
  foodRequirements?: string;
  preferredCategories?: FoodCategory[];
  strictVegetarian?: boolean;
  availability?: VolunteerAvailability;
  availabilityWindow?: string;
  verified: boolean;
  suspended: boolean;
  isDemoData: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Donation {
  id: string;
  donorId: string;
  donorName: string;
  foodName: string;
  category: FoodCategory;
  description: string;
  quantity: number;
  remainingQuantity: number;
  unit: QuantityUnit;
  estimatedMeals: number;
  preparationTime: string;
  safeConsumptionDeadline: string;
  storageCondition: StorageCondition;
  pickupAddress: string;
  coordinates?: GeoCoordinates;
  imageUrl?: string;
  handlingNotes?: string;
  status: DonationStatus;
  safetyStatus: SafetyStatus;
  isDemoData: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface RecipientRequest {
  id: string;
  recipientId: string;
  recipientName: string;
  organizationType?: string;
  requiredQuantity: number;
  fulfilledQuantity: number;
  unit: QuantityUnit;
  preferredCategories: FoodCategory[];
  strictVegetarian: boolean;
  urgency: UrgencyLevel;
  requiredBy: string;
  address: string;
  coordinates?: GeoCoordinates;
  notes?: string;
  status: 'OPEN' | 'PARTIALLY_FULFILLED' | 'FULFILLED' | 'CANCELLED';
  isDemoData: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface MatchScoreBreakdown {
  distanceScore: number;
  quantityScore: number;
  urgencyScore: number;
  foodCompatibilityScore: number;
  timeSuitabilityScore: number;
}

export interface MatchResult {
  donationId: string;
  requestId: string;
  donorName: string;
  recipientName: string;
  foodName: string;
  category: FoodCategory;
  availableQuantity: number;
  requestedQuantity: number;
  unit: QuantityUnit;
  distanceKm: number | null;
  preparationTime: string;
  safeConsumptionDeadline: string;
  safetyStatus: SafetyStatus;
  urgency: UrgencyLevel;
  totalScore: number;
  breakdown: MatchScoreBreakdown;
  explanation: string[];
  eligible: boolean;
  disqualificationReason?: string;
}

export interface Allocation {
  id: string;
  donationId: string;
  requestId: string;
  donorId: string;
  donorName: string;
  recipientId: string;
  recipientName: string;
  foodName: string;
  category: FoodCategory;
  allocatedQuantity: number;
  unit: QuantityUnit;
  estimatedMeals: number;
  matchScore: number;
  distanceKm: number | null;
  initiatedBy: 'DONOR' | 'RECIPIENT';
  status: AllocationStatus;
  deliveryId?: string;
  isDemoData: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Delivery {
  id: string;
  allocationId: string;
  donationId: string;
  donorId: string;
  donorName: string;
  recipientId: string;
  recipientName: string;
  volunteerId?: string;
  volunteerName?: string;
  foodName: string;
  category: FoodCategory;
  quantity: number;
  unit: QuantityUnit;
  estimatedMeals: number;
  pickupAddress: string;
  pickupCoordinates?: GeoCoordinates;
  recipientAddress: string;
  recipientCoordinates?: GeoCoordinates;
  distanceKm: number | null;
  safeConsumptionDeadline: string;
  instructions: string;
  status: DeliveryStatus;
  volunteerConfirmedAt?: string;
  recipientConfirmedAt?: string;
  pickedUpAt?: string;
  deliveredAt?: string;
  version: number;
  isDemoData: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AppNotification {
  id: string;
  channel: 'SNS_CONTRACT' | 'EVENTBRIDGE_SAFETY' | 'SYSTEM';
  severity: 'INFO' | 'WARNING' | 'CRITICAL' | 'SUCCESS';
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
}

export interface Complaint {
  id: string;
  reporterId: string;
  reporterName: string;
  reporterRole: UserRole;
  subject: string;
  description: string;
  relatedDonationId?: string;
  status: 'OPEN' | 'IN_REVIEW' | 'RESOLVED';
  resolutionNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ImpactStats {
  totalMealsRegistered: number;
  verifiedMealsDelivered: number;
  estimatedMealsInTransitOrDelivered: number;
  successfulDonations: number;
  availableDonations: number;
  expiredDonations: number;
  activeDonors: number;
  participatingOrganizations: number;
  activeVolunteers: number;
  completedDeliveries: number;
  categoryBreakdown: Array<{
    category: string;
    registeredMeals: number;
    deliveredMeals: number;
    donations: number;
  }>;
  trendSeries: Array<{
    day: string;
    registeredMeals: number;
    verifiedMeals: number;
  }>;
  containsDemoData: boolean;
  lastSafetyScanAt: string | null;
}

export interface AwsServiceStatus {
  service: string;
  role: string;
  mode: 'configured' | 'local_demo';
  requiredEnv: string[];
  missingEnv: string[];
  resource?: string;
}

export interface AwsStatusReport {
  overallMode: 'hybrid' | 'live_aws' | 'local_demo';
  region: string | null;
  services: AwsServiceStatus[];
}

export interface AdminStatus {
  configured: boolean;
  source: 'env' | 'claimed' | 'unclaimed';
  adminEmailHint: string | null;
  demoModeEnabled: boolean;
}

export interface AdminAnalytics {
  totals: {
    totalUsers: number;
    donors: number;
    ngos: number;
    activeVolunteers: number;
    totalDonations: number;
    successfulDeliveries: number;
    verifiedMealsDelivered: number;
    totalMealsRegistered: number;
    pendingVerifications: number;
    expiredDonations: number;
    openComplaints: number;
  };
  lastSafetyScanAt: string | null;
  aws: AwsStatusReport;
}

export const FOOD_CATEGORIES: FoodCategory[] = [
  'Vegetarian',
  'Non-vegetarian',
  'Bakery',
  'Fruits',
  'Vegetables',
  'Packaged food',
  'Other',
];

export const QUANTITY_UNITS: QuantityUnit[] = ['meals', 'kg', 'packs', 'trays', 'crates'];

export const STORAGE_CONDITIONS: StorageCondition[] = [
  'Hot holding (>= 60°C)',
  'Refrigerated (0–4°C)',
  'Ambient / Room temperature',
  'Frozen (<= -18°C)',
  'Vacuum sealed / Packaged',
];

export const LOCATION_PRESETS: Array<{ label: string; address: string; lat: number; lng: number }> = [
  { label: 'Indiranagar, Bengaluru', address: 'Indiranagar 100 Feet Road, Bengaluru 560038', lat: 12.9716, lng: 77.6412 },
  { label: 'Ulsoor, Bengaluru', address: 'Ulsoor Lake Road, Bengaluru 560042', lat: 12.9817, lng: 77.6284 },
  { label: 'Koramangala, Bengaluru', address: 'Koramangala 4th Block, Bengaluru 560034', lat: 12.9352, lng: 77.6245 },
  { label: 'Jayanagar, Bengaluru', address: 'Jayanagar 3rd Block, Bengaluru 560011', lat: 12.9299, lng: 77.5838 },
  { label: 'HSR Layout, Bengaluru', address: 'HSR Layout Sector 2, Bengaluru 560102', lat: 12.9121, lng: 77.6446 },
  { label: 'Shivajinagar, Bengaluru', address: 'Shivajinagar Market Lane, Bengaluru 560051', lat: 12.9857, lng: 77.6057 },
];

export const GENERATED_IMAGES = {
  hero: '/src/assets/images/hero_food_rescue_1797669213025.jpg',
  mission: '/src/assets/images/mission_community_kitchen_1797669212759.jpg',
  vegMeals: '/src/assets/images/food_veg_meals_1797669210826.jpg',
  bakery: '/src/assets/images/food_bakery_surplus_1797669210874.jpg',
  produce: '/src/assets/images/food_produce_crates_1797669214877.jpg',
  volunteer: '/src/assets/images/volunteer_pickup_1797669215305.jpg',
};

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function formatTimeRemaining(deadlineIso: string): string {
  const ms = new Date(deadlineIso).getTime() - Date.now();
  if (!Number.isFinite(ms)) return 'Invalid date';
  if (ms <= 0) return 'Expired';
  const totalMins = Math.floor(ms / 60000);
  const hours = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  if (hours >= 24) {
    const days = Math.floor(hours / 24);
    return `${days}d ${hours % 24}h left`;
  }
  if (hours > 0) return `${hours}h ${mins}m left`;
  return `${mins}m left`;
}

export function categoryFallbackImage(category: FoodCategory): string {
  if (category === 'Bakery') return GENERATED_IMAGES.bakery;
  if (category === 'Fruits' || category === 'Vegetables') return GENERATED_IMAGES.produce;
  return GENERATED_IMAGES.vegMeals;
}

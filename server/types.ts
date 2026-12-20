import { z } from 'zod';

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

export type AllocationStatus =
  | 'PENDING'
  | 'ACCEPTED'
  | 'REJECTED'
  | 'CANCELLED'
  | 'COMPLETED';

export type DeliveryStatus =
  | 'AVAILABLE'
  | 'ACCEPTED'
  | 'PICKED_UP'
  | 'DELIVERED'
  | 'CONFIRMED'
  | 'CANCELLED';

export type VolunteerAvailability = 'AVAILABLE' | 'BUSY' | 'OFFLINE';

export interface GeoCoordinates {
  lat: number;
  lng: number;
}

export interface UserRecord {
  id: string;
  email: string;
  passwordHash: string;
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

export type PublicUser = Omit<UserRecord, 'passwordHash'>;

export interface DonationRecord {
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

export interface RecipientRequestRecord {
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

export interface AllocationRecord {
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

export interface DeliveryRecord {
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

export interface NotificationRecord {
  id: string;
  userId?: string;
  roleTarget?: UserRole | 'ALL';
  channel: 'SNS_CONTRACT' | 'EVENTBRIDGE_SAFETY' | 'SYSTEM';
  severity: 'INFO' | 'WARNING' | 'CRITICAL' | 'SUCCESS';
  title: string;
  message: string;
  readBy: string[];
  createdAt: string;
}

export interface ComplaintRecord {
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

export interface AdminConfigRecord {
  adminPasswordHash?: string;
  adminEmail?: string;
  claimedAt?: string;
  lastSafetyScanAt?: string;
}

export interface DatabaseSchema {
  users: UserRecord[];
  donations: DonationRecord[];
  requests: RecipientRequestRecord[];
  allocations: AllocationRecord[];
  deliveries: DeliveryRecord[];
  notifications: NotificationRecord[];
  complaints: ComplaintRecord[];
  adminConfig: AdminConfigRecord;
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

export const registerSchema = z.object({
  role: z.enum(['DONOR', 'RECIPIENT', 'VOLUNTEER']),
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
  fullName: z.string().trim().min(2, 'Enter a full name / contact person').max(120),
  organizationName: z.string().trim().max(160).optional(),
  organizationType: z.string().trim().max(80).optional(),
  phone: z.string().trim().min(7, 'Enter a valid phone number').max(30),
  address: z.string().trim().min(4, 'Enter a valid address or location').max(300),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
  foodRequirements: z.string().trim().max(400).optional(),
  preferredCategories: z
    .array(z.enum(['Vegetarian', 'Non-vegetarian', 'Bakery', 'Fruits', 'Vegetables', 'Packaged food', 'Other']))
    .optional(),
  strictVegetarian: z.boolean().optional(),
  availabilityWindow: z.string().trim().max(120).optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(1, 'Enter your password').max(128),
});

export const adminSetupSchema = z.object({
  email: z.string().trim().email('Enter a valid administrator email'),
  password: z.string().min(10, 'Administrator passcode must be at least 10 characters').max(128),
});

export const donationCreateSchema = z.object({
  foodName: z.string().trim().min(2, 'Enter a food name').max(120),
  category: z.enum(['Vegetarian', 'Non-vegetarian', 'Bakery', 'Fruits', 'Vegetables', 'Packaged food', 'Other']),
  description: z.string().trim().min(5, 'Add a brief food description').max(600),
  quantity: z.number().positive('Quantity must be greater than zero').max(50000),
  unit: z.enum(['meals', 'kg', 'packs', 'trays', 'crates']),
  preparationTime: z.string().min(1, 'Select preparation date and time'),
  safeConsumptionDeadline: z.string().min(1, 'Select safe consumption deadline'),
  storageCondition: z.enum([
    'Hot holding (>= 60°C)',
    'Refrigerated (0–4°C)',
    'Ambient / Room temperature',
    'Frozen (<= -18°C)',
    'Vacuum sealed / Packaged',
  ]),
  pickupAddress: z.string().trim().min(4, 'Enter the pickup address').max(300),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
  imageUrl: z.string().trim().max(500).optional(),
  handlingNotes: z.string().trim().max(400).optional(),
});

export const donationUpdateSchema = donationCreateSchema.partial();

export const requestCreateSchema = z.object({
  requiredQuantity: z.number().positive('Required quantity must be positive').max(50000),
  unit: z.enum(['meals', 'kg', 'packs', 'trays', 'crates']),
  preferredCategories: z
    .array(z.enum(['Vegetarian', 'Non-vegetarian', 'Bakery', 'Fruits', 'Vegetables', 'Packaged food', 'Other']))
    .min(1, 'Select at least one preferred category'),
  strictVegetarian: z.boolean().default(false),
  urgency: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']),
  requiredBy: z.string().min(1, 'Select required delivery time'),
  address: z.string().trim().min(4, 'Enter delivery location').max(300),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
  notes: z.string().trim().max(400).optional(),
});

export const allocationCreateSchema = z.object({
  donationId: z.string().min(1),
  requestId: z.string().min(1),
  allocatedQuantity: z.number().positive('Allocation quantity must be positive').max(50000),
});

export const complaintCreateSchema = z.object({
  subject: z.string().trim().min(3, 'Enter a brief subject').max(140),
  description: z.string().trim().min(8, 'Describe the issue').max(800),
  relatedDonationId: z.string().trim().max(80).optional(),
});

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { DatabaseSchema, NotificationRecord } from './types.ts';
import { computeSafetyStatus } from './matchingEngine.ts';

const DATA_DIR = path.resolve(process.env.AAKSHAYAA_DATA_DIR || './data');
const STORE_PATH = path.join(DATA_DIR, 'aakshayaa-store.json');

export function genId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(6).toString('hex')}`;
}

function isoHoursFromNow(hours: number): string {
  return new Date(Date.now() + hours * 3600000).toISOString();
}

function isoHoursAgo(hours: number): string {
  return new Date(Date.now() - hours * 3600000).toISOString();
}

/**
 * Generates clean, clearly labeled demonstration records for immediate evaluation.
 * Notice: NO hardcoded admin passwords are created here. Admin access requires either
 * AAKSHAYAA_ADMIN_PASSCODE env var or completing the one-time Admin Setup form.
 */
export function buildInitialDemoState(): DatabaseSchema {
  const createdAt = isoHoursAgo(48);

  const donor1Id = 'usr_donor_greenleaf';
  const donor2Id = 'usr_donor_sunrise';
  const donor3Id = 'usr_donor_freshmart';
  const recipient1Id = 'usr_rec_asha';
  const recipient2Id = 'usr_rec_hope';
  const recipient3Id = 'usr_rec_seva';
  const volunteer1Id = 'usr_vol_prashanth';
  const volunteer2Id = 'usr_vol_meera';

  // Non-usable placeholder hash for seeded demo accounts (quick demo sign-in uses /api/auth/demo-session).
  const demoLockedHash = `demo_only:${crypto.randomBytes(24).toString('hex')}`;

  return {
    users: [
      {
        id: donor1Id,
        email: 'kitchen@greenleafbistro.example',
        passwordHash: demoLockedHash,
        role: 'DONOR',
        fullName: 'Arjun Nair',
        organizationName: 'Green Leaf Bistro & Catering',
        organizationType: 'Restaurant',
        phone: '+91 98450 11201',
        address: '14 Indiranagar 100 Feet Road, Bengaluru 560038',
        coordinates: { lat: 12.9716, lng: 77.6412 },
        verified: true,
        suspended: false,
        isDemoData: true,
        createdAt,
        updatedAt: createdAt,
      },
      {
        id: donor2Id,
        email: 'ops@sunrisebakery.example',
        passwordHash: demoLockedHash,
        role: 'DONOR',
        fullName: 'Kavita Rao',
        organizationName: 'Sunrise Artisan Bakery',
        organizationType: 'Bakery',
        phone: '+91 98450 11202',
        address: '88 Koramangala 4th Block, Bengaluru 560034',
        coordinates: { lat: 12.9352, lng: 77.6245 },
        verified: true,
        suspended: false,
        isDemoData: true,
        createdAt,
        updatedAt: createdAt,
      },
      {
        id: donor3Id,
        email: 'logistics@freshmart.example',
        passwordHash: demoLockedHash,
        role: 'DONOR',
        fullName: 'Rohan Kulkarni',
        organizationName: 'FreshMart Community Grocers',
        organizationType: 'Supermarket',
        phone: '+91 98450 11203',
        address: '22 Jayanagar 3rd Block, Bengaluru 560011',
        coordinates: { lat: 12.9299, lng: 77.5838 },
        verified: false,
        suspended: false,
        isDemoData: true,
        createdAt,
        updatedAt: createdAt,
      },
      {
        id: recipient1Id,
        email: 'coordinator@ashashelter.example',
        passwordHash: demoLockedHash,
        role: 'RECIPIENT',
        fullName: 'Lakshmi Devi',
        organizationName: 'Asha Community Shelter',
        organizationType: 'Shelter & Community Kitchen',
        phone: '+91 98450 22301',
        address: '5 Ulsoor Lake Road, Bengaluru 560042',
        coordinates: { lat: 12.9817, lng: 77.6284 },
        foodRequirements: 'Daily cooked vegetarian meals for 80–120 residents and senior citizens.',
        preferredCategories: ['Vegetarian', 'Bakery', 'Fruits', 'Vegetables'],
        strictVegetarian: true,
        verified: true,
        suspended: false,
        isDemoData: true,
        createdAt,
        updatedAt: createdAt,
      },
      {
        id: recipient2Id,
        email: 'care@hopehome.example',
        passwordHash: demoLockedHash,
        role: 'RECIPIENT',
        fullName: 'Samuel Thomas',
        organizationName: 'Hope Children’s Home',
        organizationType: 'Orphanage',
        phone: '+91 98450 22302',
        address: '41 HSR Layout Sector 2, Bengaluru 560102',
        coordinates: { lat: 12.9121, lng: 77.6446 },
        foodRequirements: 'Wholesome breakfast bakery packs, fruits, and cooked meals.',
        preferredCategories: ['Vegetarian', 'Bakery', 'Fruits', 'Packaged food'],
        strictVegetarian: false,
        verified: true,
        suspended: false,
        isDemoData: true,
        createdAt,
        updatedAt: createdAt,
      },
      {
        id: recipient3Id,
        email: 'intake@sevakitchen.example',
        passwordHash: demoLockedHash,
        role: 'RECIPIENT',
        fullName: 'Deepak Menon',
        organizationName: 'Seva Street Kitchen',
        organizationType: 'NGO',
        phone: '+91 98450 22303',
        address: '19 Shivajinagar Market Lane, Bengaluru 560051',
        coordinates: { lat: 12.9857, lng: 77.6057 },
        foodRequirements: 'Fresh produce crates and sealed vegetarian meal boxes.',
        preferredCategories: ['Vegetarian', 'Vegetables', 'Fruits', 'Packaged food'],
        strictVegetarian: true,
        verified: false,
        suspended: false,
        isDemoData: true,
        createdAt,
        updatedAt: createdAt,
      },
      {
        id: volunteer1Id,
        email: 'prashanth@volunteer.example',
        passwordHash: demoLockedHash,
        role: 'VOLUNTEER',
        fullName: 'Prashanth Kumar',
        phone: '+91 98450 33401',
        address: 'Domlur Layout, Bengaluru 560071',
        coordinates: { lat: 12.9609, lng: 77.6387 },
        availability: 'AVAILABLE',
        availabilityWindow: 'Daily 08:00 – 21:00',
        verified: true,
        suspended: false,
        isDemoData: true,
        createdAt,
        updatedAt: createdAt,
      },
      {
        id: volunteer2Id,
        email: 'meera@volunteer.example',
        passwordHash: demoLockedHash,
        role: 'VOLUNTEER',
        fullName: 'Meera Iyer',
        phone: '+91 98450 33402',
        address: 'Malleswaram 8th Cross, Bengaluru 560003',
        coordinates: { lat: 13.0031, lng: 77.5643 },
        availability: 'AVAILABLE',
        availabilityWindow: 'Weekdays 10:00 – 19:00',
        verified: true,
        suspended: false,
        isDemoData: true,
        createdAt,
        updatedAt: createdAt,
      },
    ],
    donations: [
      {
        id: 'don_veg_100',
        donorId: donor1Id,
        donorName: 'Green Leaf Bistro & Catering',
        foodName: 'Fresh Vegetarian Thali Meals',
        category: 'Vegetarian',
        description:
          'Prepared basmati rice, yellow lentil dal, seasonal vegetable sabzi, and whole wheat chapatis from today’s corporate lunch catering.',
        quantity: 100,
        remainingQuantity: 100,
        unit: 'meals',
        estimatedMeals: 100,
        preparationTime: isoHoursAgo(1),
        safeConsumptionDeadline: isoHoursFromNow(5),
        storageCondition: 'Hot holding (>= 60°C)',
        pickupAddress: '14 Indiranagar 100 Feet Road, Bengaluru 560038',
        coordinates: { lat: 12.9716, lng: 77.6412 },
        imageUrl: '/src/assets/images/food_veg_meals_1797669210826.jpg',
        handlingNotes: 'Keep sealed in stainless steel insulated containers until serving.',
        status: 'AVAILABLE',
        safetyStatus: 'SAFE',
        isDemoData: true,
        createdAt: isoHoursAgo(1),
        updatedAt: isoHoursAgo(1),
      },
      {
        id: 'don_bakery_40',
        donorId: donor2Id,
        donorName: 'Sunrise Artisan Bakery',
        foodName: 'Morning Artisan Bread & Whole Wheat Rolls',
        category: 'Bakery',
        description:
          'Unopened morning batch of sourdough loaves, whole wheat dinner rolls, and soft buns packed inside clean wooden crates.',
        quantity: 40,
        remainingQuantity: 40,
        unit: 'packs',
        estimatedMeals: 80,
        preparationTime: isoHoursAgo(3),
        safeConsumptionDeadline: isoHoursFromNow(18),
        storageCondition: 'Ambient / Room temperature',
        pickupAddress: '88 Koramangala 4th Block, Bengaluru 560034',
        coordinates: { lat: 12.9352, lng: 77.6245 },
        imageUrl: '/src/assets/images/food_bakery_surplus_1797669210874.jpg',
        handlingNotes: 'Store dry away from direct sunlight.',
        status: 'AVAILABLE',
        safetyStatus: 'SAFE',
        isDemoData: true,
        createdAt: isoHoursAgo(2.5),
        updatedAt: isoHoursAgo(2.5),
      },
      {
        id: 'don_produce_12',
        donorId: donor3Id,
        donorName: 'FreshMart Community Grocers',
        foodName: 'Sorted Seasonal Fruits & Fresh Greens',
        category: 'Fruits',
        description:
          'Crisp apples, ripe tomatoes, carrots, leafy greens, and bananas surplus from morning quality grading.',
        quantity: 12,
        remainingQuantity: 12,
        unit: 'crates',
        estimatedMeals: 180,
        preparationTime: isoHoursAgo(2),
        safeConsumptionDeadline: isoHoursFromNow(1.2),
        storageCondition: 'Refrigerated (0–4°C)',
        pickupAddress: '22 Jayanagar 3rd Block, Bengaluru 560011',
        coordinates: { lat: 12.9299, lng: 77.5838 },
        imageUrl: '/src/assets/images/food_produce_crates_1797669214877.jpg',
        handlingNotes: 'Prioritize pickup within 60 minutes to maintain freshness.',
        status: 'AVAILABLE',
        safetyStatus: computeSafetyStatus(isoHoursFromNow(1.2)),
        isDemoData: true,
        createdAt: isoHoursAgo(2),
        updatedAt: isoHoursAgo(2),
      },
      {
        id: 'don_completed_65',
        donorId: donor1Id,
        donorName: 'Green Leaf Bistro & Catering',
        foodName: 'Vegetable Pulao & Raita Catering Trays',
        category: 'Vegetarian',
        description: 'Yesterday evening banquet surplus successfully redistributed to Asha Community Shelter.',
        quantity: 65,
        remainingQuantity: 0,
        unit: 'meals',
        estimatedMeals: 65,
        preparationTime: isoHoursAgo(26),
        safeConsumptionDeadline: isoHoursAgo(20),
        storageCondition: 'Hot holding (>= 60°C)',
        pickupAddress: '14 Indiranagar 100 Feet Road, Bengaluru 560038',
        coordinates: { lat: 12.9716, lng: 77.6412 },
        imageUrl: '/src/assets/images/food_veg_meals_1797669210826.jpg',
        status: 'COMPLETED',
        safetyStatus: 'SAFE',
        isDemoData: true,
        createdAt: isoHoursAgo(26),
        updatedAt: isoHoursAgo(22),
      },
      {
        id: 'don_completed_30',
        donorId: donor2Id,
        donorName: 'Sunrise Artisan Bakery',
        foodName: 'Assorted Breakfast Buns & Loaves',
        category: 'Bakery',
        description: 'Delivered to Hope Children’s Home for morning nutrition program.',
        quantity: 30,
        remainingQuantity: 0,
        unit: 'packs',
        estimatedMeals: 60,
        preparationTime: isoHoursAgo(50),
        safeConsumptionDeadline: isoHoursAgo(34),
        storageCondition: 'Ambient / Room temperature',
        pickupAddress: '88 Koramangala 4th Block, Bengaluru 560034',
        coordinates: { lat: 12.9352, lng: 77.6245 },
        imageUrl: '/src/assets/images/food_bakery_surplus_1797669210874.jpg',
        status: 'COMPLETED',
        safetyStatus: 'SAFE',
        isDemoData: true,
        createdAt: isoHoursAgo(50),
        updatedAt: isoHoursAgo(46),
      },
      {
        id: 'don_expired_demo',
        donorId: donor3Id,
        donorName: 'FreshMart Community Grocers',
        foodName: 'Mixed Salad Prep Bowls (Overdue)',
        category: 'Vegetables',
        description: 'Sample overdue record automatically locked by the food safety deadline monitor.',
        quantity: 18,
        remainingQuantity: 18,
        unit: 'meals',
        estimatedMeals: 18,
        preparationTime: isoHoursAgo(16),
        safeConsumptionDeadline: isoHoursAgo(3),
        storageCondition: 'Refrigerated (0–4°C)',
        pickupAddress: '22 Jayanagar 3rd Block, Bengaluru 560011',
        coordinates: { lat: 12.9299, lng: 77.5838 },
        status: 'EXPIRED',
        safetyStatus: 'EXPIRED',
        isDemoData: true,
        createdAt: isoHoursAgo(16),
        updatedAt: isoHoursAgo(3),
      },
    ],
    requests: [
      {
        id: 'req_asha_80',
        recipientId: recipient1Id,
        recipientName: 'Asha Community Shelter',
        organizationType: 'Shelter & Community Kitchen',
        requiredQuantity: 80,
        fulfilledQuantity: 0,
        unit: 'meals',
        preferredCategories: ['Vegetarian', 'Vegetables', 'Fruits'],
        strictVegetarian: true,
        urgency: 'HIGH',
        requiredBy: isoHoursFromNow(4),
        address: '5 Ulsoor Lake Road, Bengaluru 560042',
        coordinates: { lat: 12.9817, lng: 77.6284 },
        notes: 'Afternoon community lunch service for 80 residents. Strict vegetarian only.',
        status: 'OPEN',
        isDemoData: true,
        createdAt: isoHoursAgo(2),
        updatedAt: isoHoursAgo(2),
      },
      {
        id: 'req_hope_35',
        recipientId: recipient2Id,
        recipientName: 'Hope Children’s Home',
        organizationType: 'Orphanage',
        requiredQuantity: 35,
        fulfilledQuantity: 0,
        unit: 'packs',
        preferredCategories: ['Bakery', 'Packaged food', 'Fruits'],
        strictVegetarian: false,
        urgency: 'MEDIUM',
        requiredBy: isoHoursFromNow(12),
        address: '41 HSR Layout Sector 2, Bengaluru 560102',
        coordinates: { lat: 12.9121, lng: 77.6446 },
        notes: 'Evening snack and breakfast distribution for children aged 6–15.',
        status: 'OPEN',
        isDemoData: true,
        createdAt: isoHoursAgo(3),
        updatedAt: isoHoursAgo(3),
      },
      {
        id: 'req_seva_60',
        recipientId: recipient3Id,
        recipientName: 'Seva Street Kitchen',
        organizationType: 'NGO',
        requiredQuantity: 60,
        fulfilledQuantity: 0,
        unit: 'meals',
        preferredCategories: ['Vegetarian', 'Vegetables'],
        strictVegetarian: true,
        urgency: 'CRITICAL',
        requiredBy: isoHoursFromNow(3),
        address: '19 Shivajinagar Market Lane, Bengaluru 560051',
        coordinates: { lat: 12.9857, lng: 77.6057 },
        notes: 'Evening shelter kitchen urgently requires freshly prepared vegetarian meals.',
        status: 'OPEN',
        isDemoData: true,
        createdAt: isoHoursAgo(1.5),
        updatedAt: isoHoursAgo(1.5),
      },
    ],
    allocations: [
      {
        id: 'alloc_completed_1',
        donationId: 'don_completed_65',
        requestId: 'req_hist_1',
        donorId: donor1Id,
        donorName: 'Green Leaf Bistro & Catering',
        recipientId: recipient1Id,
        recipientName: 'Asha Community Shelter',
        foodName: 'Vegetable Pulao & Raita Catering Trays',
        category: 'Vegetarian',
        allocatedQuantity: 65,
        unit: 'meals',
        estimatedMeals: 65,
        matchScore: 94.5,
        distanceKm: 1.79,
        initiatedBy: 'DONOR',
        status: 'COMPLETED',
        deliveryId: 'del_completed_1',
        isDemoData: true,
        createdAt: isoHoursAgo(25),
        updatedAt: isoHoursAgo(22),
      },
      {
        id: 'alloc_completed_2',
        donationId: 'don_completed_30',
        requestId: 'req_hist_2',
        donorId: donor2Id,
        donorName: 'Sunrise Artisan Bakery',
        recipientId: recipient2Id,
        recipientName: 'Hope Children’s Home',
        foodName: 'Assorted Breakfast Buns & Loaves',
        category: 'Bakery',
        allocatedQuantity: 30,
        unit: 'packs',
        estimatedMeals: 60,
        matchScore: 89.2,
        distanceKm: 3.37,
        initiatedBy: 'RECIPIENT',
        status: 'COMPLETED',
        deliveryId: 'del_completed_2',
        isDemoData: true,
        createdAt: isoHoursAgo(49),
        updatedAt: isoHoursAgo(46),
      },
    ],
    deliveries: [
      {
        id: 'del_completed_1',
        allocationId: 'alloc_completed_1',
        donationId: 'don_completed_65',
        donorId: donor1Id,
        donorName: 'Green Leaf Bistro & Catering',
        recipientId: recipient1Id,
        recipientName: 'Asha Community Shelter',
        volunteerId: volunteer1Id,
        volunteerName: 'Prashanth Kumar',
        foodName: 'Vegetable Pulao & Raita Catering Trays',
        category: 'Vegetarian',
        quantity: 65,
        unit: 'meals',
        estimatedMeals: 65,
        pickupAddress: '14 Indiranagar 100 Feet Road, Bengaluru 560038',
        pickupCoordinates: { lat: 12.9716, lng: 77.6412 },
        recipientAddress: '5 Ulsoor Lake Road, Bengaluru 560042',
        recipientCoordinates: { lat: 12.9817, lng: 77.6284 },
        distanceKm: 1.79,
        safeConsumptionDeadline: isoHoursAgo(20),
        instructions: 'Hand off at rear kitchen gate. Temperature checked on arrival.',
        status: 'CONFIRMED',
        pickedUpAt: isoHoursAgo(24),
        deliveredAt: isoHoursAgo(23),
        volunteerConfirmedAt: isoHoursAgo(23),
        recipientConfirmedAt: isoHoursAgo(22),
        version: 4,
        isDemoData: true,
        createdAt: isoHoursAgo(25),
        updatedAt: isoHoursAgo(22),
      },
      {
        id: 'del_completed_2',
        allocationId: 'alloc_completed_2',
        donationId: 'don_completed_30',
        donorId: donor2Id,
        donorName: 'Sunrise Artisan Bakery',
        recipientId: recipient2Id,
        recipientName: 'Hope Children’s Home',
        volunteerId: volunteer2Id,
        volunteerName: 'Meera Iyer',
        foodName: 'Assorted Breakfast Buns & Loaves',
        category: 'Bakery',
        quantity: 30,
        unit: 'packs',
        estimatedMeals: 60,
        pickupAddress: '88 Koramangala 4th Block, Bengaluru 560034',
        pickupCoordinates: { lat: 12.9352, lng: 77.6245 },
        recipientAddress: '41 HSR Layout Sector 2, Bengaluru 560102',
        recipientCoordinates: { lat: 12.9121, lng: 77.6446 },
        distanceKm: 3.37,
        safeConsumptionDeadline: isoHoursAgo(34),
        instructions: 'Deliver to dining hall coordinator at main entrance.',
        status: 'CONFIRMED',
        pickedUpAt: isoHoursAgo(48),
        deliveredAt: isoHoursAgo(47),
        volunteerConfirmedAt: isoHoursAgo(47),
        recipientConfirmedAt: isoHoursAgo(46),
        version: 4,
        isDemoData: true,
        createdAt: isoHoursAgo(49),
        updatedAt: isoHoursAgo(46),
      },
    ],
    notifications: [
      {
        id: 'not_1',
        roleTarget: 'DONOR',
        channel: 'SNS_CONTRACT',
        severity: 'INFO',
        title: 'Matching NGO found for Fresh Vegetarian Thali Meals',
        message: 'Asha Community Shelter (80 meals needed, 1.79 km away) is eligible for allocation.',
        readBy: [],
        createdAt: isoHoursAgo(0.9),
      },
      {
        id: 'not_2',
        roleTarget: 'ALL',
        channel: 'EVENTBRIDGE_SAFETY',
        severity: 'WARNING',
        title: 'Approaching deadline: Sorted Seasonal Fruits & Fresh Greens',
        message: 'Less than 90 minutes remain before safe consumption deadline. Prioritize pickup dispatch.',
        readBy: [],
        createdAt: isoHoursAgo(0.5),
      },
      {
        id: 'not_3',
        roleTarget: 'ADMIN',
        channel: 'EVENTBRIDGE_SAFETY',
        severity: 'CRITICAL',
        title: 'Expired donation locked: Mixed Salad Prep Bowls (Overdue)',
        message: 'Automatically removed from active availability and blocked from allocation.',
        readBy: [],
        createdAt: isoHoursAgo(3),
      },
    ],
    complaints: [
      {
        id: 'cmp_demo_1',
        reporterId: recipient1Id,
        reporterName: 'Asha Community Shelter',
        reporterRole: 'RECIPIENT',
        subject: 'Request for container labeling verification',
        description: 'Sample complaint entry: kindly confirm hot-holding prep timestamps are written on outer lids.',
        relatedDonationId: 'don_veg_100',
        status: 'OPEN',
        createdAt: isoHoursAgo(5),
        updatedAt: isoHoursAgo(5),
      },
    ],
    adminConfig: {
      lastSafetyScanAt: isoHoursAgo(0.2),
    },
  };
}

class LocalStore {
  private data: DatabaseSchema;
  private lock: Promise<void> = Promise.resolve();

  constructor() {
    this.data = this.load();
  }

  private load(): DatabaseSchema {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    if (fs.existsSync(STORE_PATH)) {
      try {
        const raw = fs.readFileSync(STORE_PATH, 'utf8');
        const parsed = JSON.parse(raw) as DatabaseSchema;
        if (parsed && Array.isArray(parsed.users) && Array.isArray(parsed.donations)) {
          return {
            users: parsed.users,
            donations: parsed.donations,
            requests: parsed.requests || [],
            allocations: parsed.allocations || [],
            deliveries: parsed.deliveries || [],
            notifications: parsed.notifications || [],
            complaints: parsed.complaints || [],
            adminConfig: parsed.adminConfig || {},
          };
        }
      } catch {
        // Re-seed if corrupted
      }
    }
    const seed = buildInitialDemoState();
    this.persistSync(seed);
    return seed;
  }

  private persistSync(snapshot: DatabaseSchema): void {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmpPath = `${STORE_PATH}.${crypto.randomBytes(4).toString('hex')}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(snapshot, null, 2), 'utf8');
    fs.renameSync(tmpPath, STORE_PATH);
  }

  getSnapshot(): DatabaseSchema {
    return structuredClone(this.data);
  }

  /**
   * Executes a read-modify-write transaction atomically under a process mutex,
   * mirroring DynamoDB conditional writes in local demonstration mode.
   */
  async mutate<T>(fn: (draft: DatabaseSchema) => T): Promise<T> {
    let release!: () => void;
    const nextLock = new Promise<void>((resolve) => {
      release = resolve;
    });
    const prevLock = this.lock;
    this.lock = prevLock.then(() => nextLock);
    await prevLock;

    try {
      const draft = structuredClone(this.data);
      const result = fn(draft);
      this.persistSync(draft);
      this.data = draft;
      return result;
    } finally {
      release();
    }
  }

  pushNotification(draft: DatabaseSchema, input: Omit<NotificationRecord, 'id' | 'readBy' | 'createdAt'>): NotificationRecord {
    const record: NotificationRecord = {
      id: genId('not'),
      readBy: [],
      createdAt: new Date().toISOString(),
      ...input,
    };
    draft.notifications.unshift(record);
    if (draft.notifications.length > 150) {
      draft.notifications = draft.notifications.slice(0, 150);
    }
    return record;
  }
}

export const store = new LocalStore();

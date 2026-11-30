import { AI_GUARD_CONFIG } from "../../aiGuardConfig";
import type {
  DeskNotification,
  Language,
  LedgerEntry,
  Order,
  OrderStatus,
  Shop,
  StaffActivityEntry,
  User,
  UserPreferences,
} from "../types";

export interface EchoxState {
  shops: Shop[];
  users: User[];
  activeUserId: string;
  hasJoined: boolean;
  preferences: UserPreferences;
  orders: Order[];
  ledger: LedgerEntry[];
  notifications: DeskNotification[];
}

const STORAGE_KEY = "echox_kural_desk_v3";

export const ORDER_STATE_FLOW: OrderStatus[] = [
  "PLACED",
  "STARTED",
  "ONGOING",
  "FINISHED_BY_STAFF",
  "OWNER_UPDATED",
  "PAYMENT_APPROVED",
  "DONE",
];

export function getNextOrderStatus(current: OrderStatus): OrderStatus | null {
  const idx = ORDER_STATE_FLOW.indexOf(current);
  if (idx < 0 || idx >= ORDER_STATE_FLOW.length - 1) return null;
  return ORDER_STATE_FLOW[idx + 1];
}

export function canTransitionOrderStatus(
  from: OrderStatus,
  to: OrderStatus
): boolean {
  const fromIdx = ORDER_STATE_FLOW.indexOf(from);
  const toIdx = ORDER_STATE_FLOW.indexOf(to);
  return fromIdx >= 0 && toIdx === fromIdx + 1;
}

export function formatYyMmDd(date: Date = new Date()): string {
  const yy = String(date.getFullYear()).slice(-2);
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  return `${yy}${mm}${dd}`;
}

/**
 * Generates unique receipt number ECX-YYMMDD-001 counting up per shop.
 */
export function generateReceiptNumber(
  shopOrders: Order[],
  now: Date = new Date()
): string {
  const datePart = formatYyMmDd(now);
  const prefix = `ECX-${datePart}-`;
  let maxSeq = 0;

  for (const order of shopOrders) {
    const code = order.receipt_number || order.id || "";
    if (code.startsWith(prefix)) {
      const tail = Number(code.slice(prefix.length));
      if (Number.isFinite(tail) && tail > maxSeq) {
        maxSeq = tail;
      }
    }
  }

  return `${prefix}${String(maxSeq + 1).padStart(3, "0")}`;
}

export function mapLegacyStatus(rawStatus: string): OrderStatus {
  if (ORDER_STATE_FLOW.includes(rawStatus as OrderStatus)) {
    return rawStatus as OrderStatus;
  }
  switch (rawStatus) {
    case "SPOKEN":
      return "PLACED";
    case "PLANNED":
      return "STARTED";
    case "IN_WORK":
      return "ONGOING";
    case "READY":
      return "FINISHED_BY_STAFF";
    case "VERDICT":
    case "LOCKED":
    case "CLOSED":
      return "DONE";
    default:
      return "PLACED";
  }
}

export function normalizeOrders(orders: Order[]): Order[] {
  return orders.map((o) => {
    const status = mapLegacyStatus(String(o.status));
    const receipt = o.receipt_number || o.id;
    return {
      ...o,
      id: receipt,
      receipt_number: receipt,
      status,
      amount: typeof o.amount === "number" ? o.amount : null,
      owner_notes: o.owner_notes ?? null,
      activity_log: Array.isArray(o.activity_log) ? o.activity_log : [],
    };
  });
}

export function normalizeNotifications(
  notifs: DeskNotification[]
): DeskNotification[] {
  return notifs.map((n) => {
    const rawEvt = String(n.event);
    let event: DeskNotification["event"] = "placed";
    if (
      rawEvt === "placed" ||
      rawEvt === "started" ||
      rawEvt === "ongoing" ||
      rawEvt === "finished_by_staff" ||
      rawEvt === "payment_requested" ||
      rawEvt === "done"
    ) {
      event = rawEvt;
    } else if (rawEvt === "new_order") {
      event = "placed";
    } else if (rawEvt === "accepted" || rawEvt === "task") {
      event = "started";
    } else if (rawEvt === "ready") {
      event = "done";
    }
    return {
      ...n,
      receipt_number: n.receipt_number || n.order_id,
      event,
    };
  });
}

export function buildSeedState(): EchoxState {
  const now = new Date();
  const minAgo = (m: number) =>
    new Date(now.getTime() - m * 60_000).toISOString();
  const daysAgoAt = (days: number, hour = 11) => {
    const d = new Date(now);
    d.setDate(d.getDate() - days);
    d.setHours(hour, 15, 0, 0);
    return d;
  };

  const todayCode = formatYyMmDd(now);

  const shops: Shop[] = [
    {
      id: "shop-kaveri",
      name: "Kaveri Tailors · Mylapore",
      type: "tailor",
    },
    {
      id: "shop-annai",
      name: "Annai Grocery · Adyar",
      type: "grocery",
    },
    {
      id: "shop-sakthi",
      name: "Sakthi Repair Works · T. Nagar",
      type: "repair",
    },
  ];

  const users: User[] = [
    // Tailor shop
    {
      id: "user-anitha",
      name: "Anitha Sundaram",
      phone: "98401 11204",
      role: "customer",
      language: "en",
      shop_id: "shop-kaveri",
    },
    {
      id: "user-selvam",
      name: "Selvam Natarajan",
      phone: "98401 44510",
      role: "owner",
      language: "en",
      shop_id: "shop-kaveri",
    },
    {
      id: "user-murugan",
      name: "Murugan K",
      phone: "98401 77820",
      role: "staff",
      language: "ta",
      shop_id: "shop-kaveri",
    },
    // Grocery shop
    {
      id: "user-priya",
      name: "Priya Venkat",
      phone: "98402 55102",
      role: "customer",
      language: "en",
      shop_id: "shop-annai",
    },
    {
      id: "user-ramesh",
      name: "Ramesh Babu",
      phone: "98402 55100",
      role: "owner",
      language: "en",
      shop_id: "shop-annai",
    },
    {
      id: "user-karthik",
      name: "Karthik S",
      phone: "98402 55101",
      role: "staff",
      language: "ta",
      shop_id: "shop-annai",
    },
    // Repair shop
    {
      id: "user-arjun",
      name: "Arjun K",
      phone: "98403 66202",
      role: "customer",
      language: "en",
      shop_id: "shop-sakthi",
    },
    {
      id: "user-mani",
      name: "Mani V",
      phone: "98403 66200",
      role: "owner",
      language: "en",
      shop_id: "shop-sakthi",
    },
    {
      id: "user-suresh",
      name: "Suresh P",
      phone: "98403 66201",
      role: "staff",
      language: "en",
      shop_id: "shop-sakthi",
    },
  ];

  const makeAct = (
    id: string,
    actor: string,
    role: "customer" | "owner" | "staff",
    from: OrderStatus | null,
    to: OrderStatus,
    ts: string,
    note?: string
  ): StaffActivityEntry => ({
    id,
    actor_name: actor,
    actor_role: role,
    from_status: from,
    to_status: to,
    note,
    timestamp: ts,
  });

  const d1 = daysAgoAt(1, 14);
  const d2 = daysAgoAt(2, 16);
  const d4 = daysAgoAt(4, 10);
  const d5 = daysAgoAt(5, 15);

  const orders: Order[] = [
    // Today - Tailor shop (Kaveri Tailors)
    {
      id: `ECX-${todayCode}-001`,
      receipt_number: `ECX-${todayCode}-001`,
      shop_id: "shop-kaveri",
      customer_id: "user-anitha",
      customer_name: "Anitha Sundaram",
      spoken_language: "ta",
      text_en: "2 school uniform skirts hemming · pickup at 18:00",
      text_ta: "2 பள்ளி சீருடை பாவாடை ஓரம் தையல் · 18:00 மணிக்கு",
      item_summary: "School uniform skirts hemming",
      items: [{ name: "school uniform skirt hemming", qty: 2, unit: "pieces" }],
      fulfilment: "pickup",
      location: null,
      due_label: "18:00",
      status: "PLACED",
      minutes: 30,
      amount: null,
      owner_notes: null,
      due_at: new Date(now.getTime() + 30 * 60_000).toISOString(),
      created_at: minAgo(12),
      activity_log: [
        makeAct(
          "act-101-1",
          "Anitha Sundaram",
          "customer",
          null,
          "PLACED",
          minAgo(12)
        ),
      ],
    },
    {
      id: `ECX-${todayCode}-002`,
      receipt_number: `ECX-${todayCode}-002`,
      shop_id: "shop-kaveri",
      customer_id: "user-anitha",
      customer_name: "Anitha Sundaram",
      spoken_language: "en",
      text_en: "Cotton saree blouse piping and hook stitching · pickup at 16:30",
      text_ta: "காட்டன் சேலை பிளவுஸ் பைப்பிங் மற்றும் ஹூக் தையல் · 16:30 மணிக்கு",
      item_summary: "Cotton saree blouse piping",
      items: [{ name: "cotton saree blouse piping", qty: 1, unit: "piece" }],
      fulfilment: "pickup",
      location: null,
      due_label: "16:30",
      status: "ONGOING",
      minutes: 45,
      amount: null,
      owner_notes: null,
      due_at: new Date(now.getTime() + 24 * 60_000).toISOString(),
      created_at: minAgo(32),
      started_at: minAgo(25),
      ongoing_at: minAgo(18),
      activity_log: [
        makeAct(
          "act-102-1",
          "Anitha Sundaram",
          "customer",
          null,
          "PLACED",
          minAgo(32)
        ),
        makeAct(
          "act-102-2",
          "Murugan K",
          "staff",
          "PLACED",
          "STARTED",
          minAgo(25)
        ),
        makeAct(
          "act-102-3",
          "Murugan K",
          "staff",
          "STARTED",
          "ONGOING",
          minAgo(18)
        ),
      ],
    },
    {
      id: `ECX-${todayCode}-003`,
      receipt_number: `ECX-${todayCode}-003`,
      shop_id: "shop-kaveri",
      customer_id: "user-anitha",
      customer_name: "Anitha Sundaram",
      spoken_language: "ta",
      text_en: "Silk kurta collar repair and button tightening · pickup at 15:30",
      text_ta: "பட்டு குர்தா காலர் பழுது மற்றும் பட்டன் தையல் · 15:30 மணிக்கு",
      item_summary: "Silk kurta collar repair",
      items: [{ name: "silk kurta collar repair", qty: 1, unit: "piece" }],
      fulfilment: "pickup",
      location: null,
      due_label: "15:30",
      status: "OWNER_UPDATED",
      minutes: 30,
      amount: 220,
      owner_notes: "Collar reinforced and 3 spare buttons stitched.",
      due_at: minAgo(5),
      created_at: minAgo(55),
      started_at: minAgo(48),
      ongoing_at: minAgo(38),
      staff_finished_at: minAgo(20),
      owner_updated_at: minAgo(9),
      activity_log: [
        makeAct(
          "act-103-1",
          "Anitha Sundaram",
          "customer",
          null,
          "PLACED",
          minAgo(55)
        ),
        makeAct(
          "act-103-2",
          "Murugan K",
          "staff",
          "PLACED",
          "STARTED",
          minAgo(48)
        ),
        makeAct(
          "act-103-3",
          "Murugan K",
          "staff",
          "STARTED",
          "ONGOING",
          minAgo(38)
        ),
        makeAct(
          "act-103-4",
          "Murugan K",
          "staff",
          "ONGOING",
          "FINISHED_BY_STAFF",
          minAgo(20)
        ),
        makeAct(
          "act-103-5",
          "Selvam Natarajan",
          "owner",
          "FINISHED_BY_STAFF",
          "OWNER_UPDATED",
          minAgo(9),
          "Amount set to ₹220"
        ),
      ],
    },
    {
      id: `ECX-${todayCode}-004`,
      receipt_number: `ECX-${todayCode}-004`,
      shop_id: "shop-kaveri",
      customer_id: "user-anitha",
      customer_name: "Anitha Sundaram",
      spoken_language: "en",
      text_en: "Saree blouse fall & pico stitching · pickup at 14:00",
      text_ta: "சேலை பிளவுஸ் ஃபால் மற்றும் பீக்கோ தையல் · 14:00 மணிக்கு",
      item_summary: "Saree blouse fall & pico",
      items: [{ name: "saree blouse fall & pico", qty: 1, unit: "piece" }],
      fulfilment: "pickup",
      location: null,
      due_label: "14:00",
      status: "FINISHED_BY_STAFF",
      minutes: 35,
      amount: null,
      owner_notes: null,
      due_at: minAgo(10),
      created_at: minAgo(75),
      started_at: minAgo(68),
      ongoing_at: minAgo(55),
      staff_finished_at: minAgo(15),
      activity_log: [
        makeAct(
          "act-104-1",
          "Anitha Sundaram",
          "customer",
          null,
          "PLACED",
          minAgo(75)
        ),
        makeAct(
          "act-104-2",
          "Murugan K",
          "staff",
          "PLACED",
          "STARTED",
          minAgo(68)
        ),
        makeAct(
          "act-104-3",
          "Murugan K",
          "staff",
          "STARTED",
          "ONGOING",
          minAgo(55)
        ),
        makeAct(
          "act-104-4",
          "Murugan K",
          "staff",
          "ONGOING",
          "FINISHED_BY_STAFF",
          minAgo(15)
        ),
      ],
    },
    // Earlier this week (for Weekly Record & Charts on Kaveri Tailors)
    {
      id: `ECX-${formatYyMmDd(d1)}-001`,
      receipt_number: `ECX-${formatYyMmDd(d1)}-001`,
      shop_id: "shop-kaveri",
      customer_id: "user-anitha",
      customer_name: "Raghavan V",
      spoken_language: "en",
      text_en: "Pant waist alteration · pickup at 17:00",
      text_ta: "பேண்ட் இடுப்பு ஆல்டரேஷன் · 17:00 மணிக்கு",
      item_summary: "Pant waist alteration",
      due_label: "17:00",
      status: "DONE",
      minutes: 30,
      amount: 180,
      owner_notes: "Pressed and packed.",
      due_at: null,
      created_at: d1.toISOString(),
      payment_approved_at: d1.toISOString(),
      completed_at: d1.toISOString(),
      activity_log: [
        makeAct(
          "act-w1",
          "Murugan K",
          "staff",
          "ONGOING",
          "FINISHED_BY_STAFF",
          d1.toISOString()
        ),
      ],
    },
    {
      id: `ECX-${formatYyMmDd(d2)}-001`,
      receipt_number: `ECX-${formatYyMmDd(d2)}-001`,
      shop_id: "shop-kaveri",
      customer_id: "user-anitha",
      customer_name: "Lakshmi M",
      spoken_language: "ta",
      text_en: "2 silk blouse lining stitching · pickup at 18:30",
      text_ta: "2 பட்டு பிளவுஸ் லைனிங் தையல் · 18:30 மணிக்கு",
      item_summary: "Silk blouse lining",
      due_label: "18:30",
      status: "DONE",
      minutes: 60,
      amount: 650,
      owner_notes: "Lining matched.",
      due_at: null,
      created_at: d2.toISOString(),
      payment_approved_at: d2.toISOString(),
      completed_at: d2.toISOString(),
      activity_log: [],
    },
    {
      id: `ECX-${formatYyMmDd(d4)}-001`,
      receipt_number: `ECX-${formatYyMmDd(d4)}-001`,
      shop_id: "shop-kaveri",
      customer_id: "user-anitha",
      customer_name: "Deepa S",
      spoken_language: "en",
      text_en: "Chudidar sleeve fitting · pickup at 12:30",
      text_ta: "சுடிதார் கை அளவு சரி செய்தல் · 12:30 மணிக்கு",
      item_summary: "Chudidar sleeve fitting",
      due_label: "12:30",
      status: "DONE",
      minutes: 25,
      amount: 150,
      due_at: null,
      created_at: d4.toISOString(),
      payment_approved_at: d4.toISOString(),
      completed_at: d4.toISOString(),
      activity_log: [],
    },
    {
      id: `ECX-${formatYyMmDd(d5)}-001`,
      receipt_number: `ECX-${formatYyMmDd(d5)}-001`,
      shop_id: "shop-kaveri",
      customer_id: "user-anitha",
      customer_name: "Karthik R",
      spoken_language: "en",
      text_en: "Shirt sleeve hemming · pickup at 16:00",
      text_ta: "சட்டை கை ஓரம் தையல் · 16:00 மணிக்கு",
      item_summary: "Shirt sleeve hemming",
      due_label: "16:00",
      status: "DONE",
      minutes: 25,
      amount: 120,
      due_at: null,
      created_at: d5.toISOString(),
      payment_approved_at: d5.toISOString(),
      completed_at: d5.toISOString(),
      activity_log: [],
    },

    // Grocery orders (isolated to shop-annai)
    {
      id: `ECX-${todayCode}-001`,
      receipt_number: `ECX-${todayCode}-001`,
      shop_id: "shop-annai",
      customer_id: "user-priya",
      customer_name: "Priya Venkat",
      spoken_language: "ta",
      text_en: "5 kg Ponni rice, 1 litre gingelly oil · pickup at 19:00",
      text_ta: "5 கிலோ பொன்னி அரிசி, 1 லிட்டர் நல்லெண்ணெய் · 19:00 மணிக்கு",
      item_summary: "Ponni rice & gingelly oil",
      items: [
        { name: "ponni rice", qty: 5, unit: "kg" },
        { name: "gingelly oil", qty: 1, unit: "litre" },
      ],
      fulfilment: "pickup",
      location: null,
      due_label: "19:00",
      status: "PLACED",
      minutes: 20,
      amount: null,
      due_at: null,
      created_at: minAgo(10),
      activity_log: [
        makeAct(
          "act-201-1",
          "Priya Venkat",
          "customer",
          null,
          "PLACED",
          minAgo(10)
        ),
      ],
    },
    {
      id: `ECX-${todayCode}-002`,
      receipt_number: `ECX-${todayCode}-002`,
      shop_id: "shop-annai",
      customer_id: "user-priya",
      customer_name: "Priya Venkat",
      spoken_language: "en",
      text_en: "2 packets filter coffee powder and 1 kg jaggery · pickup at 17:15",
      text_ta: "2 பாக்கெட் ஃபில்டர் காபி தூள் மற்றும் 1 கிலோ வெல்லம் · 17:15 மணிக்கு",
      item_summary: "Coffee & jaggery pack",
      items: [
        { name: "filter coffee powder", qty: 2, unit: "packets" },
        { name: "jaggery", qty: 1, unit: "kg" },
      ],
      fulfilment: "pickup",
      location: null,
      due_label: "17:15",
      status: "STARTED",
      minutes: 15,
      amount: null,
      due_at: new Date(now.getTime() + 12 * 60_000).toISOString(),
      created_at: minAgo(18),
      started_at: minAgo(8),
      activity_log: [
        makeAct(
          "act-202-1",
          "Priya Venkat",
          "customer",
          null,
          "PLACED",
          minAgo(18)
        ),
        makeAct(
          "act-202-2",
          "Karthik S",
          "staff",
          "PLACED",
          "STARTED",
          minAgo(8)
        ),
      ],
    },

    // Repair orders (isolated to shop-sakthi)
    {
      id: `ECX-${todayCode}-001`,
      receipt_number: `ECX-${todayCode}-001`,
      shop_id: "shop-sakthi",
      customer_id: "user-arjun",
      customer_name: "Arjun K",
      spoken_language: "en",
      text_en: "Mixer grinder jar coupler replacement · pickup at 18:30",
      text_ta: "மிக்ஸி ஜார் கப்ளர் மாற்றம் · 18:30 மணிக்கு",
      item_summary: "Mixer coupler repair",
      items: [{ name: "mixer jar coupler repair", qty: 1, unit: "piece" }],
      fulfilment: "pickup",
      location: null,
      due_label: "18:30",
      status: "ONGOING",
      minutes: 40,
      amount: null,
      due_at: new Date(now.getTime() + 28 * 60_000).toISOString(),
      created_at: minAgo(22),
      started_at: minAgo(16),
      ongoing_at: minAgo(10),
      activity_log: [
        makeAct(
          "act-301-1",
          "Arjun K",
          "customer",
          null,
          "PLACED",
          minAgo(22)
        ),
        makeAct(
          "act-301-2",
          "Suresh P",
          "staff",
          "PLACED",
          "STARTED",
          minAgo(16)
        ),
        makeAct(
          "act-301-3",
          "Suresh P",
          "staff",
          "STARTED",
          "ONGOING",
          minAgo(10)
        ),
      ],
    },
  ];

  const ledger: LedgerEntry[] = [
    {
      order_id: `ECX-${formatYyMmDd(d1)}-001`,
      receipt_number: `ECX-${formatYyMmDd(d1)}-001`,
      shop_id: "shop-kaveri",
      item_summary: "Pant waist alteration",
      customer_name: "Raghavan V",
      minutes_promised: 30,
      minutes_taken: 26,
      amount: 180,
      on_time: true,
      logged_at: d1.toISOString(),
    },
    {
      order_id: `ECX-${formatYyMmDd(d2)}-001`,
      receipt_number: `ECX-${formatYyMmDd(d2)}-001`,
      shop_id: "shop-kaveri",
      item_summary: "Silk blouse lining",
      customer_name: "Lakshmi M",
      minutes_promised: 60,
      minutes_taken: 54,
      amount: 650,
      on_time: true,
      logged_at: d2.toISOString(),
    },
    {
      order_id: `ECX-${formatYyMmDd(d4)}-001`,
      receipt_number: `ECX-${formatYyMmDd(d4)}-001`,
      shop_id: "shop-kaveri",
      item_summary: "Chudidar sleeve fitting",
      customer_name: "Deepa S",
      minutes_promised: 25,
      minutes_taken: 24,
      amount: 150,
      on_time: true,
      logged_at: d4.toISOString(),
    },
    {
      order_id: `ECX-${formatYyMmDd(d5)}-001`,
      receipt_number: `ECX-${formatYyMmDd(d5)}-001`,
      shop_id: "shop-kaveri",
      item_summary: "Shirt sleeve hemming",
      customer_name: "Karthik R",
      minutes_promised: 25,
      minutes_taken: 22,
      amount: 120,
      on_time: true,
      logged_at: d5.toISOString(),
    },
  ];

  const notifications: DeskNotification[] = [
    {
      id: "notif-seed-pay",
      shop_id: "shop-kaveri",
      order_id: `ECX-${todayCode}-003`,
      receipt_number: `ECX-${todayCode}-003`,
      target_role: "customer",
      target_user_id: "user-anitha",
      event: "payment_requested",
      amount: 220,
      order_text_en: "Silk kurta collar repair and button tightening",
      order_text_ta: "பட்டு குர்தா காலர் பழுது மற்றும் பட்டன் தையல்",
      created_at: minAgo(9),
      heard: false,
    },
    {
      id: "notif-seed-ongoing",
      shop_id: "shop-kaveri",
      order_id: `ECX-${todayCode}-002`,
      receipt_number: `ECX-${todayCode}-002`,
      target_role: "customer",
      target_user_id: "user-anitha",
      event: "ongoing",
      minutes: 45,
      order_text_en: "Cotton saree blouse piping and hook stitching",
      order_text_ta: "காட்டன் சேலை பிளவுஸ் பைப்பிங் மற்றும் ஹூக் தையல்",
      created_at: minAgo(18),
      heard: false,
    },
    {
      id: "notif-seed-owner-new",
      shop_id: "shop-kaveri",
      order_id: `ECX-${todayCode}-001`,
      receipt_number: `ECX-${todayCode}-001`,
      target_role: "owner",
      event: "placed",
      order_text_en: "2 school uniform skirts hemming",
      order_text_ta: "2 பள்ளி சீருடை பாவாடை ஓரம் தையல்",
      created_at: minAgo(12),
      heard: false,
    },
    {
      id: "notif-seed-owner-fin",
      shop_id: "shop-kaveri",
      order_id: `ECX-${todayCode}-004`,
      receipt_number: `ECX-${todayCode}-004`,
      target_role: "owner",
      event: "finished_by_staff",
      order_text_en: "Saree blouse fall & pico stitching",
      order_text_ta: "சேலை பிளவுஸ் ஃபால் மற்றும் பீக்கோ தையல்",
      created_at: minAgo(15),
      heard: false,
    },
    {
      id: "notif-seed-staff-task",
      shop_id: "shop-kaveri",
      order_id: `ECX-${todayCode}-001`,
      receipt_number: `ECX-${todayCode}-001`,
      target_role: "staff",
      event: "placed",
      order_text_en: "2 school uniform skirts hemming",
      order_text_ta: "2 பள்ளி சீருடை பாவாடை ஓரம் தையல்",
      created_at: minAgo(12),
      heard: false,
    },
  ];

  return {
    shops,
    users,
    activeUserId: "user-anitha",
    hasJoined: false,
    preferences: {
      defaultSpeakLanguage: "ta",
      speechRate: "normal",
      autoAnnounceInDesk: true,
      nimModel: AI_GUARD_CONFIG.defaultNimModel,
      sarvamSpeaker: AI_GUARD_CONFIG.defaultSarvamSpeaker,
    },
    orders,
    ledger,
    notifications,
  };
}

export function loadEchoxState(): EchoxState {
  if (typeof window === "undefined") {
    return buildSeedState();
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = buildSeedState();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
    const parsed = JSON.parse(raw) as Partial<EchoxState>;
    if (!parsed.shops?.length || !parsed.users?.length) {
      return buildSeedState();
    }
    return {
      shops: parsed.shops,
      users: parsed.users,
      activeUserId: parsed.activeUserId || parsed.users[0].id,
      hasJoined: Boolean(parsed.hasJoined),
      preferences: {
        defaultSpeakLanguage: parsed.preferences?.defaultSpeakLanguage ?? "ta",
        speechRate: parsed.preferences?.speechRate ?? "normal",
        autoAnnounceInDesk: parsed.preferences?.autoAnnounceInDesk ?? true,
        nimModel:
          parsed.preferences?.nimModel ?? AI_GUARD_CONFIG.defaultNimModel,
        sarvamSpeaker:
          parsed.preferences?.sarvamSpeaker ??
          AI_GUARD_CONFIG.defaultSarvamSpeaker,
      },
      orders: normalizeOrders(parsed.orders ?? []),
      ledger: parsed.ledger ?? [],
      notifications: normalizeNotifications(parsed.notifications ?? []),
    };
  } catch {
    return buildSeedState();
  }
}

export function saveEchoxState(state: EchoxState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore quota issues
  }
}

export async function syncDatabaseToServer(state: EchoxState): Promise<void> {
  try {
    await fetch("/api/db/state", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        shops: state.shops,
        users: state.users,
        orders: state.orders,
        ledger: state.ledger,
        notifications: state.notifications,
        nimModel: state.preferences.nimModel,
        sarvamSpeaker: state.preferences.sarvamSpeaker,
      }),
    });
  } catch {
    // ignore transient offline errors
  }
}

export function formatVoiceNotificationMessage(
  notif: DeskNotification,
  lang: Language
): string {
  const receipt = notif.receipt_number || notif.order_id;
  const text = lang === "ta" ? notif.order_text_ta : notif.order_text_en;

  switch (notif.event) {
    case "placed":
      return lang === "ta"
        ? `புதிய ஆர்டர் ${receipt}: ${text}`
        : `New order ${receipt}: ${text}`;
    case "started":
      return lang === "ta"
        ? `உங்கள் ஆர்டர் ${receipt} தொடங்கப்பட்டது.${
            notif.minutes ? ` சுமார் ${notif.minutes} நிமிடங்களில்.` : ""
          }`
        : `Your order ${receipt} has started.${
            notif.minutes ? ` Estimated ${notif.minutes} minutes.` : ""
          }`;
    case "ongoing":
      return lang === "ta"
        ? `உங்கள் ஆர்டர் ${receipt} தற்போது பணியில் உள்ளது.`
        : `Your order ${receipt} is ongoing.`;
    case "finished_by_staff":
      return lang === "ta"
        ? `பணியாளர் ஆர்டர் ${receipt}-ஐ முடித்தார். இறுதித் தொகையைப் புதுப்பிக்கவும்.`
        : `Staff finished order ${receipt}. Review final details and amount.`;
    case "payment_requested":
      return lang === "ta"
        ? `ஆர்டர் ${receipt} தொகை ₹${notif.amount ?? 0}. கட்டணத்தை அங்கீகரிக்கவும்.`
        : `Order ${receipt} amount is ₹${notif.amount ?? 0}. Please approve payment.`;
    case "done":
      return lang === "ta"
        ? `கட்டணம் அங்கீகரிக்கப்பட்டது. உங்கள் ஆர்டர் ${receipt} முடிந்தது.`
        : `Payment approved. Your order ${receipt} is finished.`;
  }
}

export function getSuggestedMinutesForItem(
  itemSummary: string,
  ledger: LedgerEntry[],
  fallback = 30
): number {
  const key = itemSummary.toLowerCase().split(/\s+/)[0];
  if (!key) return fallback;
  const matching = ledger.filter((l) =>
    l.item_summary.toLowerCase().includes(key)
  );
  if (!matching.length) return fallback;
  const avg =
    matching.reduce((sum, entry) => sum + entry.minutes_taken, 0) /
    matching.length;
  return Math.max(10, Math.round(avg / 5) * 5);
}

export interface DailyPoint {
  dateKey: string;
  labelEn: string;
  labelTa: string;
  placed: number;
  finished: number;
  pending: number;
  revenue: number;
}

export function getShopAnalytics(shopOrders: Order[], now: Date = new Date()) {
  const toLocalKey = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
      d.getDate()
    ).padStart(2, "0")}`;

  const todayKey = toLocalKey(now);
  const tamilWeekdays = ["ஞாயி", "திங்", "செவ்", "புத", "வியா", "வெள்", "சனி"];
  const engWeekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  const days: DailyPoint[] = [];
  for (let offset = 6; offset >= 0; offset--) {
    const d = new Date(now);
    d.setDate(d.getDate() - offset);
    const key = toLocalKey(d);
    const dayOrders = shopOrders.filter(
      (o) => toLocalKey(new Date(o.created_at)) === key
    );
    const finished = dayOrders.filter((o) => o.status === "DONE").length;
    const pending = dayOrders.length - finished;
    const revenue = dayOrders.reduce(
      (sum, o) => sum + (o.status === "DONE" && o.amount ? o.amount : 0),
      0
    );
    days.push({
      dateKey: key,
      labelEn: offset === 0 ? "Today" : engWeekdays[d.getDay()],
      labelTa: offset === 0 ? "இன்று" : tamilWeekdays[d.getDay()],
      placed: dayOrders.length,
      finished,
      pending,
      revenue,
    });
  }

  const todayStats = days[days.length - 1];
  const weekTotals = days.reduce(
    (acc, day) => ({
      placed: acc.placed + day.placed,
      finished: acc.finished + day.finished,
      pending: acc.pending + day.pending,
      revenue: acc.revenue + day.revenue,
    }),
    { placed: 0, finished: 0, pending: 0, revenue: 0 }
  );

  return {
    todayKey,
    today: todayStats,
    todayOrders: shopOrders.filter(
      (o) => toLocalKey(new Date(o.created_at)) === todayKey
    ),
    weeklyDays: days,
    weeklyTotals: weekTotals,
  };
}

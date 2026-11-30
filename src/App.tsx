/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from "react";
import { TopBar } from "./components/TopBar";
import { COPY } from "./i18n/translations";
import {
  canTransitionOrderStatus,
  generateReceiptNumber,
  getNextOrderStatus,
  loadEchoxState,
  normalizeNotifications,
  normalizeOrders,
  saveEchoxState,
  syncDatabaseToServer,
  type EchoxState,
} from "./store/echoxStore";
import type {
  DeskNotification,
  KeywordCaptureResult,
  Language,
  LedgerEntry,
  Order,
  OrderStatus,
  Role,
  Shop,
  ShopType,
  StaffActivityEntry,
  TabId,
  User,
  UserPreferences,
} from "./types";
import { DatabaseView } from "./views/DatabaseView";
import { DeskView } from "./views/DeskView";
import { JoinView } from "./views/JoinView";
import { SettingsView } from "./views/SettingsView";
import { StoryView } from "./views/StoryView";

export default function App() {
  const [state, setState] = useState<EchoxState>(() => loadEchoxState());
  const [activeTab, setActiveTab] = useState<TabId>("story");
  const initialRole: Role =
    state.users.find((u) => u.id === state.activeUserId)?.role ??
    state.users[0]?.role ??
    "customer";
  const [deskRole, setDeskRole] = useState<Role>(initialRole);

  // Load shared persistent JSON database from server on boot
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const res = await fetch("/api/db/state");
        if (!res.ok) return;
        const payload = await res.json();
        if (!mounted) return;
        if (payload.initialized && payload.data?.shops?.length) {
          setState((prev) => ({
            ...prev,
            shops: payload.data.shops,
            users: payload.data.users,
            orders: normalizeOrders(payload.data.orders ?? prev.orders),
            ledger: payload.data.ledger ?? prev.ledger,
            notifications: normalizeNotifications(
              payload.data.notifications ?? prev.notifications
            ),
          }));
        } else {
          await syncDatabaseToServer(state);
        }
      } catch {
        // fallback cleanly to localStorage
      }
    })();
    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const activeUser: User =
    state.users.find((u) => u.id === state.activeUserId) ?? state.users[0];
  const language: Language = activeUser.language;
  const copy = COPY[language];

  const activeShop: Shop =
    state.shops.find((s) => s.id === activeUser.shop_id) ?? state.shops[0];

  useEffect(() => {
    saveEchoxState(state);
    void syncDatabaseToServer(state);
  }, [state]);

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.lang = language;
    }
  }, [language]);

  const handleLoginExisting = (userId: string) => {
    const matched = state.users.find((u) => u.id === userId);
    setState((prev) => ({
      ...prev,
      activeUserId: userId,
      hasJoined: true,
    }));
    if (matched) {
      setDeskRole(matched.role);
    }
    setActiveTab("desk");
  };

  const handleLogout = () => {
    setState((prev) => ({
      ...prev,
      hasJoined: false,
    }));
    setActiveTab("join");
  };

  const handleChangeLanguage = (newLang: Language) => {
    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.id === prev.activeUserId ? { ...u, language: newLang } : u
      ),
    }));
  };

  const handleUpdatePreferences = (patch: Partial<UserPreferences>) => {
    setState((prev) => ({
      ...prev,
      preferences: {
        ...prev.preferences,
        ...patch,
      },
    }));
  };

  const handleRegisterUser = (payload: {
    name: string;
    phone: string;
    role: Role;
    language: Language;
    shopId?: string;
    typedShopName?: string;
    shopType: ShopType;
    otherKeyword?: string;
  }) => {
    setState((prev) => {
      let resolvedShopId = payload.shopId || prev.shops[0].id;
      let nextShops = prev.shops;

      if (payload.typedShopName) {
        const normalizedTyped = payload.typedShopName.trim().toLowerCase();
        const existingShop = prev.shops.find(
          (s) =>
            s.name.toLowerCase() === normalizedTyped &&
            s.type === payload.shopType
        );
        if (existingShop) {
          resolvedShopId = existingShop.id;
        } else {
          resolvedShopId = `shop-${Date.now()}`;
          const createdShop: Shop = {
            id: resolvedShopId,
            name: payload.typedShopName.trim(),
            type: payload.shopType,
            keyword: payload.otherKeyword,
          };
          nextShops = [...prev.shops, createdShop];
        }
      }

      const newUser: User = {
        id: `user-${Date.now()}`,
        name: payload.name,
        phone: payload.phone,
        role: payload.role,
        language: payload.language,
        shop_id: resolvedShopId,
      };

      return {
        ...prev,
        shops: nextShops,
        users: [...prev.users, newUser],
        activeUserId: newUser.id,
        hasJoined: true,
        preferences: {
          ...prev.preferences,
          defaultSpeakLanguage: payload.language,
        },
      };
    });

    setDeskRole(payload.role);
    setActiveTab("desk");
  };

  // Step 1: Insert Order + Generate Unique Receipt No (ECX-YYMMDD-001 per shop)
  const handleInsertOrder = (payload: {
    capture: KeywordCaptureResult;
    textEn: string;
    textTa: string;
    rawTranscript: string;
    spokenLanguage: Language;
  }) => {
    const { capture, textEn, textTa, rawTranscript, spokenLanguage } = payload;
    const now = new Date();
    const nowIso = now.toISOString();

    setState((prev) => {
      const shopOrders = prev.orders.filter((o) => o.shop_id === activeShop.id);
      const receiptNumber = generateReceiptNumber(shopOrders, now);
      const itemSummary =
        capture.items.map((i) => i.name).filter(Boolean).join(", ") ||
        rawTranscript.slice(0, 48);

      const initialActivity: StaffActivityEntry = {
        id: `act-${Date.now()}`,
        actor_name: capture.addressed_person || activeUser.name,
        actor_role: deskRole,
        from_status: null,
        to_status: "PLACED",
        timestamp: nowIso,
      };

      const newOrder: Order = {
        id: receiptNumber,
        receipt_number: receiptNumber,
        shop_id: activeShop.id,
        customer_id: activeUser.id,
        customer_name:
          deskRole === "customer"
            ? activeUser.name
            : capture.addressed_person || activeUser.name,
        addressed_person: capture.addressed_person,
        spoken_language: spokenLanguage,
        text_en: textEn || rawTranscript,
        text_ta: textTa || rawTranscript,
        item_summary: itemSummary,
        items: capture.items,
        fulfilment: capture.fulfilment,
        location: capture.location,
        due_label: capture.time || "Today",
        status: "PLACED",
        minutes: null,
        amount: null,
        owner_notes: null,
        due_at: null,
        created_at: nowIso,
        activity_log: [initialActivity],
      };

      const ownerNotif: DeskNotification = {
        id: `notif-own-${Date.now()}`,
        shop_id: activeShop.id,
        order_id: receiptNumber,
        receipt_number: receiptNumber,
        target_role: "owner",
        event: "placed",
        order_text_en: newOrder.text_en,
        order_text_ta: newOrder.text_ta,
        created_at: nowIso,
        heard: false,
      };

      const staffNotif: DeskNotification = {
        id: `notif-stf-${Date.now() + 1}`,
        shop_id: activeShop.id,
        order_id: receiptNumber,
        receipt_number: receiptNumber,
        target_role: "staff",
        event: "placed",
        order_text_en: newOrder.text_en,
        order_text_ta: newOrder.text_ta,
        created_at: nowIso,
        heard: false,
      };

      return {
        ...prev,
        orders: [newOrder, ...prev.orders],
        notifications: [ownerNotif, staffNotif, ...prev.notifications],
      };
    });
  };

  // Step 3: Staff Sequential Status Change (PLACED -> STARTED -> ONGOING -> FINISHED_BY_STAFF)
  const handleStaffTransitionOrder = (
    orderId: string,
    targetStatus: "STARTED" | "ONGOING" | "FINISHED_BY_STAFF"
  ) => {
    const nowIso = new Date().toISOString();
    setState((prev) => {
      const target = prev.orders.find((o) => o.id === orderId);
      if (!target || !canTransitionOrderStatus(target.status, targetStatus)) {
        return prev;
      }

      const actEntry: StaffActivityEntry = {
        id: `act-${Date.now()}`,
        actor_name: activeUser.name,
        actor_role: "staff",
        from_status: target.status,
        to_status: targetStatus,
        timestamp: nowIso,
      };

      // Note: On FINISHED_BY_STAFF, notify ONLY owner (customer does NOT see Finish!)
      const newNotif: DeskNotification =
        targetStatus === "FINISHED_BY_STAFF"
          ? {
              id: `notif-fin-${Date.now()}`,
              shop_id: target.shop_id,
              order_id: target.id,
              receipt_number: target.receipt_number,
              target_role: "owner",
              event: "finished_by_staff",
              order_text_en: target.text_en,
              order_text_ta: target.text_ta,
              created_at: nowIso,
              heard: false,
            }
          : {
              id: `notif-cust-${Date.now()}`,
              shop_id: target.shop_id,
              order_id: target.id,
              receipt_number: target.receipt_number,
              target_role: "customer",
              target_user_id: target.customer_id,
              event: targetStatus === "STARTED" ? "started" : "ongoing",
              minutes: target.minutes,
              order_text_en: target.text_en,
              order_text_ta: target.text_ta,
              created_at: nowIso,
              heard: false,
            };

      return {
        ...prev,
        orders: prev.orders.map((o) =>
          o.id === orderId
            ? {
                ...o,
                status: targetStatus,
                started_at:
                  targetStatus === "STARTED" ? nowIso : o.started_at,
                ongoing_at:
                  targetStatus === "ONGOING" ? nowIso : o.ongoing_at,
                staff_finished_at:
                  targetStatus === "FINISHED_BY_STAFF"
                    ? nowIso
                    : o.staff_finished_at,
                activity_log: [...o.activity_log, actEntry],
              }
            : o
        ),
        notifications: [newNotif, ...prev.notifications],
      };
    });
  };

  // Owner full edit of order details / receipt / time limit / amount (without skipping states)
  const handleOwnerEditOrder = (
    orderId: string,
    updates: {
      receiptNumber?: string;
      itemSummary?: string;
      minutes?: number | null;
      amount?: number | null;
      ownerNotes?: string | null;
    }
  ) => {
    const nowIso = new Date().toISOString();
    setState((prev) => {
      const target = prev.orders.find((o) => o.id === orderId);
      if (!target) return prev;

      const nextReceipt = updates.receiptNumber?.trim() || target.receipt_number;
      const nextMinutes =
        updates.minutes !== undefined ? updates.minutes : target.minutes;
      const nextDueAt =
        nextMinutes && nextMinutes > 0
          ? new Date(Date.now() + nextMinutes * 60_000).toISOString()
          : target.due_at;

      const summaryChanged =
        updates.itemSummary !== undefined &&
        updates.itemSummary.trim().length > 0;
      const nextSummary = summaryChanged
        ? updates.itemSummary!.trim()
        : target.item_summary;

      const actEntry: StaffActivityEntry = {
        id: `act-edit-${Date.now()}`,
        actor_name: activeUser.name,
        actor_role: "owner",
        from_status: target.status,
        to_status: target.status,
        note: `Updated order details${
          updates.amount !== undefined && updates.amount !== null
            ? ` (₹${updates.amount})`
            : ""
        }`,
        timestamp: nowIso,
      };

      return {
        ...prev,
        orders: prev.orders.map((o) =>
          o.id === orderId
            ? {
                ...o,
                receipt_number: nextReceipt,
                item_summary: nextSummary,
                text_en: summaryChanged ? nextSummary : o.text_en,
                text_ta: summaryChanged ? nextSummary : o.text_ta,
                minutes: nextMinutes,
                due_at: nextDueAt,
                amount:
                  updates.amount !== undefined ? updates.amount : o.amount,
                owner_notes:
                  updates.ownerNotes !== undefined
                    ? updates.ownerNotes
                    : o.owner_notes,
                activity_log: [...o.activity_log, actEntry],
              }
            : o
        ),
        notifications: prev.notifications.map((n) =>
          n.order_id === orderId ? { ...n, receipt_number: nextReceipt } : n
        ),
      };
    });
  };

  // Step 5a: Owner updates details & amount on FINISHED_BY_STAFF -> OWNER_UPDATED (requests payment approval)
  const handleOwnerRequestPayment = (
    orderId: string,
    updates: {
      itemSummary: string;
      minutes: number | null;
      amount: number;
      ownerNotes: string;
    }
  ) => {
    const nowIso = new Date().toISOString();
    setState((prev) => {
      const target = prev.orders.find((o) => o.id === orderId);
      if (
        !target ||
        !canTransitionOrderStatus(target.status, "OWNER_UPDATED")
      ) {
        return prev;
      }

      const nextSummary = updates.itemSummary.trim() || target.item_summary;
      const actEntry: StaffActivityEntry = {
        id: `act-payreq-${Date.now()}`,
        actor_name: activeUser.name,
        actor_role: "owner",
        from_status: "FINISHED_BY_STAFF",
        to_status: "OWNER_UPDATED",
        note: `Amount ₹${updates.amount}`,
        timestamp: nowIso,
      };

      const payReqNotif: DeskNotification = {
        id: `notif-payreq-${Date.now()}`,
        shop_id: target.shop_id,
        order_id: target.id,
        receipt_number: target.receipt_number,
        target_role: "customer",
        target_user_id: target.customer_id,
        event: "payment_requested",
        amount: updates.amount,
        order_text_en: nextSummary,
        order_text_ta: target.text_ta || nextSummary,
        created_at: nowIso,
        heard: false,
      };

      return {
        ...prev,
        orders: prev.orders.map((o) =>
          o.id === orderId
            ? {
                ...o,
                item_summary: nextSummary,
                text_en: nextSummary,
                minutes: updates.minutes,
                amount: updates.amount,
                owner_notes: updates.ownerNotes.trim() || null,
                status: "OWNER_UPDATED",
                owner_updated_at: nowIso,
                activity_log: [...o.activity_log, actEntry],
              }
            : o
        ),
        notifications: [payReqNotif, ...prev.notifications],
      };
    });
  };

  // Owner strict 1-step forward status advance (no state skipped)
  const handleOwnerStepStatus = (orderId: string) => {
    const nowIso = new Date().toISOString();
    setState((prev) => {
      const target = prev.orders.find((o) => o.id === orderId);
      if (!target) return prev;
      const nextStatus: OrderStatus | null = getNextOrderStatus(target.status);
      if (!nextStatus) return prev;

      const actEntry: StaffActivityEntry = {
        id: `act-step-${Date.now()}`,
        actor_name: activeUser.name,
        actor_role: "owner",
        from_status: target.status,
        to_status: nextStatus,
        timestamp: nowIso,
      };

      let notif: DeskNotification | null = null;
      if (nextStatus === "STARTED") {
        notif = {
          id: `notif-step-${Date.now()}`,
          shop_id: target.shop_id,
          order_id: target.id,
          receipt_number: target.receipt_number,
          target_role: "customer",
          target_user_id: target.customer_id,
          event: "started",
          minutes: target.minutes,
          order_text_en: target.text_en,
          order_text_ta: target.text_ta,
          created_at: nowIso,
          heard: false,
        };
      } else if (nextStatus === "ONGOING") {
        notif = {
          id: `notif-step-${Date.now()}`,
          shop_id: target.shop_id,
          order_id: target.id,
          receipt_number: target.receipt_number,
          target_role: "customer",
          target_user_id: target.customer_id,
          event: "ongoing",
          order_text_en: target.text_en,
          order_text_ta: target.text_ta,
          created_at: nowIso,
          heard: false,
        };
      } else if (nextStatus === "OWNER_UPDATED") {
        notif = {
          id: `notif-step-${Date.now()}`,
          shop_id: target.shop_id,
          order_id: target.id,
          receipt_number: target.receipt_number,
          target_role: "customer",
          target_user_id: target.customer_id,
          event: "payment_requested",
          amount: target.amount ?? 0,
          order_text_en: target.text_en,
          order_text_ta: target.text_ta,
          created_at: nowIso,
          heard: false,
        };
      } else if (nextStatus === "DONE") {
        notif = {
          id: `notif-step-${Date.now()}`,
          shop_id: target.shop_id,
          order_id: target.id,
          receipt_number: target.receipt_number,
          target_role: "customer",
          target_user_id: target.customer_id,
          event: "done",
          amount: target.amount,
          order_text_en: target.text_en,
          order_text_ta: target.text_ta,
          created_at: nowIso,
          heard: false,
        };
      }

      return {
        ...prev,
        orders: prev.orders.map((o) =>
          o.id === orderId
            ? {
                ...o,
                status: nextStatus,
                started_at: nextStatus === "STARTED" ? nowIso : o.started_at,
                ongoing_at: nextStatus === "ONGOING" ? nowIso : o.ongoing_at,
                staff_finished_at:
                  nextStatus === "FINISHED_BY_STAFF"
                    ? nowIso
                    : o.staff_finished_at,
                owner_updated_at:
                  nextStatus === "OWNER_UPDATED" ? nowIso : o.owner_updated_at,
                payment_approved_at:
                  nextStatus === "PAYMENT_APPROVED"
                    ? nowIso
                    : o.payment_approved_at,
                completed_at: nextStatus === "DONE" ? nowIso : o.completed_at,
                activity_log: [...o.activity_log, actEntry],
              }
            : o
        ),
        notifications: notif
          ? [notif, ...prev.notifications]
          : prev.notifications,
      };
    });
  };

  // Step 5b: Customer approves payment (OWNER_UPDATED -> PAYMENT_APPROVED -> DONE)
  const handleCustomerApprovePayment = (orderId: string) => {
    const nowIso = new Date().toISOString();
    setState((prev) => {
      const target = prev.orders.find((o) => o.id === orderId);
      if (
        !target ||
        !canTransitionOrderStatus(target.status, "PAYMENT_APPROVED")
      ) {
        return prev;
      }

      const actApproved: StaffActivityEntry = {
        id: `act-payok-${Date.now()}`,
        actor_name: activeUser.name,
        actor_role: "customer",
        from_status: "OWNER_UPDATED",
        to_status: "PAYMENT_APPROVED",
        note: target.amount ? `Approved ₹${target.amount}` : undefined,
        timestamp: nowIso,
      };
      const actDone: StaffActivityEntry = {
        id: `act-done-${Date.now() + 1}`,
        actor_name: activeUser.name,
        actor_role: "customer",
        from_status: "PAYMENT_APPROVED",
        to_status: "DONE",
        timestamp: nowIso,
      };

      const doneNotif: DeskNotification = {
        id: `notif-done-${Date.now()}`,
        shop_id: target.shop_id,
        order_id: target.id,
        receipt_number: target.receipt_number,
        target_role: "customer",
        target_user_id: target.customer_id,
        event: "done",
        amount: target.amount,
        order_text_en: target.text_en,
        order_text_ta: target.text_ta,
        created_at: nowIso,
        heard: false,
      };

      const ownerDoneNotif: DeskNotification = {
        id: `notif-owndone-${Date.now() + 2}`,
        shop_id: target.shop_id,
        order_id: target.id,
        receipt_number: target.receipt_number,
        target_role: "owner",
        event: "done",
        amount: target.amount,
        order_text_en: target.text_en,
        order_text_ta: target.text_ta,
        created_at: nowIso,
        heard: false,
      };

      const promised = target.minutes ?? 30;
      const taken = target.created_at
        ? Math.max(
            5,
            Math.round(
              (Date.now() - new Date(target.created_at).getTime()) / 60_000
            )
          )
        : promised;

      const newLedger: LedgerEntry = {
        order_id: target.id,
        receipt_number: target.receipt_number,
        shop_id: target.shop_id,
        item_summary: target.item_summary,
        customer_name: target.customer_name,
        minutes_promised: promised,
        minutes_taken: taken,
        amount: target.amount,
        on_time: taken <= promised,
        logged_at: nowIso,
      };

      return {
        ...prev,
        orders: prev.orders.map((o) =>
          o.id === orderId
            ? {
                ...o,
                status: "DONE",
                payment_approved_at: nowIso,
                completed_at: nowIso,
                activity_log: [...o.activity_log, actApproved, actDone],
              }
            : o
        ),
        ledger: [newLedger, ...prev.ledger],
        notifications: [doneNotif, ownerDoneNotif, ...prev.notifications],
      };
    });
  };

  const handleMarkNotificationHeard = (notifId: string) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) =>
        n.id === notifId ? { ...n, heard: true } : n
      ),
    }));
  };

  // Enforce strict role + auth tab gating (no Story or Architecture after login)
  const allowedTabsForRole: Record<Role, TabId[]> = {
    customer: ["desk", "settings"],
    staff: ["desk", "settings"],
    owner: ["desk", "database", "settings"],
  };

  const currentTab: TabId = !state.hasJoined
    ? activeTab === "join"
      ? "join"
      : "story"
    : allowedTabsForRole[deskRole].includes(activeTab)
    ? activeTab
    : "desk";

  return (
    <div className="min-h-screen flex flex-col">
      <TopBar
        copy={copy}
        activeTab={currentTab}
        onSelectTab={setActiveTab}
        activeUser={activeUser}
        activeDeskRole={deskRole}
        hasJoined={state.hasJoined}
      />

      <main className="flex-1">
        {currentTab === "story" && (
          <StoryView
            copy={copy}
            hasJoined={state.hasJoined}
            onSkipToJoin={() => setActiveTab("join")}
            onGoToDesk={() => setActiveTab("desk")}
          />
        )}
        {currentTab === "join" && (
          <JoinView
            copy={copy}
            language={language}
            shops={state.shops}
            users={state.users}
            onLoginExisting={handleLoginExisting}
            onRegisterUser={handleRegisterUser}
          />
        )}
        {currentTab === "desk" && (
          <DeskView
            copy={copy}
            language={language}
            activeUser={activeUser}
            activeDeskRole={deskRole}
            onSwitchDeskRole={setDeskRole}
            shop={activeShop}
            preferences={state.preferences}
            orders={state.orders}
            notifications={state.notifications}
            onInsertOrder={handleInsertOrder}
            onStaffTransitionOrder={handleStaffTransitionOrder}
            onOwnerEditOrder={handleOwnerEditOrder}
            onOwnerRequestPayment={handleOwnerRequestPayment}
            onOwnerStepStatus={handleOwnerStepStatus}
            onCustomerApprovePayment={handleCustomerApprovePayment}
            onMarkNotificationHeard={handleMarkNotificationHeard}
          />
        )}
        {currentTab === "database" && deskRole === "owner" && (
          <DatabaseView
            copy={copy}
            language={language}
            shop={activeShop}
            users={state.users}
            orders={state.orders}
            ledger={state.ledger}
          />
        )}
        {currentTab === "settings" && (
          <SettingsView
            copy={copy}
            language={language}
            activeUser={activeUser}
            activeDeskRole={deskRole}
            shop={activeShop}
            preferences={state.preferences}
            onChangeLanguage={handleChangeLanguage}
            onUpdatePreferences={handleUpdatePreferences}
            onLogout={handleLogout}
          />
        )}
      </main>
    </div>
  );
}

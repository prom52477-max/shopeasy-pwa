import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { auth, db, googleProvider } from './firebase';
import type { AppState, MenuItem, OrderItem, OrderStatus, ShopOrder, ShopType } from './types';
import { makeId, normalizeState } from './storage';

export function subscribeAuth(cb: (user: User | null) => void): Unsubscribe {
  return onAuthStateChanged(auth, cb);
}

export async function signInGoogle(): Promise<User> {
  const res = await signInWithPopup(auth, googleProvider);
  return res.user;
}

export async function signOutGoogle(): Promise<void> {
  await signOut(auth);
}

export function subscribeOwnerShops(
  uid: string,
  onShops: (shops: AppState[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const ref = collection(db, 'users', uid, 'shops');
  return onSnapshot(
    ref,
    (snap) => {
      const list: AppState[] = [];
      snap.forEach((docSnap) => {
        const normalized = normalizeState({ ...docSnap.data(), shopId: docSnap.id });
        if (normalized) list.push(normalized);
      });
      onShops(list);
    },
    (err) => {
      onError?.(err);
    }
  );
}

export async function saveShopCloud(uid: string, state: AppState): Promise<void> {
  const ref = doc(db, 'users', uid, 'shops', state.shopId);
  const payload = JSON.parse(JSON.stringify(state)) as Record<string, unknown>;
  await setDoc(ref, { ...payload, ownerId: uid, updatedAt: new Date().toISOString() }, { merge: true });
}

export async function deleteShopCloud(uid: string, shopId: string): Promise<void> {
  await deleteDoc(doc(db, 'users', uid, 'shops', shopId));
  await deleteDoc(doc(db, 'publicMenus', shopId)).catch(() => undefined);
}

export interface PublicMenuDoc {
  shopId: string;
  ownerId: string;
  shopName: string;
  shopType: ShopType;
  tableOrderEnabled: boolean;
  menu: MenuItem[];
  updatedAt: string;
}

export async function publishPublicMenu(uid: string, state: AppState): Promise<void> {
  if (!state.features.menu && !state.features.tableOrder) return;
  const ref = doc(db, 'publicMenus', state.shopId);
  const cleanMenu = state.menu.map((m) => ({
    id: m.id,
    name: m.name,
    price: m.price,
    category: m.category,
    description: m.description,
    available: m.available,
    ...(m.imageDataUrl ? { imageDataUrl: m.imageDataUrl } : {}),
  }));
  const docData: PublicMenuDoc = {
    shopId: state.shopId,
    ownerId: uid,
    shopName: state.shopName,
    shopType: state.shopType,
    tableOrderEnabled: state.features.tableOrder,
    menu: cleanMenu,
    updatedAt: new Date().toISOString(),
  };
  await setDoc(ref, docData);
}

export async function fetchPublicMenu(shopId: string): Promise<PublicMenuDoc | null> {
  const snap = await getDoc(doc(db, 'publicMenus', shopId));
  if (!snap.exists()) return null;
  return snap.data() as PublicMenuDoc;
}

export async function submitPublicOrder(
  shopId: string,
  tableLabel: string,
  items: OrderItem[],
  customerNote: string
): Promise<ShopOrder> {
  const orderId = makeId();
  const orderNumber = Math.floor(100 + (Date.now() % 900));
  const total = items.reduce((s, i) => s + i.price * i.qty, 0);
  const order: ShopOrder = {
    id: orderId,
    orderNumber,
    tableLabel: tableLabel.slice(0, 60),
    customerNote: customerNote.slice(0, 300),
    items: items.map((i) => ({
      menuItemId: i.menuItemId,
      name: i.name.slice(0, 120),
      price: i.price,
      qty: i.qty,
    })),
    total,
    status: 'new',
    createdAt: new Date().toISOString(),
  };
  await setDoc(doc(db, 'publicMenus', shopId, 'orders', orderId), {
    ...order,
    serverCreatedAt: serverTimestamp(),
  });
  return order;
}

export function subscribeIncomingOrders(
  shopId: string,
  onOrders: (orders: ShopOrder[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const q = query(
    collection(db, 'publicMenus', shopId, 'orders'),
    orderBy('serverCreatedAt', 'desc')
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: ShopOrder[] = [];
      snap.forEach((d) => {
        list.push(d.data() as ShopOrder);
      });
      onOrders(list);
    },
    (err) => {
      onError?.(err);
    }
  );
}

export async function updateIncomingOrderStatus(
  shopId: string,
  orderId: string,
  status: OrderStatus
): Promise<void> {
  await updateDoc(doc(db, 'publicMenus', shopId, 'orders', orderId), { status });
}

export async function deleteIncomingOrder(shopId: string, orderId: string): Promise<void> {
  await deleteDoc(doc(db, 'publicMenus', shopId, 'orders', orderId));
}

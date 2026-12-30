import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { firebaseDb, handleFirestoreError, OperationType } from '../config/firebase';
import { fetchWithPublicCache, invalidatePublicCache } from '../utils/publicCache';
import { ScopedMemoryCache } from '../utils/quotaOptimizer';
import {
  recordFirebaseCacheHit,
  recordFirebaseError,
  recordFirebaseRead,
  recordFirebaseWrite,
} from '../utils/firebaseMetrics';
import type {
  CuratedCollection,
  FeatureRequestRecord,
  FeatureRequestStatus,
  UserCustomCollection,
} from '../types/moderation';

export interface PublicDeveloperSummary {
  uid: string;
  displayName?: string;
  studioName?: string;
  shortBio?: string;
  fullDescription?: string;
  websiteUrl?: string;
  profilePictureUrl?: string;
  bannerImageUrl?: string;
  country?: string;
  developerType?: 'individual' | 'organization';
}

const PUBLIC_COLLECTIONS_TTL_MS = 10 * 60 * 1000;
const PUBLIC_REQUESTS_TTL_MS = 3 * 60 * 1000;
const PUBLIC_DEVELOPER_TTL_MS = 10 * 60 * 1000;
const USER_COLLECTIONS_TTL_MS = 5 * 60 * 1000;

const userCollectionsCache = new ScopedMemoryCache<UserCustomCollection[]>(16);

export function invalidateUserCollectionsCache(userId?: string): void {
  userCollectionsCache.invalidate(userId);
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): T {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined) continue;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      out[k] = stripUndefined(v as Record<string, unknown>);
    } else {
      out[k] = v;
    }
  }
  return out as T;
}

export const communityRepo = {
  async fetchPublicCollections(options?: { bypassCache?: boolean }): Promise<CuratedCollection[]> {
    const path = 'app_collections';
    return fetchWithPublicCache(
      'app_collections_v1',
      PUBLIC_COLLECTIONS_TTL_MS,
      async () => {
        const started = performance.now();
        try {
          let snap;
          try {
            snap = await getDocs(
              query(
                collection(firebaseDb, path),
                where('active', '==', true),
                orderBy('sortOrder', 'asc'),
                limit(30),
              ),
            );
          } catch {
            snap = await getDocs(
              query(collection(firebaseDb, path), where('active', '==', true), limit(30)),
            );
          }
          recordFirebaseRead(path, snap.size, performance.now() - started);
          return snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<CuratedCollection, 'id'>) }))
            .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
        } catch (error) {
          recordFirebaseError(path, 'list_public', error);
          return [];
        }
      },
      {
        bypassCache: options?.bypassCache,
        onHit: () => recordFirebaseCacheHit(path),
      },
    );
  },

  async fetchAllCollectionsAdmin(): Promise<CuratedCollection[]> {
    const path = 'app_collections';
    const started = performance.now();
    try {
      const snap = await getDocs(query(collection(firebaseDb, path), limit(50)));
      recordFirebaseRead(path, snap.size, performance.now() - started);
      return snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<CuratedCollection, 'id'>) }))
        .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
    } catch (error) {
      recordFirebaseError(path, 'list_admin', error);
      handleFirestoreError(error, OperationType.LIST, path);
    }
  },

  async saveCuratedCollection(item: CuratedCollection): Promise<void> {
    const path = `app_collections/${item.id}`;
    const started = performance.now();
    try {
      await setDoc(doc(firebaseDb, 'app_collections', item.id), stripUndefined({ ...item }));
      recordFirebaseWrite('app_collections', performance.now() - started);
      invalidatePublicCache('app_collections');
    } catch (error) {
      recordFirebaseError('app_collections', 'write', error);
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async deleteCuratedCollection(collectionId: string): Promise<void> {
    const path = `app_collections/${collectionId}`;
    const started = performance.now();
    try {
      await deleteDoc(doc(firebaseDb, 'app_collections', collectionId));
      recordFirebaseWrite('app_collections', performance.now() - started);
      invalidatePublicCache('app_collections');
    } catch (error) {
      recordFirebaseError('app_collections', 'delete', error);
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  async fetchFeatureRequests(options?: { bypassCache?: boolean }): Promise<FeatureRequestRecord[]> {
    const path = 'feature_requests';
    return fetchWithPublicCache(
      'feature_requests_v1',
      PUBLIC_REQUESTS_TTL_MS,
      async () => {
        const started = performance.now();
        try {
          let snap;
          try {
            snap = await getDocs(
              query(collection(firebaseDb, path), orderBy('voteCount', 'desc'), limit(80)),
            );
          } catch {
            snap = await getDocs(query(collection(firebaseDb, path), limit(80)));
          }
          recordFirebaseRead(path, snap.size, performance.now() - started);
          return snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<FeatureRequestRecord, 'id'>) }))
            .sort((a, b) => (b.voteCount ?? 0) - (a.voteCount ?? 0));
        } catch (error) {
          recordFirebaseError(path, 'list', error);
          return [];
        }
      },
      {
        bypassCache: options?.bypassCache,
        onHit: () => recordFirebaseCacheHit(path),
      },
    );
  },

  async createFeatureRequest(req: FeatureRequestRecord): Promise<void> {
    const path = `feature_requests/${req.id}`;
    const started = performance.now();
    try {
      await setDoc(doc(firebaseDb, 'feature_requests', req.id), stripUndefined({ ...req }));
      recordFirebaseWrite('feature_requests', performance.now() - started);
      invalidatePublicCache('feature_requests');
    } catch (error) {
      recordFirebaseError('feature_requests', 'create', error);
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },

  async toggleFeatureRequestVote(
    requestId: string,
    userId: string,
  ): Promise<{ voterIds: string[]; voteCount: number; updatedAt: string }> {
    const ref = doc(firebaseDb, 'feature_requests', requestId);
    const now = new Date().toISOString();
    const result = await runTransaction(firebaseDb, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) {
        throw new Error('Request not found.');
      }
      const data = snap.data() as FeatureRequestRecord;
      const existingVoters = Array.isArray(data.voterIds) ? data.voterIds : [];
      const alreadyVoted = existingVoters.includes(userId);
      const nextVoters = alreadyVoted
        ? existingVoters.filter((id) => id !== userId)
        : [...existingVoters, userId];
      if (nextVoters.length > 500) {
        throw new Error('Maximum vote capacity reached for this request.');
      }
      tx.update(ref, {
        voterIds: nextVoters,
        voteCount: nextVoters.length,
        updatedAt: now,
      });
      return { voterIds: nextVoters, voteCount: nextVoters.length, updatedAt: now };
    });
    invalidatePublicCache('feature_requests');
    return result;
  },

  async updateFeatureRequestAdmin(
    requestId: string,
    fields: { status: FeatureRequestStatus; adminNote?: string },
  ): Promise<void> {
    const path = `feature_requests/${requestId}`;
    const started = performance.now();
    try {
      const cleanNote = fields.adminNote?.trim();
      await updateDoc(
        doc(firebaseDb, 'feature_requests', requestId),
        stripUndefined({
          status: fields.status,
          ...(cleanNote !== undefined ? { adminNote: cleanNote.slice(0, 500) } : {}),
          updatedAt: new Date().toISOString(),
        }),
      );
      recordFirebaseWrite('feature_requests', performance.now() - started);
      invalidatePublicCache('feature_requests');
    } catch (error) {
      recordFirebaseError('feature_requests', 'update', error);
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async deleteFeatureRequestAdmin(requestId: string): Promise<void> {
    const path = `feature_requests/${requestId}`;
    const started = performance.now();
    try {
      await deleteDoc(doc(firebaseDb, 'feature_requests', requestId));
      recordFirebaseWrite('feature_requests', performance.now() - started);
      invalidatePublicCache('feature_requests');
    } catch (error) {
      recordFirebaseError('feature_requests', 'delete', error);
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  async fetchUserCollections(userId: string, options?: { bypassCache?: boolean }): Promise<UserCustomCollection[]> {
    const path = `user_collections/${userId}/lists`;
    if (!options?.bypassCache) {
      const cached = userCollectionsCache.get(userId);
      if (cached !== null) {
        recordFirebaseCacheHit('user_collections');
        return cached;
      }
    }
    const started = performance.now();
    try {
      const snap = await getDocs(query(collection(firebaseDb, path), limit(30)));
      recordFirebaseRead('user_collections', snap.size, performance.now() - started);
      const list = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<UserCustomCollection, 'id'>) }))
        .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
      userCollectionsCache.set(userId, list, USER_COLLECTIONS_TTL_MS);
      return list;
    } catch (error) {
      recordFirebaseError('user_collections', 'list', error);
      return [];
    }
  },

  async saveUserCollection(item: UserCustomCollection): Promise<void> {
    const path = `user_collections/${item.userId}/lists/${item.id}`;
    const started = performance.now();
    try {
      await setDoc(
        doc(firebaseDb, 'user_collections', item.userId, 'lists', item.id),
        stripUndefined({
          ...item,
          name: item.name.trim().slice(0, 60),
          description: item.description?.trim().slice(0, 240) || undefined,
          appIds: Array.from(new Set(item.appIds)).slice(0, 50),
        }),
      );
      recordFirebaseWrite('user_collections', performance.now() - started);
      userCollectionsCache.invalidate(item.userId);
    } catch (error) {
      recordFirebaseError('user_collections', 'write', error);
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async deleteUserCollection(userId: string, listId: string): Promise<void> {
    const path = `user_collections/${userId}/lists/${listId}`;
    const started = performance.now();
    try {
      await deleteDoc(doc(firebaseDb, 'user_collections', userId, 'lists', listId));
      recordFirebaseWrite('user_collections', performance.now() - started);
      userCollectionsCache.invalidate(userId);
    } catch (error) {
      recordFirebaseError('user_collections', 'delete', error);
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  async fetchPublicDeveloper(uid: string): Promise<PublicDeveloperSummary | null> {
    const path = 'publicDevelopers';
    return fetchWithPublicCache(
      `public_dev_${uid}`,
      PUBLIC_DEVELOPER_TTL_MS,
      async () => {
        const started = performance.now();
        try {
          const snap = await getDoc(doc(firebaseDb, 'publicDevelopers', uid));
          recordFirebaseRead(path, snap.exists() ? 1 : 0, performance.now() - started);
          if (!snap.exists()) return null;
          const data = snap.data() as Record<string, unknown>;
          return {
            uid,
            displayName: typeof data.displayName === 'string' ? data.displayName : undefined,
            studioName: typeof data.studioName === 'string' ? data.studioName : undefined,
            shortBio: typeof data.shortBio === 'string' ? data.shortBio : undefined,
            fullDescription: typeof data.fullDescription === 'string' ? data.fullDescription : undefined,
            websiteUrl: typeof data.websiteUrl === 'string' ? data.websiteUrl : undefined,
            profilePictureUrl: typeof data.profilePictureUrl === 'string' ? data.profilePictureUrl : undefined,
            bannerImageUrl: typeof data.bannerImageUrl === 'string' ? data.bannerImageUrl : undefined,
            country: typeof data.country === 'string' ? data.country : undefined,
            developerType:
              data.developerType === 'organization' || data.developerType === 'individual'
                ? data.developerType
                : undefined,
          };
        } catch (error) {
          recordFirebaseError(path, 'get', error);
          return null;
        }
      },
      { onHit: () => recordFirebaseCacheHit(path) },
    );
  },
};

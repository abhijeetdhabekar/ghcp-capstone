import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState
} from 'react';
import { useAuth } from './AuthContext';
import * as wishlistService from '../services/wishlistService';

const WishlistContext = createContext(null);
const emptyState = {
  userId: null,
  items: [],
  loading: false,
  error: '',
  cacheWarning: ''
};

const cacheKey = (userId) => `wishlist_cache_v1:${userId}`;
const getProductId = (item) => String(item.productId || item.product?._id || '');
const getErrorMessage = (error, fallback) =>
  error.response?.data?.message || error.message || fallback;

function readCachedWishlist(userId) {
  const key = cacheKey(userId);
  try {
    const stored = localStorage.getItem(key);
    if (stored === null) return { items: [], warning: '' };

    const items = JSON.parse(stored);
    if (
      !Array.isArray(items) ||
      items.some((item) => !item || typeof item.productId !== 'string')
    ) {
      throw new Error('Invalid wishlist cache format');
    }

    return { items, warning: '' };
  } catch {
    try {
      localStorage.removeItem(key);
    } catch {
      return {
        items: [],
        warning: 'The local wishlist cache could not be cleared; the server remains the source of truth.'
      };
    }

    return {
      items: [],
      warning: 'The local wishlist cache could not be read; loading your wishlist from the server.'
    };
  }
}

function writeCachedWishlist(userId, items) {
  try {
    localStorage.setItem(cacheKey(userId), JSON.stringify(items));
    return '';
  } catch {
    return 'Your wishlist is saved on the server, but the local cache could not be updated.';
  }
}

function clearCachedWishlist(userId) {
  try {
    localStorage.removeItem(cacheKey(userId));
    return '';
  } catch {
    return 'The previous account’s local wishlist cache could not be cleared.';
  }
}

export function WishlistProvider({ children }) {
  const { user, logout } = useAuth();
  const userId = user?._id ? String(user._id) : null;
  const [state, setState] = useState(emptyState);
  const [pendingIds, setPendingIds] = useState(() => new Set());
  const stateRef = useRef(state);
  const pendingIdsRef = useRef(new Set());
  const activeUserIdRef = useRef(null);
  const requestIdRef = useRef(0);

  const commitState = useCallback((nextState) => {
    stateRef.current = nextState;
    setState(nextState);
  }, []);

  const setPending = useCallback((productId, pending) => {
    const next = new Set(pendingIdsRef.current);
    if (pending) next.add(productId);
    else next.delete(productId);
    pendingIdsRef.current = next;
    setPendingIds(next);
  }, []);

  const applyItems = useCallback(
    (ownerId, items) => {
      const current = stateRef.current;
      if (current.userId !== ownerId) return;

      const cacheWarning = writeCachedWishlist(ownerId, items);
      commitState({ ...current, items, error: '', cacheWarning });
    },
    [commitState]
  );

  const refreshWishlist = useCallback(async () => {
    if (!userId) return;

    const requestId = ++requestIdRef.current;
    const current = stateRef.current;
    commitState({
      ...(current.userId === userId ? current : emptyState),
      userId,
      loading: true,
      error: ''
    });

    try {
      const items = await wishlistService.getWishlist();
      if (requestId !== requestIdRef.current || stateRef.current.userId !== userId) return;
      applyItems(userId, items);
      commitState({ ...stateRef.current, loading: false });
    } catch (error) {
      if (requestId !== requestIdRef.current || stateRef.current.userId !== userId) return;
      if (error.response?.status === 401) {
        logout();
        return;
      }

      commitState({
        ...stateRef.current,
        loading: false,
        error: getErrorMessage(error, 'Failed to load your wishlist.')
      });
    }
  }, [applyItems, commitState, logout, userId]);

  useEffect(() => {
    const previousUserId = activeUserIdRef.current;
    let accountCacheWarning = '';
    if (previousUserId && previousUserId !== userId) {
      accountCacheWarning = clearCachedWishlist(previousUserId);
      if (accountCacheWarning) console.error(accountCacheWarning);
    }
    activeUserIdRef.current = userId;
    pendingIdsRef.current = new Set();
    setPendingIds(pendingIdsRef.current);

    if (!userId) {
      requestIdRef.current += 1;
      commitState(emptyState);
      return undefined;
    }

    const cached = readCachedWishlist(userId);
    commitState({
      userId,
      items: cached.items,
      loading: true,
      error: '',
      cacheWarning: [accountCacheWarning, cached.warning].filter(Boolean).join(' ')
    });
    refreshWishlist();

    return () => {
      requestIdRef.current += 1;
    };
  }, [commitState, refreshWishlist, userId]);

  const addItem = useCallback(
    async (productId) => {
      if (!userId) throw new Error('Please sign in to save products.');
      const productKey = String(productId);
      const pendingKey = `${userId}:${productKey}`;
      if (pendingIdsRef.current.has(pendingKey)) return;

      setPending(pendingKey, true);
      try {
        const item = await wishlistService.addToWishlist(productKey);
        const current = stateRef.current;
        if (current.userId === userId) {
          requestIdRef.current += 1;
          const nextItems = [
            ...current.items.filter((savedItem) => getProductId(savedItem) !== productKey),
            item
          ];
          applyItems(userId, nextItems);
        }
        return item;
      } catch (error) {
        if (error.response?.status === 401) logout();
        const current = stateRef.current;
        if (current.userId === userId) {
          commitState({
            ...current,
            error: getErrorMessage(error, 'Failed to save this product.')
          });
        }
        throw error;
      } finally {
        setPending(pendingKey, false);
      }
    },
    [applyItems, commitState, logout, setPending, userId]
  );

  const removeItem = useCallback(
    async (productId) => {
      if (!userId) throw new Error('Please sign in to manage your wishlist.');
      const productKey = String(productId);
      const pendingKey = `${userId}:${productKey}`;
      if (pendingIdsRef.current.has(pendingKey)) return;

      setPending(pendingKey, true);
      try {
        await wishlistService.removeFromWishlist(productKey);
        const current = stateRef.current;
        if (current.userId === userId) {
          requestIdRef.current += 1;
          applyItems(
            userId,
            current.items.filter((savedItem) => getProductId(savedItem) !== productKey)
          );
        }
      } catch (error) {
        if (error.response?.status === 401) logout();
        const current = stateRef.current;
        if (current.userId === userId) {
          commitState({
            ...current,
            error: getErrorMessage(error, 'Failed to remove this product.')
          });
        }
        throw error;
      } finally {
        setPending(pendingKey, false);
      }
    },
    [applyItems, commitState, logout, setPending, userId]
  );

  const activeState =
    state.userId === userId
      ? state
      : { ...emptyState, userId, loading: Boolean(userId) };
  const value = useMemo(
    () => ({
      ...activeState,
      addToWishlist: addItem,
      removeFromWishlist: removeItem,
      refreshWishlist,
      isSaved: (productId) =>
        activeState.items.some((item) => getProductId(item) === String(productId)),
      isPending: (productId) => pendingIds.has(`${userId}:${String(productId)}`)
    }),
    [activeState, addItem, removeItem, refreshWishlist, pendingIds]
  );

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
}

export function useWishlist() {
  const context = useContext(WishlistContext);
  if (!context) throw new Error('useWishlist must be used within WishlistProvider');
  return context;
}

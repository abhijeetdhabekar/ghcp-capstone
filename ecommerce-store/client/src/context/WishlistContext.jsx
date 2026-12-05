import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState
} from 'react';
import api from '../api/axios';
import { useAuth } from './AuthContext';

const WishlistContext = createContext(null);

export function WishlistProvider({ children }) {
  const { user } = useAuth();
  const userId = user?._id || null;
  const userIdRef = useRef(userId);
  userIdRef.current = userId;
  const requestVersionRef = useRef(0);

  const [wishlistState, setWishlistState] = useState({
    ownerId: null,
    items: [],
    error: null
  });
  const [loading, setLoading] = useState(Boolean(userId));
  const items = wishlistState.ownerId === userId ? wishlistState.items : [];
  const error = wishlistState.ownerId === userId ? wishlistState.error : null;
  const isLoading = Boolean(userId) && (loading || wishlistState.ownerId !== userId);

  const refreshWishlist = useCallback(async () => {
    if (!userId) {
      setWishlistState({ ownerId: null, items: [], error: null });
      setLoading(false);
      return false;
    }

    const requestVersion = ++requestVersionRef.current;
    setWishlistState((current) => (
      current.ownerId === userId
        ? { ...current, error: null }
        : { ownerId: userId, items: [], error: null }
    ));
    setLoading(true);
    try {
      const { data } = await api.get('/wishlist');
      if (!Array.isArray(data.wishlist)) {
        throw new Error('Invalid wishlist response');
      }
      if (userIdRef.current === userId && requestVersionRef.current === requestVersion) {
        setWishlistState({ ownerId: userId, items: data.wishlist, error: null });
      }
      return true;
    } catch (requestError) {
      if (userIdRef.current === userId && requestVersionRef.current === requestVersion) {
        setWishlistState((current) => ({
          ownerId: userId,
          items: current.ownerId === userId ? current.items : [],
          error: requestError.response?.data?.message || requestError.message || 'Failed to load wishlist'
        }));
      }
      return false;
    } finally {
      if (userIdRef.current === userId && requestVersionRef.current === requestVersion) {
        setLoading(false);
      }
    }
  }, [userId]);

  useEffect(() => {
    requestVersionRef.current += 1;
    setWishlistState((current) => (
      current.ownerId === userId
        ? current
        : { ownerId: userId, items: [], error: null }
    ));
    if (userId) {
      refreshWishlist();
    } else {
      setLoading(false);
    }
  }, [userId, refreshWishlist]);

  const updateWishlist = useCallback(async (productId, method) => {
    if (!userId) return false;

    const requestVersion = ++requestVersionRef.current;
    setLoading(true);
    setWishlistState((current) => ({
      ownerId: userId,
      items: current.ownerId === userId ? current.items : [],
      error: null
    }));
    try {
      const { data } = await api.request({
        method,
        url: `/wishlist/${productId}`
      });
      if (!Array.isArray(data.wishlist)) {
        throw new Error('Invalid wishlist response');
      }
      if (userIdRef.current === userId && requestVersionRef.current === requestVersion) {
        setWishlistState({ ownerId: userId, items: data.wishlist, error: null });
      }
      return true;
    } catch (requestError) {
      if (userIdRef.current === userId && requestVersionRef.current === requestVersion) {
        setWishlistState((current) => ({
          ownerId: userId,
          items: current.ownerId === userId ? current.items : [],
          error: requestError.response?.data?.message || requestError.message || 'Wishlist update failed'
        }));
      }
      return false;
    } finally {
      if (userIdRef.current === userId && requestVersionRef.current === requestVersion) {
        setLoading(false);
      }
    }
  }, [userId]);

  const addToWishlist = useCallback(
    (productId) => updateWishlist(productId, 'post'),
    [updateWishlist]
  );
  const removeFromWishlist = useCallback(
    (productId) => updateWishlist(productId, 'delete'),
    [updateWishlist]
  );
  const isInWishlist = useCallback(
    (productId) => items.some((item) => item._id === productId),
    [items]
  );

  const value = useMemo(
    () => ({
      items,
      itemsCount: items.length,
      loading: isLoading,
      error,
      isInWishlist,
      addToWishlist,
      removeFromWishlist,
      refreshWishlist
    }),
    [items, isLoading, error, isInWishlist, addToWishlist, removeFromWishlist, refreshWishlist]
  );

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
}

export const useWishlist = () => {
  const context = useContext(WishlistContext);
  if (!context) throw new Error('useWishlist must be used within WishlistProvider');
  return context;
};

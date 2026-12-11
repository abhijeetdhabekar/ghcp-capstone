import api from '../api/axios';

export async function getWishlist() {
  const { data } = await api.get('/wishlist');
  if (!data?.success || !Array.isArray(data.items)) {
    throw new Error('Unexpected wishlist response');
  }
  return data.items;
}

export async function addToWishlist(productId) {
  const { data } = await api.post('/wishlist', { productId });
  if (!data?.success || !data.item) {
    throw new Error('Unexpected wishlist response');
  }
  return data.item;
}

export async function removeFromWishlist(productId) {
  const { data } = await api.delete(`/wishlist/${encodeURIComponent(productId)}`);
  if (!data?.success) {
    throw new Error('Unexpected wishlist response');
  }
}

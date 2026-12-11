import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useWishlist } from '../context/WishlistContext';

export default function WishlistButton({
  productId,
  productName = 'product',
  className = '',
  showLabel = false
}) {
  const { user } = useAuth();
  const { addToWishlist, removeFromWishlist, isSaved, isPending } = useWishlist();
  const navigate = useNavigate();
  const location = useLocation();
  const [error, setError] = useState('');
  const saved = Boolean(user && isSaved(productId));
  const pending = Boolean(user && isPending(productId));
  const label = saved
    ? `Remove ${productName} from wishlist`
    : `Save ${productName} to wishlist`;

  const handleClick = async () => {
    setError('');
    if (!user) {
      navigate('/login', { state: { from: location } });
      return;
    }

    try {
      if (saved) await removeFromWishlist(productId);
      else await addToWishlist(productId);
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          requestError.message ||
          'Wishlist update failed. Please try again.'
      );
    }
  };

  return (
    <span className={`wishlist-control ${className}`}>
      <button
        type="button"
        className={`wishlist-button${saved ? ' is-saved' : ''}`}
        aria-label={label}
        aria-pressed={saved}
        title={label}
        disabled={pending}
        onClick={handleClick}
      >
        <span aria-hidden="true">{saved ? '♥' : '♡'}</span>
        {showLabel && <span>{saved ? 'Saved to Wishlist' : 'Save to Wishlist'}</span>}
      </button>
      {error && (
        <span className="wishlist-button-error" role="alert">
          {error}
        </span>
      )}
    </span>
  );
}

import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useWishlist } from '../context/WishlistContext';

export default function ProductCard({ product }) {
  const { user } = useAuth();
  const { addToWishlist, removeFromWishlist, isInWishlist, loading } = useWishlist();
  const [wishlistError, setWishlistError] = useState('');
  const isSaved = isInWishlist(product._id);

  const toggleWishlist = async () => {
    setWishlistError('');
    const succeeded = isSaved
      ? await removeFromWishlist(product._id)
      : await addToWishlist(product._id);
    if (!succeeded) setWishlistError('Unable to update wishlist. Please try again.');
  };

  return (
    <article className="product-card">
      <Link to={`/product/${product._id}`} className="product-card-link">
        <div className="product-card-img">
          <img src={product.image} alt={product.name} loading="lazy" />
        </div>
        <div className="product-card-body">
          <span className="product-card-cat">{product.category}</span>
          <h3 className="product-card-title">{product.name}</h3>
          <div className="stars">
            {'★'.repeat(Math.round(product.rating || 0))}
            {'☆'.repeat(5 - Math.round(product.rating || 0))}
            <span style={{ color: 'var(--gray)', marginLeft: 6 }}>({product.numReviews || 0})</span>
          </div>
          <span className="product-card-price">₹{product.price.toLocaleString('en-IN')}</span>
          {product.countInStock === 0 && <span className="badge badge-red">Out of stock</span>}
        </div>
      </Link>
      {user ? (
        <button
          className="wishlist-toggle"
          type="button"
          disabled={loading}
          aria-label={isSaved ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
          aria-pressed={isSaved}
          onClick={toggleWishlist}
        >
          {isSaved ? '♥ Saved' : '♡ Save'}
        </button>
      ) : (
        <Link
          className="wishlist-signin"
          to="/login"
          state={{ from: { pathname: `/product/${product._id}` } }}
        >
          Sign in to save
        </Link>
      )}
      {wishlistError && <span className="wishlist-card-error" role="alert">{wishlistError}</span>}
    </article>
  );
}

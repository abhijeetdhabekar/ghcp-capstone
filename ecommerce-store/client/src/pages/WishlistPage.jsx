import { Link } from 'react-router-dom';
import { useState } from 'react';
import Loader from '../components/Loader';
import Message from '../components/Message';
import { useWishlist } from '../context/WishlistContext';

export default function WishlistPage() {
  const {
    items,
    loading,
    error,
    cacheWarning,
    refreshWishlist,
    removeFromWishlist,
    isPending
  } = useWishlist();
  const [removeErrors, setRemoveErrors] = useState({});

  const handleRemove = async (productId) => {
    setRemoveErrors((current) => ({ ...current, [productId]: '' }));
    try {
      await removeFromWishlist(productId);
    } catch (requestError) {
      setRemoveErrors((current) => ({
        ...current,
        [productId]:
          requestError.response?.data?.message ||
          requestError.message ||
          'Could not remove this item. Please try again.'
      }));
    }
  };

  if (loading && items.length === 0) {
    return (
      <div className="container page">
        <Loader />
      </div>
    );
  }

  if (!loading && !error && items.length === 0) {
    return (
      <div className="container page">
        {cacheWarning && <Message>{cacheWarning}</Message>}
        <div className="empty-state">
          <h1 className="section-title">Your Wishlist</h1>
          <h2>Your wishlist is empty</h2>
          <p style={{ margin: '12px 0' }}>Save products here to find them again later.</p>
          <Link to="/" className="btn btn-primary">
            Continue shopping
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="container page">
      <div className="flex-between wishlist-heading">
        <h1 className="section-title">Your Wishlist</h1>
        {loading && <span role="status">Refreshing wishlist…</span>}
      </div>

      {error && (
        <Message>
          {error}{' '}
          <button className="btn btn-sm" type="button" onClick={refreshWishlist}>
            Retry
          </button>
        </Message>
      )}
      {cacheWarning && <Message>{cacheWarning}</Message>}

      {items.length > 0 && (
        <div className="wishlist-list">
          {items.map((item) => {
            const productId = String(item.productId || item.product?._id || '');
            const product = item.product;

            return (
              <article className="panel wishlist-item" key={productId || item._id}>
                <div className="wishlist-item-image">
                  {product ? (
                    <img src={product.image} alt={product.name} />
                  ) : (
                    <span>Unavailable</span>
                  )}
                </div>

                <div className="wishlist-item-details">
                  {product ? (
                    <>
                      <Link className="wishlist-item-name" to={`/product/${product._id}`}>
                        {product.name}
                      </Link>
                      <p className="product-card-price">
                        ₹{Number(product.price).toLocaleString('en-IN')}
                      </p>
                      <p className="wishlist-item-availability">
                        {product.countInStock > 0 ? 'In stock' : 'Out of stock'}
                      </p>
                    </>
                  ) : (
                    <p>This product is no longer available.</p>
                  )}
                  {removeErrors[productId] && (
                    <Message>{removeErrors[productId]}</Message>
                  )}
                </div>

                <button
                  className="btn btn-sm"
                  type="button"
                  disabled={!productId || isPending(productId)}
                  onClick={() => handleRemove(productId)}
                >
                  {isPending(productId) ? 'Removing…' : 'Remove'}
                </button>
              </article>
            );
          })}
        </div>
      )}

      {items.length > 0 && (
        <Link to="/" className="btn wishlist-continue">
          Continue shopping
        </Link>
      )}
    </div>
  );
}

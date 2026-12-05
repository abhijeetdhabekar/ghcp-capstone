import { Link } from 'react-router-dom';
import Loader from '../components/Loader';
import Message from '../components/Message';
import ProductCard from '../components/ProductCard';
import { useWishlist } from '../context/WishlistContext';

export default function WishlistPage() {
  const { items, loading, error, refreshWishlist } = useWishlist();

  if (loading && items.length === 0) {
    return <div className="container page"><Loader /></div>;
  }

  if (error && items.length === 0) {
    return (
      <div className="container page">
        <h1 className="section-title">My Wishlist</h1>
        <Message>{error}</Message>
        <button className="btn" type="button" onClick={refreshWishlist}>
          Try again
        </button>
      </div>
    );
  }

  return (
    <div className="container page">
      <h1 className="section-title">My Wishlist</h1>
      {error && <Message>{error}</Message>}
      {items.length > 0 ? (
        <div className="grid">
          {items.map((product) => <ProductCard key={product._id} product={product} />)}
        </div>
      ) : (
        <div className="panel empty-state">
          <h2>Your wishlist is empty</h2>
          <p>Save products here while you compare your options.</p>
          <Link className="btn btn-primary" to="/">Continue shopping</Link>
        </div>
      )}
    </div>
  );
}
